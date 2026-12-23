import { test, expect } from '@playwright/test';
import { clearAll, guestBoard } from './helpers.js';

// Weiche INP-Probe: harte Grenze folgt in Phase 7 (QLT-02).
test('Filtern bei 200 Tasks: maximale Event-Dauer', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
  await page.evaluate(async () => {
    const b = window.joinBoard;
    const cols = await b.repo.columns.list();
    for (let i = 0; i < 200; i++) {
      await b.repo.tasks.create({
        title: `Perf Aufgabe ${i}`, columnId: cols[i % cols.length].id,
        priority: ['urgent', 'medium', 'low'][i % 3], description: `Beschreibung ${i}`,
      });
    }
    await b.settled();
    window.__maxEvent = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) window.__maxEvent = Math.max(window.__maxEvent, e.duration);
    }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  });
  await page.locator('#board-search').click();
  await page.keyboard.type('Aufgabe 1', { delay: 30 });
  await page.keyboard.press('Control+a');
  await page.keyboard.type('Perf Auf', { delay: 30 });
  for (let i = 0; i < 2; i++) {
    await page.locator('[popovertarget="filter-priority"]').click();
    await page.locator('#filter-priority input').first().click();
    await page.keyboard.press('Escape');
  }
  await page.waitForTimeout(800);
  const max = await page.evaluate(() => window.__maxEvent);
  test.info().annotations.push({ type: 'max-event-ms', description: String(Math.round(max)) });
  console.log(`INP-Probe max Event-Dauer: ${Math.round(max)} ms`);
  expect.soft(max).toBeLessThan(200);
});
