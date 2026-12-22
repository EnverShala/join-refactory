// @ts-check
// Baut ein minimales JPEG mit APP1/Exif inkl. GPS-IFD (Tag 0x8825). Keine Node-APIs, auch im Browser nutzbar.

/** @param {number[]} out @param {number} v */
const u16be = (out, v) => out.push((v >> 8) & 255, v & 255);
/** @param {number[]} out @param {number} v */
const u16le = (out, v) => out.push(v & 255, (v >> 8) & 255);
/** @param {number[]} out @param {number} v */
const u32le = (out, v) => out.push(v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255);

/** @returns {Uint8Array} */
export function makeJpegWithExif() {
  // TIFF (little endian): Header, IFD0 mit 1 Eintrag (GPS-Pointer), GPS-IFD leer
  /** @type {number[]} */
  const tiff = [0x49, 0x49, 0x2a, 0x00];
  u32le(tiff, 8);
  u16le(tiff, 1);
  u16le(tiff, 0x8825);
  u16le(tiff, 4);
  u32le(tiff, 1);
  u32le(tiff, 26);
  u32le(tiff, 0);
  u16le(tiff, 0);
  u32le(tiff, 0);
  const exif = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
  /** @type {number[]} */
  const out = [0xff, 0xd8, 0xff, 0xe1];
  u16be(out, exif.length + 2);
  out.push(...exif, 0xff, 0xd9);
  return new Uint8Array(out);
}
