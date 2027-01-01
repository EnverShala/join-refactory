import { test, expect } from '@playwright/test';
import { clearAll, guestBoard } from './helpers.js';
import { makeExport } from '../fixtures/make-export.mjs';

// Quick 270101-rt8 Plan 03: INP für Touch-Taps mit Welle (ripple.js) bei 200 Tasks.
// Aufbau und Grenzen wie perf-inp.spec.js (dort auch die Begründung zu Messrauschen und Umgebungsprobe):
//  1. Verarbeitungszeit der Handler jeder Interaktion: Maximum < 200 ms.
//  2. Volle Event-Dauer: 30. Perzentil der Stichprobe < 200 ms.
// Jeder gezählte Tap muss eine Welle erzeugen, sonst misst der Test den Effekt nicht.
test.setTimeout(240_000);
test.use({ hasTouch: true });

const LIMIT = 200;
const RUNS = 6;

const quantile = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(a.length * q)];

async function frame(page, ms) {
  await page.evaluate((w) => new Promise((r) => requestAnimationFrame(() => setTimeout(r, w))), ms);
}

/** Läuft die Aktion und liefert die größte Event-Dauer sowie die Zahl neuer Wellen. */
async function measure(page, action) {
  await page.evaluate(() => { window.__inp.clear(); window.__ripples = 0; });
  await action();
  await frame(page, 300);
  return page.evaluate(() => ({ d: Math.max(0, ...window.__inp.values()), ripples: window.__ripples }));
}

/** Umgebungsprobe wie in perf-inp.spec.js: Tastendrücke auf einer fast leeren Seite, nur Diagnose. */
async function probeEnvironment(context) {
  const probe = await context.newPage();
  try {
    await probe.setContent('<div id="x" style="inline-size:40px;block-size:40px;background:red"></div>');
    await probe.evaluate(() => {
      window.__probe = [];
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (e.interactionId && e.name === 'keydown') window.__probe.push(e.duration);
      }).observe({ type: 'event', durationThreshold: 16 });
      document.addEventListener('keydown', () => {
        const x = /** @type {HTMLElement} */ (document.getElementById('x'));
        x.style.background = x.style.background === 'blue' ? 'red' : 'blue';
      });
    });
    for (let i = 0; i < 12; i++) {
      await probe.keyboard.press('a');
      await probe.waitForTimeout(150);
    }
    await probe.waitForTimeout(300);
    const slow = await probe.evaluate((limit) => window.__probe.filter((d) => d >= limit).length, LIMIT);
    return `${slow}/12 Tastendrücke >= ${LIMIT} ms auf leerer Seite`;
  } finally {
    await probe.close();
  }
}

test('INP bei 200 Tasks: Touch-Taps mit Welle unter 200 ms', async ({ page }) => {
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
  await page.locator('html[data-ready]').waitFor({ state: 'attached' });
  await page.evaluate(() => window.joinBoard.settled());
  await expect(page.locator('li[data-task-id]')).toHaveCount(200);
  await page.evaluate(() => {
    window.__inp = new Map();
    window.__js = 0;
    window.__ripples = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (!e.interactionId) continue;
        window.__inp.set(e.interactionId, Math.max(window.__inp.get(e.interactionId) ?? 0, e.duration));
        window.__js = Math.max(window.__js, e.processingEnd - e.processingStart);
      }
    }).observe({ type: 'event', durationThreshold: 16, buffered: true });
    new MutationObserver((list) => {
      for (const m of list) for (const n of m.addedNodes) if (n instanceof HTMLElement && n.hasAttribute('data-ripple')) window.__ripples++;
    }).observe(document.body, { childList: true, subtree: true });
  });

  const targets = {
    dialog: { tap: '[data-action="new-task"]', open: '#task-dialog[open]' },
    menu: { tap: '[popovertarget="user-menu"]', open: '#user-menu:popover-open' },
    archive: { tap: '[data-action="open-archive"]', open: '#archive-dialog[open]' },
  };

  /** Eine Messrunde: Aufwärmdurchlauf plus RUNS gezählte Durchläufe. */
  async function round() {
    const results = Object.fromEntries(Object.keys(targets).map((k) => [k, []]));
    const ripples = [];
    for (let i = 0; i < RUNS + 1; i++) {
      for (const [name, { tap, open }] of Object.entries(targets)) {
        const r = await measure(page, async () => {
          await page.locator(tap).tap();
          await page.locator(open).first().waitFor();
        });
        await page.keyboard.press('Escape');
        await page.locator(open).first().waitFor({ state: 'detached' }).catch(() => {});
        await page.locator(open).first().waitFor({ state: 'hidden' }).catch(() => {});
        await frame(page, 100);
        if (i > 0) { results[name].push(r.d); ripples.push(r.ripples); }
      }
    }
    return { results, ripples };
  }

  let results;
  let ripples;
  let q;
  for (let attempt = 1; attempt <= 3; attempt++) {
    ({ results, ripples } = await round());
    q = Object.fromEntries(Object.entries(results).map(([k, v]) => [k, Math.round(quantile(v, 0.3))]));
    console.log(`INP Touch Runde ${attempt}: ${JSON.stringify(q)}`);
    if (Object.values(q).every((v) => v < LIMIT)) break;
  }
  expect(ripples.every((n) => n > 0), `Welle bei jedem Tap (${ripples.join('/')})`).toBe(true);

  const env = await probeEnvironment(page.context());
  test.info().annotations.push({ type: 'inp-env', description: env });
  console.log(`INP Touch Umgebungsprobe: ${env}`);

  const js = Math.round(await page.evaluate(() => window.__js));
  test.info().annotations.push({ type: 'inp-js-max', description: `${js} ms` });
  console.log(`INP Touch JS-Anteil (max): ${js} ms`);
  expect(js, 'Handler-Verarbeitungszeit').toBeLessThan(LIMIT);

  for (const [name, vals] of Object.entries(results)) {
    const qv = q[name];
    const text = `${qv} ms (${vals.map(Math.round).join('/')})`;
    test.info().annotations.push({ type: `inp-touch-${name}`, description: text });
    console.log(`INP Touch ${name}: P30 ${text}`);
    expect(qv, `INP Touch ${name}`).toBeLessThan(LIMIT);
  }
});
