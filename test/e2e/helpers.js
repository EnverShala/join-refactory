export const BASE = 'http://127.0.0.1:4173';

/**
 * Die einzige erwartete Konsolenmeldung: Im statischen Betrieb ist die 404 der Modus-Probe das
 * vertragliche Signal "kein Server" (server-mode.js, WR-03). Der Browser protokolliert sie selbst,
 * das lässt sich aus der Seite nicht unterdrücken, und eine 200-Attrappe in serve.mjs würde nur den
 * Testserver verbiegen (im echten Static Hosting bliebe die Meldung).
 */
const EXPECTED_STATIC_PROBE = { url: `${BASE}/api/auth/config`, status: /\b404\b/ };

/** @param {import('@playwright/test').ConsoleMessage} msg */
function isExpectedProbe404(msg) {
  const { url } = msg.location();
  if (!url) return false;
  const { origin, pathname } = new URL(url);
  return `${origin}${pathname}` === EXPECTED_STATIC_PROBE.url && EXPECTED_STATIC_PROBE.status.test(msg.text());
}

/** Muss VOR der Navigation aufgerufen werden. */
export async function collectNetwork(page) {
  const foreign = [];
  const violations = [];
  const errors = [];
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1:4173)/, (r) => {
    foreign.push(r.request().url());
    return r.abort();
  });
  page.on('request', (req) => {
    const url = req.url();
    if (!url.startsWith(BASE) && !url.startsWith('data:') && !url.startsWith('blob:')) foreign.push(url);
  });
  page.on('console', (msg) => {
    if (/Content Security Policy/i.test(msg.text())) violations.push(msg.text());
    if (msg.type() === 'error' && !isExpectedProbe404(msg)) errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(String(err)));
  return {
    foreign,
    violations,
    errors,
    async finish() {
      const extra = await page.evaluate(() => ({
        csp: window.__csp ?? [],
        res: performance.getEntriesByType('resource')
          .map((e) => e.name)
          .filter((n) => !n.startsWith(location.origin) && !n.startsWith('data:') && !n.startsWith('blob:')),
      }));
      violations.push(...extra.csp);
      foreign.push(...extra.res);
    },
  };
}

export async function gotoClean(page, path) {
  const res = await page.goto(path);
  await page.waitForLoadState('networkidle');
  return res;
}

/**
 * Wartet, bis bootPage die Seite verdrahtet hat. Buttons ohne Standardverhalten (Gast-Login,
 * Passwortschalter, Popover-Auslöser der App) verschlucken sonst einen zu frühen Klick still.
 */
export async function waitReady(page) {
  await page.locator('html[data-ready]').waitFor({ state: 'attached' });
}

export async function gotoReady(page, path) {
  await page.goto(path);
  await waitReady(page);
}

/**
 * Dekodiert einen PNG-Puffer ohne Bibliothek in einer CSP-freien about:blank-Seite.
 * @param {import('@playwright/test').BrowserContext} context
 * @param {Buffer} pngBuffer
 * @returns {Promise<{ width: number, height: number, data: number[] }>}
 */
export async function readPixels(context, pngBuffer) {
  const blank = await context.newPage();
  try {
    await blank.goto('about:blank');
    return await blank.evaluate(async (b64) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const bmp = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
      const canvas = new OffscreenCanvas(bmp.width, bmp.height);
      const ctx = canvas.getContext('2d');
      ctx.drawImage(bmp, 0, 0);
      const img = ctx.getImageData(0, 0, bmp.width, bmp.height);
      return { width: bmp.width, height: bmp.height, data: Array.from(img.data) };
    }, pngBuffer.toString('base64'));
  } finally {
    await blank.close();
  }
}

/** Gast-Session einmalig pro Tab setzen (nach Logout nicht erneut). Vor der Navigation aufrufen. */
export async function asGuestSession(page) {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('e2e.seeded')) {
      sessionStorage.setItem('e2e.seeded', '1');
      sessionStorage.setItem('join.session', JSON.stringify({ accountId: 'guest' }));
    }
  });
}

/** Löscht Storage und alle join-IndexedDBs der aktuellen Origin. */
export async function clearAll(page) {
  await page.evaluate(async () => {
    localStorage.clear();
    sessionStorage.clear();
    const dbs = (await indexedDB.databases?.()) ?? [];
    await Promise.all(dbs.filter((d) => d.name?.startsWith('join')).map((d) => new Promise((res) => {
      const r = indexedDB.deleteDatabase(d.name);
      r.onsuccess = r.onerror = r.onblocked = () => res();
    })));
  });
}

/** Login als Gast, dann Board öffnen und warten, bis es geladen ist. */
export async function guestBoard(page) {
  await gotoReady(page, '/login');
  await page.getByRole('button', { name: 'Als Gast fortfahren' }).click();
  await page.waitForURL(/\/dashboard$/);
  await page.goto('/board');
  await page.locator('.board:not([aria-busy="true"])').waitFor();
  // aria-busy endet vor dem Ende des Boots (Toolbar, Task-Dialog, Archiv folgen noch).
  await waitReady(page);
}

/** columnId -> Task-IDs in DOM-Reihenfolge. */
export async function cardOrder(page) {
  return page.evaluate(() => Object.fromEntries([...document.querySelectorAll('ul.cards[data-column-id]')]
    .map((ul) => [ul.dataset.columnId, [...ul.querySelectorAll(':scope > li[data-task-id]')].map((li) => li.dataset.taskId)])));
}

/** Spalten-IDs in Spaltenreihenfolge. */
export async function columnIds(page) {
  return page.evaluate(() => [...document.querySelectorAll('section.column')].map((s) => s.dataset.columnId));
}
