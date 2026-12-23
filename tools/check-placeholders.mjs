// Listet verbliebene Platzhalter in Root-HTML-Dateien. --release: Exit 1, wenn welche uebrig sind.
// tools/build.mjs nutzt findPlaceholders() als Release-Gate (WR-09).
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const BRACKET = /\[[A-ZÄÖÜ][A-ZÄÖÜ /-]*\]/g;

/**
 * @param {URL} [root] Projektwurzel
 * @returns {string[]} Treffer als "datei:zeile platzhalter"
 */
export function findPlaceholders(root = new URL('../', import.meta.url)) {
  const hits = [];
  for (const f of readdirSync(fileURLToPath(root)).filter((n) => n.endsWith('.html')).sort()) {
    const lines = readFileSync(new URL(f, root), 'utf8').split(/\r?\n/);
    lines.forEach((line, i) => {
      const found = line.match(BRACKET) ?? (line.includes('<mark class="placeholder">') ? ['<mark class="placeholder">'] : []);
      for (const h of found) hits.push(`${f}:${i + 1} ${h}`);
    });
  }
  return hits;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const hits = findPlaceholders();
  for (const h of hits) console.log(h);
  console.log(`${hits.length} Platzhalter`);
  if (process.argv.includes('--release') && hits.length > 0) process.exit(1);
}
