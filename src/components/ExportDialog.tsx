import { useMemo, useState } from 'react';
import type { Doc, SourceImage } from '../engine/types';
import { Icon } from './Icons';
import { SliderRow } from './controls';

const MAX_EXPORT_SIDE = 3200;

function targetDims(source: SourceImage, scale: number) {
  const rawW = source.width * scale;
  const rawH = source.height * scale;
  const f = Math.min(1, MAX_EXPORT_SIDE / Math.max(rawW, rawH));
  return { w: Math.max(1, Math.round(rawW * f)), h: Math.max(1, Math.round(rawH * f)) };
}

export function ExportDialog({
  source,
  doc,
  seed,
  onClose,
  renderExport,
  exportProgress,
  onToast,
}: {
  source: SourceImage;
  doc: Doc;
  seed: number;
  onClose: () => void;
  renderExport: (doc: Doc, w: number, h: number) => Promise<Uint8ClampedArray>;
  exportProgress: number;
  onToast: (msg: string) => void;
}) {
  const [format, setFormat] = useState<'png' | 'jpeg'>('png');
  const [scale, setScale] = useState(1);
  const [customWidth, setCustomWidth] = useState('');
  const [quality, setQuality] = useState(0.92);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const custom = customWidth.trim().length > 0;
  const dims = useMemo(() => {
    if (custom) {
      const wRaw = Math.max(16, Math.min(MAX_EXPORT_SIDE, parseInt(customWidth, 10) || source.width));
      const h = Math.round(wRaw * (source.height / source.width));
      const f = Math.min(1, MAX_EXPORT_SIDE / Math.max(wRaw, h));
      return { w: Math.round(wRaw * f), h: Math.max(1, Math.round(h * f)) };
    }
    return targetDims(source, scale);
  }, [custom, customWidth, scale, source]);

  async function handleExport() {
    if (exporting) return;
    setExporting(true);
    setError(null);
    try {
      const data = await renderExport(doc, dims.w, dims.h);
      const canvas = document.createElement('canvas');
      canvas.width = dims.w;
      canvas.height = dims.h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas 2D is not available');
      if (format === 'jpeg') {
        ctx.fillStyle = '#050409';
        ctx.fillRect(0, 0, dims.w, dims.h);
      }
      const pixels = new Uint8ClampedArray(dims.w * dims.h * 4);
      pixels.set(data);
      const imageData = new ImageData(pixels, dims.w, dims.h);
      ctx.putImageData(imageData, 0, 0);

      await new Promise<void>((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error('Export failed'));
              return;
            }
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `glitchstudio_${seed}_${dims.w}x${dims.h}.${format === 'jpeg' ? 'jpg' : 'png'}`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 4000);
            resolve();
          },
          format === 'jpeg' ? 'image/jpeg' : 'image/png',
          format === 'jpeg' ? quality : undefined,
        );
      });
      onToast(`Exported ${format === 'jpeg' ? 'JPG' : 'PNG'} · ${dims.w} × ${dims.h}`);
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && !exporting && onClose()}>
      <div className="modal export-modal" role="dialog" aria-modal="true" aria-label="Export artwork">
        <div className="pop-head">
          <h2 className="pop-title">Export image</h2>
          <button type="button" className="icon-btn" onClick={onClose} disabled={exporting} aria-label="Close export">
            <Icon name="close" />
          </button>
        </div>

        <div className="export-preview">
          <div className="export-frame">
            <span className="export-dims">{dims.w} × {dims.h}</span>
            <span className="export-meta">
              {format === 'png' ? 'PNG' : 'JPEG'} · {custom ? 'Custom width' : `${scale}×`} · Full resolution
            </span>
          </div>
          <p className="pop-note">All effects run again at the chosen size.</p>
        </div>

        <div className="pop-section">
          <span className="section-label">Format</span>
          <div className="segmented">
            {(['png', 'jpeg'] as const).map((f) => (
              <button
                key={f}
                type="button"
                className={format === f ? 'active' : ''}
                onClick={() => setFormat(f)}
              >
                {f === 'png' ? 'PNG' : 'JPEG'}
              </button>
            ))}
          </div>
        </div>

        <div className="pop-section">
          <span className="section-label">Resolution</span>
          <div className="segmented scales">
            {[0.5, 1, 1.5, 2].map((s) => {
              const d = targetDims(source, s);
              return (
                <button
                  key={s}
                  type="button"
                  className={!custom && scale === s ? 'active' : ''}
                  onClick={() => {
                    setScale(s);
                    setCustomWidth('');
                  }}
                >
                  <span>{s}×</span>
                  <small>{d.w}×{d.h}</small>
                </button>
              );
            })}
          </div>
          <div className="custom-res">
            <span className="control-label">Custom width</span>
            <input
              type="number"
              className="text-input"
              placeholder={String(source.width)}
              value={customWidth}
              min={16}
              max={MAX_EXPORT_SIDE}
              onChange={(e) => setCustomWidth(e.target.value)}
              aria-label="Custom export width"
            />
            <span className="control-label">px</span>
          </div>
        </div>

        {format === 'jpeg' ? (
          <div className="pop-section">
            <SliderRow
              label="JPEG quality"
              value={quality}
              min={0.35}
              max={1}
              step={0.01}
              onChange={setQuality}
              accent="#ff5a1f"
            />
          </div>
        ) : (
          <p className="pop-note">PNG keeps transparency and lossless quality.</p>
        )}

        {exporting ? (
          <div className="export-progress">
            <div className="progress-head">
              <span>Rendering full resolution</span>
              <span>{Math.round(exportProgress * 100)}%</span>
            </div>
            <div className="progress-track">
              <div className="progress-fill" style={{ transform: `scaleX(${Math.max(0.03, exportProgress)})` }} />
            </div>
            <span className="pop-note">Do not close this tab. Heavy stacks can take a few seconds.</span>
          </div>
        ) : null}

        {error ? (
          <div className="error-line">
            <Icon name="warning" /> {error}
          </div>
        ) : null}

        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose} disabled={exporting}>
            Cancel
          </button>
          <button type="button" className="btn primary" onClick={handleExport} disabled={exporting}>
            <Icon name="download" />
            {exporting ? 'Rendering…' : `Export ${format === 'png' ? 'PNG' : 'JPG'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
