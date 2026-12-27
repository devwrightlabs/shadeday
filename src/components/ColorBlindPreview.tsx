import { CVD_OPTIONS, findCollapsedPairs, resolveAllCollapsedPairs, simulateCvd, type CvdType } from '../utils/colorBlindness';
import type { SwatchItem } from '../utils/colorEngine';

interface ColorBlindPreviewProps {
  swatches: SwatchItem[];
  value: CvdType;
  onChange: (value: CvdType) => void;
  onApplyFix: (hexes: string[], changes: { index: number; from: string; to: string }[]) => void;
  onUndo?: () => void;
  canUndo?: boolean;
}

export function ColorBlindPreview({ swatches, value, onChange, onApplyFix, onUndo, canUndo = false }: ColorBlindPreviewProps) {
  const hexes = swatches.map((s) => s.hex);
  const warnings = findCollapsedPairs(hexes);
  const shown = value === 'normal' ? warnings : warnings.filter((w) => w.type === value);
  const locked = swatches.map((sw) => Boolean(sw.locked));
  const lockedCount = locked.filter(Boolean).length;
  // Always plan against every clash, even when one simulation is selected, so one tap clears them all.
  const fix = resolveAllCollapsedPairs(hexes, locked);

  return (
    <section className="rounded-3xl border border-[#E7E2DA] bg-white p-4 space-y-3" data-testid="cvd-preview">
      <h2 className="text-sm font-bold text-[#171513]">Color-Blindness Preview</h2>
      <p className="text-xs text-[#6B655E]">See the swatches and the real-UI mockup as people with color-vision deficiency see them.</p>
      <div className="grid grid-cols-2 gap-1.5" role="group" aria-label="Color vision simulation">
        {CVD_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            aria-pressed={value === opt.id}
            data-testid={'cvd-' + opt.id}
            className={'min-h-[44px] rounded-xl px-2 text-xs font-bold ' + (value === opt.id ? 'bg-[#171513] text-[#FAF8F5]' : 'border border-[#E7E2DA] bg-[#FAF8F5] text-[#4C463F]')}
          >
            {opt.label}
          </button>
        ))}
      </div>
      <div className="flex overflow-hidden rounded-xl border border-[#E7E2DA]" aria-label="Simulated swatches">
        {swatches.map((s, i) => (
          <span key={i} className="h-10 flex-1" style={{ backgroundColor: simulateCvd(s.hex, value) }} />
        ))}
      </div>
      {canUndo && onUndo && (
        <button
          type="button"
          onClick={onUndo}
          className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#D8D0C5] bg-[#FAF8F5] px-3 text-xs font-bold text-[#171513]"
          data-testid="cvd-undo"
        >
          Undo “Make them distinct”
        </button>
      )}
      {shown.length === 0 ? (
        <p className="rounded-xl bg-[#F1F7F3] p-3 text-xs font-semibold text-[#2F6B4F]" role="status" data-testid="cvd-ok">
          {value === 'normal' ? 'No two swatches collapse under protanopia, deuteranopia, or tritanopia.' : 'No swatches collapse under ' + value + '.'}
        </p>
      ) : (
        <div className="space-y-2">
          <ul className="space-y-2" data-testid="cvd-warnings">
            {shown.map((w) => (
              <li key={w.type + w.aIndex + '-' + w.bIndex} className="rounded-xl border border-[#F1DDB8] bg-[#FFF8EA] p-3 text-xs text-[#7A5410]">
                <p className="font-semibold">
                  {swatches[w.aIndex]?.role ?? 'Swatch ' + (w.aIndex + 1)} ({w.aHex}) and {swatches[w.bIndex]?.role ?? 'Swatch ' + (w.bIndex + 1)} ({w.bHex}) look alike under {w.type}.
                </p>
              </li>
            ))}
          </ul>
          {fix.changes.length > 0 ? (
            <button
              type="button"
              onClick={() => onApplyFix(fix.hexes, fix.changes)}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#171513] px-3 text-xs font-bold text-[#FAF8F5]"
              data-testid="cvd-fix"
            >
              <span className="flex -space-x-1" aria-hidden="true">
                {fix.changes.map((c) => (
                  <span key={c.index} className="h-5 w-5 rounded-md border border-white/40" style={{ backgroundColor: c.to }} />
                ))}
              </span>
              {warnings.length > 1 || fix.changes.length > 1 ? 'Make them distinct: fix all clashes in one tap' : 'Make them distinct: use ' + fix.changes[0].to}
            </button>
          ) : (
            <p className="rounded-xl bg-[#FFF8EA] p-3 text-xs text-[#7A5410]" data-testid="cvd-no-fix">
              No automatic fix found{lockedCount > 0 ? ' without changing locked swatches. Unlock a swatch and try again.' : '. Adjust a swatch by hand.'}
            </p>
          )}
          {!fix.resolved && fix.changes.length > 0 && (
            <p className="text-xs text-[#7A5410]">This reduces the clashes but may not remove every one. Tap again if a warning remains.</p>
          )}
        </div>
      )}
    </section>
  );
}
