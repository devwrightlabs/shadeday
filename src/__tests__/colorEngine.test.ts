import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  autoFixContrast,
  contrastRatio,
  generateHarmony,
  getDailyColors,
  hexToHsb,
  hsbToHex,
  scoreColorMatch,
  wcagGrade,
} from '../utils/colorEngine.ts';

describe('colorEngine', () => {
  it('round-trips HSB <-> HEX accurately', () => {
    const hex = hsbToHex({ h: 10, s: 68, b: 88 });
    assert.match(hex, /^#[0-9A-F]{6}$/);
    const back = hexToHsb(hex);
    assert.ok(Math.abs(back.h - 10) <= 2);
    assert.ok(Math.abs(back.s - 68) <= 2);
    assert.ok(Math.abs(back.b - 88) <= 2);
  });

  it('scores identical colors 10/10 and opposite colors near 0', () => {
    const perfect = scoreColorMatch('#E05A47', '#E05A47');
    assert.equal(perfect.score, 10);
    assert.equal(perfect.verdict, 'Spot On');
    assert.equal(perfect.deltaE, 0);

    const far = scoreColorMatch('#FFFFFF', '#000000');
    assert.equal(far.score, 0);
    assert.equal(far.verdict, 'Drifting');
  });

  it('generates deterministic daily 5-color sets per UTC date', () => {
    const dayA1 = getDailyColors('2026-12-26');
    const dayA2 = getDailyColors('2026-12-26');
    const dayB = getDailyColors('2026-12-27');

    assert.equal(dayA1.length, 5);
    assert.deepEqual(
      dayA1.map((c) => c.hex),
      dayA2.map((c) => c.hex)
    );
    assert.notDeepEqual(
      dayA1.map((c) => c.hex),
      dayB.map((c) => c.hex)
    );
  });

  it('computes WCAG 2.2 contrast ratios and auto-fixes failing foregrounds to AA (>=4.5:1)', () => {
    const blackOnWhite = contrastRatio('#000000', '#FFFFFF');
    assert.equal(blackOnWhite, 21);
    assert.equal(wcagGrade(blackOnWhite), 'AAA');

    const failingRatio = contrastRatio('#E8B4A8', '#FAF8F5');
    assert.ok(failingRatio < 4.5);
    assert.equal(wcagGrade(failingRatio), 'Fail');

    const fixed = autoFixContrast('#E8B4A8', '#FAF8F5', 4.5);
    const fixedRatio = contrastRatio(fixed, '#FAF8F5');
    assert.ok(fixedRatio >= 4.5, `Expected >= 4.5, got ${fixedRatio}`);
  });

  it('generates 5-role harmonies for every harmony mode', () => {
    const modes = ['analogous', 'complementary', 'triadic', 'split', 'monochrome'] as const;
    for (const mode of modes) {
      const list = generateHarmony('#2A8C82', mode);
      assert.equal(list.length, 5);
      for (const item of list) {
        assert.match(item.hex, /^#[0-9A-F]{6}$/);
      }
    }
  });
});
