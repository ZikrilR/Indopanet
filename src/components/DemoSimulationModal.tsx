import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Droplets,
  GraduationCap,
  Layers,
  Lightbulb,
  MapPin,
  Play,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import {
  DEMO_SIMULATION_SCENARIOS,
  DemoCategory,
  DemoDifficulty,
  DemoSimulationScenario,
} from '../engine/demoNetworks';

export interface DemoSimulationModalProps {
  isOpen: boolean;
  lang?: 'id' | 'en';
  onClose: () => void;
  onSelectDemo: (scenario: DemoSimulationScenario, autoSimulate: boolean) => void;
}

const CATEGORY_META: Record<
  DemoCategory,
  { labelId: string; labelEn: string; badgeClass: string }
> = {
  gravity: {
    labelId: 'Gravitasi',
    labelEn: 'Gravity',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70',
  },
  pump: {
    labelId: 'Pompa',
    labelEn: 'Pump',
    badgeClass:
      'bg-sky-50 text-sky-700 border-slate-200 dark:bg-sky-950/50 dark:text-cyan-300 dark:border-sky-800/70',
  },
  valve: {
    labelId: 'Katup',
    labelEn: 'Valve',
    badgeClass:
      'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70',
  },
  quality: {
    labelId: 'Kualitas Air',
    labelEn: 'Water Quality',
    badgeClass:
      'bg-cyan-50 text-[#0B6E8C] border-cyan-200 dark:bg-cyan-950/50 dark:text-cyan-300 dark:border-cyan-800/70',
  },
  hybrid: {
    labelId: 'Terpadu',
    labelEn: 'Hybrid',
    badgeClass:
      'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800/70',
  },
};

const DIFFICULTY_META: Record<
  DemoDifficulty,
  { labelId: string; labelEn: string; badgeClass: string }
> = {
  beginner: {
    labelId: 'Pemula',
    labelEn: 'Beginner',
    badgeClass:
      'bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800/70',
  },
  intermediate: {
    labelId: 'Menengah',
    labelEn: 'Intermediate',
    badgeClass:
      'bg-sky-50 text-sky-700 border-slate-200 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/70',
  },
  advanced: {
    labelId: 'Lanjutan',
    labelEn: 'Advanced',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70',
  },
};

export const DemoSimulationModal: React.FC<DemoSimulationModalProps> = ({
  isOpen,
  lang = 'id',
  onClose,
  onSelectDemo,
}) => {
  const isId = lang === 'id';
  const [selectedId, setSelectedId] = useState<string>(DEMO_SIMULATION_SCENARIOS[0].id);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const selectedIndex = useMemo(() => {
    const idx = DEMO_SIMULATION_SCENARIOS.findIndex((s) => s.id === selectedId);
    return idx >= 0 ? idx : 0;
  }, [selectedId]);

  const scenario = DEMO_SIMULATION_SCENARIOS[selectedIndex];

  const networkStats = useMemo(() => {
    const net = scenario.buildNetwork();
    const nodes = Object.values(net.nodes);
    const links = Object.values(net.links);
    const pumps = links.filter((l) => l.type === 'pump').length;
    const valves = links.filter((l) => l.type === 'valve').length;
    const tanks = nodes.filter((n) => n.type === 'tank').length;
    const customers = Object.keys(net.customerPoints ?? {}).length;
    return {
      nodeCount: nodes.length,
      linkCount: links.length,
      pumps,
      valves,
      tanks,
      customers,
    };
  }, [scenario]);

  if (!isOpen) return null;

  const catMeta = CATEGORY_META[scenario.category];
  const diffMeta = DIFFICULTY_META[scenario.difficulty];

  const handleStep = (delta: number) => {
    const nextIdx =
      (selectedIndex + delta + DEMO_SIMULATION_SCENARIOS.length) %
      DEMO_SIMULATION_SCENARIOS.length;
    setSelectedId(DEMO_SIMULATION_SCENARIOS[nextIdx].id);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isId ? 'Contoh Simulasi Demo (15 Studi Kasus)' : 'Demo Simulations (15 Case Studies)'}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="ipn-modal-backdrop-enter fixed inset-0 z-[950] bg-slate-950/60 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="ipn-modal-enter bg-white dark:bg-[#0D131F] border border-slate-200 dark:border-slate-800 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] w-full max-w-2xl max-h-[92dvh] overflow-hidden text-xs flex flex-col">
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 sm:py-4 bg-[#F4F7FA] dark:bg-[#090E17] indopanet-blueprint-grid border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-white dark:bg-[#111929] border border-slate-200 dark:border-slate-700/80 flex items-center justify-center text-[#0B6E8C] dark:text-cyan-400 shrink-0">
              <GraduationCap className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white truncate">
                {isId
                  ? 'Demo Simulasi Hidrolika (15 Contoh Belajar)'
                  : 'Hydraulic Simulation Demos (15 Learning Examples)'}
              </h2>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                {isId
                  ? 'Pilih salah satu dari 15 studi kasus gravitasi, pompa, tangki, katup & kualitas air untuk pemula'
                  : 'Choose from 15 beginner-friendly gravity, pump, tank, valve & water quality examples'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isId ? 'Tutup' : 'Close'}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
          {/* Dropdown Picker + Quick Prev/Next Stepper */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="demo-simulation-select"
                className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400"
              >
                {isId
                  ? `Pilih Contoh Simulasi (${scenario.number} / ${DEMO_SIMULATION_SCENARIOS.length})`
                  : `Select Simulation Example (${scenario.number} / ${DEMO_SIMULATION_SCENARIOS.length})`}
              </label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStep(-1)}
                  aria-label={isId ? 'Demo sebelumnya' : 'Previous demo'}
                  title={isId ? 'Demo sebelumnya' : 'Previous demo'}
                  className="p-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-700 transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleStep(1)}
                  aria-label={isId ? 'Demo berikutnya' : 'Next demo'}
                  title={isId ? 'Demo berikutnya' : 'Next demo'}
                  className="p-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-700 transition-colors"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <select
              id="demo-simulation-select"
              data-testid="demo-simulation-select"
              value={scenario.id}
              onChange={(e) => setSelectedId(e.target.value)}
              className="w-full px-3 py-2.5 text-xs sm:text-[13px] font-medium rounded-[8px] bg-slate-50/80 dark:bg-slate-950 border border-sky-300/90 dark:border-sky-800 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/50 cursor-pointer"
            >
              {DEMO_SIMULATION_SCENARIOS.map((item) => {
                const cm = CATEGORY_META[item.category];
                const numStr = String(item.number).padStart(2, '0');
                return (
                  <option key={item.id} value={item.id}>
                    {`${numStr}. [${isId ? cm.labelId : cm.labelEn}] ${
                      isId ? item.titleId : item.titleEn
                    }`}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Selected Demo Educational Details Card */}
          <div className="rounded-[8px] border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 p-4 space-y-3.5">
            {/* Title + Badges */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 text-[10px] font-mono font-bold rounded-md bg-slate-900 text-white dark:bg-sky-600">
                  #{String(scenario.number).padStart(2, '0')}
                </span>
                <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-md border ${catMeta.badgeClass}`}>
                  {isId ? catMeta.labelId : catMeta.labelEn}
                </span>
                <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-md border ${diffMeta.badgeClass}`}>
                  {isId ? diffMeta.labelId : diffMeta.labelEn}
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  <MapPin className="w-3 h-3 text-sky-600 dark:text-cyan-400" />
                  {scenario.location}
                </span>
                <span className="px-2 py-0.5 text-[10px] font-mono font-semibold rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[#0B6E8C] dark:text-cyan-300">
                  EPSG:{scenario.epsg}
                </span>
              </div>

              <h3 className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 leading-snug">
                {isId ? scenario.titleId : scenario.titleEn}
              </h3>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {isId ? scenario.summaryId : scenario.summaryEn}
              </p>
            </div>

            {/* Key Specs Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                  <Droplets className="w-3 h-3 text-sky-500" />
                  <span>{isId ? 'Sistem' : 'System'}</span>
                </div>
                <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 break-words">
                  {isId ? scenario.systemTypeId : scenario.systemTypeEn}
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                  <Clock className="w-3 h-3 text-amber-500" />
                  <span>{isId ? 'Durasi' : 'Duration'}</span>
                </div>
                <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 break-words">
                  {isId ? scenario.durationLabelId : scenario.durationLabelEn}
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-center gap-1 text-[10px] text-slate-500 dark:text-slate-400 mb-0.5">
                  <Layers className="w-3 h-3 text-emerald-500" />
                  <span>{isId ? 'Elemen' : 'Assets'}</span>
                </div>
                <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 break-words">
                  {networkStats.nodeCount} Node · {networkStats.linkCount} Link
                  {networkStats.pumps > 0 ? ` · ${networkStats.pumps}P` : ''}
                  {networkStats.valves > 0 ? ` · ${networkStats.valves}V` : ''}
                  {networkStats.tanks > 0 ? ` · ${networkStats.tanks}T` : ''}
                  {networkStats.customers > 0 ? ` · ${networkStats.customers} SR` : ''}
                </div>
              </div>
            </div>

            {/* Beginner Learning Guide */}
            <div className="rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 space-y-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-800 dark:text-cyan-300">
                <Lightbulb className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span>{isId ? 'Yang Bisa Dipelajari Pemula:' : 'What Beginners Will Learn:'}</span>
              </div>
              <ul className="space-y-1.5">
                {(isId ? scenario.learningPointsId : scenario.learningPointsEn).map((pt, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-[11px] text-slate-700 dark:text-slate-300 leading-relaxed"
                  >
                    <span className="w-4 h-4 rounded-full bg-sky-100 dark:bg-sky-950 text-sky-700 dark:text-cyan-300 font-mono text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Highlight Tip */}
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-slate-50/80 dark:bg-sky-950/40 border border-slate-200 dark:border-sky-900/60 text-[11px] text-sky-900 dark:text-cyan-200">
              <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 shrink-0" />
              <span>{isId ? scenario.recommendedHighlightId : scenario.recommendedHighlightEn}</span>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#F4F7FA] dark:bg-[#090E17] border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-md transition-colors"
          >
            {isId ? 'Batal' : 'Cancel'}
          </button>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                onSelectDemo(scenario, false);
                onClose();
              }}
              className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-white dark:bg-[#111929] hover:border-[#0B6E8C] dark:hover:border-cyan-500/70 border border-slate-200 dark:border-slate-700 rounded-md flex items-center gap-1.5 transition-colors"
            >
              <Play className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
              <span>{isId ? 'Muat Jaringan Saja' : 'Load Network Only'}</span>
            </button>

            <button
              type="button"
              data-testid="demo-load-and-simulate-btn"
              onClick={() => {
                onSelectDemo(scenario, true);
                onClose();
              }}
              className="px-4 py-2 text-xs font-semibold text-white dark:text-slate-950 bg-[#0B6E8C] hover:bg-[#155E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 rounded-md shadow-xs flex items-center gap-1.5 transition-colors"
            >
              <Zap className="w-3.5 h-3.5 fill-current" />
              <span>{isId ? 'Muat & Simulasikan' : 'Load & Simulate'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
