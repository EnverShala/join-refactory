// Quick 261230-wa5: kein Fokus beim Seitenstart, Cursor/Hover/Active-Rückmeldung, Datumsfeld.
import { test, expect } from '@playwright/test';
import { clearAll, gotoReady, guestBoard, waitReady } from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/login');
  await clearAll(page);
  await guestBoard(page);
});

const style = (locator, prop) => locator.evaluate((el, p) => getComputedStyle(el)[p], prop);
const cursor = (locator) => style(locator, 'cursor');
/** Anzahl der Verlaufsebenen im background-image. */
const layers = async (locator) => ((await style(locator, 'backgroundImage')).match(/linear-gradient\(/g) ?? []).length;

async function newTaskDialog(page) {
  await page.goto('/board?new=1');
  await waitReady(page);
  const dialog = page.locator('dialog.task-dialog');
  await expect(dialog.locator('#dueDate')).toBeVisible();
  return dialog;
}

for (const path of ['/board', '/contacts', '/dashboard', '/settings']) {
  test(`Seitenstart ${path}: nichts fokussiert, erstes Tab trifft den Skip-Link`, async ({ page }) => {
    await gotoReady(page, path);
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
    await page.keyboard.press('Tab');
    await expect(page.locator('.skip')).toBeFocused();
  });
}

test('Cursor: Karte, Kontaktzeile, Palette-Option, Priorität, Checkbox-Zeile', async ({ page }) => {
  // Die ganze Karte ist über ::after des Titellinks klickbar.
  expect(await cursor(page.locator('.card-task .card-title a').first())).toBe('pointer');

  await page.locator('[data-action="open-palette"]').click();
  expect(await cursor(page.locator('.palette-option').first())).toBe('pointer');
  await page.keyboard.press('Escape');

  const dialog = await newTaskDialog(page);
  for (const selector of ['.choice-card', '.choice-row', '.choice-row input', '.choice-chip']) {
    expect(await cursor(dialog.locator(selector).first()), selector).toBe('pointer');
  }

  await gotoReady(page, '/contacts');
  expect(await cursor(page.locator('a.contact-row').first())).toBe('pointer');
});

test('Hover: Kontaktzeile, Ghost-Knopf und Nav-Eintrag ändern ihre Fläche', async ({ page }) => {
  const ghost = page.locator('[data-column-menu]').first();
  expect(await layers(ghost)).toBe(0);
  await ghost.hover();
  await expect.poll(() => layers(ghost)).toBe(1);

  const nav = page.locator('.sidebar .nav-item:not([aria-current])').first();
  const navIdle = await style(nav, 'backgroundColor');
  await nav.hover();
  await expect.poll(() => style(nav, 'backgroundColor')).not.toBe(navIdle);

  await gotoReady(page, '/contacts');
  const row = page.locator('a.contact-row').nth(1);
  const rowIdle = await style(row, 'backgroundColor');
  await row.hover();
  await expect.poll(() => style(row, 'backgroundColor')).not.toBe(rowIdle);

  // Logo-Link auf Hilfe- und Rechtsseiten (ohne Unterstreichung) bekommt eine Hover-Fläche.
  await page.goto('/help.de');
  const brand = page.locator('.legal-brand');
  const brandIdle = await style(brand, 'backgroundColor');
  await brand.hover();
  await expect.poll(() => style(brand, 'backgroundColor')).not.toBe(brandIdle);
});

test('Primärknopf: Hover und Active legen Ebenen über den Verlauf, auch ohne Bewegung', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const dialog = await newTaskDialog(page);
  const primary = dialog.locator('button[type="submit"][data-variant="primary"]');
  expect(await layers(primary)).toBe(1);
  const gradient = await style(primary, 'backgroundImage');
  await primary.hover();
  await expect.poll(() => layers(primary)).toBe(2);
  // Der Verlauf selbst bleibt erhalten, die Überlagerung liegt darüber.
  expect(await style(primary, 'backgroundImage')).toContain(gradient);
  expect(await style(primary, 'transform')).toBe('none');
  await page.mouse.down();
  await expect.poll(() => layers(primary)).toBe(3);
  expect(await style(primary, 'backgroundImage')).toContain(gradient);
  // Neben dem Knopf loslassen: kein Absenden.
  await page.mouse.move(1, 1);
  await page.mouse.up();
});

test('Datumsfeld: Kalender-Icon mit Zeiger-Cursor und mindestens 24×24 px', async ({ page }) => {
  await newTaskDialog(page);
  // Das Pseudo-Element liegt im Browser-Schatten-DOM; nur das DevTools-Protokoll liest seinen Stil.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable');
  await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: -1, pierce: true });
  const find = (node, test_) => {
    if (test_(node)) return node;
    for (const child of [...(node.shadowRoots ?? []), ...(node.children ?? [])]) {
      const hit = find(child, test_);
      if (hit) return hit;
    }
    return null;
  };
  const attr = (node, name) => {
    const list = node.attributes ?? [];
    const i = list.findIndex((v, n) => n % 2 === 0 && v === name);
    return i < 0 ? null : list[i + 1];
  };
  const input = find(root, (n) => attr(n, 'id') === 'dueDate');
  const indicator = find(input, (n) => attr(n, 'pseudo') === '-webkit-calendar-picker-indicator');
  expect(indicator).not.toBeNull();
  const read = async (name) => {
    const { computedStyle } = await cdp.send('CSS.getComputedStyleForNode', { nodeId: indicator.nodeId });
    return computedStyle.find((p) => p.name === name)?.value;
  };
  expect(await read('cursor')).toBe('pointer');
  const idle = await read('background-color');
  const { model } = await cdp.send('DOM.getBoxModel', { nodeId: indicator.nodeId });
  expect(model.width).toBeGreaterThanOrEqual(24);
  expect(model.height).toBeGreaterThanOrEqual(24);
  await page.locator('#dueDate').hover();
  await expect.poll(() => read('background-color')).not.toBe(idle);
  await expect.poll(() => read('opacity')).toBe('1');
});

test.describe('Touch ohne Hover', () => {
  test.use({ hasTouch: true, isMobile: true });

  test('die Hover-Regeln greifen nicht (Media-Bedingung)', async ({ page }) => {
    expect(await page.evaluate(() => matchMedia('(hover: hover)').matches)).toBe(false);
  });
});
