/**
 * Shade ladder: one palette color is rarely enough for hover states, borders,
 * soft backgrounds, and text. Build lighter tints and darker shades of a swatch,
 * and say which text color stays readable on each step.
 */
import { contrastRatio, hexToRgb, rgbToHex, wcagGrade, type WcagGrade } from './colorEngine';

export interface LadderStep {
  /** 0 is the lightest tint, the middle step is the original color. */
  index: number;
  hex: string;
  label: string;
  isBase: boolean;
  textHex: '#171513' | '#FFFFFF';
  textRatio: number;
  textGrade: WcagGrade;
}

export type LadderResult = { ok: true; base: string; steps: LadderStep[] } | { ok: false; reason: string };

const TINTS = [0.8, 0.6, 0.4, 0.2];
const SHADES = [0.2, 0.4, 0.6, 0.8];

export function normalizeHex(input: string): string | null {
  const raw = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(raw)) {
    return ('#' + raw.split('').map((c) => c + c).join('')).toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(raw)) return ('#' + raw).toUpperCase();
  return null;
}

function mix(hex: string, target: [number, number, number], amount: number): string {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex({
    r: r + (target[0] - r) * amount,
    g: g + (target[1] - g) * amount,
    b: b + (target[2] - b) * amount,
  }).toUpperCase();
}

function readableText(hex: string): { textHex: '#171513' | '#FFFFFF'; textRatio: number; textGrade: WcagGrade } {
  const dark = contrastRatio('#171513', hex);
  const light = contrastRatio('#FFFFFF', hex);
  const textHex = dark >= light ? '#171513' : '#FFFFFF';
  const textRatio = Math.round(Math.max(dark, light) * 100) / 100;
  return { textHex, textRatio, textGrade: wcagGrade(textRatio) };
}

export function buildShadeLadder(input: string): LadderResult {
  const base = normalizeHex(input);
  if (!base) return { ok: false, reason: 'That swatch is not a color ShadeDay can read. Pick another swatch.' };
  return build(base);
}

function build(base: string): LadderResult {
  const steps: LadderStep[] = [];
  TINTS.forEach((amount, i) => {
    const hex = mix(base, [255, 255, 255], amount);
    steps.push({ index: i, hex, label: 'Tint ' + Math.round(amount * 100) + '%', isBase: false, ...readableText(hex) });
  });
  steps.push({ index: TINTS.length, hex: base, label: 'Original', isBase: true, ...readableText(base) });
  SHADES.forEach((amount, i) => {
    const hex = mix(base, [0, 0, 0], amount);
    steps.push({ index: TINTS.length + 1 + i, hex, label: 'Shade ' + Math.round(amount * 100) + '%', isBase: false, ...readableText(hex) });
  });
  return { ok: true, base, steps };
}

export function ladderToCss(role: string, steps: LadderStep[]): string {
  const name = role.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'swatch';
  return steps.map((s, i) => '--' + name + '-' + (i + 1) * 100 + ': ' + s.hex + ';').join('\n');
}
