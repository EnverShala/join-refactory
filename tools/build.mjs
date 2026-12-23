// Release-Build (optional): Bundles, Minify und CSS-Buendel nach dist/. Dev laeuft weiter ungebuendelt aus den Quellen.
// Die HTML-Seiten bleiben unveraendert (Pfade und Meta-CSP identisch), nur Script- und CSS-Dateien werden ersetzt.
import { build } from 'esbuild';
import { cp, rm, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');

/** Loest absolute Pfade (/src/..., /styles/...) auf die Projektwurzel auf; /public/* bleibt extern. */
const rootResolve = {
  name: 'root-resolve',
  setup(b) {
    b.onResolve({ filter: /^\/public\// }, (a) => ({ path: a.path, external: true }));
    b.onResolve({ filter: /^\/(src|styles)\// }, (a) => ({ path: path.join(ROOT, a.path) }));
  },
};

const jsEntries = [];
for (const dir of ['src/pages', 'src/boot']) {
  for (const f of await readdir(path.join(ROOT, dir))) if (f.endsWith('.js')) jsEntries.push(path.join(ROOT, dir, f));
}

await rm(DIST, { recursive: true, force: true });

const common = { absWorkingDir: ROOT, outbase: ROOT, outdir: DIST, minify: true, plugins: [rootResolve], logLevel: 'warning', target: 'es2022' };

// Seiten-Module: ESM mit Splitting (gemeinsame Chunks); Boot-Skripte sind klassische Skripte und werden einzeln gebuendelt.
await build({ ...common, entryPoints: jsEntries.filter((f) => f.includes(`${path.sep}pages${path.sep}`)), bundle: true, splitting: true, format: 'esm', chunkNames: 'src/chunks/[name]-[hash]' });
await build({ ...common, entryPoints: jsEntries.filter((f) => f.includes(`${path.sep}boot${path.sep}`)), bundle: true, format: 'iife' });
await build({ ...common, entryPoints: ['index.css', 'legal.css', '00-reset.css', '10-tokens.css', '20-base.css', 'components/settings.css'].map((f) => path.join(ROOT, 'styles', f)), bundle: true, external: ['/public/*'] });

// HTML, Statisches und Assets unveraendert kopieren.
for (const f of await readdir(ROOT)) {
  if (f.endsWith('.html') || f === 'favicon.ico' || f === 'manifest.webmanifest') await cp(path.join(ROOT, f), path.join(DIST, f));
}
for (const d of ['public', 'legal']) {
  await cp(path.join(ROOT, d), path.join(DIST, d), { recursive: true }).catch(() => {});
}
console.log('dist/ erzeugt');
