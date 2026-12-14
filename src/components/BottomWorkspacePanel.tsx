import React, { useMemo, useState } from 'react';
import {
  Check,
  Columns3,
  Copy,
  Eye,
  Flame,
  GitBranch,
  LineChart,
  Plus,
  ShieldAlert,
  SlidersHorizontal,
  Table2,
  Terminal,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  AssetSelectionItem,
  CalibrationSuggestion,
  ElevationSourceId,
  FireFlowNodeResult,
  HydraulicNetwork,
  ScenarioRecord,
  SensorObservation,
  SimulationResult,
  SimulationSummary,
  SrColumnKey,
  UserDemLayerConfig,
  ValveCriticalityResult,
} from '../engine/types';
import { computeZoneSummaries, ScriptExecutionResult } from '../engine/reviewAndTools';
import {
  computeCalibrationProposals,
  findHydraulicPath,
  runFireFlowAnalysisAsync,
  runValveCriticalityAnalysis,
} from '../engine/solver';
import { getUnitConversion } from '../engine/units';
import { sampleActiveDemElevationMeters } from '../services/elevationService';
import { DetailModalTarget } from './AssetDetailModal';

export type BottomPanelTab =
  | 'tables'
  | 'hgl'
  | 'timeseries'
  | 'fireflow'
  | 'criticality'
  | 'calibration'
  | 'scripts'
  | 'scenarios';

export type DataTableCategory =
  | 'junctions'
  | 'pipes'
  | 'pumps'
  | 'valves'
  | 'reservoirs'
  | 'tanks'
  | 'customers'
  | 'zones';

export interface BottomWorkspacePanelProps {
  lang: 'id' | 'en';
  isOpen: boolean;
  activeTab: BottomPanelTab;
  onChangeTab: (tab: BottomPanelTab) => void;
  onClose: () => void;
  network: HydraulicNetwork;
  simResult: SimulationResult | null;
  timestepIndex: number;
  selectedAssets: AssetSelectionItem[];
  onSelectAsset: (kind: 'node' | 'link' | 'customer', id: string) => void;
  onOpenAssetDetail: (target: DetailModalTarget) => void;
  srVisibleColumns: SrColumnKey[];
  onOpenSrColumnsModal: () => void;
  highlightedCriticalityLinkId?: string | null;
  onHighlightCriticality: (res: ValveCriticalityResult | null) => void;
  onSimulateIsolationClose: (linkId: string) => void;
  sensorObservations: SensorObservation[];
  onImportSensorPrompt?: () => void;
  onUpdateObservationValue: (obsId: string, nextValue: number) => void;
  onApplyCalibrationSuggestions: (accepted: CalibrationSuggestion[]) => void;
  scriptOutput: ScriptExecutionResult | null;
  scenarios: ScenarioRecord[];
  activeScenarioId?: string | null;
  baseSummary?: SimulationSummary | null;
  onCreateScenario: (name: string, demandMult: number) => void;
  onDuplicateScenario: (sc: ScenarioRecord) => void;
  onLoadScenario: (sc: ScenarioRecord) => void;
  onDeleteScenario: (id: string) => void;
  onExportScenarioAsProject?: (sc: ScenarioRecord) => void;
  elevationSource?: ElevationSourceId;
  datumOffsetM?: number;
  userDem?: UserDemLayerConfig | null;
}

const SR_COLUMN_LABELS_ID: Record<SrColumnKey, string> = {
  id: 'ID',
  label: 'Nama Pelanggan',
  customerNumber: 'No. Sambungan',
  tariffClass: 'Golongan Tarif',
  monthlyUsageM3: 'Pemakaian (m³)',
  baseDemand: 'Demand',
  allocatedNodeId: 'Junction',
  allocatedPipeId: 'Pipa',
  zone: 'Zona DMA',
  coords: 'Koordinat',
};

const SR_COLUMN_LABELS_EN: Record<SrColumnKey, string> = {
  id: 'ID',
  label: 'Customer Name',
  customerNumber: 'Account No.',
  tariffClass: 'Tariff Class',
  monthlyUsageM3: 'Usage (m³)',
  baseDemand: 'Demand',
  allocatedNodeId: 'Junction',
  allocatedPipeId: 'Pipe',
  zone: 'DMA Zone',
  coords: 'Coordinates',
};

export const BottomWorkspacePanel: React.FC<BottomWorkspacePanelProps> = ({
  lang,
  isOpen,
  activeTab,
  onChangeTab,
  onClose,
  network,
  simResult,
  timestepIndex,
  selectedAssets,
  onSelectAsset,
  onOpenAssetDetail,
  srVisibleColumns,
  onOpenSrColumnsModal,
  highlightedCriticalityLinkId,
  onHighlightCriticality,
  onSimulateIsolationClose,
  sensorObservations,
  onImportSensorPrompt,
  onUpdateObservationValue,
  onApplyCalibrationSuggestions,
  scriptOutput,
  scenarios,
  activeScenarioId,
  baseSummary,
  onCreateScenario,
  onDuplicateScenario,
  onLoadScenario,
  onDeleteScenario,
  onExportScenarioAsProject,
  elevationSource = 'srtm-regional',
  datumOffsetM = 0,
  userDem = null,
}) => {
  const [tableCat, setTableCat] = useState<DataTableCategory>('junctions');
  const [tableFilter, setTableFilter] = useState('');
  const [selectedOnly, setSelectedOnly] = useState(false);

  const nodeIds = useMemo(() => Object.keys(network.nodes), [network.nodes]);
  const linkIds = useMemo(() => Object.keys(network.links), [network.links]);
  const [chartMetric, setChartMetric] = useState<
    'pressure' | 'head' | 'demand' | 'waterAge' | 'quality' | 'flow' | 'velocity'
  >('pressure');

  const [profileStart, setProfileStart] = useState<string>(nodeIds[0] || '');
  const [profileEnd, setProfileEnd] = useState<string>(nodeIds[nodeIds.length - 1] || '');

  const [ffRequiredFlow, setFfRequiredFlow] = useState<number>(25);
  const [ffMinPressure, setFfMinPressure] = useState<number>(10);
  const [ffResults, setFfResults] = useState<FireFlowNodeResult[] | null>(null);
  const [ffRunning, setFfRunning] = useState(false);

  const [critTargetLinkId, setCritTargetLinkId] = useState<string>('');
  const [critResults, setCritResults] = useState<ValveCriticalityResult[] | null>(null);

  // Local adjustments & accept/reject status per suggestion ID
  const [calOverrides, setCalOverrides] = useState<Record<string, number>>({});
  const [calDecisions, setCalDecisions] = useState<Record<string, 'accepted' | 'rejected' | 'pending'>>({});

  const [newScenarioName, setNewScenarioName] = useState(
    lang === 'en' ? 'Demand +25% Scenario' : 'Skenario Beban +25%'
  );
  const [newScenarioMult, setNewScenarioMult] = useState(1.25);

  const ts = simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0];
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const zones = useMemo(() => computeZoneSummaries(network), [network]);

  const effectiveTarget = useMemo(() => {
    const nonCust = selectedAssets.find(
      (s): s is { kind: 'node' | 'link'; id: string } => s.kind !== 'customer'
    );
    if (nonCust) return nonCust;
    if (nodeIds[0]) return { kind: 'node' as const, id: nodeIds[0] };
    return null;
  }, [selectedAssets, nodeIds]);

  const seriesData = useMemo(() => {
    if (!simResult || !effectiveTarget) return [];
    return simResult.timesteps.map((step) => {
      let val = 0;
      if (effectiveTarget.kind === 'node') {
        const nr = step.nodes[effectiveTarget.id];
        if (nr) {
          if (chartMetric === 'head') val = nr.head;
          else if (chartMetric === 'demand') val = nr.demand;
          else if (chartMetric === 'waterAge') val = nr.waterAge;
          else if (chartMetric === 'quality') val = nr.quality;
          else val = nr.pressure;
        }
      } else {
        const lr = step.links[effectiveTarget.id];
        if (lr) val = chartMetric === 'velocity' ? lr.velocity : lr.flow;
      }
      return { label: step.timeLabel, val };
    });
  }, [simResult, effectiveTarget, chartMetric]);

  const resolvedProfileStart = network.nodes[profileStart] ? profileStart : (nodeIds[0] || '');
  const resolvedProfileEnd = network.nodes[profileEnd]
    ? profileEnd
    : (nodeIds[nodeIds.length - 1] || '');

  const hglProfile = useMemo(() => {
    if (!simResult || !ts) return null;
    if (!resolvedProfileStart || !resolvedProfileEnd) return null;
    const path = findHydraulicPath(network, resolvedProfileStart, resolvedProfileEnd);
    if (!path) return null;
    const nodesData = path.nodeIds.map((nid, idx) => ({
      nodeId: nid,
      dist: path.cumulativeDistances[idx],
      elevation: network.nodes[nid]?.elevation ?? 0,
      head: ts.nodes[nid]?.head ?? 0,
      pressure: ts.nodes[nid]?.pressure ?? 0,
    }));

    const terrainSamples: Array<{ dist: number; elevation: number }> = [];
    for (let i = 0; i < path.nodeIds.length - 1; i++) {
      const a = network.nodes[path.nodeIds[i]];
      const b = network.nodes[path.nodeIds[i + 1]];
      const d0 = path.cumulativeDistances[i];
      const d1 = path.cumulativeDistances[i + 1];
      if (!a || !b) continue;
      const subSteps = 4;
      for (let k = 0; k < subSteps; k++) {
        const f = k / subSteps;
        const lat = a.lat + (b.lat - a.lat) * f;
        const lng = a.lng + (b.lng - a.lng) * f;
        const demRes = sampleActiveDemElevationMeters(
          { lat, lng },
          elevationSource,
          datumOffsetM,
          userDem
        );
        const fallbackElev = a.elevation + (b.elevation - a.elevation) * f;
        terrainSamples.push({
          dist: d0 + (d1 - d0) * f,
          elevation: demRes.elevationM !== null ? demRes.elevationM / conv.lengthToM : fallbackElev,
        });
      }
    }
    const lastNode = network.nodes[path.nodeIds[path.nodeIds.length - 1]];
    if (lastNode) {
      const lastDemRes = sampleActiveDemElevationMeters(
        { lat: lastNode.lat, lng: lastNode.lng },
        elevationSource,
        datumOffsetM,
        userDem
      );
      terrainSamples.push({
        dist: path.cumulativeDistances[path.cumulativeDistances.length - 1],
        elevation:
          lastDemRes.elevationM !== null
            ? lastDemRes.elevationM / conv.lengthToM
            : lastNode.elevation,
      });
    }

    return { nodesData, terrainSamples };
  }, [
    network,
    simResult,
    ts,
    resolvedProfileStart,
    resolvedProfileEnd,
    elevationSource,
    datumOffsetM,
    userDem,
    conv.lengthToM,
  ]);

  const calibrationAnalysis = useMemo(
    () => computeCalibrationProposals(network, simResult, timestepIndex, sensorObservations),
    [network, simResult, timestepIndex, sensorObservations]
  );

  const counts = useMemo(() => {
    const nodes = Object.values(network.nodes);
    const links = Object.values(network.links);
    return {
      junctions: nodes.filter((n) => n.type === 'junction').length,
      reservoirs: nodes.filter((n) => n.type === 'reservoir').length,
      tanks: nodes.filter((n) => n.type === 'tank').length,
      pipes: links.filter((l) => l.type === 'pipe').length,
      pumps: links.filter((l) => l.type === 'pump').length,
      valves: links.filter((l) => l.type === 'valve').length,
      customers: Object.keys(network.customerPoints ?? {}).length,
      zones: zones.length,
    };
  }, [network, zones]);

  if (!isOpen) return null;

  const selectedSet = new Set(selectedAssets.map((s) => `${s.kind}:${s.id}`));

  const DetailButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-cyan-300 hover:bg-sky-100 dark:hover:bg-sky-900/60 font-sans text-[10px] font-semibold whitespace-nowrap"
    >
      <Eye className="w-3 h-3" />
      <span>Detail</span>
    </button>
  );

  const isEn = lang === 'en';
  const srColLabels = isEn ? SR_COLUMN_LABELS_EN : SR_COLUMN_LABELS_ID;

  return (
    <section
      aria-label={isEn ? 'Bottom Data & Analytics Panel' : 'Panel Bawah Data dan Analitik'}
      className="h-72 sm:h-80 shrink-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-sky-200/80 dark:border-sky-900/60 flex flex-col z-[520]"
    >
      {/* Header Tabs */}
      <div className="h-9 px-2 border-b border-sky-100 dark:border-sky-900/60 flex items-center justify-between gap-1 shrink-0 bg-sky-50/75 dark:bg-slate-950/70 overflow-x-auto">
        <div className="flex items-center gap-0.5 shrink-0">
          {(
            [
              { id: 'tables', label: isEn ? 'Data tables' : 'Tabel Data', icon: Table2 },
              { id: 'hgl', label: isEn ? 'HGL profile' : 'Profil HGL', icon: LineChart },
              { id: 'timeseries', label: isEn ? 'Time series' : 'Grafik Waktu', icon: TrendingUp },
              { id: 'fireflow', label: 'Fire Flow', icon: Flame },
              { id: 'criticality', label: 'Valve Criticality', icon: ShieldAlert },
              { id: 'calibration', label: isEn ? 'Calibration' : 'Kalibrasi', icon: SlidersHorizontal },
              { id: 'scripts', label: isEn ? 'Script output' : 'Output Skrip', icon: Terminal },
              { id: 'scenarios', label: `${isEn ? 'Scenarios' : 'Skenario'} (${scenarios.length})`, icon: GitBranch },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTab(t.id)}
                className={`flex items-center gap-1 px-1.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={isEn ? 'Close Bottom Panel' : 'Tutup Panel Bawah'}
          className="p-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-auto p-3 text-xs">
        {activeTab === 'tables' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'junctions', label: `Junctions (${counts.junctions})` },
                    { id: 'pipes', label: `${isEn ? 'Pipes' : 'Pipa'} (${counts.pipes})` },
                    { id: 'pumps', label: `${isEn ? 'Pumps' : 'Pompa'} (${counts.pumps})` },
                    { id: 'valves', label: `${isEn ? 'Valves' : 'Katup'} (${counts.valves})` },
                    { id: 'reservoirs', label: `Reservoirs (${counts.reservoirs})` },
                    { id: 'tanks', label: `Tanks (${counts.tanks})` },
                    { id: 'customers', label: `${isEn ? 'Customer points' : 'Pelanggan'} (${counts.customers})` },
                    { id: 'zones', label: `${isEn ? 'Zones' : 'Zona'} (${counts.zones})` },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setTableCat(c.id)}
                    className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                      tableCat === c.id
                        ? 'bg-sky-50 dark:bg-sky-950/60 border-sky-300 dark:border-sky-700 text-sky-700 dark:text-cyan-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                {tableCat === 'customers' && (
                  <button
                    type="button"
                    onClick={onOpenSrColumnsModal}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-sky-300 dark:border-sky-700 text-sky-700 dark:text-cyan-300 hover:bg-sky-50 dark:hover:bg-sky-950/50"
                  >
                    <Columns3 className="w-3.5 h-3.5" />
                    <span>
                      {srVisibleColumns.length > 6
                        ? isEn
                          ? 'Compact SR Columns'
                          : 'Ringkas Kolom SR'
                        : isEn
                          ? 'All SR Columns'
                          : 'Semua Kolom SR'}
                    </span>
                  </button>
                )}
                {selectedAssets.length > 0 && (
                  <label className="flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={selectedOnly}
                      onChange={(e) => setSelectedOnly(e.target.checked)}
                      className="accent-sky-600"
                    />
                    <span>{isEn ? 'Selected only' : 'Hanya yang dipilih'}</span>
                  </label>
                )}
                <input
                  type="text"
                  value={tableFilter}
                  onChange={(e) => setTableFilter(e.target.value)}
                  placeholder={isEn ? 'Search ID / tag...' : 'Cari ID / tag...'}
                  className="px-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </div>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-auto max-h-48">
              {(tableCat === 'junctions' || tableCat === 'reservoirs' || tableCat === 'tanks') && (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-sky-50/70 dark:bg-slate-800/80 text-[11px] text-slate-500 sticky top-0">
                    <tr>
                      <th className="py-1.5 px-2.5">ID</th>
                      <th className="py-1.5 px-2.5">
                        {isEn ? 'Elevation' : 'Elevasi'} ({conv.lengthLabel})
                      </th>
                      {tableCat === 'junctions' && (
                        <th className="py-1.5 px-2.5">Demand ({conv.flowLabel})</th>
                      )}
                      <th className="py-1.5 px-2.5">Head ({conv.lengthLabel})</th>
                      <th className="py-1.5 px-2.5">
                        {isEn ? 'Pressure' : 'Tekanan'} ({conv.pressureLabel})
                      </th>
                      <th className="py-1.5 px-2.5">Water Age</th>
                      <th className="py-1.5 px-2.5">
                        {network.options.qualityType === 'TRACE'
                          ? 'Trace (%)'
                          : network.options.qualityType === 'CHEMICAL'
                            ? `${network.options.chemicalName} (${network.options.massUnits || 'mg/L'})`
                            : isEn
                              ? 'Quality'
                              : 'Kualitas'}
                      </th>
                      <th className="py-1.5 px-2.5">{isEn ? 'Zone / Tag' : 'Zona / Tag'}</th>
                      <th className="py-1.5 px-2.5 text-right">{isEn ? 'Action' : 'Aksi'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px] tabular-nums">
                    {Object.values(network.nodes)
                      .filter((n) =>
                        tableCat === 'junctions'
                          ? n.type === 'junction'
                          : tableCat === 'reservoirs'
                            ? n.type === 'reservoir'
                            : n.type === 'tank'
                      )
                      .filter((n) => !selectedOnly || selectedSet.has(`node:${n.id}`))
                      .filter(
                        (n) =>
                          !tableFilter.trim() ||
                          n.id.toLowerCase().includes(tableFilter.toLowerCase()) ||
                          (n.tag || '').toLowerCase().includes(tableFilter.toLowerCase())
                      )
                      .map((n) => {
                        const nr = ts?.nodes[n.id];
                        return (
                          <tr
                            key={n.id}
                            onClick={() => onSelectAsset('node', n.id)}
                            className="hover:bg-sky-50/60 dark:hover:bg-sky-950/30 cursor-pointer"
                          >
                            <td className="py-1.5 px-2.5 font-semibold">{n.id}</td>
                            <td className="py-1.5 px-2.5">{n.elevation.toFixed(1)}</td>
                            {tableCat === 'junctions' && (
                              <td className="py-1.5 px-2.5">
                                {nr ? nr.demand.toFixed(2) : n.type === 'junction' ? n.baseDemand.toFixed(2) : '0'}
                              </td>
                            )}
                            <td className="py-1.5 px-2.5">{nr ? nr.head.toFixed(2) : '—'}</td>
                            <td className="py-1.5 px-2.5">{nr ? nr.pressure.toFixed(2) : '—'}</td>
                            <td className="py-1.5 px-2.5">
                              {nr ? `${nr.waterAge.toFixed(1)} ${isEn ? 'h' : 'j'}` : '—'}
                            </td>
                            <td className="py-1.5 px-2.5">
                              {nr
                                ? network.options.qualityType === 'TRACE'
                                  ? `${nr.quality.toFixed(1)}%`
                                  : nr.quality.toFixed(2)
                                : '—'}
                            </td>
                            <td className="py-1.5 px-2.5 font-sans text-slate-500">{n.tag || '—'}</td>
                            <td className="py-1.5 px-2.5 text-right">
                              <DetailButton onClick={() => onOpenAssetDetail({ kind: 'node', id: n.id })} />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              )}

              {(tableCat === 'pipes' || tableCat === 'pumps' || tableCat === 'valves') && (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-sky-50/70 dark:bg-slate-800/80 text-[11px] text-slate-500 sticky top-0">
                    <tr>
                      <th className="py-1.5 px-2.5">ID</th>
                      <th className="py-1.5 px-2.5">{isEn ? 'From → To' : 'Dari → Ke'}</th>
                      <th className="py-1.5 px-2.5">
                        {isEn ? 'Flow' : 'Debit'} ({conv.flowLabel})
                      </th>
                      <th className="py-1.5 px-2.5">
                        {isEn ? 'Velocity' : 'Kecepatan'} ({conv.velocityLabel})
                      </th>
                      <th className="py-1.5 px-2.5">Headloss</th>
                      <th className="py-1.5 px-2.5">Status</th>
                      <th className="py-1.5 px-2.5 text-right">{isEn ? 'Action' : 'Aksi'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px] tabular-nums">
                    {Object.values(network.links)
                      .filter((l) =>
                        tableCat === 'pipes'
                          ? l.type === 'pipe'
                          : tableCat === 'pumps'
                            ? l.type === 'pump'
                            : l.type === 'valve'
                      )
                      .filter((l) => !selectedOnly || selectedSet.has(`link:${l.id}`))
                      .filter(
                        (l) =>
                          !tableFilter.trim() ||
                          l.id.toLowerCase().includes(tableFilter.toLowerCase()) ||
                          l.fromNode.toLowerCase().includes(tableFilter.toLowerCase()) ||
                          l.toNode.toLowerCase().includes(tableFilter.toLowerCase())
                      )
                      .map((l) => {
                        const lr = ts?.links[l.id];
                        return (
                          <tr
                            key={l.id}
                            onClick={() => onSelectAsset('link', l.id)}
                            className="hover:bg-sky-50/60 dark:hover:bg-sky-950/30 cursor-pointer"
                          >
                            <td className="py-1.5 px-2.5 font-semibold">{l.id}</td>
                            <td className="py-1.5 px-2.5">
                              {l.fromNode} → {l.toNode}
                            </td>
                            <td className="py-1.5 px-2.5">{lr ? lr.flow.toFixed(2) : '—'}</td>
                            <td className="py-1.5 px-2.5">{lr ? lr.velocity.toFixed(2) : '—'}</td>
                            <td className="py-1.5 px-2.5">{lr ? lr.unitHeadloss.toFixed(2) : '—'}</td>
                            <td className="py-1.5 px-2.5">{lr ? lr.status : l.status}</td>
                            <td className="py-1.5 px-2.5 text-right">
                              <DetailButton onClick={() => onOpenAssetDetail({ kind: 'link', id: l.id })} />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              )}

              {tableCat === 'customers' && (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-sky-50/70 dark:bg-slate-800/80 text-[11px] text-slate-500 sticky top-0">
                    <tr>
                      {srVisibleColumns.map((colKey) => (
                        <th key={colKey} className="py-1.5 px-2.5 whitespace-nowrap">
                          {srColLabels[colKey]}
                          {colKey === 'baseDemand' ? ` (${conv.flowLabel})` : ''}
                        </th>
                      ))}
                      <th className="py-1.5 px-2.5 text-right">{isEn ? 'Action' : 'Aksi'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px] tabular-nums">
                    {Object.values(network.customerPoints ?? {})
                      .filter((cp) => !selectedOnly || selectedSet.has(`customer:${cp.id}`))
                      .filter(
                        (cp) =>
                          !tableFilter.trim() ||
                          cp.id.toLowerCase().includes(tableFilter.toLowerCase()) ||
                          cp.label.toLowerCase().includes(tableFilter.toLowerCase()) ||
                          (cp.customerNumber || '').toLowerCase().includes(tableFilter.toLowerCase())
                      )
                      .map((cp) => (
                        <tr
                          key={cp.id}
                          onClick={() => onSelectAsset('customer', cp.id)}
                          className={`hover:bg-sky-50/60 dark:hover:bg-sky-950/30 cursor-pointer ${
                            selectedSet.has(`customer:${cp.id}`) ? 'bg-sky-100/70 dark:bg-sky-900/40' : ''
                          }`}
                        >
                          {srVisibleColumns.map((colKey) => {
                            if (colKey === 'id') return <td key={colKey} className="py-1.5 px-2.5 font-semibold">{cp.id}</td>;
                            if (colKey === 'label') return <td key={colKey} className="py-1.5 px-2.5 font-sans">{cp.label}</td>;
                            if (colKey === 'customerNumber') return <td key={colKey} className="py-1.5 px-2.5">{cp.customerNumber || '—'}</td>;
                            if (colKey === 'tariffClass') return <td key={colKey} className="py-1.5 px-2.5 font-sans">{cp.tariffClass || '—'}</td>;
                            if (colKey === 'monthlyUsageM3') return <td key={colKey} className="py-1.5 px-2.5">{cp.monthlyUsageM3 ?? '—'}</td>;
                            if (colKey === 'baseDemand') return <td key={colKey} className="py-1.5 px-2.5">{cp.baseDemand.toFixed(2)}</td>;
                            if (colKey === 'allocatedNodeId') return <td key={colKey} className="py-1.5 px-2.5">{cp.allocatedNodeId || '—'}</td>;
                            if (colKey === 'allocatedPipeId') return <td key={colKey} className="py-1.5 px-2.5">{cp.allocatedPipeId || '—'}</td>;
                            if (colKey === 'zone') return <td key={colKey} className="py-1.5 px-2.5 font-sans">{cp.zone || '—'}</td>;
                            return (
                              <td key={colKey} className="py-1.5 px-2.5">
                                {cp.lat.toFixed(4)}, {cp.lng.toFixed(4)}
                              </td>
                            );
                          })}
                          <td className="py-1.5 px-2.5 text-right">
                            <DetailButton onClick={() => onOpenAssetDetail({ kind: 'customer', id: cp.id })} />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}

              {tableCat === 'zones' && (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-sky-50/70 dark:bg-slate-800/80 text-[11px] text-slate-500 sticky top-0">
                    <tr>
                      <th className="py-1.5 px-2.5">{isEn ? 'Zone' : 'Zona'}</th>
                      <th className="py-1.5 px-2.5">{isEn ? 'Nodes' : 'Jumlah Node'}</th>
                      <th className="py-1.5 px-2.5">{isEn ? 'Links' : 'Jumlah Link'}</th>
                      <th className="py-1.5 px-2.5">Customer Points</th>
                      <th className="py-1.5 px-2.5">Total Demand ({conv.flowLabel})</th>
                      <th className="py-1.5 px-2.5 text-right">{isEn ? 'Action' : 'Aksi'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px] tabular-nums">
                    {zones.map((z) => (
                      <tr
                        key={z.name}
                        onClick={() => onOpenAssetDetail({ kind: 'zone', id: z.name })}
                        className="hover:bg-sky-50/60 dark:hover:bg-sky-950/30 cursor-pointer"
                      >
                        <td className="py-1.5 px-2.5 font-sans font-semibold">{z.name}</td>
                        <td className="py-1.5 px-2.5">{z.nodeCount}</td>
                        <td className="py-1.5 px-2.5">{z.linkCount}</td>
                        <td className="py-1.5 px-2.5">{z.customerCount}</td>
                        <td className="py-1.5 px-2.5">{z.totalDemand.toFixed(2)}</td>
                        <td className="py-1.5 px-2.5 text-right">
                          <DetailButton onClick={() => onOpenAssetDetail({ kind: 'zone', id: z.name })} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {activeTab === 'hgl' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">{isEn ? 'Start Node:' : 'Node Awal:'}</span>
                <select
                  value={resolvedProfileStart}
                  onChange={(e) => setProfileStart(e.target.value)}
                  className="px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  {nodeIds.map((id) => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-slate-500">{isEn ? 'End Node:' : 'Node Tujuan:'}</span>
                <select
                  value={resolvedProfileEnd}
                  onChange={(e) => setProfileEnd(e.target.value)}
                  className="px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  {nodeIds.map((id) => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </select>
              </div>
              {hglProfile && (
                <span className="text-[11px] font-mono text-slate-500">
                  {isEn ? 'Path:' : 'Jalur:'} {hglProfile.nodesData.map((p) => p.nodeId).join(' → ')}
                </span>
              )}
            </div>

            {hglProfile && hglProfile.nodesData.length >= 2 ? (
              <HglProfileSvg
                data={hglProfile.nodesData}
                terrain={hglProfile.terrainSamples}
                unit={conv.lengthLabel}
              />
            ) : (
              <p className="text-slate-500">
                {isEn
                  ? `No connected hydraulic path between ${resolvedProfileStart} and ${resolvedProfileEnd}.`
                  : `Tidak ada lintasan tersambung antara ${resolvedProfileStart} dan ${resolvedProfileEnd}.`}
              </p>
            )}
          </div>
        )}

        {activeTab === 'timeseries' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-medium">
                <span>{isEn ? 'Element:' : 'Elemen:'}</span>
                <span className="font-mono font-semibold text-sky-600 dark:text-cyan-400">
                  {effectiveTarget ? `${effectiveTarget.kind.toUpperCase()} ${effectiveTarget.id}` : '—'}
                </span>
              </div>
              <select
                value={chartMetric}
                onChange={(e) => setChartMetric(e.target.value as typeof chartMetric)}
                className="px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
              >
                {effectiveTarget?.kind === 'node' ? (
                  <>
                    <option value="pressure">
                      {isEn ? 'Pressure' : 'Tekanan'} ({conv.pressureLabel})
                    </option>
                    <option value="head">Hydraulic Head ({conv.lengthLabel})</option>
                    <option value="demand">Demand ({conv.flowLabel})</option>
                    <option value="waterAge">Water Age ({isEn ? 'Hours' : 'Jam'})</option>
                    <option value="quality">
                      {isEn ? 'Quality' : 'Kualitas'} (
                      {network.options.qualityType === 'TRACE' ? '% Trace' : network.options.chemicalName})
                    </option>
                  </>
                ) : (
                  <>
                    <option value="flow">
                      {isEn ? 'Flow' : 'Debit'} ({conv.flowLabel})
                    </option>
                    <option value="velocity">
                      {isEn ? 'Velocity' : 'Kecepatan'} ({conv.velocityLabel})
                    </option>
                  </>
                )}
              </select>
            </div>
            {seriesData.length > 1 ? (
              <TimeSeriesSvg data={seriesData} />
            ) : (
              <p className="text-slate-500">
                {isEn
                  ? 'Enable EPS simulation (>0 hours) and run Simulate to view time-series plots.'
                  : 'Aktifkan simulasi EPS (>0 jam) dan jalankan Simulasi untuk melihat grafik waktu.'}
              </p>
            )}
          </div>
        )}

        {activeTab === 'fireflow' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5">
                <span className="text-slate-500">
                  {isEn ? 'Target Flow' : 'Debit Target'} ({conv.flowLabel}):
                </span>
                <input
                  type="number"
                  min={0.1}
                  step="1"
                  value={ffRequiredFlow}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v > 0) setFfRequiredFlow(v);
                  }}
                  className="w-20 px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </label>
              <label className="flex items-center gap-1.5">
                <span className="text-slate-500">
                  {isEn ? 'Min Residual Pressure' : 'Tekanan Sisa Min'} ({conv.pressureLabel}):
                </span>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={ffMinPressure}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    if (Number.isFinite(v) && v >= 0) setFfMinPressure(v);
                  }}
                  className="w-20 px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                />
              </label>
              <button
                type="button"
                disabled={ffRunning}
                onClick={async () => {
                  setFfRunning(true);
                  try {
                    const res = await runFireFlowAnalysisAsync(network, ffRequiredFlow, ffMinPressure);
                    setFfResults(res);
                  } catch {
                    setFfResults([]);
                  } finally {
                    setFfRunning(false);
                  }
                }}
                className="px-3 py-1 bg-sky-600 hover:bg-sky-700 disabled:opacity-60 text-white font-semibold rounded"
              >
                {ffRunning
                  ? isEn
                    ? 'Running WASM...'
                    : 'Menganalisis WASM...'
                  : isEn
                    ? 'Run Fire Flow'
                    : 'Jalankan Fire Flow'}
              </button>
            </div>
            {ffResults && (
              <div className="border border-slate-200 dark:border-slate-800 rounded overflow-auto max-h-44">
                <table className="w-full text-left border-collapse font-mono text-[11px] tabular-nums">
                  <thead className="bg-sky-50/70 dark:bg-slate-800 text-slate-500 sticky top-0">
                    <tr>
                      <th className="py-1.5 px-2.5">Junction</th>
                      <th className="py-1.5 px-2.5">{isEn ? 'Static P' : 'P Statis'}</th>
                      <th className="py-1.5 px-2.5">Max Fire Flow ({conv.flowLabel})</th>
                      <th className="py-1.5 px-2.5">{isEn ? 'Limiting Node' : 'Node Pembatas'}</th>
                      <th className="py-1.5 px-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {ffResults.map((r) => (
                      <tr
                        key={r.nodeId}
                        onClick={() => onSelectAsset('node', r.nodeId)}
                        className="hover:bg-sky-50/50 dark:hover:bg-sky-950/30 cursor-pointer"
                      >
                        <td className="py-1.5 px-2.5 font-semibold">{r.nodeId}</td>
                        <td className="py-1.5 px-2.5">{r.staticPressure.toFixed(1)}</td>
                        <td className="py-1.5 px-2.5">{r.maxFireFlow.toFixed(1)}</td>
                        <td className="py-1.5 px-2.5">{r.limitingNodeId}</td>
                        <td
                          className={`py-1.5 px-2.5 font-semibold ${
                            r.passed ? 'text-emerald-600' : 'text-red-600'
                          }`}
                        >
                          {r.passed ? (isEn ? 'PASS' : 'MEMENUHI') : isEn ? 'FAIL' : 'KURANG'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* VALVE CRITICALITY / ISOLATION */}
        {activeTab === 'criticality' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={critTargetLinkId}
                  onChange={(e) => setCritTargetLinkId(e.target.value)}
                  className="px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                >
                  <option value="">
                    {isEn
                      ? `Analyze All Pipes & Valves (${linkIds.length})`
                      : `Analisis Semua Pipa & Katup (${linkIds.length})`}
                  </option>
                  {linkIds.map((lid) => (
                    <option key={lid} value={lid}>
                      {lid} ({network.links[lid].type.toUpperCase()})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const res = runValveCriticalityAnalysis(
                      network,
                      critTargetLinkId || undefined
                    );
                    setCritResults(res);
                    if (res[0]) onHighlightCriticality(res[0]);
                  }}
                  className="px-3 py-1 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded"
                >
                  {isEn ? 'Analyze Isolation & Criticality' : 'Analisis Isolasi & Kekritisan Katup'}
                </button>
              </div>
              {highlightedCriticalityLinkId && (
                <button
                  type="button"
                  onClick={() => onHighlightCriticality(null)}
                  className="px-2.5 py-1 border border-slate-300 dark:border-slate-700 rounded text-[11px] hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {isEn
                    ? `Clear Isolation Highlight (${highlightedCriticalityLinkId})`
                    : `Bersihkan Sorotan Isolasi (${highlightedCriticalityLinkId})`}
                </button>
              )}
            </div>

            {critResults ? (
              <div className="border border-slate-200 dark:border-slate-800 rounded overflow-auto max-h-44">
                <table className="w-full text-left border-collapse font-mono text-[11px] tabular-nums">
                  <thead className="bg-sky-50/70 dark:bg-slate-800 text-slate-500 sticky top-0">
                    <tr>
                      <th className="py-1.5 px-2.5 font-sans">
                        {isEn ? 'Isolation Asset' : 'Aset Isolasi'}
                      </th>
                      <th className="py-1.5 px-2.5">
                        {isEn ? 'Isolated Nodes' : 'Node Terisolasi'}
                      </th>
                      <th className="py-1.5 px-2.5">
                        {isEn ? 'Affected Customers' : 'SR Terdampak'}
                      </th>
                      <th className="py-1.5 px-2.5">
                        {isEn ? 'Unserved Demand' : 'Demand Hilang'}
                      </th>
                      <th className="py-1.5 px-2.5">{isEn ? 'Risk Level' : 'Tingkat Risiko'}</th>
                      <th className="py-1.5 px-2.5 text-right font-sans">
                        {isEn ? 'Action' : 'Aksi'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {critResults.map((c) => {
                      const isHighlighted = highlightedCriticalityLinkId === c.targetLinkId;
                      return (
                        <tr
                          key={c.targetLinkId}
                          onClick={() => onHighlightCriticality(c)}
                          className={`cursor-pointer ${
                            isHighlighted
                              ? 'bg-sky-100/80 dark:bg-sky-900/40'
                              : 'hover:bg-sky-50/50 dark:hover:bg-sky-950/30'
                          }`}
                        >
                          <td className="py-1.5 px-2.5 font-semibold">{c.targetLabel}</td>
                          <td className="py-1.5 px-2.5">{c.isolatedNodeIds.length} node</td>
                          <td className="py-1.5 px-2.5">{c.affectedCustomerIds.length} SR</td>
                          <td className="py-1.5 px-2.5">
                            {c.unservedDemand.toFixed(1)} ({c.percentDemandLost.toFixed(1)}%)
                          </td>
                          <td
                            className={`py-1.5 px-2.5 font-bold ${
                              c.severity === 'Tinggi'
                                ? 'text-red-600'
                                : c.severity === 'Sedang'
                                  ? 'text-amber-600'
                                  : 'text-emerald-600'
                            }`}
                          >
                            {isEn
                              ? c.severity === 'Tinggi'
                                ? 'High'
                                : c.severity === 'Sedang'
                                  ? 'Medium'
                                  : 'Low'
                              : c.severity}
                          </td>
                          <td className="py-1.5 px-2.5 text-right font-sans">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onHighlightCriticality(c);
                                onSimulateIsolationClose(c.targetLinkId);
                              }}
                              className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-semibold whitespace-nowrap"
                            >
                              {isEn ? 'Close & Simulate' : 'Tutup & Simulasikan'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-slate-500">
                {isEn
                  ? 'Click "Analyze Isolation & Criticality" to map affected segments, customers, and unserved demand when a valve or pipe is closed.'
                  : 'Klik "Analisis Isolasi & Kekritisan Katup" untuk memetakan segmen, pelanggan, dan debit terdampak bila katup atau pipa ditutup.'}
              </p>
            )}
          </div>
        )}

        {/* INTERACTIVE CALIBRATION ASSISTANT */}
        {activeTab === 'calibration' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                {onImportSensorPrompt && (
                  <button
                    type="button"
                    onClick={onImportSensorPrompt}
                    className="px-3 py-1 bg-cyan-600 hover:bg-cyan-700 text-white font-semibold rounded"
                  >
                    {isEn ? 'Import Sensor Data (.csv/.json/.zip)' : 'Impor Data Sensor (.csv/.json/.zip)'}
                  </button>
                )}
                {calibrationAnalysis.comparisons.length > 0 && (
                  <div className="flex items-center gap-3 font-mono text-[11px] bg-sky-50/80 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 px-3 py-1 rounded">
                    <span>MAE: <strong>{calibrationAnalysis.mae}</strong></span>
                    <span>RMSE: <strong>{calibrationAnalysis.rmse}</strong></span>
                    <span>R²: <strong>{calibrationAnalysis.correlationR2}</strong></span>
                  </div>
                )}
              </div>

              {calibrationAnalysis.suggestions.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const chosen = calibrationAnalysis.suggestions
                      .filter((s) => calDecisions[s.id] !== 'rejected')
                      .map((s) => ({
                        ...s,
                        suggestedValue: calOverrides[s.id] ?? s.suggestedValue,
                        status: 'accepted' as const,
                      }));
                    onApplyCalibrationSuggestions(chosen);
                  }}
                  className="px-3 py-1 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded"
                >
                  {isEn ? 'Apply Calibration & Simulate' : 'Terapkan Usulan Kalibrasi & Simulasikan'}
                </button>
              )}
            </div>

            {sensorObservations.length === 0 ? (
              <p className="text-slate-500">
                {isEn
                  ? 'No field sensor data loaded yet. Import sensor CSV/JSON/ZIP files via File → Import → Sensor data.'
                  : 'Belum ada data sensor lapangan. Impor berkas CSV/JSON/ZIP Data Sensor dari menu Berkas → Impor → Data sensor.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {/* Observed vs Simulated Table */}
                <div className="border border-slate-200 dark:border-slate-800 rounded overflow-auto max-h-44">
                  <table className="w-full text-left border-collapse font-mono text-[11px] tabular-nums">
                    <thead className="bg-sky-50/70 dark:bg-slate-800 text-slate-500 sticky top-0">
                      <tr>
                        <th className="py-1.5 px-2">{isEn ? 'Asset' : 'Aset'}</th>
                        <th className="py-1.5 px-2">Parameter</th>
                        <th className="py-1.5 px-2">{isEn ? 'Observed (Edit)' : 'Observasi (Edit)'}</th>
                        <th className="py-1.5 px-2">{isEn ? 'Simulated' : 'Simulasi'}</th>
                        <th className="py-1.5 px-2">{isEn ? 'Residual' : 'Selisih'}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {calibrationAnalysis.comparisons.map((row) => (
                        <tr key={row.observationId}>
                          <td className="py-1 px-2 font-semibold">{row.assetId}</td>
                          <td className="py-1 px-2 font-sans">
                            {row.metric === 'pressure'
                              ? isEn
                                ? 'Pressure'
                                : 'Tekanan'
                              : isEn
                                ? 'Flow'
                                : 'Debit'}
                          </td>
                          <td className="py-1 px-2">
                            <input
                              type="number"
                              step="0.1"
                              value={row.observed}
                              onChange={(e) => {
                                const v = Number(e.target.value);
                                if (Number.isFinite(v)) onUpdateObservationValue(row.observationId, v);
                              }}
                              className="w-16 px-1.5 py-0.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                            />
                          </td>
                          <td className="py-1 px-2">{row.simulated.toFixed(2)}</td>
                          <td
                            className={`py-1 px-2 font-semibold ${
                              Math.abs(row.residual) > 2 ? 'text-amber-600' : 'text-emerald-600'
                            }`}
                          >
                            {row.residual > 0 ? `+${row.residual.toFixed(2)}` : row.residual.toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Parameter Proposals with Accept / Adjust / Reject */}
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-1">
                  {calibrationAnalysis.suggestions.length === 0 ? (
                    <div className="p-3 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300">
                      {isEn
                        ? 'Model is well-calibrated against all active field sensors.'
                        : 'Model sudah terkalibrasi baik terhadap seluruh sensor aktif.'}
                    </div>
                  ) : (
                    calibrationAnalysis.suggestions.map((sug) => {
                      const decision = calDecisions[sug.id] ?? 'pending';
                      const editedVal = calOverrides[sug.id] ?? sug.suggestedValue;
                      return (
                        <div
                          key={sug.id}
                          className={`p-2 rounded-lg border flex flex-wrap items-center justify-between gap-2 ${
                            decision === 'rejected'
                              ? 'border-slate-200 dark:border-slate-800 opacity-50'
                              : decision === 'accepted'
                                ? 'border-emerald-300 dark:border-emerald-700 bg-emerald-50/40 dark:bg-emerald-950/20'
                                : 'border-sky-200 dark:border-sky-800 bg-sky-50/40 dark:bg-slate-950/50'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {sug.label}
                            </div>
                            <div className="text-[10px] text-slate-500">{sug.reason}</div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11px]">
                            <span className="text-slate-400">{sug.currentValue} →</span>
                            <input
                              type="number"
                              step={sug.parameter === 'demandMultiplier' ? '0.05' : '1'}
                              value={editedVal}
                              onChange={(e) => {
                                const v = Number(e.target.value);
                                if (!Number.isFinite(v)) return;
                                setCalOverrides((prev) => ({
                                  ...prev,
                                  [sug.id]: v,
                                }));
                              }}
                              className="w-16 px-1.5 py-0.5 bg-white dark:bg-slate-800 border border-sky-300 dark:border-sky-700 rounded"
                            />
                            <button
                              type="button"
                              onClick={() => {
                                setCalDecisions((prev) => ({ ...prev, [sug.id]: 'accepted' }));
                                onApplyCalibrationSuggestions([
                                  { ...sug, suggestedValue: editedVal, status: 'accepted' },
                                ]);
                              }}
                              title={isEn ? 'Accept & Apply' : 'Terima & Terapkan'}
                              className="p-1 rounded bg-emerald-600 text-white hover:bg-emerald-700"
                            >
                              <Check className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setCalDecisions((prev) => ({ ...prev, [sug.id]: 'rejected' }))
                              }
                              title={isEn ? 'Reject Suggestion' : 'Tolak Usulan'}
                              className="p-1 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-red-100 hover:text-red-700"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'scripts' && (
          <div className="space-y-3">
            {!scriptOutput ? (
              <p className="text-slate-500">
                {isEn
                  ? 'Open the Scripts tab in the left panel and click Run to execute a custom analysis script.'
                  : 'Buka tab Scripts pada panel kiri dan klik Run untuk menjalankan skrip analisis kustom.'}
              </p>
            ) : (
              <>
                {scriptOutput.error && (
                  <div className="p-2.5 rounded bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 font-mono">
                    Error: {scriptOutput.error}
                  </div>
                )}
                {scriptOutput.logs.length > 0 && (
                  <pre className="p-2.5 rounded bg-slate-950 text-cyan-300 font-mono text-[11px] overflow-x-auto whitespace-pre-wrap border border-sky-900/60">
                    {scriptOutput.logs.join('\n')}
                  </pre>
                )}
                {scriptOutput.tableRows && scriptOutput.tableRows.length > 0 && (
                  <div className="border border-slate-200 dark:border-slate-800 rounded overflow-auto max-h-44">
                    <table className="w-full text-left border-collapse font-mono text-[11px] tabular-nums">
                      <thead className="bg-sky-50/70 dark:bg-slate-800 text-slate-500 sticky top-0">
                        <tr>
                          {Object.keys(scriptOutput.tableRows[0]).map((k) => (
                            <th key={k} className="py-1.5 px-2.5">
                              {k}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {scriptOutput.tableRows.map((row, idx) => (
                          <tr key={idx}>
                            {Object.values(row).map((val, cIdx) => (
                              <td key={cIdx} className="py-1.5 px-2.5">
                                {String(val)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {activeTab === 'scenarios' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={newScenarioName}
                onChange={(e) => setNewScenarioName(e.target.value)}
                placeholder={isEn ? 'Scenario name...' : 'Nama skenario...'}
                className="px-2.5 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded w-56"
              />
              <input
                type="number"
                step="0.05"
                min={0.01}
                value={newScenarioMult}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v > 0) setNewScenarioMult(v);
                }}
                className="px-2 py-1 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded w-20"
              />
              <button
                type="button"
                onClick={() => onCreateScenario(newScenarioName, newScenarioMult)}
                className="flex items-center gap-1 px-3 py-1 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{isEn ? 'Save Scenario Branch' : 'Simpan Cabang Skenario'}</span>
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {scenarios.map((sc) => {
                const isActive = activeScenarioId === sc.id;
                return (
                  <div
                    key={sc.id}
                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 transition-colors ${
                      isActive
                        ? 'border-sky-500 ring-1 ring-cyan-400/50 bg-sky-100/60 dark:bg-sky-950/50'
                        : 'border-sky-200/80 dark:border-sky-800/70 bg-sky-50/30 dark:bg-slate-950/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {sc.name}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500">
                        ×{sc.demandMultiplier} · Pmin {sc.summary ? sc.summary.minPressure.toFixed(1) : '—'}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onLoadScenario(sc)}
                        className="px-2 py-1 text-[11px] font-medium text-sky-700 dark:text-cyan-300 bg-sky-100/70 dark:bg-sky-950/60 rounded hover:bg-sky-200/70"
                      >
                        {isActive ? (isEn ? 'Active' : 'Aktif') : isEn ? 'Load' : 'Muat'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicateScenario(sc)}
                        title={isEn ? 'Duplicate scenario' : 'Duplikat skenario'}
                        aria-label={`${isEn ? 'Duplicate' : 'Duplikat'} ${sc.name}`}
                        className="p-1 text-slate-600 dark:text-slate-300 hover:bg-sky-100 dark:hover:bg-slate-800 rounded"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {onExportScenarioAsProject && (
                        <button
                          type="button"
                          onClick={() => onExportScenarioAsProject(sc)}
                          title={isEn ? 'Export scenario as standalone project' : 'Ekspor skenario sebagai proyek mandiri'}
                          className="px-1.5 py-1 text-[10px] font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/50 rounded hover:bg-emerald-100"
                        >
                          {isEn ? 'Export' : 'Ekspor'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onDeleteScenario(sc.id)}
                        className="px-2 py-1 text-[11px] text-red-600 hover:underline"
                      >
                        {isEn ? 'Delete' : 'Hapus'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Scenario Comparison Matrix */}
            {(scenarios.length > 0 || baseSummary) && (
              <div className="border border-sky-200/80 dark:border-sky-900/60 rounded-lg overflow-auto max-h-40">
                <table className="w-full text-left border-collapse font-mono text-[11px] tabular-nums">
                  <thead className="bg-sky-50/90 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 sticky top-0">
                    <tr>
                      <th className="py-1.5 px-2.5 font-sans">
                        {isEn ? 'Scenario Branch' : 'Cabang Skenario'}
                      </th>
                      <th className="py-1.5 px-2.5">
                        {isEn ? 'Demand Multiplier' : 'Pengali Demand'}
                      </th>
                      <th className="py-1.5 px-2.5">P Min ({conv.pressureLabel})</th>
                      <th className="py-1.5 px-2.5">P Max ({conv.pressureLabel})</th>
                      <th className="py-1.5 px-2.5">V Max ({conv.velocityLabel})</th>
                      <th className="py-1.5 px-2.5">
                        {isEn ? 'Pump Energy' : 'Energi Pompa'}
                      </th>
                      <th className="py-1.5 px-2.5">
                        {isEn ? 'Nodes P < 0' : 'Node P < 0'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {baseSummary && (
                      <tr className={!activeScenarioId ? 'bg-sky-50/50 dark:bg-sky-950/30 font-semibold' : ''}>
                        <td className="py-1.5 px-2.5 font-sans">Main (Base)</td>
                        <td className="py-1.5 px-2.5">×1.00</td>
                        <td className="py-1.5 px-2.5">{baseSummary.minPressure.toFixed(2)}</td>
                        <td className="py-1.5 px-2.5">{baseSummary.maxPressure.toFixed(2)}</td>
                        <td className="py-1.5 px-2.5">{baseSummary.maxVelocity.toFixed(2)}</td>
                        <td className="py-1.5 px-2.5">{baseSummary.totalPumpEnergyKwh.toFixed(1)} kWh</td>
                        <td className="py-1.5 px-2.5">{baseSummary.negativePressureNodes.length}</td>
                      </tr>
                    )}
                    {scenarios.map((sc) => (
                      <tr
                        key={`cmp-${sc.id}`}
                        onClick={() => onLoadScenario(sc)}
                        className={`cursor-pointer ${
                          activeScenarioId === sc.id
                            ? 'bg-sky-100/60 dark:bg-sky-900/40 font-semibold'
                            : 'hover:bg-sky-50/40 dark:hover:bg-sky-950/20'
                        }`}
                      >
                        <td className="py-1.5 px-2.5 font-sans">{sc.name}</td>
                        <td className="py-1.5 px-2.5">×{sc.demandMultiplier.toFixed(2)}</td>
                        <td className="py-1.5 px-2.5">
                          {sc.summary ? sc.summary.minPressure.toFixed(2) : '—'}
                        </td>
                        <td className="py-1.5 px-2.5">
                          {sc.summary ? sc.summary.maxPressure.toFixed(2) : '—'}
                        </td>
                        <td className="py-1.5 px-2.5">
                          {sc.summary ? sc.summary.maxVelocity.toFixed(2) : '—'}
                        </td>
                        <td className="py-1.5 px-2.5">
                          {sc.summary ? `${sc.summary.totalPumpEnergyKwh.toFixed(1)} kWh` : '—'}
                        </td>
                        <td
                          className={`py-1.5 px-2.5 ${
                            (sc.summary?.negativePressureNodes.length ?? 0) > 0
                              ? 'text-red-600 font-bold'
                              : 'text-emerald-600'
                          }`}
                        >
                          {sc.summary ? sc.summary.negativePressureNodes.length : 0}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

const TimeSeriesSvg: React.FC<{ data: Array<{ label: string; val: number }> }> = ({ data }) => {
  const w = 720;
  const h = 155;
  const pad = { l: 44, r: 16, t: 12, b: 24 };
  const vals = data.map((d) => d.val);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const span = Math.max(maxV - minV, 1e-3);
  const toX = (i: number) =>
    pad.l + (i / Math.max(data.length - 1, 1)) * (w - pad.l - pad.r);
  const toY = (v: number) => h - pad.b - ((v - minV) / span) * (h - pad.t - pad.b);
  const line = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${toX(i)},${toY(d.val)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-38 bg-sky-50/40 dark:bg-slate-950/60 rounded border border-sky-200 dark:border-sky-800">
      <path d={line} fill="none" stroke="#0284c7" strokeWidth="2.2" />
      {data.map((d, i) => (
        <circle key={d.label} cx={toX(i)} cy={toY(d.val)} r="2.8" fill="#06b6d4" />
      ))}
      <text x={pad.l - 5} y={pad.t + 5} textAnchor="end" className="fill-slate-500 text-[9px] font-mono">
        {maxV.toFixed(1)}
      </text>
      <text x={pad.l - 5} y={h - pad.b} textAnchor="end" className="fill-slate-500 text-[9px] font-mono">
        {minV.toFixed(1)}
      </text>
      {data
        .filter((_, idx) => idx % Math.max(1, Math.floor(data.length / 6)) === 0)
        .map((d) => {
          const orig = data.indexOf(d);
          return (
            <text
              key={d.label}
              x={toX(orig)}
              y={h - 6}
              textAnchor="middle"
              className="fill-slate-500 text-[9px] font-mono"
            >
              {d.label}
            </text>
          );
        })}
    </svg>
  );
};

const HglProfileSvg: React.FC<{
  data: Array<{ nodeId: string; dist: number; elevation: number; head: number; pressure: number }>;
  terrain?: Array<{ dist: number; elevation: number }>;
  unit: string;
}> = ({ data, terrain = [], unit }) => {
  const w = 720;
  const h = 164;
  const pad = { l: 46, r: 20, t: 14, b: 26 };
  const maxDist = Math.max(data[data.length - 1].dist, 1);
  const allY = [
    ...data.flatMap((d) => [d.elevation, d.head]),
    ...terrain.map((t) => t.elevation),
  ];
  const minY = Math.min(...allY) - 4;
  const maxY = Math.max(...allY) + 4;
  const spanY = Math.max(maxY - minY, 1);
  const toX = (dist: number) => pad.l + (dist / maxDist) * (w - pad.l - pad.r);
  const toY = (y: number) => h - pad.b - ((y - minY) / spanY) * (h - pad.t - pad.b);

  const elevPath = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${toX(d.dist)},${toY(d.elevation)}`).join(' ');
  const hglPath = data.map((d, i) => `${i === 0 ? 'M' : 'L'}${toX(d.dist)},${toY(d.head)}`).join(' ');

  const terrainLine =
    terrain.length >= 2
      ? terrain.map((t, i) => `${i === 0 ? 'M' : 'L'}${toX(t.dist)},${toY(t.elevation)}`).join(' ')
      : '';
  const terrainArea =
    terrain.length >= 2
      ? `${terrainLine} L${toX(terrain[terrain.length - 1].dist)},${h - pad.b} L${toX(terrain[0].dist)},${h - pad.b} Z`
      : '';

  let lastX = -999;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-40 bg-sky-50/40 dark:bg-slate-950/60 rounded border border-sky-200 dark:border-sky-800">
      {terrainArea && (
        <path d={terrainArea} fill="rgba(180, 83, 9, 0.14)" stroke="none" />
      )}
      {terrainLine && (
        <path d={terrainLine} fill="none" stroke="rgba(180, 83, 9, 0.45)" strokeWidth="1.2" />
      )}
      <path d={elevPath} fill="none" stroke="#b45309" strokeWidth="2" strokeDasharray="5 3" />
      <path d={hglPath} fill="none" stroke="#0284c7" strokeWidth="2.4" />
      {data.map((d) => {
        const cx = toX(d.dist);
        const drawLabel = cx - lastX >= 42;
        if (drawLabel) lastX = cx;
        return (
          <g key={d.nodeId}>
            <circle cx={cx} cy={toY(d.head)} r="3.2" fill="#06b6d4" />
            {drawLabel && (
              <text x={cx} y={h - 6} textAnchor="middle" className="fill-slate-500 text-[9px] font-mono">
                {d.nodeId}
              </text>
            )}
          </g>
        );
      })}
      <text x={pad.l - 5} y={pad.t + 5} textAnchor="end" className="fill-slate-500 text-[9px] font-mono">
        {maxY.toFixed(0)} {unit}
      </text>
      <text x={pad.l - 5} y={h - pad.b} textAnchor="end" className="fill-slate-500 text-[9px] font-mono">
        {minY.toFixed(0)} {unit}
      </text>
    </svg>
  );
};
