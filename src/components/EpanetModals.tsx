import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Droplets,
  FileText,
  FileUp,
  FolderOpen,
  Globe,
  Search,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  FlowUnits,
  HeadlossFormula,
  HydraulicNetwork,
  Pattern,
  SimulationOptions,
  SimulationResult,
} from '../engine/types';
import { getTranslations } from '../i18n/translations';
export { OperationalDataModal } from './OperationalDataModal';
export type { OperationalDataModalProps } from './OperationalDataModal';

/* =========================================================
   1. Welcome Modal (Exact epanet-js structure, 100% Local, No Demo Networks)
   ========================================================= */
export interface WelcomeModalProps {
  isOpen: boolean;
  lang: 'id' | 'en';
  onClose: () => void;
  onStartNewProject: () => void;
  onImportInpFile: (file: File) => void;
  onImportGeoJsonFile: (file: File) => void;
  onOpenModelBuilder: () => void;
  onOpenLocalProjects: () => void;
  onToggleLang: () => void;
}

export const WelcomeModal: React.FC<WelcomeModalProps> = ({
  isOpen,
  lang,
  onClose,
  onStartNewProject,
  onImportInpFile,
  onImportGeoJsonFile: _onImportGeoJsonFile,
  onOpenModelBuilder,
  onOpenLocalProjects,
  onToggleLang,
}) => {
  const inpRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Selamat datang di Indopanet"
      className="fixed inset-0 z-[900] bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <input
        ref={inpRef}
        type="file"
        accept=".inp,.txt"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            onImportInpFile(f);
            onClose();
          }
          e.target.value = '';
        }}
      />

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-3xl overflow-hidden flex flex-col sm:flex-row">
        {/* Left Navigation Column matching epanet-js */}
        <div className="sm:w-56 bg-slate-50 dark:bg-slate-950 border-b sm:border-b-0 sm:border-r border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
              <Droplets className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
              <span>Indopanet</span>
            </div>
            <nav className="space-y-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => {
                  onStartNewProject();
                  onClose();
                }}
                className="w-full text-left px-3 py-2 rounded-md text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-950/40 flex items-center gap-2"
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                <span>{lang === 'id' ? 'Mulai proyek kosong' : 'New blank project'}</span>
              </button>
              <button
                type="button"
                onClick={() => inpRef.current?.click()}
                className="w-full text-left px-3 py-2 rounded-md text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-950/40 flex items-center gap-2"
              >
                <FileUp className="w-3.5 h-3.5 text-slate-500" />
                <span>{lang === 'id' ? 'Buka model (.inp)' : 'Open model (.inp)'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLocalProjects();
                }}
                className="w-full text-left px-3 py-2 rounded-md text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-950/40 flex items-center gap-2"
              >
                <FolderOpen className="w-3.5 h-3.5 text-slate-500" />
                <span>{lang === 'id' ? 'Berkas & Draf Lokal' : 'Local Files & Drafts'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenModelBuilder();
                }}
                className="w-full text-left px-3 py-2 rounded-md text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-sky-950/40 flex items-center gap-2"
              >
                <Globe className="w-3.5 h-3.5 text-slate-500" />
                <span>{lang === 'id' ? 'Impor dari GIS' : 'Import from GIS'}</span>
              </button>
            </nav>
          </div>

          <button
            type="button"
            onClick={onToggleLang}
            className="text-left px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 rounded"
          >
            {lang === 'id' ? 'Bahasa: Indonesia' : 'Language: English'}
          </button>
        </div>

        <div className="flex-1 p-5 flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'id'
                  ? 'Pemodelan Hidrolika EPANET 2.2 · Wilayah Indonesia'
                  : 'EPANET 2.2 Hydraulic Modeling · Indonesia'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label={lang === 'id' ? 'Tutup' : 'Close'}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <button
                type="button"
                onClick={() => {
                  onStartNewProject();
                  onClose();
                }}
                className="text-left p-3.5 rounded-lg border border-sky-200/80 dark:border-sky-800/60 hover:border-sky-500 hover:bg-sky-50/60 dark:hover:bg-sky-950/30 transition-colors"
              >
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  {lang === 'id' ? 'Gambar Jaringan Baru' : 'Draw Blank Network'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'id'
                    ? 'Mulai dari peta penuh Indonesia dengan elevasi DEM otomatis.'
                    : 'Start on the full Indonesia map with automatic DEM elevation.'}
                </div>
              </button>
              <button
                type="button"
                onClick={() => inpRef.current?.click()}
                className="text-left p-3.5 rounded-lg border border-sky-200/80 dark:border-sky-800/60 hover:border-sky-500 hover:bg-sky-50/60 dark:hover:bg-sky-950/30 transition-colors"
              >
                <div className="font-bold text-slate-900 dark:text-slate-100">
                  {lang === 'id' ? 'Impor Berkas .INP' : 'Import .INP File'}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'id'
                    ? 'Muat model EPANET 2.2 standar lengkap dengan Georeference.'
                    : 'Load standard EPANET 2.2 models with built-in Georeference.'}
                </div>
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-500 flex items-center justify-between gap-2">
            <span>Scenarios · Customer Points · Network Review · EPANET 2.2 WASM · MIT © ZeecDev</span>
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1 bg-sky-600 text-white font-medium rounded-md hover:bg-sky-700 shrink-0"
            >
              {lang === 'id' ? 'Lanjutkan ke Peta' : 'Continue to map'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   2. Simulation Settings Modal (Full EPANET 2.2/2.3 5-Tab Options)
   ========================================================= */
export interface SimulationSettingsModalProps {
  isOpen: boolean;
  lang?: 'id' | 'en';
  options: SimulationOptions;
  patterns: Record<string, Pattern>;
  nodeIds?: string[];
  onClose: () => void;
  onSave: (opts: SimulationOptions) => void;
}

type SimSettingsTab = 'times' | 'demands' | 'hydraulics' | 'quality' | 'energy';

function parseFiniteOpt(
  raw: string,
  opts?: { min?: number; max?: number; strictPositive?: boolean }
): number | null {
  if (raw.trim() === '') return null;
  const n = Number(raw);
  if (!Number.isFinite(n)) return null;
  if (opts?.strictPositive && n <= 0) return null;
  if (opts?.min !== undefined && n < opts.min) return opts.min;
  if (opts?.max !== undefined && n > opts.max) return opts.max;
  return n;
}

export const SimulationSettingsModal: React.FC<SimulationSettingsModalProps> = ({
  isOpen,
  lang = 'id',
  options,
  patterns,
  nodeIds = [],
  onClose,
  onSave,
}) => {
  const [draft, setDraft] = useState<SimulationOptions>(options);
  const [activeTab, setActiveTab] = useState<SimSettingsTab>('times');
  const isEn = lang === 'en';
  const tr = getTranslations(lang).simulation;

  React.useEffect(() => {
    setDraft(options);
  }, [options, isOpen]);

  if (!isOpen) return null;

  const tabs: Array<{ id: SimSettingsTab; label: string }> = [
    { id: 'times', label: tr.tabTimes },
    { id: 'demands', label: tr.tabDemand },
    { id: 'hydraulics', label: tr.tabHydraulics },
    { id: 'quality', label: tr.tabQuality },
    { id: 'energy', label: tr.tabEnergy },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr.settingsTitle}
      className="fixed inset-0 z-[900] bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200/80 dark:border-sky-800/70 rounded-xl shadow-2xl w-full max-w-2xl max-h-[86vh] flex flex-col overflow-hidden text-xs">
        <div className="px-5 py-3.5 border-b border-sky-100 dark:border-slate-800 bg-sky-50/70 dark:bg-slate-950/60 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {tr.settingsTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Tutup'}
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Interactive 5-Tab Bar */}
        <div
          role="tablist"
          aria-label={isEn ? 'Simulation settings tabs' : 'Tab pengaturan simulasi'}
          className="px-5 pt-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1 bg-sky-50/35 dark:bg-slate-950/30"
        >
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={activeTab === t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 rounded-t-md font-medium border-b-2 transition-colors ${
                activeTab === t.id
                  ? 'border-sky-600 text-sky-700 dark:text-cyan-300 bg-white dark:bg-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {activeTab === 'times' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Flow Units' : 'Satuan Debit'}
                </label>
                <select
                  value={draft.flowUnits}
                  onChange={(e) => setDraft({ ...draft, flowUnits: e.target.value as FlowUnits })}
                  className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  {(['LPS', 'LPM', 'MLD', 'CMH', 'GPM', 'CFS', 'MGD'] as FlowUnits[]).map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Headloss Formula' : 'Rumus Headloss'}
                </label>
                <select
                  value={draft.headlossFormula}
                  onChange={(e) => setDraft({ ...draft, headlossFormula: e.target.value as HeadlossFormula })}
                  className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  <option value="H-W">Hazen-Williams (H-W)</option>
                  <option value="D-W">Darcy-Weisbach (D-W)</option>
                  <option value="C-M">Chezy-Manning (C-M)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Total Duration (hours)' : 'Durasi Total (jam)'}
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={draft.durationHours}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0 });
                    if (v !== null) setDraft({ ...draft, durationHours: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Hydraulic Timestep (hours)' : 'Langkah Hidrolik (jam)'}
                </label>
                <input
                  type="number"
                  min={0.05}
                  step="0.25"
                  value={draft.hydraulicTimestepHours}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0.05 });
                    if (v !== null) setDraft({ ...draft, hydraulicTimestepHours: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Pattern Timestep (hours)' : 'Langkah Pola (jam)'}
                </label>
                <input
                  type="number"
                  min={0.05}
                  step="0.25"
                  value={draft.patternTimestepHours}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0.05 });
                    if (v !== null) setDraft({ ...draft, patternTimestepHours: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Pattern Start (hours)' : 'Mulai Pola (jam)'}
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={draft.patternStartHours ?? 0}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0 });
                    if (v !== null) setDraft({ ...draft, patternStartHours: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Report Timestep (hours)' : 'Langkah Laporan (jam)'}
                </label>
                <input
                  type="number"
                  min={0.05}
                  step="0.25"
                  value={draft.reportTimestepHours ?? draft.hydraulicTimestepHours}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0.05 });
                    if (v !== null) setDraft({ ...draft, reportTimestepHours: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Report Start (hours)' : 'Mulai Laporan (jam)'}
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={draft.reportStartHours ?? 0}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0 });
                    if (v !== null) setDraft({ ...draft, reportStartHours: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Start ClockTime' : 'Jam Mulai'}
                </label>
                <input
                  type="text"
                  value={draft.startClockTime || '12:00 AM'}
                  onChange={(e) => setDraft({ ...draft, startClockTime: e.target.value })}
                  placeholder="12:00 AM"
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
            </div>
          )}

          {activeTab === 'demands' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Demand Multiplier' : 'Pengali Demand'}
                </label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  value={draft.demandMultiplier}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0 });
                    if (v !== null) setDraft({ ...draft, demandMultiplier: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">{tr.demandModel}</label>
                <select
                  value={draft.demandModel || 'DDA'}
                  onChange={(e) => setDraft({ ...draft, demandModel: e.target.value as 'DDA' | 'PDA' })}
                  className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  <option value="DDA">{tr.ddaLabel}</option>
                  <option value="PDA">{tr.pdaLabel}</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Emitter Exponent' : 'Eksponen Emitter'}
                </label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  value={draft.emitterExponent ?? 0.5}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0 });
                    if (v !== null) setDraft({ ...draft, emitterExponent: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Minimum Pressure (PDA)' : 'Tekanan Minimum (PDA)'}
                </label>
                <input
                  type="number"
                  step="0.5"
                  value={draft.minimumPressure ?? 0}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value);
                    if (v !== null) setDraft({ ...draft, minimumPressure: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Required Pressure (PDA)' : 'Tekanan Wajib (PDA)'}
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={0}
                  value={draft.requiredPressure ?? 10}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0 });
                    if (v !== null) setDraft({ ...draft, requiredPressure: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Pressure Exponent (PDA)' : 'Eksponen Tekanan (PDA)'}
                </label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  value={draft.pressureExponent ?? 0.5}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0 });
                    if (v !== null) setDraft({ ...draft, pressureExponent: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
            </div>
          )}

          {activeTab === 'hydraulics' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Maximum Trials' : 'Batas Iterasi (Trials)'}
                </label>
                <input
                  type="number"
                  min={1}
                  value={draft.trials}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 1 });
                    if (v !== null) setDraft({ ...draft, trials: Math.round(v) });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Accuracy' : 'Akurasi'}
                </label>
                <input
                  type="number"
                  step="0.0001"
                  min={0.000001}
                  value={draft.accuracy}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { strictPositive: true });
                    if (v !== null) setDraft({ ...draft, accuracy: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'If Unbalanced' : 'Jika Tidak Konvergen'}
                </label>
                <select
                  value={draft.unbalanced || 'CONTINUE'}
                  onChange={(e) => setDraft({ ...draft, unbalanced: e.target.value as 'STOP' | 'CONTINUE' })}
                  className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  <option value="CONTINUE">CONTINUE</option>
                  <option value="STOP">STOP</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Continue Extra Trials' : 'Iterasi Tambahan'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={draft.extraTrials ?? 10}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0 });
                    if (v !== null) setDraft({ ...draft, extraTrials: Math.round(v) });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Relative Viscosity' : 'Viskositas Relatif'}
                </label>
                <input
                  type="number"
                  step="0.05"
                  min={0.01}
                  value={draft.viscosity}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { strictPositive: true });
                    if (v !== null) setDraft({ ...draft, viscosity: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Specific Gravity' : 'Berat Jenis (SG)'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0.01}
                  value={draft.specificGravity}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { strictPositive: true });
                    if (v !== null) setDraft({ ...draft, specificGravity: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Max HeadError (0=off)' : 'Galat Head Maks (0=off)'}
                </label>
                <input
                  type="number"
                  step="0.001"
                  min={0}
                  value={draft.maxHeadError ?? 0}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0 });
                    if (v !== null) setDraft({ ...draft, maxHeadError: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Max FlowChange (0=off)' : 'Perubahan Debit Maks (0=off)'}
                </label>
                <input
                  type="number"
                  step="0.001"
                  min={0}
                  value={draft.maxFlowChange ?? 0}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0 });
                    if (v !== null) setDraft({ ...draft, maxFlowChange: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">CheckFreq / MaxCheck</label>
                <div className="flex gap-1.5">
                  <input
                    type="number"
                    min={1}
                    value={draft.statusCheckFreq ?? 2}
                    onChange={(e) => {
                      const v = parseFiniteOpt(e.target.value, { min: 1 });
                      if (v !== null) setDraft({ ...draft, statusCheckFreq: Math.round(v) });
                    }}
                    className="w-1/2 px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                  <input
                    type="number"
                    min={1}
                    value={draft.maxStatusCheck ?? 10}
                    onChange={(e) => {
                      const v = parseFiniteOpt(e.target.value, { min: 1 });
                      if (v !== null) setDraft({ ...draft, maxStatusCheck: Math.round(v) });
                    }}
                    className="w-1/2 px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Damping Limit' : 'Batas Redaman (Damping)'}
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={draft.dampingLimit ?? 0}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0 });
                    if (v !== null) setDraft({ ...draft, dampingLimit: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
            </div>
          )}

          {activeTab === 'quality' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Quality Parameter' : 'Parameter Kualitas'}
                  </label>
                  <select
                    value={draft.qualityType}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        qualityType: e.target.value as 'NONE' | 'AGE' | 'CHEMICAL' | 'TRACE',
                      })
                    }
                    className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="NONE">{isEn ? 'None' : 'Tidak Ada'}</option>
                    <option value="AGE">{isEn ? 'Age (Water Age)' : 'Umur Air (Water Age)'}</option>
                    <option value="CHEMICAL">
                      {isEn ? 'Chemical' : 'Kimia'} ({draft.chemicalName})
                    </option>
                    <option value="TRACE">{isEn ? 'Trace Source' : 'Lacak Sumber (Trace)'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Mass Units' : 'Satuan Massa'}
                  </label>
                  <select
                    value={draft.massUnits || 'mg/L'}
                    onChange={(e) => setDraft({ ...draft, massUnits: e.target.value as 'mg/L' | 'ug/L' })}
                    className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="mg/L">mg/L</option>
                    <option value="ug/L">ug/L</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Quality Tolerance' : 'Toleransi Kualitas'}
                  </label>
                  <input
                    type="number"
                    step="0.005"
                    min={0.0001}
                    value={draft.qualityTolerance ?? 0.01}
                    onChange={(e) => {
                      const v = parseFiniteOpt(e.target.value, { strictPositive: true });
                      if (v !== null) setDraft({ ...draft, qualityTolerance: v });
                    }}
                    className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Bulk Order</label>
                  <input
                    type="number"
                    value={draft.bulkOrder ?? 1}
                    onChange={(e) => {
                      const v = parseFiniteOpt(e.target.value);
                      if (v !== null) setDraft({ ...draft, bulkOrder: v });
                    }}
                    className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Wall Order (0 / 1)</label>
                  <input
                    type="number"
                    min={0}
                    max={1}
                    value={draft.wallOrder ?? 1}
                    onChange={(e) => {
                      const v = parseFiniteOpt(e.target.value, { min: 0, max: 1 });
                      if (v !== null) setDraft({ ...draft, wallOrder: v });
                    }}
                    className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">Tank Order</label>
                  <input
                    type="number"
                    value={draft.tankOrder ?? 1}
                    onChange={(e) => {
                      const v = parseFiniteOpt(e.target.value);
                      if (v !== null) setDraft({ ...draft, tankOrder: v });
                    }}
                    className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Global Bulk (1/day)' : 'Bulk Global (1/hari)'}
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={draft.defaultBulkCoeff}
                    onChange={(e) => {
                      const v = parseFiniteOpt(e.target.value);
                      if (v !== null) setDraft({ ...draft, defaultBulkCoeff: v });
                    }}
                    className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Global Wall' : 'Dinding Global (Wall)'}
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    value={draft.defaultWallCoeff}
                    onChange={(e) => {
                      const v = parseFiniteOpt(e.target.value);
                      if (v !== null) setDraft({ ...draft, defaultWallCoeff: v });
                    }}
                    className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Relative Diffusivity' : 'Difusivitas Relatif'}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={draft.diffusivity ?? 1}
                    onChange={(e) => {
                      const v = parseFiniteOpt(e.target.value, { min: 0 });
                      if (v !== null) setDraft({ ...draft, diffusivity: v });
                    }}
                    className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
              </div>

              {draft.qualityType === 'CHEMICAL' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-sky-100 dark:border-slate-800">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {isEn ? 'Chemical Name' : 'Nama Zat Kimia'}
                    </label>
                    <input
                      type="text"
                      value={draft.chemicalName}
                      onChange={(e) => setDraft({ ...draft, chemicalName: e.target.value })}
                      className="w-full px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">Limiting Potential</label>
                    <input
                      type="number"
                      step="0.1"
                      value={draft.limitingPotential ?? 0}
                      onChange={(e) => {
                        const v = parseFiniteOpt(e.target.value);
                        if (v !== null) setDraft({ ...draft, limitingPotential: v });
                      }}
                      className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      {isEn ? 'Roughness Correlation' : 'Korelasi Kekasaran'}
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={draft.roughnessCorrelation ?? 0}
                      onChange={(e) => {
                        const v = parseFiniteOpt(e.target.value);
                        if (v !== null) setDraft({ ...draft, roughnessCorrelation: v });
                      }}
                      className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                </div>
              )}

              {draft.qualityType === 'TRACE' && (
                <div className="pt-2 border-t border-sky-100 dark:border-slate-800">
                  <label className="block text-[11px] text-slate-500 mb-1">
                    {isEn ? 'Source Trace Node ID' : 'ID Node Sumber Lacak (Trace)'}
                  </label>
                  {nodeIds.length > 0 ? (
                    <select
                      value={draft.traceNodeId || ''}
                      onChange={(e) => setDraft({ ...draft, traceNodeId: e.target.value })}
                      className="w-full sm:w-64 px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    >
                      <option value="">
                        {isEn
                          ? '-- Choose Source (Default Reservoir) --'
                          : '-- Pilih Sumber (Default Reservoir) --'}
                      </option>
                      {nodeIds.map((nid) => (
                        <option key={nid} value={nid}>{nid}</option>
                      ))}
                    </select>
                  ) : (
                    <input
                      type="text"
                      value={draft.traceNodeId || ''}
                      onChange={(e) => setDraft({ ...draft, traceNodeId: e.target.value })}
                      placeholder={isEn ? 'e.g. R-IPA' : 'cth. R-IPA'}
                      className="w-full sm:w-64 px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'energy' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Global Pump Efficiency (%)' : 'Efisiensi Pompa Global (%)'}
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={draft.pumpEfficiencyDefault}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 1, max: 100 });
                    if (v !== null) setDraft({ ...draft, pumpEfficiencyDefault: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Energy Price (/kWh)' : 'Tarif Energi (/kWh)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={draft.energyCostPerKwh}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0 });
                    if (v !== null) setDraft({ ...draft, energyCostPerKwh: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Demand Charge (/kW)' : 'Biaya Beban (/kW)'}
                </label>
                <input
                  type="number"
                  min={0}
                  value={draft.demandCharge ?? 0}
                  onChange={(e) => {
                    const v = parseFiniteOpt(e.target.value, { min: 0 });
                    if (v !== null) setDraft({ ...draft, demandCharge: v });
                  }}
                  className="w-full px-2 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div className="col-span-2 sm:col-span-3">
                <label className="block text-[11px] text-slate-500 mb-1">
                  {isEn ? 'Global Price Pattern' : 'Pola Tarif Energi Global'}
                </label>
                <select
                  value={draft.energyPricePatternId || ''}
                  onChange={(e) => setDraft({ ...draft, energyPricePatternId: e.target.value })}
                  className="w-full sm:w-64 px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  <option value="">{isEn ? '(Constant)' : '(Konstan)'}</option>
                  {Object.keys(patterns).map((pid) => (
                    <option key={pid} value={pid}>{pid}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 bg-slate-50 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isEn ? 'Cancel' : 'Batal'}
          </button>
          <button
            type="button"
            onClick={() => {
              onSave(draft);
              onClose();
            }}
            className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-md"
          >
            {isEn ? 'Save settings' : 'Simpan pengaturan'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   2B. Export GeoJSON Options Modal
   ========================================================= */
export interface ExportGeoJsonModalProps {
  isOpen: boolean;
  lang: 'id' | 'en';
  hasSimulation: boolean;
  selectedCount: number;
  customerCount: number;
  onClose: () => void;
  onExport: (opts: {
    includeResults: boolean;
    selectedOnly: boolean;
    includeCustomerPoints: boolean;
  }) => void;
}

export const ExportGeoJsonModal: React.FC<ExportGeoJsonModalProps> = ({
  isOpen,
  lang,
  hasSimulation,
  selectedCount,
  customerCount,
  onClose,
  onExport,
}) => {
  const isEn = lang === 'en';
  const [includeResults, setIncludeResults] = useState(hasSimulation);
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [includeCustomerPoints, setIncludeCustomerPoints] = useState(true);

  React.useEffect(() => {
    if (isOpen) {
      setIncludeResults(hasSimulation);
    }
  }, [isOpen, hasSimulation]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Export Asset Data GeoJSON' : 'Opsi Ekspor Data Aset GeoJSON'}
      className="fixed inset-0 z-[910] bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200 dark:border-sky-800 rounded-xl shadow-2xl w-full max-w-md overflow-hidden text-xs">
        <div className="px-5 py-3.5 border-b border-sky-100 dark:border-slate-800 bg-sky-50/75 dark:bg-slate-950/70 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {isEn ? 'Export Asset Data (GeoJSON WGS84)' : 'Ekspor Data Aset (GeoJSON WGS84)'}
          </h2>
          <button type="button" onClick={onClose} aria-label="Tutup" className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3">
          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              disabled={!hasSimulation}
              checked={includeResults && hasSimulation}
              onChange={(e) => setIncludeResults(e.target.checked)}
              className="mt-0.5"
            />
            <div>
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {isEn ? 'Include simulation results' : 'Sertakan hasil simulasi aktif'}
              </div>
              <div className="text-[11px] text-slate-500">
                {hasSimulation
                  ? isEn
                    ? 'Attaches pressure, head, flow, velocity, and water age attributes.'
                    : 'Menyertakan tekanan, head, debit, kecepatan, dan umur air pada tiap fitur.'
                  : isEn
                    ? 'Run a simulation first to enable result attributes.'
                    : 'Jalankan simulasi terlebih dahulu untuk menyertakan nilai hasil.'}
              </div>
            </div>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              disabled={selectedCount === 0}
              checked={selectedOnly && selectedCount > 0}
              onChange={(e) => setSelectedOnly(e.target.checked)}
              className="mt-0.5"
            />
            <div>
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {isEn
                  ? `Export selected assets only (${selectedCount})`
                  : `Ekspor aset terpilih saja (${selectedCount} dipilih)`}
              </div>
              <div className="text-[11px] text-slate-500">
                {selectedCount > 0
                  ? isEn
                    ? 'Filters exported features to the current map selection.'
                    : 'Hanya mengekspor node/pipa/pelanggan yang sedang dipilih di peta.'
                  : isEn
                    ? 'No active selection — exports entire network.'
                    : 'Tidak ada aset terpilih — seluruh jaringan akan diekspor.'}
              </div>
            </div>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              disabled={customerCount === 0}
              checked={includeCustomerPoints && customerCount > 0}
              onChange={(e) => setIncludeCustomerPoints(e.target.checked)}
              className="mt-0.5"
            />
            <div>
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {isEn
                  ? `Include Customer Points (${customerCount})`
                  : `Sertakan Titik Pelanggan / SR (${customerCount})`}
              </div>
              <div className="text-[11px] text-slate-500">
                {isEn
                  ? 'Outputs customer Point features with demand & allocated pipe metadata.'
                  : 'Mengekspor fitur Point sambungan rumah beserta relasi alokasi pipa.'}
              </div>
            </div>
          </label>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isEn ? 'Cancel' : 'Batal'}
          </button>
          <button
            type="button"
            onClick={() => {
              onExport({
                includeResults: includeResults && hasSimulation,
                selectedOnly: selectedOnly && selectedCount > 0,
                includeCustomerPoints: includeCustomerPoints && customerCount > 0,
              });
              onClose();
            }}
            className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-md"
          >
            {isEn ? 'Export .geojson' : 'Unduh .geojson'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* OperationalDataModal moved to ./OperationalDataModal.tsx */

/* =========================================================
   4. Simulation Complete & Report Modal (Exact epanet-js dialog)
   ========================================================= */
export interface SimulationReportModalProps {
  isOpen: boolean;
  lang?: 'id' | 'en';
  simResult: SimulationResult | null;
  network: HydraulicNetwork;
  onClose: () => void;
  onOpenTables: () => void;
  onSelectAsset?: (kind: 'node' | 'link', id: string) => void;
}

export const SimulationReportModal: React.FC<SimulationReportModalProps> = ({
  isOpen,
  lang = 'id',
  simResult,
  network,
  onClose,
  onOpenTables,
  onSelectAsset,
}) => {
  if (!isOpen || !simResult) return null;

  const tr = getTranslations(lang).simulation;
  const isId = lang === 'id';
  const hasErrors = (simResult.diagnostics ?? []).some((d) => d.severity === 'error');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr.reportTitle}
      className="fixed inset-0 z-[900] bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200/80 dark:border-sky-800/70 rounded-xl shadow-2xl w-full max-w-xl max-h-[88vh] flex flex-col overflow-hidden text-xs">
        <div className="px-5 py-3.5 border-b border-sky-100 dark:border-slate-800 bg-sky-50/70 dark:bg-slate-950/60 flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
            <CheckCircle2 className={`w-4 h-4 ${hasErrors ? 'text-amber-500' : 'text-emerald-600'}`} />
            <span>{tr.reportTitle}</span>
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup' : 'Close'}
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-slate-700 dark:text-slate-300">
              {isId ? 'Selesai dalam' : 'Completed in'}{' '}
              <strong className="font-mono">{(simResult.computeTimeMs / 1000).toFixed(2)}s</strong>{' '}
              ({simResult.timesteps.length} {isId ? 'langkah waktu' : 'timesteps'} ·{' '}
              {network.options.headlossFormula} · {network.options.demandModel || 'DDA'}).
            </p>
            <span className="px-2 py-0.5 rounded font-mono text-[10px] font-semibold border bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-cyan-300 border-sky-200 dark:border-sky-800">
              {tr.engineLabel}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2.5 p-3 rounded-lg bg-sky-50/60 dark:bg-slate-950/60 border border-sky-200/70 dark:border-slate-800 font-mono">
            <div>
              <div className="text-[10px] text-slate-500">{isId ? 'Tekanan Minimum' : 'Min Pressure'}</div>
              <div className="text-sm font-bold">
                {simResult.summary.minPressure.toFixed(2)} ({simResult.summary.minPressureNodeId})
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">{isId ? 'Tekanan Maksimum' : 'Max Pressure'}</div>
              <div className="text-sm font-bold">
                {simResult.summary.maxPressure.toFixed(2)} ({simResult.summary.maxPressureNodeId})
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">{isId ? 'Kecepatan Maks' : 'Max Velocity'}</div>
              <div className="text-sm font-bold">
                {simResult.summary.maxVelocity.toFixed(2)} ({simResult.summary.maxVelocityLinkId})
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">{isId ? 'Energi Pompa' : 'Pump Energy'}</div>
              <div className="text-sm font-bold">
                {simResult.summary.totalPumpEnergyKwh.toFixed(1)} kWh
              </div>
            </div>
          </div>

          {simResult.diagnostics && simResult.diagnostics.length > 0 && (
            <div className="space-y-2">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {tr.diagnosticsSection}
              </div>
              {simResult.diagnostics.map((d, idx) => (
                <div
                  key={`${d.code}-${idx}`}
                  className={`p-2.5 rounded-lg border space-y-1 ${
                    d.severity === 'error'
                      ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
                      : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                  }`}
                >
                  <div className="font-bold flex items-center justify-between gap-2">
                    <span>
                      [{d.code}] {d.title}
                    </span>
                    {d.assetIds && d.assetIds.length > 0 && onSelectAsset && (
                      <button
                        type="button"
                        onClick={() => {
                          const targetId = d.assetIds![0];
                          const kind = network.links[targetId] ? 'link' : 'node';
                          onSelectAsset(kind, targetId);
                          onClose();
                        }}
                        className="px-2 py-0.5 rounded bg-white/80 dark:bg-slate-900/80 border border-current text-[10px] font-mono"
                      >
                        {targetIdLabel(d.assetIds)}
                      </button>
                    )}
                  </div>
                  <div className="text-[11px]">{d.message}</div>
                  <div className="text-[11px] font-medium opacity-90">
                    {isId ? 'Saran: ' : 'Suggestion: '}
                    {d.suggestion}
                  </div>
                </div>
              ))}
            </div>
          )}

          {simResult.warnings.length > 0 && (!simResult.diagnostics || simResult.diagnostics.length === 0) && (
            <div className="p-2.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 max-h-28 overflow-y-auto">
              {simResult.warnings.map((w, i) => (
                <div key={i}>• {w}</div>
              ))}
            </div>
          )}

          {simResult.reportText && (
            <details className="rounded-lg border border-sky-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/70">
              <summary className="px-3 py-2 cursor-pointer font-semibold text-sky-800 dark:text-cyan-300 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                <span>{tr.rawReportSection}</span>
              </summary>
              <pre className="p-3 text-[10px] font-mono text-slate-700 dark:text-slate-300 max-h-44 overflow-auto border-t border-sky-100 dark:border-slate-800 whitespace-pre-wrap">
                {simResult.reportText}
              </pre>
            </details>
          )}
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2 bg-slate-50 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenTables();
            }}
            className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
          >
            {getTranslations(lang).bottomPanel.tables}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-md"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
};

function targetIdLabel(ids: string[]): string {
  return ids.length > 1 ? `${ids[0]} (+${ids.length - 1})` : ids[0];
}

/* =========================================================
   5. Asset Search Modal (Ctrl+K)
   ========================================================= */
export interface AssetSearchModalProps {
  isOpen: boolean;
  lang?: 'id' | 'en';
  network: HydraulicNetwork;
  onClose: () => void;
  onSelectAsset: (kind: 'node' | 'link' | 'customer', id: string) => void;
}

export const AssetSearchModal: React.FC<AssetSearchModalProps> = ({
  isOpen,
  lang = 'id',
  network,
  onClose,
  onSelectAsset,
}) => {
  const [query, setQuery] = useState('');
  const isEn = lang === 'en';

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const res: Array<{ kind: 'node' | 'link' | 'customer'; id: string; sub: string }> = [];
    Object.values(network.nodes).forEach((n) => {
      if (!q || n.id.toLowerCase().includes(q) || (n.description || '').toLowerCase().includes(q)) {
        res.push({
          kind: 'node',
          id: n.id,
          sub: `${n.type} · ${n.tag || (isEn ? 'No zone' : 'Tanpa zona')}`,
        });
      }
    });
    Object.values(network.links).forEach((l) => {
      if (!q || l.id.toLowerCase().includes(q) || l.fromNode.toLowerCase().includes(q) || l.toNode.toLowerCase().includes(q)) {
        res.push({ kind: 'link', id: l.id, sub: `${l.type} · ${l.fromNode} → ${l.toNode}` });
      }
    });
    Object.values(network.customerPoints ?? {}).forEach((cp) => {
      if (
        !q ||
        cp.id.toLowerCase().includes(q) ||
        cp.label.toLowerCase().includes(q) ||
        (cp.customerNumber || '').toLowerCase().includes(q)
      ) {
        res.push({
          kind: 'customer',
          id: cp.id,
          sub: `${isEn ? 'customer' : 'pelanggan'} · ${cp.label}`,
        });
      }
    });
    return res.slice(0, 24);
  }, [network, query, isEn]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Search Assets' : 'Cari Aset'}
      className="fixed inset-0 z-[920] bg-slate-950/50 backdrop-blur-xs flex items-start justify-center pt-20 p-4"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isEn
                ? 'Search Junction, Pipe, Pump, Valve, Customer...'
                : 'Cari Junction, Pipa, Pompa, Katup, Pelanggan...'
            }
            className="flex-1 bg-transparent text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
          />
          <button type="button" onClick={onClose} aria-label={isEn ? 'Close' : 'Tutup'}>
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>
        <div className="max-h-72 overflow-y-auto p-1.5 space-y-0.5">
          {matches.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-slate-400">
              {isEn ? 'No matching assets found.' : 'Tidak ada aset yang cocok.'}
            </div>
          ) : (
            matches.map((m) => (
              <button
                key={`${m.kind}-${m.id}`}
                type="button"
                onClick={() => {
                  onSelectAsset(m.kind, m.id);
                  onClose();
                }}
                className="w-full text-left px-3 py-2 rounded-md hover:bg-sky-50 dark:hover:bg-sky-950/40 flex items-center justify-between text-xs"
              >
                <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">{m.id}</span>
                <span className="text-[11px] text-slate-500">{m.sub}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   6. About & MIT License Modal (Copyright © ZeecDev)
   ========================================================= */
export const AboutLicenseModal: React.FC<{
  isOpen: boolean;
  lang?: 'id' | 'en';
  onClose: () => void;
}> = ({ isOpen, lang = 'id', onClose }) => {
  if (!isOpen) return null;
  const isEn = lang === 'en';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'About Indopanet & MIT License' : 'Tentang Indopanet & Lisensi MIT'}
      className="fixed inset-0 z-[920] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200 dark:border-sky-800 rounded-xl shadow-2xl w-full max-w-lg overflow-hidden text-xs">
        <div className="px-5 py-3.5 border-b border-sky-100 dark:border-slate-800 bg-sky-50/75 dark:bg-slate-950/70 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Indopanet · Open Source Edition
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Tutup'}
            className="text-slate-400 hover:text-slate-700"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-3 text-slate-700 dark:text-slate-300 leading-relaxed">
          <p>
            {isEn ? (
              <>
                <strong>Indopanet</strong> is an open-source water distribution network hydraulics &amp;
                water quality modeling tool tailored for <strong>Indonesia</strong> (94.5°–141.5° E,
                -11.5°–6.5° S), built on US EPA EPANET 2.2 and{' '}
                <span className="font-mono">epanet-js</span> patterns.
              </>
            ) : (
              <>
                <strong>Indopanet</strong> adalah perangkat lunak pemodelan hidrolika &amp; kualitas air jaringan
                distribusi air minum khusus wilayah <strong>Indonesia</strong> (94.5°–141.5° BT, -11.5°–6.5° LS),
                terinspirasi oleh US EPA EPANET 2.2 dan <span className="font-mono">epanet-js</span>.
              </>
            )}
          </p>
          <div className="grid grid-cols-2 gap-2 text-[11px] p-3 rounded-lg bg-sky-50/70 dark:bg-slate-950/60 border border-sky-200/80 dark:border-sky-900/60">
            <div>
              <div className="text-slate-500">{isEn ? 'Hydraulic Engine' : 'Mesin Hidrolik'}</div>
              <div className="font-semibold text-sky-800 dark:text-cyan-300">
                {isEn ? 'EPANET 2.2 WASM (Official OWA)' : 'EPANET 2.2 WASM (OWA Resmi)'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">{isEn ? 'Data Storage' : 'Penyimpanan Data'}</div>
              <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                {isEn ? '100% Local (No Cloud)' : '100% Lokal (Tanpa Cloud)'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">{isEn ? 'Topography Elevation' : 'Elevasi Topografi'}</div>
              <div className="font-semibold">
                {isEn ? 'Indonesian SRTM DEM' : 'DEM SRTM Indonesia'}
              </div>
            </div>
            <div>
              <div className="text-slate-500">{isEn ? 'Pro & Desktop Features' : 'Fitur Pro & Desktop'}</div>
              <div className="font-semibold">
                {isEn ? '100% Free & Open' : 'Terbuka 100% Gratis'}
              </div>
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-[10px] space-y-1 text-slate-600 dark:text-slate-400">
            <div className="font-bold text-slate-800 dark:text-slate-200">
              MIT License — Copyright (c) 2025 ZeecDev
            </div>
            <div>
              Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
              associated documentation files, to deal in the Software without restriction, including without
              limitation the rights to use, copy, modify, merge, publish, and distribute.
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-md"
          >
            {isEn ? 'Close' : 'Tutup'}
          </button>
        </div>
      </div>
    </div>
  );
};
