import { useEffect, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { ImageTooLargeError, assignStudioRoles, extractPaletteFromImageFile, validatePaletteImage } from '../utils/photoPalette';
import { checkImageFileDimensions } from '../utils/imageDimensions';

interface PhotoPalettePickerProps {
  onPalette: (swatches: { role: string; hex: string }[], previewUrl: string) => void;
}

export function PhotoPalettePicker({ onPalette }: PhotoPalettePickerProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [status, setStatus] = useState<'idle' | 'working'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [colors, setColors] = useState<string[]>([]);
  const [preview, setPreview] = useState<string | null>(null);
  const previewRef = useRef<string | null>(null);

  // Release the preview image memory when the picker leaves the screen.
  useEffect(() => {
    return () => {
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      previewRef.current = null;
    };
  }, []);

  async function handleFile(file: File | undefined) {
    setError(null);
    const check = validatePaletteImage(file);
    if (!check.ok) {
      setError(check.reason);
      return;
    }
    // Reject huge photos from their header before the browser decodes them.
    const dims = await checkImageFileDimensions(file as File);
    if (!dims.ok) {
      setError(dims.reason);
      if (inputRef.current) inputRef.current.value = '';
      return;
    }
    setStatus('working');
    try {
      const hexes = await extractPaletteFromImageFile(file as File);
      if (hexes.length === 0) {
        setError('No colors could be read from that photo. Try a photo that is not fully transparent.');
        return;
      }
      setColors(hexes);
      if (previewRef.current) URL.revokeObjectURL(previewRef.current);
      const url = URL.createObjectURL(file as File);
      previewRef.current = url;
      setPreview(url);
      onPalette(assignStudioRoles(hexes), url);
    } catch (err) {
      setError(err instanceof ImageTooLargeError ? err.message : 'This browser could not open that photo. Try a JPG or PNG.');
    } finally {
      setStatus('idle');
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <section className="rounded-3xl border border-[#E7E2DA] bg-white p-4 space-y-3" data-testid="photo-palette">
      <div className="flex items-center gap-2">
        <ImagePlus className="h-4 w-4 text-[#B87D14]" aria-hidden="true" />
        <h2 className="text-sm font-bold text-[#171513]">Palette from a Photo</h2>
      </div>
      <p className="text-xs text-[#6B655E]">
        Snap or choose a photo and ShadeDay pulls 5 colors from it right on your phone. The photo is never uploaded.
      </p>
      <input
        ref={inputRef}
        type="file"
        accept="image/*,.heic,.heif"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        data-testid="photo-palette-input"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={status === 'working'}
        className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#171513] px-3 text-xs font-bold text-[#FAF8F5] disabled:opacity-60"
      >
        <ImagePlus className="h-4 w-4" aria-hidden="true" />
        {status === 'working' ? 'Reading colors…' : colors.length ? 'Choose another photo' : 'Choose a photo'}
      </button>
      {status === 'working' && (
        <p className="text-xs text-[#6B655E]" role="status">Sampling pixels on this device…</p>
      )}
      {error && (
        <p className="rounded-xl border border-[#F1C9BE] bg-[#FFF4F0] p-3 text-xs font-semibold text-[#8A3A22]" role="alert" data-testid="photo-palette-error">
          {error}
        </p>
      )}
      {colors.length > 0 && !error && (
        <div className="flex items-center gap-3" data-testid="photo-palette-result">
          {preview && <img src={preview} alt="Photo used for the palette" className="h-14 w-14 shrink-0 rounded-xl object-cover" />}
          <div className="flex min-w-0 flex-1 overflow-hidden rounded-xl border border-[#E7E2DA]">
            {colors.map((hex) => (
              <span key={hex} className="h-14 flex-1" style={{ backgroundColor: hex }} title={hex} />
            ))}
          </div>
        </div>
      )}
      {colors.length > 0 && !error && (
        <p className="text-xs font-semibold text-[#2F6B4F]" role="status">
          Loaded {colors.length} colors into the studio below: {colors.join(' · ')}
        </p>
      )}
    </section>
  );
}
