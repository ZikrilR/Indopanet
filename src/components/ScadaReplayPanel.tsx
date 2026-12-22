import React, { useMemo, useRef } from 'react';
import {
  Circle,
  Download,
  FastForward,
  History,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Square,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  ScadaIncidentSession,
  computeReplaySummary,
  exportIncidentSessionJson,
} from '../engine/scadaReplay';
import { downloadTextFile } from '../services/localFileService';

export interface ScadaReplayPanelProps {
  lang: 'id' | 'en';
  isRecording: boolean;
  recordingSession: ScadaIncidentSession | null;
  savedSessions: ScadaIncidentSession[];
  activeReplaySessionId: string | null;
  replayFrameIndex: number;
  isPlayingReplay: boolean;
  playbackSpeed: 1 | 2 | 4;
  hasObservations: boolean;
  onToggleRecording: () => void;
  onCaptureFrameNow: () => void;
  onSelectReplaySession: (sessionId: string | null) => void;
  onSetReplayFrameIndex: (idx: number) => void;
  onTogglePlayReplay: () => void;
  onChangePlaybackSpeed: (speed: 1 | 2 | 4) => void;
  onDeleteReplaySession: (sessionId: string) => void;
  onImportReplaySessionJson: (rawJson: string) => void;
}

export const ScadaReplayPanel: React.FC<ScadaReplayPanelProps> = ({
  lang,
  isRecording,
  recordingSession,
  savedSessions,
  activeReplaySessionId,
  replayFrameIndex,
  isPlayingReplay,
  playbackSpeed,
  hasObservations,
  onToggleRecording,
  onCaptureFrameNow,
  onSelectReplaySession,
  onSetReplayFrameIndex,
  onTogglePlayReplay,
  onChangePlaybackSpeed,
  onDeleteReplaySession,
  onImportReplaySessionJson,
}) => {
  const isEn = lang === 'en';
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const activeSession = useMemo(
    () => savedSessions.find((s) => s.id === activeReplaySessionId) ?? null,
    [savedSessions, activeReplaySessionId]
  );

  const summary = useMemo(
    () => (activeSession ? computeReplaySummary(activeSession) : null),
    [activeSession]
  );

  const activeFrame =
    activeSession && activeSession.frames.length > 0
      ? activeSession.frames[Math.min(replayFrameIndex, activeSession.frames.length - 1)]
      : null;

  const handleExportSession = () => {
    if (!activeSession) return;
    const json = exportIncidentSessionJson(activeSession);
    const slug = activeSession.title.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    downloadTextFile(`${slug || 'scada_incident'}.json`, json, 'application/json;charset=utf-8');
  };

  return (
    <div
      data-testid="scada-replay-panel"
      className="rounded-lg border border-indigo-200/80 dark:border-indigo-900/70 bg-indigo-50/35 dark:bg-slate-900/65 p-2.5 space-y-2 text-[11px]"
    >
      <input
        ref={importInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          void file
            .text()
            .then((txt) => onImportReplaySessionJson(txt))
            .catch(() => {
              // Ignore unreadable local file error safely
            });
          e.target.value = '';
        }}
      />

      {/* Top Controls Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
            <History className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>
              {isEn
                ? 'SCADA Time-Travel Recorder'
                : 'Rekam & Putar Ulang Insiden SCADA'}
            </span>
          </span>

          <button
            type="button"
            data-testid="scada-record-toggle-btn"
            onClick={onToggleRecording}
            disabled={Boolean(activeSession)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded font-semibold transition-colors cursor-pointer disabled:opacity-40 ${
              isRecording
                ? 'bg-rose-600 hover:bg-rose-700 text-white'
                : 'bg-indigo-600 hover:bg-indigo-700 text-white'
            }`}
          >
            {isRecording ? (
              <>
                <Square className="w-3 h-3 fill-current" />
                <span>
                  {isEn
                    ? `Stop Rec (${recordingSession?.frames.length ?? 0})`
                    : `Stop Rekam (${recordingSession?.frames.length ?? 0})`}
                </span>
              </>
            ) : (
              <>
                <Circle className="w-3 h-3 fill-rose-400 text-rose-200" />
                <span>{isEn ? 'Record Incident' : 'Rekam Sesi'}</span>
              </>
            )}
          </button>

          {isRecording && (
            <button
              type="button"
              data-testid="scada-capture-frame-btn"
              disabled={!hasObservations}
              onClick={onCaptureFrameNow}
              className="px-2 py-1 rounded border border-indigo-300 dark:border-indigo-700 bg-white dark:bg-slate-800 hover:bg-indigo-50 text-indigo-700 dark:text-indigo-300 font-medium disabled:opacity-40 cursor-pointer"
            >
              {isEn ? '+ Snapshot Frame' : '+ Simpan Frame'}
            </button>
          )}
        </div>

        {/* Session selector + import */}
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            data-testid="scada-replay-session-select"
            aria-label={isEn ? 'Select recorded SCADA session' : 'Pilih sesi rekaman SCADA'}
            value={activeReplaySessionId ?? ''}
            onChange={(e) => onSelectReplaySession(e.target.value || null)}
            className="max-w-[230px] px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-[11px]"
          >
            <option value="">
              {savedSessions.length === 0
                ? isEn
                  ? 'No saved sessions yet'
                  : 'Belum ada rekaman tersimpan'
                : isEn
                  ? `Saved sessions (${savedSessions.length}) — Select to replay`
                  : `Sesi tersimpan (${savedSessions.length}) — Pilih untuk putar ulang`}
            </option>
            {savedSessions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title} · {s.frames.length}f
                {s.maxAnomalyCount > 0 ? ` · ${s.maxAnomalyCount}⚠` : ''}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => importInputRef.current?.click()}
            title={isEn ? 'Import replay JSON' : 'Impor rekaman JSON'}
            className="p-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>

          {activeSession && (
            <>
              <button
                type="button"
                data-testid="scada-replay-export-btn"
                onClick={handleExportSession}
                title={isEn ? 'Export session JSON' : 'Ekspor rekaman JSON'}
                className="p-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                data-testid="scada-replay-delete-btn"
                onClick={() => onDeleteReplaySession(activeSession.id)}
                title={isEn ? 'Delete session' : 'Hapus rekaman'}
                className="p-1 rounded border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-800 hover:bg-rose-50 text-rose-600 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {/* Active Replay Scrubber Deck */}
      {activeSession && (
        <div
          data-testid="scada-replay-deck"
          className="rounded border border-indigo-300/80 dark:border-indigo-800 bg-white dark:bg-slate-950/70 p-2 space-y-1.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="px-1.5 py-0.5 rounded bg-indigo-600 text-white font-mono text-[10px] font-bold">
                REPLAY
              </span>
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {activeSession.title}
              </span>
              {activeFrame && (
                <span
                  data-testid="scada-replay-frame-info"
                  className="font-mono text-[10.5px] text-slate-600 dark:text-slate-300 tabular-nums"
                >
                  Frame {replayFrameIndex + 1}/{activeSession.frames.length} · {activeFrame.label}
                  {activeFrame.anomalyCount > 0 ? ` · ${activeFrame.anomalyCount} anomali` : ''}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {summary && summary.peakAnomalyCount > 0 && (
                <button
                  type="button"
                  data-testid="scada-jump-peak-btn"
                  onClick={() => onSetReplayFrameIndex(summary.peakAnomalyFrameIndex)}
                  className="px-2 py-0.5 rounded border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-medium text-[10.5px] cursor-pointer"
                >
                  {isEn
                    ? `Jump to Peak (#${summary.peakAnomalyFrameIndex + 1})`
                    : `Loncat ke Puncak Insiden (#${summary.peakAnomalyFrameIndex + 1})`}
                </button>
              )}
              <button
                type="button"
                data-testid="scada-exit-replay-btn"
                onClick={() => onSelectReplaySession(null)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 text-slate-700 dark:text-slate-200 font-semibold text-[10.5px] cursor-pointer"
              >
                <X className="w-3 h-3" />
                <span>{isEn ? 'Return Live' : 'Kembali Live'}</span>
              </button>
            </div>
          </div>

          {activeSession.frames.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  data-testid="scada-replay-prev-btn"
                  aria-label={isEn ? 'Previous frame' : 'Frame sebelumnya'}
                  onClick={() => onSetReplayFrameIndex(Math.max(0, replayFrameIndex - 1))}
                  disabled={replayFrameIndex <= 0}
                  className="p-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <SkipBack className="w-3 h-3" />
                </button>
                <button
                  type="button"
                  data-testid="scada-replay-play-btn"
                  onClick={onTogglePlayReplay}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
                >
                  {isPlayingReplay ? (
                    <>
                      <Pause className="w-3 h-3" />
                      <span>{isEn ? 'Pause' : 'Jeda'}</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3" />
                      <span>{isEn ? 'Play' : 'Putar'}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  data-testid="scada-replay-next-btn"
                  aria-label={isEn ? 'Next frame' : 'Frame berikutnya'}
                  onClick={() =>
                    onSetReplayFrameIndex(
                      Math.min(activeSession.frames.length - 1, replayFrameIndex + 1)
                    )
                  }
                  disabled={replayFrameIndex >= activeSession.frames.length - 1}
                  className="p-1 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 disabled:opacity-40 cursor-pointer"
                >
                  <SkipForward className="w-3 h-3" />
                </button>
              </div>

              <input
                type="range"
                data-testid="scada-replay-slider"
                min={0}
                max={Math.max(0, activeSession.frames.length - 1)}
                value={replayFrameIndex}
                onChange={(e) => onSetReplayFrameIndex(Number(e.target.value) || 0)}
                className="flex-1 min-w-[140px] accent-indigo-600 cursor-pointer"
              />

              <div className="inline-flex items-center gap-0.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-0.5 font-mono text-[10px]">
                <FastForward className="w-3 h-3 mx-1 text-slate-400" />
                {([1, 2, 4] as const).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => onChangePlaybackSpeed(spd)}
                    className={`px-1.5 py-0.5 rounded cursor-pointer ${
                      playbackSpeed === spd
                        ? 'bg-indigo-600 text-white font-bold'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Severity Event Timeline Strip */}
          {activeSession.frames.length > 1 && (
            <div className="flex items-center gap-1 overflow-x-auto pt-0.5">
              {activeSession.frames.map((f, idx) => {
                const isCurr = idx === replayFrameIndex;
                const dotColor =
                  f.maxSeverity === 'critical'
                    ? 'bg-rose-500'
                    : f.maxSeverity === 'warning'
                      ? 'bg-amber-400'
                      : 'bg-emerald-500';
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => onSetReplayFrameIndex(idx)}
                    title={`${f.label} (${f.anomalyCount} anomali)`}
                    className={`h-2 rounded-full transition-all cursor-pointer shrink-0 ${dotColor} ${
                      isCurr ? 'w-5 ring-2 ring-indigo-500 ring-offset-1' : 'w-2 opacity-75 hover:opacity-100'
                    }`}
                  />
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
