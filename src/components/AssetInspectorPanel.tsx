import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useSyncSpin } from '../hooks/useSyncSpin';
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
  RefreshCw,
  Scissors,
  Trash2,
  Unlink,
} from 'lucide-react';
import { HydraulicAssetIcon } from './HydraulicSymbols';
import {
  AssetSelectionItem,
  ChemicalSourceType,
  CustomAttributeDef,
  CustomerPoint,
  DemandCategory,
  ElevationSourceId,
  ElevationUnit,
  HydraulicNetwork,
  NetworkLink,
  NetworkNode,
  PipeStatus,
  PumpModeType,
  TimestepResult,
  UserDemLayerConfig,
  ValveType,
} from '../engine/types';
import { computeCustomerDemandByNode } from '../engine/reviewAndTools';
import {
  computeNodeLeakageFlow,
  computeNodePressureBounds,
  computePipeLeakageFlow,
} from '../engine/inspectorMetrics';
import { PIPE_MATERIAL_PRESETS, suggestPipeRoughness } from '../engine/pipeLibraryPresets';
import { convertFlowUnitsToLpd, convertLpdToFlowUnits } from '../engine/customerImporters';
import { calculatePolylineLengthMeters, convertLengthValue, getUnitConversion } from '../engine/units';
import { latLngToUtm, utmToLatLng } from '../engine/utmProjection';
import {
  getDemCacheVersion,
  prefetchCopernicusElevations,
  sampleActiveDemElevationMeters,
  subscribeDemCache,
} from '../services/elevationService';
import { useI18n } from '../i18n/I18nContext';
import { getLocalizedShortcutGroups } from '../data/keyboardShortcuts';

export interface AssetInspectorPanelProps {
  network: HydraulicNetwork;
  timestep?: TimestepResult;
  allTimesteps?: TimestepResult[];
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
  connectingCustomerId?: string | null;
  onStartCustomerConnect?: (cpId: string) => void;
  onCancelCustomerConnect?: () => void;
  onRedrawPipe?: (pipeId: string) => void;
  onReconnectLink?: (linkId: string) => void;
  displayLengthUnit?: ElevationUnit;
  onToggleDisplayLengthUnit?: () => void;
  elevationSource?: ElevationSourceId;
  datumOffsetM?: number;
  userDem?: UserDemLayerConfig | null;
  onFetchDemNodes?: (nodeIds: string[]) => void;
  onShowElevationProfile?: (linkId: string) => void;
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
    <div className="border-t border-slate-200/80 dark:border-slate-800 pt-2.5 first:border-t-0 first:pt-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-1.5 py-1 px-1.5 -mx-1.5 rounded-[6px] hover:bg-slate-100/80 dark:hover:bg-slate-800/60 font-semibold text-[11px] uppercase tracking-[0.04em] text-slate-600 dark:text-slate-300 mb-1.5 text-left transition-colors"
      >
        <span className="flex items-center gap-1.5">
          {open ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" strokeWidth={2} />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400" strokeWidth={2} />
          )}
          <span>{title}</span>
        </span>
        {badge && (
          <span className="px-1.5 py-0.5 text-[10px] font-mono tabular-nums normal-case tracking-normal rounded-[4px] bg-[#0B6E8C]/10 dark:bg-cyan-500/15 text-[#0B6E8C] dark:text-cyan-300 border border-[#0B6E8C]/20 dark:border-cyan-400/25">
            {badge}
          </span>
        )}
      </button>
      {open && <div className="space-y-1.5">{children}</div>}
    </div>
  );
};

const InspectorRow: React.FC<{
  label: React.ReactNode;
  lockControl?: React.ReactNode;
  children: React.ReactNode;
}> = ({ label, lockControl, children }) => (
  <div className="grid grid-cols-[minmax(0,1fr)_minmax(112px,1.15fr)] items-center gap-2 min-h-[28px]">
    <div className="flex items-center justify-between gap-1 min-w-0">
      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 leading-tight">
        {label}
      </span>
      {lockControl}
    </div>
    <div className="min-w-0 tabular-nums">{children}</div>
  </div>
);

const SimResultRow: React.FC<{
  label: string;
  value: string | null;
  notAvailableLabel: string;
  tone?: 'default' | 'positive' | 'warning';
}> = ({ label, value, notAvailableLabel, tone = 'default' }) => (
  <div className="grid grid-cols-[minmax(0,1fr)_minmax(100px,1.05fr)] items-center gap-2 min-h-[24px] py-0.5 border-b border-dashed border-slate-100 dark:border-slate-800/70 last:border-b-0">
    <span className="text-[11px] text-slate-500 dark:text-slate-400 leading-tight">
      {label}
    </span>
    {value !== null ? (
      <span
        className={`text-[11.5px] font-semibold font-mono tabular-nums text-right ${
          tone === 'positive'
            ? 'text-emerald-700 dark:text-emerald-400'
            : tone === 'warning'
              ? 'text-amber-700 dark:text-amber-400'
              : 'text-slate-900 dark:text-slate-100'
        }`}
      >
        {value}
      </span>
    ) : (
      <span className="text-[11px] text-slate-400 dark:text-slate-500 text-right">{notAvailableLabel}</span>
    )}
  </div>
);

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
  allTimesteps,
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
  connectingCustomerId = null,
  onStartCustomerConnect,
  onCancelCustomerConnect,
  onRedrawPipe,
  onReconnectLink,
  displayLengthUnit,
  onToggleDisplayLengthUnit,
  elevationSource = 'srtm-regional',
  datumOffsetM = 0,
  userDem = null,
  onFetchDemNodes,
  onShowElevationProfile,
}) => {
  const { lang, t } = useI18n();
  const { triggerSpin, isSpinning } = useSyncSpin(700);
  const isId = lang === 'id';
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const fUnit = conv.flowLabel === 'LPS' ? 'l/s' : conv.flowLabel.toLowerCase();
  const notAvailText = isId ? 'Tidak tersedia' : 'Not available';
  const modelLenUnit: ElevationUnit = conv.isSI ? 'm' : 'ft';
  const activeLenUnit: ElevationUnit = displayLengthUnit ?? modelLenUnit;
  const altLenUnit: ElevationUnit = activeLenUnit === 'm' ? 'ft' : 'm';
  const cpDemandMap = useMemo(() => computeCustomerDemandByNode(network), [network]);
  const demCacheVersion = useSyncExternalStore(
    subscribeDemCache,
    getDemCacheVersion,
    getDemCacheVersion
  );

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

  useEffect(() => {
    if (elevationSource !== 'copernicus-open-meteo') return;
    if (singleLink) {
      const n1 = network.nodes[singleLink.fromNode];
      const n2 = network.nodes[singleLink.toNode];
      const pts = [n1, n2]
        .filter((n): n is NetworkNode => Boolean(n))
        .map((n) => ({ lat: n.lat, lng: n.lng }));
      if (pts.length > 0) void prefetchCopernicusElevations(pts);
    } else if (singleNode) {
      void prefetchCopernicusElevations([{ lat: singleNode.lat, lng: singleNode.lng }]);
    }
  }, [elevationSource, singleLink, singleNode, network.nodes]);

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
    const shortcutGroups = getLocalizedShortcutGroups(lang);
    const totalNodes = Object.keys(network.nodes).length;
    const totalLinks = Object.keys(network.links).length;
    const totalCustomers = Object.keys(network.customerPoints ?? {}).length;
    return (
      <div
        data-testid="asset-empty-shortcuts"
        className="min-h-full flex flex-col justify-start px-0.5 py-2 text-slate-500 dark:text-slate-400"
      >
        <div className="flex flex-col items-center text-center pb-3 mb-3 border-b border-slate-200/80 dark:border-slate-800">
          <MousePointerClick className="w-7 h-7 text-[#0B6E8C] dark:text-cyan-400 mb-2 stroke-[1.6]" />
          <p className="text-xs font-medium text-slate-700 dark:text-slate-200 leading-relaxed">
            {t.rightPanel.noAssetSelected}
          </p>
          <div className="grid grid-cols-3 gap-1.5 w-full mt-3">
            <div className="rounded-[6px] border border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/60 px-2 py-1.5 text-center">
              <div className="font-mono tabular-nums text-xs font-bold text-slate-900 dark:text-slate-100">
                {totalNodes}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">Node</div>
            </div>
            <div className="rounded-[6px] border border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/60 px-2 py-1.5 text-center">
              <div className="font-mono tabular-nums text-xs font-bold text-slate-900 dark:text-slate-100">
                {totalLinks}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {isId ? 'Pipa/Link' : 'Links'}
              </div>
            </div>
            <div className="rounded-[6px] border border-slate-200/90 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/60 px-2 py-1.5 text-center">
              <div className="font-mono tabular-nums text-xs font-bold text-slate-900 dark:text-slate-100">
                {totalCustomers}
              </div>
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {isId ? 'Pelanggan' : 'Customers'}
              </div>
            </div>
          </div>
          <div className="mt-2 w-full flex items-center justify-between px-2 py-1 rounded-[6px] bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-800 text-[10.5px]">
            <span className="text-slate-500 dark:text-slate-400">
              {isId ? 'Status Simulasi' : 'Simulation'}
            </span>
            <span
              className={`font-mono font-semibold ${
                timestep
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {timestep
                ? isId
                  ? 'Aktif'
                  : 'Active'
                : isId
                  ? 'Belum dijalankan'
                  : 'Not run yet'}
            </span>
          </div>
        </div>

        <div className="space-y-3 w-full">
          <div className="flex items-center justify-between px-0.5">
            <span className="text-[10.5px] font-display font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200">
              {isId ? 'Daftar Pintasan' : 'All Shortcuts'}
            </span>
            <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
              {shortcutGroups.reduce((acc, g) => acc + g.items.length, 0)}
            </span>
          </div>

          {shortcutGroups.map((group) => (
            <section
              key={group.id}
              className="rounded-lg border border-slate-200/80 dark:border-slate-800/90 bg-slate-50/75 dark:bg-slate-900/50 p-2.5 space-y-2"
            >
              <h4 className="text-[10px] font-semibold uppercase tracking-wider text-[#0B6E8C] dark:text-cyan-400">
                {group.title}
              </h4>
              <div className="space-y-1.5 text-[11px]">
                {group.items.map((item) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-[72px_minmax(0,1fr)] items-start gap-2"
                  >
                    <kbd className="inline-flex items-center justify-center px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-300/90 dark:border-slate-700 rounded shadow-2xs whitespace-nowrap">
                      {item.key}
                    </kbd>
                    <span className="text-slate-600 dark:text-slate-300 leading-snug pt-0.5">
                      {item.description}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ))}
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
                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-sky-950/40 text-sky-800 dark:text-cyan-200 hover:bg-slate-200/70 font-medium text-[11px]"
              >
                {g.key !== 'customer' && (
                  <HydraulicAssetIcon assetType={g.key} className="w-3 h-3 shrink-0" />
                )}
                <span>{g.label}:</span> <strong className="font-mono">{multiBreakdown[g.key].length}</strong>
              </button>
            ))}
        </div>

        {/* Merge 2 Junctions Action */}
        {twoJunctions && (
          <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-slate-200 dark:border-slate-700 space-y-2">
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
                onClick={() =>
                  onBatchUpdateSelected({
                    elevation: Number(
                      convertLengthValue(batchElev, activeLenUnit, modelLenUnit).toFixed(3)
                    ),
                  })
                }
                className="flex-1 px-2.5 py-1 bg-sky-600 hover:bg-sky-700 text-white font-medium rounded"
              >
                Set {isId ? 'Elevasi' : 'Elevation'} ({activeLenUnit})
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
    const demandCats = singleCustomer.demandCategories ?? [];
    const totalBaseDemand =
      demandCats.length > 0
        ? Number(demandCats.reduce((acc, d) => acc + (Number(d.baseDemand) || 0), 0).toFixed(6))
        : singleCustomer.baseDemand;
    const lpdValue = convertFlowUnitsToLpd(totalBaseDemand, network.options.flowUnits);
    const allPipes = Object.values(network.links).filter((l) => l.type === 'pipe');
    const isConnectingThis = connectingCustomerId === singleCustomer.id;
    const isConnected = Boolean(singleCustomer.allocatedPipeId || singleCustomer.allocatedNodeId);

    const applyDemandCategories = (nextCats: typeof demandCats) => {
      const nextSum =
        nextCats.length > 0
          ? Number(nextCats.reduce((acc, d) => acc + (Number(d.baseDemand) || 0), 0).toFixed(6))
          : 0;
      onUpdateCustomer(singleCustomer.id, {
        demandCategories: nextCats,
        baseDemand: nextSum,
        patternId: nextCats[0]?.patternId,
      });
    };

    return (
      <div className="space-y-3">
        <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
          <div className="min-w-0">
            <h3 className="text-[15px] font-bold font-mono text-slate-900 dark:text-slate-100 leading-tight truncate">
              {singleCustomer.id}
            </h3>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {t.mapTools.customerPoint}
            </span>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            {onStartCustomerConnect && (
              <button
                type="button"
                data-testid="customer-connect-map-btn"
                onClick={() =>
                  isConnectingThis
                    ? onCancelCustomerConnect?.()
                    : onStartCustomerConnect(singleCustomer.id)
                }
                title={
                  isConnectingThis
                    ? isId
                      ? 'Batalkan mode sambungkan di peta'
                      : 'Cancel map connect mode'
                    : isId
                      ? 'Hubungkan titik pelanggan di peta'
                      : 'Connect customer point on map'
                }
                aria-label={
                  isId ? 'Hubungkan titik pelanggan di peta' : 'Connect customer point on map'
                }
                className={`p-1.5 rounded transition-colors ${
                  isConnectingThis
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Link2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onZoomToAsset('customer', singleCustomer.id)}
              title={t.rightPanel.zoomTo}
              aria-label={t.rightPanel.zoomTo}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
            >
              <Crosshair className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onDeleteSelected}
              title={t.rightPanel.deleteAsset}
              aria-label={t.rightPanel.deleteAsset}
              className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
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
              <div className="text-[10px] text-slate-500">{isId ? 'Umur Air' : 'Water Age'}</div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {allocNodeRes.waterAge.toFixed(1)} {isId ? 'j' : 'h'}
              </div>
            </div>
          </div>
        )}

        {/* Koneksi Section (matches video 00:55-01:14) */}
        <CollapsibleGroup title={isId ? 'Koneksi' : 'Connections'} defaultOpen>
          {isConnected ? (
            <div className="p-2 rounded bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800 space-y-1.5 text-[11px] font-mono">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">{isId ? 'Pipa' : 'Pipe'}</span>
                <div className="flex items-center gap-1.5">
                  {singleCustomer.allocatedPipeId ? (
                    <button
                      type="button"
                      onClick={() => onZoomToAsset('link', singleCustomer.allocatedPipeId!)}
                      className="font-semibold text-sky-700 dark:text-cyan-400 hover:underline"
                    >
                      {singleCustomer.allocatedPipeId}
                    </button>
                  ) : (
                    <span>—</span>
                  )}
                  <button
                    type="button"
                    data-testid="customer-disconnect-btn"
                    onClick={() => onDisconnectCustomerPoint(singleCustomer.id)}
                    title={t.rightPanel.disconnect}
                    aria-label={t.rightPanel.disconnect}
                    className="p-0.5 rounded text-slate-400 hover:text-amber-700 dark:hover:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                  >
                    <Unlink className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500">Junction</span>
                {singleCustomer.allocatedNodeId ? (
                  <button
                    type="button"
                    onClick={() => onZoomToAsset('node', singleCustomer.allocatedNodeId!)}
                    className="font-semibold text-sky-700 dark:text-cyan-400 hover:underline"
                  >
                    {singleCustomer.allocatedNodeId}
                  </button>
                ) : (
                  <span>—</span>
                )}
              </div>
            </div>
          ) : (
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {isId
                ? 'Belum terhubung. Klik ikon rantai di atas atau pilih pipa di bawah.'
                : 'Not connected yet. Click the link icon above or choose a pipe below.'}
            </div>
          )}

          {onStartCustomerConnect && (
            <button
              type="button"
              onClick={() =>
                isConnectingThis
                  ? onCancelCustomerConnect?.()
                  : onStartCustomerConnect(singleCustomer.id)
              }
              className={`w-full h-7 flex items-center justify-center gap-1.5 rounded border text-[11px] font-medium transition-colors ${
                isConnectingThis
                  ? 'border-sky-600 bg-sky-600 text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100/80 dark:hover:bg-slate-700/70 text-sky-700 dark:text-cyan-300'
              }`}
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>
                {isConnectingThis
                  ? isId
                    ? 'Klik Pipa di Peta... (Batal)'
                    : 'Click Pipe on Map... (Cancel)'
                  : isConnected
                    ? isId
                      ? 'Hubungkan Ulang di Peta'
                      : 'Reconnect on Map'
                    : isId
                      ? 'Hubungkan di Peta'
                      : 'Connect on Map'}
              </span>
            </button>
          )}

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
        </CollapsibleGroup>

        {/* Kebutuhan Section (matches video "+ Tambah kebutuhan langsung" + Kebutuhan pelanggan l/d) */}
        <CollapsibleGroup
          title={t.rightPanel.demands}
          badge={demandCats.length > 0 ? `+${demandCats.length}` : undefined}
        >
          <button
            type="button"
            onClick={() => {
              const seedDemand = demandCats.length === 0 && singleCustomer.baseDemand > 0
                ? singleCustomer.baseDemand
                : convertLpdToFlowUnits(200, network.options.flowUnits);
              const nextItem = {
                id: `cd_${Date.now()}`,
                baseDemand: seedDemand,
                demandLpd: convertFlowUnitsToLpd(seedDemand, network.options.flowUnits),
                patternId: singleCustomer.patternId,
              };
              applyDemandCategories([...demandCats, nextItem]);
            }}
            className="w-full h-7 flex items-center justify-center gap-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/70 text-[11.5px] font-medium text-slate-700 dark:text-slate-200 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isId ? 'Tambah kebutuhan langsung' : 'Add direct demand'}</span>
          </button>

          {demandCats.length > 0 ? (
            <div className="space-y-1.5">
              <div className="grid grid-cols-[1fr_1fr_24px] gap-1.5 text-[10.5px] text-slate-500">
                <span>{isId ? 'Kebutuhan (l/d)' : 'Demand (l/d)'}</span>
                <span>{isId ? 'Pola' : 'Pattern'}</span>
                <span />
              </div>
              {demandCats.map((dc, idx) => {
                const rowLpd =
                  dc.demandLpd ?? convertFlowUnitsToLpd(dc.baseDemand, network.options.flowUnits);
                return (
                  <div
                    key={dc.id || idx}
                    className="grid grid-cols-[1fr_1fr_24px] gap-1.5 items-center"
                  >
                    <input
                      type="number"
                      step="10"
                      min={0}
                      value={rowLpd}
                      onChange={(e) => {
                        const nextLpd = parseFiniteNum(e.target.value, { min: 0 });
                        if (nextLpd === null) return;
                        const nextFlow = convertLpdToFlowUnits(nextLpd, network.options.flowUnits);
                        const nextList = demandCats.map((item, i) =>
                          i === idx ? { ...item, baseDemand: nextFlow, demandLpd: nextLpd } : item
                        );
                        applyDemandCategories(nextList);
                      }}
                      className="w-full h-7 px-2 text-[11.5px] font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                    <select
                      value={dc.patternId || ''}
                      onChange={(e) => {
                        const nextList = demandCats.map((item, i) =>
                          i === idx ? { ...item, patternId: e.target.value || undefined } : item
                        );
                        applyDemandCategories(nextList);
                      }}
                      className="w-full h-7 px-1.5 text-[11.5px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    >
                      <option value="">{isId ? 'Konstan' : 'Constant'}</option>
                      {Object.keys(network.patterns).map((pid) => (
                        <option key={pid} value={pid}>
                          {pid}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => {
                        const nextList = demandCats.filter((_, i) => i !== idx);
                        applyDemandCategories(nextList);
                      }}
                      aria-label={isId ? 'Hapus kategori kebutuhan' : 'Remove demand'}
                      className="p-1 text-slate-400 hover:text-rose-600 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              })}
              <div className="flex items-center justify-between pt-1 text-[11px] text-slate-600 dark:text-slate-300">
                <span>{isId ? 'Kebutuhan pelanggan (l/d)' : 'Customer demand (l/d)'}</span>
                <span className="font-mono font-semibold tabular-nums">{lpdValue}</span>
              </div>
            </div>
          ) : (
            <>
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
                    {isId ? 'Kebutuhan pelanggan (l/d)' : 'Customer demand (l/d)'}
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
                    className="w-full px-2 py-1 font-mono bg-slate-50/80 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-0.5">
                  {isId ? 'Pola Kebutuhan' : 'Demand Pattern'}
                </label>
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
            </>
          )}
        </CollapsibleGroup>

        <CollapsibleGroup title={t.rightPanel.activeTopology} defaultOpen={false}>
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

        <CollapsibleGroup title={t.rightPanel.modelAttributes} defaultOpen={false}>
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

        {renderCustomAttributesSection(
          'customer-point',
          singleCustomer.customAttributes,
          (nextMap) => onUpdateCustomer(singleCustomer.id, { customAttributes: nextMap })
        )}
      </div>
    );
  }

  /* =========================================================
     SINGLE NODE INSPECTOR (Junction / Reservoir / Tank)
     ========================================================= */
  if (singleNode) {
    const nodeSim = timestep?.nodes[singleNode.id];
    const pressureBounds = computeNodePressureBounds(singleNode.id, timestep, allTimesteps);
    const nodeLeakFlow = computeNodeLeakageFlow(network, singleNode.id, timestep);
    const chemSrc = singleNode.chemicalSource;
    const nodeTypeTitle =
      singleNode.type === 'junction'
        ? isId
          ? 'Sambungan'
          : 'Junction'
        : singleNode.type === 'reservoir'
          ? 'Reservoir'
          : isId
            ? 'Tangki'
            : 'Tank';

    const inputClass =
      'w-full h-7 px-2 text-[12px] font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-sky-500';
    const selectClass =
      'w-full h-7 px-1.5 text-[12px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-sky-500';

    return (
      <div key={`node-${singleNode.id}`} className="space-y-2.5">
        {/* Header + Inline Action Icons */}
        <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800/80 text-[#0B6E8C] dark:text-cyan-300 flex items-center justify-center shrink-0">
              <HydraulicAssetIcon assetType={singleNode.type} className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold font-mono text-slate-900 dark:text-slate-100 leading-tight truncate">
                {singleNode.id}
              </h3>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {nodeTypeTitle}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onZoomToAsset('node', singleNode.id)}
              title={t.rightPanel.zoomTo}
              aria-label={t.rightPanel.zoomTo}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
            >
              <Crosshair className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={isFetchingDem}
              onClick={() => onFetchDemSingle(singleNode.id)}
              title={isId ? 'Ambil Elevasi DEM' : 'Fetch DEM Elevation'}
              aria-label={isId ? 'Ambil Elevasi DEM' : 'Fetch DEM Elevation'}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors disabled:opacity-40"
            >
              <Mountain className={`w-3.5 h-3.5 ${isFetchingDem ? 'animate-pulse text-sky-600' : ''}`} />
            </button>
            <button
              type="button"
              onClick={() => onOpenGraphForAsset('node', singleNode.id)}
              title={t.rightPanel.openGraph}
              aria-label={t.rightPanel.openGraph}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
            >
              <LineChart className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onDeleteSelected}
              title={t.rightPanel.deleteAsset}
              aria-label={t.rightPanel.deleteAsset}
              className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 1. Active Topology */}
        <CollapsibleGroup title={t.rightPanel.activeTopology}>
          <label className="grid grid-cols-[minmax(0,1fr)_minmax(112px,1.15fr)] items-center gap-2 min-h-[26px] cursor-pointer">
            <span className="text-[11.5px] text-slate-500 dark:text-slate-400">
              {isId ? 'Diaktifkan' : 'Enabled'}
            </span>
            <div className="flex items-center">
              <input
                type="checkbox"
                checked={singleNode.enabled !== false}
                onChange={(e) => onUpdateNode(singleNode.id, { enabled: e.target.checked })}
                className="w-4 h-4 accent-sky-600 rounded"
              />
            </div>
          </label>
        </CollapsibleGroup>

        {/* 2. Model Attributes */}
        <CollapsibleGroup title={t.rightPanel.modelAttributes}>
          <InspectorRow
            label={
              <span>
                {isId ? 'Elevasi' : 'Elevation'} ({activeLenUnit})
              </span>
            }
            lockControl={
              onToggleDisplayLengthUnit ? (
                <button
                  type="button"
                  onClick={onToggleDisplayLengthUnit}
                  title={`${activeLenUnit} ↔ ${altLenUnit}`}
                  className="px-1 py-0.5 rounded text-[9.5px] font-mono font-semibold text-sky-600 dark:text-cyan-400 hover:bg-slate-100/80 dark:hover:bg-sky-950/40"
                >
                  {activeLenUnit}↔{altLenUnit}
                </button>
              ) : undefined
            }
          >
            <input
              type="number"
              step="0.1"
              aria-label={`${isId ? 'Elevasi' : 'Elevation'} (${activeLenUnit})`}
              value={Number(
                convertLengthValue(singleNode.elevation, modelLenUnit, activeLenUnit).toFixed(2)
              )}
              onChange={(e) => {
                const v = parseFiniteNum(e.target.value);
                if (v !== null) {
                  onUpdateNode(singleNode.id, {
                    elevation: Number(convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)),
                  });
                }
              }}
              className={inputClass}
            />
          </InspectorRow>

          <div className="flex items-center justify-end gap-2 text-[10px] font-mono text-slate-400 -mt-0.5">
            <span>
              = {convertLengthValue(singleNode.elevation, modelLenUnit, altLenUnit).toFixed(2)}{' '}
              {altLenUnit}
            </span>
            <button
              type="button"
              disabled={isFetchingDem}
              onClick={() => onFetchDemSingle(singleNode.id)}
              className="text-sky-600 dark:text-cyan-400 hover:underline disabled:opacity-50 font-sans font-medium"
            >
              {isId ? 'Ambil DEM' : 'Fetch DEM'}
            </button>
          </div>

          {singleNode.type === 'junction' && (
            <InspectorRow
              label={isId ? 'Koef. emiter' : 'Emitter coeff.'}
              lockControl={
                singleNode.emitterCoeff !== null && singleNode.emitterCoeff !== undefined ? (
                  <button
                    type="button"
                    onClick={() => onUpdateNode(singleNode.id, { emitterCoeff: null })}
                    className="text-[9.5px] text-sky-600 dark:text-cyan-400 hover:underline"
                  >
                    Null
                  </button>
                ) : undefined
              }
            >
              <input
                type="number"
                step="0.05"
                min={0}
                placeholder="0"
                aria-label={isId ? 'Koef. emiter' : 'Emitter coeff.'}
                value={singleNode.emitterCoeff ?? ''}
                onChange={(e) => {
                  if (e.target.value === '') {
                    onUpdateNode(singleNode.id, { emitterCoeff: null });
                  } else {
                    const v = parseFiniteNum(e.target.value, { min: 0 });
                    if (v !== null) onUpdateNode(singleNode.id, { emitterCoeff: v });
                  }
                }}
                className={inputClass}
              />
            </InspectorRow>
          )}

          {singleNode.type === 'reservoir' && (
            <>
              <InspectorRow label={`Total Head (${activeLenUnit})`}>
                <input
                  type="number"
                  step="0.5"
                  value={Number(
                    convertLengthValue(singleNode.head, modelLenUnit, activeLenUnit).toFixed(2)
                  )}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value);
                    if (v !== null) {
                      onUpdateNode(singleNode.id, {
                        head: Number(convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)),
                      });
                    }
                  }}
                  className={inputClass}
                />
              </InspectorRow>
              <InspectorRow label={isId ? 'Pola Head' : 'Head pattern'}>
                <select
                  value={singleNode.patternId || ''}
                  onChange={(e) =>
                    onUpdateNode(singleNode.id, { patternId: e.target.value || undefined })
                  }
                  className={selectClass}
                >
                  <option value="">{isId ? '(Konstan)' : '(Constant)'}</option>
                  {Object.keys(network.patterns).map((pid) => (
                    <option key={pid} value={pid}>
                      {pid}
                    </option>
                  ))}
                </select>
              </InspectorRow>
            </>
          )}

          {singleNode.type === 'tank' && (
            <>
              <InspectorRow label={`${isId ? 'Level awal' : 'Init level'} (${activeLenUnit})`}>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={Number(
                    convertLengthValue(singleNode.initLevel, modelLenUnit, activeLenUnit).toFixed(2)
                  )}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { min: 0 });
                    if (v !== null) {
                      onUpdateNode(singleNode.id, {
                        initLevel: Number(
                          convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)
                        ),
                      });
                    }
                  }}
                  className={inputClass}
                />
              </InspectorRow>
              <InspectorRow label={`Diameter (${activeLenUnit})`}>
                <input
                  type="number"
                  step="0.5"
                  min={0.1}
                  value={Number(
                    convertLengthValue(singleNode.diameter, modelLenUnit, activeLenUnit).toFixed(2)
                  )}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { strictPositive: true });
                    if (v !== null) {
                      onUpdateNode(singleNode.id, {
                        diameter: Number(
                          convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)
                        ),
                      });
                    }
                  }}
                  className={inputClass}
                />
              </InspectorRow>
              <InspectorRow label={`${isId ? 'Level min' : 'Min level'} (${activeLenUnit})`}>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={Number(
                    convertLengthValue(singleNode.minLevel, modelLenUnit, activeLenUnit).toFixed(2)
                  )}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { min: 0 });
                    if (v !== null) {
                      onUpdateNode(singleNode.id, {
                        minLevel: Number(
                          convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)
                        ),
                      });
                    }
                  }}
                  className={inputClass}
                />
              </InspectorRow>
              <InspectorRow label={`${isId ? 'Level maks' : 'Max level'} (${activeLenUnit})`}>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={Number(
                    convertLengthValue(singleNode.maxLevel, modelLenUnit, activeLenUnit).toFixed(2)
                  )}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { min: 0 });
                    if (v !== null) {
                      onUpdateNode(singleNode.id, {
                        maxLevel: Number(
                          convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)
                        ),
                      });
                    }
                  }}
                  className={inputClass}
                />
              </InspectorRow>
              <InspectorRow label={isId ? 'Volume min' : 'Min volume'}>
                <input
                  type="number"
                  step="1"
                  min={0}
                  value={singleNode.minVolume}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { min: 0 });
                    if (v !== null) onUpdateNode(singleNode.id, { minVolume: v });
                  }}
                  className={inputClass}
                />
              </InspectorRow>
              <InspectorRow label={isId ? 'Kurva volume' : 'Volume curve'}>
                <select
                  value={singleNode.volumeCurveId || ''}
                  onChange={(e) =>
                    onUpdateNode(singleNode.id, { volumeCurveId: e.target.value || undefined })
                  }
                  className={selectClass}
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
              </InspectorRow>
            </>
          )}

        </CollapsibleGroup>

        {/* Tank Mixing Model (Tank only) */}
        {singleNode.type === 'tank' && (
          <CollapsibleGroup title={t.rightPanel.tankModel} defaultOpen={false}>
            <label className="grid grid-cols-[minmax(0,1fr)_minmax(112px,1.15fr)] items-center gap-2 min-h-[26px] cursor-pointer">
              <span className="text-[11.5px] text-slate-500 dark:text-slate-400">
                {t.rightPanel.canOverflow}
              </span>
              <div>
                <input
                  type="checkbox"
                  checked={Boolean(singleNode.canOverflow)}
                  onChange={(e) => onUpdateNode(singleNode.id, { canOverflow: e.target.checked })}
                  className="w-4 h-4 accent-sky-600 rounded"
                />
              </div>
            </label>
            <InspectorRow label={t.rightPanel.mixingModel}>
              <select
                value={singleNode.mixingModel || 'MIXED'}
                onChange={(e) =>
                  onUpdateNode(singleNode.id, {
                    mixingModel: e.target.value as 'MIXED' | '2COMP' | 'FIFO' | 'LIFO',
                  })
                }
                className={selectClass}
              >
                <option value="MIXED">MIXED</option>
                <option value="2COMP">2COMP</option>
                <option value="FIFO">FIFO</option>
                <option value="LIFO">LIFO</option>
              </select>
            </InspectorRow>
            <InspectorRow label={isId ? 'Fraksi Pencampuran' : 'Mixing Fraction'}>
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
                className={inputClass}
              />
            </InspectorRow>
            <InspectorRow label={isId ? 'Koef. Reaksi Bulk Tangki (/hari)' : 'Tank Bulk Coeff (/d)'}>
              <input
                type="number"
                step="0.1"
                placeholder={isId ? 'Kosong' : 'Null'}
                value={singleNode.tankKBulk ?? ''}
                onChange={(e) => {
                  if (e.target.value === '') {
                    onUpdateNode(singleNode.id, { tankKBulk: null });
                  } else {
                    const v = parseFiniteNum(e.target.value);
                    if (v !== null) onUpdateNode(singleNode.id, { tankKBulk: v });
                  }
                }}
                className={inputClass}
              />
            </InspectorRow>
          </CollapsibleGroup>
        )}

        {/* 3. Junction Demands (Matches video: "+ Tambah kebutuhan langsung" & "Kebutuhan langsung (l/s)") */}
        {singleNode.type === 'junction' && (
          <CollapsibleGroup
            title={isId ? 'Kebutuhan' : 'Demands'}
            badge={
              singleNode.demandCategories?.length
                ? `+${singleNode.demandCategories.length}`
                : undefined
            }
          >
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
              className="w-full h-7 flex items-center justify-center gap-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/70 text-[11.5px] font-medium text-slate-700 dark:text-slate-200 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isId ? 'Tambah kebutuhan langsung' : 'Add direct demand'}</span>
            </button>

            <InspectorRow label={`${isId ? 'Kebutuhan langsung' : 'Direct demand'} (${fUnit})`}>
              <input
                type="number"
                step="0.1"
                aria-label={`${isId ? 'Kebutuhan langsung' : 'Direct demand'} (${fUnit})`}
                value={singleNode.baseDemand}
                onChange={(e) => {
                  const v = parseFiniteNum(e.target.value);
                  if (v !== null) onUpdateNode(singleNode.id, { baseDemand: v });
                }}
                className={inputClass}
              />
            </InspectorRow>

            <InspectorRow label={isId ? 'Pola kebutuhan' : 'Demand pattern'}>
              <select
                value={singleNode.patternId || ''}
                onChange={(e) =>
                  onUpdateNode(singleNode.id, { patternId: e.target.value || undefined })
                }
                className={selectClass}
              >
                <option value="">{isId ? '(Konstan)' : '(Constant)'}</option>
                {Object.keys(network.patterns).map((pid) => (
                  <option key={pid} value={pid}>
                    {pid}
                  </option>
                ))}
              </select>
            </InspectorRow>

            {(cpDemandMap[singleNode.id] || 0) > 0 && (
              <div className="text-[10.5px] text-teal-700 dark:text-teal-400 font-mono">
                + {(cpDemandMap[singleNode.id] || 0).toFixed(3)} {fUnit}{' '}
                {isId ? 'dari Titik Pelanggan' : 'from Customer Points'}
              </div>
            )}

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
          </CollapsibleGroup>
        )}

        {/* 4. Water Quality */}
        <CollapsibleGroup title={isId ? 'Kualitas' : 'Water quality'} defaultOpen={true}>
          <InspectorRow label={isId ? 'Kualitas awal' : 'Initial quality'}>
            <input
              type="number"
              step="0.1"
              min={0}
              placeholder="0"
              aria-label={isId ? 'Kualitas awal' : 'Initial quality'}
              value={singleNode.initQuality ?? ''}
              onChange={(e) => {
                if (e.target.value === '') {
                  onUpdateNode(singleNode.id, { initQuality: null });
                } else {
                  const v = parseFiniteNum(e.target.value, { min: 0 });
                  if (v !== null) onUpdateNode(singleNode.id, { initQuality: v });
                }
              }}
              className={inputClass}
            />
          </InspectorRow>

          <InspectorRow label={isId ? 'Jenis sumber bahan kimia' : 'Chemical source type'}>
            <select
              aria-label={isId ? 'Jenis sumber bahan kimia' : 'Chemical source type'}
              value={chemSrc?.type || ''}
              onChange={(e) => {
                const v = e.target.value;
                if (!v) {
                  onUpdateNode(singleNode.id, { chemicalSource: undefined });
                } else {
                  onUpdateNode(singleNode.id, {
                    chemicalSource: {
                      type: v as ChemicalSourceType,
                      strength: chemSrc?.strength ?? 1.0,
                      patternId: chemSrc?.patternId,
                    },
                  });
                }
              }}
              className={selectClass}
            >
              <option value="">{isId ? 'Tidak ada' : 'None'}</option>
              <option value="CONCEN">CONCEN</option>
              <option value="MASS">MASS</option>
              <option value="SETPOINT">SETPOINT</option>
              <option value="FLOWPACED">FLOWPACED</option>
            </select>
          </InspectorRow>

          {chemSrc && (
            <>
              <InspectorRow label={t.rightPanel.sourceStrength}>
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
                  className={inputClass}
                />
              </InspectorRow>
              <InspectorRow label={t.rightPanel.sourcePattern}>
                <select
                  value={chemSrc.patternId || ''}
                  onChange={(e) =>
                    onUpdateNode(singleNode.id, {
                      chemicalSource: { ...chemSrc, patternId: e.target.value || undefined },
                    })
                  }
                  className={selectClass}
                >
                  <option value="">{isId ? '(Konstan)' : '(Constant)'}</option>
                  {Object.keys(network.patterns).map((pid) => (
                    <option key={pid} value={pid}>
                      {pid}
                    </option>
                  ))}
                </select>
              </InspectorRow>
            </>
          )}
        </CollapsibleGroup>

        {/* 5. Simulation Results (ALWAYS visible, shows "Tidak tersedia" / "Not available" before running simulation) */}
        <CollapsibleGroup title={isId ? 'Hasil simulasi' : 'Simulation results'} defaultOpen={true}>
          <SimResultRow
            label={`${isId ? 'Tekanan' : 'Pressure'} (${conv.pressureLabel})`}
            value={nodeSim ? nodeSim.pressure.toFixed(2) : null}
            notAvailableLabel={notAvailText}
            tone={nodeSim && nodeSim.pressure < 0 ? 'warning' : 'default'}
          />
          <SimResultRow
            label={`${isId ? 'Tekanan min' : 'Min pressure'} (${conv.pressureLabel})`}
            value={pressureBounds ? pressureBounds.minPressure.toFixed(2) : null}
            notAvailableLabel={notAvailText}
          />
          <SimResultRow
            label={`${isId ? 'Tekanan maks' : 'Max pressure'} (${conv.pressureLabel})`}
            value={pressureBounds ? pressureBounds.maxPressure.toFixed(2) : null}
            notAvailableLabel={notAvailText}
          />
          <SimResultRow
            label={`Head (${activeLenUnit})`}
            value={
              nodeSim
                ? convertLengthValue(nodeSim.head, modelLenUnit, activeLenUnit).toFixed(2)
                : null
            }
            notAvailableLabel={notAvailText}
          />
          <SimResultRow
            label={`${isId ? 'Kebutuhan aktual' : 'Actual demand'} (${fUnit})`}
            value={nodeSim ? nodeSim.demand.toFixed(2) : null}
            notAvailableLabel={notAvailText}
          />
          <SimResultRow
            label={`${isId ? 'Kebocoran' : 'Leakage'} (${fUnit})`}
            value={nodeLeakFlow !== null ? nodeLeakFlow.toFixed(2) : null}
            notAvailableLabel={notAvailText}
          />
          {singleNode.type === 'tank' && (
            <SimResultRow
              label={`${isId ? 'Level tangki' : 'Tank level'} (${activeLenUnit})`}
              value={
                nodeSim && nodeSim.tankLevel !== undefined
                  ? `${convertLengthValue(nodeSim.tankLevel, modelLenUnit, activeLenUnit).toFixed(2)} (${(nodeSim.tankPercent ?? 0).toFixed(0)}%)`
                  : null
              }
              notAvailableLabel={notAvailText}
            />
          )}
          {network.options.qualityType !== 'NONE' && (
            <SimResultRow
              label={
                network.options.qualityType === 'AGE'
                  ? isId
                    ? 'Umur air (j)'
                    : 'Water age (h)'
                  : network.options.qualityType === 'TRACE'
                    ? 'Source trace (%)'
                    : `${network.options.chemicalName} (${network.options.massUnits || 'mg/L'})`
              }
              value={
                nodeSim
                  ? network.options.qualityType === 'AGE'
                    ? nodeSim.waterAge.toFixed(1)
                    : network.options.qualityType === 'TRACE'
                      ? `${nodeSim.quality.toFixed(1)}%`
                      : nodeSim.quality.toFixed(2)
                  : null
              }
              notAvailableLabel={notAvailText}
            />
          )}
        </CollapsibleGroup>

        {/* Secondary Metadata & Coordinates (collapsed by default below results) */}
        <CollapsibleGroup
          title={isId ? 'Tag & Catatan' : 'Tag & Notes'}
          defaultOpen={false}
          badge={singleNode.tag || undefined}
        >
          <InspectorRow label={isId ? 'Zona / Tag' : 'Zone / Tag'}>
            <input
              type="text"
              value={singleNode.tag || ''}
              placeholder={isId ? 'cth. DMA Tengah' : 'e.g. Zone A'}
              onChange={(e) => onUpdateNode(singleNode.id, { tag: e.target.value })}
              className="w-full h-7 px-2 text-[12px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
          </InspectorRow>
          <InspectorRow label={isId ? 'Catatan' : 'Description'}>
            <input
              type="text"
              value={singleNode.description || ''}
              onChange={(e) => onUpdateNode(singleNode.id, { description: e.target.value })}
              className="w-full h-7 px-2 text-[12px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
          </InspectorRow>
        </CollapsibleGroup>

        {/* Coordinates (UTM & WGS84) */}
        {(() => {
          const prefZone = network.coordinateBounds?.preferredUtmZone;
          const utm = latLngToUtm(
            singleNode.lat,
            singleNode.lng,
            prefZone && prefZone !== 'auto' ? prefZone : undefined
          );
          return (
            <CollapsibleGroup
              title={isId ? 'Koordinat Lokasi' : 'Coordinates'}
              defaultOpen={false}
              badge={`UTM ${utm.zoneId}`}
            >
              <div className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 space-y-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-semibold text-sky-900 dark:text-cyan-300">
                    UTM {utm.zoneId}
                  </span>
                  <span className="font-mono text-slate-500">EPSG:{utm.epsg}</span>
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
                      className="w-full px-1.5 py-1 font-mono text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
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
                      className="w-full px-1.5 py-1 font-mono text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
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
            </CollapsibleGroup>
          );
        })()}

        {renderCustomAttributesSection(singleNode.type, singleNode.customAttributes, (nextMap) =>
          onUpdateNode(singleNode.id, { customAttributes: nextMap })
        )}
      </div>
    );
  }

  /* =========================================================
     SINGLE LINK INSPECTOR (Pipe / Pump / Valve)
     ========================================================= */
  if (singleLink) {
    const linkSim = timestep?.links[singleLink.id];
    const pipeLeakFlow =
      singleLink.type === 'pipe' ? computePipeLeakageFlow(network, singleLink, timestep) : null;
    const linkTypeTitle =
      singleLink.type === 'pipe'
        ? isId
          ? 'Pipa'
          : 'Pipe'
        : singleLink.type === 'pump'
          ? isId
            ? 'Pompa'
            : 'Pump'
          : isId
            ? 'Katup'
            : 'Valve';

    const localizeActualStatus = (status: string): string => {
      if (!isId) return status;
      if (status === 'Open') return 'Terbuka';
      if (status === 'Closed') return 'Tertutup';
      if (status === 'Active') return 'Aktif';
      if (status === 'CV-Closed') return 'CV-Tertutup';
      return status;
    };

    const inputClass =
      'w-full h-7 px-2 text-[12px] font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:bg-slate-100 dark:disabled:bg-slate-900 disabled:text-slate-400';
    const selectClass =
      'w-full h-7 px-1.5 text-[12px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-sky-500 disabled:bg-slate-100 dark:disabled:bg-slate-900 disabled:text-slate-400';

    return (
      <div key={`link-${singleLink.id}`} className="space-y-2.5">
        {/* Header + Inline Action Icons */}
        <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-md border border-slate-200 dark:border-slate-700 bg-[#F4F7FA] dark:bg-slate-800/80 text-[#0B6E8C] dark:text-cyan-300 flex items-center justify-center shrink-0">
              <HydraulicAssetIcon assetType={singleLink.type} className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[15px] font-bold font-mono text-slate-900 dark:text-slate-100 leading-tight truncate">
                {singleLink.id}
              </h3>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {linkTypeTitle}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={() => onZoomToAsset('link', singleLink.id)}
              title={t.rightPanel.zoomTo}
              aria-label={t.rightPanel.zoomTo}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
            >
              <Crosshair className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onReverseLink(singleLink.id)}
              title={t.rightPanel.reverseLink}
              aria-label={t.rightPanel.reverseLink}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
            </button>
            {singleLink.type === 'pipe' && (
              <button
                type="button"
                onClick={() => onSplitPipe(singleLink.id)}
                title={t.rightPanel.splitPipe}
                aria-label={t.rightPanel.splitPipe}
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
              >
                <Scissors className="w-3.5 h-3.5" />
              </button>
            )}
            {singleLink.type === 'pipe' && onRedrawPipe && (
              <button
                type="button"
                onClick={() => onRedrawPipe(singleLink.id)}
                title={t.rightPanel.redrawPipe}
                aria-label={t.rightPanel.redrawPipe}
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
              >
                <PenTool className="w-3.5 h-3.5" />
              </button>
            )}
            {onReconnectLink && (
              <button
                type="button"
                onClick={() => onReconnectLink(singleLink.id)}
                title={t.rightPanel.connectReconnect}
                aria-label={t.rightPanel.connectReconnect}
                className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
              >
                <Link2 className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onOpenGraphForAsset('link', singleLink.id)}
              title={t.rightPanel.openGraph}
              aria-label={t.rightPanel.openGraph}
              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition-colors"
            >
              <LineChart className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onDeleteSelected}
              title={t.rightPanel.deleteAsset}
              aria-label={t.rightPanel.deleteAsset}
              className="p-1.5 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* 1. Connections (Collapsed by default, exact match to video!) */}
        <CollapsibleGroup title={isId ? 'Koneksi' : 'Connections'} defaultOpen={false}>
          <InspectorRow label={isId ? 'Node awal' : 'Start node'}>
            <button
              type="button"
              onClick={() => onZoomToAsset('node', singleLink.fromNode)}
              className="text-[12px] font-mono font-medium text-sky-700 dark:text-cyan-400 hover:underline text-left"
            >
              {singleLink.fromNode}
            </button>
          </InspectorRow>
          <InspectorRow label={isId ? 'Node akhir' : 'End node'}>
            <button
              type="button"
              onClick={() => onZoomToAsset('node', singleLink.toNode)}
              className="text-[12px] font-mono font-medium text-sky-700 dark:text-cyan-400 hover:underline text-left"
            >
              {singleLink.toNode}
            </button>
          </InspectorRow>

          {/* Start / End Node Elevations & DEM Parity */}
          {(() => {
            void demCacheVersion;
            const startNode = network.nodes[singleLink.fromNode];
            const endNode = network.nodes[singleLink.toNode];
            if (!startNode || !endNode) return null;
            const startElevM = convertLengthValue(startNode.elevation, modelLenUnit, 'm');
            const endElevM = convertLengthValue(endNode.elevation, modelLenUnit, 'm');
            const startElevDisp = convertLengthValue(startElevM, 'm', activeLenUnit);
            const endElevDisp = convertLengthValue(endElevM, 'm', activeLenUnit);
            const deltaZDisp = endElevDisp - startElevDisp;
            const geomDistM = calculatePolylineLengthMeters([
              { lat: startNode.lat, lng: startNode.lng },
              ...singleLink.vertices,
              { lat: endNode.lat, lng: endNode.lng },
            ]);
            const linkLenM =
              singleLink.type === 'pipe' && singleLink.length > 0
                ? convertLengthValue(singleLink.length, modelLenUnit, 'm')
                : geomDistM;
            const slopePct = linkLenM > 0.05 ? ((endElevM - startElevM) / linkLenM) * 100 : 0;

            const startDemM = sampleActiveDemElevationMeters(
              { lat: startNode.lat, lng: startNode.lng },
              elevationSource,
              datumOffsetM,
              userDem
            ).elevationM;
            const endDemM = sampleActiveDemElevationMeters(
              { lat: endNode.lat, lng: endNode.lng },
              elevationSource,
              datumOffsetM,
              userDem
            ).elevationM;
            const diffStartM = startDemM !== null ? Math.abs(startElevM - startDemM) : 0;
            const diffEndM = endDemM !== null ? Math.abs(endElevM - endDemM) : 0;
            const maxDiffM = Math.max(diffStartM, diffEndM);
            const isDemSynced = maxDiffM <= 0.5;

            return (
              <div
                data-testid="link-endpoint-elevations"
                className="mt-1.5 p-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 space-y-1.5 font-mono text-[11px] tabular-nums"
              >
                <div className="flex items-center justify-between text-[10.5px]">
                  <span className="text-slate-500 font-sans">
                    {startNode.id}: <strong className="text-slate-800 dark:text-slate-200">{startElevDisp.toFixed(1)}{activeLenUnit}</strong>
                  </span>
                  <span className="text-slate-500 font-sans">
                    {endNode.id}: <strong className="text-slate-800 dark:text-slate-200">{endElevDisp.toFixed(1)}{activeLenUnit}</strong>
                  </span>
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500">
                  <span>
                    ΔZ: {deltaZDisp >= 0 ? '+' : ''}
                    {deltaZDisp.toFixed(1)} {activeLenUnit}
                  </span>
                  <span>
                    {isId ? 'Kelandaian' : 'Slope'}: {slopePct >= 0 ? '+' : ''}
                    {slopePct.toFixed(2)}%
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-0.5 font-sans">
                  <button
                    type="button"
                    data-testid="inspector-sync-link-dem-btn"
                    disabled={isFetchingDem}
                    onClick={() => {
                      triggerSpin('dem');
                      if (onFetchDemNodes) {
                        onFetchDemNodes([startNode.id, endNode.id]);
                      } else {
                        onFetchDemSingle(startNode.id);
                      }
                    }}
                    className={`flex-1 flex items-center justify-center gap-1 py-1 px-2 rounded text-[10.5px] font-medium transition-colors disabled:opacity-50 ${
                      isDemSynced
                        ? 'bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300'
                        : 'bg-amber-600 hover:bg-amber-700 text-white'
                    }`}
                  >
                    <RefreshCw className={`w-3 h-3 ${isFetchingDem || isSpinning('dem') ? 'animate-spin' : ''}`} />
                    <span>
                      {isDemSynced
                        ? isId
                          ? 'DEM Selaras'
                          : 'DEM Synced'
                        : isId
                          ? 'Sinkron DEM'
                          : 'Sync DEM'}
                    </span>
                  </button>
                  {singleLink.type === 'pipe' && onShowElevationProfile && (
                    <button
                      type="button"
                      data-testid="inspector-open-profile-btn"
                      onClick={() => onShowElevationProfile(singleLink.id)}
                      className="flex-1 flex items-center justify-center gap-1 py-1 px-2 rounded text-[10.5px] font-medium bg-rose-700 hover:bg-rose-800 text-white transition-colors"
                    >
                      <Mountain className="w-3 h-3" />
                      <span>{isId ? 'Profil Ketinggian' : 'Elev. Profile'}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
        </CollapsibleGroup>

        {/* 2. Active Topology */}
        <CollapsibleGroup title={t.rightPanel.activeTopology}>
          <label className="grid grid-cols-[minmax(0,1fr)_minmax(112px,1.15fr)] items-center gap-2 min-h-[26px] cursor-pointer">
            <span className="text-[11.5px] text-slate-500 dark:text-slate-400">
              {isId ? 'Diaktifkan' : 'Enabled'}
            </span>
            <div className="flex items-center">
              <input
                type="checkbox"
                checked={singleLink.enabled !== false}
                onChange={(e) => onUpdateLink(singleLink.id, { enabled: e.target.checked })}
                className="w-4 h-4 accent-sky-600 rounded"
              />
            </div>
          </label>
        </CollapsibleGroup>

        {/* 3. Model Attributes */}
        <CollapsibleGroup title={t.rightPanel.modelAttributes}>
          {singleLink.type === 'pipe' && (
            <>
              <InspectorRow label={isId ? 'Status awal' : 'Initial status'}>
                <select
                  aria-label={isId ? 'Status awal' : 'Initial status'}
                  value={singleLink.status}
                  onChange={(e) =>
                    onUpdateLink(singleLink.id, { status: e.target.value as PipeStatus })
                  }
                  className={selectClass}
                >
                  <option value="Open">{t.common.open}</option>
                  <option value="Closed">{t.common.closed}</option>
                  <option value="CV">{t.common.cv}</option>
                </select>
              </InspectorRow>

              <InspectorRow label={`Diameter (${conv.diamLabel})`}>
                <input
                  type="number"
                  min={0.1}
                  aria-label={`Diameter (${conv.diamLabel})`}
                  value={singleLink.diameter}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { strictPositive: true });
                    if (v !== null) onUpdateLink(singleLink.id, { diameter: v });
                  }}
                  className={inputClass}
                />
              </InspectorRow>

              <InspectorRow
                label={`${isId ? 'Panjang' : 'Length'} (${activeLenUnit})`}
                lockControl={
                  onToggleDisplayLengthUnit ? (
                    <button
                      type="button"
                      onClick={onToggleDisplayLengthUnit}
                      title={`${activeLenUnit} ↔ ${altLenUnit}`}
                      className="px-1 py-0.5 rounded text-[9.5px] font-mono font-semibold text-sky-600 dark:text-cyan-400 hover:bg-slate-100/80 dark:hover:bg-sky-950/40"
                    >
                      {activeLenUnit}↔{altLenUnit}
                    </button>
                  ) : undefined
                }
              >
                <input
                  type="number"
                  min={0.1}
                  aria-label={`${isId ? 'Panjang' : 'Length'} (${activeLenUnit})`}
                  value={Number(
                    convertLengthValue(singleLink.length, modelLenUnit, activeLenUnit).toFixed(2)
                  )}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { strictPositive: true });
                    if (v !== null) {
                      onUpdateLink(singleLink.id, {
                        length: Number(
                          convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)
                        ),
                      });
                    }
                  }}
                  className={inputClass}
                />
              </InspectorRow>

              <InspectorRow label="Material">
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
                  className={selectClass}
                >
                  <option value="">{isId ? 'Tidak ada' : 'None'}</option>
                  {PIPE_MATERIAL_PRESETS.map((p) => (
                    <option key={p.material} value={p.material}>
                      {p.material} (C={p.roughnessHW})
                    </option>
                  ))}
                </select>
              </InspectorRow>

              <InspectorRow label={isId ? 'Tahun pemasangan' : 'Install year'}>
                <input
                  type="number"
                  placeholder=""
                  aria-label={isId ? 'Tahun pemasangan' : 'Install year'}
                  value={singleLink.installYear ?? ''}
                  onChange={(e) => {
                    if (e.target.value === '') {
                      onUpdateLink(singleLink.id, { installYear: null });
                    } else {
                      const v = parseFiniteNum(e.target.value, { min: 1850 });
                      if (v !== null) onUpdateLink(singleLink.id, { installYear: v });
                    }
                  }}
                  className={inputClass}
                />
              </InspectorRow>

              <InspectorRow label={isId ? 'Kekasaran' : 'Roughness'}>
                <input
                  type="number"
                  step="0.1"
                  min={0.0001}
                  aria-label={isId ? 'Kekasaran' : 'Roughness'}
                  value={singleLink.roughness}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { strictPositive: true });
                    if (v !== null) onUpdateLink(singleLink.id, { roughness: v });
                  }}
                  className={inputClass}
                />
              </InspectorRow>

              <InspectorRow label={isId ? 'Koef. rugi' : 'Loss coeff.'}>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  aria-label={isId ? 'Koef. rugi' : 'Loss coeff.'}
                  value={singleLink.minorLoss}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { min: 0 });
                    if (v !== null) onUpdateLink(singleLink.id, { minorLoss: v });
                  }}
                  className={inputClass}
                />
              </InspectorRow>

            </>
          )}

          {singleLink.type === 'pump' && (
            <>
              <InspectorRow label={isId ? 'Status awal' : 'Initial status'}>
                <select
                  value={singleLink.status}
                  onChange={(e) =>
                    onUpdateLink(singleLink.id, { status: e.target.value as 'Open' | 'Closed' })
                  }
                  className={selectClass}
                >
                  <option value="Open">{t.common.open}</option>
                  <option value="Closed">{t.common.closed}</option>
                </select>
              </InspectorRow>
              <InspectorRow label={isId ? 'Kecepatan relatif' : 'Relative speed'}>
                <input
                  type="number"
                  step="0.05"
                  min={0}
                  value={singleLink.speed}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { min: 0 });
                    if (v !== null) onUpdateLink(singleLink.id, { speed: v });
                  }}
                  className={inputClass}
                />
              </InspectorRow>
              <InspectorRow label={isId ? 'Pola kecepatan' : 'Speed pattern'}>
                <select
                  value={singleLink.patternId || ''}
                  onChange={(e) =>
                    onUpdateLink(singleLink.id, { patternId: e.target.value || undefined })
                  }
                  className={selectClass}
                >
                  <option value="">{isId ? '(Konstan)' : '(Constant)'}</option>
                  {Object.keys(network.patterns).map((pid) => (
                    <option key={pid} value={pid}>
                      {pid}
                    </option>
                  ))}
                </select>
              </InspectorRow>
            </>
          )}

          {singleLink.type === 'valve' && (
            <>
              <InspectorRow label={isId ? 'Tipe katup' : 'Valve type'}>
                <select
                  value={singleLink.valveType}
                  onChange={(e) =>
                    onUpdateLink(singleLink.id, { valveType: e.target.value as ValveType })
                  }
                  className={selectClass}
                >
                  {(['PRV', 'PSV', 'PBV', 'FCV', 'TCV', 'GPV'] as ValveType[]).map((vt) => (
                    <option key={vt} value={vt}>
                      {vt}
                    </option>
                  ))}
                </select>
              </InspectorRow>
              <InspectorRow label={isId ? 'Status awal' : 'Initial status'}>
                <select
                  value={singleLink.status}
                  onChange={(e) =>
                    onUpdateLink(singleLink.id, {
                      status: e.target.value as 'Active' | 'Open' | 'Closed',
                    })
                  }
                  className={selectClass}
                >
                  <option value="Active">{isId ? 'Aktif' : 'Active'}</option>
                  <option value="Open">{t.common.open}</option>
                  <option value="Closed">{t.common.closed}</option>
                </select>
              </InspectorRow>
              <InspectorRow label={`Diameter (${conv.diamLabel})`}>
                <input
                  type="number"
                  min={0.1}
                  value={singleLink.diameter}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { strictPositive: true });
                    if (v !== null) onUpdateLink(singleLink.id, { diameter: v });
                  }}
                  className={inputClass}
                />
              </InspectorRow>
              <InspectorRow label="Setting">
                <input
                  type="number"
                  step="0.5"
                  value={singleLink.setting}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value);
                    if (v !== null) onUpdateLink(singleLink.id, { setting: v });
                  }}
                  className={inputClass}
                />
              </InspectorRow>
              <InspectorRow label={isId ? 'Koef. rugi' : 'Loss coeff.'}>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  value={singleLink.minorLoss}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { min: 0 });
                    if (v !== null) onUpdateLink(singleLink.id, { minorLoss: v });
                  }}
                  className={inputClass}
                />
              </InspectorRow>
            </>
          )}

        </CollapsibleGroup>

        {/* 4. Pipe Leakage (exact match to video section order!) */}
        {singleLink.type === 'pipe' && (
          <>
            <CollapsibleGroup
              title={isId ? 'Kebocoran' : 'Leakage'}
              defaultOpen={Boolean(singleLink.leakArea || singleLink.leakExpansion)}
            >
              <InspectorRow label={isId ? 'Area kebocoran (mm²/100 m)' : 'Leak area (mm²/100 m)'}>
                <input
                  type="number"
                  step="0.1"
                  min={0}
                  placeholder="0"
                  aria-label={isId ? 'Area kebocoran (mm²/100 m)' : 'Leak area (mm²/100 m)'}
                  value={singleLink.leakArea ?? ''}
                  onChange={(e) => {
                    if (e.target.value === '') {
                      onUpdateLink(singleLink.id, { leakArea: null });
                    } else {
                      const v = parseFiniteNum(e.target.value, { min: 0 });
                      if (v !== null) onUpdateLink(singleLink.id, { leakArea: v });
                    }
                  }}
                  className={inputClass}
                />
              </InspectorRow>
              <InspectorRow label={isId ? 'Perluasan kebocoran (mm²/m)' : 'Leak expansion (mm²/m)'}>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  placeholder="0"
                  aria-label={isId ? 'Perluasan kebocoran (mm²/m)' : 'Leak expansion (mm²/m)'}
                  value={singleLink.leakExpansion ?? ''}
                  onChange={(e) => {
                    if (e.target.value === '') {
                      onUpdateLink(singleLink.id, { leakExpansion: null });
                    } else {
                      const v = parseFiniteNum(e.target.value, { min: 0 });
                      if (v !== null) onUpdateLink(singleLink.id, { leakExpansion: v });
                    }
                  }}
                  className={inputClass}
                />
              </InspectorRow>
            </CollapsibleGroup>

            {/* 5. Pipe Water Quality (exact match to video!) */}
            <CollapsibleGroup
              title={isId ? 'Kualitas' : 'Water quality'}
              defaultOpen={true}
            >
              <InspectorRow label={isId ? 'Koefisien reaksi bulk' : 'Bulk reaction coeff.'}>
                <input
                  type="number"
                  step="0.05"
                  placeholder="0"
                  aria-label={isId ? 'Koefisien reaksi bulk' : 'Bulk reaction coeff.'}
                  value={singleLink.bulkCoeff ?? ''}
                  onChange={(e) => {
                    if (e.target.value === '') {
                      onUpdateLink(singleLink.id, { bulkCoeff: null });
                    } else {
                      const v = parseFiniteNum(e.target.value);
                      if (v !== null) onUpdateLink(singleLink.id, { bulkCoeff: v });
                    }
                  }}
                  className={inputClass}
                />
              </InspectorRow>
              <InspectorRow label={isId ? 'Koefisien reaksi dinding' : 'Wall reaction coeff.'}>
                <input
                  type="number"
                  step="0.05"
                  placeholder="0"
                  aria-label={isId ? 'Koefisien reaksi dinding' : 'Wall reaction coeff.'}
                  value={singleLink.wallCoeff ?? ''}
                  onChange={(e) => {
                    if (e.target.value === '') {
                      onUpdateLink(singleLink.id, { wallCoeff: null });
                    } else {
                      const v = parseFiniteNum(e.target.value);
                      if (v !== null) onUpdateLink(singleLink.id, { wallCoeff: v });
                    }
                  }}
                  className={inputClass}
                />
              </InspectorRow>
            </CollapsibleGroup>
          </>
        )}

        {/* Pump-only sections: Pump Mode/Curve & Energy */}
        {singleLink.type === 'pump' && (
          <>
            <CollapsibleGroup title={t.rightPanel.pumpCurveSection}>
              <InspectorRow label={t.rightPanel.pumpType}>
                <select
                  value={
                    singleLink.pumpType ||
                    (singleLink.power && !singleLink.curveId ? 'constant-power' : 'custom-curve')
                  }
                  onChange={(e) =>
                    onUpdateLink(singleLink.id, { pumpType: e.target.value as PumpModeType })
                  }
                  className={selectClass}
                >
                  <option value="1-point">{t.rightPanel.pumpCurve1Point}</option>
                  <option value="3-point">{t.rightPanel.pumpCurve3Point}</option>
                  <option value="constant-power">{t.rightPanel.pumpConstantPower}</option>
                  <option value="custom-curve">{t.rightPanel.pumpCustomCurve}</option>
                </select>
              </InspectorRow>

              {(singleLink.pumpType || (singleLink.power && !singleLink.curveId ? 'constant-power' : 'custom-curve')) ===
              'constant-power' ? (
                <InspectorRow label={isId ? 'Daya (kW)' : 'Power (kW)'}>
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
                    className={inputClass}
                  />
                </InspectorRow>
              ) : (singleLink.pumpType || 'custom-curve') === '1-point' ? (
                <>
                  <InspectorRow label={`${isId ? 'Debit Desain' : 'Design Flow'} (${conv.flowLabel})`}>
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
                      className={inputClass}
                    />
                  </InspectorRow>
                  <InspectorRow label={`${isId ? 'Head Desain' : 'Design Head'} (${conv.lengthLabel})`}>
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
                      className={inputClass}
                    />
                  </InspectorRow>
                </>
              ) : singleLink.pumpType === '3-point' ? (
                <>
                  <InspectorRow label={isId ? 'Head Shutoff' : 'Shutoff Head'}>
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
                      className={inputClass}
                    />
                  </InspectorRow>
                  <InspectorRow label={isId ? 'Debit Desain' : 'Design Flow'}>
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
                      className={inputClass}
                    />
                  </InspectorRow>
                  <InspectorRow label={isId ? 'Head Desain' : 'Design Head'}>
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
                      className={inputClass}
                    />
                  </InspectorRow>
                  <InspectorRow label={isId ? 'Debit Maks' : 'Max Flow'}>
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
                      className={inputClass}
                    />
                  </InspectorRow>
                </>
              ) : (
                <InspectorRow label={isId ? 'ID Kurva Pompa' : 'Pump Curve ID'}>
                  <select
                    value={singleLink.curveId || ''}
                    onChange={(e) =>
                      onUpdateLink(singleLink.id, { curveId: e.target.value || undefined })
                    }
                    className={selectClass}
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
                </InspectorRow>
              )}

              {(network.pumpLibrary?.length ?? 0) > 0 && (
                <InspectorRow label={t.toolbar.pumpLibrary}>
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
                    className={selectClass}
                  >
                    <option value="">-- {isId ? 'Terapkan Pustaka Pompa' : 'Apply Pump Preset'} --</option>
                    {network.pumpLibrary?.map((lib) => (
                      <option key={lib.id} value={lib.id}>
                        {lib.name}
                      </option>
                    ))}
                  </select>
                </InspectorRow>
              )}
            </CollapsibleGroup>

            <CollapsibleGroup title={t.rightPanel.energy} defaultOpen={false}>
              <InspectorRow label={isId ? 'Efisiensi (%)' : 'Efficiency (%)'}>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={singleLink.efficiency}
                  onChange={(e) => {
                    const v = parseFiniteNum(e.target.value, { strictPositive: true });
                    if (v !== null && v <= 100) onUpdateLink(singleLink.id, { efficiency: v });
                  }}
                  className={inputClass}
                />
              </InspectorRow>
              <InspectorRow label={isId ? 'Kurva Efisiensi' : 'Efficiency Curve'}>
                <select
                  value={singleLink.efficiencyCurveId || ''}
                  onChange={(e) =>
                    onUpdateLink(singleLink.id, {
                      efficiencyCurveId: e.target.value || undefined,
                    })
                  }
                  className={selectClass}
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
              </InspectorRow>
              <InspectorRow label={isId ? 'Harga Energi' : 'Energy Price'}>
                <input
                  type="number"
                  min={0}
                  placeholder={isId ? 'Standar' : 'Default'}
                  value={singleLink.energyPrice ?? ''}
                  onChange={(e) => {
                    if (e.target.value === '') {
                      onUpdateLink(singleLink.id, { energyPrice: null });
                    } else {
                      const v = parseFiniteNum(e.target.value, { min: 0 });
                      if (v !== null) onUpdateLink(singleLink.id, { energyPrice: v });
                    }
                  }}
                  className={inputClass}
                />
              </InspectorRow>
              <InspectorRow label={isId ? 'Pola Harga' : 'Price Pattern'}>
                <select
                  value={singleLink.energyPatternId || ''}
                  onChange={(e) =>
                    onUpdateLink(singleLink.id, {
                      energyPatternId: e.target.value || undefined,
                    })
                  }
                  className={selectClass}
                >
                  <option value="">{isId ? '(Standar)' : '(Default)'}</option>
                  {Object.keys(network.patterns).map((pid) => (
                    <option key={pid} value={pid}>
                      {pid}
                    </option>
                  ))}
                </select>
              </InspectorRow>
            </CollapsibleGroup>
          </>
        )}

        {/* 6. Simulation Results (ALWAYS visible, matches video!) */}
        <CollapsibleGroup title={isId ? 'Hasil simulasi' : 'Simulation results'} defaultOpen={true}>
          <SimResultRow
            label={`${isId ? 'Aliran' : 'Flow'} (${fUnit})`}
            value={linkSim ? linkSim.flow.toFixed(2) : null}
            notAvailableLabel={notAvailText}
          />
          <SimResultRow
            label={`${isId ? 'Kecepatan' : 'Velocity'} (${conv.velocityLabel})`}
            value={linkSim ? linkSim.velocity.toFixed(2) : null}
            notAvailableLabel={notAvailText}
          />
          <SimResultRow
            label={`${isId ? 'Kehilangan tekanan unit' : 'Unit headloss'} (${conv.headlossLabel})`}
            value={linkSim ? linkSim.unitHeadloss.toFixed(2) : null}
            notAvailableLabel={notAvailText}
          />
          <SimResultRow
            label={`${isId ? 'Kehilangan head' : 'Headloss'} (${activeLenUnit})`}
            value={
              linkSim
                ? convertLengthValue(linkSim.headloss, modelLenUnit, activeLenUnit).toFixed(2)
                : null
            }
            notAvailableLabel={notAvailText}
          />
          {singleLink.type === 'pipe' && (
            <SimResultRow
              label={`${isId ? 'Kebocoran' : 'Leakage'} (${fUnit})`}
              value={pipeLeakFlow !== null ? pipeLeakFlow.toFixed(2) : null}
              notAvailableLabel={notAvailText}
            />
          )}
          <SimResultRow
            label={isId ? 'Status aktual' : 'Actual status'}
            value={linkSim ? localizeActualStatus(linkSim.status) : null}
            notAvailableLabel={notAvailText}
            tone={linkSim ? 'positive' : 'default'}
          />
          {linkSim && linkSim.frictionFactor !== undefined && (
            <SimResultRow
              label={
                singleLink.type === 'pump'
                  ? isId
                    ? 'Daya pompa (kW)'
                    : 'Pump power (kW)'
                  : isId
                    ? 'Faktor gesekan'
                    : 'Friction factor'
              }
              value={
                singleLink.type === 'pump' && linkSim.pumpPowerKw !== undefined
                  ? linkSim.pumpPowerKw.toFixed(2)
                  : linkSim.frictionFactor.toFixed(4)
              }
              notAvailableLabel={notAvailText}
            />
          )}
        </CollapsibleGroup>

        {/* Secondary Metadata, Presets & Notes (collapsed below Simulation Results) */}
        <CollapsibleGroup
          title={isId ? 'Pustaka, Tag & Catatan' : 'Presets, Tag & Notes'}
          defaultOpen={false}
          badge={singleLink.tag || undefined}
        >
          {singleLink.type === 'pipe' &&
            singleLink.material &&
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
                <div className="p-2 rounded bg-slate-50/80 dark:bg-sky-950/40 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-[10px]">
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
          {singleLink.type === 'pipe' && (network.pipeLibrary?.length ?? 0) > 0 && (
            <InspectorRow label={t.toolbar.pipeLibrary}>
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
                className={selectClass}
              >
                <option value="">
                  -- {isId ? 'Standar Pipa' : 'Pipe Preset'} --
                </option>
                {network.pipeLibrary?.map((lib) => (
                  <option key={lib.id} value={lib.id}>
                    {lib.name} (C={lib.roughness})
                  </option>
                ))}
              </select>
            </InspectorRow>
          )}
          <InspectorRow label={isId ? 'Zona / Tag' : 'Zone / Tag'}>
            <input
              type="text"
              value={singleLink.tag || ''}
              placeholder={isId ? 'cth. DMA Tengah' : 'e.g. Zone A'}
              onChange={(e) => onUpdateLink(singleLink.id, { tag: e.target.value })}
              className="w-full h-7 px-2 text-[12px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
          </InspectorRow>
          <InspectorRow label={isId ? 'Deskripsi' : 'Description'}>
            <input
              type="text"
              value={singleLink.description || ''}
              onChange={(e) => onUpdateLink(singleLink.id, { description: e.target.value })}
              className="w-full h-7 px-2 text-[12px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-sky-500"
            />
          </InspectorRow>
        </CollapsibleGroup>

        {renderCustomAttributesSection(singleLink.type, singleLink.customAttributes, (nextMap) =>
          onUpdateLink(singleLink.id, { customAttributes: nextMap })
        )}
      </div>
    );
  }

  return null;
};
