import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const DEV_ALLOW = ['@playwright/test', '@axe-core/playwright', 'eslint', '@eslint/js', 'globals', 'lighthouse', 'esbuild'];
const SERVER_ALLOW = ['hono', '@hono/node-server', 'postgres'];
const RUNTIME_KEYS = ['dependencies', 'optionalDependencies', 'peerDependencies', 'bundledDependencies', 'bundleDependencies'];
const IMPORT_RE = /(?:\bimport\s+(?:[^'"()]*?\sfrom\s+)?|\bexport\s+[^'"()]*?\sfrom\s+|\bimport\s*\(\s*)(['"`])([^'"`]+)\1/g;
// CSS: url(//…), url(http…) und @import "//…"/"http…" laden Fremdressourcen (DSGVO, LG München 2022)
const CSS_URL_RE = /url\(\s*['"]?\s*((?:https?:)?\/\/[^'")\s]*)/gi;
const CSS_IMPORT_RE = /@import\s+['"]\s*((?:https?:)?\/\/[^'"]*)/gi;
const ATTR_RE = /\b(?:src|href)\s*=\s*["']?\s*((?:https?:)?\/\/[^"'\s>]*|https?:[^"'\s>]*)/gi;

async function walk(dir, ext) {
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
      if (e.name !== 'node_modules') out.push(...(await walk(p, ext)));
    }
    else if (e.name.endsWith(ext)) out.push(p);
  }
  return out;
}

async function loadFiles(root) {
  const files = {};
  const srcFiles = await walk(path.join(root, 'src'), '.js');
  const cssFiles = await walk(path.join(root, 'styles'), '.css');
  const serverFiles = await walk(path.join(root, 'server'), '.mjs');
  const top = (await readdir(root)).filter((n) => n.endsWith('.html')).map((n) => path.join(root, n));
  for (const f of [...srcFiles, ...cssFiles, ...serverFiles, ...top]) {
    files[path.relative(root, f).split(path.sep).join('/')] = await readFile(f, 'utf8');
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

function checkFile(name, text) {
  const errors = [];
  if (name.startsWith('server/') && name.endsWith('.mjs')) {
    for (const m of text.matchAll(IMPORT_RE)) {
      if (!serverImportOk(m[2])) errors.push(`${name}: unerlaubter Import "${m[2]}"`);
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
    for (const m of text.matchAll(ATTR_RE)) errors.push(`${name}: externe Ressource "${m[1]}"`);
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
  for (const [name, text] of Object.entries(files)) errors.push(...checkFile(name, text));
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
