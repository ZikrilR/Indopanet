import React, { useState } from 'react';
import type { AgentStatus } from '../ai/freeAiRouter';
import { getTranslations } from '../i18n/translations';

export const INDOPANET_MASCOT_ASSETS: Record<AgentStatus, string> = {
  idle: './assets/mascot/indopanet-mascot-idle.svg',
  loading: './assets/mascot/indopanet-mascot-loading.svg',
  success: './assets/mascot/indopanet-mascot-success.svg',
  error: './assets/mascot/indopanet-mascot-error.svg',
};

export interface IndopanetMascotProps {
  status: AgentStatus;
  lang: 'id' | 'en';
  statusLabel?: string;
  lastError?: string | null;
  onMascotClick?: () => void;
}

function getSpeechBubbleText(
  status: AgentStatus,
  lang: 'id' | 'en',
  statusLabel?: string,
  lastError?: string | null,
  tipIdx = 0
): string {
  const m = getTranslations(lang).mascot;
  if (status === 'loading') {
    if (statusLabel?.trim()) return statusLabel.trim();
    return m.loadingDefault;
  }
  if (status === 'success') {
    return m.successDefault;
  }
  if (status === 'error') {
    if (lastError?.trim()) {
      const clean = lastError.trim();
      return clean.length > 96 ? `${clean.slice(0, 93)}...` : clean;
    }
    return m.errorDefault;
  }

  const idleTips = [m.idleTip1, m.idleTip2, m.idleTip3, m.idleTip4];
  return idleTips[tipIdx % idleTips.length];
}

export const IndopanetMascot: React.FC<IndopanetMascotProps> = ({
  status,
  lang,
  statusLabel,
  lastError,
  onMascotClick,
}) => {
  const m = getTranslations(lang).mascot;
  const [tipIdx, setTipIdx] = useState(0);

  const bubbleText = getSpeechBubbleText(status, lang, statusLabel, lastError, tipIdx);
  const src = INDOPANET_MASCOT_ASSETS[status];

  const bubbleTone =
    status === 'error'
      ? 'border-rose-300 dark:border-rose-800 bg-rose-50/95 dark:bg-rose-950/45 text-rose-800 dark:text-rose-200'
      : status === 'success'
        ? 'border-emerald-300/90 dark:border-emerald-800/80 bg-emerald-50/90 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200'
        : status === 'loading'
          ? 'border-[#0E7490]/40 dark:border-cyan-500/45 bg-sky-50/90 dark:bg-[#102033] text-slate-800 dark:text-cyan-100'
          : 'border-slate-200 dark:border-slate-700/90 bg-white dark:bg-[#111929] text-slate-700 dark:text-slate-200';

  const statusTag =
    status === 'loading'
      ? m.statusWorking
      : status === 'success'
        ? m.statusReady
        : status === 'error'
          ? m.statusAlert
          : m.statusIdleTag;

  const handleTrigger = () => {
    if (status === 'idle') {
      setTipIdx((v) => v + 1);
    }
    onMascotClick?.();
  };

  return (
    <div
      data-testid="indopanet-mascot-widget"
      data-status={status}
      className="px-3 pt-2 pb-1.5 border-t border-slate-200/90 dark:border-slate-800 bg-[#F4F7FA] dark:bg-[#090E17] flex items-end gap-2.5 shrink-0"
    >
      <button
        type="button"
        onClick={handleTrigger}
        title={m.widgetTitle}
        aria-label={m.widgetAria}
        className={`relative w-11 h-11 sm:w-10 sm:h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D131F] p-1 shrink-0 flex items-center justify-center transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400 ${
          status === 'loading' ? 'motion-safe:animate-pulse' : ''
        }`}
      >
        <img
          src={src}
          alt={`${m.widgetAria} (${status})`}
          draggable={false}
          className="w-8 h-8 object-contain select-none"
        />
        <span
          aria-hidden="true"
          className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border border-white dark:border-[#0D131F] ${
            status === 'loading'
              ? 'bg-cyan-500'
              : status === 'success'
                ? 'bg-emerald-500'
                : status === 'error'
                  ? 'bg-rose-500'
                  : 'bg-[#0E7490] dark:bg-cyan-400'
          }`}
        />
      </button>

      <div
        data-testid="indopanet-mascot-speech"
        role="status"
        aria-live="polite"
        className={`relative flex-1 min-w-0 rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug transition-colors ${bubbleTone}`}
      >
        <div className="flex items-center justify-between gap-2 mb-0.5">
          <span className="font-display font-semibold text-[10.5px] tracking-tight text-[#0E7490] dark:text-cyan-300 truncate">
            {m.name}
          </span>
          <span className="font-mono text-[9.5px] uppercase tracking-wider opacity-75 shrink-0">
            {statusTag}
          </span>
        </div>
        <p className="line-clamp-2 break-words">{bubbleText}</p>
      </div>
    </div>
  );
};
