import { useEffect, useRef, useState } from 'react';
import type { Doc, FromWorker, Quality, SourceImage, ToWorker } from './types';

export interface PreviewFrame {
  data: Uint8ClampedArray;
  w: number;
  h: number;
}

const PREVIEW_MAX: Record<Quality, number> = {
  low: 480,
  medium: 780,
  high: 1200,
};

export function previewTarget(size: { width: number; height: number }, quality: Quality) {
  const max = PREVIEW_MAX[quality];
  const scale = Math.min(1, max / Math.max(size.width, size.height));
  return {
    w: Math.max(1, Math.round(size.width * scale)),
    h: Math.max(1, Math.round(size.height * scale)),
  };
}

export function useGlitchEngine(source: SourceImage | null, doc: Doc, target: { w: number; h: number } | null) {
  const workerRef = useRef<Worker | null>(null);
  const sentSourceRef = useRef<SourceImage | null>(null);
  const reqCounter = useRef(1);
  const latestPreviewReq = useRef(0);
  const pendingExports = useRef(
    new Map<number, { resolve: (data: Uint8ClampedArray) => void; reject: (err: Error) => void }>(),
  );
  const [preview, setPreview] = useState<PreviewFrame | null>(null);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportProgress, setExportProgress] = useState(0);

  useEffect(() => {
    const worker = new Worker(new URL('./pipeline.worker.ts', import.meta.url), { type: 'module' });
    workerRef.current = worker;
    worker.onmessage = (e: MessageEvent<FromWorker>) => {
      const msg = e.data;
      if (msg.t === 'result') {
        const pending = pendingExports.current.get(msg.reqId);
        if (pending) {
          pendingExports.current.delete(msg.reqId);
          pending.resolve(msg.data);
          setExportProgress(1);
          return;
        }
        if (msg.reqId >= latestPreviewReq.current) {
          latestPreviewReq.current = msg.reqId;
          setPreview({ data: msg.data, w: msg.w, h: msg.h });
          setRendering(false);
          setError(null);
        }
      } else if (msg.t === 'progress') {
        if (pendingExports.current.has(msg.reqId)) setExportProgress(msg.value);
      } else if (msg.t === 'error') {
        const pending = pendingExports.current.get(msg.reqId);
        if (pending) {
          pendingExports.current.delete(msg.reqId);
          pending.reject(new Error(msg.message));
        }
        setRendering(false);
        setError(msg.message);
      }
    };
    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!source) return;
    if (sentSourceRef.current === source) return;
    const worker = workerRef.current;
    if (!worker) return;
    sentSourceRef.current = source;
    setPreview(null);
    const msg: ToWorker = { t: 'source', data: source.full };
    worker.postMessage(msg);
  }, [source]);

  useEffect(() => {
    if (!source || !target || !workerRef.current) return;
    if (sentSourceRef.current !== source) return;
    setRendering(true);
    const timer = window.setTimeout(() => {
      const worker = workerRef.current;
      if (!worker) return;
      const reqId = ++reqCounter.current;
      latestPreviewReq.current = reqId;
      const msg: ToWorker = {
        t: 'render',
        reqId,
        doc,
        targetW: target.w,
        targetH: target.h,
        fullW: source.width,
        fullH: source.height,
      };
      worker.postMessage(msg);
    }, 70);
    return () => window.clearTimeout(timer);
  }, [source, doc, target]);

  async function renderExport(exportDoc: Doc, w: number, h: number): Promise<Uint8ClampedArray> {
    const worker = workerRef.current;
    if (!worker) throw new Error('Engine not ready');
    if (!source) throw new Error('No image loaded');
    if (sentSourceRef.current !== source) {
      worker.postMessage({ t: 'source', data: source.full } as ToWorker);
      sentSourceRef.current = source;
    }
    setExportProgress(0);
    const reqId = ++reqCounter.current;
    return new Promise<Uint8ClampedArray>((resolve, reject) => {
      pendingExports.current.set(reqId, { resolve, reject });
      const msg: ToWorker = {
        t: 'render',
        reqId,
        doc: exportDoc,
        targetW: w,
        targetH: h,
        fullW: source.width,
        fullH: source.height,
      };
      worker.postMessage(msg);
    });
  }

  return { preview, rendering, error, renderExport, exportProgress };
}
