import { test } from 'node:test';
import assert from 'node:assert/strict';

const MODULES = ['dom', 'announcer', 'dialog', 'menu', 'toast', 'modal', 'busy'];

for (const name of MODULES) {
  test(`src/ui/${name}.js lässt sich in Node importieren`, async () => {
    await import(`../../src/ui/${name}.js`);
  });
}

function stubDocument() {
  const make = (tag) => ({
    tag,
    className: '',
    attrs: {},
    children: [],
    dataset: {},
    setAttribute(k, v) { this.attrs[k] = v; },
    append(...c) { this.children.push(...c); },
  });
  globalThis.document = {
    createElement: make,
    createTextNode: (text) => ({ text }),
    createElementNS: (ns, tag) => make(tag),
  };
}

test('h(): Element, class, Textknoten statt Markup', async () => {
  stubDocument();
  try {
    const { h } = await import('../../src/ui/dom.js');
    const el = h('p', { class: 'a', id: 'x', hidden: true, nope: false }, '<b>x</b>', 3, null, ['y']);
    assert.equal(el.className, 'a');
    assert.equal(el.attrs.id, 'x');
    assert.equal(el.attrs.hidden, '');
    assert.ok(!('nope' in el.attrs));
    assert.deepEqual(el.children.map((c) => c.text), ['<b>x</b>', '3', 'y']);
  } finally {
    delete globalThis.document;
  }
});

test('h(): verbotene Attribute werfen', async () => {
  stubDocument();
  try {
    const { h } = await import('../../src/ui/dom.js');
    for (const name of ['style', 'onclick', 'onerror', 'innerHTML', 'outerHTML', 'srcdoc']) {
      assert.throws(() => h('div', { [name]: 'x' }), /verboten/, name);
    }
  } finally {
    delete globalThis.document;
  }
});

test('icon(): prüft den Namen', async () => {
  stubDocument();
  try {
    const { icon } = await import('../../src/ui/dom.js');
    const svg = icon('x');
    assert.equal(svg.children[0].attrs.href, '/public/icons/icons.svg#x');
    assert.throws(() => icon('x" onload="y'));
  } finally {
    delete globalThis.document;
  }
});

test('computeMenuPosition: Viewport-Begrenzung und Flip', async () => {
  const { computeMenuPosition } = await import('../../src/ui/menu.js');
  const p = computeMenuPosition({
    trigger: { left: 300, bottom: 100, right: 340 },
    menu: { width: 200, height: 150 },
    viewport: { width: 320, height: 640 },
    gap: 4,
    margin: 8,
  });
  assert.equal(p.top, 104);
  assert.ok(p.left <= 320 - 200 - 8 && p.left >= 8);
  const flip = computeMenuPosition({
    trigger: { left: 10, top: 560, bottom: 600, right: 50 },
    menu: { width: 100, height: 150 },
    viewport: { width: 400, height: 640 },
  });
  assert.equal(flip.top, 560 - 4 - 150);
});

test('Toast-Konstanten', async () => {
  const { MIN_DURATION, MAX_TOASTS } = await import('../../src/ui/toast.js');
  assert.equal(MIN_DURATION, 8000);
  assert.equal(MAX_TOASTS, 3);
});
