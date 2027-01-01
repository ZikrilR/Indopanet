import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  FlowUnits,
  HeadlossFormula,
  Pattern,
  SimulationOptions,
} from '../engine/types';
import { isSIUnits } from '../engine/units';
import { formatHoursToClock, parseClockToHours } from '../utils/timeFormat';
import {
  AUTO_SERVER_OFFLOAD_ASSET_THRESHOLD,
  getSavedComputeMode,
  saveComputeMode,
  SimulationComputeMode,
} from '../engine/remoteSolver';

export interface SimulationSettingsModalProps {
  isOpen: boolean;
  lang?: 'id' | 'en';
  options: SimulationOptions;
  patterns: Record<string, Pattern>;
  nodeIds?: string[];
  onClose: () => void;
  onSave: (opts: SimulationOptions) => void;
}

type SectionId =
  | 'general'
  | 'times'
  | 'demands'
  | 'demands-calc'
  | 'demands-emitters'
  | 'hydraulics'
  | 'hydraulics-convergence'
  | 'hydraulics-controls'
  | 'hydraulics-fluid'
  | 'quality'
  | 'quality-analysis'
  | 'quality-reactions'
  | 'quality-wall'
  | 'energy';

interface NavEntry {
  id: SectionId;
  labelId: string;
  labelEn: string;
  indent?: boolean;
}

const NAV_ITEMS: NavEntry[] = [
  { id: 'general', labelId: 'Umum', labelEn: 'General' },
  { id: 'times', labelId: 'Waktu', labelEn: 'Times' },
  { id: 'demands', labelId: 'Kebutuhan', labelEn: 'Demands' },
  { id: 'demands-calc', labelId: 'Perhitungan', labelEn: 'Calculation', indent: true },
  { id: 'demands-emitters', labelId: 'Emitor', labelEn: 'Emitters', indent: true },
  { id: 'hydraulics', labelId: 'Hidraulika', labelEn: 'Hydraulics' },
  { id: 'hydraulics-convergence', labelId: 'Konvergensi', labelEn: 'Convergence', indent: true },
  { id: 'hydraulics-controls', labelId: 'Kontrol Operasi', labelEn: 'Controls', indent: true },
  { id: 'hydraulics-fluid', labelId: 'Properti Fluida', labelEn: 'Fluid properties', indent: true },
  { id: 'quality', labelId: 'Kualitas air', labelEn: 'Water quality' },
  { id: 'quality-analysis', labelId: 'Analisis', labelEn: 'Analysis', indent: true },
  { id: 'quality-reactions', labelId: 'Konstanta reaksi', labelEn: 'Reaction constants', indent: true },
  { id: 'quality-wall', labelId: 'Interaksi dinding', labelEn: 'Wall interactions', indent: true },
  { id: 'energy', labelId: 'Energi', labelEn: 'Energy' },
];

const FLOW_UNIT_OPTIONS: Array<{ value: FlowUnits; labelId: string; labelEn: string }> = [
  { value: 'LPS', labelId: 'LPS (Liter per detik)', labelEn: 'LPS (Liters/sec)' },
  { value: 'LPM', labelId: 'LPM (Liter per menit)', labelEn: 'LPM (Liters/min)' },
  { value: 'MLD', labelId: 'MLD (Juta liter per hari)', labelEn: 'MLD (Megaliters/day)' },
  { value: 'CMH', labelId: 'CMH (Meter kubik per jam)', labelEn: 'CMH (Cubic meters/hr)' },
  { value: 'CMD', labelId: 'CMD (Meter kubik per hari)', labelEn: 'CMD (Cubic meters/day)' },
  { value: 'CFS', labelId: 'CFS (Kaki kubik per detik)', labelEn: 'CFS (Cubic feet/sec)' },
  { value: 'GPM', labelId: 'GPM (Galon per menit)', labelEn: 'GPM (Gallons/min)' },
  { value: 'MGD', labelId: 'MGD (Juta galon per hari)', labelEn: 'MGD (Million gal/day)' },
  { value: 'IMGD', labelId: 'IMGD (Juta galon imperial/hari)', labelEn: 'IMGD (Imperial MGD)' },
  { value: 'AFD', labelId: 'AFD (Acre-feet per hari)', labelEn: 'AFD (Acre-feet/day)' },
];

const CONTROL_CLS =
  'w-full h-9 px-3 text-xs bg-white dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#0B6E8C]/30 dark:focus:ring-cyan-400/30 focus:border-[#0B6E8C] dark:focus:border-cyan-400 transition-colors';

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

const SettingField: React.FC<{
  id: string;
  title: string;
  description: string;
  children: React.ReactNode;
}> = ({ id, title, description, children }) => (
  <div>
    <label
      htmlFor={id}
      className="block text-xs font-semibold text-slate-900 dark:text-slate-100"
    >
      {title}
    </label>
    <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 mt-0.5 mb-2">
      {description}
    </p>
    {children}
  </div>
);

const ClockDurationField: React.FC<{
  id: string;
  valueHours: number;
  minHours?: number;
  disabled?: boolean;
  onChangeHours: (hours: number) => void;
}> = ({ id, valueHours, minHours = 0, disabled = false, onChangeHours }) => {
  const [text, setText] = useState(() => formatHoursToClock(valueHours));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(formatHoursToClock(valueHours));
    }
  }, [valueHours, focused]);

  return (
    <input
      id={id}
      type="text"
      inputMode="numeric"
      disabled={disabled}
      value={text}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        const next = e.target.value;
        setText(next);
        const parsed = parseClockToHours(next, { minHours });
        if (parsed !== null) {
          onChangeHours(parsed);
        }
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = parseClockToHours(text, { minHours });
        if (parsed !== null) {
          onChangeHours(parsed);
          setText(formatHoursToClock(parsed));
        } else {
          setText(formatHoursToClock(valueHours));
        }
      }}
      placeholder="0:00"
      className={`${CONTROL_CLS} font-mono disabled:bg-slate-100 disabled:text-slate-400 dark:disabled:bg-slate-900/60 dark:disabled:text-slate-500`}
    />
  );
};

const NumericField: React.FC<{
  id: string;
  value: number;
  step?: string | number;
  min?: number;
  max?: number;
  strictPositive?: boolean;
  integer?: boolean;
  onChangeNumber: (n: number) => void;
}> = ({
  id,
  value,
  step = 'any',
  min,
  max,
  strictPositive,
  integer,
  onChangeNumber,
}) => {
  const [text, setText] = useState(() => String(value));
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    if (!focused) {
      setText(String(value));
    }
  }, [value, focused]);

  return (
    <input
      id={id}
      type="number"
      step={step}
      min={min}
      max={max}
      value={text}
      onFocus={() => setFocused(true)}
      onChange={(e) => {
        const next = e.target.value;
        setText(next);
        const parsed = parseFiniteOpt(next, { min, max, strictPositive });
        if (parsed !== null) {
          onChangeNumber(integer ? Math.round(parsed) : parsed);
        }
      }}
      onBlur={() => {
        setFocused(false);
        const parsed = parseFiniteOpt(text, { min, max, strictPositive });
        if (parsed !== null) {
          const finalVal = integer ? Math.round(parsed) : parsed;
          onChangeNumber(finalVal);
          setText(String(finalVal));
        } else {
          setText(String(value));
        }
      }}
      className={`${CONTROL_CLS} font-mono`}
    />
  );
};

export const SimulationSettingsModal: React.FC<SimulationSettingsModalProps> = ({
  isOpen,
  lang = 'id',
  options,
  patterns,
  nodeIds = [],
  onClose,
  onSave,
}) => {
  const isEn = lang === 'en';
  const [draft, setDraft] = useState<SimulationOptions>(options);
  const [computeMode, setComputeMode] = useState<SimulationComputeMode>(() => getSavedComputeMode());
  const [activeSection, setActiveSection] = useState<SectionId>('general');
  const scrollPaneRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Partial<Record<SectionId, HTMLElement | null>>>({});
  const programmaticScrollUntilRef = useRef<number>(0);

  useEffect(() => {
    if (isOpen) {
      setDraft({
        ...options,
        pressureUnits: options.pressureUnits ?? (isSIUnits(options.flowUnits) ? 'm' : 'psi'),
        statusReport: options.statusReport ?? 'FULL',
        qualityTimestepHours: options.qualityTimestepHours ?? 5 / 60,
        ruleTimestepHours: options.ruleTimestepHours ?? 6 / 60,
        backflowAllowed: options.backflowAllowed ?? true,
        reportEnergy: options.reportEnergy ?? true,
      });
      setComputeMode(getSavedComputeMode());
      setActiveSection('general');
    }
  }, [options, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const setSectionRef = (id: SectionId) => (el: HTMLElement | null) => {
    sectionRefs.current[id] = el;
  };

  const scrollToSection = (id: SectionId) => {
    setActiveSection(id);
    const pane = scrollPaneRef.current;
    const target = sectionRefs.current[id];
    if (!pane || !target) return;

    programmaticScrollUntilRef.current = Date.now() + 1200;
    const paneTop = pane.getBoundingClientRect().top;
    const targetTop = target.getBoundingClientRect().top;
    const offset = pane.scrollTop + (targetTop - paneTop) - 16;
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    pane.scrollTo({ top: Math.max(0, offset), behavior: prefersReduced ? 'auto' : 'smooth' });
  };

  const handlePaneScroll = () => {
    if (Date.now() < programmaticScrollUntilRef.current) return;
    const pane = scrollPaneRef.current;
    if (!pane) return;

    if (pane.scrollTop + pane.clientHeight >= pane.scrollHeight - 12) {
      if (activeSection !== 'energy') {
        setActiveSection('energy');
      }
      return;
    }

    const paneTop = pane.getBoundingClientRect().top;
    let current: SectionId = 'general';
    for (const item of NAV_ITEMS) {
      const el = sectionRefs.current[item.id];
      if (!el) continue;
      const relTop = el.getBoundingClientRect().top - paneTop;
      if (relTop <= 96) {
        current = item.id;
      }
    }
    if (current !== activeSection) {
      setActiveSection(current);
    }
  };

  const isSinglePeriod = draft.durationHours <= 0;
  const derivedPressureUnits =
    draft.pressureUnits ?? (isSIUnits(draft.flowUnits) ? 'm' : 'psi');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Simulation settings' : 'Pengaturan simulasi'}
      className="ipn-modal-backdrop-enter fixed inset-0 z-[900] bg-slate-950/45 flex items-center justify-center p-2 sm:p-4"
    >
      <div className="ipn-modal-enter bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] w-full max-w-[740px] h-[min(90dvh,680px)] flex flex-col overflow-hidden text-xs">
        {/* Modal Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {isEn ? 'Simulation settings' : 'Pengaturan simulasi'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Tutup'}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Two-Column Body: Responsive Nav Strip/Sidebar + Scrollable Sections */}
        <div className="flex flex-col sm:flex-row flex-1 min-h-0 overflow-hidden">
          <nav
            aria-label={isEn ? 'Simulation settings sections' : 'Navigasi pengaturan simulasi'}
            className="w-full sm:w-44 md:w-48 shrink-0 py-2 sm:py-3 px-2 sm:px-2.5 border-b sm:border-b-0 sm:border-r border-slate-200/80 dark:border-slate-800 overflow-x-auto sm:overflow-y-auto flex sm:block gap-1 sm:gap-0 sm:space-y-0.5 bg-white dark:bg-slate-950/40"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  aria-current={isActive ? 'location' : undefined}
                  className={`sm:w-full whitespace-nowrap sm:whitespace-normal shrink-0 text-left py-1.5 text-xs transition-colors border-b-2 sm:border-b-0 sm:border-l-2 ${
                    item.indent ? 'px-2.5 sm:pl-6 sm:pr-2.5' : 'px-2.5 sm:pl-3 sm:pr-2.5'
                  } ${
                    isActive
                      ? 'border-[#0B6E8C] dark:border-cyan-400 bg-cyan-50/90 dark:bg-cyan-950/45 text-[#0B6E8C] dark:text-cyan-200 font-semibold rounded-t-md sm:rounded-t-none sm:rounded-r-md'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100 rounded-md'
                  }`}
                >
                  {isEn ? item.labelEn : item.labelId}
                </button>
              );
            })}
          </nav>

          {/* Right Scrollable Form */}
          <div
            ref={scrollPaneRef}
            onScroll={handlePaneScroll}
            data-testid="sim-settings-scroll-pane"
            className="flex-1 overflow-y-auto px-4 sm:px-6 pt-4 sm:pt-5 pb-48 sm:pb-64 space-y-6 bg-white dark:bg-slate-900"
          >
            {/* 1. UMUM / GENERAL */}
            <section ref={setSectionRef('general')} id="sim-sec-general" className="space-y-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isEn ? 'General' : 'Umum'}
              </h3>

              <SettingField
                id="sim-flow-units"
                title={isEn ? 'Flow units' : 'Unit aliran'}
                description={
                  isEn
                    ? 'Units in which flow rates are expressed across the network.'
                    : 'Satuan aliran di mana laju aliran dinyatakan.'
                }
              >
                <select
                  id="sim-flow-units"
                  value={draft.flowUnits}
                  onChange={(e) => {
                    const nextFlow = e.target.value as FlowUnits;
                    const nextIsSI = isSIUnits(nextFlow);
                    const nextPressure = nextIsSI
                      ? draft.pressureUnits === 'kPa'
                        ? 'kPa'
                        : 'm'
                      : 'psi';
                    setDraft({
                      ...draft,
                      flowUnits: nextFlow,
                      pressureUnits: nextPressure,
                    });
                  }}
                  className={CONTROL_CLS}
                >
                  {FLOW_UNIT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {isEn ? opt.labelEn : opt.labelId}
                    </option>
                  ))}
                </select>
              </SettingField>

              <SettingField
                id="sim-pressure-units"
                title={isEn ? 'Pressure units' : 'Unit tekanan'}
                description={
                  isEn
                    ? 'Determines the units in which node pressures are expressed.'
                    : 'Menentukan unit di mana tekanan dinyatakan.'
                }
              >
                <select
                  id="sim-pressure-units"
                  value={derivedPressureUnits}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      pressureUnits: e.target.value as 'm' | 'kPa' | 'psi',
                    })
                  }
                  className={CONTROL_CLS}
                >
                  <option value="m">{isEn ? 'Meters (m)' : 'Meter (m)'}</option>
                  <option value="kPa">Kilopascal (kPa)</option>
                  <option value="psi">PSI (psi)</option>
                </select>
              </SettingField>

              <SettingField
                id="sim-compute-mode"
                title={isEn ? 'Simulation compute engine' : 'Mesin komputasi simulasi'}
                description={
                  isEn
                    ? `Choose local Web Worker execution or automatic offloading to /api/simulate for networks with >= ${AUTO_SERVER_OFFLOAD_ASSET_THRESHOLD.toLocaleString()} assets (auto-falls back offline).`
                    : `Pilih eksekusi Web Worker lokal atau pengalihan otomatis ke /api/simulate untuk jaringan >= ${AUTO_SERVER_OFFLOAD_ASSET_THRESHOLD.toLocaleString()} aset (otomatis kembali ke lokal saat offline).`
                }
              >
                <select
                  id="sim-compute-mode"
                  value={computeMode}
                  onChange={(e) => setComputeMode(e.target.value as SimulationComputeMode)}
                  className={CONTROL_CLS}
                >
                  <option value="auto">
                    {isEn
                      ? `Auto (Local, Server if >= ${AUTO_SERVER_OFFLOAD_ASSET_THRESHOLD.toLocaleString()} assets)`
                      : `Otomatis (Lokal, Server jika >= ${AUTO_SERVER_OFFLOAD_ASSET_THRESHOLD.toLocaleString()} aset)`}
                  </option>
                  <option value="local">
                    {isEn ? 'Local Web Worker (Offline-first)' : 'Web Worker Lokal (Utamakan Offline)'}
                  </option>
                  <option value="server">
                    {isEn ? 'Server-Side (/api/simulate with fallback)' : 'Server-Side (/api/simulate + cadangan lokal)'}
                  </option>
                </select>
              </SettingField>

              <SettingField
                id="sim-headloss-formula"
                title={isEn ? 'Headloss formula' : 'Formula kehilangan head'}
                description={
                  isEn
                    ? 'Selects the formula used to compute headloss for flow through a pipe.'
                    : 'Memilih formula yang digunakan untuk menghitung kehilangan head untuk aliran melalui pipa.'
                }
              >
                <select
                  id="sim-headloss-formula"
                  value={draft.headlossFormula}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      headlossFormula: e.target.value as HeadlossFormula,
                    })
                  }
                  className={CONTROL_CLS}
                >
                  <option value="H-W">Hazen-Williams (H-W)</option>
                  <option value="D-W">Darcy-Weisbach (D-W)</option>
                  <option value="C-M">Chezy-Manning (C-M)</option>
                </select>
              </SettingField>

              <SettingField
                id="sim-status-report"
                title={isEn ? 'Status report' : 'Laporan status'}
                description={
                  isEn
                    ? 'Determines whether a hydraulic status report is generated. YES lists status changes per timestep; FULL also includes convergence error info.'
                    : 'Menentukan apakah laporan status hidrolik harus dibuat. Jika Ya dipilih, laporan akan menampilkan semua komponen jaringan yang merubah status selama setiap langkah waktu simulasi. Jika Penuh dipilih, maka laporan status juga akan berisi informasi kesalahan konvergensi dari setiap analisis hidrolik.'
                }
              >
                <select
                  id="sim-status-report"
                  value={draft.statusReport ?? 'FULL'}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      statusReport: e.target.value as 'NO' | 'YES' | 'FULL',
                    })
                  }
                  className={CONTROL_CLS}
                >
                  <option value="NO">{isEn ? 'No' : 'Tidak'}</option>
                  <option value="YES">{isEn ? 'Yes' : 'Ya'}</option>
                  <option value="FULL">{isEn ? 'Full' : 'Penuh'}</option>
                </select>
              </SettingField>
            </section>

            <hr className="border-slate-200 dark:border-slate-800" />

            {/* 2. WAKTU / TIMES */}
            <section ref={setSectionRef('times')} id="sim-sec-times" className="space-y-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isEn ? 'Times' : 'Waktu'}
              </h3>

              <SettingField
                id="sim-time-mode"
                title={isEn ? 'Time analysis mode' : 'Mode analisis waktu'}
                description={
                  isEn
                    ? 'Select Single period (steady state) or Extended period simulation (EPS).'
                    : 'Pilih simulasi periode tetap (steady state) atau periode diperpanjang (EPS).'
                }
              >
                <select
                  id="sim-time-mode"
                  value={isSinglePeriod ? 'single' : 'eps'}
                  onChange={(e) => {
                    const mode = e.target.value;
                    setDraft({
                      ...draft,
                      durationHours:
                        mode === 'single'
                          ? 0
                          : draft.durationHours > 0
                            ? draft.durationHours
                            : 24,
                    });
                  }}
                  className={CONTROL_CLS}
                >
                  <option value="single">
                    {isEn ? 'Single period' : 'Periode tetap'}
                  </option>
                  <option value="eps">
                    {isEn ? 'Extended period' : 'Periode diperpanjang'}
                  </option>
                </select>
              </SettingField>

              <SettingField
                id="sim-total-duration"
                title={isEn ? 'Total duration' : 'Total durasi'}
                description={
                  isEn
                    ? 'Duration of the simulation (HH:MM). Set to 0:00 for a single period analysis.'
                    : 'Durasi simulasi (jam:menit). Atur ke 0:00 untuk analisis periode tetap.'
                }
              >
                <ClockDurationField
                  id="sim-total-duration"
                  valueHours={draft.durationHours}
                  minHours={0}
                  onChangeHours={(h) => setDraft({ ...draft, durationHours: h })}
                />
              </SettingField>

              <SettingField
                id="sim-hydraulic-timestep"
                title={isEn ? 'Hydraulic timestep' : 'Langkah waktu hidrolik'}
                description={
                  isEn
                    ? 'Time interval between new evaluations of network hydraulics. Reduced automatically if greater than pattern or report timestep.'
                    : 'Jeda waktu antara evaluasi baru dari jaringan hidrolik. Jika lebih besar dari langkah waktu pola atau laporan, maka akan secara otomatis dikurangi.'
                }
              >
                <ClockDurationField
                  id="sim-hydraulic-timestep"
                  valueHours={draft.hydraulicTimestepHours}
                  minHours={1 / 60}
                  onChangeHours={(h) =>
                    setDraft({ ...draft, hydraulicTimestepHours: h })
                  }
                />
              </SettingField>

              <SettingField
                id="sim-report-timestep"
                title={isEn ? 'Report timestep' : 'Langkah waktu pelaporan'}
                description={
                  isEn
                    ? 'Interval of time at which simulation results are reported.'
                    : 'Interval waktu di mana hasil laporan ditampilkan.'
                }
              >
                <ClockDurationField
                  id="sim-report-timestep"
                  valueHours={draft.reportTimestepHours ?? draft.hydraulicTimestepHours}
                  minHours={1 / 60}
                  onChangeHours={(h) =>
                    setDraft({ ...draft, reportTimestepHours: h })
                  }
                />
              </SettingField>

              <SettingField
                id="sim-pattern-timestep"
                title={isEn ? 'Pattern timestep' : 'Langkah waktu pola'}
                description={
                  isEn
                    ? 'Time interval used for changes in all time patterns.'
                    : 'Interval waktu untuk perubahan di semua pola waktu.'
                }
              >
                <ClockDurationField
                  id="sim-pattern-timestep"
                  valueHours={draft.patternTimestepHours}
                  minHours={1 / 60}
                  onChangeHours={(h) =>
                    setDraft({ ...draft, patternTimestepHours: h })
                  }
                />
              </SettingField>

              <SettingField
                id="sim-quality-timestep"
                title={isEn ? 'Quality timestep' : 'Langkah waktu kualitas'}
                description={
                  isEn
                    ? 'Timestep used to track water quality changes throughout the network. Typically about 1/10 of the hydraulic timestep.'
                    : 'Langkah waktu yang digunakan untuk melacak perubahan kualitas air di seluruh jaringan. Bertujuan antara 1/10 dari langkah waktu hidrolik.'
                }
              >
                <ClockDurationField
                  id="sim-quality-timestep"
                  valueHours={draft.qualityTimestepHours ?? 5 / 60}
                  minHours={1 / 60}
                  onChangeHours={(h) =>
                    setDraft({ ...draft, qualityTimestepHours: h })
                  }
                />
              </SettingField>

              <SettingField
                id="sim-rule-timestep"
                title={isEn ? 'Rule timestep' : 'Langkah waktu aturan'}
                description={
                  isEn
                    ? 'Timestep used to check for status changes in rule-based controls. Should be roughly 1/10 of the hydraulic timestep.'
                    : 'Langkah waktu yang digunakan untuk memeriksa perubahan status pada kontrol berbasis aturan. Harus antara 1/10 dari langkah waktu hidrolik.'
                }
              >
                <ClockDurationField
                  id="sim-rule-timestep"
                  valueHours={draft.ruleTimestepHours ?? 6 / 60}
                  minHours={1 / 60}
                  onChangeHours={(h) =>
                    setDraft({ ...draft, ruleTimestepHours: h })
                  }
                />
              </SettingField>

              <SettingField
                id="sim-report-start"
                title={isEn ? 'Report start' : 'Waktu mulai laporan'}
                description={
                  isEn
                    ? 'Elapsed simulation time at which reporting of results begins.'
                    : 'Waktu simulasi di mana pelaporan hasil mulai dicatat.'
                }
              >
                <ClockDurationField
                  id="sim-report-start"
                  valueHours={draft.reportStartHours ?? 0}
                  minHours={0}
                  onChangeHours={(h) =>
                    setDraft({ ...draft, reportStartHours: h })
                  }
                />
              </SettingField>

              <SettingField
                id="sim-start-clocktime"
                title={isEn ? 'Start clocktime' : 'Waktu mulai'}
                description={
                  isEn
                    ? 'Time of day at which the simulation begins (e.g., 12:00 AM).'
                    : 'Waktu jam dimulainya simulasi (misalnya 12:00 AM).'
                }
              >
                <input
                  id="sim-start-clocktime"
                  type="text"
                  value={draft.startClockTime || '12:00 AM'}
                  onChange={(e) =>
                    setDraft({ ...draft, startClockTime: e.target.value })
                  }
                  placeholder="12:00 AM"
                  className={`${CONTROL_CLS} font-mono`}
                />
              </SettingField>
            </section>

            <hr className="border-slate-200 dark:border-slate-800" />

            {/* 3. KEBUTUHAN / DEMANDS */}
            <section ref={setSectionRef('demands')} id="sim-sec-demands" className="space-y-5">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isEn ? 'Demands' : 'Kebutuhan'}
              </h3>

              <div ref={setSectionRef('demands-calc')} id="sim-sec-demands-calc" className="space-y-4">
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Calculation' : 'Perhitungan'}
                </h4>

                <SettingField
                  id="sim-demand-multiplier"
                  title={isEn ? 'Global demand multiplier' : 'Pengali kebutuhan global'}
                  description={
                    isEn
                      ? 'Global factor applied to all baseline demands across all categories and nodes to scale total demand.'
                      : 'Faktor pengali global untuk semua kebutuhan dasar dari semua kategori kebutuhan di semua simpul. Berguna untuk menyesuaikan besaran skenario intensitas kebutuhan.'
                  }
                >
                  <NumericField
                    id="sim-demand-multiplier"
                    value={draft.demandMultiplier}
                    step="0.05"
                    min={0}
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, demandMultiplier: n })
                    }
                  />
                </SettingField>

                <SettingField
                  id="sim-demand-model"
                  title={isEn ? 'Demand model' : 'Model kebutuhan'}
                  description={
                    isEn
                      ? 'Whether Demand-Driven (DDA) or Pressure-Driven (PDA) analysis is used. In PDA, actual delivered demand depends on pressure between minimum and required pressure.'
                      : 'Apakah analisis hidrolik berbasis kebutuhan (DDA) atau analisis berbasis tekanan (PDA) yang digunakan. Pada PDA, keluaran kebutuhan di simpul berkurang di antara dua nilai tekanan sebagai fungsi pangkat tekanan.'
                  }
                >
                  <select
                    id="sim-demand-model"
                    value={draft.demandModel || 'DDA'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        demandModel: e.target.value as 'DDA' | 'PDA',
                      })
                    }
                    className={CONTROL_CLS}
                  >
                    <option value="DDA">
                      {isEn
                        ? 'DDA: Demand Driven Analysis'
                        : 'DDA: Analisis Berbasis Kebutuhan'}
                    </option>
                    <option value="PDA">
                      {isEn
                        ? 'PDA: Pressure Driven Analysis'
                        : 'PDA: Analisis Berbasis Tekanan'}
                    </option>
                  </select>
                </SettingField>

                <SettingField
                  id="sim-min-pressure"
                  title={isEn ? 'Minimum pressure' : 'Tekanan minimum'}
                  description={
                    isEn
                      ? 'Pressure below which no demand can be supplied in a pressure-driven analysis.'
                      : 'Tekanan di bawah mana tidak ada kebutuhan yang dapat dipenuhi dalam analisis tekanan.'
                  }
                >
                  <NumericField
                    id="sim-min-pressure"
                    value={draft.minimumPressure ?? 0}
                    step="0.5"
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, minimumPressure: n })
                    }
                  />
                </SettingField>

                <SettingField
                  id="sim-required-pressure"
                  title={isEn ? 'Required pressure' : 'Tekanan yang diperlukan'}
                  description={
                    isEn
                      ? 'Pressure required to supply full node demand in a pressure-driven analysis. Must be at least 0.1 higher than minimum pressure.'
                      : 'Tekanan yang diperlukan untuk memenuhi kebutuhan penuh simpul dalam analisis tekanan. Harus setidaknya 0,1 lebih tinggi dari tekanan minimum.'
                  }
                >
                  <NumericField
                    id="sim-required-pressure"
                    value={draft.requiredPressure ?? 10}
                    step="0.5"
                    min={0}
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, requiredPressure: n })
                    }
                  />
                </SettingField>

                <SettingField
                  id="sim-pressure-exponent"
                  title={isEn ? 'Pressure exponent' : 'Eksponen tekanan'}
                  description={
                    isEn
                      ? 'Exponent used to compute supplied demand as a function of pressure in PDA.'
                      : 'Eksponen yang digunakan untuk menghitung kebutuhan yang disediakan untuk tekanan dalam analisis berbasis tekanan.'
                  }
                >
                  <NumericField
                    id="sim-pressure-exponent"
                    value={draft.pressureExponent ?? 0.5}
                    step="0.05"
                    min={0}
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, pressureExponent: n })
                    }
                  />
                </SettingField>
              </div>

              <div ref={setSectionRef('demands-emitters')} id="sim-sec-demands-emitters" className="space-y-4 pt-2">
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Emitters' : 'Emitor'}
                </h4>

                <SettingField
                  id="sim-emitter-exponent"
                  title={isEn ? 'Emitter exponent' : 'Eksponen emitor'}
                  description={
                    isEn
                      ? 'Power to which junction pressure is raised when computing flow leaving through an emitter.'
                      : 'Pangkat di mana tekanan pada sambungan dinaikkan saat menghitung aliran yang keluar dari emitor.'
                  }
                >
                  <NumericField
                    id="sim-emitter-exponent"
                    value={draft.emitterExponent ?? 0.5}
                    step="0.05"
                    min={0}
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, emitterExponent: n })
                    }
                  />
                </SettingField>

                <SettingField
                  id="sim-backflow-allowed"
                  title={isEn ? 'Backflow allowed' : 'Arus balik diizinkan'}
                  description={
                    isEn
                      ? 'Determines whether reverse flow through emitters (into the network) is allowed.'
                      : 'Menentukan apakah arus balik melalui emitor (yaitu aliran masuk ke jaringan) diperbolehkan.'
                  }
                >
                  <select
                    id="sim-backflow-allowed"
                    value={draft.backflowAllowed === false ? 'NO' : 'YES'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        backflowAllowed: e.target.value === 'YES',
                      })
                    }
                    className={CONTROL_CLS}
                  >
                    <option value="YES">{isEn ? 'Yes' : 'Ya'}</option>
                    <option value="NO">{isEn ? 'No' : 'Tidak'}</option>
                  </select>
                </SettingField>
              </div>
            </section>

            <hr className="border-slate-200 dark:border-slate-800" />

            {/* 4. HIDRAULIKA / HYDRAULICS */}
            <section ref={setSectionRef('hydraulics')} id="sim-sec-hydraulics" className="space-y-5">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isEn ? 'Hydraulics' : 'Hidraulika'}
              </h3>

              <div
                ref={setSectionRef('hydraulics-convergence')}
                id="sim-sec-hydraulics-convergence"
                className="space-y-4"
              >
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Convergence' : 'Konvergensi'}
                </h4>

                <SettingField
                  id="sim-trials"
                  title={isEn ? 'Maximum trials' : 'Percobaan maksimum'}
                  description={
                    isEn
                      ? 'Maximum number of iterations used to solve network hydraulics at each hydraulic timestep.'
                      : 'Jumlah maksimum percobaan yang digunakan untuk menyelesaikan hidraulika jaringan pada setiap langkah waktu analisis hidrolik.'
                  }
                >
                  <NumericField
                    id="sim-trials"
                    value={draft.trials}
                    step="1"
                    min={1}
                    integer
                    onChangeNumber={(n) => setDraft({ ...draft, trials: n })}
                  />
                </SettingField>

                <SettingField
                  id="sim-accuracy"
                  title={isEn ? 'Accuracy' : 'Akurasi'}
                  description={
                    isEn
                      ? 'Convergence criterion terminating iterations when the sum of flow changes divided by total link flow falls below this value.'
                      : 'Kriteria konvergensi yang menentukan kapan solusi hidrolik telah tercapai. Percobaan berakhir ketika jumlah perubahan aliran di semua tautan dibagi dengan jumlah aliran total kurang dari nilai akurasi.'
                  }
                >
                  <NumericField
                    id="sim-accuracy"
                    value={draft.accuracy}
                    step="0.0001"
                    min={0.000001}
                    strictPositive
                    onChangeNumber={(n) => setDraft({ ...draft, accuracy: n })}
                  />
                </SettingField>

                <SettingField
                  id="sim-unbalanced"
                  title={isEn ? 'If unbalanced' : 'Jika tidak seimbang'}
                  description={
                    isEn
                      ? 'Action taken if a hydraulic solution is not reached within maximum trials. Stop halts analysis; Continue proceeds with extra iterations.'
                      : 'Tindakan yang harus diambil jika solusi hidrolik tidak tercapai dalam jumlah percobaan maksimum. Hentikan akan menghentikan simulasi pada titik ini dalam analisis. Lanjutkan memungkinkan simulasi berlanjut dengan peringatan.'
                  }
                >
                  <select
                    id="sim-unbalanced"
                    value={draft.unbalanced || 'CONTINUE'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        unbalanced: e.target.value as 'STOP' | 'CONTINUE',
                      })
                    }
                    className={CONTROL_CLS}
                  >
                    <option value="CONTINUE">
                      {isEn ? 'Continue' : 'Lanjutkan'}
                    </option>
                    <option value="STOP">{isEn ? 'Stop' : 'Hentikan'}</option>
                  </select>
                </SettingField>

                <SettingField
                  id="sim-extra-trials"
                  title={isEn ? 'Extra iterations' : 'Iterasi tambahan'}
                  description={
                    isEn
                      ? 'Extra trials allowed to reach convergence when Continue is selected, with link statuses held fixed.'
                      : 'Jumlah percobaan tambahan yang diberikan untuk mencapai konvergensi jika opsi Lanjutkan Jika Tidak Seimbang dipilih. Selama iterasi tambahan ini, tautan dengan status tetap dibiarkan terkunci untuk membantu jaringan menemukan keseimbangan.'
                  }
                >
                  <NumericField
                    id="sim-extra-trials"
                    value={draft.extraTrials ?? 10}
                    step="1"
                    min={0}
                    integer
                    onChangeNumber={(n) => setDraft({ ...draft, extraTrials: n })}
                  />
                </SettingField>

                <SettingField
                  id="sim-max-head-error"
                  title={isEn ? 'Max head error' : 'Kesalahan head maks'}
                  description={
                    isEn
                      ? 'Optional convergence check limiting the maximum difference between computed headloss and equation value on any link. Set 0 to disable.'
                      : 'Nilai ambang batas opsional yang melengkapi pengujian Akurasi standar. Ini menetapkan perbedaan maksimum yang diizinkan antara kehilangan head yang dihitung dan nilai aktual di setiap tautan. Setel ke 0 untuk menonaktifkan.'
                  }
                >
                  <NumericField
                    id="sim-max-head-error"
                    value={draft.maxHeadError ?? 0}
                    step="0.001"
                    min={0}
                    onChangeNumber={(n) => setDraft({ ...draft, maxHeadError: n })}
                  />
                </SettingField>

                <SettingField
                  id="sim-max-flow-change"
                  title={isEn ? 'Max flow change' : 'Perubahan aliran maks'}
                  description={
                    isEn
                      ? 'Optional threshold specifying the largest flow change allowed for any element during convergence iterations. Set 0 to disable.'
                      : 'Nilai ambang batas opsional yang melengkapi pengujian Akurasi standar. Ini menentukan aliran perubahan terbesar yang diizinkan untuk setiap elemen selama iterasi konvergensi. Setel ke 0 untuk menonaktifkan.'
                  }
                >
                  <NumericField
                    id="sim-max-flow-change"
                    value={draft.maxFlowChange ?? 0}
                    step="0.001"
                    min={0}
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, maxFlowChange: n })
                    }
                  />
                </SettingField>
              </div>

              <div
                ref={setSectionRef('hydraulics-controls')}
                id="sim-sec-hydraulics-controls"
                className="space-y-4 pt-2"
              >
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Controls' : 'Kontrol Operasi'}
                </h4>

                <SettingField
                  id="sim-check-freq"
                  title={
                    isEn
                      ? 'Status check frequency'
                      : 'Frekuensi pemeriksaan status'
                  }
                  description={
                    isEn
                      ? 'Number of solution trials between status updates on pumps, check valves, flow control valves, and controlled pipes.'
                      : 'Ini menetapkan jumlah percobaan solusi yang berjalan antara pembaruan status pada pompa, katup periksa (CV), katup kontrol aliran, dan pipa dengan kontrol.'
                  }
                >
                  <NumericField
                    id="sim-check-freq"
                    value={draft.statusCheckFreq ?? 2}
                    step="1"
                    min={1}
                    integer
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, statusCheckFreq: n })
                    }
                  />
                </SettingField>

                <SettingField
                  id="sim-max-check"
                  title={
                    isEn
                      ? 'Maximum status checks'
                      : 'Pemeriksaan status maks'
                  }
                  description={
                    isEn
                      ? 'Number of solution trials after which valve/pump status checks stop and statuses remain locked.'
                      : 'Ini adalah jumlah percobaan solusi setelah itu pemeriksaan status katup/pompa dihentikan dan status kontrol dikunci untuk sisa percobaan.'
                  }
                >
                  <NumericField
                    id="sim-max-check"
                    value={draft.maxStatusCheck ?? 10}
                    step="1"
                    min={1}
                    integer
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, maxStatusCheck: n })
                    }
                  />
                </SettingField>

                <SettingField
                  id="sim-damping-limit"
                  title={isEn ? 'Damping limit' : 'Batas redaman'}
                  description={
                    isEn
                      ? 'Accuracy threshold at which solution damping and PRV/PSV status checks begin (limits link flow changes to 60%).'
                      : 'Ambang batas akurasi di mana relaksasi solusi dan pemeriksaan status katup PRV dan PSV harus dimulai. Relaksasi membatasi perubahan aliran pada tautan ke 60% dari apa yang seharusnya terjadi pada percobaan di masa depan.'
                  }
                >
                  <NumericField
                    id="sim-damping-limit"
                    value={draft.dampingLimit ?? 0}
                    step="0.01"
                    min={0}
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, dampingLimit: n })
                    }
                  />
                </SettingField>
              </div>

              <div
                ref={setSectionRef('hydraulics-fluid')}
                id="sim-sec-hydraulics-fluid"
                className="space-y-4 pt-2"
              >
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Fluid properties' : 'Properti Fluida'}
                </h4>

                <SettingField
                  id="sim-viscosity"
                  title={isEn ? 'Relative viscosity' : 'Viskositas relatif'}
                  description={
                    isEn
                      ? 'Kinematic viscosity of the fluid relative to water at 20 deg. C (1.0 centistoke).'
                      : 'Viskositas kinematik fluida terhadap air pada 20 derajat C (1,0 centistoke).'
                  }
                >
                  <NumericField
                    id="sim-viscosity"
                    value={draft.viscosity}
                    step="0.05"
                    min={0.01}
                    strictPositive
                    onChangeNumber={(n) => setDraft({ ...draft, viscosity: n })}
                  />
                </SettingField>

                <SettingField
                  id="sim-specific-gravity"
                  title={isEn ? 'Specific gravity' : 'Berat jenis'}
                  description={
                    isEn
                      ? 'Ratio of the density of the modeled fluid to water at 4 deg. C.'
                      : 'Rasio kerapatan fluida yang dimodelkan terhadap air pada 4 deg. C.'
                  }
                >
                  <NumericField
                    id="sim-specific-gravity"
                    value={draft.specificGravity}
                    step="0.01"
                    min={0.01}
                    strictPositive
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, specificGravity: n })
                    }
                  />
                </SettingField>
              </div>
            </section>

            <hr className="border-slate-200 dark:border-slate-800" />

            {/* 5. KUALITAS AIR / WATER QUALITY */}
            <section ref={setSectionRef('quality')} id="sim-sec-quality" className="space-y-5">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isEn ? 'Water quality' : 'Kualitas air'}
              </h3>

              <div
                ref={setSectionRef('quality-analysis')}
                id="sim-sec-quality-analysis"
                className="space-y-4"
              >
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Analysis' : 'Analisis'}
                </h4>

                <SettingField
                  id="sim-quality-type"
                  title={isEn ? 'Analysis' : 'Analisis'}
                  description={
                    isEn
                      ? 'Type of water quality analysis to run: None, Chemical constituent tracking, Water Age, or Source Trace.'
                      : 'Jenis parameter kualitas air yang dianalisis. Pilihan meliputi: Tidak ada (tidak ada simulasi kualitas air), Kimia (pelacakan zat kimia), Usia air (waktu air dalam jaringan), dan Jejak (persentase air dari simpul sumber).'
                  }
                >
                  <select
                    id="sim-quality-type"
                    value={draft.qualityType}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        qualityType: e.target.value as
                          | 'NONE'
                          | 'AGE'
                          | 'CHEMICAL'
                          | 'TRACE',
                      })
                    }
                    className={CONTROL_CLS}
                  >
                    <option value="NONE">{isEn ? 'None' : 'Tidak ada'}</option>
                    <option value="CHEMICAL">
                      {isEn ? 'Chemical' : 'Kimia'}
                    </option>
                    <option value="AGE">
                      {isEn ? 'Water age' : 'Usia air'}
                    </option>
                    <option value="TRACE">{isEn ? 'Trace' : 'Jejak'}</option>
                  </select>
                </SettingField>

                <SettingField
                  id="sim-chemical-name"
                  title={isEn ? 'Chemical name' : 'Nama bahan kimia'}
                  description={
                    isEn
                      ? 'Name of the chemical or dissolved constituent being modeled (for Chemical analysis).'
                      : 'Nama bahan kimia atau konstituen terlarut yang dimodelkan (untuk analisis Kimia).'
                  }
                >
                  <input
                    id="sim-chemical-name"
                    type="text"
                    value={draft.chemicalName}
                    onChange={(e) =>
                      setDraft({ ...draft, chemicalName: e.target.value })
                    }
                    placeholder="Chlorine"
                    className={CONTROL_CLS}
                  />
                </SettingField>

                <SettingField
                  id="sim-mass-units"
                  title={isEn ? 'Mass units' : 'Satuan massa'}
                  description={
                    isEn
                      ? 'Mass units used to report chemical concentration (mg/L or ug/L).'
                      : 'Satuan massa yang digunakan untuk melaporkan konsentrasi. Pilihan umum: mg/L atau ug/L.'
                  }
                >
                  <select
                    id="sim-mass-units"
                    value={draft.massUnits || 'mg/L'}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        massUnits: e.target.value as 'mg/L' | 'ug/L',
                      })
                    }
                    className={CONTROL_CLS}
                  >
                    <option value="mg/L">mg/L</option>
                    <option value="ug/L">ug/L</option>
                  </select>
                </SettingField>

                <SettingField
                  id="sim-trace-node"
                  title={isEn ? 'Source node ID' : 'ID simpul sumber'}
                  description={
                    isEn
                      ? 'ID label of the source node being traced (applies only to Trace analysis).'
                      : 'Label ID simpul yang dilacak asalnya (hanya berlaku untuk analisis Jejak).'
                  }
                >
                  <input
                    id="sim-trace-node"
                    type="text"
                    list="sim-trace-node-options"
                    value={draft.traceNodeId || ''}
                    onChange={(e) =>
                      setDraft({ ...draft, traceNodeId: e.target.value })
                    }
                    placeholder={isEn ? 'e.g. R-1' : 'cth. R-1'}
                    className={`${CONTROL_CLS} font-mono`}
                  />
                  {nodeIds.length > 0 && (
                    <datalist id="sim-trace-node-options">
                      {nodeIds.map((nid) => (
                        <option key={nid} value={nid} />
                      ))}
                    </datalist>
                  )}
                </SettingField>

                <SettingField
                  id="sim-quality-tolerance"
                  title={isEn ? 'Tolerance' : 'Toleransi'}
                  description={
                    isEn
                      ? 'Smallest difference in water quality that causes water parcels to be considered distinct during advection.'
                      : 'Perbedaan kualitas terkecil yang akan menyebabkan paket kualitas air dianggap berbeda saat melacak adveksi.'
                  }
                >
                  <NumericField
                    id="sim-quality-tolerance"
                    value={draft.qualityTolerance ?? 0.01}
                    step="0.005"
                    min={0.0001}
                    strictPositive
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, qualityTolerance: n })
                    }
                  />
                </SettingField>
              </div>

              <div
                ref={setSectionRef('quality-reactions')}
                id="sim-sec-quality-reactions"
                className="space-y-4 pt-2"
              >
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Reaction constants' : 'Konstanta reaksi'}
                </h4>

                <SettingField
                  id="sim-bulk-order"
                  title={isEn ? 'Bulk reaction order' : 'Urutan reaksi massal'}
                  description={
                    isEn
                      ? 'Reaction order used to compute bulk flow reaction rates. Default is 1 (first-order).'
                      : 'Menentukan order reaksi yang digunakan saat menghitung laju reaksi aliran utama (bulk). Default 1 untuk order pertama.'
                  }
                >
                  <NumericField
                    id="sim-bulk-order"
                    value={draft.bulkOrder ?? 1}
                    step="1"
                    onChangeNumber={(n) => setDraft({ ...draft, bulkOrder: n })}
                  />
                </SettingField>

                <SettingField
                  id="sim-wall-order"
                  title={isEn ? 'Wall reaction order' : 'Urutan reaksi dinding'}
                  description={
                    isEn
                      ? 'Specifies whether pipe wall reactions are first-order (1) or zero-order (0).'
                      : 'Menentukan apakah reaksi dinding adalah order pertama (1) atau order nol (0).'
                  }
                >
                  <NumericField
                    id="sim-wall-order"
                    value={draft.wallOrder ?? 1}
                    step="1"
                    min={0}
                    max={1}
                    onChangeNumber={(n) => setDraft({ ...draft, wallOrder: n })}
                  />
                </SettingField>

                <SettingField
                  id="sim-tank-order"
                  title={isEn ? 'Tank reaction order' : 'Urutan reaksi tangki'}
                  description={
                    isEn
                      ? 'Reaction order used across all storage tanks in the network. Default is 1.'
                      : 'Order reaksi yang digunakan untuk semua tangki dalam jaringan. Default 1.'
                  }
                >
                  <NumericField
                    id="sim-tank-order"
                    value={draft.tankOrder ?? 1}
                    step="1"
                    onChangeNumber={(n) => setDraft({ ...draft, tankOrder: n })}
                  />
                </SettingField>

                <SettingField
                  id="sim-global-bulk"
                  title={
                    isEn ? 'Global bulk coefficient' : 'Koefisien massal global'
                  }
                  description={
                    isEn
                      ? 'Default bulk reaction rate coefficient for all pipes (positive for growth, negative for decay, 0 for no reaction).'
                      : 'Koefisien laju reaksi massal default untuk semua pipa. Nilai positif untuk pertumbuhan, negatif untuk peluruhan, 0 untuk tidak ada reaksi.'
                  }
                >
                  <NumericField
                    id="sim-global-bulk"
                    value={draft.defaultBulkCoeff}
                    step="0.05"
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, defaultBulkCoeff: n })
                    }
                  />
                </SettingField>

                <SettingField
                  id="sim-global-wall"
                  title={
                    isEn
                      ? 'Global wall coefficient'
                      : 'Koefisien dinding global'
                  }
                  description={
                    isEn
                      ? 'Default pipe wall reaction rate coefficient for all pipes (positive for growth, negative for decay, 0 for no reaction).'
                      : 'Koefisien laju reaksi dinding default untuk semua pipa. Nilai positif untuk pertumbuhan, negatif untuk peluruhan, 0 untuk tidak ada reaksi.'
                  }
                >
                  <NumericField
                    id="sim-global-wall"
                    value={draft.defaultWallCoeff}
                    step="0.05"
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, defaultWallCoeff: n })
                    }
                  />
                </SettingField>
              </div>

              <div
                ref={setSectionRef('quality-wall')}
                id="sim-sec-quality-wall"
                className="space-y-4 pt-2"
              >
                <h4 className="text-xs font-bold text-slate-800 dark:text-slate-200">
                  {isEn ? 'Wall interactions' : 'Interaksi dinding'}
                </h4>

                <SettingField
                  id="sim-limiting-potential"
                  title={isEn ? 'Limiting potential' : 'Potensi pembatas'}
                  description={
                    isEn
                      ? 'Maximum or minimum concentration limit for pipe wall reactions.'
                      : 'Menentukan batas konsentrasi maksimum atau minimum untuk reaksi dinding pipa.'
                  }
                >
                  <NumericField
                    id="sim-limiting-potential"
                    value={draft.limitingPotential ?? 0}
                    step="0.1"
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, limitingPotential: n })
                    }
                  />
                </SettingField>

                <SettingField
                  id="sim-roughness-correlation"
                  title={
                    isEn ? 'Roughness correlation' : 'Korelasi kekasaran'
                  }
                  description={
                    isEn
                      ? 'Factor relating global wall reaction coefficients to pipe roughness. Set 0 to ignore roughness correlation.'
                      : 'Faktor yang digunakan untuk menyesuaikan Koefisien Dinding Global berdasarkan kekasaran pipa. Atur ke 0 jika tidak mengaitkan reaksi dinding dengan kekasaran pipa.'
                  }
                >
                  <NumericField
                    id="sim-roughness-correlation"
                    value={draft.roughnessCorrelation ?? 0}
                    step="0.1"
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, roughnessCorrelation: n })
                    }
                  />
                </SettingField>

                <SettingField
                  id="sim-diffusivity"
                  title={isEn ? 'Diffusivity' : 'Difusivitas'}
                  description={
                    isEn
                      ? 'Ratio of molecular diffusivity of the modeled chemical to that of chlorine at 20 deg. C. Default is 1.'
                      : 'Rasio difusivitas molekuler bahan kimia yang dimodelkan terhadap klorin pada 20 deg. C. Default 1.'
                  }
                >
                  <NumericField
                    id="sim-diffusivity"
                    value={draft.diffusivity ?? 1}
                    step="0.1"
                    min={0}
                    onChangeNumber={(n) =>
                      setDraft({ ...draft, diffusivity: n })
                    }
                  />
                </SettingField>
              </div>
            </section>

            <hr className="border-slate-200 dark:border-slate-800" />

            {/* 6. ENERGI / ENERGY */}
            <section ref={setSectionRef('energy')} id="sim-sec-energy" className="space-y-4 pb-2">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                {isEn ? 'Energy' : 'Energi'}
              </h3>

              <SettingField
                id="sim-report-energy"
                title={
                  isEn
                    ? 'Energy usage report'
                    : 'Laporan penggunaan energi'
                }
                description={
                  isEn
                    ? 'Whether to include a summary report of energy usage and cost for each pump.'
                    : 'Apakah laporan ringkasan penggunaan energi dan biaya untuk setiap pompa harus disertakan.'
                }
              >
                <select
                  id="sim-report-energy"
                  value={draft.reportEnergy === false ? 'NO' : 'YES'}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      reportEnergy: e.target.value === 'YES',
                    })
                  }
                  className={CONTROL_CLS}
                >
                  <option value="NO">{isEn ? 'No' : 'Tidak'}</option>
                  <option value="YES">{isEn ? 'Yes' : 'Ya'}</option>
                </select>
              </SettingField>

              <SettingField
                id="sim-pump-efficiency"
                title={
                  isEn
                    ? 'Global pump efficiency'
                    : 'Efisiensi pompa global'
                }
                description={
                  isEn
                    ? 'Default pump efficiency (%) applied to all pumps unless a pump-specific efficiency curve is assigned.'
                    : 'Efisiensi pompa default (%) untuk semua pompa dalam jaringan. Nilai ini digunakan untuk menghitung penggunaan energi kecuali kurva efisiensi khusus ditentukan.'
                }
              >
                <NumericField
                  id="sim-pump-efficiency"
                  value={draft.pumpEfficiencyDefault}
                  step="1"
                  min={1}
                  max={100}
                  onChangeNumber={(n) =>
                    setDraft({ ...draft, pumpEfficiencyDefault: n })
                  }
                />
              </SettingField>

              <SettingField
                id="sim-energy-price"
                title={isEn ? 'Global energy price' : 'Harga energi global'}
                description={
                  isEn
                    ? 'Average energy price per kWh used across the network unless overridden on an individual pump.'
                    : 'Harga energi rata-rata per kWh yang digunakan di seluruh jaringan kecuali ditentukan lain oleh pompa tertentu.'
                }
              >
                <NumericField
                  id="sim-energy-price"
                  value={draft.energyCostPerKwh}
                  step="1"
                  min={0}
                  onChangeNumber={(n) =>
                    setDraft({ ...draft, energyCostPerKwh: n })
                  }
                />
              </SettingField>

              <SettingField
                id="sim-energy-pattern"
                title={
                  isEn
                    ? 'Global energy price pattern'
                    : 'Pola harga energi global'
                }
                description={
                  isEn
                    ? 'Time pattern ID describing how energy tariffs vary over time. Leave blank for constant pricing.'
                    : 'ID pola waktu yang menggambarkan bagaimana harga energi bervariasi sepanjang waktu. Jika dikosongkan, harga tetap konstan.'
                }
              >
                <select
                  id="sim-energy-pattern"
                  value={draft.energyPricePatternId || ''}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      energyPricePatternId: e.target.value,
                    })
                  }
                  className={CONTROL_CLS}
                >
                  <option value="">
                    {isEn ? '(Constant)' : '(Konstan)'}
                  </option>
                  {Object.keys(patterns).map((pid) => (
                    <option key={pid} value={pid}>
                      {pid}
                    </option>
                  ))}
                </select>
              </SettingField>

              <SettingField
                id="sim-demand-charge"
                title={isEn ? 'Demand charge' : 'Biaya kebutuhan'}
                description={
                  isEn
                    ? 'Additional energy cost per kW of maximum peak power demand required by the network.'
                    : 'Biaya energi tambahan per kW permintaan daya maksimum (beban puncak) yang dibutuhkan oleh jaringan.'
                }
              >
                <NumericField
                  id="sim-demand-charge"
                  value={draft.demandCharge ?? 0}
                  step="1"
                  min={0}
                  onChangeNumber={(n) => setDraft({ ...draft, demandCharge: n })}
                />
              </SettingField>
            </section>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2.5 bg-white dark:bg-slate-900 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            {isEn ? 'Cancel' : 'Batal'}
          </button>
          <button
            type="button"
            onClick={() => {
              saveComputeMode(computeMode);
              onSave(draft);
              onClose();
            }}
            className="px-4 py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-[#0B6E8C] hover:bg-[#0B5E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 rounded-md shadow-xs transition-colors"
          >
            {isEn ? 'Save settings' : 'Simpan pengaturan'}
          </button>
        </div>
      </div>
    </div>
  );
};
