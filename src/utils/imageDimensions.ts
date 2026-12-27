/**
 * Read image pixel dimensions from the file header, before the browser decodes it.
 * Supports PNG, JPEG, GIF, WebP, BMP, and HEIC/HEIF (ispe box). Returns null when unknown.
 */

export const PALETTE_MAX_PIXELS = 40_000_000; // ~40 MP; bigger photos can crash a phone tab while decoding
export const PALETTE_MAX_EDGE_PX = 16_000;

export interface ImageDimensions {
  width: number;
  height: number;
  format: string;
}

function ascii(b: Uint8Array, start: number, len: number): string {
  let s = '';
  for (let i = start; i < start + len && i < b.length; i++) s += String.fromCharCode(b[i]);
  return s;
}

export function readImageDimensions(bytes: Uint8Array): ImageDimensions | null {
  const b = bytes;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length >= 24 && b[0] === 0x89 && ascii(b, 1, 3) === 'PNG') {
    return { width: dv.getUint32(16), height: dv.getUint32(20), format: 'png' };
  }
  if (b.length >= 10 && ascii(b, 0, 3) === 'GIF') {
    return { width: dv.getUint16(6, true), height: dv.getUint16(8, true), format: 'gif' };
  }
  if (b.length >= 26 && ascii(b, 0, 2) === 'BM') {
    return { width: Math.abs(dv.getInt32(18, true)), height: Math.abs(dv.getInt32(22, true)), format: 'bmp' };
  }
  if (b.length >= 30 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') {
    const chunk = ascii(b, 12, 4);
    if (chunk === 'VP8X') {
      const w = 1 + (b[24] | (b[25] << 8) | (b[26] << 16));
      const h = 1 + (b[27] | (b[28] << 8) | (b[29] << 16));
      return { width: w, height: h, format: 'webp' };
    }
    if (chunk === 'VP8L' && b.length >= 25 && b[20] === 0x2f) {
      const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1, format: 'webp' };
    }
    if (chunk === 'VP8 ' && b.length >= 30) {
      return { width: dv.getUint16(26, true) & 0x3fff, height: dv.getUint16(28, true) & 0x3fff, format: 'webp' };
    }
    return null;
  }
  if (b.length >= 4 && b[0] === 0xff && b[1] === 0xd8) {
    let p = 2;
    while (p + 9 < b.length) {
      if (b[p] !== 0xff) { p++; continue; }
      const marker = b[p + 1];
      if (marker === 0xff) { p++; continue; }
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { p += 2; continue; }
      if (marker === 0xda || marker === 0xd9) break;
      const len = dv.getUint16(p + 2);
      const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSof) return { height: dv.getUint16(p + 5), width: dv.getUint16(p + 7), format: 'jpeg' };
      if (len < 2) break;
      p += 2 + len;
    }
    return null;
  }
  if (b.length >= 12 && ascii(b, 4, 4) === 'ftyp') {
    // HEIC/HEIF: find the largest 'ispe' (image spatial extents) box.
    let best: ImageDimensions | null = null;
    for (let i = 4; i + 16 <= b.length; i++) {
      if (b[i] === 0x69 && b[i + 1] === 0x73 && b[i + 2] === 0x70 && b[i + 3] === 0x65) {
        const width = dv.getUint32(i + 8);
        const height = dv.getUint32(i + 12);
        if (width > 0 && height > 0 && (!best || width * height > best.width * best.height)) best = { width, height, format: 'heif' };
      }
    }
    return best;
  }
  return null;
}

export type DimensionCheck = { ok: true; dimensions: ImageDimensions | null } | { ok: false; reason: string };

export function checkImageDimensions(bytes: Uint8Array): DimensionCheck {
  const dims = readImageDimensions(bytes);
  if (!dims) return { ok: true, dimensions: null };
  if (dims.width * dims.height > PALETTE_MAX_PIXELS || Math.max(dims.width, dims.height) > PALETTE_MAX_EDGE_PX) {
    const mp = Math.round((dims.width * dims.height) / 1_000_000);
    return {
      ok: false,
      reason: 'That photo is ' + dims.width + '×' + dims.height + ' pixels (' + mp + ' MP), too large to open safely on a phone. Choose a photo under 40 MP.',
    };
  }
  return { ok: true, dimensions: dims };
}

/** Read only the header bytes needed to learn the dimensions (HEIC metadata can sit further in). */
export async function checkImageFileDimensions(file: Blob): Promise<DimensionCheck> {
  try {
    const head = new Uint8Array(await file.slice(0, Math.min(file.size, 512 * 1024)).arrayBuffer());
    return checkImageDimensions(head);
  } catch {
    return { ok: true, dimensions: null };
  }
}
