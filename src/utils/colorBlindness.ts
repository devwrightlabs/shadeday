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
