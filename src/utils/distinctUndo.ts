import type { SwatchItem } from './colorEngine';

/**
 * Undo for "Make them distinct".
 * The snapshot is only valid while the palette is exactly the one the fix produced.
 * Any later palette change (edit, lock, generate, photo, loading a saved palette)
 * produces a new swatches array, so the snapshot stops applying and is cleared.
 */
export interface DistinctUndo {
  before: SwatchItem[];
  after: SwatchItem[];
}

const clone = (swatches: SwatchItem[]) => swatches.map((s) => ({ ...s }));

export function rememberDistinctFix(before: SwatchItem[], after: SwatchItem[]): DistinctUndo {
  return { before: clone(before), after };
}

export function canUndoDistinct(undo: DistinctUndo | null, current: SwatchItem[]): boolean {
  return undo !== null && undo.after === current;
}

/** Returns the palette to show after tapping Undo. Later edits are never replaced. */
export function undoDistinct(undo: DistinctUndo | null, current: SwatchItem[]): SwatchItem[] {
  return canUndoDistinct(undo, current) && undo ? clone(undo.before) : current;
}

/** Drop the snapshot once the palette has changed since the fix. */
export function clearStaleDistinctUndo(undo: DistinctUndo | null, current: SwatchItem[]): DistinctUndo | null {
  return undo !== null && undo.after !== current ? null : undo;
}

export function distinctFixToast(
  summary: string,
  remainingClashes: number,
  lockedCount: number,
  selectedVision: 'normal' | 'protanopia' | 'deuteranopia' | 'tritanopia' = 'normal'
): string {
  if (remainingClashes <= 0) {
    return 'Made the colors distinct: ' + summary + '. Tap Undo to go back.';
  }
  const left = remainingClashes === 1 ? '1 clash is' : remainingClashes + ' clashes are';
  const hint = lockedCount > 0
    ? ' Unlock a swatch or adjust one by hand.'
    : ' Adjust a swatch by hand.';
  return 'Changed ' + summary + ', but not every clash could be fixed: ' + left + ' still there' + (selectedVision === 'normal' ? '' : ' across all color-vision types') + '.' + hint + ' Tap Undo to go back.';
}
