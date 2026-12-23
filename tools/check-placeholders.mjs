// Listet verbliebene Platzhalter in Root-HTML-Dateien. --release: Exit 1, wenn welche uebrig sind.
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const release = process.argv.includes('--release');
const BRACKET = /\[[A-ZÄÖÜ][A-ZÄÖÜ /-]*\]/g;
let total = 0;
for (const f of readdirSync(fileURLToPath(root)).filter((n) => n.endsWith('.html')).sort()) {
  const lines = readFileSync(new URL(f, root), 'utf8').split(/\r?\n/);
  lines.forEach((line, i) => {
    const hits = line.match(BRACKET) ?? (line.includes('<mark class="placeholder">') ? ['<mark class="placeholder">'] : []);
    for (const h of hits) {
      console.log(`${f}:${i + 1} ${h}`);
      total++;
    }
  });
}
console.log(`${total} Platzhalter`);
if (release && total > 0) process.exit(1);
