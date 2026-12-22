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
