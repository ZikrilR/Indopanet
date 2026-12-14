import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ChevronDown,
  ChevronRight,
  Crosshair,
  GitMerge,
  LineChart,
  Link2,
  Mountain,
  MousePointerClick,
  PenTool,
  Plus,
  Scissors,
  Trash2,
  Unlink,
} from 'lucide-react';
import {
  AssetSelectionItem,
  ChemicalSourceType,
  CustomAttributeDef,
  CustomerPoint,
  DemandCategory,
  HydraulicNetwork,
  NetworkLink,
  NetworkNode,
  PipeStatus,
  PumpModeType,
  TimestepResult,
  ValveType,
} from '../engine/types';
import { computeCustomerDemandByNode } from '../engine/reviewAndTools';
import { PIPE_MATERIAL_PRESETS, suggestPipeRoughness } from '../engine/pipeLibraryPresets';
import { convertFlowUnitsToLpd, convertLpdToFlowUnits } from '../engine/customerImporters';
import { getUnitConversion } from '../engine/units';
import { latLngToUtm, utmToLatLng } from '../engine/utmProjection';
import { useI18n } from '../i18n/I18nContext';

export interface AssetInspectorPanelProps {
  network: HydraulicNetwork;
  timestep?: TimestepResult;
  selectedAssets: AssetSelectionItem[];
  onSelectAssets: (items: AssetSelectionItem[]) => void;
  onUpdateNode: (nodeId: string, patch: Partial<NetworkNode>) => void;
  onUpdateLink: (linkId: string, patch: Partial<NetworkLink>) => void;
  onUpdateCustomer: (cpId: string, patch: Partial<CustomerPoint>) => void;
  onDeleteSelected: () => void;
  onBatchUpdateSelected: (patch: {
    enabled?: boolean;
    elevation?: number;
    diameter?: number;
    roughness?: number;
    status?: PipeStatus;
    tag?: string;
    customAttribute?: { name: string; value: string | number | null };
  }) => void;
  onFetchDemSingle: (nodeId: string) => void;
  isFetchingDem: boolean;
  onZoomToAsset: (kind: 'node' | 'link' | 'customer', id: string) => void;
  onOpenGraphForAsset: (kind: 'node' | 'link', id: string) => void;
  onReverseLink: (linkId: string) => void;
  onSplitPipe: (pipeId: string) => void;
  onMergeTwoJunctions: (aId: string, bId: string) => void;
  onConnectCustomerPoint: (cpId: string, pipeId: string) => void;
  onDisconnectCustomerPoint: (cpId: string) => void;
  onRedrawPipe?: (pipeId: string) => void;
  onReconnectLink?: (linkId: string) => void;
}

function parseFiniteNum(
  raw: string,
  opts?: { min?: number; strictPositive?: boolean }
): number | null {
  if (raw.trim() === '') return null;
  const v = Number(raw);
  if (!Number.isFinite(v)) return null;
  if (opts?.strictPositive && v <= 0) return null;
  if (opts?.min !== undefined && v < opts.min) return null;
  return v;
}

const CollapsibleGroup: React.FC<{
  title: string;
  defaultOpen?: boolean;
  badge?: string;
  children: React.ReactNode;
}> = ({ title, defaultOpen = true, badge, children }) => {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border-t border-slate-100 dark:border-slate-800 pt-2.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-1.5 font-semibold text-slate-800 dark:text-slate-200 mb-2 text-left"
      >
        <span className="flex items-center gap-1">
          {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
          <span>{title}</span>
        </span>
        {badge && (
          <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-cyan-300">
            {badge}
          </span>
        )}
      </button>
      {open && <div className="space-y-2.5 pl-1">{children}</div>}
    </div>
  );
};

function matchesCustomAttrTarget(
  attr: CustomAttributeDef,
  assetKind: 'junction' | 'reservoir' | 'tank' | 'pipe' | 'pump' | 'valve' | 'customer-point'
): boolean {
  if (attr.appliesTo === 'all') return true;
  if (attr.appliesTo === 'node' && (assetKind === 'junction' || assetKind === 'reservoir' || assetKind === 'tank')) {
    return true;
  }
  if (attr.appliesTo === 'link' && (assetKind === 'pipe' || assetKind === 'pump' || assetKind === 'valve')) {
    return true;
  }
  return attr.appliesTo === assetKind;
}

export const AssetInspectorPanel: React.FC<AssetInspectorPanelProps> = ({
  network,
  timestep,
  selectedAssets,
  onSelectAssets,
  onUpdateNode,
  onUpdateLink,
  onUpdateCustomer,
  onDeleteSelected,
  onBatchUpdateSelected,
  onFetchDemSingle,
  isFetchingDem,
  onZoomToAsset,
  onOpenGraphForAsset,
  onReverseLink,
  onSplitPipe,
  onMergeTwoJunctions,
  onConnectCustomerPoint,
  onDisconnectCustomerPoint,
  onRedrawPipe,
  onReconnectLink,
}) => {
  const { lang, t } = useI18n();
  const isId = lang === 'id';
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const cpDemandMap = useMemo(() => computeCustomerDemandByNode(network), [network]);

  const [batchElev, setBatchElev] = useState(50);
  const [batchDiam, setBatchDiam] = useState(200);
  const [batchRough, setBatchRough] = useState(130);
  const [batchTag, setBatchTag] = useState(() => (isId ? 'DMA Baru' : 'New Zone'));
  const [batchCustomAttrName, setBatchCustomAttrName] = useState('');
  const [batchCustomAttrVal, setBatchCustomAttrVal] = useState('');
  const [connectPipeDraft, setConnectPipeDraft] = useState('');

  const single = selectedAssets.length === 1 ? selectedAssets[0] : null;
  const singleNode = single?.kind === 'node' ? network.nodes[single.id] : undefined;
  const singleLink = single?.kind === 'link' ? network.links[single.id] : undefined;
  const singleCustomer =
    single?.kind === 'customer' ? network.customerPoints?.[single.id] : undefined;

  // Multi-selection type summary
  const multiBreakdown = useMemo(() => {
    const groups: Record<string, AssetSelectionItem[]> = {
      junction: [],
      reservoir: [],
      tank: [],
      pipe: [],
      pump: [],
      valve: [],
      customer: [],
    };
    for (const item of selectedAssets) {
      if (item.kind === 'node') {
        const n = network.nodes[item.id];
        if (n) groups[n.type].push(item);
      } else if (item.kind === 'link') {
        const l = network.links[item.id];
        if (l) groups[l.type].push(item);
      } else if (item.kind === 'customer' && network.customerPoints?.[item.id]) {
        groups.customer.push(item);
      }
    }
    return groups;
  }, [selectedAssets, network.nodes, network.links, network.customerPoints]);

  if (selectedAssets.length === 0) {
    return (
      <div className="h-full flex flex-col items-center justify-center text-center px-3 py-8 text-slate-500 dark:text-slate-400">
        <MousePointerClick className="w-10 h-10 text-slate-400 mb-3 stroke-[1.5]" />
        <p className="text-xs font-medium text-slate-700 dark:text-slate-200 mb-5">
          {t.rightPanel.noAssetSelected}
        </p>

        <div className="space-y-3 text-left w-full max-w-[230px] text-[11px]">
          <div className="flex items-start gap-2.5">
            <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded shrink-0">
              1
            </kbd>
            <span>
              {isId
                ? 'Gunakan alat Select untuk memilih dan menyunting aset.'
                : 'Use the select tool and click on an asset to view and edit its details.'}
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded shrink-0">
              M
            </kbd>
            <span>
              {isId
                ? 'Pilih banyak aset sekaligus dengan Select Area.'
                : 'Select multiple assets with the area select tool and edit in batch.'}
            </span>
          </div>
          <div className="flex items-start gap-2.5">
            <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded shrink-0">
              Ctrl+K
            </kbd>
            <span>
              {isId
                ? 'Atau cari aset berdasarkan label ID dengan cepat.'
                : 'Or search assets by their label to quickly find and select them.'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  /* =========================================================
     MULTI-ASSET SELECTION INSPECTOR + BULK EDIT + MERGE
     ========================================================= */
  if (selectedAssets.length > 1) {
    const twoJunctions =
      selectedAssets.length === 2 && multiBreakdown.junction.length === 2
        ? multiBreakdown.junction.map((x) => x.id)
        : null;
    const hasNodes =
      multiBreakdown.junction.length + multiBreakdown.reservoir.length + multiBreakdown.tank.length > 0;
    const hasLinks =
      multiBreakdown.pipe.length + multiBreakdown.pump.length + multiBreakdown.valve.length > 0;
    const hasPipes = multiBreakdown.pipe.length > 0;
    const customAttrs = network.customAttributes ?? [];

    return (
      <div className="space-y-4">
        <div className="flex items-start justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-sky-600 dark:text-cyan-400 font-semibold">
              {t.rightPanel.multiAssetTitle}
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
              {selectedAssets.length} {isId ? 'Aset Dipilih' : 'Assets Selected'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onDeleteSelected}
            title={t.rightPanel.deleteAsset}
            className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Clickable Type Breakdown Filter Pills */}
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              { key: 'junction', label: 'Junction' },
              { key: 'reservoir', label: 'Reservoir' },
              { key: 'tank', label: 'Tank' },
              { key: 'pipe', label: isId ? 'Pipa' : 'Pipe' },
              { key: 'pump', label: isId ? 'Pompa' : 'Pump' },
              { key: 'valve', label: isId ? 'Katup' : 'Valve' },
              { key: 'customer', label: isId ? 'Pelanggan' : 'Customer' },
            ] as const
          )
            .filter((g) => multiBreakdown[g.key].length > 0)
            .map((g) => (
              <button
                key={g.key}
                type="button"
                onClick={() => onSelectAssets(multiBreakdown[g.key])}
                title={isId ? `Filter hanya ${g.label}` : `Filter to ${g.label} only`}
                className="px-2 py-1 rounded border border-sky-200 dark:border-sky-800 bg-sky-50/70 dark:bg-sky-950/40 text-sky-800 dark:text-cyan-200 hover:bg-sky-100 font-medium text-[11px]"
              >
                {g.label}: <strong className="font-mono">{multiBreakdown[g.key].length}</strong>
              </button>
            ))}
        </div>

        {/* Merge 2 Junctions Action */}
        {twoJunctions && (
          <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 space-y-2">
            <div className="text-[11px] text-sky-900 dark:text-cyan-200">
              {isId
                ? `Gabungkan ${twoJunctions[1]} ke ${twoJunctions[0]} (demand dijumlahkan, pipa tersambung ulang).`
                : `Merge ${twoJunctions[1]} into ${twoJunctions[0]} (sums demands & rewires connected links).`}
            </div>
            <button
              type="button"
              onClick={() => onMergeTwoJunctions(twoJunctions[0], twoJunctions[1])}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded"
            >
              <GitMerge className="w-3.5 h-3.5" />
              <span>{t.rightPanel.mergeJunctions}</span>
            </button>
          </div>
        )}

        <CollapsibleGroup title={t.rightPanel.bulkEditTitle} defaultOpen>
          <div className="flex items-center justify-between gap-2">
            <span className="text-slate-600 dark:text-slate-400">{t.rightPanel.activeTopology}</span>
            <div className="flex gap-1">
              <button
                type="button"
                onClick={() => onBatchUpdateSelected({ enabled: true })}
                className="px-2.5 py-1 rounded border border-emerald-300 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 font-medium"
              >
                {t.common.enabled}
              </button>
              <button
                type="button"
                onClick={() => onBatchUpdateSelected({ enabled: false })}
                className="px-2.5 py-1 rounded border border-slate-300 text-slate-600 dark:text-slate-300 hover:bg-slate-100 font-medium"
              >
                {t.common.disabled}
              </button>
            </div>
          </div>

          {hasNodes && (
            <div className="flex items-center gap-2">
              <input
                type="number"
                value={batchElev}
                onChange={(e) => {
                  const v = parseFiniteNum(e.target.value);
                  if (v !== null) setBatchElev(v);
                }}
                className="w-24 px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
              />
              <button
                type="button"
                onClick={() => onBatchUpdateSelected({ elevation: batchElev })}
                className="flex-1 px-2.5 py-1 bg-sky-600 hover:bg-sky-700 text-white font-medium rounded"
              >
                Set {isId ? 'Elevasi' : 'Elevation'} ({conv.lengthLabel})
              </button>
            </div>
          )}

          {hasPipes && (
            <>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={batchDiam}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { strictPositive: true });
                    if (v !== null) setBatchDiam(v);
                  }}
                  className="w-24 px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
                <button
                  type="button"
                  onClick={() => onBatchUpdateSelected({ diameter: batchDiam })}
                  className="flex-1 px-2.5 py-1 bg-sky-600 hover:bg-sky-700 text-white font-medium rounded"
                >
                  Set Diameter ({conv.diamLabel})
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0.001}
                  value={batchRough}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { strictPositive: true });
                    if (v !== null) setBatchRough(v);
                  }}
                  className="w-24 px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
                <button
                  type="button"
                  onClick={() => onBatchUpdateSelected({ roughness: batchRough })}
                  className="flex-1 px-2.5 py-1 bg-slate-800 dark:bg-slate-700 hover:bg-slate-900 text-white font-medium rounded"
                >
                  Set {isId ? 'Kekasaran' : 'Roughness'} ({network.options.headlossFormula})
                </button>
              </div>
            </>
          )}

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={batchTag}
              onChange={(e) => setBatchTag(e.target.value)}
              className="w-28 px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
            />
            <button
              type="button"
              onClick={() => onBatchUpdateSelected({ tag: batchTag })}
              className="flex-1 px-2.5 py-1 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium rounded"
            >
              Set {isId ? 'Zona / Tag' : 'Zone / Tag'}
            </button>
          </div>

          {hasLinks && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => onBatchUpdateSelected({ status: 'Open' })}
                className="py-1.5 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 rounded hover:bg-emerald-50 dark:hover:bg-emerald-950/30 font-medium"
              >
                {isId ? 'Buka Semua Link' : 'Open All Links'}
              </button>
              <button
                type="button"
                onClick={() => onBatchUpdateSelected({ status: 'Closed' })}
                className="py-1.5 border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 rounded hover:bg-red-50 dark:hover:bg-red-950/30 font-medium"
              >
                {isId ? 'Tutup Semua Link' : 'Close All Links'}
              </button>
            </div>
          )}

          {customAttrs.length > 0 && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
              <div className="text-[11px] font-semibold text-sky-700 dark:text-cyan-300">
                {t.rightPanel.customAttributesSection}
              </div>
              <select
                value={batchCustomAttrName}
                onChange={(e) => setBatchCustomAttrName(e.target.value)}
                className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
              >
                <option value="">-- {isId ? 'Pilih Atribut' : 'Select Attribute'} --</option>
                {customAttrs.map((a) => (
                  <option key={a.id} value={a.name}>
                    {a.name} ({a.type})
                  </option>
                ))}
              </select>
              {batchCustomAttrName && (
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={batchCustomAttrVal}
                    onChange={(e) => setBatchCustomAttrVal(e.target.value)}
                    placeholder={isId ? 'Nilai baru...' : 'Value...'}
                    className="flex-1 min-w-0 px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const def = customAttrs.find((a) => a.name === batchCustomAttrName);
                      let val: string | number | null;
                      if (batchCustomAttrVal === '') {
                        val = null;
                      } else if (def?.type === 'number') {
                        const parsed = parseFiniteNum(batchCustomAttrVal);
                        if (parsed === null) return;
                        val = parsed;
                      } else {
                        val = batchCustomAttrVal;
                      }
                      onBatchUpdateSelected({
                        customAttribute: { name: batchCustomAttrName, value: val },
                      });
                    }}
                    className="px-2.5 py-1 bg-sky-600 text-white rounded font-medium"
                  >
                    {t.common.apply}
                  </button>
                </div>
              )}
            </div>
          )}
        </CollapsibleGroup>
      </div>
    );
  }

  /* =========================================================
     HELPER: Render Custom Attributes Section
     ========================================================= */
  const renderCustomAttributesSection = (
    targetKind: 'junction' | 'reservoir' | 'tank' | 'pipe' | 'pump' | 'valve' | 'customer-point',
    values: Record<string, string | number | null> | undefined,
    onSetMap: (nextMap: Record<string, string | number | null>) => void
  ) => {
    const attrs = (network.customAttributes ?? []).filter((a) =>
      matchesCustomAttrTarget(a, targetKind)
    );
    if (attrs.length === 0) return null;

    return (
      <CollapsibleGroup title={t.rightPanel.customAttributesSection} badge={String(attrs.length)}>
        {attrs.map((attr) => {
          const curVal = values?.[attr.name];
          return (
            <div key={attr.id}>
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[11px] text-slate-500">
                  {attr.name}
                  {attr.unit ? ` (${attr.unit})` : ''}
                </label>
                {attr.nullable !== false && (
                  <button
                    type="button"
                    onClick={() => onSetMap({ ...(values ?? {}), [attr.name]: null })}
                    className="text-[10px] text-sky-600 dark:text-cyan-400 hover:underline"
                  >
                    Set Null
                  </button>
                )}
              </div>
              <input
                type={attr.type === 'number' ? 'number' : 'text'}
                placeholder={curVal === null ? 'NULL' : isId ? '(kosong)' : '(empty)'}
                value={curVal === null || curVal === undefined ? '' : curVal}
                onChange={(e) => {
                  const raw = e.target.value;
                  const nextMap = { ...(values ?? {}) };
                  if (raw === '') {
                    nextMap[attr.name] = null;
                  } else if (attr.type === 'number') {
                    const parsed = parseFiniteNum(raw);
                    if (parsed === null) return;
                    nextMap[attr.name] = parsed;
                  } else {
                    nextMap[attr.name] = raw;
                  }
                  onSetMap(nextMap);
                }}
                className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
              />
            </div>
          );
        })}
      </CollapsibleGroup>
    );
  };

  /* =========================================================
     SINGLE CUSTOMER POINT INSPECTOR
     ========================================================= */
  if (singleCustomer) {
    const allocNodeRes = singleCustomer.allocatedNodeId
      ? timestep?.nodes[singleCustomer.allocatedNodeId]
      : undefined;
    const lpdValue = convertFlowUnitsToLpd(singleCustomer.baseDemand, network.options.flowUnits);
    const allPipes = Object.values(network.links).filter((l) => l.type === 'pipe');

    return (
      <div className="space-y-3">
        <div className="flex items-start justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              {t.mapTools.customerPoint}
            </span>
            <h3 className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">
              {singleCustomer.id}
            </h3>
          </div>
          <button
            type="button"
            onClick={onDeleteSelected}
            aria-label={t.rightPanel.deleteAsset}
            className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {allocNodeRes && (
          <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-teal-50/60 dark:bg-slate-950/60 border border-teal-200/70 dark:border-teal-900/60 font-mono">
            <div>
              <div className="text-[10px] text-slate-500">
                {isId ? 'Tekanan Node' : 'Service Pressure'} ({conv.pressureLabel})
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {allocNodeRes.pressure.toFixed(2)}
              </div>
            </div>
            <div>
              <div className="text-[10px] text-slate-500">Water Age</div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {allocNodeRes.waterAge.toFixed(1)} h
              </div>
            </div>
          </div>
        )}

        <CollapsibleGroup title={t.rightPanel.activeTopology}>
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-[11px] text-slate-600 dark:text-slate-300">
              {t.rightPanel.activeTopologyDesc}
            </span>
            <input
              type="checkbox"
              checked={singleCustomer.enabled !== false}
              onChange={(e) => onUpdateCustomer(singleCustomer.id, { enabled: e.target.checked })}
              className="accent-sky-600"
            />
          </label>
        </CollapsibleGroup>

        <CollapsibleGroup title={t.rightPanel.modelAttributes}>
          <div>
            <label className="block text-[11px] text-slate-500 mb-0.5">
              {isId ? 'Nama / Label Pelanggan' : 'Customer Label'}
            </label>
            <input
              type="text"
              value={singleCustomer.label}
              onChange={(e) => onUpdateCustomer(singleCustomer.id, { label: e.target.value })}
              className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-500 mb-0.5">
                {isId ? 'No. Sambungan' : 'Account No.'}
              </label>
              <input
                type="text"
                value={singleCustomer.customerNumber || ''}
                onChange={(e) =>
                  onUpdateCustomer(singleCustomer.id, { customerNumber: e.target.value })
                }
                className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-0.5">
                {isId ? 'Golongan Tarif' : 'Tariff'}
              </label>
              <input
                type="text"
                value={singleCustomer.tariffClass || ''}
                onChange={(e) =>
                  onUpdateCustomer(singleCustomer.id, { tariffClass: e.target.value })
                }
                className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-0.5">
              {isId ? 'Zona / Tag' : 'Zone / Tag'}
            </label>
            <input
              type="text"
              value={singleCustomer.zone || ''}
              onChange={(e) => onUpdateCustomer(singleCustomer.id, { zone: e.target.value })}
              className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
            />
          </div>
        </CollapsibleGroup>

        <CollapsibleGroup title={t.rightPanel.demands}>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-slate-500 mb-0.5">
                Demand ({conv.flowLabel})
              </label>
              <input
                type="number"
                step="0.001"
                min={0}
                value={singleCustomer.baseDemand}
                onChange={(e) => {
                  const v = parseFiniteNum(e.target.value, { min: 0 });
                  if (v !== null) onUpdateCustomer(singleCustomer.id, { baseDemand: v });
                }}
                className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-0.5">
                {isId ? 'Ekivalen (l/d)' : 'Daily Demand (l/d)'}
              </label>
              <input
                type="number"
                step="10"
                min={0}
                value={lpdValue}
                onChange={(e) => {
                  const nextLpd = parseFiniteNum(e.target.value, { min: 0 });
                  if (nextLpd === null) return;
                  const converted = convertLpdToFlowUnits(nextLpd, network.options.flowUnits);
                  onUpdateCustomer(singleCustomer.id, { baseDemand: converted });
                }}
                className="w-full px-2 py-1 font-mono bg-sky-50/60 dark:bg-slate-800 border border-sky-200 dark:border-slate-700 rounded"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-0.5">Demand Pattern</label>
            <select
              value={singleCustomer.patternId || ''}
              onChange={(e) =>
                onUpdateCustomer(singleCustomer.id, { patternId: e.target.value || undefined })
              }
              className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
            >
              <option value="">{isId ? '(Konstan)' : '(Constant)'}</option>
              {Object.keys(network.patterns).map((pid) => (
                <option key={pid} value={pid}>
                  {pid}
                </option>
              ))}
            </select>
          </div>
        </CollapsibleGroup>

        <CollapsibleGroup title={isId ? 'Alokasi Pipa & Junction' : 'Connection & Allocation'}>
          <div className="p-2 rounded bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 space-y-1 text-[11px] font-mono">
            <div className="flex justify-between">
              <span className="text-slate-500">{isId ? 'Pipa' : 'Pipe'}:</span>
              <span className="font-semibold">{singleCustomer.allocatedPipeId || '—'}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Junction:</span>
              <span className="font-semibold">{singleCustomer.allocatedNodeId || '—'}</span>
            </div>
          </div>

          <div className="flex gap-1.5">
            <select
              value={connectPipeDraft || singleCustomer.allocatedPipeId || ''}
              onChange={(e) => setConnectPipeDraft(e.target.value)}
              className="flex-1 min-w-0 px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
            >
              <option value="">{isId ? '-- Pilih Pipa --' : '-- Choose Pipe --'}</option>
              {allPipes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.id} ({p.fromNode}→{p.toNode})
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={!(connectPipeDraft || singleCustomer.allocatedPipeId)}
              onClick={() => {
                const targetPipe = connectPipeDraft || singleCustomer.allocatedPipeId;
                if (targetPipe) onConnectCustomerPoint(singleCustomer.id, targetPipe);
              }}
              className="px-2.5 py-1 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded disabled:opacity-40 flex items-center gap-1"
            >
              <Link2 className="w-3 h-3" />
              <span>{t.rightPanel.connectReconnect}</span>
            </button>
          </div>

          {singleCustomer.allocatedPipeId && (
            <button
              type="button"
              onClick={() => onDisconnectCustomerPoint(singleCustomer.id)}
              className="w-full flex items-center justify-center gap-1.5 py-1.5 border border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-300 rounded hover:bg-amber-50 dark:hover:bg-amber-950/30 font-medium"
            >
              <Unlink className="w-3.5 h-3.5" />
              <span>{t.rightPanel.disconnect}</span>
            </button>
          )}
        </CollapsibleGroup>

        {renderCustomAttributesSection(
          'customer-point',
          singleCustomer.customAttributes,
          (nextMap) => onUpdateCustomer(singleCustomer.id, { customAttributes: nextMap })
        )}

        <CollapsibleGroup title={t.rightPanel.actionsSection}>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onZoomToAsset('customer', singleCustomer.id)}
              className="flex items-center justify-center gap-1 py-1.5 border border-sky-200 dark:border-slate-700 rounded hover:bg-sky-50 dark:hover:bg-slate-800"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>{t.rightPanel.zoomTo}</span>
            </button>
            <button
              type="button"
              onClick={onDeleteSelected}
              className="flex items-center justify-center gap-1 py-1.5 border border-red-200 dark:border-red-900 text-red-600 rounded hover:bg-red-50 dark:hover:bg-red-950/40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.rightPanel.deleteAsset}</span>
            </button>
          </div>
        </CollapsibleGroup>
      </div>
    );
  }

  /* =========================================================
     SINGLE NODE INSPECTOR (Junction / Reservoir / Tank)
     ========================================================= */
  if (singleNode) {
    const nodeSim = timestep?.nodes[singleNode.id];
    const chemSrc = singleNode.chemicalSource;

    return (
      <div className="space-y-3">
        <div className="flex items-start justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-600 dark:text-cyan-400">
              {singleNode.type}
            </span>
            <h3 className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">
              {singleNode.id}
            </h3>
          </div>
          <button
            type="button"
            onClick={onDeleteSelected}
            aria-label={t.rightPanel.deleteAsset}
            className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Simulation Results Section */}
        {nodeSim && (
          <CollapsibleGroup title={t.rightPanel.simResults}>
            <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-sky-50/60 dark:bg-slate-950/60 border border-sky-200/70 dark:border-sky-900/60 font-mono">
              <div>
                <div className="text-[10px] text-slate-500">
                  {isId ? 'Tekanan' : 'Pressure'} ({conv.pressureLabel})
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {nodeSim.pressure.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Head ({conv.lengthLabel})</div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {nodeSim.head.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Demand ({conv.flowLabel})</div>
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                  {nodeSim.demand.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Water Age</div>
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                  {nodeSim.waterAge.toFixed(1)} h
                </div>
              </div>
              {singleNode.type === 'tank' && nodeSim.tankLevel !== undefined && (
                <div className="col-span-2 pt-1 border-t border-sky-200/60 dark:border-sky-900/50 flex items-center justify-between">
                  <span className="text-[10px] text-slate-500">
                    {isId ? 'Level Tangki' : 'Tank Level'}
                  </span>
                  <span className="text-xs font-bold text-sky-700 dark:text-cyan-300">
                    {nodeSim.tankLevel.toFixed(2)} {conv.lengthLabel} (
                    {(nodeSim.tankPercent ?? 0).toFixed(0)}%)
                  </span>
                </div>
              )}
              {network.options.qualityType !== 'NONE' && (
                <div className="col-span-2 pt-1 border-t border-sky-200/60 dark:border-sky-900/50 flex items-center justify-between">
                  <span className="text-[10px] text-slate-500">
                    {network.options.qualityType === 'TRACE'
                      ? 'Source Trace'
                      : network.options.chemicalName}
                  </span>
                  <span className="text-xs font-semibold text-sky-700 dark:text-cyan-300 tabular-nums">
                    {network.options.qualityType === 'TRACE'
                      ? `${nodeSim.quality.toFixed(1)}%`
                      : `${nodeSim.quality.toFixed(2)} ${network.options.massUnits || 'mg/L'}`}
                  </span>
                </div>
              )}
            </div>
          </CollapsibleGroup>
        )}

        <CollapsibleGroup title={t.rightPanel.activeTopology}>
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-[11px] text-slate-600 dark:text-slate-300">
              {t.rightPanel.activeTopologyDesc}
            </span>
            <input
              type="checkbox"
              checked={singleNode.enabled !== false}
              onChange={(e) => onUpdateNode(singleNode.id, { enabled: e.target.checked })}
              className="accent-sky-600"
            />
          </label>
        </CollapsibleGroup>

        <CollapsibleGroup title={t.rightPanel.modelAttributes}>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] text-slate-500">
                {isId ? 'Elevasi' : 'Elevation'} ({conv.lengthLabel})
              </label>
              <button
                type="button"
                disabled={isFetchingDem}
                onClick={() => onFetchDemSingle(singleNode.id)}
                className="flex items-center gap-1 text-[10px] font-semibold text-sky-600 dark:text-cyan-400 hover:underline disabled:opacity-50"
              >
                <Mountain className="w-3 h-3" />
                <span>{isId ? 'Ambil DEM' : 'Fetch DEM'}</span>
              </button>
            </div>
            <input
              type="number"
              step="0.1"
              value={singleNode.elevation}
              onChange={(e) => {
                const v = parseFiniteNum(e.target.value);
                if (v !== null) onUpdateNode(singleNode.id, { elevation: v });
              }}
              className="w-full px-2.5 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
            />
          </div>

          {singleNode.type === 'junction' && (
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[11px] text-slate-500">Emitter Coeff</label>
                <button
                  type="button"
                  onClick={() => onUpdateNode(singleNode.id, { emitterCoeff: null })}
                  className="text-[10px] text-sky-600 dark:text-cyan-400 hover:underline"
                >
                  Null
                </button>
              </div>
              <input
                type="number"
                step="0.05"
                min={0}
                placeholder="Null"
                value={singleNode.emitterCoeff ?? ''}
                onChange={(e) => {
                  if (e.target.value === '') {
                    onUpdateNode(singleNode.id, { emitterCoeff: null });
                  } else {
                    const v = parseFiniteNum(e.target.value, { min: 0 });
                    if (v !== null) onUpdateNode(singleNode.id, { emitterCoeff: v });
                  }
                }}
                className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
              />
            </div>
          )}

          {singleNode.type === 'tank' && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">Init Level</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={singleNode.initLevel}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { min: 0 });
                    if (v !== null) onUpdateNode(singleNode.id, { initLevel: v });
                  }}
                  className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">Diameter</label>
                <input
                  type="number"
                  step="0.5"
                  min={0.1}
                  value={singleNode.diameter}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { strictPositive: true });
                    if (v !== null) onUpdateNode(singleNode.id, { diameter: v });
                  }}
                  className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">Min Level</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={singleNode.minLevel}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { min: 0 });
                    if (v !== null) onUpdateNode(singleNode.id, { minLevel: v });
                  }}
                  className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">Max Level</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={singleNode.maxLevel}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { min: 0 });
                    if (v !== null) onUpdateNode(singleNode.id, { maxLevel: v });
                  }}
                  className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">Min Volume</label>
                <input
                  type="number"
                  step="1"
                  min={0}
                  value={singleNode.minVolume}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { min: 0 });
                    if (v !== null) onUpdateNode(singleNode.id, { minVolume: v });
                  }}
                  className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">Volume Curve</label>
                <select
                  value={singleNode.volumeCurveId || ''}
                  onChange={(e) =>
                    onUpdateNode(singleNode.id, { volumeCurveId: e.target.value || undefined })
                  }
                  className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  <option value="">(Cylinder)</option>
                  {Object.values(network.curves)
                    .filter((c) => c.curveType === 'VOLUME')
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id}
                      </option>
                    ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] text-slate-500 mb-0.5">
              {isId ? 'Zona / Tag' : 'Zone / Tag'}
            </label>
            <input
              type="text"
              value={singleNode.tag || ''}
              placeholder={isId ? 'cth. DMA Tengah' : 'e.g. Zone A'}
              onChange={(e) => onUpdateNode(singleNode.id, { tag: e.target.value })}
              className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-0.5">
              {isId ? 'Catatan / Deskripsi' : 'Description'}
            </label>
            <input
              type="text"
              value={singleNode.description || ''}
              onChange={(e) => onUpdateNode(singleNode.id, { description: e.target.value })}
              className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
            />
          </div>

          {(() => {
            const prefZone = network.coordinateBounds?.preferredUtmZone;
            const utm = latLngToUtm(
              singleNode.lat,
              singleNode.lng,
              prefZone && prefZone !== 'auto' ? prefZone : undefined
            );
            return (
              <div className="p-2 rounded border border-sky-200/80 dark:border-slate-800 bg-sky-50/40 dark:bg-slate-950/40 space-y-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-semibold text-sky-900 dark:text-cyan-300">
                    {isId ? 'Koordinat Lokasi' : 'Coordinates'}
                  </span>
                  <span className="font-mono text-slate-500">
                    UTM {utm.zoneId} · EPSG:{utm.epsg}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-[10px] text-slate-500">Easting X (m)</label>
                    <input
                      type="number"
                      step="1"
                      aria-label="UTM Easting X"
                      value={utm.easting}
                      onChange={(e) => {
                        const nextE = Number(e.target.value);
                        if (!Number.isFinite(nextE)) return;
                        const pt = utmToLatLng(nextE, utm.northing, utm.zoneId);
                        onUpdateNode(singleNode.id, { lat: pt.lat, lng: pt.lng });
                      }}
                      className="w-full px-1.5 py-1 font-mono text-[11px] bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">Northing Y (m)</label>
                    <input
                      type="number"
                      step="1"
                      aria-label="UTM Northing Y"
                      value={utm.northing}
                      onChange={(e) => {
                        const nextN = Number(e.target.value);
                        if (!Number.isFinite(nextN)) return;
                        const pt = utmToLatLng(utm.easting, nextN, utm.zoneId);
                        onUpdateNode(singleNode.id, { lat: pt.lat, lng: pt.lng });
                      }}
                      className="w-full px-1.5 py-1 font-mono text-[11px] bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 rounded"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <div>
                    <label className="block text-[10px] text-slate-500">Lat (WGS84)</label>
                    <input
                      type="number"
                      step="0.0001"
                      aria-label="WGS84 Latitude"
                      value={Number(singleNode.lat.toFixed(6))}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v >= -85 && v <= 85) {
                          onUpdateNode(singleNode.id, { lat: v });
                        }
                      }}
                      className="w-full px-1.5 py-1 font-mono text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500">Lng (WGS84)</label>
                    <input
                      type="number"
                      step="0.0001"
                      aria-label="WGS84 Longitude"
                      value={Number(singleNode.lng.toFixed(6))}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        if (Number.isFinite(v) && v >= -180 && v <= 180) {
                          onUpdateNode(singleNode.id, { lng: v });
                        }
                      }}
                      className="w-full px-1.5 py-1 font-mono text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                </div>
              </div>
            );
          })()}
        </CollapsibleGroup>

        {/* Junction Demands + Multi-Category Demands */}
        {singleNode.type === 'junction' && (
          <CollapsibleGroup
            title={t.rightPanel.demands}
            badge={
              singleNode.demandCategories?.length
                ? `+${singleNode.demandCategories.length}`
                : undefined
            }
          >
            <div>
              <label className="block text-[11px] text-slate-500 mb-0.5">
                Base Demand ({conv.flowLabel})
              </label>
              <input
                type="number"
                step="0.1"
                value={singleNode.baseDemand}
                onChange={(e) => {
                  const v = parseFiniteNum(e.target.value);
                  if (v !== null) onUpdateNode(singleNode.id, { baseDemand: v });
                }}
                className="w-full px-2.5 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
              />
              {(cpDemandMap[singleNode.id] || 0) > 0 && (
                <div className="text-[10px] text-teal-700 dark:text-teal-400 mt-1 font-mono">
                  + {(cpDemandMap[singleNode.id] || 0).toFixed(3)} {conv.flowLabel}{' '}
                  {isId ? 'dari Titik Pelanggan' : 'from Customer Points'}
                </div>
              )}
            </div>

            <div>
              <label className="block text-[11px] text-slate-500 mb-0.5">Demand Pattern</label>
              <select
                value={singleNode.patternId || ''}
                onChange={(e) =>
                  onUpdateNode(singleNode.id, { patternId: e.target.value || undefined })
                }
                className="w-full px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
              >
                <option value="">{isId ? '(Konstan)' : '(Constant)'}</option>
                {Object.keys(network.patterns).map((pid) => (
                  <option key={pid} value={pid}>
                    {pid}
                  </option>
                ))}
              </select>
            </div>

            {/* Additional Demand Categories */}
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {t.rightPanel.demandCategories}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const nextCat: DemandCategory = {
                      id: `dc_${Date.now()}`,
                      baseDemand: 1.0,
                      categoryName: `Cat ${(singleNode.demandCategories?.length ?? 0) + 1}`,
                    };
                    onUpdateNode(singleNode.id, {
                      demandCategories: [...(singleNode.demandCategories ?? []), nextCat],
                    });
                  }}
                  className="flex items-center gap-0.5 text-[10px] text-sky-600 dark:text-cyan-400 hover:underline font-semibold"
                >
                  <Plus className="w-3 h-3" />
                  <span>{t.common.add}</span>
                </button>
              </div>
              {(singleNode.demandCategories ?? []).map((cat, idx) => (
                <div
                  key={cat.id}
                  className="p-2 rounded bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 space-y-1"
                >
                  <div className="flex items-center gap-1">
                    <input
                      type="text"
                      value={cat.categoryName || ''}
                      placeholder={isId ? 'Kategori' : 'Category'}
                      onChange={(e) => {
                        const next = [...(singleNode.demandCategories ?? [])];
                        next[idx] = { ...cat, categoryName: e.target.value };
                        onUpdateNode(singleNode.id, { demandCategories: next });
                      }}
                      className="flex-1 min-w-0 px-1.5 py-0.5 text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const next = (singleNode.demandCategories ?? []).filter(
                          (x) => x.id !== cat.id
                        );
                        onUpdateNode(singleNode.id, { demandCategories: next });
                      }}
                      className="text-red-500 hover:text-red-700 p-0.5"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    <input
                      type="number"
                      step="0.1"
                      value={cat.baseDemand}
                      onChange={(e) => {
                        const v = parseFiniteNum(e.target.value);
                        if (v === null) return;
                        const next = [...(singleNode.demandCategories ?? [])];
                        next[idx] = { ...cat, baseDemand: v };
                        onUpdateNode(singleNode.id, { demandCategories: next });
                      }}
                      className="px-1.5 py-0.5 font-mono text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                    <select
                      value={cat.patternId || ''}
                      onChange={(e) => {
                        const next = [...(singleNode.demandCategories ?? [])];
                        next[idx] = { ...cat, patternId: e.target.value || undefined };
                        onUpdateNode(singleNode.id, { demandCategories: next });
                      }}
                      className="px-1.5 py-0.5 text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    >
                      <option value="">{isId ? '(Konstan)' : '(Constant)'}</option>
                      {Object.keys(network.patterns).map((pid) => (
                        <option key={pid} value={pid}>
                          {pid}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </CollapsibleGroup>
        )}

        {/* Reservoir Head Section */}
        {singleNode.type === 'reservoir' && (
          <CollapsibleGroup title={t.rightPanel.head}>
            <div>
              <label className="block text-[11px] text-slate-500 mb-0.5">
                Total Head ({conv.lengthLabel})
              </label>
              <input
                type="number"
                step="0.5"
                value={singleNode.head}
                onChange={(e) => {
                  const v = parseFiniteNum(e.target.value);
                  if (v !== null) onUpdateNode(singleNode.id, { head: v });
                }}
                className="w-full px-2.5 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-500 mb-0.5">Head Pattern</label>
              <select
                value={singleNode.patternId || ''}
                onChange={(e) =>
                  onUpdateNode(singleNode.id, { patternId: e.target.value || undefined })
                }
                className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
              >
                <option value="">{isId ? '(Konstan)' : '(Constant)'}</option>
                {Object.keys(network.patterns).map((pid) => (
                  <option key={pid} value={pid}>
                    {pid}
                  </option>
                ))}
              </select>
            </div>
          </CollapsibleGroup>
        )}

        {/* Tank Model Section */}
        {singleNode.type === 'tank' && (
          <CollapsibleGroup title={t.rightPanel.tankModel}>
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="text-[11px] text-slate-600 dark:text-slate-300">
                {t.rightPanel.canOverflow}
              </span>
              <input
                type="checkbox"
                checked={Boolean(singleNode.canOverflow)}
                onChange={(e) => onUpdateNode(singleNode.id, { canOverflow: e.target.checked })}
                className="accent-sky-600"
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">
                  {t.rightPanel.mixingModel}
                </label>
                <select
                  value={singleNode.mixingModel || 'MIXED'}
                  onChange={(e) =>
                    onUpdateNode(singleNode.id, {
                      mixingModel: e.target.value as 'MIXED' | '2COMP' | 'FIFO' | 'LIFO',
                    })
                  }
                  className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  <option value="MIXED">MIXED</option>
                  <option value="2COMP">2COMP</option>
                  <option value="FIFO">FIFO</option>
                  <option value="LIFO">LIFO</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">Mixing Fraction</label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  max={1}
                  placeholder="1.0"
                  value={singleNode.mixingFraction ?? ''}
                  onChange={(e) => {
                    if (e.target.value === '') {
                      onUpdateNode(singleNode.id, { mixingFraction: undefined });
                    } else {
                      const v = parseFiniteNum(e.target.value, { min: 0 });
                      if (v !== null && v <= 1) onUpdateNode(singleNode.id, { mixingFraction: v });
                    }
                  }}
                  className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-0.5">
                <label className="text-[11px] text-slate-500">Tank Bulk Coeff (/d)</label>
                <button
                  type="button"
                  onClick={() => onUpdateNode(singleNode.id, { tankKBulk: null })}
                  className="text-[10px] text-sky-600 dark:text-cyan-400 hover:underline"
                >
                  Null
                </button>
              </div>
              <input
                type="number"
                step="0.1"
                placeholder="Null"
                value={singleNode.tankKBulk ?? ''}
                onChange={(e) => {
                  if (e.target.value === '') {
                    onUpdateNode(singleNode.id, { tankKBulk: null });
                  } else {
                    const v = parseFiniteNum(e.target.value);
                    if (v !== null) onUpdateNode(singleNode.id, { tankKBulk: v });
                  }
                }}
                className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
              />
            </div>
          </CollapsibleGroup>
        )}

        {/* Water Quality Section (Init Quality + Chemical Source Injection) */}
        <CollapsibleGroup title={t.rightPanel.waterQuality} defaultOpen={Boolean(chemSrc)}>
          <div>
            <div className="flex items-center justify-between mb-0.5">
              <label className="text-[11px] text-slate-500">{t.rightPanel.initialQuality}</label>
              <button
                type="button"
                onClick={() => onUpdateNode(singleNode.id, { initQuality: null })}
                className="text-[10px] text-sky-600 dark:text-cyan-400 hover:underline"
              >
                Null
              </button>
            </div>
            <input
              type="number"
              step="0.1"
              min={0}
              placeholder="Null"
              value={singleNode.initQuality ?? ''}
              onChange={(e) => {
                if (e.target.value === '') {
                  onUpdateNode(singleNode.id, { initQuality: null });
                } else {
                  const v = parseFiniteNum(e.target.value, { min: 0 });
                  if (v !== null) onUpdateNode(singleNode.id, { initQuality: v });
                }
              }}
              className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
            />
          </div>

          <div className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-2">
            <label className="flex items-center justify-between cursor-pointer font-medium text-[11px]">
              <span>{t.rightPanel.chemicalSource}</span>
              <input
                type="checkbox"
                checked={Boolean(chemSrc)}
                onChange={(e) =>
                  onUpdateNode(singleNode.id, {
                    chemicalSource: e.target.checked
                      ? { type: 'CONCEN', strength: 1.0 }
                      : undefined,
                  })
                }
                className="accent-sky-600"
              />
            </label>
            {chemSrc && (
              <div className="grid grid-cols-2 gap-1.5">
                <div>
                  <label className="block text-[10px] text-slate-500">{t.rightPanel.sourceType}</label>
                  <select
                    value={chemSrc.type}
                    onChange={(e) =>
                      onUpdateNode(singleNode.id, {
                        chemicalSource: { ...chemSrc, type: e.target.value as ChemicalSourceType },
                      })
                    }
                    className="w-full px-1.5 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="CONCEN">CONCEN</option>
                    <option value="MASS">MASS</option>
                    <option value="SETPOINT">SETPOINT</option>
                    <option value="FLOWPACED">FLOWPACED</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500">
                    {t.rightPanel.sourceStrength}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={chemSrc.strength}
                    onChange={(e) => {
                      const v = parseFiniteNum(e.target.value, { min: 0 });
                      if (v !== null) {
                        onUpdateNode(singleNode.id, {
                          chemicalSource: { ...chemSrc, strength: v },
                        });
                      }
                    }}
                    className="w-full px-1.5 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] text-slate-500">
                    {t.rightPanel.sourcePattern}
                  </label>
                  <select
                    value={chemSrc.patternId || ''}
                    onChange={(e) =>
                      onUpdateNode(singleNode.id, {
                        chemicalSource: { ...chemSrc, patternId: e.target.value || undefined },
                      })
                    }
                    className="w-full px-1.5 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="">{isId ? '(Konstan)' : '(Constant)'}</option>
                    {Object.keys(network.patterns).map((pid) => (
                      <option key={pid} value={pid}>
                        {pid}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
          </div>
        </CollapsibleGroup>

        {renderCustomAttributesSection(singleNode.type, singleNode.customAttributes, (nextMap) =>
          onUpdateNode(singleNode.id, { customAttributes: nextMap })
        )}

        <CollapsibleGroup title={t.rightPanel.actionsSection}>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={() => onZoomToAsset('node', singleNode.id)}
              className="flex items-center justify-center gap-1 py-1.5 border border-sky-200 dark:border-slate-700 rounded hover:bg-sky-50 dark:hover:bg-slate-800"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>{t.rightPanel.zoomTo}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenGraphForAsset('node', singleNode.id)}
              className="flex items-center justify-center gap-1 py-1.5 border border-sky-200 dark:border-slate-700 rounded hover:bg-sky-50 dark:hover:bg-slate-800"
            >
              <LineChart className="w-3.5 h-3.5" />
              <span>{t.rightPanel.openGraph}</span>
            </button>
            <button
              type="button"
              onClick={onDeleteSelected}
              className="flex items-center justify-center gap-1 py-1.5 border border-red-200 dark:border-red-900 text-red-600 rounded hover:bg-red-50 dark:hover:bg-red-950/40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.rightPanel.deleteAsset}</span>
            </button>
          </div>
        </CollapsibleGroup>
      </div>
    );
  }

  /* =========================================================
     SINGLE LINK INSPECTOR (Pipe / Pump / Valve)
     ========================================================= */
  if (singleLink) {
    const linkSim = timestep?.links[singleLink.id];

    return (
      <div className="space-y-3">
        <div className="flex items-start justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-sky-600 dark:text-cyan-400">
              {singleLink.type} · {singleLink.fromNode} → {singleLink.toNode}
            </span>
            <h3 className="text-base font-bold font-mono text-slate-900 dark:text-slate-100">
              {singleLink.id}
            </h3>
          </div>
          <button
            type="button"
            onClick={onDeleteSelected}
            aria-label={t.rightPanel.deleteAsset}
            className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Simulation Results */}
        {linkSim && (
          <CollapsibleGroup title={t.rightPanel.simResults}>
            <div className="grid grid-cols-2 gap-2 p-2.5 rounded-lg bg-sky-50/60 dark:bg-slate-950/60 border border-sky-200/70 dark:border-sky-900/60 font-mono">
              <div>
                <div className="text-[10px] text-slate-500">
                  {isId ? 'Debit' : 'Flow'} ({conv.flowLabel})
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {linkSim.flow.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">
                  {isId ? 'Kecepatan' : 'Velocity'} ({conv.velocityLabel})
                </div>
                <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {linkSim.velocity.toFixed(2)}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Unit Headloss</div>
                <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                  {linkSim.unitHeadloss.toFixed(2)} {conv.headlossLabel}
                </div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Status</div>
                <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  {linkSim.status}
                </div>
              </div>
              {linkSim.frictionFactor !== undefined && (
                <div className="col-span-2 pt-1 border-t border-sky-200/60 dark:border-sky-900/50 flex items-center justify-between">
                  <span className="text-[10px] text-slate-500">
                    {singleLink.type === 'pump'
                      ? isId
                        ? 'Daya Pompa'
                        : 'Pump Power'
                      : isId
                        ? 'Faktor Gesekan'
                        : 'Friction Factor'}
                  </span>
                  <span className="text-xs font-semibold text-sky-700 dark:text-cyan-300 tabular-nums">
                    {singleLink.type === 'pump' && linkSim.pumpPowerKw !== undefined
                      ? `${linkSim.pumpPowerKw.toFixed(2)} kW`
                      : `f = ${linkSim.frictionFactor.toFixed(4)}`}
                  </span>
                </div>
              )}
            </div>
          </CollapsibleGroup>
        )}

        <CollapsibleGroup title={t.rightPanel.activeTopology}>
          <label className="flex items-center justify-between gap-2 cursor-pointer">
            <span className="text-[11px] text-slate-600 dark:text-slate-300">
              {t.rightPanel.activeTopologyDesc}
            </span>
            <input
              type="checkbox"
              checked={singleLink.enabled !== false}
              onChange={(e) => onUpdateLink(singleLink.id, { enabled: e.target.checked })}
              className="accent-sky-600"
            />
          </label>
        </CollapsibleGroup>

        <CollapsibleGroup title={t.rightPanel.modelAttributes}>
          {singleLink.type === 'pipe' && (
            <>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">
                    Diameter ({conv.diamLabel})
                  </label>
                  <input
                    type="number"
                    min={0.1}
                    value={singleLink.diameter}
                    onChange={(e) => {
                      const v = parseFiniteNum(e.target.value, { strictPositive: true });
                      if (v !== null) onUpdateLink(singleLink.id, { diameter: v });
                    }}
                    className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">
                    {isId ? 'Panjang' : 'Length'} ({conv.lengthLabel})
                  </label>
                  <input
                    type="number"
                    min={0.1}
                    value={singleLink.length}
                    onChange={(e) => {
                      const v = parseFiniteNum(e.target.value, { strictPositive: true });
                      if (v !== null) onUpdateLink(singleLink.id, { length: v });
                    }}
                    className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">
                    {isId ? 'Kekasaran' : 'Roughness'} ({network.options.headlossFormula})
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0.0001}
                    value={singleLink.roughness}
                    onChange={(e) => {
                      const v = parseFiniteNum(e.target.value, { strictPositive: true });
                      if (v !== null) onUpdateLink(singleLink.id, { roughness: v });
                    }}
                    className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">Minor Loss</label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    value={singleLink.minorLoss}
                    onChange={(e) => {
                      const v = parseFiniteNum(e.target.value, { min: 0 });
                      if (v !== null) onUpdateLink(singleLink.id, { minorLoss: v });
                    }}
                    className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">Status</label>
                <select
                  value={singleLink.status}
                  onChange={(e) =>
                    onUpdateLink(singleLink.id, { status: e.target.value as PipeStatus })
                  }
                  className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  <option value="Open">{t.common.open}</option>
                  <option value="Closed">{t.common.closed}</option>
                  <option value="CV">{t.common.cv}</option>
                </select>
              </div>

              {/* Material + Install Year + Roughness Suggestion */}
              <div className="space-y-2 pt-1.5 border-t border-slate-100 dark:border-slate-800">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-0.5">Material</label>
                    <select
                      aria-label={isId ? 'Material Pipa' : 'Pipe Material'}
                      value={singleLink.material || ''}
                      onChange={(e) => {
                        const mat = e.target.value;
                        if (mat) {
                          const sug = suggestPipeRoughness(
                            mat,
                            singleLink.installYear,
                            network.options.headlossFormula,
                            new Date().getFullYear(),
                            lang,
                            network.pipeLibrary
                          );
                          onUpdateLink(singleLink.id, { material: mat, roughness: sug.value });
                        } else {
                          onUpdateLink(singleLink.id, { material: undefined });
                        }
                      }}
                      className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    >
                      <option value="">{isId ? '-- Kustom / Null --' : '-- Custom / Null --'}</option>
                      {PIPE_MATERIAL_PRESETS.map((p) => (
                        <option key={p.material} value={p.material}>
                          {p.material} (C={p.roughnessHW})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-0.5">
                      <label className="text-[11px] text-slate-500">
                        {isId ? 'Tahun Pasang' : 'Install Year'}
                      </label>
                      <button
                        type="button"
                        onClick={() => onUpdateLink(singleLink.id, { installYear: null })}
                        className="text-[10px] text-sky-600 dark:text-cyan-400 hover:underline"
                      >
                        Null
                      </button>
                    </div>
                    <input
                      type="number"
                      placeholder="Null"
                      value={singleLink.installYear ?? ''}
                      onChange={(e) => {
                        if (e.target.value === '') {
                          onUpdateLink(singleLink.id, { installYear: null });
                        } else {
                          const v = parseFiniteNum(e.target.value, { min: 1850 });
                          if (v !== null) onUpdateLink(singleLink.id, { installYear: v });
                        }
                      }}
                      className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                </div>

                {singleLink.material &&
                  (() => {
                    const sug = suggestPipeRoughness(
                      singleLink.material,
                      singleLink.installYear,
                      network.options.headlossFormula,
                      new Date().getFullYear(),
                      lang,
                      network.pipeLibrary
                    );
                    return (
                      <div className="p-2 rounded bg-sky-50/80 dark:bg-sky-950/40 border border-sky-200/80 dark:border-sky-800/70 flex items-center justify-between gap-2 text-[10px]">
                        <span className="text-sky-900 dark:text-cyan-200">{sug.note}</span>
                        {Math.abs(sug.value - singleLink.roughness) > 0.01 && (
                          <button
                            type="button"
                            onClick={() => onUpdateLink(singleLink.id, { roughness: sug.value })}
                            className="px-2 py-0.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded shrink-0"
                          >
                            {t.common.apply}
                          </button>
                        )}
                      </div>
                    );
                  })()}
              </div>

              {(network.pipeLibrary?.length ?? 0) > 0 && (
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">
                    {t.toolbar.pipeLibrary}
                  </label>
                  <select
                    value=""
                    onChange={(e) => {
                      const lib = network.pipeLibrary?.find((p) => p.id === e.target.value);
                      if (lib) {
                        onUpdateLink(singleLink.id, {
                          diameter: lib.diameter,
                          roughness: lib.roughness,
                          material: lib.material,
                          installYear: lib.installYear ?? singleLink.installYear,
                          leakArea: lib.leakArea ?? singleLink.leakArea,
                          leakExpansion: lib.leakExpansion ?? singleLink.leakExpansion,
                        });
                      }
                    }}
                    className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="">
                      -- {isId ? 'Terapkan Standar Pipa' : 'Apply Pipe Preset'} --
                    </option>
                    {network.pipeLibrary?.map((lib) => (
                      <option key={lib.id} value={lib.id}>
                        {lib.name} (C={lib.roughness})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}

          {singleLink.type === 'pump' && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">Status</label>
                <select
                  value={singleLink.status}
                  onChange={(e) =>
                    onUpdateLink(singleLink.id, { status: e.target.value as 'Open' | 'Closed' })
                  }
                  className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  <option value="Open">{t.common.open}</option>
                  <option value="Closed">{t.common.closed}</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">Relative Speed</label>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  value={singleLink.speed}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { min: 0 });
                    if (v !== null) onUpdateLink(singleLink.id, { speed: v });
                  }}
                  className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[11px] text-slate-500 mb-0.5">Speed Pattern</label>
                <select
                  value={singleLink.patternId || ''}
                  onChange={(e) =>
                    onUpdateLink(singleLink.id, { patternId: e.target.value || undefined })
                  }
                  className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  <option value="">{isId ? '(Konstan)' : '(Constant)'}</option>
                  {Object.keys(network.patterns).map((pid) => (
                    <option key={pid} value={pid}>
                      {pid}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {singleLink.type === 'valve' && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">
                  {isId ? 'Tipe Katup' : 'Valve Type'}
                </label>
                <select
                  value={singleLink.valveType}
                  onChange={(e) =>
                    onUpdateLink(singleLink.id, { valveType: e.target.value as ValveType })
                  }
                  className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  {(['PRV', 'PSV', 'PBV', 'FCV', 'TCV', 'GPV'] as ValveType[]).map((vt) => (
                    <option key={vt} value={vt}>
                      {vt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">Status</label>
                <select
                  value={singleLink.status}
                  onChange={(e) =>
                    onUpdateLink(singleLink.id, {
                      status: e.target.value as 'Active' | 'Open' | 'Closed',
                    })
                  }
                  className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  <option value="Active">Active</option>
                  <option value="Open">{t.common.open}</option>
                  <option value="Closed">{t.common.closed}</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">
                  Diameter ({conv.diamLabel})
                </label>
                <input
                  type="number"
                  min={0.1}
                  value={singleLink.diameter}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { strictPositive: true });
                    if (v !== null) onUpdateLink(singleLink.id, { diameter: v });
                  }}
                  className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">Setting</label>
                <input
                  type="number"
                  step="0.5"
                  value={singleLink.setting}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value);
                    if (v !== null) onUpdateLink(singleLink.id, { setting: v });
                  }}
                  className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[11px] text-slate-500 mb-0.5">Minor Loss</label>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={singleLink.minorLoss}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { min: 0 });
                    if (v !== null) onUpdateLink(singleLink.id, { minorLoss: v });
                  }}
                  className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-[11px] text-slate-500 mb-0.5">
              {isId ? 'Zona / Tag' : 'Zone / Tag'}
            </label>
            <input
              type="text"
              value={singleLink.tag || ''}
              placeholder={isId ? 'cth. DMA Tengah' : 'e.g. Zone A'}
              onChange={(e) => onUpdateLink(singleLink.id, { tag: e.target.value })}
              className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
            />
          </div>
          <div>
            <label className="block text-[11px] text-slate-500 mb-0.5">
              {isId ? 'Deskripsi' : 'Description'}
            </label>
            <input
              type="text"
              value={singleLink.description || ''}
              onChange={(e) => onUpdateLink(singleLink.id, { description: e.target.value })}
              className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
            />
          </div>
        </CollapsibleGroup>

        {/* Pipe-only sections: Leakage & Water Quality */}
        {singleLink.type === 'pipe' && (
          <>
            <CollapsibleGroup
              title={t.rightPanel.leakage}
              defaultOpen={Boolean(singleLink.leakArea || singleLink.leakExpansion)}
            >
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">
                    {t.rightPanel.leakArea}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    placeholder="Null"
                    value={singleLink.leakArea ?? ''}
                    onChange={(e) => {
                      if (e.target.value === '') {
                        onUpdateLink(singleLink.id, { leakArea: null });
                      } else {
                        const v = parseFiniteNum(e.target.value, { min: 0 });
                        if (v !== null) onUpdateLink(singleLink.id, { leakArea: v });
                      }
                    }}
                    className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">
                    {t.rightPanel.leakExpansion}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    placeholder="Null"
                    value={singleLink.leakExpansion ?? ''}
                    onChange={(e) => {
                      if (e.target.value === '') {
                        onUpdateLink(singleLink.id, { leakExpansion: null });
                      } else {
                        const v = parseFiniteNum(e.target.value, { min: 0 });
                        if (v !== null) onUpdateLink(singleLink.id, { leakExpansion: v });
                      }
                    }}
                    className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
              </div>
            </CollapsibleGroup>

            <CollapsibleGroup
              title={t.rightPanel.waterQuality}
              defaultOpen={
                singleLink.bulkCoeff !== undefined || singleLink.wallCoeff !== undefined
              }
            >
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Bulk Coeff (/d)</label>
                  <input
                    type="number"
                    step="0.05"
                    placeholder="Default"
                    value={singleLink.bulkCoeff ?? ''}
                    onChange={(e) => {
                      if (e.target.value === '') {
                        onUpdateLink(singleLink.id, { bulkCoeff: null });
                      } else {
                        const v = parseFiniteNum(e.target.value);
                        if (v !== null) onUpdateLink(singleLink.id, { bulkCoeff: v });
                      }
                    }}
                    className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Wall Coeff</label>
                  <input
                    type="number"
                    step="0.05"
                    placeholder="Default"
                    value={singleLink.wallCoeff ?? ''}
                    onChange={(e) => {
                      if (e.target.value === '') {
                        onUpdateLink(singleLink.id, { wallCoeff: null });
                      } else {
                        const v = parseFiniteNum(e.target.value);
                        if (v !== null) onUpdateLink(singleLink.id, { wallCoeff: v });
                      }
                    }}
                    className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
              </div>
            </CollapsibleGroup>
          </>
        )}

        {/* Pump-only sections: Pump Mode/Curve & Energy */}
        {singleLink.type === 'pump' && (
          <>
            <CollapsibleGroup title={t.rightPanel.pumpCurveSection}>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">
                  {t.rightPanel.pumpType}
                </label>
                <select
                  value={
                    singleLink.pumpType ||
                    (singleLink.power && !singleLink.curveId ? 'constant-power' : 'custom-curve')
                  }
                  onChange={(e) =>
                    onUpdateLink(singleLink.id, { pumpType: e.target.value as PumpModeType })
                  }
                  className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  <option value="1-point">{t.rightPanel.pumpCurve1Point}</option>
                  <option value="3-point">{t.rightPanel.pumpCurve3Point}</option>
                  <option value="constant-power">{t.rightPanel.pumpConstantPower}</option>
                  <option value="custom-curve">{t.rightPanel.pumpCustomCurve}</option>
                </select>
              </div>

              {(singleLink.pumpType || (singleLink.power && !singleLink.curveId ? 'constant-power' : 'custom-curve')) ===
              'constant-power' ? (
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">Power (kW)</label>
                  <input
                    type="number"
                    step="0.5"
                    min={0.1}
                    value={singleLink.power ?? 25}
                    onChange={(e) => {
                      const v = parseFiniteNum(e.target.value, { strictPositive: true });
                      if (v !== null) {
                        onUpdateLink(singleLink.id, { power: v, curveId: undefined });
                      }
                    }}
                    className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
              ) : (singleLink.pumpType || 'custom-curve') === '1-point' ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">
                      Design Flow ({conv.flowLabel})
                    </label>
                    <input
                      type="number"
                      min={0.1}
                      value={singleLink.designFlow ?? 50}
                      onChange={(e) => {
                        const v = parseFiniteNum(e.target.value, { strictPositive: true });
                        if (v !== null) {
                          onUpdateLink(singleLink.id, { designFlow: v, curveId: undefined });
                        }
                      }}
                      className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">
                      Design Head ({conv.lengthLabel})
                    </label>
                    <input
                      type="number"
                      min={0.1}
                      value={singleLink.designHead ?? 40}
                      onChange={(e) => {
                        const v = parseFiniteNum(e.target.value, { strictPositive: true });
                        if (v !== null) {
                          onUpdateLink(singleLink.id, { designHead: v, curveId: undefined });
                        }
                      }}
                      className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                </div>
              ) : singleLink.pumpType === '3-point' ? (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">Shutoff Head</label>
                    <input
                      type="number"
                      min={0.1}
                      value={singleLink.shutoffHead ?? 60}
                      onChange={(e) => {
                        const v = parseFiniteNum(e.target.value, { strictPositive: true });
                        if (v !== null) {
                          onUpdateLink(singleLink.id, { shutoffHead: v, curveId: undefined });
                        }
                      }}
                      className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">Design Flow</label>
                    <input
                      type="number"
                      min={0.1}
                      value={singleLink.designFlow ?? 50}
                      onChange={(e) => {
                        const v = parseFiniteNum(e.target.value, { strictPositive: true });
                        if (v !== null) {
                          onUpdateLink(singleLink.id, { designFlow: v, curveId: undefined });
                        }
                      }}
                      className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">Design Head</label>
                    <input
                      type="number"
                      min={0.1}
                      value={singleLink.designHead ?? 45}
                      onChange={(e) => {
                        const v = parseFiniteNum(e.target.value, { strictPositive: true });
                        if (v !== null) {
                          onUpdateLink(singleLink.id, { designHead: v, curveId: undefined });
                        }
                      }}
                      className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 mb-0.5">Max Flow</label>
                    <input
                      type="number"
                      min={0.1}
                      value={singleLink.maxFlow ?? 100}
                      onChange={(e) => {
                        const v = parseFiniteNum(e.target.value, { strictPositive: true });
                        if (v !== null) {
                          onUpdateLink(singleLink.id, { maxFlow: v, curveId: undefined });
                        }
                      }}
                      className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">Pump Curve ID</label>
                  <select
                    value={singleLink.curveId || ''}
                    onChange={(e) =>
                      onUpdateLink(singleLink.id, { curveId: e.target.value || undefined })
                    }
                    className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="">-- {isId ? 'Pilih Kurva' : 'Choose Curve'} --</option>
                    {Object.values(network.curves)
                      .filter((c) => c.curveType === 'PUMP')
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.id}
                        </option>
                      ))}
                  </select>
                </div>
              )}

              {(network.pumpLibrary?.length ?? 0) > 0 && (
                <div>
                  <label className="block text-[11px] text-slate-500 mb-0.5">
                    {t.toolbar.pumpLibrary}
                  </label>
                  <select
                    value=""
                    onChange={(e) => {
                      const lib = network.pumpLibrary?.find((p) => p.id === e.target.value);
                      if (lib) {
                        onUpdateLink(singleLink.id, {
                          pumpType: lib.pumpType,
                          power: lib.powerKw,
                          shutoffHead: lib.shutoffHead,
                          designFlow: lib.designFlow,
                          designHead: lib.designHead,
                          maxFlow: lib.maxFlow,
                          maxHead: lib.maxHead,
                          efficiency: lib.efficiency,
                          curveId: lib.curveId,
                        });
                      }
                    }}
                    className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="">-- {isId ? 'Terapkan Pustaka Pompa' : 'Apply Pump Preset'} --</option>
                    {network.pumpLibrary?.map((lib) => (
                      <option key={lib.id} value={lib.id}>
                        {lib.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </CollapsibleGroup>

            <CollapsibleGroup title={t.rightPanel.energy} defaultOpen={false}>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Efficiency (%)</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={singleLink.efficiency}
                    onChange={(e) => {
                      const v = parseFiniteNum(e.target.value, { strictPositive: true });
                      if (v !== null && v <= 100) onUpdateLink(singleLink.id, { efficiency: v });
                    }}
                    className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Efficiency Curve</label>
                  <select
                    value={singleLink.efficiencyCurveId || ''}
                    onChange={(e) =>
                      onUpdateLink(singleLink.id, {
                        efficiencyCurveId: e.target.value || undefined,
                      })
                    }
                    className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="">{isId ? '(Konstan)' : '(Constant)'}</option>
                    {Object.values(network.curves)
                      .filter((c) => c.curveType === 'EFFICIENCY')
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.id}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Energy Price</label>
                  <input
                    type="number"
                    min={0}
                    placeholder="Default"
                    value={singleLink.energyPrice ?? ''}
                    onChange={(e) => {
                      if (e.target.value === '') {
                        onUpdateLink(singleLink.id, { energyPrice: null });
                      } else {
                        const v = parseFiniteNum(e.target.value, { min: 0 });
                        if (v !== null) onUpdateLink(singleLink.id, { energyPrice: v });
                      }
                    }}
                    className="w-full px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Price Pattern</label>
                  <select
                    value={singleLink.energyPatternId || ''}
                    onChange={(e) =>
                      onUpdateLink(singleLink.id, {
                        energyPatternId: e.target.value || undefined,
                      })
                    }
                    className="w-full px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="">(Default)</option>
                    {Object.keys(network.patterns).map((pid) => (
                      <option key={pid} value={pid}>
                        {pid}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </CollapsibleGroup>
          </>
        )}

        {renderCustomAttributesSection(singleLink.type, singleLink.customAttributes, (nextMap) =>
          onUpdateLink(singleLink.id, { customAttributes: nextMap })
        )}

        <CollapsibleGroup title={t.rightPanel.actionsSection}>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => onReverseLink(singleLink.id)}
              className="flex items-center justify-center gap-1 py-1.5 border border-sky-200 dark:border-slate-700 rounded hover:bg-sky-50 dark:hover:bg-slate-800"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>{t.rightPanel.reverseLink}</span>
            </button>
            {singleLink.type === 'pipe' && (
              <button
                type="button"
                onClick={() => onSplitPipe(singleLink.id)}
                className="flex items-center justify-center gap-1 py-1.5 border border-sky-200 dark:border-slate-700 rounded hover:bg-sky-50 dark:hover:bg-slate-800"
              >
                <Scissors className="w-3.5 h-3.5" />
                <span>{t.rightPanel.splitPipe}</span>
              </button>
            )}
            {singleLink.type === 'pipe' && onRedrawPipe && (
              <button
                type="button"
                onClick={() => onRedrawPipe(singleLink.id)}
                className="flex items-center justify-center gap-1 py-1.5 border border-sky-200 dark:border-slate-700 rounded hover:bg-sky-50 dark:hover:bg-slate-800"
              >
                <PenTool className="w-3.5 h-3.5" />
                <span>{t.rightPanel.redrawPipe}</span>
              </button>
            )}
            {onReconnectLink && (
              <button
                type="button"
                onClick={() => onReconnectLink(singleLink.id)}
                className="flex items-center justify-center gap-1 py-1.5 border border-sky-200 dark:border-slate-700 rounded hover:bg-sky-50 dark:hover:bg-slate-800"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>{t.rightPanel.connectReconnect}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onZoomToAsset('link', singleLink.id)}
              className="flex items-center justify-center gap-1 py-1.5 border border-sky-200 dark:border-slate-700 rounded hover:bg-sky-50 dark:hover:bg-slate-800"
            >
              <Crosshair className="w-3.5 h-3.5" />
              <span>{t.rightPanel.zoomTo}</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenGraphForAsset('link', singleLink.id)}
              className="flex items-center justify-center gap-1 py-1.5 border border-sky-200 dark:border-slate-700 rounded hover:bg-sky-50 dark:hover:bg-slate-800"
            >
              <LineChart className="w-3.5 h-3.5" />
              <span>{t.rightPanel.openGraph}</span>
            </button>
            <button
              type="button"
              onClick={onDeleteSelected}
              className="col-span-2 flex items-center justify-center gap-1 py-1.5 border border-red-200 dark:border-red-900 text-red-600 rounded hover:bg-red-50 dark:hover:bg-red-950/40"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t.rightPanel.deleteAsset}</span>
            </button>
          </div>
        </CollapsibleGroup>
      </div>
    );
  }

  return null;
};
