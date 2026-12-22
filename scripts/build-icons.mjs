// Erzeugt PNG-Icons und favicon.ico aus assets/logo-mark.svg per Headless-Edge.
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const BG = '#0a1220';
const SIZES = [
  ['icon-32', 32, 0.86],
  ['apple-touch-icon', 180, 0.64],
  ['icon-192', 192, 0.64],
  ['icon-512', 512, 0.64],
  ['icon-maskable-512', 512, 0.56],
];

const svg = (await readFile('assets/logo-mark.svg', 'utf8')).replace(/<svg /, '<svg style="width:100%;height:100%" ');

function ico(png) {
  const head = Buffer.alloc(22);
  head.writeUInt16LE(0, 0);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(1, 4);
  head[6] = 32;
  head[7] = 32;
  head[8] = 0;
  head[9] = 0;
  head.writeUInt16LE(1, 10);
  head.writeUInt16LE(32, 12);
  head.writeUInt32LE(png.length, 14);
  head.writeUInt32LE(22, 18);
  return Buffer.concat([head, png]);
}

const browser = await chromium.launch({ channel: 'msedge' });
try {
  for (const [name, size, ratio] of SIZES) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    const mark = Math.round(size * ratio);
    await page.setContent(`<!doctype html><body style="margin:0;background:${BG};width:${size}px;height:${size}px;display:grid;place-items:center"><div style="width:${mark}px;height:${mark}px">${svg}</div></body>`);
    const png = await page.screenshot({ omitBackground: false, clip: { x: 0, y: 0, width: size, height: size } });
    if (name === 'icon-32') await writeFile('favicon.ico', ico(png));
    else await writeFile(`public/icons/${name}.png`, png);
    await page.close();
  }
} finally {
  await browser.close();
}
console.log('icons: fertig');
