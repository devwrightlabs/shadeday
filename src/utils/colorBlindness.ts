/**
 * Color-vision-deficiency simulation (Machado, Oliveira & Fernandes 2009, severity 1.0)
 * applied in linear RGB, plus a check for swatches that collapse together.
 */

export type CvdType = 'normal' | 'protanopia' | 'deuteranopia' | 'tritanopia';

export const CVD_OPTIONS: { id: CvdType; label: string }[] = [
  { id: 'normal', label: 'Normal vision' },
  { id: 'protanopia', label: 'Protanopia' },
  { id: 'deuteranopia', label: 'Deuteranopia' },
  { id: 'tritanopia', label: 'Tritanopia' },
];

const MATRICES: Record<Exclude<CvdType, 'normal'>, number[][]> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

function parseHex(hex: string): [number, number, number] {
  let h = (hex || '').trim().replace(/^#/, '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  if (!/^[0-9a-fA-F]{6}$/.test(h)) return [0, 0, 0];
  const n = parseInt(h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function srgbToLinear(c: number): number {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearToSrgb(c: number): number {
  const v = Math.max(0, Math.min(1, c));
  return v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055;
}

export function simulateCvd(hex: string, type: CvdType): string {
  if (type === 'normal') {
    const [r, g, b] = parseHex(hex);
    return '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  const [r, g, b] = parseHex(hex).map(srgbToLinear);
  const m = MATRICES[type];
  const out = m.map((row) => linearToSrgb(row[0] * r + row[1] * g + row[2] * b));
  return '#' + out.map((c) => Math.round(c * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/** CSS filter value is not used; previews recolor inline styles so the mockup stays real UI. */
export function simulatePalette<T extends { hex: string }>(swatches: T[], type: CvdType): T[] {
  return swatches.map((s) => ({ ...s, hex: simulateCvd(s.hex, type) }));
}

function lab(hex: string): [number, number, number] {
  const [r, g, b] = parseHex(hex).map(srgbToLinear);
  let x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  let y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  let z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  x = f(x); y = f(y); z = f(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

export function deltaE(hexA: string, hexB: string): number {
  const a = lab(hexA);
  const b = lab(hexB);
  return Math.sqrt((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2);
}

export const CVD_COLLAPSE_DELTA_E = 12;

export interface CollapseWarning {
  type: Exclude<CvdType, 'normal'>;
  aIndex: number;
  bIndex: number;
  aHex: string;
  bHex: string;
  simulatedDeltaE: number;
}

/** Pairs that are distinguishable normally but collapse under a CVD simulation. */
export function findCollapsedPairs(hexes: string[]): CollapseWarning[] {
  const out: CollapseWarning[] = [];
  const seenPairs = new Set<string>();
  for (const type of ['protanopia', 'deuteranopia', 'tritanopia'] as const) {
    for (let i = 0; i < hexes.length; i++) {
      for (let j = i + 1; j < hexes.length; j++) {
        const normal = deltaE(hexes[i], hexes[j]);
        if (normal < CVD_COLLAPSE_DELTA_E) continue; // already similar for everyone
        const sim = deltaE(simulateCvd(hexes[i], type), simulateCvd(hexes[j], type));
        const pairKey = type + '|' + [hexes[i].toUpperCase(), hexes[j].toUpperCase()].sort().join('|');
        if (sim < CVD_COLLAPSE_DELTA_E && !seenPairs.has(pairKey)) {
          seenPairs.add(pairKey);
          out.push({ type, aIndex: i, bIndex: j, aHex: hexes[i], bHex: hexes[j], simulatedDeltaE: Math.round(sim * 10) / 10 });
        }
      }
    }
  }
  return out;
}

function rgbToHexArr(rgb: number[]): string {
  return '#' + rgb.map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0')).join('').toUpperCase();
}

/**
 * Standout: suggest a lightness-shifted version of the second swatch in each collapsed
 * pair so the two stay distinguishable for that type of color vision.
 */
export function suggestDistinguishableFix(aHex: string, bHex: string, type: Exclude<CvdType, 'normal'>): string | null {
  const [r, g, b] = parseHex(bHex);
  for (const amount of [0.18, -0.18, 0.32, -0.32, 0.46, -0.46]) {
    const shifted = amount > 0
      ? [r + (255 - r) * amount, g + (255 - g) * amount, b + (255 - b) * amount]
      : [r * (1 + amount), g * (1 + amount), b * (1 + amount)];
    const candidate = rgbToHexArr(shifted);
    if (deltaE(simulateCvd(aHex, type), simulateCvd(candidate, type)) >= CVD_COLLAPSE_DELTA_E + 4) return candidate;
  }
  return null;
}

// ─── One-tap fix for every clash ─────────────────────────────────────────────

const CVD_TYPES = ['protanopia', 'deuteranopia', 'tritanopia'] as const;

/** Number of swatch pairs (by index) that collapse under any CVD type. Unlike findCollapsedPairs, duplicates count separately. */
export function countCollapsedIndexPairs(hexes: string[]): number {
  let n = 0;
  for (const type of CVD_TYPES) {
    for (let i = 0; i < hexes.length; i++) {
      for (let j = i + 1; j < hexes.length; j++) {
        if (deltaE(hexes[i], hexes[j]) < CVD_COLLAPSE_DELTA_E) continue;
        if (deltaE(simulateCvd(hexes[i], type), simulateCvd(hexes[j], type)) < CVD_COLLAPSE_DELTA_E) n++;
      }
    }
  }
  return n;
}

function hexRgb(hex: string): [number, number, number] {
  return parseHex(hex);
}

function rgbToHsl([r0, g0, b0]: [number, number, number]): [number, number, number] {
  const r = r0 / 255, g = g0 / 255, b = b0 / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
  else if (max === g) h = (b - r) / d + 2;
  else h = (r - g) / d + 4;
  return [h * 60, s, l];
}

function hslToRgb([h0, s, l]: [number, number, number]): number[] {
  const h = (((h0 % 360) + 360) % 360) / 360;
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t0: number) => {
    let t = t0;
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

function fixCandidates(hex: string): string[] {
  const [h, s, l] = rgbToHsl(hexRgb(hex));
  const out: string[] = [];
  for (const dl of [0.06, -0.06, 0.12, -0.12, 0.18, -0.18, 0.26, -0.26, 0.34, -0.34, 0.44, -0.44]) {
    const nl = Math.max(0.04, Math.min(0.96, l + dl));
    if (Math.abs(nl - l) < 0.02) continue;
    out.push(rgbToHexArr(hslToRgb([h, s, nl])));
  }
  for (const dh of [20, -20, 40, -40, 60, -60]) {
    out.push(rgbToHexArr(hslToRgb([h + dh, Math.max(s, 0.35), l])));
    out.push(rgbToHexArr(hslToRgb([h + dh, Math.max(s, 0.35), Math.min(0.9, l + 0.15)])));
    out.push(rgbToHexArr(hslToRgb([h + dh, Math.max(s, 0.35), Math.max(0.1, l - 0.15)])));
  }
  const upper = hex.toUpperCase();
  return [...new Set(out)].filter((c) => c !== upper);
}

export interface ResolveAllResult {
  hexes: string[];
  changes: { index: number; from: string; to: string }[];
  resolved: boolean;
}

/**
 * Resolve every color-vision clash in one tap. Repeatedly adjusts the swatch whose change
 * removes the most clashing pairs (later roles preferred on ties, smaller shifts preferred
 * after that) until no pair collapses under protanopia, deuteranopia, or tritanopia.
 * Locked swatches are never changed.
 */
export function resolveAllCollapsedPairs(hexes: string[], locked: boolean[] = []): ResolveAllResult {
  const original = hexes.map((h) => h.toUpperCase());
  const current = [...original];
  const changed = new Set<number>();
  const rgbDist = (a: string, b: string) => {
    const x = hexRgb(a), y = hexRgb(b);
    return Math.sqrt((x[0] - y[0]) ** 2 + (x[1] - y[1]) ** 2 + (x[2] - y[2]) ** 2);
  };
  for (let step = 0; step < 12; step++) {
    const before = countCollapsedIndexPairs(current);
    if (before === 0) break;
    let best: { next: string[]; index: number; after: number; changedCount: number; cost: number } | null = null;
    for (let i = current.length - 1; i >= 0; i--) {
      if (locked[i]) continue;
      for (const cand of fixCandidates(current[i])) {
        const next = [...current];
        next[i] = cand;
        const after = countCollapsedIndexPairs(next);
        if (after >= before) continue;
        const changedCount = changed.has(i) ? changed.size : changed.size + 1;
        const cost = rgbDist(original[i], cand);
        if (
          !best ||
          after < best.after ||
          (after === best.after && changedCount < best.changedCount) ||
          (after === best.after && changedCount === best.changedCount && cost < best.cost)
        ) {
          best = { next, index: i, after, changedCount, cost };
        }
      }
    }
    if (!best) break;
    changed.add(best.index);
    current.splice(0, current.length, ...best.next);
  }
  const changes = current
    .map((h, i) => ({ index: i, from: original[i], to: h }))
    .filter((c) => c.from !== c.to);
  return { hexes: current, changes, resolved: countCollapsedIndexPairs(current) === 0 };
}
