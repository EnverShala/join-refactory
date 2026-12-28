import { test, expect } from '@playwright/test';
import { clearAll, guestBoard } from './helpers.js';
import { makeExport } from '../fixtures/make-export.mjs';

// QLT-02: harte INP-Prüfung (Event Timing, interactionId) bei 200 Tasks.
//
// Messrauschen: Ist die Windows-Sitzung gesperrt oder der Bildschirm abgeschaltet, staut die
// GPU-Präsentation (Hardware-Compositing) etwa jede Sekunde für 300 bis 600 ms, auch auf einer leeren
// Seite und ohne jede Long Task (Debug perf-inp-erste-runden). Deshalb läuft test:perf in `npm test`
// vor test:e2e: Die E2E-Suite dauert länger als der übliche Bildschirm-Timeout. Die Umgebungsprobe
// unten macht den Zustand im Log sichtbar. Zwei harte Grenzen:
//  1. Verarbeitungszeit der Handler (JS-Anteil der App) jeder Interaktion: Maximum < 200 ms.
//  2. Volle Event-Dauer (inkl. Präsentation): 30. Perzentil der Stichprobe < 200 ms.
//     Echte Regressionen (teures Rendern) verschieben alle Stichproben, Compositor-Ausreißer nicht.
test.setTimeout(240_000);

const LIMIT = 200;
const RUNS = 6;

const quantile = (a, q) => [...a].sort((x, y) => x - y)[Math.floor(a.length * q)];

async function frame(page, ms) {
  await page.evaluate((w) => new Promise((r) => requestAnimationFrame(() => setTimeout(r, w))), ms);
}

/** Läuft die Aktion und liefert die größte Event-Dauer der dabei entstandenen Interaktionen. */
async function measure(page, action) {
  await page.evaluate(() => window.__inp.clear());
  await action();
  await frame(page, 300);
  return page.evaluate(() => Math.max(0, ...window.__inp.values()));
}

/**
 * Umgebungsprobe: Tastendrücke auf einer fast leeren Seite. Langsame Interaktionen hier liegen an
 * GPU bzw. Compositor (z. B. gesperrte Sitzung), nicht an Join. Nur Diagnose, kein Prüfkriterium.
 */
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

/** Eine Taste, dann Frame und Ruhe abwarten: Tasten nacheinander wie ein Mensch, nicht im Millisekundentakt. */
async function pressSettled(page, key) {
  await page.keyboard.press(key);
  await frame(page, 200);
}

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
    window.__js = 0;
    new PerformanceObserver((list) => {
      for (const e of list.getEntries()) {
        if (!e.interactionId) continue;
        window.__inp.set(e.interactionId, Math.max(window.__inp.get(e.interactionId) ?? 0, e.duration));
        window.__js = Math.max(window.__js, e.processingEnd - e.processingStart);
      }
    }).observe({ type: 'event', durationThreshold: 16, buffered: true });
  });

  const col = (n) => page.locator('section.column').nth(n).locator('li[data-task-id] .card-title a').first();
  /** Eine Messrunde: Aufwärmdurchlauf plus RUNS gezählte Durchläufe. */
  async function round() {
    const results = { move: [], dialog: [], filter: [] };
    const moveBy = async (from, key) => {
      results.move.push(await measure(page, async () => {
        await col(from).focus();
        await pressSettled(page, 'Space');
        await pressSettled(page, key);
        await pressSettled(page, 'Space');
      }));
    };
    // Durchlauf 0 ist Aufwärmen (JIT, erste View Transition) und zählt nicht.
    for (let i = 0; i < RUNS + 1; i++) {
      const warm = i === 0;
      await moveBy(0, 'ArrowRight');
      await moveBy(1, 'ArrowLeft'); // zurück, damit jeder Durchlauf gleich startet
      await page.evaluate(() => window.joinBoard.settled());
      if (warm) results.move.length = 0;

      const d = await measure(page, async () => {
        await col(0).click();
        await page.locator('#task-dialog[open]').waitFor();
      });
      await page.keyboard.press('Escape');
      await page.locator('#task-dialog[open]').waitFor({ state: 'detached' }).catch(() => {});

      const f = await measure(page, async () => {
        await page.locator('#board-search').click();
        await page.keyboard.type('Aufgabe 1', { delay: 30 });
      });
      await page.locator('#board-search').fill('');
      await page.evaluate(() => window.joinBoard.settled());
      if (!warm) { results.dialog.push(d); results.filter.push(f); }
    }
    return results;
  }
  // Bis zu 3 Messrunden: Der Testrechner hängt zeitweise ganze Läufe in einen langsamen
  // Präsentationsmodus (alle Stichproben 300 bis 500 ms). Eine echte Regression fällt in jeder Runde durch.
  let results;
  let q;
  for (let attempt = 1; attempt <= 3; attempt++) {
    results = await round();
    q = Object.fromEntries(Object.entries(results).map(([k, v]) => [k, Math.round(quantile(v, 0.3))]));
    console.log(`INP Runde ${attempt}: ${JSON.stringify(q)}`);
    if (Object.values(q).every((v) => v < LIMIT)) break;
  }

  const env = await probeEnvironment(page.context());
  test.info().annotations.push({ type: 'inp-env', description: env });
  console.log(`INP Umgebungsprobe: ${env}`);

  const js = Math.round(await page.evaluate(() => window.__js));
  test.info().annotations.push({ type: 'inp-js-max', description: `${js} ms` });
  console.log(`INP JS-Anteil (max): ${js} ms`);
  expect(js, 'Handler-Verarbeitungszeit').toBeLessThan(LIMIT);

  for (const [name, vals] of Object.entries(results)) {
    const qv = q[name];
    const text = `${qv} ms (${vals.map(Math.round).join('/')})`;
    test.info().annotations.push({ type: `inp-${name}`, description: text });
    console.log(`INP ${name}: P30 ${text}`);
    expect(qv, `INP ${name}`).toBeLessThan(LIMIT);
  }
});
