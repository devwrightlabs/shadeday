export interface HSB {
  h: number; // 0-360
  s: number; // 0-100
  b: number; // 0-100
}

export interface RGB {
  r: number; // 0-255
  g: number; // 0-255
  b: number; // 0-255
}

export interface Lab {
  L: number;
  a: number;
  b: number;
}

export interface DailyTargetColor {
  index: number;
  name: string;
  hex: string;
  hsb: HSB;
  note: string;
}

export interface SwatchItem {
  role: string;
  hex: string;
  locked?: boolean;
}

export type HarmonyMode = 'analogous' | 'complementary' | 'triadic' | 'split' | 'monochrome';

export interface ScoreResult {
  score: number; // 0-10
  deltaE: number;
  verdict: 'Spot On' | 'Sharp Eye' | 'Close' | 'Warm' | 'Drifting';
}

export function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export function hsbToRgb({ h, s, b }: HSB): RGB {
  const hh = ((h % 360) + 360) % 360;
  const ss = clamp(s, 0, 100) / 100;
  const vv = clamp(b, 0, 100) / 100;

  const c = vv * ss;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = vv - c;

  let r1 = 0, g1 = 0, b1 = 0;
  if (hh < 60) { r1 = c; g1 = x; b1 = 0; }
  else if (hh < 120) { r1 = x; g1 = c; b1 = 0; }
  else if (hh < 180) { r1 = 0; g1 = c; b1 = x; }
  else if (hh < 240) { r1 = 0; g1 = x; b1 = c; }
  else if (hh < 300) { r1 = x; g1 = 0; b1 = c; }
  else { r1 = c; g1 = 0; b1 = x; }

  return {
    r: Math.round((r1 + m) * 255),
    g: Math.round((g1 + m) * 255),
    b: Math.round((b1 + m) * 255),
  };
}

export function rgbToHsb({ r, g, b }: RGB): HSB {
  const rn = clamp(r, 0, 255) / 255;
  const gn = clamp(g, 0, 255) / 255;
  const bn = clamp(b, 0, 255) / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = 60 * (((gn - bn) / d) % 6);
    else if (max === gn) h = 60 * ((bn - rn) / d + 2);
    else h = 60 * ((rn - gn) / d + 4);
  }
  if (h < 0) h += 360;

  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;

  return {
    h: Math.round(h) % 360,
    s: Math.round(s),
    b: Math.round(v),
  };
}

export function rgbToHex({ r, g, b }: RGB): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0').toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3
    ? clean.split('').map((c) => c + c).join('')
    : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function hsbToHex(hsb: HSB): string {
  return rgbToHex(hsbToRgb(hsb));
}

export function hexToHsb(hex: string): HSB {
  return rgbToHsb(hexToRgb(hex));
}

export function rgbToLab({ r, g, b }: RGB): Lab {
  const linearize = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const rl = linearize(r);
  const gl = linearize(g);
  const bl = linearize(b);

  // sRGB -> XYZ (D65)
  const x = (rl * 0.4124564 + gl * 0.3575761 + bl * 0.1804375) / 0.95047;
  const y = (rl * 0.2126729 + gl * 0.7151522 + bl * 0.0721750) / 1.0;
  const z = (rl * 0.0193339 + gl * 0.1191920 + bl * 0.9503041) / 1.08883;

  const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const fx = f(x);
  const fy = f(y);
  const fz = f(z);

  return {
    L: 116 * fy - 16,
    a: 500 * (fx - fy),
    b: 200 * (fy - fz),
  };
}

export function deltaE76(hexA: string, hexB: string): number {
  const labA = rgbToLab(hexToRgb(hexA));
  const labB = rgbToLab(hexToRgb(hexB));
  const dL = labA.L - labB.L;
  const da = labA.a - labB.a;
  const db = labA.b - labB.b;
  return Math.sqrt(dL * dL + da * da + db * db);
}

/**
 * Score a color memory guess 0–10 using perceptual CIE Lab ΔE.
 * ΔE <= 3 is virtually indistinguishable -> 10.
 * ΔE >= 55 -> 0.
 */
export function scoreColorMatch(targetHex: string, guessHex: string): ScoreResult {
  const dE = deltaE76(targetHex, guessHex);
  const normalized = clamp(1 - Math.max(0, dE - 2.5) / 52.5, 0, 1);
  const score = Math.round(normalized * 100) / 10; // 1 decimal place, max 10.0

  let verdict: ScoreResult['verdict'] = 'Drifting';
  if (score >= 9.2) verdict = 'Spot On';
  else if (score >= 7.8) verdict = 'Sharp Eye';
  else if (score >= 6.0) verdict = 'Close';
  else if (score >= 4.0) verdict = 'Warm';

  return {
    score,
    deltaE: Math.round(dE * 10) / 10,
    verdict,
  };
}

/** WCAG 2.2 relative luminance */
export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export type WcagGrade = 'AAA' | 'AA' | 'AA Large' | 'Fail';

export function wcagGrade(ratio: number): WcagGrade {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA Large';
  return 'Fail';
}

/**
 * Adjust foreground brightness (and slightly saturation if needed) until contrast >= targetRatio.
 */
export function autoFixContrast(fgHex: string, bgHex: string, targetRatio = 4.5): string {
  if (contrastRatio(fgHex, bgHex) >= targetRatio) return fgHex;
  const bgLum = relativeLuminance(bgHex);
  const hsb = hexToHsb(fgHex);
  const goDarker = bgLum > 0.35;


  for (let step = 1; step <= 100; step++) {
    const candidateB = goDarker
      ? clamp(hsb.b - step, 4, 100)
      : clamp(hsb.b + step, 0, 98);
    const candidateS = goDarker ? hsb.s : clamp(hsb.s - Math.floor(step * 0.5), 4, 100);
    const candidate = hsbToHex({ h: hsb.h, s: candidateS, b: candidateB });
    const ratio = contrastRatio(candidate, bgHex);
    if (ratio >= targetRatio) return candidate;
  }

  return goDarker ? '#171513' : '#FAF8F5';
}

export function generateHarmony(baseHex: string, mode: HarmonyMode): SwatchItem[] {
  const base = hexToHsb(baseHex);
  const shift = (deg: number) => ((base.h + deg) % 360 + 360) % 360;

  // Always build a usable 5-role system: Canvas, Surface, Primary, Accent, Ink
  const canvas = hsbToHex({ h: base.h, s: clamp(Math.round(base.s * 0.14), 4, 14), b: 98 });
  const surface = hsbToHex({ h: shift(10), s: clamp(Math.round(base.s * 0.22), 6, 22), b: 92 });
  const primary = hsbToHex({ h: base.h, s: clamp(base.s, 38, 86), b: clamp(base.b, 38, 82) });

  let accentH = shift(180);
  if (mode === 'analogous') accentH = shift(34);
  else if (mode === 'triadic') accentH = shift(120);
  else if (mode === 'split') accentH = shift(150);
  else if (mode === 'monochrome') accentH = base.h;

  const accent = hsbToHex({
    h: accentH,
    s: mode === 'monochrome' ? clamp(base.s - 18, 22, 70) : clamp(base.s + 6, 45, 88),
    b: mode === 'monochrome' ? clamp(base.b - 22, 24, 65) : clamp(base.b + 4, 48, 88),
  });

  const ink = hsbToHex({ h: base.h, s: clamp(Math.round(base.s * 0.35), 10, 32), b: 14 });

  return [
    { role: 'Canvas', hex: canvas },
    { role: 'Surface', hex: surface },
    { role: 'Primary', hex: primary },
    { role: 'Accent', hex: accent },
    { role: 'Ink', hex: ink },
  ];
}

// Deterministic hash PRNG (Mulberry32) from UTC date string
function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const COLOR_ADJECTIVES = [
  'Terracotta', 'Aegean', 'Saffron', 'Eucalyptus', 'Fig', 'Cobalt',
  'Apricot', 'Cedar', 'Ochre', 'Cerulean', 'Matcha', 'Velvet',
  'Canyon', 'Indigo', 'Persimmon', 'Lichen', 'Amethyst', 'Balsa',
  'Coral', 'Harbor', 'Amber', 'Moss', 'Plum', 'Sandstone',
];

const COLOR_NOUNS = [
  'Clay', 'Slate', 'Mist', 'Ink', 'Dusk', 'Glaze',
  'Silk', 'Pebble', 'Haze', 'Ember', 'Tide', 'Bloom',
  'Spruce', 'Opal', 'Dune', 'Chalk', 'Studio', 'Loom',
];

const COLOR_NOTES = [
  'Warm sunlit mineral tone',
  'Balanced coastal mid-tone',
  'High-energy editorial accent',
  'Calm natural studio pigment',
  'Deep architectural anchor',
];

export function getUtcDateString(offsetDays = 0): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getDailyColors(dateStr: string, salt = 'shadeday-v1'): DailyTargetColor[] {
  const rand = mulberry32(hashString(`${salt}:${dateStr}`));
  const baseHue = Math.floor(rand() * 360);
  const colors: DailyTargetColor[] = [];

  for (let i = 0; i < 5; i++) {
    // Space hues nicely across the wheel so the 5 daily colors feel distinct and curated
    const hueJitter = Math.floor(rand() * 34) - 17;
    const h = ((baseHue + i * 71 + hueJitter) % 360 + 360) % 360;
    const s = Math.floor(34 + rand() * 52); // 34–86%
    const b = Math.floor(32 + rand() * 56); // 32–88%
    const hsb: HSB = { h, s, b };
    const hex = hsbToHex(hsb);
    const adj = COLOR_ADJECTIVES[Math.floor(rand() * COLOR_ADJECTIVES.length)];
    const noun = COLOR_NOUNS[Math.floor(rand() * COLOR_NOUNS.length)];

    colors.push({
      index: i,
      name: `${adj} ${noun}`,
      hex,
      hsb,
      note: COLOR_NOTES[i],
    });
  }

  return colors;
}
