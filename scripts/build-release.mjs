// Statischer Release (nur Frontend) nach release/: Allowlist-Kopie der ungebündelten Quellen plus .htaccess.
// Zero-Dep: nur Node-Builtins. Aufruf: npm run release [-- --out <verzeichnis>]
import { createHash } from 'node:crypto';
import { access, cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CSP, DIRECTIVES } from '../tools/csp.mjs';
import { findPlaceholders } from '../tools/check-placeholders.mjs';
import { ALLOW } from './serve.mjs';

const PROJECT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIRS = ['src', 'styles', 'public', 'legal'];
const SKIP = /(^|[\\/])\.DS_Store$|\.(map|md)$|\.test\.[a-z]+$/;
const INLINE = /\sstyle\s*=|<style[\s>]|\son[a-z]+\s*=/i;
const INLINE_SCRIPT = /<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi;

/** CSP-Hashes aller Inline-Skripte. Der Browser normalisiert Zeilenenden vor dem Hashen auf LF. */
export function inlineScriptHashes(html) {
  return [...html.matchAll(INLINE_SCRIPT)].map(([, code]) => {
    const digest = createHash('sha256').update(code.replace(/\r\n?/g, '\n'), 'utf8').digest('base64');
    return `'sha256-${digest}'`;
  });
}

export function assertNoInlineStyles(html, file) {
  const hit = INLINE.exec(html);
  if (hit) throw new Error(`${file}: Inline-Style oder Event-Handler (${hit[0].trim()}) verstößt gegen die CSP`);
}

const isInside = (parent, child) => {
  const rel = path.relative(parent, child);
  return rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel);
};

/** outDir wird geleert: im Projekt nur release*, außerhalb nur unterhalb des Temp-Verzeichnisses. */
function assertSafeOutDir(root, out) {
  const inProject = out === root || isInside(root, out) || isInside(out, root);
  const ok = inProject ? isInside(root, out) && /^release[\w-]*$/.test(path.relative(root, out)) : isInside(tmpdir(), out);
  if (!ok) throw new Error(`Unzulässiges outDir: ${out}`);
}

async function copyFiles(root, out) {
  await mkdir(out, { recursive: true });
  for (const f of await readdir(root)) {
    if (/\.(html|ico|webmanifest)$/.test(f) && ALLOW.some((re) => re.test(`/${f}`))) await cp(path.join(root, f), path.join(out, f));
  }
  for (const dir of DIRS) {
    const from = path.join(root, dir);
    if (await stat(from).catch(() => null)) await cp(from, path.join(out, dir), { recursive: true, filter: (src) => !SKIP.test(src) });
  }
}

async function listFiles(out) {
  const entries = await readdir(out, { recursive: true, withFileTypes: true });
  return entries.filter((e) => e.isFile())
    .map((e) => path.relative(out, path.join(e.parentPath, e.name)).split(path.sep).join('/'))
    .sort();
}

/** Prüft jede HTML-Seite, ergänzt nötige Hashes in ihrer Meta-CSP und liefert alle Hashes. */
async function processPages(out, files) {
  const all = new Set();
  for (const f of files.filter((n) => n.endsWith('.html'))) {
    const html = await readFile(path.join(out, f), 'utf8');
    assertNoInlineStyles(html, f);
    const hashes = inlineScriptHashes(html);
    if (!hashes.length) continue;
    for (const h of hashes) all.add(h);
    await writeFile(path.join(out, f), html.replace("script-src 'self'", `script-src 'self' ${hashes.join(' ')}`));
  }
  return [...all];
}

function buildCsp(hashes) {
  if (!hashes.length) return CSP;
  return DIRECTIVES.map(([k, v]) => `${k} ${k === 'script-src' ? [v, ...hashes].join(' ') : v}`).join('; ');
}

// Lokale Referenzen je Dateityp; Treffer müssen mit / oder . beginnen.
const REFS = {
  '.html': [/\b(?:src|href)="(\/(?:src|styles|public)\/[^"#?]+)"/g],
  '.js': [/\bfrom\s+['"]([./][^'"]*)['"]/g, /\bimport\(\s*['"]([./][^'"]*)['"]/g, /\bimport\s+['"]([./][^'"]*)['"]/g],
  '.css': [/(?:@import\s+|url\()\s*['"]?([./][^'")\s?#]*)/g],
};

async function assertReferences(out, files) {
  const missing = [];
  for (const f of files) {
    const patterns = REFS[path.extname(f)];
    if (!patterns) continue;
    const text = await readFile(path.join(out, f), 'utf8');
    for (const [, ref] of patterns.flatMap((re) => [...text.matchAll(re)])) {
      const target = ref.startsWith('/') ? path.join(out, ref) : path.resolve(out, path.dirname(f), ref);
      await access(target).catch(() => missing.push(`${f}: ${ref}`));
    }
  }
  if (missing.length) throw new Error(`Release unvollständig, fehlende Referenzen:\n  ${missing.join('\n  ')}`);
}

async function writeHtaccess(root, out, csp) {
  if (csp.includes('"')) throw new Error('CSP darf keine doppelten Anführungszeichen enthalten');
  const template = await readFile(path.join(root, 'scripts/htaccess.template'), 'utf8');
  const text = template.replaceAll('__CSP__', () => csp);
  if (text.includes('__CSP__')) throw new Error('.htaccess: Token __CSP__ nicht ersetzt');
  await writeFile(path.join(out, '.htaccess'), text.replace(/\r\n/g, '\n'));
}

export async function buildRelease({ root = PROJECT, outDir = path.join(root, 'release') } = {}) {
  const base = path.resolve(root);
  const out = path.resolve(outDir);
  assertSafeOutDir(base, out);
  const placeholders = findPlaceholders(pathToFileURL(base + path.sep));
  if (placeholders.length) throw new Error(`${placeholders.length} offene Platzhalter (npm run check:placeholders):\n  ${placeholders.join('\n  ')}`);
  await rm(out, { recursive: true, force: true });
  await copyFiles(base, out);
  const copied = await listFiles(out);
  const csp = buildCsp(await processPages(out, copied));
  await assertReferences(out, copied);
  await writeHtaccess(base, out, csp);
  const files = await listFiles(out);
  let bytes = 0;
  for (const f of files) bytes += (await stat(path.join(out, f))).size;
  return { files, bytes, csp };
}

const kb = (bytes) => `${(bytes / 1024).toFixed(1)} kB`;

async function main(args) {
  const i = args.indexOf('--out');
  if (i >= 0 && !args[i + 1]) throw new Error('--out braucht ein Verzeichnis');
  const outDir = i >= 0 ? path.resolve(args[i + 1]) : path.join(PROJECT, 'release');
  const { files, bytes } = await buildRelease({ outDir });
  for (const f of files) console.log(`${kb((await stat(path.join(outDir, f))).size).padStart(10)}  ${f}`);
  console.log(`\n${files.length} Dateien, ${kb(bytes)} gesamt -> ${outDir}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).catch((err) => {
    console.error(`Release abgebrochen: ${err.message}`);
    process.exitCode = 1;
  });
}
