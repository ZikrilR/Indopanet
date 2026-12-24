import { useEffect, useState } from 'react';

export type InputMode = 'touch' | 'desktop';

export interface InputModeEnv {
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
  coarsePointer: boolean;
  hoverNone: boolean;
  anyFinePointer?: boolean;
  anyHover?: boolean;
}

const TOUCH_UA_RE = /iPad|iPhone|iPod|Android|Tablet|Mobile|Silk|PlayBook|Kindle/i;

/**
 * Pure detector deciding whether the initial device environment should default
 * to Touch Mode (tablet, iPad, smartphone) or Desktop Mode (laptop, PC with mouse/trackpad).
 */
export function detectInitialInputMode(env: InputModeEnv): InputMode {
  const ua = env.userAgent || '';
  const platform = env.platform || '';
  const maxTouchPoints = Number.isFinite(env.maxTouchPoints) ? env.maxTouchPoints : 0;

  // iPadOS Safari masquerades as macOS ("Macintosh") while exposing maxTouchPoints > 1
  const isIPadOS = /Macintosh/i.test(ua || platform) && maxTouchPoints > 1;
  if (isIPadOS) return 'touch';

  // Explicit phone/tablet user agents (covers Android tablets, iPhones, iPads, etc.)
  if (TOUCH_UA_RE.test(ua)) return 'touch';

  // Primary pointer is coarse (finger) or lacks hover capability
  if (env.coarsePointer && !env.anyFinePointer) return 'touch';
  if (env.hoverNone && !env.anyHover) return 'touch';

  // Fallback for touch-only tablets with non-standard UAs where primary pointer is coarse
  if (env.coarsePointer && env.hoverNone) return 'touch';

  return 'desktop';
}

/**
 * Maps a live pointer event's pointerType to the active input mode.
 * Returns null for ambiguous/unknown values so the current mode is preserved.
 */
export function resolvePointerInputMode(pointerType: string | undefined | null): InputMode | null {
  if (pointerType === 'touch' || pointerType === 'pen') return 'touch';
  if (pointerType === 'mouse') return 'desktop';
  return null;
}

function readBrowserEnv(): InputModeEnv {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      userAgent: '',
      platform: '',
      maxTouchPoints: 0,
      coarsePointer: false,
      hoverNone: false,
      anyFinePointer: true,
      anyHover: true,
    };
  }
  const mq = (query: string) =>
    typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : false;
  return {
    userAgent: navigator.userAgent || '',
    platform: navigator.platform || '',
    maxTouchPoints: navigator.maxTouchPoints || 0,
    coarsePointer: mq('(pointer: coarse)'),
    hoverNone: mq('(hover: none)'),
    anyFinePointer: mq('(any-pointer: fine)'),
    anyHover: mq('(any-hover: hover)'),
  };
}

let currentSharedMode: InputMode | null = null;
const listeners = new Set<(mode: InputMode) => void>();
let globalBound = false;

function setSharedMode(next: InputMode) {
  if (currentSharedMode === next) return;
  currentSharedMode = next;
  if (typeof document !== 'undefined') {
    document.documentElement.dataset.inputMode = next;
  }
  listeners.forEach((fn) => fn(next));
}

function handleGlobalPointerDown(e: PointerEvent) {
  const next = resolvePointerInputMode(e.pointerType);
  if (next) setSharedMode(next);
}

function handleGlobalMediaOrResize() {
  const env = readBrowserEnv();
  // On 2-in-1 laptops switching tablet/desktop mode, matchMedia updates primary pointer
  if (env.coarsePointer && env.hoverNone) {
    setSharedMode('touch');
  } else if (!env.coarsePointer && !env.hoverNone) {
    setSharedMode('desktop');
  }
}

function ensureGlobalListeners() {
  if (typeof window === 'undefined') return;
  if (currentSharedMode === null) {
    currentSharedMode = detectInitialInputMode(readBrowserEnv());
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.inputMode = currentSharedMode;
    }
  }
  if (globalBound) return;
  globalBound = true;

  window.addEventListener('pointerdown', handleGlobalPointerDown, { passive: true, capture: true });
  if (typeof window.matchMedia === 'function') {
    const coarseMq = window.matchMedia('(pointer: coarse)');
    const hoverMq = window.matchMedia('(hover: none)');
    coarseMq.addEventListener?.('change', handleGlobalMediaOrResize);
    hoverMq.addEventListener?.('change', handleGlobalMediaOrResize);
  }
}

/**
 * Automatically detects and live-switches between Touch Mode (tablet, iPad, phone)
 * and Desktop Mode (laptop, PC with mouse/trackpad).
 */
export function useInputMode(): { inputMode: InputMode; isTouchMode: boolean } {
  const [mode, setMode] = useState<InputMode>(() => {
    if (typeof window === 'undefined') return 'desktop';
    if (currentSharedMode === null) {
      currentSharedMode = detectInitialInputMode(readBrowserEnv());
      if (typeof document !== 'undefined') {
        document.documentElement.dataset.inputMode = currentSharedMode;
      }
    }
    return currentSharedMode;
  });

  useEffect(() => {
    ensureGlobalListeners();
    if (currentSharedMode !== null) {
      setMode((prev) => (prev === currentSharedMode ? prev : currentSharedMode!));
    }
    const listener = (next: InputMode) => setMode(next);
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, []);

  return { inputMode: mode, isTouchMode: mode === 'touch' };
}
