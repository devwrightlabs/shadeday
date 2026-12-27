import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import type { SwatchItem } from '../utils/colorEngine.ts';
import {
  canUndoDistinct,
  clearStaleDistinctUndo,
  distinctFixToast,
  rememberDistinctFix,
  undoDistinct,
} from '../utils/distinctUndo.ts';

const pal = (hexes: string[], locked: number[] = []): SwatchItem[] =>
  hexes.map((hex, i) => ({ role: 'R' + i, hex, locked: locked.includes(i) }));

describe('Undo "Make them distinct" never overwrites later changes', () => {
  const before = pal(['#D62728', '#2CA02C', '#D62728', '#1F77B4', '#171513']);
  const fixed = pal(['#D62728', '#33B833', '#D62728', '#1F77B4', '#171513']);

  it('restores the pre-fix palette when nothing changed after the fix', () => {
    const undo = rememberDistinctFix(before, fixed);
    assert.equal(canUndoDistinct(undo, fixed), true);
    assert.deepEqual(undoDistinct(undo, fixed).map((s) => s.hex), before.map((s) => s.hex));
  });

  it('does not overwrite a later color edit', () => {
    const undo = rememberDistinctFix(before, fixed);
    const edited = fixed.map((s, i) => (i === 3 ? { ...s, hex: '#FF00FF' } : s));
    assert.equal(canUndoDistinct(undo, edited), false);
    assert.deepEqual(undoDistinct(undo, edited), edited);
    assert.equal(clearStaleDistinctUndo(undo, edited), null);
  });

  it('does not overwrite a later lock', () => {
    const undo = rememberDistinctFix(before, fixed);
    const locked = fixed.map((s, i) => (i === 0 ? { ...s, locked: true } : s));
    assert.equal(canUndoDistinct(undo, locked), false);
    assert.deepEqual(undoDistinct(undo, locked), locked);
    assert.equal(clearStaleDistinctUndo(undo, locked), null);
  });

  it('does not overwrite another loaded palette, even with the same colors', () => {
    const undo = rememberDistinctFix(before, fixed);
    const loadedSameColors = fixed.map((s) => ({ ...s }));
    assert.equal(canUndoDistinct(undo, loadedSameColors), false);
    assert.deepEqual(undoDistinct(undo, loadedSameColors), loadedSameColors);
    const other = pal(['#FFFFFF', '#EEEEEE', '#000000', '#123456', '#654321']);
    assert.deepEqual(undoDistinct(undo, other), other);
  });

  it('keeps the snapshot while the fixed palette is unchanged', () => {
    const undo = rememberDistinctFix(before, fixed);
    assert.equal(clearStaleDistinctUndo(undo, fixed), undo);
    assert.equal(canUndoDistinct(null, fixed), false);
    assert.deepEqual(undoDistinct(null, fixed), fixed);
  });

  it('tells the user when the fix could not resolve every clash', () => {
    assert.match(distinctFixToast('Accent #A → #B', 0, 0), /^Made the colors distinct/);
    const partial = distinctFixToast('Accent #A → #B', 2, 1);
    assert.match(partial, /not every clash could be fixed/);
    assert.match(partial, /2 clashes are still there/);
    assert.match(partial, /Unlock a swatch/);
    assert.match(distinctFixToast('Accent #A → #B', 1, 0), /1 clash is still there/);
  });
});

describe('Distinct-fix toast counts clashes the same way as the warning list', () => {
  it('counts a repeated color pair once per color-vision type, matching the warning list', async () => {
    const { countCollapsedIndexPairs, findCollapsedPairs } = await import('../utils/colorBlindness.ts');
    // The same red/green pair appears more than once by swatch index.
    const palette = ['#D62728', '#2CA02C', '#D62728', '#2CA02C', '#171513'];
    const warnings = findCollapsedPairs(palette);
    const indexCount = countCollapsedIndexPairs(palette);
    assert.ok(warnings.length > 0);
    assert.ok(indexCount > warnings.length, 'index counting inflates repeated pairs');
    const toast = distinctFixToast('Accent #A → #B', warnings.length, palette.length);
    assert.match(toast, new RegExp(warnings.length + ' clash'));
    assert.doesNotMatch(toast, new RegExp(indexCount + ' clashes'));
  });

  it('uses the warning-list length for the remaining clash count after a partial fix', async () => {
    const { findCollapsedPairs, resolveAllCollapsedPairs } = await import('../utils/colorBlindness.ts');
    const palette = ['#D62728', '#2CA02C', '#FF7F0E', '#D62728', '#2CA02C'];
    const locked = palette.map(() => true);
    const result = resolveAllCollapsedPairs(palette, locked);
    const remainingWarnings = findCollapsedPairs(result.hexes).length;
    assert.ok(remainingWarnings > 0);
    const toast = distinctFixToast('no change', remainingWarnings, locked.length);
    const expected = remainingWarnings === 1 ? '1 clash is still there' : remainingWarnings + ' clashes are still there';
    assert.match(toast, new RegExp(expected));
  });

  it('wires the studio toast to the warning-list count', () => {
    const src = readFileSync(new URL('../pages/StudioPage.tsx', import.meta.url), 'utf8');
    assert.match(src, /remainingWarnings = findCollapsedPairs\(/);
    assert.match(src, /remaining = remainingWarnings\.length/);
    assert.doesNotMatch(src, /countCollapsedIndexPairs/);
  });
});

describe('Distinct-fix toast names the scope when one color-vision type is selected', () => {
  it('says "across all color-vision types" when the list is filtered to one type', () => {
    for (const type of ['protanopia', 'deuteranopia', 'tritanopia'] as const) {
      const toast = distinctFixToast('Accent #A → #B', 3, 0, type);
      assert.match(toast, /3 clashes are still there across all color-vision types\./);
      assert.match(distinctFixToast('Accent #A → #B', 1, 1, type), /1 clash is still there across all color-vision types\./);
    }
  });

  it('keeps the existing wording when every color-vision type is shown', () => {
    assert.match(distinctFixToast('Accent #A → #B', 2, 1), /2 clashes are still there\. Unlock/);
    assert.match(distinctFixToast('Accent #A → #B', 2, 1, 'normal'), /2 clashes are still there\. Unlock/);
    assert.doesNotMatch(distinctFixToast('Accent #A → #B', 2, 1, 'normal'), /across all color-vision types/);
    assert.doesNotMatch(distinctFixToast('Accent #A → #B', 0, 0, 'protanopia'), /across all color-vision types/);
  });

  it('passes the selected color-vision type from the studio to the toast', () => {
    const src = readFileSync(new URL('../pages/StudioPage.tsx', import.meta.url), 'utf8');
    assert.match(src, /distinctFixToast\(summary, remaining, lockedCount, cvd, selectedTypeRemaining\)/);
  });
});
