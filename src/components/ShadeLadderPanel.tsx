import { useMemo, useState } from 'react';
import { Copy, Layers } from 'lucide-react';
import type { SwatchItem } from '../utils/colorEngine';
import { buildShadeLadder, ladderToCss } from '../utils/shadeLadder';

export function ShadeLadderPanel({ swatches }: { swatches: SwatchItem[] }) {
  const [selected, setSelected] = useState(0);
  const [status, setStatus] = useState<{ kind: 'idle' | 'success' | 'error'; text: string }>({ kind: 'idle', text: '' });
  const [manual, setManual] = useState<string | null>(null);

  const index = Math.min(selected, Math.max(0, swatches.length - 1));
  const swatch = swatches[index];
  const ladder = useMemo(() => (swatch ? buildShadeLadder(swatch.hex) : null), [swatch]);

  async function copyText(text: string, done: string) {
    setManual(null);
    try {
      await navigator.clipboard.writeText(text);
      setStatus({ kind: 'success', text: done });
    } catch {
      setManual(text);
      setStatus({ kind: 'error', text: 'Copying is blocked in this browser. Copy the text below instead.' });
    }
  }

  return (
    <section className="rounded-3xl border border-[#E7E2DA] bg-white p-4 space-y-3" data-testid="shade-ladder">
      <div className="flex items-start gap-2">
        <Layers className="mt-0.5 h-5 w-5 shrink-0 text-[#E05A47]" aria-hidden="true" />
        <div className="min-w-0">
          <h2 className="text-sm font-bold text-[#171513]">Shade ladder</h2>
          <p className="text-[12px] text-[#6B655E]">
            One color is not enough for hover states, borders, soft backgrounds, and text. Build lighter tints and darker shades of any swatch, and see which text color stays readable on each step.
          </p>
        </div>
      </div>

      {swatches.length === 0 || !swatch ? (
        <p className="rounded-xl bg-[#FAF8F5] p-3 text-xs text-[#6B655E]" data-testid="ladder-empty">
          Add a swatch to the palette first. Then pick it here to see its tints and shades.
        </p>
      ) : (
        <>
          <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Swatch to build a ladder from">
            {swatches.map((s, i) => (
              <button
                key={s.role + i}
                type="button"
                onClick={() => {
                  setSelected(i);
                  setStatus({ kind: 'idle', text: '' });
                  setManual(null);
                }}
                aria-pressed={i === index}
                aria-label={s.role + ' ' + s.hex}
                className={'flex min-h-[44px] min-w-[44px] flex-col items-center justify-center rounded-xl border px-1 text-[12px] font-bold ' + (i === index ? 'border-[#171513] bg-[#EFEAE2] text-[#171513]' : 'border-[#E7E2DA] bg-white text-[#6B655E]')}
                data-testid={'ladder-swatch-' + i}
              >
                <span className="h-4 w-4 rounded-full border border-black/10" style={{ backgroundColor: s.hex }} aria-hidden="true" />
                <span className="max-w-full truncate">{s.role}</span>
              </button>
            ))}
          </div>

          {ladder && !ladder.ok ? (
            <p className="rounded-xl bg-[#FFF1EE] p-3 text-xs font-semibold text-[#C94432]" role="alert" data-testid="ladder-error">
              {ladder.reason}
            </p>
          ) : ladder && ladder.ok ? (
            <>
              <ol className="space-y-1.5" data-testid="ladder-steps">
                {ladder.steps.map((step) => (
                  <li key={step.index}>
                    <button
                      type="button"
                      onClick={() => void copyText(step.hex, 'Copied ' + step.hex + ' (' + step.label.toLowerCase() + ' of ' + swatch.role + ').')}
                      className={'flex min-h-[48px] w-full items-center gap-3 rounded-xl border px-3 text-left ' + (step.isBase ? 'border-[#171513]' : 'border-black/10')}
                      style={{ backgroundColor: step.hex, color: step.textHex }}
                      aria-label={'Copy ' + step.hex + ', ' + step.label}
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs font-extrabold">{step.hex}</span>
                        <span className="block text-[12px] font-semibold opacity-90">{step.label}</span>
                      </span>
                      <span className="shrink-0 text-[12px] font-bold">
                        {step.textRatio.toFixed(2)}:1 {step.textGrade}
                      </span>
                      <Copy className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ol>
              <p className="text-[12px] text-[#6B655E]">Tap a step to copy its hex. The ratio is the better of dark or white text on that step.</p>
              <button
                type="button"
                onClick={() => void copyText(ladderToCss(swatch.role, ladder.steps), 'Copied ' + ladder.steps.length + ' CSS variables for ' + swatch.role + '.')}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#171513] px-3 text-xs font-bold text-[#FAF8F5]"
                data-testid="ladder-copy-css"
              >
                <Copy className="h-4 w-4" aria-hidden="true" />
                Copy ladder as CSS variables
              </button>
            </>
          ) : null}
        </>
      )}

      <p
        className="min-h-[16px] text-xs font-semibold"
        role={status.kind === 'error' ? 'alert' : 'status'}
        aria-live="polite"
        data-testid="ladder-status"
      >
        {status.text && <span className={status.kind === 'error' ? 'text-[#C94432]' : 'text-[#2A8C82]'}>{status.text}</span>}
      </p>
      {manual && (
        <textarea
          readOnly
          value={manual}
          aria-label="Shade ladder text to copy"
          className="min-h-[96px] w-full rounded-xl border border-[#E7E2DA] bg-white p-2 text-xs text-[#171513]"
        />
      )}
    </section>
  );
}
