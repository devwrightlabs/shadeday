import { SwatchItem } from './colorEngine';

export interface ShareCardRound {
  name: string;
  targetHex: string;
  guessHex: string;
  score: number;
}

export type CardThemeId = 'classic' | 'kyoto' | 'terracotta' | 'polar' | 'midnight';

export interface CardThemeSpec {
  id: CardThemeId;
  name: string;
  bg: string;
  surface: string;
  ink: string;
  muted: string;
  accent: string;
  premium: boolean;
}

export const CARD_THEMES: CardThemeSpec[] = [
  {
    id: 'classic',
    name: 'Classic Paper',
    bg: '#FAF8F5',
    surface: '#FFFFFF',
    ink: '#171513',
    muted: '#6B655E',
    accent: '#E05A47',
    premium: false,
  },
  {
    id: 'kyoto',
    name: 'Kyoto Ink',
    bg: '#161618',
    surface: '#222226',
    ink: '#F7F4EE',
    muted: '#A39E96',
    accent: '#E57A5C',
    premium: true,
  },
  {
    id: 'terracotta',
    name: 'Terracotta Sun',
    bg: '#F8ECE3',
    surface: '#FFFBF7',
    ink: '#2D1A12',
    muted: '#7B5444',
    accent: '#C95435',
    premium: true,
  },
  {
    id: 'polar',
    name: 'Polar Studio',
    bg: '#EEF4F7',
    surface: '#FFFFFF',
    ink: '#10212B',
    muted: '#536A78',
    accent: '#2A8C82',
    premium: true,
  },
  {
    id: 'midnight',
    name: 'Velvet Midnight',
    bg: '#121824',
    surface: '#1C2536',
    ink: '#F3F6FA',
    muted: '#94A3B8',
    accent: '#F2B84B',
    premium: true,
  },
];

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'shadeday';
}

export function exportHexList(swatches: SwatchItem[]): string {
  return swatches.map((s) => `${s.role}: ${s.hex}`).join('\n');
}

export function exportCssVariables(paletteName: string, swatches: SwatchItem[]): string {
  const prefix = slugify(paletteName);
  const lines = swatches.map((s) => `  --${prefix}-${slugify(s.role)}: ${s.hex};`);
  return `:root {\n${lines.join('\n')}\n}`;
}

export function exportTailwindConfig(paletteName: string, swatches: SwatchItem[]): string {
  const key = slugify(paletteName);
  const entries = swatches.map((s) => `        '${slugify(s.role)}': '${s.hex}',`).join('\n');
  return `// tailwind.config.js\nexport default {\n  theme: {\n    extend: {\n      colors: {\n        '${key}': {\n${entries}\n        },\n      },\n    },\n  },\n};`;
}

export function exportTailwindV4Theme(paletteName: string, swatches: SwatchItem[]): string {
  const key = slugify(paletteName);
  const lines = swatches.map((s) => `  --color-${key}-${slugify(s.role)}: ${s.hex};`);
  return `@theme {\n${lines.join('\n')}\n}`;
}

export function exportFigmaJsonTokens(paletteName: string, swatches: SwatchItem[]): string {
  const key = slugify(paletteName);
  const obj: Record<string, { value: string; type: 'color' }> = {};
  for (const s of swatches) {
    obj[slugify(s.role)] = { value: s.hex, type: 'color' };
  }
  return JSON.stringify({ [key]: obj }, null, 2);
}

export function renderShareCardDataUrl(options: {
  dateStr: string;
  totalScore: number;
  rounds: ShareCardRound[];
  themeId: CardThemeId;
  streakCount?: number;
  piUsername?: string | null;
}): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 780;
  canvas.height = 980;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const theme = CARD_THEMES.find((t) => t.id === options.themeId) ?? CARD_THEMES[0];

  // Background
  ctx.fillStyle = theme.bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Header
  ctx.fillStyle = theme.ink;
  ctx.font = '700 40px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('ShadeDay', 48, 86);

  ctx.fillStyle = theme.muted;
  ctx.font = '500 22px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(`Daily Color Memory · ${options.dateStr} UTC`, 48, 122);

  // Score pill
  ctx.fillStyle = theme.surface;
  ctx.beginPath();
  ctx.roundRect(540, 44, 192, 86, 20);
  ctx.fill();

  ctx.fillStyle = theme.ink;
  ctx.font = '800 38px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${options.totalScore.toFixed(1)}/50`, 636, 100);
  ctx.textAlign = 'left';

  // 5 Target vs Guess swatch rows
  let y = 172;
  for (const r of options.rounds) {
    ctx.fillStyle = theme.surface;
    ctx.beginPath();
    ctx.roundRect(48, y, 684, 126, 22);
    ctx.fill();

    // Target swatch
    ctx.fillStyle = r.targetHex;
    ctx.beginPath();
    ctx.roundRect(68, y + 18, 148, 90, 14);
    ctx.fill();

    // Guess swatch
    ctx.fillStyle = r.guessHex;
    ctx.beginPath();
    ctx.roundRect(228, y + 18, 148, 90, 14);
    ctx.fill();

    ctx.fillStyle = theme.ink;
    ctx.font = '700 22px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(r.name, 398, y + 52);

    ctx.fillStyle = theme.muted;
    ctx.font = '500 17px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(`${r.targetHex} → ${r.guessHex}`, 398, y + 84);

    ctx.fillStyle = theme.accent;
    ctx.font = '800 28px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${r.score.toFixed(1)}/10`, 708, y + 74);
    ctx.textAlign = 'left';

    y += 144;
  }

  // Footer stamp
  ctx.fillStyle = theme.muted;
  ctx.font = '600 19px -apple-system, BlinkMacSystemFont, sans-serif';
  const badge = options.streakCount && options.streakCount > 0
    ? `Pi-Verified Streak: ${options.streakCount}d`
    : 'Play today’s 5-color puzzle';
  const handle = options.piUsername ? `@${options.piUsername} · ` : '';
  ctx.fillText(`${handle}${badge} · ShadeDay by DevWright Labs`, 48, 928);

  ctx.fillStyle = theme.accent;
  ctx.font = '700 20px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('shadeday-app.pages.dev', 48, 956);

  return canvas.toDataURL('image/png');
}

export function renderSwatchSheetDataUrl(paletteName: string, swatches: SwatchItem[]): string | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 520;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#FAF8F5';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#171513';
  ctx.font = '700 32px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(paletteName || 'ShadeDay Studio Palette', 44, 64);

  ctx.fillStyle = '#6B655E';
  ctx.font = '500 18px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText('Crafted in ShadeDay Studio · DevWright Labs', 44, 96);

  const w = 152;
  const gap = 16;
  swatches.slice(0, 5).forEach((s, i) => {
    const x = 44 + i * (w + gap);
    ctx.fillStyle = s.hex;
    ctx.beginPath();
    ctx.roundRect(x, 130, w, 280, 18);
    ctx.fill();

    ctx.fillStyle = '#171513';
    ctx.font = '700 18px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillText(s.role, x + 6, 442);

    ctx.fillStyle = '#6B655E';
    ctx.font = '600 16px ui-monospace, SFMono-Regular, monospace';
    ctx.fillText(s.hex, x + 6, 470);
  });

  return canvas.toDataURL('image/png');
}

export function emojiForRoundScore(score: number): string {
  if (score >= 9) return '🟩';
  if (score >= 7) return '🟨';
  if (score >= 5) return '🟧';
  return '🟥';
}

export function buildEmojiGridShare(options: {
  dateStr: string;
  totalScore: number;
  rounds: { score: number }[];
}): string {
  const grid = options.rounds.map((round) => emojiForRoundScore(round.score)).join('');
  return [
    'ShadeDay Daily Color Challenge · ' + options.dateStr,
    options.totalScore.toFixed(1) + '/50',
    grid,
    'shadeday-app.pages.dev',
  ].join('\n');
}

export type EmojiShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

export interface EmojiShareDeps {
  share?: (data: ShareData) => Promise<void>;
  writeText?: (text: string) => Promise<void>;
}

function isAbort(err: unknown): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    'name' in err &&
    (err as { name?: string }).name === 'AbortError'
  );
}

/** Native share sheet for the emoji grid, with clipboard fallback. */
export async function shareEmojiGridResult(
  text: string,
  deps: EmojiShareDeps = {},
): Promise<EmojiShareOutcome> {
  const shareFn =
    deps.share ??
    (typeof navigator !== 'undefined' && typeof navigator.share === 'function'
      ? navigator.share.bind(navigator)
      : undefined);

  if (shareFn) {
    try {
      await shareFn({ text });
      return 'shared';
    } catch (err) {
      if (isAbort(err)) return 'cancelled';
    }
  }

  const write =
    deps.writeText ??
    (typeof navigator !== 'undefined' && navigator.clipboard?.writeText
      ? navigator.clipboard.writeText.bind(navigator.clipboard)
      : undefined);

  if (!write) return 'failed';
  try {
    await write(text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
