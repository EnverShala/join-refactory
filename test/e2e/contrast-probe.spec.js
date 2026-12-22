import { test, expect } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { toLinear, toSrgb8 } from '../../tools/color.mjs';
import { parseTokens } from '../../tools/contrast.mjs';
import { gotoClean, readPixels } from './helpers.js';

const TOKENS = ['bg', 'text', 'muted', 'accent', 'border-control', 'focus', 'on-grad', 'grad-a', 'danger-fill', 'avatar-1'];
const tokens = parseTokens(readFileSync('styles/10-tokens.css', 'utf8'));

for (const theme of ['light', 'dark']) {
  test(`gerenderte Token-Farben entsprechen dem Kontrast-Skript (${theme})`, async ({ browser }) => {
    const context = await browser.newContext({ colorScheme: theme });
    const page = await context.newPage();
    await gotoClean(page, '/styleguide');
    for (const name of TOKENS) {
      expect(tokens[name], `Token --${name}`).toBeTruthy();
      await page.evaluate((n) => {
        document.getElementById('probe')?.remove();
        const el = document.createElement('div');
        el.id = 'probe';
        el.style.setProperty('position', 'fixed');
        el.style.setProperty('inset', '0 auto auto 0');
        el.style.setProperty('width', '8px');
        el.style.setProperty('height', '8px');
        el.style.setProperty('z-index', '2147483647');
        el.style.setProperty('background', `var(--${n})`);
        document.body.append(el);
      }, name);
      const buf = await page.screenshot({ clip: { x: 2, y: 2, width: 1, height: 1 } });
      const { data } = await readPixels(context, buf);
      const expected = toSrgb8(toLinear(tokens[name][theme]));
      const exp = Array.isArray(expected) ? expected : [expected.r, expected.g, expected.b];
      for (let i = 0; i < 3; i++) {
        expect(Math.abs(data[i] - exp[i]), `--${name} ${theme} Kanal ${i}: gerendert ${data.slice(0, 3)} erwartet ${exp}`).toBeLessThanOrEqual(2);
      }
    }
    await context.close();
  });
}

test('Kontrast-Skript (Glas-Gate) endet mit Exit 0', () => {
  expect(() => execFileSync('node', ['tools/contrast.mjs'], { stdio: 'pipe' })).not.toThrow();
});
