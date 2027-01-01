import React, { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { usePanelResize } from '../hooks/usePanelResize';
import {
  AlertTriangle,
  Calculator,
  Check,
  CheckCircle2,
  Columns3,
  Copy,
  Download,
  Eye,
  FileText,
  Flame,
  GitBranch,
  LineChart,
  Loader2,
  Maximize2,
  Plus,
  Radio,
  Redo2,
  ShieldAlert,
  SlidersHorizontal,
  Table2,
  Terminal,
  TrendingUp,
  Undo2,
  Waves,
  Wrench,
  X,
} from 'lucide-react';
import { HydraulicAssetIcon, type HydraulicSymbolType } from './HydraulicSymbols';
import {
  AssetSelectionItem,
  CalibrationSuggestion,
  CustomerPoint,
  ElevationSourceId,
  ElevationUnit,
  FireFlowNodeResult,
  HydraulicNetwork,
  NetworkLink,
  NetworkNode,
  PipeStatus,
  ScenarioRecord,
  SensorObservation,
  SimulationResult,
  SimulationSummary,
  SrColumnKey,
  UserDemLayerConfig,
  ValveCriticalityResult,
  ValveType,
} from '../engine/types';
import { ScenarioDeltaReport } from '../engine/pressureHeatmap';
import { computeZoneSummaries, ScriptExecutionResult } from '../engine/reviewAndTools';
import {
  computeCalibrationProposals,
  findHydraulicPath,
  runFireFlowAnalysisAsync,
  runValveCriticalityAnalysis,
} from '../engine/solver';
import { PIPE_MATERIAL_PRESETS, suggestPipeRoughness } from '../engine/pipeLibraryPresets';
import { convertLengthValue, getUnitConversion } from '../engine/units';
import {
  getDemCacheVersion,
  prefetchCopernicusElevations,
  sampleActiveDemElevationMeters,
  subscribeDemCache,
} from '../services/elevationService';
import { DetailModalTarget } from './AssetDetailModal';
import { InlineNumberCell, InlineTextCell } from './InlineTableCells';
import { downloadTextFile } from '../services/localFileService';
import { BoqSettings, createDefaultBoqSettings, formatIdr } from '../engine/boqEstimator';
import {
  computePipeAutoSizing,
  createDefaultSpamCriteria,
  PipeSizingRecommendation,
  SpamAuditCriteria,
} from '../engine/spamComplianceAndSizing';
import { BoqPanelContent } from './BoqPanelContent';
import { AutoCalibrationResult } from '../engine/autoCalibration';
import { computeWaterHammerReport } from '../engine/waterHammer';
import { CriticalBatchResult } from '../engine/criticalScenariosBatch';
import { ScadaPollingConfig } from '../engine/scadaPolling';
import {
  FrequencyPlotSvg,
  MultiElementSeriesSvg,
  SystemFlowBalanceSvg,
} from './AnalysisChartsSuite';
import {
  buildMultiElementSeries,
  computeFrequencyDistribution,
  computeSystemFlowBalance,
  exportFlowBalanceCsv,
  exportFrequencyCsv,
  exportMultiSeriesCsv,
  FrequencyMetric,
  MULTI_SERIES_PALETTE,
} from '../engine/analysisCharts';
import { CalibrationScatterPlot } from './CalibrationScatterPlot';
import {
  ScadaAnomalyBanner,
  ScadaControlPanel,
  SensorSparklineSvg,
} from './ScadaTelemetryControls';
import { detectScadaAnomalies, ScadaTagMapping } from '../engine/scadaStreamAdapter';
import { ScadaIncidentSession } from '../engine/scadaReplay';
import { ScadaReplayPanel } from './ScadaReplayPanel';
import { CrisisSimulationPanel } from './CrisisSimulationPanel';
import { CrisisSimulationReport } from '../engine/crisisEngine';

export type BottomPanelTab =
  | 'tables'
  | 'hgl'
  | 'timeseries'
  | 'fireflow'
  | 'criticality'
  | 'calibration'
  | 'crisis'
  | 'scripts'
  | 'scenarios'
  | 'boq';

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
  onRunAutoCalibration?: () => void;
  isAutoCalibrating?: boolean;
  autoCalResult?: AutoCalibrationResult | null;
  scadaConfig?: ScadaPollingConfig;
  onChangeScadaConfig?: (next: ScadaPollingConfig) => void;
  scadaPollingActive?: boolean;
  scadaFetching?: boolean;
  scadaLastSync?: string | null;
  scadaLastCount?: number;
  scadaError?: string | null;
  onFetchScadaOnce?: () => void;
  onToggleScadaPolling?: () => void;
  scadaTagMappings?: ScadaTagMapping[];
  onChangeScadaTagMappings?: (next: ScadaTagMapping[]) => void;
  scadaMqttCredentials?: { username: string; password: string };
  onChangeScadaMqttCredentials?: (next: { username: string; password: string }) => void;
  scadaReplayProps?: {
    isRecording: boolean;
    recordingSession: ScadaIncidentSession | null;
    savedSessions: ScadaIncidentSession[];
    activeReplaySessionId: string | null;
    replayFrameIndex: number;
    isPlayingReplay: boolean;
    playbackSpeed: 1 | 2 | 4;
    onToggleRecording: () => void;
    onCaptureFrameNow: () => void;
    onSelectReplaySession: (sessionId: string | null) => void;
    onSetReplayFrameIndex: (idx: number) => void;
    onTogglePlayReplay: () => void;
    onChangePlaybackSpeed: (speed: 1 | 2 | 4) => void;
    onDeleteReplaySession: (sessionId: string) => void;
    onImportReplaySessionJson: (rawJson: string) => void;
  };
  scriptOutput: ScriptExecutionResult | null;
  scenarios: ScenarioRecord[];
  activeScenarioId?: string | null;
  baseSummary?: SimulationSummary | null;
  onCreateScenario: (name: string, demandMult: number) => void;
  onDuplicateScenario: (sc: ScenarioRecord) => void;
  onLoadScenario: (sc: ScenarioRecord) => void;
  onDeleteScenario: (id: string) => void;
  onExportScenarioAsProject?: (sc: ScenarioRecord) => void;
  onCompareScenarioDelta?: (sc: ScenarioRecord) => void;
  scenarioDeltaReport?: ScenarioDeltaReport | null;
  onClearScenarioDelta?: () => void;
  isComparingScenarioId?: string | null;
  onRunCriticalBatch?: () => void;
  isRunningCriticalBatch?: boolean;
  criticalBatchResults?: CriticalBatchResult[] | null;
  onSaveBatchScenario?: (item: CriticalBatchResult) => void;
  onSaveAllBatchScenarios?: () => void;
  onSaveCrisisScenario?: (report: CrisisSimulationReport) => void;
  elevationSource?: ElevationSourceId;
  datumOffsetM?: number;
  userDem?: UserDemLayerConfig | null;
  displayLengthUnit?: ElevationUnit;
  onUpdateNode?: (nodeId: string, patch: Partial<NetworkNode>) => void;
  onUpdateLink?: (linkId: string, patch: Partial<NetworkLink>) => void;
  onUpdateCustomer?: (cpId: string, patch: Partial<CustomerPoint>) => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  onOpenScriptModal?: () => void;
  boqSettings?: BoqSettings;
  onChangeBoqSettings?: (next: BoqSettings) => void;
  onExportXlsx?: () => void;
  spamCriteria?: SpamAuditCriteria;
  onApplyPipeSizingBatch?: (updates: Array<{ linkId: string; diameter: number }>) => void;
  tableCatRequest?: { cat: DataTableCategory; nonce: number } | null;
  onUpdateNetwork?: (updater: (prev: HydraulicNetwork) => HydraulicNetwork) => void;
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

export const BottomWorkspacePanel: React.FC<BottomWorkspacePanelProps> = React.memo(({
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
  onCompareScenarioDelta,
  scenarioDeltaReport = null,
  onClearScenarioDelta,
  isComparingScenarioId = null,
  elevationSource = 'srtm-regional',
  datumOffsetM = 0,
  userDem = null,
  displayLengthUnit,
  onUpdateNode,
  onUpdateLink,
  onUpdateCustomer,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onOpenScriptModal,
  boqSettings,
  onChangeBoqSettings,
  onExportXlsx,
  spamCriteria,
  onApplyPipeSizingBatch,
  tableCatRequest,
  onRunAutoCalibration,
  isAutoCalibrating = false,
  autoCalResult = null,
  scadaConfig,
  onChangeScadaConfig,
  scadaPollingActive = false,
  scadaFetching = false,
  scadaLastSync = null,
  scadaLastCount = 0,
  scadaError = null,
  onFetchScadaOnce,
  onToggleScadaPolling,
  scadaTagMappings = [],
  onChangeScadaTagMappings,
  scadaMqttCredentials,
  onChangeScadaMqttCredentials,
  scadaReplayProps,
  onRunCriticalBatch,
  isRunningCriticalBatch = false,
  criticalBatchResults = null,
  onSaveBatchScenario,
  onSaveAllBatchScenarios,
  onSaveCrisisScenario,
  onUpdateNetwork,
}) => {
  const [localBoqSettings, setLocalBoqSettings] = useState<BoqSettings>(() =>
    createDefaultBoqSettings()
  );
  const bottomResize = usePanelResize({
    storageKey: 'indopanet_bottom_panel_height',
    defaultSize: 320,
    minSize: 180,
    maxSize: 560,
    direction: 'bottom-to-top',
  });
  const effectiveBoqSettings = boqSettings ?? localBoqSettings;
  const handleChangeBoqSettings = onChangeBoqSettings ?? setLocalBoqSettings;
  const defaultSpamCriteria = useMemo(() => createDefaultSpamCriteria(), []);
  const effectiveSpamCriteria = spamCriteria ?? defaultSpamCriteria;
  const [tableCat, setTableCat] = useState<DataTableCategory>('junctions');
  const [tableFilter, setTableFilter] = useState('');
  const [selectedOnly, setSelectedOnly] = useState(false);

  useEffect(() => {
    if (!tableCatRequest) return;
    setTableCat(tableCatRequest.cat);
  }, [tableCatRequest?.nonce]);

  const nodeIds = useMemo(() => (isOpen ? Object.keys(network.nodes) : []), [isOpen, network.nodes]);
  const linkIds = useMemo(() => (isOpen ? Object.keys(network.links) : []), [isOpen, network.links]);
  const [chartMetric, setChartMetric] = useState<
    'pressure' | 'head' | 'demand' | 'waterAge' | 'quality' | 'flow' | 'velocity'
  >('pressure');
  const [chartMode, setChartMode] = useState<'series' | 'frequency' | 'balance'>('series');
  const [freqMetric, setFreqMetric] = useState<FrequencyMetric>('pressure');
  const [compareIds, setCompareIds] = useState<string[]>([]);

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

  // Water Hammer / Joukowsky screening inside Profil HGL
  const [showWaterHammer, setShowWaterHammer] = useState(false);
  const [whClosureSec, setWhClosureSec] = useState(2.0);
  const [whPnBar, setWhPnBar] = useState(10);

  // SCADA / IoT Polling drawer inside Kalibrasi
  const [showScadaPanel, setShowScadaPanel] = useState(false);

  const [newScenarioName, setNewScenarioName] = useState(
    lang === 'en' ? 'Demand +25% Scenario' : 'Skenario Beban +25%'
  );
  const [newScenarioMult, setNewScenarioMult] = useState(1.25);

  const ts = simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0];
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const modelLenUnit: ElevationUnit = conv.isSI ? 'm' : 'ft';
  const activeLenUnit: ElevationUnit = displayLengthUnit ?? modelLenUnit;
  const zones = useMemo(
    () => (isOpen ? computeZoneSummaries(network) : []),
    [isOpen, network]
  );

  const pipeSizingReport = useMemo(() => {
    if (!isOpen || activeTab !== 'tables' || tableCat !== 'pipes') return null;
    return computePipeAutoSizing(
      network,
      simResult,
      timestepIndex,
      effectiveSpamCriteria,
      effectiveBoqSettings.customDiametersMm,
      effectiveBoqSettings.pipePriceOverrides
    );
  }, [
    isOpen,
    activeTab,
    tableCat,
    network,
    simResult,
    timestepIndex,
    effectiveSpamCriteria,
    effectiveBoqSettings.customDiametersMm,
    effectiveBoqSettings.pipePriceOverrides,
  ]);

  const pipeSizingMap = useMemo(() => {
    const map = new Map<string, PipeSizingRecommendation>();
    if (pipeSizingReport) {
      for (const r of pipeSizingReport.recommendations) map.set(r.pipeId, r);
    }
    return map;
  }, [pipeSizingReport]);
  const demCacheVersion = useSyncExternalStore(
    subscribeDemCache,
    getDemCacheVersion,
    getDemCacheVersion
  );

  const effectiveTarget = useMemo(() => {
    if (!isOpen) return null;
    const nonCust = selectedAssets.find(
      (s): s is { kind: 'node' | 'link'; id: string } => s.kind !== 'customer'
    );
    if (nonCust) return nonCust;
    if (nodeIds[0]) return { kind: 'node' as const, id: nodeIds[0] };
    return null;
  }, [isOpen, selectedAssets, nodeIds]);

  const resolvedChartMetric = useMemo<
    'pressure' | 'head' | 'demand' | 'waterAge' | 'quality' | 'flow' | 'velocity'
  >(() => {
    if (effectiveTarget?.kind === 'link') {
      return chartMetric === 'velocity' ? 'velocity' : 'flow';
    }
    return chartMetric === 'head' ||
      chartMetric === 'demand' ||
      chartMetric === 'waterAge' ||
      chartMetric === 'quality'
      ? chartMetric
      : 'pressure';
  }, [effectiveTarget?.kind, chartMetric]);

  const activeCompareIds = useMemo(() => {
    if (!effectiveTarget) return [];
    const pool = effectiveTarget.kind === 'node' ? network.nodes : network.links;
    return compareIds
      .filter((id) => id !== effectiveTarget.id && Boolean(pool[id]))
      .slice(0, MULTI_SERIES_PALETTE.length - 1);
  }, [compareIds, effectiveTarget, network.nodes, network.links]);

  const comparableCandidateIds = useMemo(() => {
    if (!isOpen || activeTab !== 'timeseries' || chartMode !== 'series' || !effectiveTarget) {
      return [];
    }
    const sourceIds = effectiveTarget.kind === 'node' ? nodeIds : linkIds;
    return sourceIds.filter((id) => id !== effectiveTarget.id && !activeCompareIds.includes(id));
  }, [isOpen, activeTab, chartMode, effectiveTarget, nodeIds, linkIds, activeCompareIds]);

  const seriesData = useMemo(() => {
    if (!isOpen || activeTab !== 'timeseries' || chartMode !== 'series' || !simResult || !effectiveTarget) {
      return [];
    }
    return simResult.timesteps.map((step) => {
      let val = 0;
      if (effectiveTarget.kind === 'node') {
        const nr = step.nodes[effectiveTarget.id];
        if (nr) {
          if (resolvedChartMetric === 'head') val = nr.head;
          else if (resolvedChartMetric === 'demand') val = nr.demand;
          else if (resolvedChartMetric === 'waterAge') val = nr.waterAge;
          else if (resolvedChartMetric === 'quality') val = nr.quality;
          else val = nr.pressure;
        }
      } else {
        const lr = step.links[effectiveTarget.id];
        if (lr) val = resolvedChartMetric === 'velocity' ? lr.velocity : lr.flow;
      }
      return { label: step.timeLabel, val };
    });
  }, [isOpen, activeTab, chartMode, simResult, effectiveTarget, resolvedChartMetric]);

  const multiSeriesReport = useMemo(() => {
    if (!isOpen || activeTab !== 'timeseries' || chartMode !== 'series' || !effectiveTarget) {
      return null;
    }
    return buildMultiElementSeries(
      network,
      simResult,
      effectiveTarget.kind,
      [effectiveTarget.id, ...activeCompareIds],
      resolvedChartMetric
    );
  }, [
    isOpen,
    activeTab,
    chartMode,
    network,
    simResult,
    effectiveTarget,
    activeCompareIds,
    resolvedChartMetric,
  ]);

  const frequencyReport = useMemo(() => {
    if (!isOpen || activeTab !== 'timeseries' || chartMode !== 'frequency') return null;
    return computeFrequencyDistribution(network, simResult, timestepIndex, freqMetric);
  }, [isOpen, activeTab, chartMode, network, simResult, timestepIndex, freqMetric]);

  const flowBalanceReport = useMemo(() => {
    if (!isOpen || activeTab !== 'timeseries' || chartMode !== 'balance') return null;
    return computeSystemFlowBalance(network, simResult);
  }, [isOpen, activeTab, chartMode, network, simResult]);

  const resolvedProfileStart = network.nodes[profileStart] ? profileStart : (nodeIds[0] || '');
  const resolvedProfileEnd = network.nodes[profileEnd]
    ? profileEnd
    : (nodeIds[nodeIds.length - 1] || '');

  const hglProfile = useMemo(() => {
    void demCacheVersion;
    if (!isOpen || activeTab !== 'hgl' || !simResult || !ts) return null;
    if (!resolvedProfileStart || !resolvedProfileEnd) return null;
    const path = findHydraulicPath(network, resolvedProfileStart, resolvedProfileEnd);
    if (!path) return null;
    const nodesData = path.nodeIds.map((nid, idx) => ({
      nodeId: nid,
      dist: convertLengthValue(path.cumulativeDistances[idx], modelLenUnit, activeLenUnit),
      elevation: convertLengthValue(
        network.nodes[nid]?.elevation ?? 0,
        modelLenUnit,
        activeLenUnit
      ),
      head: convertLengthValue(ts.nodes[nid]?.head ?? 0, modelLenUnit, activeLenUnit),
      pressure: ts.nodes[nid]?.pressure ?? 0,
    }));

    const terrainSamples: Array<{ dist: number; elevation: number }> = [];
    for (let i = 0; i < path.nodeIds.length - 1; i++) {
      const a = network.nodes[path.nodeIds[i]];
      const b = network.nodes[path.nodeIds[i + 1]];
      const d0 = convertLengthValue(path.cumulativeDistances[i], modelLenUnit, activeLenUnit);
      const d1 = convertLengthValue(path.cumulativeDistances[i + 1], modelLenUnit, activeLenUnit);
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
        const fallbackElev = convertLengthValue(
          a.elevation + (b.elevation - a.elevation) * f,
          modelLenUnit,
          activeLenUnit
        );
        terrainSamples.push({
          dist: d0 + (d1 - d0) * f,
          elevation:
            demRes.elevationM !== null
              ? convertLengthValue(demRes.elevationM, 'm', activeLenUnit)
              : fallbackElev,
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
        dist: convertLengthValue(
          path.cumulativeDistances[path.cumulativeDistances.length - 1],
          modelLenUnit,
          activeLenUnit
        ),
        elevation:
          lastDemRes.elevationM !== null
            ? convertLengthValue(lastDemRes.elevationM, 'm', activeLenUnit)
            : convertLengthValue(lastNode.elevation, modelLenUnit, activeLenUnit),
      });
    }

    return { nodesData, terrainSamples, linkIds: path.linkIds };
  }, [
    isOpen,
    activeTab,
    network,
    simResult,
    ts,
    resolvedProfileStart,
    resolvedProfileEnd,
    elevationSource,
    datumOffsetM,
    userDem,
    modelLenUnit,
    activeLenUnit,
    demCacheVersion,
  ]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'hgl' || elevationSource !== 'copernicus-open-meteo') return;
    if (!resolvedProfileStart || !resolvedProfileEnd) return;
    const path = findHydraulicPath(network, resolvedProfileStart, resolvedProfileEnd);
    if (!path || path.nodeIds.length === 0) return;
    const pts: Array<{ lat: number; lng: number }> = [];
    for (let i = 0; i < path.nodeIds.length - 1; i++) {
      const a = network.nodes[path.nodeIds[i]];
      const b = network.nodes[path.nodeIds[i + 1]];
      if (!a || !b) continue;
      for (let k = 0; k < 4; k++) {
        const f = k / 4;
        pts.push({ lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f });
      }
    }
    const lastNode = network.nodes[path.nodeIds[path.nodeIds.length - 1]];
    if (lastNode) pts.push({ lat: lastNode.lat, lng: lastNode.lng });
    if (pts.length > 0) void prefetchCopernicusElevations(pts);
  }, [isOpen, activeTab, elevationSource, network, resolvedProfileStart, resolvedProfileEnd]);

  const waterHammerReport = useMemo(() => {
    if (!isOpen || activeTab !== 'hgl' || !showWaterHammer || !ts || !hglProfile) return null;
    if (hglProfile.linkIds.length === 0) return null;
    return computeWaterHammerReport(network, ts, hglProfile.linkIds, {
      closureTimeSec: whClosureSec,
      pipePnBar: whPnBar,
    });
  }, [isOpen, activeTab, showWaterHammer, ts, hglProfile, network, whClosureSec, whPnBar]);

  const calibrationAnalysis = useMemo(
    () =>
      isOpen && activeTab === 'calibration'
        ? computeCalibrationProposals(network, simResult, timestepIndex, sensorObservations)
        : { comparisons: [], mae: 0, rmse: 0, correlationR2: 1, suggestions: [] },
    [isOpen, activeTab, network, simResult, timestepIndex, sensorObservations]
  );

  const scadaAnomalies = useMemo(
    () =>
      isOpen && activeTab === 'calibration'
        ? detectScadaAnomalies(calibrationAnalysis.comparisons)
        : [],
    [isOpen, activeTab, calibrationAnalysis.comparisons]
  );

  const obsById = useMemo(
    () => new Map(sensorObservations.map((o) => [o.id, o])),
    [sensorObservations]
  );

  const counts = useMemo(() => {
    if (!isOpen) {
      return {
        junctions: 0,
        reservoirs: 0,
        tanks: 0,
        pipes: 0,
        pumps: 0,
        valves: 0,
        customers: 0,
        zones: 0,
      };
    }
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
  }, [isOpen, network, zones]);

  if (!isOpen) return null;

  const selectedSet = new Set(selectedAssets.map((s) => `${s.kind}:${s.id}`));

  const DetailButton: React.FC<{ onClick: () => void }> = ({ onClick }) => (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 border border-slate-200 dark:border-slate-700 text-sky-700 dark:text-cyan-300 hover:bg-slate-200/70 dark:hover:bg-sky-900/60 font-sans text-[10px] font-semibold whitespace-nowrap"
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
      style={{ '--bottom-panel-h': `${bottomResize.size}px` } as React.CSSProperties}
      className="ipn-panel-fade relative h-[min(44dvh,20rem)] sm:h-80 lg:h-[var(--bottom-panel-h)] shrink-0 bg-white dark:bg-[#0D1524] border-t lg:border border-slate-200 dark:border-slate-800 lg:rounded-[8px] flex flex-col z-[520] overflow-hidden"
    >
      <div
        role="separator"
        aria-orientation="horizontal"
        aria-label={isEn ? 'Resize bottom panel' : 'Ubah tinggi panel bawah'}
        title={isEn ? 'Drag to resize (double-click to reset)' : 'Geser untuk ubah tinggi (klik ganda reset)'}
        onPointerDown={bottomResize.onPointerDown}
        onDoubleClick={bottomResize.resetSize}
        className={`hidden lg:block absolute top-0 left-0 right-0 h-1.5 cursor-row-resize z-30 transition-colors ${
          bottomResize.isDragging
            ? 'bg-[#0B6E8C]/60 dark:bg-cyan-400/60'
            : 'hover:bg-[#0B6E8C]/35 dark:hover:bg-cyan-400/35'
        }`}
      />
      {/* Header Tabs */}
      <div className="h-9 px-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-1 shrink-0 bg-[#F3F6FA] dark:bg-[#0B1422] overflow-x-auto">
        <div className="flex items-center gap-0.5 shrink-0">
          {(
            [
              { id: 'tables', label: isEn ? 'Data tables' : 'Tabel Data', icon: Table2 },
              { id: 'hgl', label: isEn ? 'HGL profile' : 'Profil HGL', icon: LineChart },
              { id: 'timeseries', label: isEn ? 'Time series' : 'Grafik Waktu', icon: TrendingUp },
              { id: 'fireflow', label: isEn ? 'Fire Flow' : 'Aliran Pemadam', icon: Flame },
              { id: 'criticality', label: isEn ? 'Valve Criticality' : 'Kekritisan Katup', icon: ShieldAlert },
              { id: 'calibration', label: isEn ? 'Calibration' : 'Kalibrasi', icon: SlidersHorizontal },
              { id: 'crisis', label: isEn ? 'AI Crisis' : 'Darurat AI', icon: AlertTriangle },
              { id: 'scripts', label: isEn ? 'Script output' : 'Output Skrip', icon: Terminal },
              { id: 'scenarios', label: `${isEn ? 'Scenarios' : 'Skenario'} (${scenarios.length})`, icon: GitBranch },
              { id: 'boq', label: isEn ? 'BoQ / Cost' : 'RAB / BoQ', icon: Calculator },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onChangeTab(t.id)}
                className={`ipn-tab-btn flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-[6px] whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#0B6E8C] dark:bg-cyan-500 text-white dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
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
          className="ipn-icon-btn p-1 text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 rounded shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 min-h-0 flex flex-col overflow-auto p-3 text-xs">
        {activeTab === 'tables' && (
          <div className="flex-1 min-h-0 flex flex-col gap-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'junctions', symbol: 'junction' as HydraulicSymbolType, label: `${isEn ? 'Junctions' : 'Sambungan'} (${counts.junctions})` },
                    { id: 'pipes', symbol: 'pipe' as HydraulicSymbolType, label: `${isEn ? 'Pipes' : 'Pipa'} (${counts.pipes})` },
                    { id: 'pumps', symbol: 'pump' as HydraulicSymbolType, label: `${isEn ? 'Pumps' : 'Pompa'} (${counts.pumps})` },
                    { id: 'valves', symbol: 'valve' as HydraulicSymbolType, label: `${isEn ? 'Valves' : 'Katup'} (${counts.valves})` },
                    { id: 'reservoirs', symbol: 'reservoir' as HydraulicSymbolType, label: `Reservoir (${counts.reservoirs})` },
                    { id: 'tanks', symbol: 'tank' as HydraulicSymbolType, label: `${isEn ? 'Tanks' : 'Tangki'} (${counts.tanks})` },
                    { id: 'customers', symbol: null, label: `${isEn ? 'Customer points' : 'Pelanggan'} (${counts.customers})` },
                    { id: 'zones', symbol: null, label: `${isEn ? 'Zones' : 'Zona'} (${counts.zones})` },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setTableCat(c.id)}
                    className={`inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-medium rounded-[6px] border transition-colors ${
                      tableCat === c.id
                        ? 'bg-[#0B6E8C]/10 dark:bg-cyan-500/15 border-[#0B6E8C]/40 dark:border-cyan-400/50 text-[#0B6E8C] dark:text-cyan-300'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    {c.symbol && <HydraulicAssetIcon assetType={c.symbol} className="w-3.5 h-3.5 shrink-0" />}
                    <span>{c.label}</span>
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 w-full sm:w-auto">
                {(onUndo || onRedo) && (
                  <div className="flex items-center gap-0.5 border border-slate-200 dark:border-slate-700 rounded bg-slate-50 dark:bg-slate-800/80 p-0.5">
                    <button
                      type="button"
                      data-testid="table-undo-btn"
                      onClick={onUndo}
                      disabled={!canUndo}
                      title={isEn ? 'Undo (Ctrl+Z)' : 'Urungkan (Ctrl+Z)'}
                      aria-label={isEn ? 'Undo' : 'Urungkan'}
                      className="p-1 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 rounded disabled:opacity-35"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      data-testid="table-redo-btn"
                      onClick={onRedo}
                      disabled={!canRedo}
                      title={isEn ? 'Redo (Ctrl+Y)' : 'Ulangi (Ctrl+Y)'}
                      aria-label={isEn ? 'Redo' : 'Ulangi'}
                      className="p-1 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 rounded disabled:opacity-35"
                    >
                      <Redo2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                {tableCat === 'pipes' && pipeSizingReport && pipeSizingReport.hasSimulation && (
                  <button
                    type="button"
                    data-testid="apply-all-autosizing-btn"
                    disabled={pipeSizingReport.actionableCount === 0}
                    title={
                      pipeSizingReport.actionableCount > 0
                        ? isEn
                          ? `Apply ${pipeSizingReport.actionableCount} recommended diameter updates (Δ est. ${formatIdr(pipeSizingReport.totalDeltaCostIdr, true)})`
                          : `Terapkan ${pipeSizingReport.actionableCount} saran Ø otomatis (estimasi Δ biaya ${formatIdr(pipeSizingReport.totalDeltaCostIdr, true)})`
                        : isEn
                          ? 'All flowing pipes already meet technical criteria'
                          : 'Semua pipa sudah memenuhi kriteria teknis'
                    }
                    onClick={() => {
                      const updates = pipeSizingReport.recommendations
                        .filter((r) => r.status === 'upsize' || r.status === 'downsize')
                        .map((r) => ({ linkId: r.pipeId, diameter: r.recommendedDiameterModel }));
                      if (updates.length === 0) return;
                      if (onApplyPipeSizingBatch) {
                        onApplyPipeSizingBatch(updates);
                      } else if (onUpdateLink) {
                        for (const u of updates) onUpdateLink(u.linkId, { diameter: u.diameter });
                      }
                    }}
                    className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                      pipeSizingReport.actionableCount > 0
                        ? 'border-[#0B6E8C] bg-[#0B6E8C] hover:bg-[#0c627a] text-white'
                        : 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/30 opacity-85 cursor-default'
                    }`}
                  >
                    <Wrench className="w-3 h-3" />
                    <span>
                      {pipeSizingReport.actionableCount > 0
                        ? isEn
                          ? `Auto-Size (${pipeSizingReport.actionableCount})`
                          : `Terapkan Ø Otomatis (${pipeSizingReport.actionableCount})`
                        : isEn
                          ? 'Ø Optimal'
                          : 'Ø Optimal'}
                    </span>
                  </button>
                )}
                {tableCat === 'customers' && (
                  <button
                    type="button"
                    onClick={onOpenSrColumnsModal}
                    className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-sky-300 dark:border-sky-700 text-sky-700 dark:text-cyan-300 hover:bg-slate-100/80 dark:hover:bg-sky-950/50"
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
                  className="px-2.5 py-1 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded flex-1 sm:flex-none sm:w-44 min-w-[140px]"
                />
              </div>
            </div>

            <div className="border border-slate-200 dark:border-slate-800 rounded-[6px] overflow-auto flex-1 min-h-[140px]">
              {tableCat === 'junctions' && (
                <table data-testid="data-table-junctions" className="w-full text-left border-collapse">
                  <thead className="bg-[#F3F6FA] dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-300 sticky top-0 z-10">
                    <tr>
                      <th className="py-1.5 px-2.5 whitespace-nowrap sticky left-0 z-20 bg-[#F3F6FA] dark:bg-slate-800 border-r border-slate-200/80 dark:border-slate-700/80">ID</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Elevation' : 'Elevasi'} ({activeLenUnit})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Base Demand' : 'Kebutuhan Dasar'} ({conv.flowLabel})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">{isEn ? 'Pattern' : 'Pola'}</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">Head ({activeLenUnit})</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Pressure' : 'Tekanan'} ({conv.pressureLabel})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">{isEn ? 'Water Age' : 'Umur Air'}</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {network.options.qualityType === 'TRACE'
                          ? 'Trace (%)'
                          : network.options.qualityType === 'CHEMICAL'
                            ? `${network.options.chemicalName} (${network.options.massUnits || 'mg/L'})`
                            : isEn
                              ? 'Quality'
                              : 'Kualitas'}
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">{isEn ? 'Zone / Tag' : 'Zona / Tag'}</th>
                      <th className="py-1.5 px-2.5 text-right whitespace-nowrap">{isEn ? 'Action' : 'Aksi'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px] tabular-nums">
                    {Object.values(network.nodes)
                      .filter((n): n is Extract<NetworkNode, { type: 'junction' }> => n.type === 'junction')
                      .filter((n) => !selectedOnly || selectedSet.has(`node:${n.id}`))
                      .filter(
                        (n) =>
                          !tableFilter.trim() ||
                          n.id.toLowerCase().includes(tableFilter.toLowerCase()) ||
                          (n.tag || '').toLowerCase().includes(tableFilter.toLowerCase())
                      )
                      .map((n) => {
                        const nr = ts?.nodes[n.id];
                        const elevDisp = convertLengthValue(n.elevation, modelLenUnit, activeLenUnit);
                        return (
                          <tr
                            key={n.id}
                            onClick={() => onSelectAsset('node', n.id)}
                            className={`hover:bg-slate-50/80 dark:hover:bg-sky-950/30 cursor-pointer ${
                              selectedSet.has(`node:${n.id}`) ? 'bg-sky-100/70 dark:bg-sky-900/40' : ''
                            }`}
                          >
                            <td className="py-1 px-2.5 font-semibold whitespace-nowrap sticky left-0 z-[5] bg-white dark:bg-[#0D1524] border-r border-slate-100 dark:border-slate-800/80">{n.id}</td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={elevDisp}
                                decimals={2}
                                min={-1000}
                                max={10000}
                                ariaLabel={`${n.id} ${isEn ? 'Elevation' : 'Elevasi'}`}
                                testId={`cell-node-elev-${n.id}`}
                                onCommit={(v) => {
                                  if (v === null || !onUpdateNode) return;
                                  onUpdateNode(n.id, {
                                    elevation: Number(convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)),
                                  });
                                }}
                              />
                            </td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={n.baseDemand}
                                decimals={2}
                                min={0}
                                ariaLabel={`${n.id} ${isEn ? 'Base Demand' : 'Kebutuhan Dasar'}`}
                                testId={`cell-node-demand-${n.id}`}
                                onCommit={(v) => {
                                  if (v === null || !onUpdateNode) return;
                                  onUpdateNode(n.id, { baseDemand: v });
                                }}
                              />
                            </td>
                            <td className="py-1 px-2">
                              <select
                                aria-label={`${n.id} ${isEn ? 'Pattern' : 'Pola'}`}
                                data-testid={`cell-node-pattern-${n.id}`}
                                value={n.patternId || ''}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  onUpdateNode?.(n.id, { patternId: e.target.value || undefined })
                                }
                                className="min-w-[88px] max-w-[130px] px-1.5 py-0.5 text-[11px] font-sans bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0B6E8C] dark:focus:ring-cyan-400"
                              >
                                <option value="">{isEn ? 'Constant' : 'Konstan'}</option>
                                {Object.values(network.patterns).map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.id}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-1 px-2.5 whitespace-nowrap">
                              {nr
                                ? convertLengthValue(nr.head, modelLenUnit, activeLenUnit).toFixed(2)
                                : '—'}
                            </td>
                            <td
                              className={`py-1 px-2.5 whitespace-nowrap ${
                                nr && nr.pressure < 0
                                  ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                  : nr && nr.pressure < 10
                                    ? 'text-amber-600 dark:text-amber-400 font-medium'
                                    : ''
                              }`}
                            >
                              {nr ? nr.pressure.toFixed(2) : '—'}
                            </td>
                            <td className="py-1 px-2.5 whitespace-nowrap">
                              {nr ? `${nr.waterAge.toFixed(1)} ${isEn ? 'h' : 'j'}` : '—'}
                            </td>
                            <td className="py-1 px-2.5 whitespace-nowrap">
                              {nr
                                ? network.options.qualityType === 'TRACE'
                                  ? `${nr.quality.toFixed(1)}%`
                                  : nr.quality.toFixed(2)
                                : '—'}
                            </td>
                            <td className="py-1 px-2">
                              <InlineTextCell
                                value={n.tag}
                                ariaLabel={`${n.id} ${isEn ? 'Zone / Tag' : 'Zona / Tag'}`}
                                testId={`cell-node-tag-${n.id}`}
                                onCommit={(next) => onUpdateNode?.(n.id, { tag: next })}
                              />
                            </td>
                            <td className="py-1 px-2.5 text-right">
                              <DetailButton onClick={() => onOpenAssetDetail({ kind: 'node', id: n.id })} />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              )}

              {tableCat === 'reservoirs' && (
                <table data-testid="data-table-reservoirs" className="w-full text-left border-collapse">
                  <thead className="bg-slate-50/80 dark:bg-slate-800/80 text-[11px] text-slate-500 sticky top-0 z-10">
                    <tr>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">ID</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Elevation' : 'Elevasi'} ({activeLenUnit})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Total Head' : 'Total Head'} ({activeLenUnit})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">{isEn ? 'Head Pattern' : 'Pola Head'}</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Sim Pressure' : 'Tekanan Sim'} ({conv.pressureLabel})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">{isEn ? 'Zone / Tag' : 'Zona / Tag'}</th>
                      <th className="py-1.5 px-2.5 text-right whitespace-nowrap">{isEn ? 'Action' : 'Aksi'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px] tabular-nums">
                    {Object.values(network.nodes)
                      .filter((n): n is Extract<NetworkNode, { type: 'reservoir' }> => n.type === 'reservoir')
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
                            className={`hover:bg-slate-50/80 dark:hover:bg-sky-950/30 cursor-pointer ${
                              selectedSet.has(`node:${n.id}`) ? 'bg-sky-100/70 dark:bg-sky-900/40' : ''
                            }`}
                          >
                            <td className="py-1 px-2.5 font-semibold whitespace-nowrap">{n.id}</td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={convertLengthValue(n.elevation, modelLenUnit, activeLenUnit)}
                                decimals={2}
                                min={-1000}
                                max={10000}
                                ariaLabel={`${n.id} ${isEn ? 'Elevation' : 'Elevasi'}`}
                                onCommit={(v) => {
                                  if (v === null || !onUpdateNode) return;
                                  onUpdateNode(n.id, {
                                    elevation: Number(convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)),
                                  });
                                }}
                              />
                            </td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={convertLengthValue(n.head, modelLenUnit, activeLenUnit)}
                                decimals={2}
                                min={-1000}
                                max={10000}
                                ariaLabel={`${n.id} ${isEn ? 'Total Head' : 'Total Head'}`}
                                testId={`cell-res-head-${n.id}`}
                                onCommit={(v) => {
                                  if (v === null || !onUpdateNode) return;
                                  onUpdateNode(n.id, {
                                    head: Number(convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)),
                                  });
                                }}
                              />
                            </td>
                            <td className="py-1 px-2">
                              <select
                                aria-label={`${n.id} ${isEn ? 'Head Pattern' : 'Pola Head'}`}
                                value={n.patternId || ''}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  onUpdateNode?.(n.id, { patternId: e.target.value || undefined })
                                }
                                className="min-w-[88px] max-w-[130px] px-1.5 py-0.5 text-[11px] font-sans bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0B6E8C] dark:focus:ring-cyan-400"
                              >
                                <option value="">{isEn ? 'Constant' : 'Konstan'}</option>
                                {Object.values(network.patterns).map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.id}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-1 px-2.5 whitespace-nowrap">{nr ? nr.pressure.toFixed(2) : '—'}</td>
                            <td className="py-1 px-2">
                              <InlineTextCell
                                value={n.tag}
                                ariaLabel={`${n.id} ${isEn ? 'Zone / Tag' : 'Zona / Tag'}`}
                                onCommit={(next) => onUpdateNode?.(n.id, { tag: next })}
                              />
                            </td>
                            <td className="py-1 px-2.5 text-right">
                              <DetailButton onClick={() => onOpenAssetDetail({ kind: 'node', id: n.id })} />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              )}

              {tableCat === 'tanks' && (
                <table data-testid="data-table-tanks" className="w-full text-left border-collapse">
                  <thead className="bg-slate-50/80 dark:bg-slate-800/80 text-[11px] text-slate-500 sticky top-0 z-10">
                    <tr>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">ID</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Elevation' : 'Elevasi'} ({activeLenUnit})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Init Level' : 'Level Awal'} ({activeLenUnit})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Min Level' : 'Level Min'} ({activeLenUnit})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Max Level' : 'Level Maks'} ({activeLenUnit})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        Diameter ({activeLenUnit})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Pressure' : 'Tekanan'} ({conv.pressureLabel})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">{isEn ? 'Zone / Tag' : 'Zona / Tag'}</th>
                      <th className="py-1.5 px-2.5 text-right whitespace-nowrap">{isEn ? 'Action' : 'Aksi'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px] tabular-nums">
                    {Object.values(network.nodes)
                      .filter((n): n is Extract<NetworkNode, { type: 'tank' }> => n.type === 'tank')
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
                            className={`hover:bg-slate-50/80 dark:hover:bg-sky-950/30 cursor-pointer ${
                              selectedSet.has(`node:${n.id}`) ? 'bg-sky-100/70 dark:bg-sky-900/40' : ''
                            }`}
                          >
                            <td className="py-1 px-2.5 font-semibold whitespace-nowrap">{n.id}</td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={convertLengthValue(n.elevation, modelLenUnit, activeLenUnit)}
                                decimals={2}
                                ariaLabel={`${n.id} ${isEn ? 'Elevation' : 'Elevasi'}`}
                                onCommit={(v) => {
                                  if (v === null || !onUpdateNode) return;
                                  onUpdateNode(n.id, {
                                    elevation: Number(convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)),
                                  });
                                }}
                              />
                            </td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={convertLengthValue(n.initLevel, modelLenUnit, activeLenUnit)}
                                decimals={2}
                                min={0}
                                ariaLabel={`${n.id} ${isEn ? 'Init Level' : 'Level Awal'}`}
                                onCommit={(v) => {
                                  if (v === null || !onUpdateNode) return;
                                  onUpdateNode(n.id, {
                                    initLevel: Number(convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)),
                                  });
                                }}
                              />
                            </td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={convertLengthValue(n.minLevel, modelLenUnit, activeLenUnit)}
                                decimals={2}
                                min={0}
                                ariaLabel={`${n.id} ${isEn ? 'Min Level' : 'Level Min'}`}
                                onCommit={(v) => {
                                  if (v === null || !onUpdateNode) return;
                                  onUpdateNode(n.id, {
                                    minLevel: Number(convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)),
                                  });
                                }}
                              />
                            </td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={convertLengthValue(n.maxLevel, modelLenUnit, activeLenUnit)}
                                decimals={2}
                                min={0}
                                ariaLabel={`${n.id} ${isEn ? 'Max Level' : 'Level Maks'}`}
                                onCommit={(v) => {
                                  if (v === null || !onUpdateNode) return;
                                  onUpdateNode(n.id, {
                                    maxLevel: Number(convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)),
                                  });
                                }}
                              />
                            </td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={convertLengthValue(n.diameter, modelLenUnit, activeLenUnit)}
                                decimals={2}
                                strictPositive
                                ariaLabel={`${n.id} Diameter`}
                                onCommit={(v) => {
                                  if (v === null || !onUpdateNode) return;
                                  onUpdateNode(n.id, {
                                    diameter: Number(convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)),
                                  });
                                }}
                              />
                            </td>
                            <td className="py-1 px-2.5 whitespace-nowrap">{nr ? nr.pressure.toFixed(2) : '—'}</td>
                            <td className="py-1 px-2">
                              <InlineTextCell
                                value={n.tag}
                                ariaLabel={`${n.id} ${isEn ? 'Zone / Tag' : 'Zona / Tag'}`}
                                onCommit={(next) => onUpdateNode?.(n.id, { tag: next })}
                              />
                            </td>
                            <td className="py-1 px-2.5 text-right">
                              <DetailButton onClick={() => onOpenAssetDetail({ kind: 'node', id: n.id })} />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              )}

              {tableCat === 'pipes' && (
                <table data-testid="data-table-pipes" className="w-full text-left border-collapse">
                  <thead className="bg-[#F3F6FA] dark:bg-slate-800 text-[11px] text-slate-600 dark:text-slate-300 sticky top-0 z-10">
                    <tr>
                      <th className="py-1.5 px-2.5 whitespace-nowrap sticky left-0 z-20 bg-[#F3F6FA] dark:bg-slate-800 border-r border-slate-200/80 dark:border-slate-700/80">ID</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">{isEn ? 'From → To' : 'Dari → Ke'}</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Length' : 'Panjang'} ({activeLenUnit})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        Diameter ({conv.diamLabel})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Suggested Ø' : 'Saran Ø'}
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">Material</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Roughness' : 'Kekasaran'}
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Flow' : 'Debit'} ({conv.flowLabel})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Velocity' : 'Kecepatan'} ({conv.velocityLabel})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">{isEn ? 'Headloss' : 'Kehilangan Tekan'}</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">Status</th>
                      <th className="py-1.5 px-2.5 text-right whitespace-nowrap">{isEn ? 'Action' : 'Aksi'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px] tabular-nums">
                    {Object.values(network.links)
                      .filter((l): l is Extract<NetworkLink, { type: 'pipe' }> => l.type === 'pipe')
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
                            className={`hover:bg-slate-50/80 dark:hover:bg-sky-950/30 cursor-pointer ${
                              selectedSet.has(`link:${l.id}`) ? 'bg-sky-100/70 dark:bg-sky-900/40' : ''
                            }`}
                          >
                            <td className="py-1 px-2.5 font-semibold whitespace-nowrap sticky left-0 z-[5] bg-white dark:bg-[#0D1524] border-r border-slate-100 dark:border-slate-800/80">{l.id}</td>
                            <td className="py-1 px-2.5 whitespace-nowrap">
                              {l.fromNode} → {l.toNode}
                            </td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={convertLengthValue(l.length, modelLenUnit, activeLenUnit)}
                                decimals={2}
                                strictPositive
                                ariaLabel={`${l.id} ${isEn ? 'Length' : 'Panjang'}`}
                                testId={`cell-pipe-length-${l.id}`}
                                onCommit={(v) => {
                                  if (v === null || !onUpdateLink) return;
                                  onUpdateLink(l.id, {
                                    length: Number(convertLengthValue(v, activeLenUnit, modelLenUnit).toFixed(3)),
                                  });
                                }}
                              />
                            </td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={l.diameter}
                                decimals={1}
                                strictPositive
                                widthClass="w-16"
                                ariaLabel={`${l.id} Diameter`}
                                testId={`cell-pipe-diam-${l.id}`}
                                onCommit={(v) => {
                                  if (v === null || !onUpdateLink) return;
                                  onUpdateLink(l.id, { diameter: v });
                                }}
                              />
                            </td>
                            <td className="py-1 px-2 whitespace-nowrap">
                              {(() => {
                                const rec = pipeSizingMap.get(l.id);
                                if (!rec || !pipeSizingReport?.hasSimulation || rec.status === 'no-flow') {
                                  return <span className="text-slate-400">—</span>;
                                }
                                if (rec.status === 'optimal') {
                                  return (
                                    <span className="text-emerald-600 dark:text-emerald-400 font-semibold text-[10px]">
                                      OK
                                    </span>
                                  );
                                }
                                const isUp = rec.status === 'upsize';
                                const tip = `${isEn ? rec.reasonEn : rec.reasonId} | V: ${rec.currentVelocityMs.toFixed(2)} → ${rec.estimatedNewVelocityMs.toFixed(2)} m/s | Δ ${formatIdr(rec.deltaCostIdr, true)}`;
                                return (
                                  <button
                                    type="button"
                                    title={tip}
                                    data-testid={`apply-sizing-${l.id}`}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (onApplyPipeSizingBatch) {
                                        onApplyPipeSizingBatch([
                                          { linkId: l.id, diameter: rec.recommendedDiameterModel },
                                        ]);
                                      } else {
                                        onUpdateLink?.(l.id, { diameter: rec.recommendedDiameterModel });
                                      }
                                    }}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-semibold tabular-nums transition-colors ${
                                      isUp
                                        ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-700 hover:bg-amber-100 dark:hover:bg-amber-900/60'
                                        : 'bg-sky-50 dark:bg-sky-950/60 text-[#0B6E8C] dark:text-cyan-300 border border-sky-300 dark:border-sky-700 hover:bg-slate-200/70 dark:hover:bg-sky-900/60'
                                    }`}
                                  >
                                    {isUp ? '↑' : '↓'} Ø{rec.recommendedDiameterMm}
                                  </button>
                                );
                              })()}
                            </td>
                            <td className="py-1 px-2">
                              <select
                                aria-label={`${l.id} Material`}
                                data-testid={`cell-pipe-material-${l.id}`}
                                value={l.material || ''}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => {
                                  if (!onUpdateLink) return;
                                  const mat = e.target.value;
                                  if (mat) {
                                    const sug = suggestPipeRoughness(
                                      mat,
                                      l.installYear,
                                      network.options.headlossFormula,
                                      new Date().getFullYear(),
                                      lang,
                                      network.pipeLibrary
                                    );
                                    onUpdateLink(l.id, { material: mat, roughness: sug.value });
                                  } else {
                                    onUpdateLink(l.id, { material: undefined });
                                  }
                                }}
                                className="min-w-[100px] max-w-[135px] px-1.5 py-0.5 text-[11px] font-sans bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0B6E8C] dark:focus:ring-cyan-400"
                              >
                                <option value="">{isEn ? 'None' : 'Tidak ada'}</option>
                                {PIPE_MATERIAL_PRESETS.map((p) => (
                                  <option key={p.material} value={p.material}>
                                    {p.material}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={l.roughness}
                                decimals={2}
                                strictPositive
                                widthClass="w-16"
                                ariaLabel={`${l.id} ${isEn ? 'Roughness' : 'Kekasaran'}`}
                                testId={`cell-pipe-rough-${l.id}`}
                                onCommit={(v) => {
                                  if (v === null || !onUpdateLink) return;
                                  onUpdateLink(l.id, { roughness: v });
                                }}
                              />
                            </td>
                            <td className="py-1 px-2.5 whitespace-nowrap">{lr ? lr.flow.toFixed(2) : '—'}</td>
                            <td
                              className={`py-1 px-2.5 whitespace-nowrap ${
                                lr && lr.velocity > 5
                                  ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                  : lr && lr.velocity > 3
                                    ? 'text-amber-600 dark:text-amber-400 font-semibold'
                                    : ''
                              }`}
                            >
                              {lr ? lr.velocity.toFixed(2) : '—'}
                            </td>
                            <td className="py-1 px-2.5 whitespace-nowrap">{lr ? lr.unitHeadloss.toFixed(2) : '—'}</td>
                            <td className="py-1 px-2">
                              <select
                                aria-label={`${l.id} Status`}
                                data-testid={`cell-pipe-status-${l.id}`}
                                value={l.status}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  onUpdateLink?.(l.id, { status: e.target.value as PipeStatus })
                                }
                                className="min-w-[82px] px-1.5 py-0.5 text-[11px] font-sans bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0B6E8C] dark:focus:ring-cyan-400"
                              >
                                <option value="Open">{isEn ? 'Open' : 'Terbuka'}</option>
                                <option value="Closed">{isEn ? 'Closed' : 'Tertutup'}</option>
                                <option value="CV">{isEn ? 'Check Valve' : 'Searah (CV)'}</option>
                              </select>
                            </td>
                            <td className="py-1 px-2.5 text-right">
                              <DetailButton onClick={() => onOpenAssetDetail({ kind: 'link', id: l.id })} />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              )}

              {tableCat === 'pumps' && (
                <table data-testid="data-table-pumps" className="w-full text-left border-collapse">
                  <thead className="bg-slate-50/80 dark:bg-slate-800/80 text-[11px] text-slate-500 sticky top-0 z-10">
                    <tr>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">ID</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">{isEn ? 'From → To' : 'Dari → Ke'}</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">{isEn ? 'Head Curve' : 'Kurva Pompa'}</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Power' : 'Daya'} ({conv.isSI ? 'kW' : 'HP'})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">{isEn ? 'Speed' : 'Kecepatan'}</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">{isEn ? 'Pattern' : 'Pola'}</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Flow' : 'Debit'} ({conv.flowLabel})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">Status</th>
                      <th className="py-1.5 px-2.5 text-right whitespace-nowrap">{isEn ? 'Action' : 'Aksi'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px] tabular-nums">
                    {Object.values(network.links)
                      .filter((l): l is Extract<NetworkLink, { type: 'pump' }> => l.type === 'pump')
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
                            className={`hover:bg-slate-50/80 dark:hover:bg-sky-950/30 cursor-pointer ${
                              selectedSet.has(`link:${l.id}`) ? 'bg-sky-100/70 dark:bg-sky-900/40' : ''
                            }`}
                          >
                            <td className="py-1 px-2.5 font-semibold whitespace-nowrap">{l.id}</td>
                            <td className="py-1 px-2.5 whitespace-nowrap">
                              {l.fromNode} → {l.toNode}
                            </td>
                            <td className="py-1 px-2">
                              <select
                                aria-label={`${l.id} ${isEn ? 'Head Curve' : 'Kurva Pompa'}`}
                                data-testid={`cell-pump-curve-${l.id}`}
                                value={l.curveId || ''}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  onUpdateLink?.(l.id, {
                                    curveId: e.target.value || undefined,
                                    pumpType: e.target.value ? 'custom-curve' : 'constant-power',
                                  })
                                }
                                className="min-w-[96px] max-w-[135px] px-1.5 py-0.5 text-[11px] font-sans bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0B6E8C] dark:focus:ring-cyan-400"
                              >
                                <option value="">{isEn ? 'Constant Power / Point' : 'Daya / Titik'}</option>
                                {Object.values(network.curves).map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.id}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={l.power ?? null}
                                decimals={2}
                                min={0}
                                allowEmptyNull
                                widthClass="w-16"
                                ariaLabel={`${l.id} ${isEn ? 'Power' : 'Daya'}`}
                                onCommit={(v) => {
                                  if (!onUpdateLink) return;
                                  if (v !== null) {
                                    onUpdateLink(l.id, {
                                      power: v,
                                      curveId: undefined,
                                      pumpType: 'constant-power',
                                    });
                                  } else {
                                    onUpdateLink(l.id, { power: null });
                                  }
                                }}
                              />
                            </td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={l.speed}
                                decimals={2}
                                min={0}
                                widthClass="w-16"
                                ariaLabel={`${l.id} ${isEn ? 'Speed' : 'Kecepatan'}`}
                                onCommit={(v) => {
                                  if (v === null || !onUpdateLink) return;
                                  onUpdateLink(l.id, { speed: v });
                                }}
                              />
                            </td>
                            <td className="py-1 px-2">
                              <select
                                aria-label={`${l.id} ${isEn ? 'Pattern' : 'Pola'}`}
                                value={l.patternId || ''}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  onUpdateLink?.(l.id, { patternId: e.target.value || undefined })
                                }
                                className="min-w-[84px] max-w-[125px] px-1.5 py-0.5 text-[11px] font-sans bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0B6E8C] dark:focus:ring-cyan-400"
                              >
                                <option value="">{isEn ? 'Constant' : 'Konstan'}</option>
                                {Object.values(network.patterns).map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.id}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-1 px-2.5 whitespace-nowrap">{lr ? lr.flow.toFixed(2) : '—'}</td>
                            <td className="py-1 px-2">
                              <select
                                aria-label={`${l.id} Status`}
                                data-testid={`cell-pump-status-${l.id}`}
                                value={l.status}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  onUpdateLink?.(l.id, { status: e.target.value as 'Open' | 'Closed' })
                                }
                                className="min-w-[82px] px-1.5 py-0.5 text-[11px] font-sans bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0B6E8C] dark:focus:ring-cyan-400"
                              >
                                <option value="Open">{isEn ? 'Open' : 'Terbuka'}</option>
                                <option value="Closed">{isEn ? 'Closed' : 'Tertutup'}</option>
                              </select>
                            </td>
                            <td className="py-1 px-2.5 text-right">
                              <DetailButton onClick={() => onOpenAssetDetail({ kind: 'link', id: l.id })} />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              )}

              {tableCat === 'valves' && (
                <table data-testid="data-table-valves" className="w-full text-left border-collapse">
                  <thead className="bg-slate-50/80 dark:bg-slate-800/80 text-[11px] text-slate-500 sticky top-0 z-10">
                    <tr>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">ID</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">{isEn ? 'From → To' : 'Dari → Ke'}</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">{isEn ? 'Type' : 'Tipe'}</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        Diameter ({conv.diamLabel})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">Setting</th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">
                        {isEn ? 'Flow' : 'Debit'} ({conv.flowLabel})
                      </th>
                      <th className="py-1.5 px-2.5 whitespace-nowrap">Status</th>
                      <th className="py-1.5 px-2.5 text-right whitespace-nowrap">{isEn ? 'Action' : 'Aksi'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px] tabular-nums">
                    {Object.values(network.links)
                      .filter((l): l is Extract<NetworkLink, { type: 'valve' }> => l.type === 'valve')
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
                            className={`hover:bg-slate-50/80 dark:hover:bg-sky-950/30 cursor-pointer ${
                              selectedSet.has(`link:${l.id}`) ? 'bg-sky-100/70 dark:bg-sky-900/40' : ''
                            }`}
                          >
                            <td className="py-1 px-2.5 font-semibold whitespace-nowrap">{l.id}</td>
                            <td className="py-1 px-2.5 whitespace-nowrap">
                              {l.fromNode} → {l.toNode}
                            </td>
                            <td className="py-1 px-2">
                              <select
                                aria-label={`${l.id} ${isEn ? 'Valve Type' : 'Tipe Katup'}`}
                                data-testid={`cell-valve-type-${l.id}`}
                                value={l.valveType}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  onUpdateLink?.(l.id, { valveType: e.target.value as ValveType })
                                }
                                className="min-w-[74px] px-1.5 py-0.5 text-[11px] font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0B6E8C] dark:focus:ring-cyan-400"
                              >
                                {(['PRV', 'PSV', 'PBV', 'FCV', 'TCV', 'GPV'] as ValveType[]).map((vt) => (
                                  <option key={vt} value={vt}>
                                    {vt}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={l.diameter}
                                decimals={1}
                                strictPositive
                                widthClass="w-16"
                                ariaLabel={`${l.id} Diameter`}
                                onCommit={(v) => {
                                  if (v === null || !onUpdateLink) return;
                                  onUpdateLink(l.id, { diameter: v });
                                }}
                              />
                            </td>
                            <td className="py-1 px-2">
                              <InlineNumberCell
                                value={l.setting}
                                decimals={2}
                                min={0}
                                widthClass="w-20"
                                ariaLabel={`${l.id} Setting`}
                                onCommit={(v) => {
                                  if (v === null || !onUpdateLink) return;
                                  onUpdateLink(l.id, { setting: v });
                                }}
                              />
                            </td>
                            <td className="py-1 px-2.5 whitespace-nowrap">{lr ? lr.flow.toFixed(2) : '—'}</td>
                            <td className="py-1 px-2">
                              <select
                                aria-label={`${l.id} Status`}
                                data-testid={`cell-valve-status-${l.id}`}
                                value={l.status}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  onUpdateLink?.(l.id, {
                                    status: e.target.value as 'Active' | 'Open' | 'Closed',
                                  })
                                }
                                className="min-w-[82px] px-1.5 py-0.5 text-[11px] font-sans bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-[#0B6E8C] dark:focus:ring-cyan-400"
                              >
                                <option value="Active">{isEn ? 'Active' : 'Aktif'}</option>
                                <option value="Open">{isEn ? 'Open' : 'Terbuka'}</option>
                                <option value="Closed">{isEn ? 'Closed' : 'Tertutup'}</option>
                              </select>
                            </td>
                            <td className="py-1 px-2.5 text-right">
                              <DetailButton onClick={() => onOpenAssetDetail({ kind: 'link', id: l.id })} />
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              )}

              {tableCat === 'customers' && (
                <table data-testid="data-table-customers" className="w-full text-left border-collapse">
                  <thead className="bg-slate-50/80 dark:bg-slate-800/80 text-[11px] text-slate-500 sticky top-0 z-10">
                    <tr>
                      {srVisibleColumns.map((colKey) => (
                        <th key={colKey} className="py-1.5 px-2.5 whitespace-nowrap">
                          {srColLabels[colKey]}
                          {colKey === 'baseDemand' ? ` (${conv.flowLabel})` : ''}
                        </th>
                      ))}
                      <th className="py-1.5 px-2.5 text-right whitespace-nowrap">{isEn ? 'Action' : 'Aksi'}</th>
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
                          className={`hover:bg-slate-50/80 dark:hover:bg-sky-950/30 cursor-pointer ${
                            selectedSet.has(`customer:${cp.id}`) ? 'bg-sky-100/70 dark:bg-sky-900/40' : ''
                          }`}
                        >
                          {srVisibleColumns.map((colKey) => {
                            if (colKey === 'id') return <td key={colKey} className="py-1 px-2.5 font-semibold whitespace-nowrap">{cp.id}</td>;
                            if (colKey === 'label') {
                              return (
                                <td key={colKey} className="py-1 px-2">
                                  <InlineTextCell
                                    value={cp.label}
                                    allowEmpty={false}
                                    widthClass="w-32"
                                    ariaLabel={`${cp.id} ${srColLabels.label}`}
                                    onCommit={(next) => {
                                      if (next) onUpdateCustomer?.(cp.id, { label: next });
                                    }}
                                  />
                                </td>
                              );
                            }
                            if (colKey === 'customerNumber') {
                              return (
                                <td key={colKey} className="py-1 px-2">
                                  <InlineTextCell
                                    value={cp.customerNumber}
                                    widthClass="w-24"
                                    ariaLabel={`${cp.id} ${srColLabels.customerNumber}`}
                                    onCommit={(next) => onUpdateCustomer?.(cp.id, { customerNumber: next })}
                                  />
                                </td>
                              );
                            }
                            if (colKey === 'tariffClass') {
                              return (
                                <td key={colKey} className="py-1 px-2">
                                  <InlineTextCell
                                    value={cp.tariffClass}
                                    widthClass="w-24"
                                    ariaLabel={`${cp.id} ${srColLabels.tariffClass}`}
                                    onCommit={(next) => onUpdateCustomer?.(cp.id, { tariffClass: next })}
                                  />
                                </td>
                              );
                            }
                            if (colKey === 'monthlyUsageM3') {
                              return (
                                <td key={colKey} className="py-1 px-2">
                                  <InlineNumberCell
                                    value={cp.monthlyUsageM3 ?? null}
                                    decimals={2}
                                    min={0}
                                    allowEmptyNull
                                    widthClass="w-20"
                                    ariaLabel={`${cp.id} ${srColLabels.monthlyUsageM3}`}
                                    onCommit={(v) =>
                                      onUpdateCustomer?.(cp.id, { monthlyUsageM3: v ?? undefined })
                                    }
                                  />
                                </td>
                              );
                            }
                            if (colKey === 'baseDemand') {
                              return (
                                <td key={colKey} className="py-1 px-2">
                                  <InlineNumberCell
                                    value={cp.baseDemand}
                                    decimals={3}
                                    min={0}
                                    widthClass="w-20"
                                    ariaLabel={`${cp.id} ${srColLabels.baseDemand}`}
                                    onCommit={(v) => {
                                      if (v === null) return;
                                      onUpdateCustomer?.(cp.id, { baseDemand: v });
                                    }}
                                  />
                                </td>
                              );
                            }
                            if (colKey === 'allocatedNodeId') return <td key={colKey} className="py-1 px-2.5 whitespace-nowrap">{cp.allocatedNodeId || '—'}</td>;
                            if (colKey === 'allocatedPipeId') return <td key={colKey} className="py-1 px-2.5 whitespace-nowrap">{cp.allocatedPipeId || '—'}</td>;
                            if (colKey === 'zone') {
                              return (
                                <td key={colKey} className="py-1 px-2">
                                  <InlineTextCell
                                    value={cp.zone}
                                    widthClass="w-24"
                                    ariaLabel={`${cp.id} ${srColLabels.zone}`}
                                    onCommit={(next) => onUpdateCustomer?.(cp.id, { zone: next })}
                                  />
                                </td>
                              );
                            }
                            return (
                              <td key={colKey} className="py-1 px-2.5 whitespace-nowrap">
                                {cp.lat.toFixed(4)}, {cp.lng.toFixed(4)}
                              </td>
                            );
                          })}
                          <td className="py-1 px-2.5 text-right">
                            <DetailButton onClick={() => onOpenAssetDetail({ kind: 'customer', id: cp.id })} />
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              )}

              {tableCat === 'zones' && (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-slate-50/80 dark:bg-slate-800/80 text-[11px] text-slate-500 sticky top-0 z-10">
                    <tr>
                      <th className="py-1.5 px-2.5">{isEn ? 'Zone' : 'Zona'}</th>
                      <th className="py-1.5 px-2.5">{isEn ? 'Nodes' : 'Jumlah Node'}</th>
                      <th className="py-1.5 px-2.5">{isEn ? 'Links' : 'Jumlah Tautan'}</th>
                      <th className="py-1.5 px-2.5">{isEn ? 'Customer Points' : 'Titik Pelanggan'}</th>
                      <th className="py-1.5 px-2.5">{isEn ? 'Total Demand' : 'Total Kebutuhan'} ({conv.flowLabel})</th>
                      <th className="py-1.5 px-2.5 text-right">{isEn ? 'Action' : 'Aksi'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono text-[11px] tabular-nums">
                    {zones.map((z) => (
                      <tr
                        key={z.name}
                        onClick={() => onOpenAssetDetail({ kind: 'zone', id: z.name })}
                        className="hover:bg-slate-50/80 dark:hover:bg-sky-950/30 cursor-pointer"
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
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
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
                    {isEn ? 'Path:' : 'Jalur:'}{' '}
                    {hglProfile.nodesData.map((p) => p.nodeId).join(' → ')}
                  </span>
                )}
              </div>

              <button
                type="button"
                data-testid="toggle-water-hammer-btn"
                onClick={() => setShowWaterHammer((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded border text-[11px] font-semibold transition-colors ${
                  showWaterHammer
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-sky-400'
                }`}
              >
                <Waves className="w-3.5 h-3.5" />
                {isEn ? 'Water Hammer (Joukowsky)' : 'Water Hammer (Joukowsky)'}
              </button>
            </div>

            {showWaterHammer && (
              <div
                data-testid="water-hammer-panel"
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/70 p-2.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-3 text-[11px]">
                    <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      <span>{isEn ? 'Valve closure (s):' : 'Tutup katup (dtk):'}</span>
                      <input
                        type="number"
                        data-testid="wh-closure-input"
                        min="0.2"
                        max="180"
                        step="0.5"
                        value={whClosureSec}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v >= 0.2) setWhClosureSec(v);
                        }}
                        className="w-16 px-1.5 py-0.5 font-mono tabular-nums bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded"
                      />
                    </label>
                    <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                      <span>{isEn ? 'Pipe PN (bar):' : 'Rating PN (bar):'}</span>
                      <select
                        data-testid="wh-pn-select"
                        value={whPnBar}
                        onChange={(e) => setWhPnBar(Number(e.target.value))}
                        className="px-1.5 py-0.5 font-mono tabular-nums bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded"
                      >
                        {[6, 10, 16, 20].map((pn) => (
                          <option key={pn} value={pn}>
                            PN {pn} ({(pn * 10.197).toFixed(0)} m)
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  {waterHammerReport && (
                    <div
                      data-testid="wh-status-indicator"
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold ${
                        waterHammerReport.overallStatus === 'bahaya'
                          ? 'text-red-600 dark:text-red-400'
                          : waterHammerReport.overallStatus === 'waspada'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                      }`}
                    >
                      {waterHammerReport.overallStatus === 'aman' ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" />
                      )}
                      {waterHammerReport.overallStatus === 'bahaya'
                        ? isEn
                          ? 'Danger'
                          : 'Bahaya'
                        : waterHammerReport.overallStatus === 'waspada'
                          ? isEn
                            ? 'Caution'
                            : 'Waspada'
                          : isEn
                            ? 'Safe'
                            : 'Aman'}
                    </div>
                  )}
                </div>

                {waterHammerReport ? (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5 text-[11px] font-mono tabular-nums">
                      <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 px-2 py-1">
                        <div className="font-sans text-[10px] text-slate-500">
                          {isEn ? 'Wave speed a' : 'Gelombang a'}
                        </div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {waterHammerReport.avgWaveSpeedMs.toFixed(0)} m/s
                        </div>
                      </div>
                      <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 px-2 py-1">
                        <div className="font-sans text-[10px] text-slate-500">
                          {isEn ? 'Critical Tc' : 'Waktu kritis Tc'}
                        </div>
                        <div className="font-semibold text-slate-900 dark:text-slate-100">
                          {waterHammerReport.criticalTimeSec.toFixed(2)} {isEn ? 's' : 'dtk'}
                        </div>
                      </div>
                      <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 px-2 py-1">
                        <div className="font-sans text-[10px] text-slate-500">
                          {isEn ? 'Max surge ΔH' : 'Lonjakan ΔH'}
                        </div>
                        <div
                          data-testid="wh-max-surge"
                          className="font-semibold text-sky-700 dark:text-cyan-400"
                        >
                          +{waterHammerReport.maxSurgeHeadM.toFixed(1)} m
                        </div>
                      </div>
                      <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 px-2 py-1">
                        <div className="font-sans text-[10px] text-slate-500">
                          {isEn ? 'Peak P maks' : 'Puncak P maks'}
                        </div>
                        <div
                          className={`font-semibold ${
                            waterHammerReport.exceedsPnCount > 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {waterHammerReport.maxPeakPressureM.toFixed(1)} m
                        </div>
                      </div>
                      <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 px-2 py-1">
                        <div className="font-sans text-[10px] text-slate-500">
                          {isEn ? 'Min P transient' : 'Min P transien'}
                        </div>
                        <div
                          className={`font-semibold ${
                            waterHammerReport.cavitationRiskCount > 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-slate-900 dark:text-slate-100'
                          }`}
                        >
                          {waterHammerReport.minTransientPressureM.toFixed(1)} m
                        </div>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-snug">
                      {isEn
                        ? waterHammerReport.mitigationAdviceEn
                        : waterHammerReport.mitigationAdviceId}
                    </p>

                    <div className="max-h-28 overflow-auto rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/50">
                      <table className="w-full text-left border-collapse font-mono text-[10.5px] tabular-nums">
                        <thead className="sticky top-0 bg-slate-100 dark:bg-slate-800 text-slate-500 font-sans">
                          <tr>
                            <th className="py-1 px-2">{isEn ? 'Pipe' : 'Pipa'}</th>
                            <th className="py-1 px-2">{isEn ? 'Material' : 'Material'}</th>
                            <th className="py-1 px-2 text-right">L (m)</th>
                            <th className="py-1 px-2 text-right">v (m/s)</th>
                            <th className="py-1 px-2 text-right">a (m/s)</th>
                            <th className="py-1 px-2 text-right">ΔH (m)</th>
                            <th className="py-1 px-2 text-right">P maks (m)</th>
                            <th className="py-1 px-2 text-right">P min (m)</th>
                            <th className="py-1 px-2 font-sans">{isEn ? 'Regime' : 'Rezim'}</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {waterHammerReport.items.map((item) => (
                            <tr
                              key={item.linkId}
                              className={
                                item.exceedsPn || item.cavitationRisk
                                  ? 'bg-red-50/60 dark:bg-red-950/20'
                                  : ''
                              }
                            >
                              <td className="py-1 px-2 font-semibold">{item.linkId}</td>
                              <td className="py-1 px-2 font-sans">{item.material}</td>
                              <td className="py-1 px-2 text-right">{item.lengthM.toFixed(0)}</td>
                              <td className="py-1 px-2 text-right">{item.velocityMs.toFixed(2)}</td>
                              <td className="py-1 px-2 text-right">{item.waveSpeedMs.toFixed(0)}</td>
                              <td className="py-1 px-2 text-right text-sky-700 dark:text-cyan-400">
                                +{item.surgeHeadM.toFixed(1)}
                              </td>
                              <td
                                className={`py-1 px-2 text-right font-semibold ${
                                  item.exceedsPn ? 'text-red-600 dark:text-red-400' : ''
                                }`}
                              >
                                {item.peakPressureM.toFixed(1)}
                              </td>
                              <td
                                className={`py-1 px-2 text-right ${
                                  item.cavitationRisk ? 'text-red-600 dark:text-red-400 font-semibold' : ''
                                }`}
                              >
                                {item.minPressureM.toFixed(1)}
                              </td>
                              <td className="py-1 px-2 font-sans text-slate-500">
                                {item.closureRegime === 'rapid'
                                  ? isEn
                                    ? 'Rapid'
                                    : 'Cepat'
                                  : isEn
                                    ? 'Gradual'
                                    : 'Bertahap'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    {isEn
                      ? 'Select a connected start and end node with pipes and run simulation to inspect Water Hammer surge.'
                      : 'Pilih node awal dan tujuan yang terhubung pipa serta jalankan simulasi untuk screening Water Hammer.'}
                  </p>
                )}
              </div>
            )}

            {hglProfile && hglProfile.nodesData.length >= 2 ? (
              <HglProfileSvg
                data={hglProfile.nodesData}
                terrain={hglProfile.terrainSamples}
                unit={activeLenUnit}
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
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="tablist"
                  aria-label={isEn ? 'Analysis chart mode' : 'Mode grafik analisis'}
                  className="inline-flex rounded border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-900"
                >
                  {(
                    [
                      { id: 'series', label: isEn ? 'Time-Series' : 'Waktu' },
                      { id: 'frequency', label: isEn ? 'Frequency' : 'Distribusi Frekuensi' },
                      { id: 'balance', label: isEn ? 'Flow Balance' : 'Keseimbangan Aliran' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      role="tab"
                      aria-selected={chartMode === m.id}
                      data-testid={`chart-mode-${m.id}`}
                      onClick={() => setChartMode(m.id)}
                      className={`ipn-tab-btn px-2.5 py-1 text-[11px] font-medium border-r last:border-r-0 border-slate-200 dark:border-slate-700 cursor-pointer ${
                        chartMode === m.id
                          ? 'bg-sky-600 text-white dark:bg-cyan-600'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>

                {chartMode === 'series' && (
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="text-slate-500">{isEn ? 'Element:' : 'Elemen:'}</span>
                    <span className="font-mono font-semibold text-sky-600 dark:text-cyan-400">
                      {effectiveTarget ? `${effectiveTarget.kind.toUpperCase()} ${effectiveTarget.id}` : '—'}
                    </span>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {chartMode === 'series' && (
                  <>
                    <select
                      value={resolvedChartMetric}
                      onChange={(e) => setChartMetric(e.target.value as typeof chartMetric)}
                      className="px-2 py-1 text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    >
                      {effectiveTarget?.kind === 'node' ? (
                        <>
                          <option value="pressure">
                            {isEn ? 'Pressure' : 'Tekanan'} ({conv.pressureLabel})
                          </option>
                          <option value="head">
                            {isEn ? 'Hydraulic Head' : 'Tinggi Tekan (Head)'} ({conv.lengthLabel})
                          </option>
                          <option value="demand">
                            {isEn ? 'Demand' : 'Kebutuhan'} ({conv.flowLabel})
                          </option>
                          <option value="waterAge">
                            {isEn ? 'Water Age' : 'Umur Air'} ({isEn ? 'Hours' : 'Jam'})
                          </option>
                          <option value="quality">
                            {isEn ? 'Quality' : 'Kualitas'} (
                            {network.options.qualityType === 'TRACE'
                              ? '% Trace'
                              : network.options.chemicalName}
                            )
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

                    {effectiveTarget &&
                      comparableCandidateIds.length > 0 &&
                      activeCompareIds.length < MULTI_SERIES_PALETTE.length - 1 && (
                        <select
                          aria-label={isEn ? 'Compare element' : 'Bandingkan elemen'}
                          data-testid="chart-compare-select"
                          value=""
                          onChange={(e) => {
                            const id = e.target.value;
                            if (!id) return;
                            setCompareIds((prev) =>
                              prev.includes(id)
                                ? prev
                                : [...prev, id].slice(0, MULTI_SERIES_PALETTE.length - 1)
                            );
                          }}
                          className="px-2 py-1 text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-700 dark:text-slate-200"
                        >
                          <option value="">
                            {isEn ? '+ Compare' : '+ Bandingkan'} ({activeCompareIds.length}/
                            {MULTI_SERIES_PALETTE.length - 1})
                          </option>
                          {comparableCandidateIds.slice(0, 80).map((id) => (
                            <option key={id} value={id}>
                              {id}
                            </option>
                          ))}
                        </select>
                      )}
                  </>
                )}

                {chartMode === 'frequency' && (
                  <select
                    aria-label={isEn ? 'Frequency metric' : 'Metrik frekuensi'}
                    data-testid="frequency-metric-select"
                    value={freqMetric}
                    onChange={(e) => setFreqMetric(e.target.value as FrequencyMetric)}
                    className="px-2 py-1 text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="pressure">
                      {isEn ? 'Junction Pressure' : 'Tekanan Junction'} ({conv.pressureLabel})
                    </option>
                    <option value="velocity">
                      {isEn ? 'Pipe Velocity' : 'Kecepatan Pipa'} ({conv.velocityLabel})
                    </option>
                    <option value="unitHeadloss">
                      {isEn ? 'Pipe Headloss' : 'Headloss Pipa'} ({conv.isSI ? 'm/km' : 'ft/kft'})
                    </option>
                  </select>
                )}

                <button
                  type="button"
                  data-testid="chart-export-csv-btn"
                  onClick={() => {
                    if (chartMode === 'frequency' && frequencyReport && frequencyReport.points.length > 0) {
                      downloadTextFile(
                        `indopanet_frekuensi_${freqMetric}.csv`,
                        exportFrequencyCsv(frequencyReport),
                        'text/csv'
                      );
                    } else if (
                      chartMode === 'balance' &&
                      flowBalanceReport &&
                      flowBalanceReport.points.length > 0
                    ) {
                      downloadTextFile(
                        'indopanet_keseimbangan_aliran.csv',
                        exportFlowBalanceCsv(flowBalanceReport),
                        'text/csv'
                      );
                    } else if (
                      chartMode === 'series' &&
                      multiSeriesReport &&
                      multiSeriesReport.lines.length > 0
                    ) {
                      downloadTextFile(
                        `indopanet_grafik_${resolvedChartMetric}.csv`,
                        exportMultiSeriesCsv(multiSeriesReport),
                        'text/csv'
                      );
                    }
                  }}
                  disabled={
                    (chartMode === 'frequency' && (!frequencyReport || frequencyReport.points.length === 0)) ||
                    (chartMode === 'balance' && (!flowBalanceReport || flowBalanceReport.points.length === 0)) ||
                    (chartMode === 'series' && (!multiSeriesReport || multiSeriesReport.lines.length === 0 || (multiSeriesReport.lines[0]?.values.length ?? 0) === 0))
                  }
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{isEn ? 'Export CSV' : 'Ekspor CSV'}</span>
                </button>
              </div>
            </div>

            {chartMode === 'series' && (
              <div className="space-y-1.5">
                {activeCompareIds.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="text-slate-500">
                      {isEn ? 'Overlay:' : 'Perbandingan:'}
                    </span>
                    {activeCompareIds.map((id, i) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setCompareIds((prev) => prev.filter((item) => item !== id))}
                        title={isEn ? 'Remove comparison' : 'Hapus perbandingan'}
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-slate-700 dark:text-slate-200 hover:border-rose-400 cursor-pointer"
                      >
                        <span
                          className="w-2 h-2 rounded-full inline-block"
                          style={{
                            backgroundColor:
                              MULTI_SERIES_PALETTE[(i + 1) % MULTI_SERIES_PALETTE.length],
                          }}
                        />
                        <span>{id}</span>
                        <X className="w-3 h-3 text-slate-400" />
                      </button>
                    ))}
                  </div>
                )}

                {activeCompareIds.length > 0 && multiSeriesReport ? (
                  <MultiElementSeriesSvg report={multiSeriesReport} lang={lang} />
                ) : seriesData.length > 1 ? (
                  <TimeSeriesSvg data={seriesData} />
                ) : (
                  <p className="text-slate-500 text-xs">
                    {isEn
                      ? 'Enable EPS simulation (>0 hours) and run Simulate to view time-series plots.'
                      : 'Aktifkan simulasi EPS (>0 jam) dan jalankan Simulasi untuk melihat grafik waktu.'}
                  </p>
                )}
              </div>
            )}

            {chartMode === 'frequency' && frequencyReport && (
              <FrequencyPlotSvg report={frequencyReport} lang={lang} />
            )}

            {chartMode === 'balance' && flowBalanceReport && (
              <SystemFlowBalanceSvg report={flowBalanceReport} lang={lang} />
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
                  <thead className="bg-slate-50/80 dark:bg-slate-800 text-slate-500 sticky top-0">
                    <tr>
                      <th className="py-1.5 px-2.5">Junction</th>
                      <th className="py-1.5 px-2.5">{isEn ? 'Static P' : 'P Statis'}</th>
                      <th className="py-1.5 px-2.5">{isEn ? 'Max Fire Flow' : 'Debit Pemadam Maks'} ({conv.flowLabel})</th>
                      <th className="py-1.5 px-2.5">{isEn ? 'Limiting Node' : 'Node Pembatas'}</th>
                      <th className="py-1.5 px-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {ffResults.map((r) => (
                      <tr
                        key={r.nodeId}
                        onClick={() => onSelectAsset('node', r.nodeId)}
                        className="hover:bg-slate-50/80 dark:hover:bg-sky-950/30 cursor-pointer"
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

            {critResults && critResults.length > 0 && (
              <div
                data-testid="criticality-summary-bar"
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 text-[11px] font-mono tabular-nums"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="font-sans text-slate-500">
                    {isEn ? 'Summary:' : 'Ringkasan:'} <strong>{critResults.length}</strong>{' '}
                    {isEn ? 'assets' : 'aset'}
                  </span>
                  <span className="text-red-600 dark:text-red-400">
                    {isEn ? 'High:' : 'Tinggi:'}{' '}
                    <strong>{critResults.filter((c) => c.severity === 'Tinggi').length}</strong>
                  </span>
                  <span className="text-amber-600 dark:text-amber-400">
                    {isEn ? 'Medium:' : 'Sedang:'}{' '}
                    <strong>{critResults.filter((c) => c.severity === 'Sedang').length}</strong>
                  </span>
                  <span className="text-emerald-600 dark:text-emerald-400">
                    {isEn ? 'Low:' : 'Rendah:'}{' '}
                    <strong>{critResults.filter((c) => c.severity === 'Rendah').length}</strong>
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const top = critResults[0];
                    if (top) {
                      onHighlightCriticality(top);
                      onSelectAsset('link', top.targetLinkId);
                    }
                  }}
                  className="font-sans text-[11px] font-semibold text-rose-700 dark:text-rose-300 hover:underline"
                >
                  {isEn ? 'Focus Most Critical' : 'Sorot Paling Kritis'}
                </button>
              </div>
            )}

            {critResults ? (
              <div className="border border-slate-200 dark:border-slate-800 rounded overflow-auto max-h-44">
                <table className="w-full text-left border-collapse font-mono text-[11px] tabular-nums">
                  <thead className="bg-slate-50/80 dark:bg-slate-800 text-slate-500 sticky top-0">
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
                              : 'hover:bg-slate-50/80 dark:hover:bg-sky-950/30'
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
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onHighlightCriticality(c);
                                  onSelectAsset('link', c.targetLinkId);
                                }}
                                title={isEn ? 'Highlight & focus on map' : 'Sorot & fokus di peta'}
                                className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-sky-400 text-[10px] font-medium whitespace-nowrap"
                              >
                                {isEn ? 'Map' : 'Peta'}
                              </button>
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
                            </div>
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
                {onRunAutoCalibration && (
                  <button
                    type="button"
                    data-testid="auto-calibrate-btn"
                    onClick={onRunAutoCalibration}
                    disabled={isAutoCalibrating || !simResult || sensorObservations.length === 0}
                    title={
                      sensorObservations.length === 0
                        ? isEn
                          ? 'Import field sensor data first'
                          : 'Impor data sensor lapangan terlebih dahulu'
                        : isEn
                          ? 'Automatically tune pipe roughness and demand multiplier to minimize RMSE'
                          : 'Optimasi otomatis kekasaran pipa & faktor demand untuk meminimalkan RMSE'
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded border border-sky-600 bg-sky-600 hover:bg-sky-700 text-white font-semibold disabled:bg-slate-100 disabled:text-slate-400 disabled:border-slate-200 dark:disabled:bg-slate-800 dark:disabled:text-slate-500 dark:disabled:border-slate-700 disabled:cursor-not-allowed transition-colors"
                  >
                    {isAutoCalibrating ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    )}
                    {isAutoCalibrating
                      ? isEn
                        ? 'Optimizing...'
                        : 'Mengoptimasi...'
                      : isEn
                        ? 'Auto-Calibrate (C & Demand)'
                        : 'Auto-Kalibrasi (C & Demand)'}
                  </button>
                )}
                {scadaConfig && onChangeScadaConfig && (
                  <button
                    type="button"
                    data-testid="toggle-scada-polling-btn"
                    onClick={() => setShowScadaPanel((v) => !v)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded border text-[11px] font-semibold transition-colors ${
                      scadaPollingActive || showScadaPanel
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:border-emerald-500'
                    }`}
                  >
                    <Radio
                      className={`w-3.5 h-3.5 ${scadaPollingActive ? 'animate-pulse' : ''}`}
                    />
                    {scadaPollingActive
                      ? isEn
                        ? `SCADA Active (${scadaConfig.intervalSec}s)`
                        : `SCADA Aktif (${scadaConfig.intervalSec}d)`
                      : isEn
                        ? 'SCADA / IoT Polling'
                        : 'Polling SCADA / IoT'}
                  </button>
                )}
                {calibrationAnalysis.comparisons.length > 0 && (
                  <div className="flex items-center gap-3 font-mono text-[11px] bg-slate-50/80 dark:bg-sky-950/50 border border-slate-200 dark:border-slate-700 px-3 py-1 rounded tabular-nums">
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

            {calibrationAnalysis.comparisons.length > 0 && (
              <CalibrationScatterPlot analysis={calibrationAnalysis} lang={lang} />
            )}

            {showScadaPanel && scadaConfig && onChangeScadaConfig && (
              <ScadaControlPanel
                lang={lang}
                network={network}
                scadaConfig={scadaConfig}
                onChangeScadaConfig={onChangeScadaConfig}
                scadaPollingActive={scadaPollingActive}
                scadaFetching={scadaFetching}
                scadaLastSync={scadaLastSync}
                scadaLastCount={scadaLastCount}
                scadaError={scadaError}
                scadaTagMappings={scadaTagMappings}
                onChangeTagMappings={onChangeScadaTagMappings}
                onFetchScadaOnce={onFetchScadaOnce}
                onToggleScadaPolling={onToggleScadaPolling}
                mqttCredentials={scadaMqttCredentials}
                onChangeMqttCredentials={onChangeScadaMqttCredentials}
              />
            )}

            <ScadaAnomalyBanner
              anomalies={scadaAnomalies}
              lang={lang}
              onSelectAsset={(kind, id) => onSelectAsset(kind, id)}
            />

            {scadaReplayProps && (showScadaPanel || scadaReplayProps.savedSessions.length > 0 || scadaReplayProps.isRecording || scadaReplayProps.activeReplaySessionId) && (
              <ScadaReplayPanel
                lang={lang}
                hasObservations={sensorObservations.length > 0}
                {...scadaReplayProps}
              />
            )}

            {autoCalResult && (
              <div
                data-testid="auto-cal-result-banner"
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-[11px] text-emerald-900 dark:text-emerald-200 font-mono tabular-nums"
              >
                <span className="font-sans font-semibold">
                  {isEn ? 'Auto-Calibration Summary:' : 'Ringkasan Auto-Kalibrasi:'}
                </span>
                <span>
                  RMSE {autoCalResult.initialRmse.toFixed(2)} →{' '}
                  <strong>{autoCalResult.finalRmse.toFixed(2)}</strong> (-
                  {autoCalResult.improvementPct.toFixed(0)}%)
                </span>
                <span>
                  Demand ×{autoCalResult.baseDemandMultiplier.toFixed(2)} → ×
                  {autoCalResult.bestDemandMultiplier.toFixed(2)}
                </span>
                <span>
                  {isEn ? 'Roughness' : 'Kekasaran'} ×{autoCalResult.bestRoughnessScale.toFixed(2)}
                </span>
                <span className="text-slate-600 dark:text-slate-300 font-sans">
                  {autoCalResult.evaluations} {isEn ? 'evals' : 'iterasi'}
                </span>
              </div>
            )}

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
                    <thead className="bg-slate-50/80 dark:bg-slate-800 text-slate-500 sticky top-0">
                      <tr>
                        <th className="py-1.5 px-2">{isEn ? 'Asset' : 'Aset'}</th>
                        <th className="py-1.5 px-2">Parameter</th>
                        <th className="py-1.5 px-2">{isEn ? 'Observed (Edit)' : 'Observasi (Edit)'}</th>
                        <th className="py-1.5 px-2">{isEn ? 'Simulated' : 'Simulasi'}</th>
                        <th className="py-1.5 px-2">{isEn ? 'Residual' : 'Selisih'}</th>
                        <th className="py-1.5 px-2">{isEn ? 'Trend' : 'Tren'}</th>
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
                              : row.metric === 'head'
                                ? 'HGL'
                                : row.metric === 'level'
                                  ? 'Level'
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
                              Math.abs(row.residual) >= 4
                                ? 'text-rose-600'
                                : Math.abs(row.residual) >= 2
                                  ? 'text-amber-600'
                                  : 'text-emerald-600'
                            }`}
                          >
                            {row.residual > 0 ? `+${row.residual.toFixed(2)}` : row.residual.toFixed(2)}
                          </td>
                          <td className="py-1 px-2">
                            <SensorSparklineSvg
                              series={obsById.get(row.observationId)?.series}
                              color={
                                Math.abs(row.residual) >= 4
                                  ? '#e11d48'
                                  : Math.abs(row.residual) >= 2
                                    ? '#d97706'
                                    : '#059669'
                              }
                            />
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
                                : 'border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/50'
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
                  : 'Buka tab Skrip pada panel kiri dan klik Jalankan untuk mengeksekusi skrip analisis kustom.'}
              </p>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
                    <span className="font-mono">
                      {scriptOutput.error
                        ? isEn
                          ? 'Execution failed'
                          : 'Eksekusi gagal'
                        : isEn
                          ? `Completed in ${scriptOutput.durationMs} ms`
                          : `Selesai dalam ${scriptOutput.durationMs} ms`}
                    </span>
                    {scriptOutput.newSelection && scriptOutput.newSelection.length > 0 && (
                      <span className="px-1.5 py-0.5 rounded bg-sky-50 dark:bg-sky-950/60 border border-slate-200 dark:border-slate-700 text-sky-700 dark:text-cyan-300 text-[10px]">
                        {scriptOutput.newSelection.length} {isEn ? 'selected' : 'dipilih'}
                      </span>
                    )}
                  </div>
                  {onOpenScriptModal && (
                    <button
                      type="button"
                      data-testid="bottom-open-script-modal"
                      onClick={onOpenScriptModal}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-cyan-300 hover:bg-slate-200/70 dark:hover:bg-sky-900/60"
                    >
                      <Maximize2 className="w-3 h-3" />
                      <span>{isEn ? 'Open Execution Modal' : 'Buka Modal Eksekusi'}</span>
                    </button>
                  )}
                </div>

                {scriptOutput.error && (
                  <div className="p-2.5 rounded bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 font-mono">
                    Error: {scriptOutput.error}
                  </div>
                )}

                {scriptOutput.attachedFiles && scriptOutput.attachedFiles.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {scriptOutput.attachedFiles.map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => downloadTextFile(f.filename, f.content, f.mimeType)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-sky-950/50 text-sky-800 dark:text-cyan-300 hover:bg-slate-200/70 dark:hover:bg-sky-900/60 font-mono text-[11px]"
                      >
                        <FileText className="w-3 h-3" />
                        <span>{f.filename}</span>
                        <Download className="w-3 h-3" />
                      </button>
                    ))}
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
                      <thead className="bg-slate-50/80 dark:bg-slate-800 text-slate-500 sticky top-0">
                        <tr>
                          {Object.keys(scriptOutput.tableRows[0]).map((k) => (
                            <th key={k} className="py-1.5 px-2.5 whitespace-nowrap">
                              {k}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                        {scriptOutput.tableRows.map((row, idx) => (
                          <tr key={idx}>
                            {Object.values(row).map((val, cIdx) => (
                              <td key={cIdx} className="py-1.5 px-2.5 whitespace-nowrap">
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
                className="px-2.5 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded w-full sm:w-56"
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
              {onRunCriticalBatch && (
                <button
                  type="button"
                  data-testid="run-critical-batch-btn"
                  disabled={isRunningCriticalBatch}
                  onClick={onRunCriticalBatch}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded border border-amber-500/80 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/50 font-semibold disabled:opacity-50 transition-colors"
                >
                  {isRunningCriticalBatch ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isRunningCriticalBatch
                      ? isEn
                        ? 'Running Batch...'
                        : 'Menjalankan Batch...'
                      : isEn
                        ? 'Run Critical Scenarios Batch'
                        : 'Batch Skenario Kritis'}
                  </span>
                </button>
              )}
            </div>

            {criticalBatchResults && criticalBatchResults.length > 0 && (
              <div
                data-testid="critical-batch-panel"
                className="rounded-lg border border-amber-200 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20 overflow-hidden"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-amber-200/80 dark:border-amber-800/60 text-[11px]">
                  <span className="font-semibold text-amber-900 dark:text-amber-200">
                    {isEn
                      ? `Critical Stress-Test Results (${criticalBatchResults.length})`
                      : `Hasil Uji Beban Skenario Kritis (${criticalBatchResults.length})`}
                  </span>
                  {onSaveAllBatchScenarios && (
                    <button
                      type="button"
                      data-testid="save-all-batch-btn"
                      onClick={onSaveAllBatchScenarios}
                      className="text-[11px] font-semibold text-sky-700 dark:text-cyan-300 hover:underline"
                    >
                      {isEn ? 'Save All to Scenarios' : 'Simpan Semua ke Skenario'}
                    </button>
                  )}
                </div>
                <div className="overflow-auto max-h-36">
                  <table className="w-full text-left border-collapse font-mono text-[10.5px] tabular-nums">
                    <thead className="sticky top-0 bg-amber-100/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-sans">
                      <tr>
                        <th className="py-1 px-2.5">{isEn ? 'Scenario' : 'Skenario'}</th>
                        <th className="py-1 px-2 text-right">
                          P Min ({conv.pressureLabel})
                        </th>
                        <th className="py-1 px-2 text-right">ΔP Min</th>
                        <th className="py-1 px-2 text-right">
                          {isEn ? 'Neg. Nodes' : 'Node Neg.'}
                        </th>
                        <th className="py-1 px-2 font-sans">Status</th>
                        <th className="py-1 px-2.5 text-right font-sans">
                          {isEn ? 'Action' : 'Aksi'}
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-amber-200/50 dark:divide-slate-800 bg-white/80 dark:bg-slate-950/40">
                      {criticalBatchResults.map((item) => (
                        <tr key={item.id}>
                          <td className="py-1 px-2.5 font-sans">
                            <div className="font-semibold text-slate-900 dark:text-slate-100">
                              {isEn ? item.nameEn : item.nameId}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {isEn ? item.descriptionEn : item.descriptionId}
                            </div>
                          </td>
                          <td
                            className="py-1 px-2 text-right"
                            title={
                              item.summary ? item.summary.minPressure.toFixed(2) : undefined
                            }
                          >
                            {item.summary
                              ? Math.abs(item.summary.minPressure) > 500
                                ? item.summary.minPressure < 0
                                  ? '< -500'
                                  : '> +500'
                                : item.summary.minPressure.toFixed(1)
                              : '—'}
                          </td>
                          <td
                            title={
                              item.deltaMinPressure !== null
                                ? item.deltaMinPressure.toFixed(2)
                                : undefined
                            }
                            className={`py-1 px-2 text-right ${
                              item.deltaMinPressure !== null && item.deltaMinPressure < -0.5
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            {item.deltaMinPressure !== null
                              ? Math.abs(item.deltaMinPressure) > 500
                                ? item.deltaMinPressure < 0
                                  ? isEn
                                    ? 'Extreme drop'
                                    : 'Turun ekstrem'
                                  : isEn
                                    ? 'Extreme rise'
                                    : 'Naik ekstrem'
                                : `${item.deltaMinPressure > 0 ? '+' : ''}${item.deltaMinPressure.toFixed(1)}`
                              : '—'}
                          </td>
                          <td className="py-1 px-2 text-right">{item.negativeNodeCount}</td>
                          <td
                            className={`py-1 px-2 font-sans font-semibold ${
                              item.status === 'kritis'
                                ? 'text-red-600 dark:text-red-400'
                                : item.status === 'waspada'
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {item.status === 'kritis'
                              ? isEn
                                ? 'Critical'
                                : 'Kritis'
                              : item.status === 'waspada'
                                ? isEn
                                  ? 'Caution'
                                  : 'Waspada'
                                : isEn
                                  ? 'Safe'
                                  : 'Aman'}
                          </td>
                          <td className="py-1 px-2.5 text-right font-sans">
                            {onSaveBatchScenario && item.summary && (
                              <button
                                type="button"
                                onClick={() => onSaveBatchScenario(item)}
                                className="px-2 py-0.5 rounded bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-semibold"
                              >
                                {isEn ? 'Save' : 'Simpan'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
            {scenarioDeltaReport && (
              <div
                data-testid="scenario-delta-banner"
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 rounded-lg border border-sky-300/80 dark:border-sky-800 bg-slate-50/80 dark:bg-sky-950/40 text-[11px]"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 tabular-nums">
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    ΔP: {scenarioDeltaReport.scenarioName}
                    <span className="ml-1 font-normal text-slate-500">
                      ({scenarioDeltaReport.timestepLabel})
                    </span>
                  </span>
                  <span className="font-mono text-rose-700 dark:text-rose-300">
                    Min {scenarioDeltaReport.minDelta.toFixed(2)} {scenarioDeltaReport.pressureUnit}
                  </span>
                  <span className="font-mono text-sky-700 dark:text-sky-300">
                    Maks{' '}
                    {scenarioDeltaReport.maxDelta > 0
                      ? `+${scenarioDeltaReport.maxDelta.toFixed(2)}`
                      : scenarioDeltaReport.maxDelta.toFixed(2)}{' '}
                    {scenarioDeltaReport.pressureUnit}
                  </span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {isEn ? 'Avg' : 'Rata²'}{' '}
                    {scenarioDeltaReport.avgDelta > 0
                      ? `+${scenarioDeltaReport.avgDelta.toFixed(2)}`
                      : scenarioDeltaReport.avgDelta.toFixed(2)}{' '}
                    {scenarioDeltaReport.pressureUnit}
                  </span>
                  <span className="font-mono text-slate-600 dark:text-slate-400">
                    ↑{scenarioDeltaReport.improvedCount} ↓{scenarioDeltaReport.worsenedCount} ={scenarioDeltaReport.unchangedCount}
                  </span>
                </div>
                {onClearScenarioDelta && (
                  <button
                    type="button"
                    data-testid="clear-scenario-delta-btn"
                    onClick={onClearScenarioDelta}
                    className="text-[11px] font-medium text-sky-700 dark:text-cyan-300 hover:underline shrink-0"
                  >
                    {isEn ? 'Clear ΔP map' : 'Tutup Peta ΔP'}
                  </button>
                )}
              </div>
            )}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {scenarios.map((sc) => {
                const isActive = activeScenarioId === sc.id;
                const isCompared = scenarioDeltaReport?.scenarioId === sc.id;
                const isBusy = isComparingScenarioId === sc.id;
                return (
                  <div
                    key={sc.id}
                    className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 transition-colors ${
                      isActive
                        ? 'border-sky-500 ring-1 ring-cyan-400/50 bg-sky-100/60 dark:bg-sky-950/50'
                        : isCompared
                          ? 'border-rose-400/80 dark:border-rose-700 bg-rose-50/40 dark:bg-rose-950/25'
                          : 'border-slate-200 dark:border-slate-700 bg-sky-50/30 dark:bg-slate-950/40'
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
                      {onCompareScenarioDelta && (
                        <button
                          type="button"
                          data-testid="compare-scenario-delta-btn"
                          disabled={isBusy}
                          onClick={() => onCompareScenarioDelta(sc)}
                          title={
                            isEn
                              ? 'Compare pressure difference (ΔP) heatmap against active model'
                              : 'Bandingkan peta selisih tekanan (ΔP) terhadap model aktif'
                          }
                          className={`px-1.5 py-1 text-[10.5px] font-medium rounded border transition-colors ${
                            isCompared
                              ? 'border-rose-500 bg-rose-600 text-white'
                              : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:border-sky-400 hover:text-sky-700 dark:hover:text-cyan-300'
                          } disabled:opacity-60`}
                        >
                          {isBusy ? '…' : 'ΔP'}
                        </button>
                      )}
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
                        className="p-1 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded"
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
              <div className="border border-slate-200 dark:border-sky-900/60 rounded-lg overflow-auto max-h-40">
                <table className="w-full text-left border-collapse font-mono text-[11px] tabular-nums">
                  <thead className="bg-slate-50/80 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 sticky top-0">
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
                      <tr className={!activeScenarioId ? 'bg-slate-50/80 dark:bg-sky-950/30 font-semibold' : ''}>
                        <td className="py-1.5 px-2.5 font-sans">{isEn ? 'Main (Base)' : 'Utama (Dasar)'}</td>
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
                            : 'hover:bg-slate-50/80 dark:hover:bg-sky-950/20'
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

        {activeTab === 'crisis' && (
          <CrisisSimulationPanel
            lang={lang}
            network={network}
            simResult={simResult}
            timestepIndex={timestepIndex}
            onSelectAsset={onSelectAsset}
            onHighlightCrisis={(payload) =>
              onHighlightCriticality(
                payload
                  ? {
                      targetLinkId: payload.targetLinkId,
                      targetLabel: payload.targetLinkId || (isEn ? 'Crisis Area' : 'Area Krisis'),
                      isolatedNodeIds: payload.isolatedNodeIds,
                      isolatedLinkIds: payload.isolatedLinkIds,
                      affectedCustomerIds: [],
                      unservedDemand: 0,
                      percentDemandLost: 0,
                      severity: payload.isolatedNodeIds.length > 0 ? 'Tinggi' : 'Rendah',
                    }
                  : null
              )
            }
            onSaveCrisisScenario={onSaveCrisisScenario}
          />
        )}

        {activeTab === 'boq' && (
          <BoqPanelContent
            lang={lang}
            network={network}
            selectedAssets={selectedAssets}
            boqSettings={effectiveBoqSettings}
            onChangeBoqSettings={handleChangeBoqSettings}
            onExportXlsx={onExportXlsx}
            onUpdateNetwork={onUpdateNetwork}
            onSelectPipe={(pipeId) => onSelectAsset('link', pipeId)}
          />
        )}
      </div>
    </section>
  );
});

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
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-38 bg-slate-50/80 dark:bg-slate-950/60 rounded border border-slate-200 dark:border-slate-700">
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
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-40 bg-slate-50/80 dark:bg-slate-950/60 rounded border border-slate-200 dark:border-slate-700">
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
