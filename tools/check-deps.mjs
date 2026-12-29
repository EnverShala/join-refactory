import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DEV_ALLOW = ['@playwright/test', '@axe-core/playwright', 'eslint', '@eslint/js', 'globals', 'lighthouse', 'esbuild'];
const SERVER_ALLOW = ['hono', '@hono/node-server', 'postgres'];
const RUNTIME_KEYS = ['dependencies', 'optionalDependencies', 'peerDependencies', 'bundledDependencies', 'bundleDependencies'];
const IMPORT_RE = /(?:\bimport\s+(?:[^'"()]*?\sfrom\s+)?|\bexport\s+[^'"()]*?\sfrom\s+|\bimport\s*\(\s*)(['"`])([^'"`]+)\1/g;
// CommonJS (.cjs im Server bzw. createRequire)
const REQUIRE_RE = /\brequire\s*\(\s*(['"`])([^'"`]+)\1/g;
// CSS: url(//…), url(http…) und @import "//…"/"http…" laden Fremdressourcen (DSGVO, LG München 2022)
const CSS_URL_RE = /url\(\s*['"]?\s*((?:https?:)?\/\/[^'")\s]*)/gi;
const CSS_IMPORT_RE = /@import\s+['"]\s*((?:https?:)?\/\/[^'"]*)/gi;
const ATTR_RE = /\b(?:src|href)\s*=\s*["']?\s*((?:https?:)?\/\/[^"'\s>]*|https?:[^"'\s>]*)/gi;

// Reine Anker-Links der Rechtstexte (Impressum-Verweis, Behörden): kein Ressourcen-Abruf.
// Nur diese exakten Adressen und nur an <a>; alles andere Externe bleibt ein Fehler.
const EXTERNAL_LINKS = /<a href="https:\/\/(?:enver-shala\.de\/legalnotice|www\.baden-wuerttemberg\.datenschutz\.de|www\.schlichtungsstelle-bgg\.de)"/g;
export const stripAllowedLinks = (html) => html.replace(EXTERNAL_LINKS, '<a');

// server/package.json setzt "type": "module": auch .js (und .cjs) sind dort Laufzeitcode
const SERVER_FILE_RE = /^server\/.*\.[mc]?js$/;
const JS_FILE_RE = /\.[mc]?js$/;

async function walk(dir, exts) {
  let entries;
  try {
    entries = await readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const out = [];
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name !== 'node_modules') out.push(...(await walk(p, exts)));
    }
    else if (exts.some((x) => e.name.endsWith(x))) out.push(p);
  }
  return out;
}

/** Relative Import-Ziele einer Datei als Repo-Pfade (posix); Template-Ausdrücke werden ignoriert. */
function relativeTargets(name, text) {
  const out = [];
  for (const m of text.matchAll(IMPORT_RE)) {
    const spec = m[2];
    if (!/^\.\.?\//.test(spec) || spec.includes('${')) continue;
    const target = path.posix.normalize(path.posix.join(path.posix.dirname(name), spec));
    if (!target.startsWith('../') && JS_FILE_RE.test(target)) out.push(target);
  }
  return out;
}

const isServerRuntime = (name) => SERVER_FILE_RE.test(name) && !name.startsWith('server/test/');

/**
 * Dateien außerhalb von server/, die der Server-Laufzeitcode (ohne server/test/) transitiv importiert.
 * Für sie gilt dieselbe Import-Allowlist wie für server/.
 * @param {Record<string, string>} files
 */
function serverReachable(files) {
  const seen = new Set();
  const queue = Object.keys(files).filter(isServerRuntime);
  while (queue.length) {
    const name = queue.pop();
    if (seen.has(name)) continue;
    seen.add(name);
    for (const t of relativeTargets(name, files[name])) if (t in files && !seen.has(t)) queue.push(t);
  }
  return new Set([...seen].filter((n) => !n.startsWith('server/')));
}

async function loadFiles(root) {
  const files = {};
  const srcFiles = await walk(path.join(root, 'src'), ['.js']);
  const cssFiles = await walk(path.join(root, 'styles'), ['.css']);
  const serverFiles = await walk(path.join(root, 'server'), ['.mjs', '.js', '.cjs']);
  const top = (await readdir(root)).filter((n) => n.endsWith('.html')).map((n) => path.join(root, n));
  for (const f of [...srcFiles, ...cssFiles, ...serverFiles, ...top]) {
    files[path.relative(root, f).split(path.sep).join('/')] = await readFile(f, 'utf8');
  }
  // Vom Server-Laufzeitcode importierte Module außerhalb von server/ (z. B. scripts/serve.mjs, tools/csp.mjs) nachladen
  const queue = Object.keys(files).filter(isServerRuntime);
  while (queue.length) {
    const name = queue.pop();
    for (const t of relativeTargets(name, files[name])) {
      if (t in files) continue;
      try {
        files[t] = await readFile(path.join(root, ...t.split('/')), 'utf8');
        queue.push(t);
      } catch {
        // nicht vorhanden: nichts zu prüfen
      }
    }
  }
  return files;
}

function checkPkg(pkg) {
  const errors = [];
  for (const k of RUNTIME_KEYS) {
    const v = pkg[k];
    if (v && (Array.isArray(v) ? v.length : Object.keys(v).length)) errors.push(`package.json: ${k} muss leer sein`);
  }
  for (const [name, ver] of Object.entries(pkg.devDependencies ?? {})) {
    if (!DEV_ALLOW.includes(name)) errors.push(`package.json: devDependency ${name} nicht in der Allowlist`);
    if (/^[\^~]/.test(ver)) errors.push(`package.json: ${name} nicht exakt gepinnt (${ver})`);
  }
  return errors;
}

function checkServerPkg(pkg) {
  const errors = [];
  const P = 'server/package.json';
  for (const k of [...RUNTIME_KEYS.filter((x) => x !== 'dependencies'), 'devDependencies']) {
    const v = pkg[k];
    if (v && (Array.isArray(v) ? v.length : Object.keys(v).length)) errors.push(`${P}: ${k} muss leer sein`);
  }
  const deps = pkg.dependencies ?? {};
  for (const [name, ver] of Object.entries(deps)) {
    if (!SERVER_ALLOW.includes(name)) errors.push(`${P}: ${name} nicht in der Server-Allowlist`);
    if (/^[\^~]/.test(ver)) errors.push(`${P}: ${name} nicht exakt gepinnt (${ver})`);
  }
  for (const name of SERVER_ALLOW) {
    if (!(name in deps)) errors.push(`${P}: ${name} fehlt`);
  }
  return errors;
}

function serverImportOk(spec) {
  if (/^(\.\.?\/|node:)/.test(spec)) return true;
  return SERVER_ALLOW.some((p) => spec === p || spec.startsWith(`${p}/`));
}

function checkFile(name, text, serverExtra) {
  const errors = [];
  if (SERVER_FILE_RE.test(name) || serverExtra.has(name)) {
    for (const re of [IMPORT_RE, REQUIRE_RE]) {
      for (const m of text.matchAll(re)) {
        if (!serverImportOk(m[2])) errors.push(`${name}: unerlaubter Import "${m[2]}"`);
      }
    }
  } else if (name.endsWith('.js') && name.startsWith('src/')) {
    for (const m of text.matchAll(IMPORT_RE)) {
      if (!/^(\.\.?\/|\/(?!\/))/.test(m[2])) errors.push(`${name}: unerlaubter Import "${m[2]}"`);
    }
  } else if (name.endsWith('.css')) {
    for (const re of [CSS_URL_RE, CSS_IMPORT_RE]) {
      for (const m of text.matchAll(re)) errors.push(`${name}: externe Ressource "${m[1]}"`);
    }
  } else if (name.endsWith('.html') && !name.includes('/')) {
    for (const m of stripAllowedLinks(text).matchAll(ATTR_RE)) errors.push(`${name}: externe Ressource "${m[1]}"`);
  }
  return errors;
}

export async function checkDeps({ root = process.cwd(), pkg, files, serverPkg } = {}) {
  pkg ??= JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'));
  files ??= await loadFiles(root);
  if (serverPkg === undefined) {
    try {
      serverPkg = JSON.parse(await readFile(path.join(root, 'server', 'package.json'), 'utf8'));
    } catch {
      serverPkg = null;
    }
  }
  const errors = checkPkg(pkg);
  if (serverPkg !== null) errors.push(...checkServerPkg(serverPkg));
  const serverExtra = serverReachable(files);
  for (const [name, text] of Object.entries(files)) errors.push(...checkFile(name, text, serverExtra));
  return errors;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const errors = await checkDeps();
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else {
    console.log('check-deps: ok');
  }
}
