import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Crosshair,
  FileUp,
  Info,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  AssetSelectionItem,
  CustomerAllocationRule,
  CustomerPoint,
  HydraulicNetwork,
} from '../engine/types';
import {
  allocateCustomerPoints,
  DEFAULT_ALLOCATION_RULES,
} from '../engine/reviewAndTools';
import { useI18n } from '../i18n/I18nContext';

export interface CustomerAllocationModalProps {
  isOpen: boolean;
  network: HydraulicNetwork;
  selectedAssets: AssetSelectionItem[];
  onClose: () => void;
  onOpenImportWizard: () => void;
  onExecuteAllocation: (updated: Record<string, CustomerPoint>, allocatedCount: number) => void;
}

export const CustomerAllocationModal: React.FC<CustomerAllocationModalProps> = ({
  isOpen,
  network,
  selectedAssets,
  onClose,
  onOpenImportWizard,
  onExecuteAllocation,
}) => {
  const { lang, t } = useI18n();
  const isId = lang === 'id';

  const [scope, setScope] = useState<'all' | 'unallocated' | 'selected'>('all');
  const [rules, setRules] = useState<CustomerAllocationRule[]>(() =>
    DEFAULT_ALLOCATION_RULES.map((r) => ({ ...r }))
  );

  const customers = useMemo(
    () => Object.values(network.customerPoints ?? {}),
    [network.customerPoints]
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
    return allocateCustomerPoints(network, {
      scope,
      selectedCustomerIds: selectedCustomerIds.size > 0 ? selectedCustomerIds : undefined,
      selectedPipeIds:
        scope === 'selected' && selectedPipeIds.size > 0 ? selectedPipeIds : undefined,
      rules,
    });
  }, [customers.length, network, scope, selectedCustomerIds, selectedPipeIds, rules]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.customerPoints.allocationTitle}
      className="fixed inset-0 z-[920] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200 dark:border-sky-800 rounded-xl shadow-2xl w-full max-w-lg max-h-[90dvh] flex flex-col overflow-hidden text-xs">
        <div className="px-4 sm:px-5 py-3.5 border-b border-sky-100 dark:border-slate-800 bg-sky-50/75 dark:bg-slate-950/60 flex items-center justify-between shrink-0">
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

        {/* Empty State Prompt (1:1 epanet-js "No Customer Points Found") */}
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
                      className={`px-2.5 py-1.5 rounded border text-center font-medium transition-colors disabled:opacity-40 ${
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
                    className="flex items-center gap-1 px-2 py-1 text-[11px] bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-cyan-300 border border-sky-200 dark:border-sky-800 rounded hover:bg-sky-100"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{t.customerPoints.addRule}</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {rules.map((rule, idx) => (
                    <div
                      key={rule.id}
                      className="p-2.5 rounded-lg border border-sky-200/80 dark:border-slate-800 bg-sky-50/30 dark:bg-slate-950/40 flex flex-wrap sm:flex-nowrap items-center gap-2"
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
                            className="w-full px-2 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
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

              {/* Dry-Run Preview Counts */}
              {dryRun && (
                <div className="grid grid-cols-2 gap-2.5 p-3 rounded-lg bg-sky-50/70 dark:bg-slate-950/60 border border-sky-200 dark:border-sky-900/60 font-mono">
                  <div>
                    <div className="text-[10px] text-slate-500 font-sans">
                      {t.customerPoints.allocatedCount}
                    </div>
                    <div className="text-base font-bold text-emerald-700 dark:text-emerald-400">
                      {dryRun.allocatedCount} / {customers.length}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-500 font-sans">
                      {isId ? 'Tidak Terjangkau' : 'Disconnected'}
                    </div>
                    <div className="text-base font-bold text-amber-700 dark:text-amber-400">
                      {dryRun.unallocatedCount}
                    </div>
                  </div>
                </div>
              )}

              <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-400 flex items-start gap-2">
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-sky-600" />
                <span>{t.customerPoints.disconnectedNote}</span>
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
                  onClick={() => {
                    if (!dryRun) return;
                    onExecuteAllocation(dryRun.updated, dryRun.allocatedCount);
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
