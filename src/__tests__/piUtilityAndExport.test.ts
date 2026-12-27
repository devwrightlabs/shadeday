import { describe, it } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import {
  CREATOR_TIP_AMOUNTS,
  buildReferenceQuote,
  formatPiFromUsdCents,
  formatPiLabel,
  isQuoteExpired,
  QUOTE_TTL_MS,
} from '../utils/pegpay.ts';
import {
  buildEmojiGridShare,
  shareEmojiGridResult,
  emojiForRoundScore,
  exportCssVariables,
  exportFigmaJsonTokens,
  exportHexList,
  exportTailwindConfig,
  exportTailwindV4Theme,
} from '../utils/paletteExport.ts';
import {
  getDefaultState,
  getEarnedStreakBadges,
  recordDailyRun,
} from '../utils/storage.ts';

describe('Pi utility, PegPay quotes & streak state', () => {
  it('formats PegPay quotes in Pi-only format without USD symbols and enforces quote expiry', () => {
    const pi99 = formatPiFromUsdCents(99, 0.05622);
    assert.equal(pi99, '17.61');
    const label = formatPiLabel(pi99);
    assert.equal(label, '17.61 Pi');
    assert.ok(!label.includes('$'));

    const now = 1_700_000_000_000;
    const q = buildReferenceQuote('archive_pass', now);
    assert.equal(q.piAmount, '53.18');
    assert.equal(isQuoteExpired(q, now + 1000), false);
    assert.equal(isQuoteExpired(q, now + QUOTE_TTL_MS + 1), true);
  });

  it('uses plain-text Pi and never the pi math glyph in formatted prices or UI copy', () => {
    const glyph = '\u03c0';
    const samples = [
      formatPiLabel('17.61'),
      formatPiLabel('0'),
      formatPiLabel('…'),
      ...CREATOR_TIP_AMOUNTS.map((tip) => tip.label),
    ];
    assert.equal(formatPiLabel('17.61'), '17.61 Pi');
    assert.equal(formatPiLabel('0'), '0 Pi');
    assert.equal(formatPiLabel('…'), '… Pi');
    assert.deepEqual(
      CREATOR_TIP_AMOUNTS.map((tip) => tip.label),
      ['5 Pi Coffee', '15 Pi Swatch Fan', '30 Pi Studio Patron'],
    );
    for (const sample of samples) {
      assert.equal(sample.includes(glyph), false, sample);
      assert.equal(sample.includes('$'), false, sample);
    }

    const here = path.dirname(fileURLToPath(import.meta.url));
    const srcRoot = path.resolve(here, '..');
    const projectRoot = path.resolve(srcRoot, '..');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(tsx?|css|html|svg)$/.test(entry.name)) files.push(full);
      }
    };
    walk(srcRoot);
    files.push(path.join(projectRoot, 'index.html'));
    const publicDir = path.join(projectRoot, 'public');
    if (fs.existsSync(publicDir)) walk(publicDir);

    const offenders = files.filter((file) => fs.readFileSync(file, 'utf8').includes(glyph));
    assert.deepEqual(offenders, []);
  });

  it('tracks consecutive daily streaks and unlocks 7d / 30d Pi-verified badges', () => {
    let st = getDefaultState();
    for (let day = 1; day <= 7; day++) {
      const dateStr = `2026-12-${String(day).padStart(2, '0')}`;
      st = recordDailyRun(st, {
        dateStr,
        totalScore: 42.5,
        rounds: [],
        completedAt: new Date().toISOString(),
      });
    }
    assert.equal(st.currentStreak, 7);
    assert.equal(st.bestStreak, 7);

    const badges7 = getEarnedStreakBadges(st.currentStreak, true);
    assert.equal(badges7.chroma7, true);
    assert.equal(badges7.master30, false);
    assert.equal(badges7.verified, true);

    // Skipping a day resets current streak to 1 while keeping bestStreak = 7
    st = recordDailyRun(st, {
      dateStr: '2026-12-10',
      totalScore: 40,
      rounds: [],
      completedAt: new Date().toISOString(),
    });
    assert.equal(st.currentStreak, 1);
    assert.equal(st.bestStreak, 7);
  });
});

describe('paletteExport', () => {
  const sample = [
    { role: 'Canvas', hex: '#FAF8F5' },
    { role: 'Surface', hex: '#EFEAE2' },
    { role: 'Primary', hex: '#E05A47' },
    { role: 'Accent', hex: '#2A8C82' },
    { role: 'Ink', hex: '#171513' },
  ];

  it('exports valid CSS, Tailwind v3/v4, HEX list, and Figma JSON tokens', () => {
    const css = exportCssVariables('Terracotta Studio', sample);
    assert.ok(css.includes('--terracotta-studio-primary: #E05A47;'));

    const tw = exportTailwindConfig('Terracotta Studio', sample);
    assert.ok(tw.includes("'accent': '#2A8C82'"));

    const tw4 = exportTailwindV4Theme('Terracotta Studio', sample);
    assert.ok(tw4.includes('@theme') && tw4.includes('--color-terracotta-studio-ink: #171513;'));

    const figma = JSON.parse(exportFigmaJsonTokens('Terracotta Studio', sample));
    assert.equal(figma['terracotta-studio'].primary.value, '#E05A47');
    assert.equal(figma['terracotta-studio'].primary.type, 'color');

    const hexes = exportHexList(sample);
    assert.ok(hexes.includes('Canvas: #FAF8F5'));
  });
});

describe('Daily Color Challenge share', () => {
  it('builds a color emoji grid with score and shadeday-app.pages.dev', () => {
    assert.equal(emojiForRoundScore(9.4), '🟩');
    assert.equal(emojiForRoundScore(7.2), '🟨');
    assert.equal(emojiForRoundScore(5.1), '🟧');
    assert.equal(emojiForRoundScore(3), '🟥');
    const text = buildEmojiGridShare({
      dateStr: '2026-12-26',
      totalScore: 41.5,
      rounds: [{ score: 9.5 }, { score: 8 }, { score: 6 }, { score: 4 }, { score: 10 }],
    });
    assert.equal(
      text,
      ['ShadeDay Daily Color Challenge · 2026-12-26', '41.5/50', '🟩🟨🟧🟥🟩', 'shadeday-app.pages.dev'].join('\n'),
    );
    assert.equal(text.includes('\u03c0'), false);
  });

  it('prints shadeday-app.pages.dev on the downloadable share PNG renderer', () => {
    const srcText = fs.readFileSync(
      path.join(path.dirname(fileURLToPath(import.meta.url)), '../utils/paletteExport.ts'),
      'utf8',
    );
    assert.match(srcText, /shadeday-app\.pages\.dev/);
    assert.equal(srcText.includes('\u03c0'), false);
  });
});

describe('native emoji grid share', () => {
  it('passes the emoji grid text to navigator.share', async () => {
    const text = buildEmojiGridShare({
      dateStr: '2026-12-26',
      totalScore: 42.5,
      rounds: [{ score: 9.4 }, { score: 7.2 }],
    });
    const shared: { data: ShareData | null } = { data: null };
    const outcome = await shareEmojiGridResult(text, {
      share: async (data) => {
        shared.data = data;
      },
      writeText: async () => {
        throw new Error('clipboard should not run');
      },
    });
    assert.equal(outcome, 'shared');
    assert.equal(shared.data?.text, text);
    assert.equal(text.includes('\u03c0'), false);
  });

  it('falls back to the clipboard when native share is unavailable', async () => {
    let copied = '';
    const outcome = await shareEmojiGridResult('grid', {
      writeText: async (text) => {
        copied = text;
      },
    });
    assert.equal(outcome, 'copied');
    assert.equal(copied, 'grid');
  });

  it('does not copy when the user cancels the share sheet', async () => {
    let copied = false;
    const outcome = await shareEmojiGridResult('grid', {
      share: async () => {
        const err = new Error('cancelled');
        err.name = 'AbortError';
        throw err;
      },
      writeText: async () => {
        copied = true;
      },
    });
    assert.equal(outcome, 'cancelled');
    assert.equal(copied, false);
  });
});
