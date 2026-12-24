import React, { useEffect, useState } from 'react';
import type { AgentMood, AgentStatus } from '../ai/freeAiRouter';
import { getMascotTips, MASCOT_TIPS_INTERVAL_MS } from '../data/mascotTips';
import { getTranslations } from '../i18n/translations';

export const INDOPANET_MASCOT_ASSETS: Record<AgentStatus, string> = {
  idle: './assets/mascot/indopanet-mascot-idle.svg',
  loading: './assets/mascot/indopanet-mascot-loading.svg',
  success: './assets/mascot/indopanet-mascot-success.svg',
  error: './assets/mascot/indopanet-mascot-error.svg',
};

export interface IndopanetMascotProps {
  status: AgentStatus;
  mood?: AgentMood;
  lang: 'id' | 'en';
  statusLabel?: string;
  lastError?: string | null;
  moodNote?: string | null;
  onMascotClick?: () => void;
}

function resolveEffectiveMood(status: AgentStatus, mood?: AgentMood): AgentMood {
  if (mood) return mood;
  return status;
}

function moodToAsset(effectiveMood: AgentMood): string {
  if (effectiveMood === 'sad' || effectiveMood === 'error') {
    return INDOPANET_MASCOT_ASSETS.error;
  }
  if (effectiveMood === 'thinking' || effectiveMood === 'loading') {
    return INDOPANET_MASCOT_ASSETS.loading;
  }
  if (effectiveMood === 'success') {
    return INDOPANET_MASCOT_ASSETS.success;
  }
  return INDOPANET_MASCOT_ASSETS.idle;
}

function getSpeechBubbleText(
  effectiveMood: AgentMood,
  lang: 'id' | 'en',
  tips: readonly string[],
  tipIdx: number,
  statusLabel?: string,
  lastError?: string | null,
  moodNote?: string | null
): string {
  const m = getTranslations(lang).mascot;
  if (effectiveMood === 'loading' || effectiveMood === 'thinking') {
    if (statusLabel?.trim()) return statusLabel.trim();
    return m.loadingDefault;
  }
  if (effectiveMood === 'sad') {
    if (moodNote?.trim()) return moodNote.trim();
    return m.sadDefault;
  }
  if (effectiveMood === 'error') {
    if (lastError?.trim()) {
      const clean = lastError.trim();
      return clean.length > 108 ? `${clean.slice(0, 105)}...` : clean;
    }
    return m.errorDefault;
  }
  if (effectiveMood === 'success') {
    if (moodNote?.trim()) return moodNote.trim();
    return tips[tipIdx % tips.length] || m.successDefault;
  }

  return tips[tipIdx % tips.length];
}

export const IndopanetMascot: React.FC<IndopanetMascotProps> = ({
  status,
  mood,
  lang,
  statusLabel,
  lastError,
  moodNote,
  onMascotClick,
}) => {
  const m = getTranslations(lang).mascot;
  const tips = getMascotTips(lang);
  const [tipIdx, setTipIdx] = useState(() => Math.floor(Math.random() * getMascotTips(lang).length));
  const effectiveMood = resolveEffectiveMood(status, mood);

  // Rotate through all 100 tips every 10 seconds when idle or after success
  useEffect(() => {
    if (effectiveMood !== 'idle' && effectiveMood !== 'success') return undefined;
    const timer = window.setInterval(() => {
      setTipIdx((prev) => (prev + 1) % tips.length);
    }, MASCOT_TIPS_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [effectiveMood, tips.length, tipIdx]);

  const bubbleText = getSpeechBubbleText(
    effectiveMood,
    lang,
    tips,
    tipIdx,
    statusLabel,
    lastError,
    moodNote
  );
  const src = moodToAsset(effectiveMood);
  const animClass = `mascot-anim-${effectiveMood}`;

  const bubbleTone =
    effectiveMood === 'error' || effectiveMood === 'sad'
      ? 'border-amber-300 dark:border-amber-800 bg-amber-50/95 dark:bg-amber-950/45 text-amber-900 dark:text-amber-100'
      : effectiveMood === 'success'
        ? 'border-emerald-300/90 dark:border-emerald-800/80 bg-emerald-50/90 dark:bg-emerald-950/35 text-emerald-900 dark:text-emerald-200'
        : effectiveMood === 'loading' || effectiveMood === 'thinking'
          ? 'border-[#0B6E8C]/40 dark:border-cyan-500/45 bg-slate-50/80 dark:bg-[#102033] text-slate-800 dark:text-cyan-100'
          : 'border-slate-200 dark:border-slate-700/90 bg-white dark:bg-[#111929] text-slate-700 dark:text-slate-200';

  const badgeText =
    effectiveMood === 'loading' || effectiveMood === 'thinking'
      ? m.statusWorking
      : effectiveMood === 'success'
        ? `${tipIdx + 1}/${tips.length} · ${m.statusReady}`
        : effectiveMood === 'sad'
          ? m.statusSad
          : effectiveMood === 'error'
            ? m.statusAlert
            : `${tipIdx + 1}/${tips.length} · ${m.statusIdleTag}`;

  const dotTone =
    effectiveMood === 'loading' || effectiveMood === 'thinking'
      ? 'bg-cyan-500'
      : effectiveMood === 'success'
        ? 'bg-emerald-500'
        : effectiveMood === 'sad'
          ? 'bg-amber-500'
          : effectiveMood === 'error'
            ? 'bg-rose-500'
            : 'bg-[#0B6E8C] dark:bg-cyan-400';

  const handleTrigger = () => {
    setTipIdx((v) => (v + 1) % tips.length);
    onMascotClick?.();
  };

  return (
    <div
      data-testid="indopanet-mascot-widget"
      data-status={status}
      data-mood={effectiveMood}
      data-tip-index={tipIdx + 1}
      data-tip-total={tips.length}
      className="px-3 pt-2 pb-1.5 border-t border-slate-200/90 dark:border-slate-800 bg-[#F4F7FA] dark:bg-[#090E17] flex items-end gap-2.5 shrink-0"
    >
      <button
        type="button"
        onClick={handleTrigger}
        title={m.widgetTitle}
        aria-label={m.widgetAria}
        className="relative w-11 h-11 sm:w-10 sm:h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D131F] p-1 shrink-0 flex items-center justify-center transition-transform duration-150 hover:scale-[1.04] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
      >
        <img
          key={effectiveMood}
          src={src}
          alt={`${m.widgetAria} (${effectiveMood})`}
          draggable={false}
          className={`w-8 h-8 object-contain select-none ${animClass}`}
        />
        <span
          aria-hidden="true"
          className={`absolute -top-1 -right-1 w-2.5 h-2.5 rounded-full border border-white dark:border-[#0D131F] ${dotTone}`}
        />
      </button>

      <button
        type="button"
        onClick={handleTrigger}
        data-testid="indopanet-mascot-speech"
        role="status"
        aria-live="polite"
        className={`relative flex-1 min-w-0 text-left rounded-lg border px-2.5 py-1.5 text-[11px] leading-snug transition-colors ${bubbleTone}`}
      >
        <div className="flex items-center justify-between gap-2 mb-0.5">
          <span className="font-display font-semibold text-[10.5px] tracking-tight text-[#0B6E8C] dark:text-cyan-300 truncate">
            {m.name}
          </span>
          <span
            data-testid="indopanet-mascot-badge"
            className="font-mono text-[9.5px] uppercase tracking-wider opacity-75 shrink-0"
          >
            {badgeText}
          </span>
        </div>
        <p className="line-clamp-2 break-words">{bubbleText}</p>
      </button>
    </div>
  );
};
