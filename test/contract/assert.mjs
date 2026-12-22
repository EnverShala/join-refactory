// Mini-Assert für den Browser (kein node:assert dort). Bewusst importfrei.
function show(v) {
  try { return JSON.stringify(v) ?? String(v); } catch { return String(v); }
}

function same(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  const kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => Object.hasOwn(b, k) && same(a[k], b[k]));
}

export const assert = {
  equal(a, b, msg) {
    if (!Object.is(a, b)) throw new Error(msg ?? `expected ${show(b)}, got ${show(a)}`);
  },
  deepEqual(a, b, msg) {
    if (!same(a, b)) throw new Error(msg ?? `expected ${show(b)}, got ${show(a)}`);
  },
  ok(v, msg) {
    if (!v) throw new Error(msg ?? `expected truthy, got ${show(v)}`);
  },
  async rejectsCode(fn, code) {
    let err;
    try {
      await fn();
    } catch (e) {
      err = e;
    }
    if (err === undefined) throw new Error(`expected rejection with code ${code}, got none`);
    if (err?.code !== code) throw new Error(`expected code ${code}, got ${show(err?.code)}`);
  },
};
