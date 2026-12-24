import React, { useCallback, useEffect, useRef, useState } from 'react';

export interface UsePanelResizeOptions {
  storageKey: string;
  defaultSize: number;
  minSize: number;
  maxSize: number;
  /** Direction along which dragging grows the panel. */
  direction: 'left-to-right' | 'right-to-left' | 'bottom-to-top';
}

function readStoredSize(key: string, fallback: number, min: number, max: number): number {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return fallback;
    return Math.min(max, Math.max(min, Math.round(parsed)));
  } catch {
    return fallback;
  }
}

export function usePanelResize({
  storageKey,
  defaultSize,
  minSize,
  maxSize,
  direction,
}: UsePanelResizeOptions) {
  const [size, setSize] = useState<number>(() =>
    readStoredSize(storageKey, defaultSize, minSize, maxSize)
  );
  const [isDragging, setIsDragging] = useState(false);
  const dragStateRef = useRef<{ startCoord: number; startSize: number } | null>(null);
  const latestSizeRef = useRef(size);
  latestSizeRef.current = size;

  const persistSize = useCallback(
    (next: number) => {
      try {
        localStorage.setItem(storageKey, String(Math.round(next)));
      } catch {
        // Ignore storage quota / privacy mode errors
      }
    },
    [storageKey]
  );

  const resetSize = useCallback(() => {
    setSize(defaultSize);
    persistSize(defaultSize);
  }, [defaultSize, persistSize]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      const startCoord = direction === 'bottom-to-top' ? e.clientY : e.clientX;
      dragStateRef.current = { startCoord, startSize: latestSizeRef.current };
      setIsDragging(true);
      document.body.style.cursor = direction === 'bottom-to-top' ? 'row-resize' : 'col-resize';
      document.body.style.userSelect = 'none';
    },
    [direction]
  );

  useEffect(() => {
    if (!isDragging) return;

    const handleMove = (e: PointerEvent) => {
      const ds = dragStateRef.current;
      if (!ds) return;
      const currentCoord = direction === 'bottom-to-top' ? e.clientY : e.clientX;
      const delta =
        direction === 'left-to-right'
          ? currentCoord - ds.startCoord
          : ds.startCoord - currentCoord;
      const clamped = Math.min(maxSize, Math.max(minSize, Math.round(ds.startSize + delta)));
      setSize(clamped);
    };

    const handleUp = () => {
      dragStateRef.current = null;
      setIsDragging(false);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      persistSize(latestSizeRef.current);
    };

    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isDragging, direction, minSize, maxSize, persistSize]);

  return {
    size,
    isDragging,
    onPointerDown,
    resetSize,
  };
}
