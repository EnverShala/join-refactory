// Farbmathematik fuer das Kontrast-Gate (keine Dependencies).
export function parseOklch(s) {
  const m = s.trim().match(/^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:deg)?(?:\s*\/\s*([\d.]+)(%?))?\s*\)$/i);
  if (!m) throw new Error(`Kein oklch(): ${s}`);
  return { L: m[2] ? +m[1] / 100 : +m[1], C: +m[3], h: +m[4], a: m[5] === undefined ? 1 : m[6] ? +m[5] / 100 : +m[5] };
}
export function oklchToLinearSrgb({ L, C, h }) {
  const hr = (h * Math.PI) / 180, a = C * Math.cos(hr), b = C * Math.sin(hr);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
}
const clamp01 = (x) => Math.min(1, Math.max(0, x));
export const toLinear = (c) => oklchToLinearSrgb(c).map(clamp01);
// Browser verrechnen Alpha im gamma-kodierten sRGB (CSS Color 4). Lineares Mischen war der Fehler CR-02.
const enc = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const dec = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const composite = (fg, alpha, bg) => fg.map((v, i) => dec(enc(v) * alpha + enc(bg[i]) * (1 - alpha)));
export const luminance = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
export const contrast = (a, b) => {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
export const toSrgb8 = (lin) => lin.map((c) => Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)));

const fromSrgb8 = (v) => { const c = v / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
function linearToOklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s];
}
export function hexToOklch(hex) {
  const h6 = hex.replace('#', '');
  const rgb = [0, 2, 4].map((i) => fromSrgb8(parseInt(h6.slice(i, i + 2), 16)));
  const [L, a, b] = linearToOklab(rgb);
  const C = Math.hypot(a, b);
  const h = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  return `oklch(${L.toFixed(4)} ${C.toFixed(4)} ${h.toFixed(2)})`;
}
const toLab = ({ L, C, h }) => [L, C * Math.cos((h * Math.PI) / 180), C * Math.sin((h * Math.PI) / 180)];
export function mixOklab(c1, c2, t) {
  const p = toLab(c1), q = toLab(c2);
  const [L, a, b] = p.map((v, i) => v + (q[i] - v) * t);
  return { L, C: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360, a: 1 };
}
