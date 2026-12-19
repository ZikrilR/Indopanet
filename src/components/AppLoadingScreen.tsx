import React, { useEffect, useState } from 'react';
import { getTranslations, Language } from '../i18n/translations';

const LOADING_LOGO_GIF_SRC = './assets/aistudio/IMG_7198_d389ac02.gif';

export interface AppLoadingScreenProps {
  onComplete: () => void;
  durationMs?: number;
  lang?: Language;
}

export const AppLoadingScreen: React.FC<AppLoadingScreenProps> = ({
  onComplete,
  durationMs = 1350,
  lang = 'id',
}) => {
  const tr = getTranslations(lang).loadingScreen;
  const [progress, setProgress] = useState(8);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    let rafId = 0;
    let fadeTimer = 0;
    let doneTimer = 0;
    let finished = false;
    const start = performance.now();

    const finishSplash = () => {
      if (finished) return;
      finished = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      setProgress(100);
      fadeTimer = window.setTimeout(() => {
        setFading(true);
        doneTimer = window.setTimeout(() => {
          onComplete();
        }, 280);
      }, 120);
    };

    const tick = (now: number) => {
      if (finished) return;
      const elapsed = Math.max(0, now - start);
      const t = Math.min(1, elapsed / durationMs);
      // Smooth ease-out curve matching the reference splash progress feel
      const eased = 1 - Math.pow(1 - t, 2.4);
      const next = Math.min(100, Math.round(8 + eased * 92));
      setProgress(next);

      if (t < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        finishSplash();
      }
    };

    rafId = window.requestAnimationFrame(tick);
    // Guarantee completion even when requestAnimationFrame is throttled (e.g., background tab)
    const fallbackTimer = window.setTimeout(finishSplash, durationMs + 120);

    return () => {
      finished = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      window.clearTimeout(fallbackTimer);
      if (fadeTimer) window.clearTimeout(fadeTimer);
      if (doneTimer) window.clearTimeout(doneTimer);
    };
  }, [durationMs, onComplete]);

  const barWidth = Math.max(8, (128 * progress) / 100);

  return (
    <div
      data-testid="app-loading-screen"
      role="status"
      aria-live="polite"
      aria-label={tr.ariaLabel}
      className={`fixed inset-0 z-[2000] flex flex-col items-center justify-center bg-white dark:bg-[#070B12] px-4 select-none transition-opacity duration-300 ease-out ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      <div className="flex flex-col items-center justify-center">
        <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl overflow-hidden drop-shadow-xs shrink-0 flex items-center justify-center bg-[#DFDFDF]">
          <img
            src={LOADING_LOGO_GIF_SRC}
            alt={tr.logoAlt}
            draggable={false}
            className="w-full h-full object-cover object-center select-none"
          />
        </div>
        <span className="mt-2.5 font-display text-[15px] font-semibold tracking-tight text-slate-800 dark:text-slate-100">
          Indopanet
        </span>
        <div
          className="mt-2.5 w-32 h-1 flex items-center"
          role="progressbar"
          aria-valuenow={progress}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <svg
            viewBox="0 0 128 4"
            className="w-32 h-1 rounded-full overflow-hidden"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="indopanet-loader-grad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#0E7490" />
                <stop offset="55%" stopColor="#06B6D4" />
                <stop offset="100%" stopColor="#22D3EE" />
              </linearGradient>
            </defs>
            <rect
              x="0"
              y="0"
              width="128"
              height="4"
              rx="2"
              className="fill-slate-200 dark:fill-slate-800"
            />
            <rect
              x="0"
              y="0"
              width={barWidth}
              height="4"
              rx="2"
              fill="url(#indopanet-loader-grad)"
            />
          </svg>
        </div>
      </div>
    </div>
  );
};
