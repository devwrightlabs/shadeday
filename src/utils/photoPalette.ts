/**
 * On-device palette extraction from a photo.
 * The image is decoded and sampled on a small canvas in the browser; nothing is uploaded.
 */

import { PALETTE_MAX_EDGE_PX, PALETTE_MAX_PIXELS, checkImageFileDimensions } from './imageDimensions';

export class ImageTooLargeError extends Error {}

export const PALETTE_SAMPLE_EDGE = 96;
export const PALETTE_MAX_FILE_BYTES = 20 * 1024 * 1024;
export const PALETTE_COLOR_COUNT = 5;

export type PaletteFileCheck = { ok: true } | { ok: false; reason: string };

export function validatePaletteImage(file: { type?: string; name?: string; size: number } | null | undefined): PaletteFileCheck {
  if (!file) return { ok: false, reason: 'Choose a photo first.' };
  const type = (file.type || '').toLowerCase();
  const ext = (file.name || '').toLowerCase().split('.').pop() || '';
  const okType = type.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp', 'heic', 'heif', 'gif'].includes(ext);
  if (!okType) return { ok: false, reason: 'That file is not a photo. Choose a JPG, PNG, WebP, or HEIC image.' };
  if (!Number.isFinite(file.size) || file.size <= 0) return { ok: false, reason: 'That photo looks empty. Try another one.' };
  if (file.size > PALETTE_MAX_FILE_BYTES) return { ok: false, reason: 'That photo is over 20 MB. Choose a smaller photo.' };
  return { ok: true };
}

export interface RgbPixel {
  r: number;
  g: number;
  b: number;
}

function toHex({ r, g, b }: RgbPixel): string {
  const h = (n: number) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
  return ('#' + h(r) + h(g) + h(b)).toUpperCase();
}

function dist2(a: RgbPixel, b: RgbPixel): number {
  const dr = a.r - b.r;
  const dg = a.g - b.g;
  const db = a.b - b.b;
  return dr * dr + dg * dg + db * db;
}

/** Read opaque pixels from RGBA image data, skipping near-transparent pixels. */
export function pixelsFromRgba(data: ArrayLike<number>): RgbPixel[] {
  const out: RgbPixel[] = [];
  for (let i = 0; i + 3 < data.length; i += 4) {
    if (data[i + 3] < 128) continue;
    out.push({ r: data[i], g: data[i + 1], b: data[i + 2] });
  }
  return out;
}

/**
 * k-means clustering (k-means++ style seeding by farthest point) returning up to k colors,
 * ordered by cluster size (most dominant first). Deterministic for the same pixels.
 */
export function extractPaletteFromPixels(pixels: RgbPixel[], k = PALETTE_COLOR_COUNT): string[] {
  if (pixels.length === 0) return [];
  const centers: RgbPixel[] = [pixels[Math.floor(pixels.length / 2)]];
  while (centers.length < k) {
    let best: RgbPixel | null = null;
    let bestD = -1;
    for (const p of pixels) {
      let d = Infinity;
      for (const c of centers) d = Math.min(d, dist2(p, c));
      if (d > bestD) {
        bestD = d;
        best = p;
      }
    }
    if (!best || bestD <= 0) break;
    centers.push(best);
  }
  let assign = new Array<number>(pixels.length).fill(0);
  for (let iter = 0; iter < 12; iter++) {
    const sums = centers.map(() => ({ r: 0, g: 0, b: 0, n: 0 }));
    for (let i = 0; i < pixels.length; i++) {
      let bi = 0;
      let bd = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const d = dist2(pixels[i], centers[c]);
        if (d < bd) {
          bd = d;
          bi = c;
        }
      }
      assign[i] = bi;
      sums[bi].r += pixels[i].r;
      sums[bi].g += pixels[i].g;
      sums[bi].b += pixels[i].b;
      sums[bi].n += 1;
    }
    let moved = 0;
    for (let c = 0; c < centers.length; c++) {
      if (sums[c].n === 0) continue;
      const next = { r: sums[c].r / sums[c].n, g: sums[c].g / sums[c].n, b: sums[c].b / sums[c].n };
      moved += dist2(next, centers[c]);
      centers[c] = next;
    }
    if (moved < 0.5) break;
  }
  const counts = centers.map(() => 0);
  for (const a of assign) counts[a] += 1;
  const ranked = centers
    .map((c, i) => ({ hex: toHex(c), n: counts[i] }))
    .filter((c) => c.n > 0)
    .sort((a, b) => b.n - a.n);
  const unique: string[] = [];
  for (const c of ranked) if (!unique.includes(c.hex)) unique.push(c.hex);
  return unique;
}

/** Decode a photo locally, draw it small on a canvas, and extract colors. */
export async function extractPaletteFromImageFile(file: Blob, k = PALETTE_COLOR_COUNT): Promise<string[]> {
  const dimCheck = await checkImageFileDimensions(file);
  if (!dimCheck.ok) throw new ImageTooLargeError(dimCheck.reason);
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('decode'));
      el.src = url;
    });
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (!w || !h) throw new Error('decode');
    // Header could not be read (unknown format): still refuse huge decoded images before drawing.
    if (w * h > PALETTE_MAX_PIXELS || Math.max(w, h) > PALETTE_MAX_EDGE_PX) {
      throw new ImageTooLargeError('That photo is ' + w + '×' + h + ' pixels, too large to open safely on a phone. Choose a photo under 40 MP.');
    }
    const scale = Math.min(1, PALETTE_SAMPLE_EDGE / Math.max(w, h));
    const cw = Math.max(1, Math.round(w * scale));
    const ch = Math.max(1, Math.round(h * scale));
    const canvas = document.createElement('canvas');
    canvas.width = cw;
    canvas.height = ch;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) throw new Error('canvas');
    ctx.drawImage(img, 0, 0, cw, ch);
    const data = ctx.getImageData(0, 0, cw, ch).data;
    return extractPaletteFromPixels(pixelsFromRgba(data), k);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Map extracted colors onto the studio's 5 roles, lightest as canvas and darkest as ink. */
export function assignStudioRoles(hexes: string[]): { role: string; hex: string }[] {
  const roles = ['Canvas', 'Surface', 'Primary', 'Accent', 'Ink'];
  if (hexes.length === 0) return [];
  const lum = (hex: string) => {
    const n = parseInt(hex.slice(1), 16);
    return 0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255);
  };
  const filled = [...hexes];
  let i = 0;
  while (filled.length < 5) {
    filled.push(hexes[i % hexes.length]);
    i++;
  }
  const sorted = filled.slice(0, 5).sort((a, b) => lum(b) - lum(a));
  // lightest -> canvas, next -> surface, darkest -> ink, remaining two -> primary/accent
  const ordered = [sorted[0], sorted[1], sorted[2], sorted[3], sorted[4]];
  return roles.map((role, idx) => ({ role, hex: ordered[idx] }));
}
