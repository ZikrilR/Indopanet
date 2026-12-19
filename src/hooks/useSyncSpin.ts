import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Triggers a short-lived spin pulse per button key so sync icons visibly rotate
 * for at least `durationMs` even when the underlying action finishes synchronously.
 */
export function useSyncSpin(durationMs = 700) {
  const [spinningKeys, setSpinningKeys] = useState<Record<string, boolean>>({});
  const timersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      Object.values(timers).forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const triggerSpin = useCallback(
    (key: string) => {
      const existing = timersRef.current[key];
      if (existing !== undefined) {
        window.clearTimeout(existing);
      }
      setSpinningKeys((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
      timersRef.current[key] = window.setTimeout(() => {
        delete timersRef.current[key];
        setSpinningKeys((prev) => {
          if (!prev[key]) return prev;
          const next = { ...prev };
          delete next[key];
          return next;
        });
      }, durationMs);
    },
    [durationMs]
  );

  const isSpinning = useCallback((key: string) => Boolean(spinningKeys[key]), [spinningKeys]);

  return { triggerSpin, isSpinning };
}
