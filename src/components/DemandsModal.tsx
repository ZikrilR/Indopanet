import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Droplets,
  Play,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  DemandScenarioItem,
  DemandScenarioMode,
  HydraulicNetwork,
} from '../engine/types';
import {
  BUILTIN_ALL_DEMANDS_SCENARIO,
  BUILTIN_BASE_DEMANDS_SCENARIO,
  computeNetworkDemandBreakdown,
  resolveEffectiveDemandConfig,
} from '../engine/demandScenarios';
import { getUnitConversion } from '../engine/units';

export interface DemandsModalProps {
  isOpen: boolean;
  lang: 'id' | 'en';
  network: HydraulicNetwork;
  onClose: () => void;
  onApplyNetwork: (nextNetwork: HydraulicNetwork, runSimulation?: boolean) => void;
}

export const DemandsModal: React.FC<DemandsModalProps> = ({
  isOpen,
  lang,
  network,
  onClose,
  onApplyNetwork,
}) => {
  const isEn = lang === 'en';
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);

  const [activeId, setActiveId] = useState<string>('all');
  const [mode, setMode] = useState<DemandScenarioMode>('all');
  const [globalMult, setGlobalMult] = useState<number>(1);
  const [includeExtraCats, setIncludeExtraCats] = useState<boolean>(true);
  const [includeCps, setIncludeCps] = useState<boolean>(true);
  const [catMultipliers, setCatMultipliers] = useState<Record<string, number>>({});
  const [customScenarios, setCustomScenarios] = useState<DemandScenarioItem[]>([]);

  const [showNewForm, setShowNewForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newMult, setNewMult] = useState<number>(1.25);
  const [newIncExtra, setNewIncExtra] = useState(true);
  const [newIncCps, setNewIncCps] = useState(true);

  useEffect(() => {
    if (!isOpen) return;
    const cfg = resolveEffectiveDemandConfig(network.options, network.demandScenarios);
    setActiveId(cfg.activeScenarioId);
    setMode(cfg.mode);
    setGlobalMult(cfg.globalMultiplier);
    setIncludeExtraCats(cfg.includeExtraCategories);
    setIncludeCps(cfg.includeCustomerPoints);
    setCatMultipliers({ ...cfg.categoryMultipliers });
    setCustomScenarios(network.demandScenarios ? [...network.demandScenarios] : []);
    setShowNewForm(false);
    setNewName('');
  }, [isOpen, network]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') {
        ev.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const draftNetwork: HydraulicNetwork = useMemo(
    () => ({
      ...network,
      demandScenarios: customScenarios,
      options: {
        ...network.options,
        activeDemandScenarioId: activeId,
        demandScenarioMode: mode,
        demandMultiplier: globalMult,
        demandIncludeExtraCategories: includeExtraCats,
        demandIncludeCustomerPoints: includeCps,
        demandCategoryMultipliers:
          Object.keys(catMultipliers).length > 0 ? catMultipliers : undefined,
      },
    }),
    [
      network,
      customScenarios,
      activeId,
      mode,
      globalMult,
      includeExtraCats,
      includeCps,
      catMultipliers,
    ]
  );

  const breakdown = useMemo(
    () => computeNetworkDemandBreakdown(draftNetwork),
    [draftNetwork]
  );

  if (!isOpen) return null;

  const selectPreset = (preset: DemandScenarioItem) => {
    setActiveId(preset.id);
    setMode(preset.mode);
    setGlobalMult(preset.globalMultiplier);
    setIncludeExtraCats(preset.includeExtraCategories);
    setIncludeCps(preset.includeCustomerPoints);
    setCatMultipliers(preset.categoryMultipliers ? { ...preset.categoryMultipliers } : {});
  };

  const handleAddCustomScenario = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    if (!cleanName) return;
    const safeMult = Number.isFinite(newMult) && newMult >= 0 ? newMult : 1;
    const created: DemandScenarioItem = {
      id: `dem_sc_${Date.now()}`,
      name: cleanName,
      mode: 'custom',
      globalMultiplier: safeMult,
      includeExtraCategories: newIncExtra,
      includeCustomerPoints: newIncCps,
      categoryMultipliers: Object.keys(catMultipliers).length > 0 ? { ...catMultipliers } : undefined,
      createdAt: new Date().toISOString(),
    };
    setCustomScenarios((prev) => [created, ...prev]);
    selectPreset(created);
    setNewName('');
    setShowNewForm(false);
  };

  const handleDeleteCustom = (id: string) => {
    setCustomScenarios((prev) => prev.filter((s) => s.id !== id));
    if (activeId === id) {
      selectPreset(BUILTIN_ALL_DEMANDS_SCENARIO);
    }
  };

  return (
    <div
      className="ipn-modal-backdrop-enter fixed inset-0 z-[1240] bg-slate-950/60 flex items-center justify-center p-2 sm:p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isEn ? 'Demands' : 'Kebutuhan Air (Demands)'}
        data-testid="demands-modal"
        onClick={(e) => e.stopPropagation()}
        className="ipn-modal-enter w-full max-w-2xl max-h-[90dvh] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] flex flex-col overflow-hidden text-xs"
      >
        {/* Header */}
        <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-sky-50/75 dark:bg-slate-950/80 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-sky-100 dark:bg-sky-950/80 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-[#0B6E8C] dark:text-cyan-300 shrink-0">
              <Droplets className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {isEn ? 'Demands & Demand Scenarios' : 'Kebutuhan Air & Skenario Demand'}
                </h3>
                <span className="px-1.5 py-0.5 rounded bg-sky-100/80 dark:bg-sky-950/60 border border-slate-200 dark:border-slate-700 text-[#0B6E8C] dark:text-cyan-300 text-[10px] font-mono font-semibold">
                  {conv.flowLabel} · ×{globalMult}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {isEn
                  ? 'Switch between Base demands, All demands, or custom demand peaking scenarios.'
                  : 'Pilih mode Kebutuhan dasar, Semua kebutuhan, atau skenario puncak kustom untuk simulasi.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            data-testid="demands-modal-close"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Tutup'}
            className="p-1.5 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-4 space-y-4">
          {/* 1. Scenario Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {isEn ? 'Active Demand Scenario' : 'Skenario Kebutuhan Aktif'}
              </h4>
              <button
                type="button"
                data-testid="demands-new-scenario-toggle"
                onClick={() => setShowNewForm((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-sky-950/50 text-sky-700 dark:text-cyan-300 hover:bg-slate-200/70 dark:hover:bg-sky-900/60"
              >
                <Plus className="w-3 h-3" />
                <span>{isEn ? 'New Scenario' : 'Skenario Baru'}</span>
              </button>
            </div>

            {showNewForm && (
              <form
                onSubmit={handleAddCustomScenario}
                className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-sky-950/20 space-y-2.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-[1fr_110px] gap-2">
                  <div>
                    <label className="block text-[10px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      {isEn ? 'Scenario Name' : 'Nama Skenario'}
                    </label>
                    <input
                      type="text"
                      required
                      value={newName}
                      onChange={(e) => setNewName(e.target.value)}
                      placeholder={isEn ? 'e.g. Peak Hour (+30%)' : 'cth. Jam Puncak (+30%)'}
                      className="w-full px-2.5 py-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0B6E8C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                      {isEn ? 'Multiplier' : 'Pengali'}
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      min={0}
                      value={newMult}
                      onChange={(e) => setNewMult(Number(e.target.value))}
                      className="w-full px-2.5 py-1 font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0B6E8C]"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-700 dark:text-slate-300">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newIncExtra}
                        onChange={(e) => setNewIncExtra(e.target.checked)}
                        className="rounded border-slate-300 text-sky-600"
                      />
                      <span>{isEn ? 'Extra Categories' : 'Kategori Tambahan'}</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newIncCps}
                        onChange={(e) => setNewIncCps(e.target.checked)}
                        className="rounded border-slate-300 text-sky-600"
                      />
                      <span>{isEn ? 'Customer Points' : 'Titik Pelanggan'}</span>
                    </label>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowNewForm(false)}
                      className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {isEn ? 'Cancel' : 'Batal'}
                    </button>
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-700 text-white font-semibold"
                    >
                      {isEn ? 'Save & Select' : 'Simpan & Pilih'}
                    </button>
                  </div>
                </div>
              </form>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {/* Base Demands */}
              <button
                type="button"
                data-testid="demand-preset-base"
                onClick={() => selectPreset(BUILTIN_BASE_DEMANDS_SCENARIO)}
                className={`text-left p-2.5 rounded-lg border transition-colors ${
                  mode === 'base'
                    ? 'border-[#0B6E8C] dark:border-cyan-400 bg-slate-50/80 dark:bg-sky-950/50'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {isEn ? 'Base demands' : 'Kebutuhan dasar'}
                  </span>
                  {mode === 'base' && <Check className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />}
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  {isEn
                    ? 'Primary junction base demands only (×1.0), excluding extra categories and customer points.'
                    : 'Hanya kebutuhan dasar simpul (×1.0), tanpa kategori tambahan maupun titik pelanggan.'}
                </p>
              </button>

              {/* All Demands */}
              <button
                type="button"
                data-testid="demand-preset-all"
                onClick={() => selectPreset(BUILTIN_ALL_DEMANDS_SCENARIO)}
                className={`text-left p-2.5 rounded-lg border transition-colors ${
                  mode === 'all' && activeId === 'all'
                    ? 'border-[#0B6E8C] dark:border-cyan-400 bg-slate-50/80 dark:bg-sky-950/50'
                    : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {isEn ? 'All demands' : 'Semua kebutuhan'}
                  </span>
                  {mode === 'all' && activeId === 'all' && (
                    <Check className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
                  )}
                </div>
                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  {isEn
                    ? 'Includes primary demands, all extra categories, and allocated customer points.'
                    : 'Menyertakan kebutuhan dasar, seluruh kategori tambahan, serta titik pelanggan teralokasi.'}
                </p>
              </button>
            </div>

            {customScenarios.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {customScenarios.map((sc) => {
                  const selected = activeId === sc.id;
                  return (
                    <div
                      key={sc.id}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border ${
                        selected
                          ? 'border-[#0B6E8C] dark:border-cyan-400 bg-slate-50/80 dark:bg-sky-950/40'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => selectPreset(sc)}
                        className="flex-1 min-w-0 text-left flex items-center gap-2"
                      >
                        <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                          {sc.name}
                        </span>
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          ×{sc.globalMultiplier}
                        </span>
                        {!sc.includeCustomerPoints && (
                          <span className="text-[10px] text-slate-500">
                            {isEn ? 'No Customers' : 'Tanpa Pelanggan'}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustom(sc.id)}
                        aria-label={isEn ? 'Delete scenario' : 'Hapus skenario'}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Global Multiplier & Component Toggles */}
          <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="demands-global-multiplier"
                className="font-semibold text-slate-700 dark:text-slate-200"
              >
                {isEn ? 'Global Demand Multiplier' : 'Pengali Kebutuhan Global'}
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {[0.5, 1, 1.25, 1.5].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setGlobalMult(preset);
                      if (mode === 'base' && preset !== 1) {
                        setMode('custom');
                        setActiveId('custom');
                      }
                    }}
                    className={`px-2 py-0.5 text-[11px] font-mono rounded border ${
                      Math.abs(globalMult - preset) < 1e-6
                        ? 'bg-sky-600 border-sky-600 text-white font-semibold'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    ×{preset}
                  </button>
                ))}
                <input
                  id="demands-global-multiplier"
                  data-testid="demands-global-multiplier"
                  type="number"
                  step="0.05"
                  min={0}
                  value={globalMult}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (!Number.isFinite(v) || v < 0) return;
                    setGlobalMult(v);
                    if (mode === 'base' && v !== 1) {
                      setMode('custom');
                      setActiveId('custom');
                    }
                  }}
                  className="w-20 px-2 py-0.5 font-mono text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0B6E8C]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-slate-700 dark:text-slate-300">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="demands-toggle-extra-cats"
                  checked={includeExtraCats}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIncludeExtraCats(checked);
                    setMode(!checked && !includeCps && globalMult === 1 ? 'base' : checked && includeCps ? 'all' : 'custom');
                    setActiveId(!checked && !includeCps && globalMult === 1 ? 'base' : checked && includeCps ? 'all' : 'custom');
                  }}
                  className="rounded border-slate-300 text-sky-600"
                />
                <span>{isEn ? 'Include Extra Demand Categories' : 'Sertakan Kategori Tambahan Junction'}</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  data-testid="demands-toggle-customer-points"
                  checked={includeCps}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setIncludeCps(checked);
                    setMode(!includeExtraCats && !checked && globalMult === 1 ? 'base' : includeExtraCats && checked ? 'all' : 'custom');
                    setActiveId(!includeExtraCats && !checked && globalMult === 1 ? 'base' : includeExtraCats && checked ? 'all' : 'custom');
                  }}
                  className="rounded border-slate-300 text-sky-600"
                />
                <span>{isEn ? 'Include Allocated Customer Points' : 'Sertakan Titik Pelanggan Teralokasi'}</span>
              </label>
            </div>
          </div>

          {/* 3. Category Breakdown Table */}
          <div className="space-y-1.5">
            <h4 className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {isEn ? 'Demand Category Breakdown' : 'Rincian Beban per Kategori'}
            </h4>
            <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-auto">
              <table data-testid="demands-breakdown-table" className="w-full text-left border-collapse text-[11px]">
                <thead className="bg-slate-50/80 dark:bg-slate-800 text-slate-500">
                  <tr>
                    <th className="py-1.5 px-1.5 sm:px-2.5 whitespace-nowrap">{isEn ? 'Category' : 'Kategori'}</th>
                    <th className="py-1.5 px-1.5 sm:px-2.5 text-right whitespace-nowrap">{isEn ? 'Items' : 'Jml'}</th>
                    <th className="py-1.5 px-1.5 sm:px-2.5 text-right whitespace-nowrap">
                      {isEn ? 'Base' : 'Dasar'} ({conv.flowLabel})
                    </th>
                    <th className="py-1.5 px-1.5 sm:px-2.5 text-right whitespace-nowrap">{isEn ? 'Factor' : 'Faktor'}</th>
                    <th className="py-1.5 px-1.5 sm:px-2.5 text-right whitespace-nowrap">
                      {isEn ? 'Eff.' : 'Efektif'} ({conv.flowLabel})
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono tabular-nums">
                  {breakdown.rows.map((row) => (
                    <tr
                      key={row.categoryKey}
                      className={row.included ? '' : 'opacity-45 bg-slate-50/70 dark:bg-slate-900/40'}
                    >
                      <td className="py-1.5 px-1.5 sm:px-2.5 font-sans font-medium text-slate-800 dark:text-slate-200">
                        {isEn ? row.labelEn : row.labelId}
                      </td>
                      <td className="py-1.5 px-1.5 sm:px-2.5 text-right text-slate-600 dark:text-slate-400">
                        {row.itemCount}
                      </td>
                      <td className="py-1.5 px-1.5 sm:px-2.5 text-right text-slate-700 dark:text-slate-300">
                        {row.rawDemand.toFixed(2)}
                      </td>
                      <td className="py-1.5 px-1.5 sm:px-2.5 text-right">
                        <input
                          type="number"
                          step="0.05"
                          min={0}
                          disabled={!row.included}
                          aria-label={`${row.categoryKey} ${isEn ? 'Multiplier' : 'Faktor'}`}
                          value={catMultipliers[row.categoryKey] ?? 1}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            if (!Number.isFinite(v) || v < 0) return;
                            setCatMultipliers((prev) => {
                              const next = { ...prev };
                              if (Math.abs(v - 1) < 1e-6) {
                                delete next[row.categoryKey];
                              } else {
                                next[row.categoryKey] = v;
                              }
                              return next;
                            });
                            if (Math.abs(v - 1) >= 1e-6 && mode !== 'custom') {
                              setMode('custom');
                              setActiveId('custom');
                            }
                          }}
                          className="w-12 sm:w-16 px-1.5 py-0.5 text-right bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded disabled:opacity-50"
                        />
                      </td>
                      <td className="py-1.5 px-1.5 sm:px-2.5 text-right font-semibold text-slate-900 dark:text-slate-100">
                        {(row.effectiveDemand * globalMult).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-50/80 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-700 font-mono tabular-nums">
                  <tr>
                    <td colSpan={2} className="py-2 px-1.5 sm:px-2.5 font-sans font-semibold text-slate-900 dark:text-slate-100">
                      {isEn ? 'Total Effective Network Demand' : 'Total Kebutuhan Efektif Jaringan'}
                    </td>
                    <td className="py-2 px-1.5 sm:px-2.5 text-right text-slate-600 dark:text-slate-400">
                      {(
                        breakdown.primaryBaseDemandTotal +
                        breakdown.extraCategoriesDemandTotal +
                        breakdown.customerPointsDemandTotal
                      ).toFixed(2)}
                    </td>
                    <td className="py-2 px-1.5 sm:px-2.5 text-right text-sky-700 dark:text-cyan-300 font-semibold">
                      ×{globalMult}
                    </td>
                    <td
                      data-testid="demands-effective-total"
                      className="py-2 px-1.5 sm:px-2.5 text-right font-bold text-[#0B6E8C] dark:text-cyan-300 whitespace-nowrap"
                    >
                      {breakdown.effectiveTotalDemand.toFixed(2)} {conv.flowLabel}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-[10px] text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Changes take effect immediately in EPANET 2.2 simulation.'
              : 'Perubahan langsung diterapkan pada simulasi EPANET 2.2.'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-2.5 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              {isEn ? 'Cancel' : 'Batal'}
            </button>
            <button
              type="button"
              data-testid="demands-apply-btn"
              onClick={() => {
                onApplyNetwork(draftNetwork, false);
                onClose();
              }}
              className="px-3 py-1 text-[11px] font-semibold rounded border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-cyan-300 hover:bg-slate-200/70 dark:hover:bg-sky-900/60"
            >
              {isEn ? 'Apply' : 'Terapkan'}
            </button>
            <button
              type="button"
              data-testid="demands-apply-sim-btn"
              onClick={() => {
                onApplyNetwork(draftNetwork, true);
                onClose();
              }}
              className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold rounded bg-sky-600 hover:bg-sky-700 text-white"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>{isEn ? 'Apply & Simulate' : 'Terapkan & Simulasikan'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
