import { useEffect, useRef, useState } from 'react';
import type { PreviewFrame } from '../engine/useGlitchEngine';
import type { Quality, SourceImage } from '../engine/types';
import { Icon } from './Icons';

function clamp(v: number, lo: number, hi: number) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function Stage({
  source,
  preview,
  target,
  rendering,
  quality,
  setQuality,
  onDropFiles,
  onImport,
  onLoadDemo,
  onReset,
  bypass,
  error,
}: {
  source: SourceImage | null;
  preview: PreviewFrame | null;
  target: { w: number; h: number } | null;
  rendering: boolean;
  quality: Quality;
  setQuality: (q: Quality) => void;
  onDropFiles: (files: FileList) => void;
  onImport: () => void;
  onLoadDemo: () => void;
  onReset: () => void;
  bypass: boolean;
  error: string | null;
}) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const originalRef = useRef<HTMLCanvasElement>(null);
  const processedRef = useRef<HTMLCanvasElement>(null);
  const dragDepth = useRef(0);

  const [viewport, setViewport] = useState({ w: 0, h: 0 });
  const [zoomMode, setZoomMode] = useState<'fit' | 'manual'>('fit');
  const [manualScale, setManualScale] = useState(1);
  const [compareMode, setCompareMode] = useState(false);
  const [split, setSplit] = useState(0.5);
  const [dragging, setDragging] = useState(false);
  const [holding, setHolding] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      setViewport({ w: r.width, h: r.height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const fitScale = target
    ? clamp(Math.min((viewport.w - 72) / target.w, (viewport.h - 72) / target.h), 0.03, 8)
    : 1;
  const scale = zoomMode === 'fit' ? fitScale : manualScale;
  const dispW = target ? Math.max(1, target.w * scale) : 0;
  const dispH = target ? Math.max(1, target.h * scale) : 0;

  useEffect(() => {
    const canvas = originalRef.current;
    if (!canvas || !source || !target) return;
    canvas.width = target.w;
    canvas.height = target.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, target.w, target.h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(source.bitmap, 0, 0, target.w, target.h);
  }, [source, target]);

  useEffect(() => {
    const canvas = processedRef.current;
    if (!canvas || !preview) return;
    canvas.width = preview.w;
    canvas.height = preview.h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const img = new ImageData(new Uint8ClampedArray(preview.data), preview.w, preview.h);
    ctx.putImageData(img, 0, 0);
  }, [preview]);

  useEffect(() => {
    if (!dragging) return;
    const move = (e: PointerEvent) => {
      const rect = wrapRef.current?.getBoundingClientRect();
      if (!rect) return;
      setSplit(clamp((e.clientX - rect.left) / rect.width, 0.03, 0.97));
    };
    const up = () => setDragging(false);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [dragging]);

  const zoomBy = (f: number) => {
    const base = zoomMode === 'fit' ? fitScale : manualScale;
    setManualScale(clamp(base * f, 0.03, 8));
    setZoomMode('manual');
  };

  const showOriginal = holding || bypass;

  return (
    <section
      className="stage"
      onDragEnter={(e) => {
        e.preventDefault();
        if (e.dataTransfer?.types.includes('Files')) {
          dragDepth.current += 1;
          setDragActive(true);
        }
      }}
      onDragOver={(e) => {
        e.preventDefault();
        if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
      }}
      onDragLeave={(e) => {
        e.preventDefault();
        dragDepth.current = Math.max(0, dragDepth.current - 1);
        if (dragDepth.current === 0) setDragActive(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        dragDepth.current = 0;
        setDragActive(false);
        if (e.dataTransfer?.files?.length) onDropFiles(e.dataTransfer.files);
      }}
    >
      <div className="stage-toolbar">
        <div className="stage-title">
          <span className={`live-dot ${rendering ? 'busy' : ''}`} />
          <span className="stage-file">{source ? source.name : 'No image'}</span>
          <span className="stage-dims">{source ? `${source.width} × ${source.height}` : '—'}</span>
        </div>

        <div className="toolbar-spacer" />

        <div className="quality-group" role="group" aria-label="Preview quality">
          <span className="tool-label">Preview</span>
          {(['low', 'medium', 'high'] as Quality[]).map((q) => (
            <button
              key={q}
              type="button"
              className={`chip ${quality === q ? 'active' : ''}`}
              onClick={() => setQuality(q)}
              title={`${q} quality preview`}
            >
              {q === 'low' ? 'Low' : q === 'medium' ? 'Medium' : 'High'}
            </button>
          ))}
        </div>

        <span className="tool-divider" />

        <button
          type="button"
          className={`chip icon-chip ${compareMode ? 'active' : ''}`}
          onClick={() => setCompareMode(!compareMode)}
          title="Compare original and processed with a split"
          disabled={!source}
        >
          <Icon name="compare" /> Compare
        </button>
        <button
          type="button"
          className="chip icon-chip"
          onPointerDown={() => setHolding(true)}
          onPointerUp={() => setHolding(false)}
          onPointerLeave={() => setHolding(false)}
          onPointerCancel={() => setHolding(false)}
          disabled={!source}
          title="Hold to see the original image"
        >
          <Icon name={showOriginal ? 'eyeOff' : 'eye'} /> Hold original
        </button>

        <span className="tool-divider" />

        <button type="button" className="chip square" onClick={() => zoomBy(1 / 1.25)} title="Zoom out" disabled={!source}>
          <Icon name="zoomOut" />
        </button>
        <span className="zoom-label">{source ? Math.round(scale * 100) : 0}%</span>
        <button type="button" className="chip square" onClick={() => zoomBy(1.25)} title="Zoom in" disabled={!source}>
          <Icon name="zoomIn" />
        </button>
        <button
          type="button"
          className={`chip ${zoomMode === 'fit' ? 'active' : ''}`}
          onClick={() => setZoomMode('fit')}
          disabled={!source}
          title="Fit to screen"
        >
          Fit
        </button>
        <button
          type="button"
          className="chip square actual-size"
          onClick={() => {
            setManualScale(1);
            setZoomMode('manual');
          }}
          disabled={!source}
          title="Actual pixels"
        >
          1:1
        </button>
        <span className="tool-divider" />
        <button
          type="button"
          className="chip square"
          onClick={onReset}
          title="Reset project to the untouched source"
          aria-label="Reset project"
        >
          <Icon name="reset" />
        </button>
      </div>

      <div className="viewport" ref={viewportRef}>
        {source && target ? (
          <div className="canvas-area">
            <div
              className="canvas-wrap"
              ref={wrapRef}
              style={{ width: `${dispW}px`, height: `${dispH}px` }}
            >
              <canvas ref={originalRef} className="art-canvas" aria-label="Original image" />
              <canvas
                ref={processedRef}
                className={`art-canvas processed ${showOriginal || !preview ? 'invisible' : ''}`}
                aria-label="Processed image"
                style={
                  compareMode
                    ? { clipPath: `inset(0 ${(1 - split) * 100}% 0 0)` }
                    : undefined
                }
              />
              {compareMode && preview ? (
                <>
                  <div className="compare-line" style={{ left: `${split * 100}%` }}>
                    <button
                      type="button"
                      className="compare-handle"
                      aria-label="Drag comparison split"
                      onPointerDown={(e) => {
                        e.preventDefault();
                        setDragging(true);
                      }}
                    >
                      <span />
                      <span />
                    </button>
                  </div>
                  <span className="compare-tag left">Processed</span>
                  <span className="compare-tag right">Original</span>
                </>
              ) : null}
              <span className="canvas-frame-tag">
                {compareMode ? 'Split view' : `Preview${target ? ` · ${target.w} × ${target.h}` : ''}`}
              </span>
              {rendering ? <span className="canvas-busy">Rendering…</span> : null}
            </div>
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-frame">
              <h1 className="empty-title">No image yet</h1>
              <p className="empty-copy">Drop a PNG, JPG or WebP here, or choose a file.</p>
              <div className="empty-actions">
                <button type="button" className="btn primary" onClick={onImport}>
                  <Icon name="upload" /> Choose image
                </button>
                <button type="button" className="btn" onClick={onLoadDemo}>
                  <Icon name="dice" /> Use demo image
                </button>
              </div>
            </div>
          </div>
        )}

        {dragActive ? (
          <div className="drop-overlay">
            <div className="drop-inner">
              <Icon name="upload" size={28} />
              <span>Drop to load image</span>
              <small>PNG, JPG or WebP</small>
            </div>
          </div>
        ) : null}
      </div>

      {error ? <div className="stage-error">Engine error: {error}</div> : null}
    </section>
  );
}
