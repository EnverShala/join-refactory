// @ts-check
// Bild-Pipeline (TSK-02, D-09): Magic-Byte-Erkennung, Limits, Re-Encode ohne EXIF/GPS.
import { LIMITS } from '../data/schema.js';

export const MAX_IMAGES = 10;
export const MAX_PIXELS = 50e6;

export class ImageError extends Error {
  /** @param {'type'|'too_large'|'limit'|'decode'|'too_many_pixels'|'encode'} code */
  constructor(code) {
    super(code);
    this.name = 'ImageError';
    this.code = code;
  }
}

/** @param {Uint8Array} b @returns {'jpeg'|'png'|'webp'|'gif'|null} */
export function sniffImageType(b) {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpeg';
  if (b.length >= 4 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return 'png';
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46
    && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'webp';
  if (b.length >= 4 && b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'gif';
  return null;
}

/** @param {{size: number, existingCount: number, pendingCount: number}} o */
export function checkLimits({ size, existingCount, pendingCount }) {
  if (size > LIMITS.attachmentBytes) return 'too_large';
  if (existingCount + pendingCount >= MAX_IMAGES) return 'limit';
  return null;
}

/** @param {number} w @param {number} h @param {number} max */
export function fitWithin(w, h, max) {
  const scale = Math.min(1, max / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * scale)), h: Math.max(1, Math.round(h * scale)) };
}

/** @param {string} name @param {'image/webp'|'image/jpeg'|string} outType */
export function sanitizeFileName(name, outType) {
  // eslint-disable-next-line no-control-regex
  let base = String(name).replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, '');
  base = base.replace(/[/\\]/g, '_').replace(/\.[^.]*$/, '').trim() || 'image';
  const ext = outType === 'image/webp' ? '.webp' : '.jpg';
  return base.slice(0, LIMITS.attachmentName - ext.length) + ext;
}

/** @param {Uint8Array} bytes */
export function hasExif(bytes) {
  for (let i = 0; i + 10 < bytes.length; i++) {
    if (bytes[i] === 0xff && bytes[i + 1] === 0xe1 && bytes[i + 4] === 0x45 && bytes[i + 5] === 0x78
      && bytes[i + 6] === 0x69 && bytes[i + 7] === 0x66) return true;
  }
  return false;
}

/**
 * Liest Breite/Höhe aus dem Header, ohne zu dekodieren (WR-02, Dekompressionsbombe).
 * @param {Uint8Array} b @param {'jpeg'|'png'|'webp'|'gif'} kind
 * @returns {{w: number, h: number}|null}
 */
export function readImageSize(b, kind) {
  const u16 = (/** @type {number} */ i) => (b[i] << 8) | b[i + 1];
  const le16 = (/** @type {number} */ i) => b[i] | (b[i + 1] << 8);
  const le24 = (/** @type {number} */ i) => b[i] | (b[i + 1] << 8) | (b[i + 2] << 16);
  if (kind === 'png') return b.length >= 24 ? { w: u16(16) * 65536 + u16(18), h: u16(20) * 65536 + u16(22) } : null;
  if (kind === 'gif') return b.length >= 10 ? { w: le16(6), h: le16(8) } : null;
  if (kind === 'webp' && b.length >= 30) {
    const fourcc = String.fromCharCode(b[12], b[13], b[14], b[15]);
    if (fourcc === 'VP8X') return { w: le24(24) + 1, h: le24(27) + 1 };
    if (fourcc === 'VP8L') {
      const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
      return { w: (bits & 0x3fff) + 1, h: ((bits >>> 14) & 0x3fff) + 1 };
    }
    if (fourcc === 'VP8 ') return { w: le16(26) & 0x3fff, h: le16(28) & 0x3fff };
    return null;
  }
  if (kind === 'jpeg') {
    let i = 2;
    while (i + 9 < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const m = b[i + 1];
      if (m === 0xff || m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { w: u16(i + 7), h: u16(i + 5) };
      i += 2 + u16(i + 2);
    }
    return null;
  }
  return null;
}

/** @param {any} canvas @param {string} type @param {number} quality @returns {Promise<Blob|null>} */
function toBlob(canvas, type, quality) {
  if (typeof canvas.convertToBlob === 'function') return canvas.convertToBlob({ type, quality }).catch(() => null);
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * @param {File} file
 * @param {{existingCount?: number, pendingCount?: number, maxEdge?: number, quality?: number}} [opts]
 */
export async function processImage(file, { existingCount = 0, pendingCount = 0, maxEdge = 2000, quality = 0.85 } = {}) {
  const limit = checkLimits({ size: file.size, existingCount, pendingCount });
  if (limit) throw new ImageError(/** @type {'too_large'|'limit'} */ (limit));
  const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const kind = sniffImageType(head);
  if (!kind) throw new ImageError('type');
  // Header-Check vor createImageBitmap: JPEG-SOF kann hinter EXIF liegen, daher bis 256 KB lesen.
  const hdr = new Uint8Array(await file.slice(0, kind === 'jpeg' ? 262144 : 32).arrayBuffer());
  const dim = readImageSize(hdr, kind);
  if (dim && dim.w * dim.h > MAX_PIXELS) throw new ImageError('too_many_pixels');
  let bmp;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new ImageError('decode');
  }
  if (bmp.width * bmp.height > MAX_PIXELS) {
    bmp.close();
    throw new ImageError('too_many_pixels');
  }
  const { w, h } = fitWithin(bmp.width, bmp.height, maxEdge);
  const canvas = typeof OffscreenCanvas === 'function'
    ? new OffscreenCanvas(w, h)
    : Object.assign(document.createElement('canvas'), { width: w, height: h });
  const ctx = /** @type {any} */ (canvas.getContext('2d'));
  ctx.drawImage(bmp, 0, 0, w, h);
  let blob = await toBlob(canvas, 'image/webp', quality);
  if (!blob || blob.type !== 'image/webp') {
    // Safari-Fallback: JPEG kennt keine Transparenz, daher weißer Untergrund.
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = 'white';
    ctx.fillRect(0, 0, w, h);
    blob = await toBlob(canvas, 'image/jpeg', quality);
  }
  bmp.close();
  if (!blob || (blob.type !== 'image/webp' && blob.type !== 'image/jpeg')) throw new ImageError('encode');
  return { blob, width: w, height: h, name: sanitizeFileName(file.name, blob.type), wasGif: kind === 'gif' };
}
