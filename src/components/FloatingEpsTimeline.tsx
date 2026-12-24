import React from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { TimestepResult } from '../engine/types';

export interface FloatingEpsTimelineProps {
  lang: 'id' | 'en';
  timesteps: TimestepResult[];
  timestepIndex: number;
  isPlayingEps: boolean;
  playSpeed: 1 | 2 | 5;
  variant?: 'floating' | 'docked';
  onTogglePlayEps: () => void;
  onCyclePlaySpeed: () => void;
  onChangeTimestepIndex: (idx: number) => void;
}

export const FloatingEpsTimeline: React.FC<FloatingEpsTimelineProps> = React.memo(({
  lang,
  timesteps,
  timestepIndex,
  isPlayingEps,
  playSpeed,
  variant = 'floating',
  onTogglePlayEps,
  onCyclePlaySpeed,
  onChangeTimestepIndex,
}) => {
  if (timesteps.length <= 1) return null;

  const safeIdx = Math.min(Math.max(0, timestepIndex), timesteps.length - 1);
  const currentTs = timesteps[safeIdx];
  if (!currentTs) return null;

  const isDocked = variant === 'docked';
  const progressPct =
    timesteps.length > 1 ? Math.round((safeIdx / (timesteps.length - 1)) * 100) : 0;

  return (
    <div
      data-testid="floating-eps-timeline"
      role="region"
      aria-label={lang === 'id' ? 'Linimasa Simulasi EPS' : 'EPS Simulation Timeline'}
      className={
        isDocked
          ? 'shrink-0 w-full h-10 px-2 sm:px-3 bg-white dark:bg-[#0D1524] border-t border-slate-200 dark:border-slate-800 flex items-center gap-1.5 sm:gap-2 select-none z-[510]'
          : 'indopanet-hud absolute bottom-4 left-1/2 -translate-x-1/2 z-[510] flex items-center gap-2 px-2.5 h-10 rounded-[8px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1524] shadow-[0_6px_18px_-4px_rgba(15,23,42,0.16)] dark:shadow-[0_10px_24px_-4px_rgba(0,0,0,0.55)] max-w-[calc(100%-260px)] select-none'
      }
    >
      <button
        type="button"
        data-testid="eps-play-toggle"
        onClick={onTogglePlayEps}
        aria-pressed={isPlayingEps}
        aria-label={
          isPlayingEps
            ? lang === 'id'
              ? 'Jeda simulasi EPS'
              : 'Pause EPS simulation'
            : lang === 'id'
              ? 'Putar simulasi EPS'
              : 'Play EPS simulation'
        }
        className={`w-7 h-7 rounded-md flex items-center justify-center shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400 ${
          isPlayingEps
            ? 'bg-[#0B6E8C] dark:bg-cyan-500 text-white dark:text-slate-950 hover:bg-[#0B5E75] dark:hover:bg-cyan-400'
            : 'bg-slate-100 dark:bg-slate-800 text-[#0B6E8C] dark:text-cyan-400 hover:bg-slate-200/80 dark:hover:bg-slate-700'
        }`}
      >
        {isPlayingEps ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
      </button>

      <div className="flex items-center gap-0.5 shrink-0">
        <button
          type="button"
          disabled={safeIdx <= 0}
          onClick={() => onChangeTimestepIndex(Math.max(0, safeIdx - 1))}
          aria-label={lang === 'id' ? 'Langkah waktu sebelumnya' : 'Previous timestep'}
          className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 transition-colors duration-150"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => onChangeTimestepIndex((safeIdx + 1) % timesteps.length)}
          aria-label={lang === 'id' ? 'Langkah waktu berikutnya' : 'Next timestep'}
          className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors duration-150"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className={`relative flex items-center min-w-0 ${isDocked ? 'flex-1' : 'w-44'}`}>
        <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden pointer-events-none">
          <div
            className="h-full bg-[#0B6E8C] dark:bg-cyan-400 transition-[width] duration-75"
            style={{ width: `${progressPct}%` }}
          />
        </div>
        <input
          type="range"
          min={0}
          max={timesteps.length - 1}
          step={1}
          value={safeIdx}
          onChange={(e) => onChangeTimestepIndex(Number(e.target.value))}
          aria-label={lang === 'id' ? 'Geser waktu simulasi EPS' : 'Scrub EPS simulation time'}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#0B6E8C] dark:bg-cyan-400 border-2 border-white dark:border-[#0D1524] shadow-sm transition-[left] duration-75"
          style={{ left: `${progressPct}%` }}
        />
      </div>

      <select
        aria-label={lang === 'id' ? 'Pilih jam simulasi' : 'Select simulation timestep'}
        value={safeIdx}
        onChange={(e) => onChangeTimestepIndex(Number(e.target.value))}
        className="px-1.5 py-0.5 text-[11px] font-mono font-semibold tabular-nums bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0B6E8C] dark:focus:ring-cyan-400 cursor-pointer shrink-0"
      >
        {timesteps.map((t, i) => (
          <option key={`${i}_${t.timeLabel}`} value={i}>
            {t.timeLabel}
          </option>
        ))}
      </select>

      <button
        type="button"
        onClick={onCyclePlaySpeed}
        title={lang === 'id' ? 'Kecepatan pemutaran' : 'Playback speed'}
        className="px-1.5 py-0.5 text-[11px] font-mono font-medium tabular-nums rounded border border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors duration-150 shrink-0"
      >
        {playSpeed}x
      </button>
    </div>
  );
});
