import { describe, it } from 'node:test';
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
