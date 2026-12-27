import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildShadeLadder, ladderToCss, normalizeHex } from '../utils/shadeLadder.ts';
import { distinctFixToast } from '../utils/distinctUndo.ts';

describe('Shade ladder', () => {
  it('builds four tints, the original, and four shades from light to dark', () => {
    const ladder = buildShadeLadder('#3A7BD5');
    assert.equal(ladder.ok, true);
    if (!ladder.ok) return;
    assert.equal(ladder.steps.length, 9);
    assert.equal(ladder.steps[4].hex, '#3A7BD5');
    assert.equal(ladder.steps[4].isBase, true);
    assert.equal(ladder.steps.filter((s) => s.isBase).length, 1);
    const lum = (hex: string) => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16);
    for (let i = 1; i < ladder.steps.length; i++) {
      assert.ok(lum(ladder.steps[i].hex) <= lum(ladder.steps[i - 1].hex), 'steps get darker');
    }
  });

  it('accepts short hex and rejects unreadable colors', () => {
    assert.equal(normalizeHex('#abc'), '#AABBCC');
    assert.equal(normalizeHex('3a7bd5'), '#3A7BD5');
    const bad = buildShadeLadder('blue-ish');
    assert.equal(bad.ok, false);
  });

  it('picks readable text for light and dark steps and exports CSS variables', () => {
    const ladder = buildShadeLadder('#E05A47');
    assert.equal(ladder.ok, true);
    if (!ladder.ok) return;
    assert.equal(ladder.steps[0].textHex, '#171513');
    assert.equal(ladder.steps[8].textHex, '#FFFFFF');
    const css = ladderToCss('Primary Action', ladder.steps);
    assert.match(css, /^--primary-action-100: #[0-9A-F]{6};/);
    assert.equal(css.split('\n').length, 9);
  });

  it('is shown on the studio page', () => {
    const src = readFileSync(new URL('../pages/StudioPage.tsx', import.meta.url), 'utf8');
    assert.match(src, /<ShadeLadderPanel swatches=\{swatches\} \/>/);
  });
});

describe('Distinct-fix toast counts clashes for the selected color-vision type', () => {
  it('says how many remaining clashes apply to the selected type', () => {
    assert.match(distinctFixToast('Accent #A → #B', 3, 0, 'deuteranopia', 1), /across all color-vision types, and 1 of them applies to deuteranopia\./);
    assert.match(distinctFixToast('Accent #A → #B', 3, 0, 'protanopia', 2), /and 2 of them apply to protanopia\./);
    assert.match(distinctFixToast('Accent #A → #B', 3, 0, 'tritanopia', 0), /and none of them apply to tritanopia\./);
  });

  it('does not add the selected-type count for normal vision or when nothing remains', () => {
    assert.doesNotMatch(distinctFixToast('Accent #A → #B', 2, 1, 'normal', 2), /of them/);
    assert.doesNotMatch(distinctFixToast('Accent #A → #B', 0, 0, 'protanopia', 0), /of them/);
    assert.match(distinctFixToast('Accent #A → #B', 3, 0, 'deuteranopia'), /3 clashes are still there across all color-vision types\./);
  });
});
