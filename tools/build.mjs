// Release-Build (optional): Bundles, Minify und CSS-Buendel nach dist/. Dev laeuft weiter ungebuendelt aus den Quellen.
// Die HTML-Seiten bleiben unveraendert (Pfade und Meta-CSP identisch), nur Script- und CSS-Dateien werden ersetzt.
import { build } from 'esbuild';
import { cp, rm, readdir, readFile, access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findPlaceholders } from './check-placeholders.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

// Release-Gate (WR-09): mit offenen Platzhaltern in Impressum/Datenschutz kein dist/ (§ 5 DDG).
// Nur fuer lokale Messungen (lighthouse:dist) per --allow-placeholders bzw. `npm run build:dev` uebergehbar.
const placeholders = findPlaceholders();
if (placeholders.length && !process.argv.includes('--allow-placeholders')) {
  console.error(`Build abgebrochen: ${placeholders.length} offene Platzhalter (npm run check:placeholders).\n` +
    'Für lokale Test-Builds: npm run build:dev');
  process.exit(1);
}
if (placeholders.length) console.warn(`WARNUNG: ${placeholders.length} offene Platzhalter, dist/ ist nicht veröffentlichbar.`);

/** Loest absolute Pfade (/src/..., /styles/...) auf die Projektwurzel auf; /public/* bleibt extern. */
const rootResolve = {
  name: 'root-resolve',
  setup(b) {
    b.onResolve({ filter: /^\/public\// }, (a) => ({ path: a.path, external: true }));
    b.onResolve({ filter: /^\/(src|styles)\// }, (a) => ({ path: path.join(ROOT, a.path) }));
  },
};

const jsEntries = [];
// src/i18n/*.js als eigene Entries ohne Hash: theme-init.js laedt /src/i18n/en.js per modulepreload vor,
// der dynamische import() der Seiten zeigt dann auf dieselbe Datei.
for (const dir of ['src/pages', 'src/boot', 'src/i18n']) {
  for (const f of await readdir(path.join(ROOT, dir))) if (f.endsWith('.js')) jsEntries.push(path.join(ROOT, dir, f));
}
jsEntries.push(path.join(ROOT, 'src/main.js')); // index.html und styleguide.html
const isBoot = (f) => f.includes(`${path.sep}boot${path.sep}`);

await rm(DIST, { recursive: true, force: true });

const common = { absWorkingDir: ROOT, outbase: ROOT, outdir: DIST, minify: true, plugins: [rootResolve], logLevel: 'warning', target: 'es2022' };

// Seiten-Module: ESM mit Splitting (gemeinsame Chunks); Boot-Skripte sind klassische Skripte und werden einzeln gebuendelt.
await build({ ...common, entryPoints: jsEntries.filter((f) => !isBoot(f)), bundle: true, splitting: true, format: 'esm', chunkNames: 'src/chunks/[name]-[hash]' });
await build({ ...common, entryPoints: jsEntries.filter(isBoot), bundle: true, format: 'iife' });
await build({ ...common, entryPoints: ['index.css', 'legal.css', '00-reset.css', '10-tokens.css', '20-base.css', 'components/settings.css'].map((f) => path.join(ROOT, 'styles', f)), bundle: true, external: ['/public/*'] });

// HTML, Statisches und Assets unveraendert kopieren.
for (const f of await readdir(ROOT)) {
  if (f.endsWith('.html') || f === 'favicon.ico' || f === 'manifest.webmanifest') await cp(path.join(ROOT, f), path.join(DIST, f));
}
for (const d of ['public', 'legal']) {
  await cp(path.join(ROOT, d), path.join(DIST, d), { recursive: true }).catch(() => {});
}
// Integritaet: jede lokale src=/href=-Referenz der kopierten HTML-Seiten muss in dist/ existieren.
const missing = [];
for (const f of (await readdir(DIST)).filter((n) => n.endsWith('.html'))) {
  const html = await readFile(path.join(DIST, f), 'utf8');
  for (const [, ref] of html.matchAll(/\b(?:src|href)="(\/(?:src|styles|public)\/[^"#?]+)"/g)) {
    await access(path.join(DIST, ref)).catch(() => missing.push(`${f}: ${ref}`));
  }
}
await access(path.join(DIST, 'src/i18n/en.js')).catch(() => missing.push('theme-init.js: /src/i18n/en.js'));
if (missing.length) {
  console.error(`dist/ unvollstaendig, fehlende Referenzen:\n  ${missing.join('\n  ')}`);
  process.exit(1);
}
console.log('dist/ erzeugt');
