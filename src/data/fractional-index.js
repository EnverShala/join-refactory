// @ts-check
// Fractional Index, Base62. Algorithmus nach David Greenspan / rocicorp/fractional-indexing (CC0).
const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const SMALLEST = 'A' + '0'.repeat(26);

/** @param {string} head */
function intLength(head) {
  if (head >= 'a' && head <= 'z') return head.charCodeAt(0) - 97 + 2;
  if (head >= 'A' && head <= 'Z') return 90 - head.charCodeAt(0) + 2;
  throw new Error('invalid order key head: ' + head);
}
/** @param {string} key */
function intPart(key) {
  const n = intLength(key[0]);
  if (n > key.length) throw new Error('invalid order key: ' + key);
  return key.slice(0, n);
}
/** @param {string} key */
function validate(key) {
  if (key === SMALLEST) throw new Error('invalid order key: ' + key);
  const i = intPart(key);
  if (key.slice(i.length).endsWith('0')) throw new Error('invalid order key: ' + key);
}
/**
 * true, wenn keyBetween den Schlüssel als Nachbarn akzeptiert (gültiger Kopf, vollständiger
 * Ganzzahlteil, keine abschließende 0, nicht der kleinste Schlüssel). Prüft nicht den Zeichensatz.
 * @param {string} key
 */
export function isValidKey(key) {
  try {
    validate(key);
    return true;
  } catch {
    return false;
  }
}
/** @param {string} a @param {string | null} b @returns {string} */
function midpoint(a, b) {
  if (b !== null && a >= b) throw new Error(`${a} >= ${b}`);
  if (a.endsWith('0') || (b && b.endsWith('0'))) throw new Error('trailing zero');
  if (b) {
    let n = 0;
    while ((a[n] || '0') === b[n]) n++;
    if (n > 0) return b.slice(0, n) + midpoint(a.slice(n), b.slice(n));
  }
  const da = a ? DIGITS.indexOf(a[0]) : 0;
  const db = b !== null ? DIGITS.indexOf(b[0]) : DIGITS.length;
  if (db - da > 1) return DIGITS[Math.round(0.5 * (da + db))];
  if (b && b.length > 1) return b.slice(0, 1);
  return DIGITS[da] + midpoint(a.slice(1), null);
}
/** @param {string} x @returns {string | null} */
function increment(x) {
  const head = x[0];
  const digs = x.slice(1).split('');
  let carry = true;
  for (let i = digs.length - 1; carry && i >= 0; i--) {
    const d = DIGITS.indexOf(digs[i]) + 1;
    if (d === DIGITS.length) digs[i] = '0';
    else { digs[i] = DIGITS[d]; carry = false; }
  }
  if (carry) {
    if (head === 'z') return null;
    const h = head === 'Z' ? 'a' : String.fromCharCode(head.charCodeAt(0) + 1);
    const dl = intLength(h) - intLength(head);
    if (dl > 0) digs.push('0'); else if (dl < 0) digs.pop();
    return h + digs.join('');
  }
  return head + digs.join('');
}
/** @param {string} x @returns {string | null} */
function decrement(x) {
  const head = x[0];
  const digs = x.slice(1).split('');
  let borrow = true;
  for (let i = digs.length - 1; borrow && i >= 0; i--) {
    const d = DIGITS.indexOf(digs[i]) - 1;
    if (d === -1) digs[i] = DIGITS[DIGITS.length - 1];
    else { digs[i] = DIGITS[d]; borrow = false; }
  }
  if (borrow) {
    if (head === 'A') return null;
    const h = head === 'a' ? 'Z' : String.fromCharCode(head.charCodeAt(0) - 1);
    const dl = intLength(h) - intLength(head);
    if (dl > 0) digs.push('z'); else if (dl < 0) digs.pop();
    return h + digs.join('');
  }
  return head + digs.join('');
}

/**
 * Schlüssel strikt zwischen a und b (null = Anfang/Ende).
 * @param {string | null} a
 * @param {string | null} b
 * @returns {string}
 */
export function keyBetween(a, b) {
  if (a !== null) validate(a);
  if (b !== null) validate(b);
  if (a !== null && b !== null && a >= b) throw new Error(`${a} >= ${b}`);
  if (a === null) {
    if (b === null) return 'a0';
    const ib = intPart(b);
    const fb = b.slice(ib.length);
    if (ib === SMALLEST) return ib + midpoint('', fb);
    if (ib < b) return ib;
    const res = decrement(ib);
    if (res === null) throw new Error('cannot decrement any more');
    return res;
  }
  if (b === null) {
    const ia = intPart(a);
    const i = increment(ia);
    return i === null ? ia + midpoint(a.slice(ia.length), null) : i;
  }
  const ia = intPart(a);
  const ib = intPart(b);
  if (ia === ib) return ia + midpoint(a.slice(ia.length), b.slice(ib.length));
  const i = increment(ia);
  if (i === null) throw new Error('cannot increment any more');
  return i < b ? i : ia + midpoint(a.slice(ia.length), null);
}

/**
 * n Schlüssel zwischen a und b, aufsteigend sortiert (für Neu-Nummerierung/Seed).
 * @param {string | null} a
 * @param {string | null} b
 * @param {number} n
 * @returns {string[]}
 */
export function keysBetween(a, b, n) {
  if (n <= 0) return [];
  if (n === 1) return [keyBetween(a, b)];
  if (b === null) {
    let c = keyBetween(a, b);
    const out = [c];
    for (let i = 1; i < n; i++) out.push((c = keyBetween(c, b)));
    return out;
  }
  if (a === null) {
    let c = keyBetween(a, b);
    const out = [c];
    for (let i = 1; i < n; i++) out.push((c = keyBetween(a, c)));
    return out.reverse();
  }
  const mid = Math.floor(n / 2);
  const c = keyBetween(a, b);
  return [...keysBetween(a, c, mid), c, ...keysBetween(c, b, n - mid - 1)];
}
