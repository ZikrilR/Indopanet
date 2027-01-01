import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Crosshair,
  FileUp,
  GitBranch,
  Info,
  Layers,
  MapPin,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  AssetSelectionItem,
  CustomerAllocationApplyMode,
  CustomerAllocationMethod,
  CustomerAllocationRule,
  CustomerPoint,
  HydraulicNetwork,
} from '../engine/types';
import { DEFAULT_ALLOCATION_RULES } from '../engine/reviewAndTools';
import {
  CustomerDemandSourceMode,
  DEFAULT_BUILDING_LPD_PER_M2,
  runSpatialDemandAllocation,
  SpatialDemandAllocationReport,
} from '../engine/spatialDemandAllocator';
import { resolveEffectiveDemandConfig } from '../engine/demandScenarios';
import { useI18n } from '../i18n/I18nContext';

export interface CustomerAllocationModalProps {
  isOpen: boolean;
  network: HydraulicNetwork;
  selectedAssets: AssetSelectionItem[];
  onClose: () => void;
  onOpenImportWizard: () => void;
  onExecuteAllocation: (updated: Record<string, CustomerPoint>, allocatedCount: number) => void;
  onExecuteAllocationReport?: (
    report: SpatialDemandAllocationReport,
    opts: { activateCustomerScenario: boolean }
  ) => void;
}

export const CustomerAllocationModal: React.FC<CustomerAllocationModalProps> = ({
  isOpen,
  network,
  selectedAssets,
  onClose,
  onOpenImportWizard,
  onExecuteAllocation,
  onExecuteAllocationReport,
}) => {
  const { lang, t } = useI18n();
  const isId = lang === 'id';

  const [scope, setScope] = useState<'all' | 'unallocated' | 'selected'>('all');
  const [method, setMethod] = useState<CustomerAllocationMethod>('nearest-pipe-split');
  const [demandSource, setDemandSource] = useState<CustomerDemandSourceMode>('customer-base');
  const [buildingLpdPerM2, setBuildingLpdPerM2] = useState<number>(DEFAULT_BUILDING_LPD_PER_M2);
  const [applyMode, setApplyMode] = useState<CustomerAllocationApplyMode>('link-customers');
  const [baseStrategy, setBaseStrategy] = useState<'add' | 'replace'>('replace');
  const [previewTab, setPreviewTab] = useState<'junctions' | 'unallocated'>('junctions');
  const [activateCustomerScenario, setActivateCustomerScenario] = useState<boolean>(true);
  const [rules, setRules] = useState<CustomerAllocationRule[]>(() =>
    DEFAULT_ALLOCATION_RULES.map((r) => ({ ...r }))
  );

  const customers = useMemo(
    () => Object.values(network.customerPoints ?? {}),
    [network.customerPoints]
  );

  const activeDemandCfg = useMemo(
    () => resolveEffectiveDemandConfig(network.options, network.demandScenarios),
    [network.options, network.demandScenarios]
  );

  const selectedCustomerIds = useMemo(
    () => new Set(selectedAssets.filter((s) => s.kind === 'customer').map((s) => s.id)),
    [selectedAssets]
  );

  const selectedPipeIds = useMemo(
    () =>
      new Set(
        selectedAssets
          .filter((s) => s.kind === 'link' && network.links[s.id]?.type === 'pipe')
          .map((s) => s.id)
      ),
    [selectedAssets, network.links]
  );

  const dryRun = useMemo(() => {
    if (customers.length === 0) return null;
    return runSpatialDemandAllocation(network, {
      method,
      scope,
      selectedCustomerIds: selectedCustomerIds.size > 0 ? selectedCustomerIds : undefined,
      selectedPipeIds:
        scope === 'selected' && selectedPipeIds.size > 0 ? selectedPipeIds : undefined,
      rules,
      demandSource,
      buildingLpdPerM2,
      applyMode,
      baseDemandUpdateStrategy: baseStrategy,
    });
  }, [
    customers.length,
    network,
    method,
    scope,
    selectedCustomerIds,
    selectedPipeIds,
    rules,
    demandSource,
    buildingLpdPerM2,
    applyMode,
    baseStrategy,
  ]);

  const maxDeltaDemand = useMemo(() => {
    if (!dryRun || dryRun.junctionDeltas.length === 0) return 1;
    return Math.max(1e-6, ...dryRun.junctionDeltas.map((r) => r.resultingTotalDemand));
  }, [dryRun]);

  if (!isOpen) return null;

  const flowUnit = network.options.flowUnits;
  const reasonLabel = (reason: string) => {
    switch (reason) {
      case 'exceeds-max-distance':
        return isId ? '> jarak maks' : '> max dist';
      case 'exceeds-max-diameter':
        return isId ? '> Ø maks' : '> max Ø';
      case 'invalid-coords':
        return isId ? 'Koordinat invalid' : 'Invalid coords';
      default:
        return isId ? 'Tanpa kandidat' : 'No candidate';
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.customerPoints.allocationTitle}
      className="ipn-modal-backdrop-enter fixed inset-0 z-[920] bg-slate-950/60 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="ipn-modal-enter bg-white dark:bg-[#0D1524] border border-slate-200 dark:border-slate-700 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden text-xs">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-sky-50/75 dark:bg-slate-950/60 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Crosshair className="w-4 h-4 text-sky-600 dark:text-cyan-400 shrink-0" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
              {customers.length === 0
                ? t.customerPoints.noneFoundTitle
                : t.customerPoints.allocationTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Empty State Prompt ("No Customer Points Found") */}
        {customers.length === 0 ? (
          <div className="p-5 sm:p-6 space-y-4 text-center overflow-y-auto">
            <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
              {t.customerPoints.noneFoundDesc}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenImportWizard();
                }}
                className="flex items-center gap-1.5 px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-md shadow-xs"
              >
                <FileUp className="w-4 h-4" />
                <span>{t.customerPoints.importNow}</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {/* Spatial Allocation Method */}
              <div className="space-y-1.5">
                <label className="block font-semibold text-slate-700 dark:text-slate-300">
                  {isId ? 'Metode Distribusi Spasial' : 'Spatial Allocation Method'}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {(
                    [
                      {
                        id: 'nearest-pipe-split' as const,
                        title: isId ? 'Pipa (Bagi Proporsional)' : 'Pipe (Proportional Split)',
                        desc: isId
                          ? 'Proyeksi ke pipa, bagi bobot ke 2 ujung'
                          : 'Project to pipe, split to both ends',
                        Icon: GitBranch,
                      },
                      {
                        id: 'nearest-pipe-endpoint' as const,
                        title: isId ? 'Pipa (Ujung Terdekat)' : 'Pipe (Nearest Endpoint)',
                        desc: isId
                          ? 'Proyeksi ke pipa, 100% ke node terdekat'
                          : 'Project to pipe, 100% to closer node',
                        Icon: Layers,
                      },
                      {
                        id: 'nearest-junction' as const,
                        title: isId ? 'Junction Terdekat' : 'Nearest Junction',
                        desc: isId
                          ? 'Jarak Euclidean / Voronoi ke node'
                          : 'Direct Euclidean / Voronoi to node',
                        Icon: MapPin,
                      },
                    ]
                  ).map(({ id, title, desc, Icon }) => {
                    const active = method === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        data-testid={`alloc-method-${id}`}
                        aria-pressed={active}
                        onClick={() => setMethod(id)}
                        className={`p-2.5 rounded-lg border text-left transition-colors duration-75 ${
                          active
                            ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                            : 'bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-semibold text-[11px]">
                          <Icon className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{title}</span>
                        </div>
                        <div
                          className={`text-[10px] mt-0.5 leading-snug ${
                            active ? 'text-sky-100' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Scope Selector */}
              <div className="space-y-1.5">
                <label className="block font-semibold text-slate-700 dark:text-slate-300">
                  {t.customerPoints.scopeTitle}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'all', label: isId ? 'Semua Pelanggan' : 'All Customers' },
                      { id: 'unallocated', label: isId ? 'Belum Teralokasi' : 'Unallocated Only' },
                      {
                        id: 'selected',
                        label: isId
                          ? `Terpilih (${selectedCustomerIds.size || selectedPipeIds.size})`
                          : `Selected (${selectedCustomerIds.size || selectedPipeIds.size})`,
                      },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={
                        opt.id === 'selected' &&
                        selectedCustomerIds.size === 0 &&
                        selectedPipeIds.size === 0
                      }
                      onClick={() => setScope(opt.id)}
                      className={`px-2.5 py-1.5 rounded border text-center font-medium transition-colors duration-75 disabled:opacity-40 ${
                        scope === opt.id
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Demand Source & Apply Mode */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50/80 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800">
                <div className="space-y-1.5">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 text-[11px]">
                    {isId ? 'Sumber Pembobotan Debit' : 'Demand Weighting Source'}
                  </label>
                  <select
                    data-testid="alloc-demand-source"
                    value={demandSource}
                    onChange={(e) => setDemandSource(e.target.value as CustomerDemandSourceMode)}
                    className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-[11px]"
                  >
                    <option value="customer-base">
                      {isId ? 'Demand SR saat ini' : 'Existing SR base demand'}
                    </option>
                    <option value="building-area">
                      {isId ? 'Luas bangunan (m² × lantai)' : 'Building area (m² × floors)'}
                    </option>
                  </select>
                  {demandSource === 'building-area' && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <span className="text-[10px] text-slate-500 shrink-0">
                        {isId ? 'Koefisien (L/m²/hari)' : 'Factor (L/m²/day)'}
                      </span>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        value={buildingLpdPerM2}
                        onChange={(e) => setBuildingLpdPerM2(Math.max(1, Number(e.target.value) || 15))}
                        className="w-20 px-2 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-[11px]"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block font-semibold text-slate-700 dark:text-slate-300 text-[11px]">
                    {isId ? 'Mode Penerapan (Non-Destruktif)' : 'Apply Mode (Non-Destructive)'}
                  </label>
                  <select
                    data-testid="alloc-apply-mode"
                    value={applyMode}
                    onChange={(e) => setApplyMode(e.target.value as CustomerAllocationApplyMode)}
                    className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-[11px]"
                  >
                    <option value="link-customers">
                      {isId
                        ? 'Tautkan SR ke jaringan (Aman · Skenario)'
                        : 'Link SR to network (Safe · Scenarios)'}
                    </option>
                    <option value="junction-category">
                      {isId
                        ? "Tulis ke kategori 'Customer_Allocated'"
                        : "Write to 'Customer_Allocated' category"}
                    </option>
                    <option value="junction-base-demand">
                      {isId ? 'Tulis ke Base Demand Junction' : 'Write to Junction Base Demand'}
                    </option>
                  </select>
                  {applyMode === 'junction-base-demand' && (
                    <div className="flex items-center gap-1.5 pt-0.5">
                      {(
                        [
                          { id: 'replace', label: isId ? 'Ganti' : 'Replace' },
                          { id: 'add', label: isId ? 'Tambahkan' : 'Add to existing' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setBaseStrategy(opt.id)}
                          className={`px-2 py-0.5 rounded border text-[10px] font-medium ${
                            baseStrategy === opt.id
                              ? 'bg-sky-600 text-white border-sky-600'
                              : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Ordered Allocation Rules */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    {t.customerPoints.rulesTitle}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRules((prev) => [
                        ...prev,
                        {
                          id: `rule-${Date.now()}`,
                          maxDiameterMm: 600,
                          maxDistanceM: 250,
                          enabled: true,
                        },
                      ])
                    }
                    className="flex items-center gap-1 px-2 py-1 text-[11px] bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-cyan-300 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-200/70"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{t.customerPoints.addRule}</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {rules.map((rule, idx) => (
                    <div
                      key={rule.id}
                      className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-sky-50/30 dark:bg-slate-950/40 flex flex-wrap sm:flex-nowrap items-center gap-2"
                    >
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        aria-label={isId ? `Aktifkan aturan #${idx + 1}` : `Enable rule #${idx + 1}`}
                        onChange={(e) =>
                          setRules((prev) =>
                            prev.map((r) =>
                              r.id === rule.id ? { ...r, enabled: e.target.checked } : r
                            )
                          )
                        }
                        className="accent-sky-600"
                      />
                      <span className="font-mono text-[10px] text-slate-400 w-5">#{idx + 1}</span>
                      <div className="flex-1 min-w-[160px] grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-slate-500">
                            {t.customerPoints.maxDiameter}
                          </label>
                          <input
                            type="number"
                            min={10}
                            disabled={method === 'nearest-junction'}
                            value={rule.maxDiameterMm}
                            onChange={(e) =>
                              setRules((prev) =>
                                prev.map((r) =>
                                  r.id === rule.id
                                    ? { ...r, maxDiameterMm: Number(e.target.value) || 300 }
                                    : r
                                )
                              )
                            }
                            className="w-full px-2 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded disabled:opacity-40"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-slate-500">
                            {t.customerPoints.maxDistance}
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={rule.maxDistanceM}
                            onChange={(e) =>
                              setRules((prev) =>
                                prev.map((r) =>
                                  r.id === rule.id
                                    ? { ...r, maxDistanceM: Number(e.target.value) || 100 }
                                    : r
                                )
                              )
                            }
                            className="w-full px-2 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                          />
                        </div>
                      </div>
                      <div className="flex flex-col gap-0.5 ml-auto">
                        <button
                          type="button"
                          disabled={idx === 0}
                          aria-label={isId ? `Naikkan prioritas aturan #${idx + 1}` : `Move rule #${idx + 1} up`}
                          onClick={() =>
                            setRules((prev) => {
                              const copy = [...prev];
                              [copy[idx - 1], copy[idx]] = [copy[idx], copy[idx - 1]];
                              return copy;
                            })
                          }
                          className="p-0.5 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === rules.length - 1}
                          aria-label={isId ? `Turunkan prioritas aturan #${idx + 1}` : `Move rule #${idx + 1} down`}
                          onClick={() =>
                            setRules((prev) => {
                              const copy = [...prev];
                              [copy[idx], copy[idx + 1]] = [copy[idx + 1], copy[idx]];
                              return copy;
                            })
                          }
                          className="p-0.5 text-slate-500 hover:text-slate-900 disabled:opacity-30"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={rules.length <= 1}
                        aria-label={isId ? `Hapus aturan #${idx + 1}` : `Delete rule #${idx + 1}`}
                        onClick={() =>
                          setRules((prev) => prev.filter((r) => r.id !== rule.id))
                        }
                        className="p-1 text-red-500 hover:bg-red-50 rounded disabled:opacity-30"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Dry-Run Preview KPIs & Detailed Table */}
              {dryRun && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-3 gap-2 p-3 rounded-lg bg-slate-50/80 dark:bg-slate-950/60 border border-slate-200 dark:border-sky-900/60 font-mono">
                    <div>
                      <div className="text-[10px] text-slate-500 font-sans">
                        {t.customerPoints.allocatedCount}
                      </div>
                      <div className="text-base font-bold text-emerald-700 dark:text-emerald-400">
                        {dryRun.allocatedCount} / {customers.length}
                      </div>
                      {dryRun.splitAllocatedCount > 0 && (
                        <div className="text-[10px] font-sans text-slate-500">
                          {isId
                            ? `${dryRun.splitAllocatedCount} terbagi 2 node`
                            : `${dryRun.splitAllocatedCount} split across 2 nodes`}
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 font-sans">
                        {isId ? 'Total Debit Teralokasi' : 'Allocated Demand'}
                      </div>
                      <div className="text-base font-bold text-sky-700 dark:text-cyan-300">
                        {dryRun.totalAllocatedLps.toFixed(2)} <span className="text-[11px]">L/s</span>
                      </div>
                      <div className="text-[10px] font-sans text-slate-500">
                        {flowUnit !== 'LPS'
                          ? `${dryRun.totalAllocatedDemand.toFixed(2)} ${flowUnit} · `
                          : ''}
                        {isId
                          ? `Rata² jarak ${dryRun.avgDistanceM} m`
                          : `Avg dist ${dryRun.avgDistanceM} m`}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] text-slate-500 font-sans">
                        {isId ? 'Tidak Terjangkau' : 'Unallocated'}
                      </div>
                      <div
                        className={`text-base font-bold ${
                          dryRun.unallocatedCount > 0
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-emerald-700 dark:text-emerald-400'
                        }`}
                      >
                        {dryRun.unallocatedCount}
                      </div>
                      <div className="text-[10px] font-sans text-slate-500">
                        {dryRun.totalUnallocatedDemand.toFixed(2)} {flowUnit}
                      </div>
                    </div>
                  </div>

                  {/* Preview Detail Tabs */}
                  <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                    <div className="flex items-center bg-slate-100/80 dark:bg-slate-950/60 border-b border-slate-200 dark:border-slate-800 px-2 pt-1.5 gap-1">
                      <button
                        type="button"
                        onClick={() => setPreviewTab('junctions')}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-t border-b-2 transition-colors ${
                          previewTab === 'junctions'
                            ? 'border-sky-600 text-sky-700 dark:text-cyan-300 bg-white dark:bg-slate-900'
                            : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        {isId
                          ? `Distribusi Junction (${dryRun.junctionDeltas.length})`
                          : `Junction Distribution (${dryRun.junctionDeltas.length})`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewTab('unallocated')}
                        className={`px-2.5 py-1 text-[11px] font-semibold rounded-t border-b-2 transition-colors flex items-center gap-1 ${
                          previewTab === 'unallocated'
                            ? 'border-amber-600 text-amber-700 dark:text-amber-300 bg-white dark:bg-slate-900'
                            : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                        }`}
                      >
                        {dryRun.unallocatedCount > 0 && (
                          <AlertTriangle className="w-3 h-3 text-amber-500" />
                        )}
                        <span>
                          {isId
                            ? `Peringatan (${dryRun.unallocatedCount})`
                            : `Warnings (${dryRun.unallocatedCount})`}
                        </span>
                      </button>
                    </div>

                    <div className="max-h-40 overflow-y-auto bg-white dark:bg-slate-900">
                      {previewTab === 'junctions' ? (
                        dryRun.junctionDeltas.length === 0 ? (
                          <div className="p-3 text-center text-slate-500 text-[11px]">
                            {isId
                              ? 'Belum ada junction yang menerima alokasi pada aturan saat ini.'
                              : 'No junctions match the current allocation rules.'}
                          </div>
                        ) : (
                          <table className="w-full text-[11px]">
                            <thead className="bg-slate-50 dark:bg-slate-950/50 text-slate-500 sticky top-0">
                              <tr>
                                <th className="text-left px-2.5 py-1.5 font-medium">Node</th>
                                <th className="text-right px-2 py-1.5 font-medium">SR</th>
                                <th className="text-right px-2 py-1.5 font-medium">
                                  {isId ? 'Awal' : 'Base'}
                                </th>
                                <th className="text-right px-2 py-1.5 font-medium">
                                  {isId ? '+ Alokasi' : '+ Alloc'}
                                </th>
                                <th className="text-right px-2.5 py-1.5 font-medium">
                                  {isId ? 'Total' : 'Result'} ({flowUnit})
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
                              {dryRun.junctionDeltas.slice(0, 30).map((row) => (
                                <tr key={row.nodeId} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40">
                                  <td className="px-2.5 py-1 font-sans font-semibold text-slate-800 dark:text-slate-200">
                                    {row.nodeId}
                                  </td>
                                  <td className="px-2 py-1 text-right text-slate-500">
                                    {row.assignedCustomerCount}
                                  </td>
                                  <td className="px-2 py-1 text-right text-slate-500">
                                    {row.existingBaseDemand.toFixed(2)}
                                  </td>
                                  <td className="px-2 py-1 text-right text-emerald-700 dark:text-emerald-400">
                                    +{row.addedDemand.toFixed(2)}
                                  </td>
                                  <td className="px-2.5 py-1 text-right font-semibold text-slate-900 dark:text-slate-100 relative">
                                    <div
                                      className="absolute inset-y-0.5 right-0 bg-sky-100/70 dark:bg-sky-900/30 rounded-l -z-0"
                                      style={{
                                        width: `${Math.min(100, (row.resultingTotalDemand / maxDeltaDemand) * 100)}%`,
                                      }}
                                    />
                                    <span className="relative z-10">
                                      {row.resultingTotalDemand.toFixed(2)}
                                    </span>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )
                      ) : dryRun.unallocatedSamples.length === 0 ? (
                        <div className="p-3 text-center text-emerald-700 dark:text-emerald-400 text-[11px]">
                          {isId
                            ? 'Semua titik pelanggan berhasil terjangkau oleh aturan saat ini.'
                            : 'All customer points are covered by the current rules.'}
                        </div>
                      ) : (
                        <table className="w-full text-[11px]">
                          <thead className="bg-slate-50 dark:bg-slate-950/50 text-slate-500 sticky top-0">
                            <tr>
                              <th className="text-left px-2.5 py-1.5 font-medium">SR</th>
                              <th className="text-right px-2 py-1.5 font-medium">
                                {isId ? 'Jarak' : 'Dist'}
                              </th>
                              <th className="text-left px-2 py-1.5 font-medium">
                                {isId ? 'Terdekat' : 'Nearest'}
                              </th>
                              <th className="text-left px-2.5 py-1.5 font-medium">
                                {isId ? 'Alasan' : 'Reason'}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {dryRun.unallocatedSamples.map((sample) => (
                              <tr key={sample.id}>
                                <td className="px-2.5 py-1 font-medium text-slate-800 dark:text-slate-200 truncate max-w-[140px]">
                                  {sample.label}
                                </td>
                                <td className="px-2 py-1 text-right font-mono text-slate-600 dark:text-slate-300">
                                  {sample.nearestDistanceM !== null ? `${sample.nearestDistanceM} m` : '—'}
                                </td>
                                <td className="px-2 py-1 font-mono text-slate-500">
                                  {sample.nearestAssetId ?? '—'}
                                </td>
                                <td className="px-2.5 py-1 text-amber-700 dark:text-amber-400 font-medium">
                                  {reasonLabel(sample.reason)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {applyMode === 'link-customers' && !activeDemandCfg.includeCustomerPoints && (
                <label className="flex items-start gap-2 p-2.5 rounded bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/70 text-[11px] text-amber-900 dark:text-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activateCustomerScenario}
                    onChange={(e) => setActivateCustomerScenario(e.target.checked)}
                    className="mt-0.5 accent-sky-600"
                  />
                  <span>
                    {isId
                      ? "Skenario demand aktif saat ini menonaktifkan titik pelanggan. Aktifkan 'includeCustomerPoints' otomatis saat menerapkan agar hasil simulasi ikut terhitung."
                      : "The active demand scenario currently excludes customer points. Enable 'includeCustomerPoints' automatically on apply so demands are simulated."}
                  </span>
                </label>
              )}

              <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 flex items-start gap-2">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-sky-600" />
                <span>
                  {applyMode === 'link-customers'
                    ? t.customerPoints.disconnectedNote
                    : isId
                      ? 'Mode ini menulis kebutuhan langsung ke junction dan menonaktifkan penghitungan ganda titik pelanggan di skenario demand aktif. Seluruh perubahan dapat dibatalkan dengan Undo (Ctrl+Z).'
                      : 'This mode writes demands directly to junctions and disables duplicate customer-point counting in the active demand scenario. Fully reversible via Undo (Ctrl+Z).'}
                </span>
              </div>
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenImportWizard();
                }}
                className="text-[11px] font-semibold text-sky-700 dark:text-cyan-300 hover:underline"
              >
                + {t.customerPoints.importNow}
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="button"
                  data-testid="alloc-execute-btn"
                  onClick={() => {
                    if (!dryRun) return;
                    if (onExecuteAllocationReport) {
                      onExecuteAllocationReport(dryRun, { activateCustomerScenario });
                    } else {
                      onExecuteAllocation(dryRun.updated, dryRun.allocatedCount);
                    }
                    onClose();
                  }}
                  className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded shadow-xs"
                >
                  {t.customerPoints.executeAllocation}
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
