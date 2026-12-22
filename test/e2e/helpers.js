export const BASE = 'http://127.0.0.1:4173';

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
    if (!url.startsWith(BASE) && !url.startsWith('data:')) foreign.push(url);
  });
  page.on('console', (msg) => {
    if (/Content Security Policy/i.test(msg.text())) violations.push(msg.text());
    if (msg.type() === 'error') errors.push(msg.text());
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
          .filter((n) => !n.startsWith(location.origin) && !n.startsWith('data:')),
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
