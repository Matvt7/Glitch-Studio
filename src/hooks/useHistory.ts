import { useCallback, useRef, useState } from 'react';

export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
  key: string | null;
  time: number;
}

const LIMIT = 50;

export function useHistory<T>(initial: T) {
  const initialRef = useRef(initial);
  const [hist, setHist] = useState<HistoryState<T>>({
    past: [],
    present: initial,
    future: [],
    key: null,
    time: 0,
  });

  const apply = useCallback((updater: (prev: T) => T, actionKey?: string) => {
    setHist((h) => {
      const next = updater(h.present);
      if (next === h.present) return h;
      const now = Date.now();
      const coalesce = !!actionKey && h.key === actionKey && now - h.time < 650;
      const past = coalesce ? h.past : [...h.past.slice(-(LIMIT - 1)), h.present];
      return {
        past,
        present: next,
        future: [],
        key: actionKey ?? null,
        time: now,
      };
    });
  }, []);

  const replace = useCallback((next: T) => {
    setHist({ past: [], present: next, future: [], key: null, time: 0 });
  }, []);

  const undo = useCallback(() => {
    setHist((h) => {
      if (!h.past.length) return h;
      const prev = h.past[h.past.length - 1];
      return {
        past: h.past.slice(0, -1),
        present: prev,
        future: [h.present, ...h.future].slice(0, LIMIT),
        key: null,
        time: 0,
      };
    });
  }, []);

  const redo = useCallback(() => {
    setHist((h) => {
      if (!h.future.length) return h;
      const next = h.future[0];
      return {
        past: [...h.past, h.present].slice(-LIMIT),
        present: next,
        future: h.future.slice(1),
        key: null,
        time: 0,
      };
    });
  }, []);

  return {
    doc: hist.present,
    apply,
    replace,
    undo,
    redo,
    canUndo: hist.past.length > 0,
    canRedo: hist.future.length > 0,
    initial: initialRef.current,
  };
}
