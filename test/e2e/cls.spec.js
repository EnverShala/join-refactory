import { test, expect } from '@playwright/test';

// Annahme A2: Schriftwechsel (Fallback -> Manrope) verursacht kaum Layout-Shift.
for (const path of ['/', '/styleguide']) {
  test(`CLS beim Font-Swap ${path}`, async ({ page }) => {
    await page.addInitScript(() => {
      window.__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(500);
    const cls = await page.evaluate(() => window.__cls);
    expect(cls).toBeLessThan(0.1);
  });
}
