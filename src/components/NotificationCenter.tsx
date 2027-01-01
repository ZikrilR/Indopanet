import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import {
  getNotificationToneLabel,
  NotificationItem,
  NotificationTone,
} from '../engine/notificationClassifier';

export interface NotificationCenterProps {
  items: NotificationItem[];
  lang: 'id' | 'en';
  onDismiss: (id: string) => void;
}

const TONE_STYLES: Record<
  NotificationTone,
  {
    beam: string;
    iconBox: string;
    titleColor: string;
    barColor: string;
    Icon: React.FC<{ className?: string }>;
  }
> = {
  success: {
    beam: 'bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-500',
    iconBox:
      'bg-emerald-500/10 dark:bg-emerald-400/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20',
    titleColor: 'text-emerald-800 dark:text-emerald-300',
    barColor: 'bg-emerald-500 dark:bg-emerald-400',
    Icon: CheckCircle2,
  },
  error: {
    beam: 'bg-gradient-to-r from-rose-600 via-rose-500 to-amber-500',
    iconBox:
      'bg-rose-500/10 dark:bg-rose-400/15 text-rose-700 dark:text-rose-300 border border-rose-500/20',
    titleColor: 'text-rose-800 dark:text-rose-300',
    barColor: 'bg-rose-500 dark:bg-rose-400',
    Icon: XCircle,
  },
  warning: {
    beam: 'bg-gradient-to-r from-amber-500 via-amber-400 to-orange-500',
    iconBox:
      'bg-amber-500/10 dark:bg-amber-400/15 text-amber-700 dark:text-amber-300 border border-amber-500/20',
    titleColor: 'text-amber-800 dark:text-amber-300',
    barColor: 'bg-amber-500 dark:bg-amber-400',
    Icon: AlertTriangle,
  },
  info: {
    beam: 'bg-gradient-to-r from-[#0B6E8C] via-cyan-500 to-sky-400',
    iconBox:
      'bg-cyan-600/10 dark:bg-cyan-400/15 text-[#0B6E8C] dark:text-cyan-300 border border-cyan-600/20',
    titleColor: 'text-[#0B6E8C] dark:text-cyan-300',
    barColor: 'bg-[#0B6E8C] dark:bg-cyan-400',
    Icon: Info,
  },
};

interface ToastCardProps {
  item: NotificationItem;
  lang: 'id' | 'en';
  onDismiss: (id: string) => void;
}

const ToastCard: React.FC<ToastCardProps> = ({ item, lang, onDismiss }) => {
  const pausedRef = useRef(false);
  const exitingRef = useRef(false);
  const remainingRef = useRef(item.durationMs);
  const startedAtRef = useRef(Date.now());
  const timerRef = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);
  const [isExiting, setIsExiting] = useState(false);

  const triggerDismiss = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      onDismiss(item.id);
      return;
    }
    setIsExiting(true);
    exitTimerRef.current = window.setTimeout(() => {
      onDismiss(item.id);
    }, 150);
  }, [item.id, onDismiss]);

  useEffect(() => {
    if (pausedRef.current || exitingRef.current) return;
    const schedule = (delay: number) => {
      startedAtRef.current = Date.now();
      timerRef.current = window.setTimeout(() => {
        triggerDismiss();
      }, Math.max(250, delay));
    };

    schedule(remainingRef.current);

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
        exitTimerRef.current = null;
      }
    };
  }, [triggerDismiss]);

  const handlePause = () => {
    if (pausedRef.current || exitingRef.current) return;
    pausedRef.current = true;
    const elapsed = Date.now() - startedAtRef.current;
    remainingRef.current = Math.max(400, remainingRef.current - elapsed);
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const handleResume = () => {
    if (!pausedRef.current || exitingRef.current) return;
    pausedRef.current = false;
    startedAtRef.current = Date.now();
    timerRef.current = window.setTimeout(() => {
      triggerDismiss();
    }, Math.max(400, remainingRef.current));
  };

  const style = TONE_STYLES[item.tone];
  const Icon = style.Icon;
  const label = getNotificationToneLabel(item.tone, lang);
  const timeStr = new Date(item.createdAt).toLocaleTimeString(lang === 'id' ? 'id-ID' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  return (
    <div
      data-testid="indopanet-toast"
      data-tone={item.tone}
      role={item.tone === 'error' ? 'alert' : 'status'}
      onMouseEnter={handlePause}
      onMouseLeave={handleResume}
      onFocus={handlePause}
      onBlur={handleResume}
      className={`group pointer-events-auto relative overflow-hidden rounded-[8px] bg-white dark:bg-[#0D1524] border border-slate-200/95 dark:border-slate-700/80 shadow-[0_14px_34px_-10px_rgba(15,23,42,0.22)] dark:shadow-[0_18px_42px_-12px_rgba(0,0,0,0.78)] text-slate-900 dark:text-slate-100 ${
        isExiting ? 'indopanet-toast-exit' : 'indopanet-toast-enter'
      }`}
    >
      {/* Top hairline calibration beam */}
      <div className={`h-[2px] w-full ${style.beam}`} aria-hidden="true" />

      <div className="px-3.5 py-3 flex items-start gap-3">
        <div
          className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${style.iconBox}`}
          aria-hidden="true"
        >
          <Icon className="w-4 h-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className={`font-display text-[11px] font-semibold tracking-wide ${style.titleColor}`}>
              {label}
            </span>
            <span className="font-mono tabular-nums text-[10px] text-slate-400 dark:text-slate-500">
              {timeStr}
            </span>
          </div>
          <p className="mt-0.5 text-[12.5px] leading-snug text-slate-700 dark:text-slate-200 break-words">
            {item.message}
          </p>
        </div>

        <button
          type="button"
          onClick={triggerDismiss}
          aria-label={lang === 'id' ? 'Tutup notifikasi' : 'Dismiss notification'}
          className="ipn-icon-btn p-1 -mr-1 -mt-0.5 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400 shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Slim compositor-only auto-dismiss progress bar (pauses on hover/focus) */}
      <div className="h-[2px] w-full bg-slate-100 dark:bg-slate-800/80 overflow-hidden" aria-hidden="true">
        <div
          className={`h-full w-full indopanet-toast-timer group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused] ${style.barColor} opacity-75`}
          style={{ animationDuration: `${item.durationMs}ms` }}
        />
      </div>
    </div>
  );
};

export const NotificationCenter: React.FC<NotificationCenterProps> = React.memo(
  ({ items, lang, onDismiss }) => {
    if (items.length === 0) return null;

    return (
      <section
        data-testid="indopanet-notification-center"
        aria-label={lang === 'id' ? 'Notifikasi Indopanet' : 'Indopanet Notifications'}
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-9 right-2 sm:right-3 z-[1400] flex flex-col gap-2.5 w-[min(320px,calc(100%-1rem))] pointer-events-none"
      >
        {items.map((item) => (
          <ToastCard key={item.id} item={item} lang={lang} onDismiss={onDismiss} />
        ))}
      </section>
    );
  }
);
