import { test, expect } from '@playwright/test';
import { clearAll, guestBoard } from './helpers.js';
import { makeExport } from '../fixtures/make-export.mjs';

// QLT-02: harte INP-Prüfung (Event Timing, interactionId) bei 200 Tasks, Median aus 3.
test.setTimeout(120_000);

async function measure(page, action) {
  await page.evaluate(() => window.__inp.clear());
  await action();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 300))));
  return page.evaluate(() => Math.max(0, ...window.__inp.values()));
}

const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

test('INP bei 200 Tasks: Verschieben, Dialog, Filtern unter 200 ms', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
  const doc = makeExport({ tasks: 200 });
  await page.evaluate(async (d) => {
    const { parseExport } = await import('/src/data/export.js');
    const p = await parseExport(JSON.stringify(d));
    await window.joinBoard.repo.replaceAll(p.data);
  }, doc);
  await page.reload();
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  await page.evaluate(() => window.joinBoard.settled());
  await expect(page.locator('li[data-task-id]')).toHaveCount(200);
  await page.evaluate(() => {
    window.__inp = new Map();
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (!e.interactionId) continue;
        window.__inp.set(e.interactionId, Math.max(window.__inp.get(e.interactionId) ?? 0, e.duration));
      }
    }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  });

  const link = page.locator('section.column').first().locator('li[data-task-id] .card-title a').first();
  const results = { move: [], dialog: [], filter: [] };
  for (let i = 0; i < 3; i++) {
    results.move.push(await measure(page, async () => {
      await link.focus();
      await page.keyboard.press('Space');
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Space');
    }));
    // zurückschieben, damit jede Wiederholung gleich startet
    const moved = page.locator('section.column').nth(1).locator('li[data-task-id] .card-title a').first();
    await moved.focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('Space');
    await page.evaluate(() => window.joinBoard.settled());

    results.dialog.push(await measure(page, async () => {
      await link.click();
      await page.locator('#task-dialog[open]').waitFor();
    }));
    await page.keyboard.press('Escape');
    await page.locator('#task-dialog[open]').waitFor({ state: 'detached' }).catch(() => {});

    results.filter.push(await measure(page, async () => {
      await page.locator('#board-search').click();
      await page.keyboard.type('Aufgabe 1', { delay: 30 });
    }));
    await page.locator('#board-search').fill('');
    await page.evaluate(() => window.joinBoard.settled());
  }
  for (const [name, vals] of Object.entries(results)) {
    const m = Math.round(median(vals));
    test.info().annotations.push({ type: `inp-${name}`, description: `${m} ms (${vals.map(Math.round).join('/')})` });
    console.log(`INP ${name}: Median ${m} ms (${vals.map(Math.round).join(', ')})`);
    expect(m, `INP ${name}`).toBeLessThan(200);
  }
});
