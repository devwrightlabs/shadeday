import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  Lock,
  RefreshCw,
  Sun,
  Trash2,
  Unlock,
  Wand2,
} from 'lucide-react';
import {
  autoFixContrast,
  contrastRatio,
  generateHarmony,
  HarmonyMode,
  hsbToHex,
  SwatchItem,
  wcagGrade,
} from '../utils/colorEngine';
import {
  exportCssVariables,
  exportFigmaJsonTokens,
  exportHexList,
  exportTailwindConfig,
  exportTailwindV4Theme,
  renderSwatchSheetDataUrl,
} from '../utils/paletteExport';
import { SavedPalette, ShadeDayState } from '../utils/storage';
import { PhotoPalettePicker } from '../components/PhotoPalettePicker';
import { ColorBlindPreview } from '../components/ColorBlindPreview';
import { ShadeLadderPanel } from '../components/ShadeLadderPanel';
import { findCollapsedPairs, simulateCvd, type CvdType } from '../utils/colorBlindness';
import {
  canUndoDistinct,
  clearStaleDistinctUndo,
  distinctFixToast,
  rememberDistinctFix,
  undoDistinct,
  type DistinctUndo,
} from '../utils/distinctUndo';
import { EmptyStateCard, SuccessBanner } from '../components/StateViews';

interface StudioPageProps {
  state: ShadeDayState;
  initialSwatches: SwatchItem[] | null;
  initialName: string | null;
  onSavePalette: (palette: SavedPalette) => void;
  onDeletePalette: (id: string) => void;
}

const HARMONIES: { id: HarmonyMode; label: string }[] = [
  { id: 'analogous', label: 'Analogous' },
  { id: 'complementary', label: 'Complementary' },
  { id: 'triadic', label: 'Triadic' },
  { id: 'split', label: 'Split' },
  { id: 'monochrome', label: 'Mono' },
];

type PreviewContext = 'ui' | 'room' | 'outfit';
type LightingMood = 'daylight' | 'warm' | 'night';
type ExportTab = 'css' | 'tailwind' | 'hex' | 'tailwind4' | 'figma';

export function StudioPage({
  state,
  initialSwatches,
  initialName,
  onSavePalette,
  onDeletePalette,
}: StudioPageProps) {
  const navigate = useNavigate();
  const [paletteName, setPaletteName] = useState(initialName || 'Terracotta Studio');
  const [harmony, setHarmony] = useState<HarmonyMode>('complementary');
  const [swatches, setSwatches] = useState<SwatchItem[]>(
    () => initialSwatches ?? generateHarmony('#E05A47', 'complementary')
  );
  const [previewCtx, setPreviewCtx] = useState<PreviewContext>('ui');
  const [lighting, setLighting] = useState<LightingMood>('daylight');
  const [exportTab, setExportTab] = useState<ExportTab>('css');
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [cvd, setCvd] = useState<CvdType>('normal');
  const [cvdUndo, setCvdUndo] = useState<DistinctUndo | null>(null);

  // Any palette change after the fix (edit, lock, generate, photo, loading a saved palette)
  // makes a new swatches array, so the undo snapshot is cleared and Undo cannot overwrite it.
  useEffect(() => {
    setCvdUndo((undo) => clearStaleDistinctUndo(undo, swatches));
  }, [swatches]);

  const applyHarmony = (baseHex: string, mode: HarmonyMode) => {
    const fresh = generateHarmony(baseHex, mode);
    setSwatches((prev) =>
      fresh.map((item, idx) => (prev[idx]?.locked ? prev[idx] : item))
    );
  };

  const handleShuffle = () => {
    const randomBase = hsbToHex({
      h: Math.floor(Math.random() * 360),
      s: Math.floor(42 + Math.random() * 44),
      b: Math.floor(46 + Math.random() * 38),
    });
    applyHarmony(randomBase, harmony);
  };

  const toggleLock = (idx: number) => {
    setSwatches((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, locked: !s.locked } : s))
    );
  };

  const updateSwatchHex = (idx: number, hex: string) => {
    setSwatches((prev) =>
      prev.map((s, i) => (i === idx ? { ...s, hex: hex.toUpperCase() } : s))
    );
  };

  // Mockup preview colors: real palette, or simulated for the chosen color-vision type.
  const view = (hex: string) => simulateCvd(hex, cvd);
  const canvasHex = swatches[0]?.hex ?? '#FAF8F5';
  const surfaceHex = swatches[1]?.hex ?? '#F0EBE3';
  const primaryHex = swatches[2]?.hex ?? '#E05A47';
  const accentHex = swatches[3]?.hex ?? '#2A8C82';
  const inkHex = swatches[4]?.hex ?? '#171513';

  const contrastChecks = useMemo(
    () => [
      {
        label: 'Ink on Canvas',
        fgIndex: 4,
        fg: inkHex,
        bg: canvasHex,
        ratio: contrastRatio(inkHex, canvasHex),
      },
      {
        label: 'Primary on Canvas',
        fgIndex: 2,
        fg: primaryHex,
        bg: canvasHex,
        ratio: contrastRatio(primaryHex, canvasHex),
      },
      {
        label: 'Accent on Surface',
        fgIndex: 3,
        fg: accentHex,
        bg: surfaceHex,
        ratio: contrastRatio(accentHex, surfaceHex),
      },
    ],
    [canvasHex, surfaceHex, primaryHex, accentHex, inkHex]
  );

  const handleAutoFix = (fgIndex: number, fg: string, bg: string) => {
    const fixed = autoFixContrast(fg, bg, 4.5);
    updateSwatchHex(fgIndex, fixed);
    setToast(`Adjusted ${swatches[fgIndex].role} to ${fixed} for WCAG AA (≥4.5:1).`);
  };

  const exportText = useMemo(() => {
    if (exportTab === 'css') return exportCssVariables(paletteName, swatches);
    if (exportTab === 'tailwind') return exportTailwindConfig(paletteName, swatches);
    if (exportTab === 'hex') return exportHexList(swatches);
    if (exportTab === 'tailwind4') return exportTailwindV4Theme(paletteName, swatches);
    return exportFigmaJsonTokens(paletteName, swatches);
  }, [exportTab, paletteName, swatches]);

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportText);
    } catch {
      // ignore
    }
    setCopied(true);
    setToast('Palette code copied to clipboard.');
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadPng = () => {
    const url = renderSwatchSheetDataUrl(paletteName, swatches);
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `${paletteName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'shadeday'}-palette.png`;
    a.click();
    setToast('PNG swatch sheet downloaded.');
  };

  const handleSaveOffline = () => {
    const saved: SavedPalette = {
      id: `pal-${Date.now().toString(36)}`,
      name: paletteName.trim() || 'Untitled Studio Palette',
      swatches: swatches.map(({ role, hex }) => ({ role, hex })),
      source: 'studio',
      createdAt: new Date().toISOString(),
    };
    onSavePalette(saved);
    setToast('Saved offline to your local Palette Vault (no login required).');
  };

  const lightingFilter =
    lighting === 'warm'
      ? 'sepia(0.16) saturate(1.06) brightness(0.98)'
      : lighting === 'night'
        ? 'brightness(0.78) contrast(1.08)'
        : 'none';

  return (
    <div className="space-y-4">
      {toast && <SuccessBanner message={toast} />}

      <PhotoPalettePicker
        onPalette={(roles) => {
          setSwatches(roles.map((r) => ({ role: r.role, hex: r.hex })));
          setPaletteName('Photo Palette');
          setToast('Photo colors loaded into the studio — processed on this device only.');
        }}
      />

      {/* Generator Header */}
      <section className="rounded-3xl border border-[#E7E2DA] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1">
            <label htmlFor="palette-name" className="sr-only">Palette Name</label>
            <input
              id="palette-name"
              type="text"
              value={paletteName}
              onChange={(e) => setPaletteName(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-[#E7E2DA] bg-[#FAF8F5] px-3 text-sm font-bold text-[#171513] focus:border-[#171513] focus:outline-none"
              placeholder="Palette name"
            />
          </div>
          <button
            type="button"
            onClick={handleShuffle}
            className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#171513] px-3.5 text-xs font-bold text-[#FAF8F5] active:scale-[0.98]"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Generate
          </button>
        </div>

        {/* Harmony pills */}
        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {HARMONIES.map((h) => (
            <button
              key={h.id}
              type="button"
              onClick={() => {
                setHarmony(h.id);
                applyHarmony(primaryHex, h.id);
              }}
              className={`min-h-[44px] shrink-0 rounded-xl px-3 text-xs font-semibold ${
                harmony === h.id
                  ? 'bg-[#171513] text-[#FAF8F5]'
                  : 'border border-[#E7E2DA] bg-[#FAF8F5] text-[#4C463F]'
              }`}
            >
              {h.label}
            </button>
          ))}
        </div>

        {/* 5 Interactive Swatches */}
        <div className="space-y-2">
          {swatches.map((s, idx) => (
            <div
              key={s.role}
              className="flex items-center gap-2.5 rounded-2xl border border-[#EAE4DC] bg-[#FAF8F5] p-2"
            >
              <label className="relative h-11 w-14 shrink-0 cursor-pointer overflow-hidden rounded-xl border border-black/10">
                <input
                  type="color"
                  value={s.hex}
                  onChange={(e) => updateSwatchHex(idx, e.target.value)}
                  aria-label={`Pick ${s.role} color`}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
                <span className="block h-full w-full" style={{ backgroundColor: s.hex }} />
              </label>

              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#171513]">{s.role}</p>
                <p className="font-mono text-[12px] text-[#6B655E]">{s.hex}</p>
              </div>

              <button
                type="button"
                onClick={() => toggleLock(idx)}
                aria-label={s.locked ? `Unlock ${s.role}` : `Lock ${s.role}`}
                className={`flex h-11 w-11 items-center justify-center rounded-xl border ${
                  s.locked
                    ? 'border-[#171513] bg-[#171513] text-[#FAF8F5]'
                    : 'border-[#E7E2DA] bg-white text-[#6B655E]'
                }`}
              >
                {s.locked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={handleSaveOffline}
          className="flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#D8D0C5] bg-[#FAF8F5] text-xs font-bold text-[#171513]"
        >
          <Bookmark className="h-4 w-4" />
          Save to Offline Local Vault (Free)
        </button>
      </section>

      {/* Live WCAG 2.2 Contrast Checker + Auto-Fix */}
      <section className="rounded-3xl border border-[#E7E2DA] bg-white p-4 space-y-3">
        <div>
          <h2 className="text-sm font-bold text-[#171513]">Live WCAG 2.2 Contrast</h2>
          <p className="text-[12px] text-[#6B655E]">
            Catch unreadable text pairs before you ship — 1 tap auto-fixes to AA (4.5:1).
          </p>
        </div>

        <div className="space-y-2">
          {contrastChecks.map((c) => {
            const grade = wcagGrade(c.ratio);
            const passes = c.ratio >= 4.5;
            return (
              <div
                key={c.label}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[#EAE4DC] bg-[#FAF8F5] p-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-black/10 text-xs font-extrabold"
                    style={{ backgroundColor: c.bg, color: c.fg }}
                  >
                    Aa
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#171513]">{c.label}</p>
                    <p className="text-[12px] text-[#6B655E]">
                      {c.ratio.toFixed(2)}:1 ·{' '}
                      <span className={passes ? 'font-bold text-[#2A8C82]' : 'font-bold text-[#C94432]'}>
                        {grade}
                      </span>
                    </p>
                  </div>
                </div>

                {!passes ? (
                  <button
                    type="button"
                    onClick={() => handleAutoFix(c.fgIndex, c.fg, c.bg)}
                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl bg-[#E05A47] px-3 text-xs font-bold text-white"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    Auto-Fix
                  </button>
                ) : (
                  <span className="rounded-full bg-[#EFFAF7] px-2.5 py-1 text-[12px] font-bold text-[#165C52]">
                    Pass
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Real-World Context & Lighting Mockup Previewer */}
      <section className="rounded-3xl border border-[#E7E2DA] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-[#171513]">Real-World Mockup</h2>
          <div className="inline-flex items-center gap-1 text-[12px] text-[#6B655E]">
            <Sun className="h-3.5 w-3.5" />
            Lighting
          </div>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {(['ui', 'room', 'outfit'] as PreviewContext[]).map((ctx) => (
            <button
              key={ctx}
              type="button"
              onClick={() => setPreviewCtx(ctx)}
              className={`min-h-[44px] rounded-xl text-xs font-bold ${
                previewCtx === ctx
                  ? 'bg-[#171513] text-[#FAF8F5]'
                  : 'border border-[#E7E2DA] bg-[#FAF8F5] text-[#4C463F]'
              }`}
            >
              {ctx === 'ui' ? 'Mobile UI' : ctx === 'room' ? 'Room' : 'Outfit'}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {([
            ['daylight', 'Daylight'],
            ['warm', 'Warm Indoor'],
            ['night', 'Dim Night'],
          ] as [LightingMood, string][]).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setLighting(id)}
              className={`min-h-[44px] rounded-xl text-[12px] font-semibold ${
                lighting === id
                  ? 'border border-[#171513] bg-[#EFEAE2] text-[#171513]'
                  : 'border border-[#EAE4DC] bg-white text-[#6B655E]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div
          className="rounded-2xl border border-black/10 p-4 transition-all"
          style={{ backgroundColor: view(canvasHex), filter: lightingFilter }}
        >
          {previewCtx === 'ui' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold" style={{ color: view(inkHex) }}>
                  Studio App Preview
                </span>
                <span
                  className="rounded-full px-2.5 py-0.5 text-[12px] font-bold"
                  style={{ backgroundColor: view(accentHex), color: view(canvasHex) }}
                >
                  Live
                </span>
              </div>
              <div className="rounded-xl p-3 space-y-1.5" style={{ backgroundColor: view(surfaceHex) }}>
                <p className="text-xs font-bold" style={{ color: view(inkHex) }}>
                  {paletteName}
                </p>
                <p className="text-[12px] opacity-80" style={{ color: view(inkHex) }}>
                  Check readability and visual balance before exporting tokens.
                </p>
                <span
                  className="mt-1 inline-block rounded-lg px-3 py-1.5 text-[12px] font-bold"
                  style={{ backgroundColor: view(primaryHex), color: view(canvasHex) }}
                >
                  Primary Action
                </span>
              </div>
            </div>
          )}

          {previewCtx === 'room' && (
            <div className="space-y-2">
              <div className="h-20 rounded-xl p-3 flex items-end justify-between" style={{ backgroundColor: view(surfaceHex) }}>
                <div className="h-10 w-16 rounded-lg shadow-xs" style={{ backgroundColor: view(primaryHex) }} />
                <div className="h-14 w-12 rounded-t-full border-2 border-white/40" style={{ backgroundColor: view(accentHex) }} />
                <div className="h-8 w-10 rounded-md" style={{ backgroundColor: view(inkHex) }} />
              </div>
              <p className="text-[12px] font-semibold" style={{ color: view(inkHex) }}>
                Wall ({view(surfaceHex)}) · Sofa ({view(primaryHex)}) · Accent Arch ({view(accentHex)})
              </p>
            </div>
          )}

          {previewCtx === 'outfit' && (
            <div className="flex items-center gap-3">
              <div className="flex flex-col items-center gap-1.5">
                <div className="h-12 w-16 rounded-xl" style={{ backgroundColor: view(primaryHex) }} title="Jacket / Top" />
                <div className="h-12 w-14 rounded-lg" style={{ backgroundColor: view(inkHex) }} title="Trousers" />
              </div>
              <div className="space-y-1.5 text-[12px]" style={{ color: view(inkHex) }}>
                <p className="font-bold">Streetwear Fit Check</p>
                <p className="opacity-85">Top: {view(primaryHex)} · Bottom: {view(inkHex)}</p>
                <span
                  className="inline-block rounded-full px-2.5 py-0.5 text-[12px] font-bold"
                  style={{ backgroundColor: view(accentHex), color: view(canvasHex) }}
                >
                  Sneaker / Cap Pop: {view(accentHex)}
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      <ColorBlindPreview
        swatches={swatches}
        value={cvd}
        onChange={setCvd}
        canUndo={canUndoDistinct(cvdUndo, swatches)}
        onUndo={() => {
          if (!canUndoDistinct(cvdUndo, swatches)) {
            setCvdUndo(null);
            return;
          }
          setSwatches(undoDistinct(cvdUndo, swatches));
          setCvdUndo(null);
          setToast('Restored the colors from before “Make them distinct”.');
        }}
        onApplyFix={(hexes, changes) => {
          const after = swatches.map((sw, i) => (hexes[i] ? { ...sw, hex: hexes[i].toUpperCase() } : sw));
          setCvdUndo(rememberDistinctFix(swatches, after));
          setSwatches(after);
          const summary = changes
            .map((c) => (swatches[c.index]?.role ?? 'Swatch ' + (c.index + 1)) + ' ' + c.from + ' → ' + c.to)
            .join(', ');
          // Match the warning list: one entry per distinct color pair and color-vision type.
          const remainingWarnings = findCollapsedPairs(after.map((sw) => sw.hex));
          const remaining = remainingWarnings.length;
          const selectedTypeRemaining = remainingWarnings.filter((w) => w.type === cvd).length;
          const lockedCount = after.filter((sw) => sw.locked).length;
          setToast(distinctFixToast(summary, remaining, lockedCount, cvd, selectedTypeRemaining));
        }}
      />

      <ShadeLadderPanel swatches={swatches} />

      {/* Instant Export */}
      <section className="rounded-3xl border border-[#E7E2DA] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#171513]">Export Swatches</h2>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D8D0C5] bg-[#FAF8F5] px-3 text-xs font-bold text-[#171513]"
          >
            <Download className="h-3.5 w-3.5" />
            PNG Sheet
          </button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto pb-0.5">
          {([
            ['css', 'CSS', false],
            ['tailwind', 'Tailwind', false],
            ['hex', 'HEX', false],
            ['tailwind4', 'TW v4 @theme', true],
            ['figma', 'Figma JSON', true],
          ] as [ExportTab, string, boolean][]).map(([id, label, isPro]) => {
            const locked = isPro && !state.entitlements.archive_pass;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (locked) {
                    navigate('/passes');
                    return;
                  }
                  setExportTab(id);
                }}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-semibold ${
                  exportTab === id
                    ? 'bg-[#171513] text-[#FAF8F5]'
                    : 'border border-[#E7E2DA] bg-[#FAF8F5] text-[#4C463F]'
                }`}
              >
                {label}
                {locked && <Lock className="h-3 w-3 opacity-75" />}
              </button>
            );
          })}
        </div>

        <pre className="max-h-40 overflow-x-auto rounded-2xl bg-[#171513] p-3 font-mono text-[12px] leading-relaxed text-[#FAF8F5]">
          {exportText}
        </pre>

        <button
          type="button"
          onClick={() => void handleCopyExport()}
          className="flex min-h-[46px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#171513] text-xs font-bold text-[#FAF8F5]"
        >
          {copied ? <Check className="h-4 w-4 text-[#6EE7B7]" /> : <Copy className="h-4 w-4" />}
          {copied ? 'Copied!' : 'Copy Export Code'}
        </button>
      </section>

      {/* Offline Local Palette Vault */}
      <section className="rounded-3xl border border-[#E7E2DA] bg-white p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#171513]">Offline Palette Vault</h2>
          <span className="text-xs font-semibold text-[#6B655E]">
            {state.savedPalettes.length} saved
          </span>
        </div>

        {state.savedPalettes.length === 0 ? (
          <EmptyStateCard
            title="Your local vault is empty"
            description="Unlike paywalled palette apps, ShadeDay saves your palettes right on your phone for free — no login needed."
            actionLabel="Save Current Palette"
            onAction={handleSaveOffline}
          />
        ) : (
          <div className="space-y-2">
            {state.savedPalettes.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[#EAE4DC] bg-[#FAF8F5] p-2.5"
              >
                <button
                  type="button"
                  onClick={() => {
                    setPaletteName(p.name);
                    setSwatches(p.swatches);
                    setToast(`Loaded "${p.name}" into Studio.`);
                  }}
                  className="min-h-[44px] min-w-0 flex-1 py-1 text-left"
                >
                  <p className="truncate text-xs font-bold text-[#171513]">{p.name}</p>
                  <div className="mt-1.5 flex gap-1">
                    {p.swatches.map((s, i) => (
                      <span
                        key={i}
                        className="h-5 w-7 rounded-md border border-black/10"
                        style={{ backgroundColor: s.hex }}
                      />
                    ))}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeletePalette(p.id)}
                  aria-label={`Delete ${p.name}`}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#E7E2DA] bg-white text-[#6B655E]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
