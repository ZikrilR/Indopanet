import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  addMapLabel,
  AddMapLabelInput,
  moveMapLabel,
  removeMapLabel,
  updateMapLabel,
  UpdateMapLabelPatch,
} from './engine/mapLabels';
import {
  AreaSelectionMode,
  AssetSelectionItem,
  BasemapStyle,
  CalibrationSuggestion,
  ColorRampId,
  CustomMapLayer,
  CustomerPoint,
  ElevationSourceId,
  ElevationUnit,
  HydraulicNetwork,
  LatLngPoint,
  LinkColorBy,
  LinkLabelBy,
  LocalProjectRecord,
  MapBookmark,
  MapTool,
  NetworkLink,
  NetworkNode,
  NodeColorBy,
  NodeLabelBy,
  NodeSizeMode,
  PipeStatus,
  ReviewIssue,
  ScenarioRecord,
  SelectionSetRecord,
  SensorObservation,
  SimulationOptions,
  SimulationResult,
  SimulationSummary,
  SrColumnKey,
  SymbologyPaletteMode,
  SymbologyRangeMode,
  SymbologyScaleScope,
  SymbologyTheme,
  TraceMode,
  UserDemLayerConfig,
  ValveCriticalityResult,
  ZoneColorBy,
  ZoneLabelBy,
  ZonePaletteId,
  ZonePolygon,
} from './engine/types';
import { buildEmptyNetwork, sanitizeLoadedNetwork } from './engine/pipeLibraryPresets';
import {
  computeCalibrationProposals,
  findHydraulicPath,
  runHydraulicSimulationAsync,
  runSandboxSimulationAsync,
} from './engine/solver';
import { EpanetSimulationError } from './engine/epanetRunnerCore';
import { analyzeEpanetReport } from './engine/reportDiagnostics';
import { I18nProvider } from './i18n/I18nContext';
import { parseInpFile, validateCoordinateBounds } from './engine/inpParser';
import { hasEpanetNetSignature, isNetFileName, parseEpanetNetBytes } from './engine/netParser';
import { exportResultsCSV, exportToGeoJSON, exportToInp } from './engine/inpExporter';
import { BoqSettings, loadBoqSettings } from './engine/boqEstimator';
import { IwaBalanceSettings, loadIwaSettings } from './engine/waterBalanceIwa';
import { AutoCalibrationResult, runAutoCalibration } from './engine/autoCalibration';
import {
  buildScenarioRecordFromBatch,
  CriticalBatchResult,
  runCriticalScenariosBatch,
} from './engine/criticalScenariosBatch';
import {
  buildScenarioRecordFromCrisis,
  CrisisSimulationReport,
} from './engine/crisisEngine';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  applyNetworkPatchesWithConflictResolution,
  CloudSyncState,
  CollabActivityEntry,
  CollabConflict,
  CollabConnectedUser,
  CollabMemberRecord,
  CollabPatchOp,
  CollabRole,
  computeNetworkDiff,
  createRevisionSnapshot,
  findActiveLockForAsset,
  formatFirestoreCollabError,
  getActiveAssetLocks,
  getRegisteredTeamCount,
  getTeamLimitReachedMessage,
  isTeamLimitError,
  MAX_COLLAB_TEAM_SIZE,
  packProjectExtras,
  parseCloudProjectIdFromSearch,
  ProjectRevisionMeta,
  RemotePresence,
  restoreNetworkFromRevision,
  sanitizeCollabId,
  SpatialComment,
  unpackProjectExtras,
} from './engine/cloudCollabSync';
import {
  addProjectMember,
  addSpatialComment,
  CloudProjectSummary,
  consumeGoogleRedirectResult,
  createOrSaveCloudProject,
  deleteCloudProject,
  deleteProjectRevision,
  deleteSpatialComment,
  getFirebaseProjectId,
  hasPendingGoogleRedirect,
  isFirebaseConfigured,
  leaveCloudProject,
  listJoinedCloudProjects,
  listOwnedCloudProjects,
  listProjectRevisions,
  loadCloudProjectById,
  publishMyPresence,
  pushPatchBatch,
  removeMyPresence,
  removeProjectMember,
  renameCloudProject,
  saveProjectRevision,
  setCloudProjectPublic,
  setSpatialCommentStatus,
  signInWithGoogleCollab,
  signInWithGoogleRedirectCollab,
  signOutCollab,
  subscribeAuthUser,
  subscribeConnectedUsers,
  subscribeProjectMembers,
  subscribeProjectPatches,
  subscribeProjectPresence,
  subscribeSpatialComments,
  syncOwnerProjectTeamCount,
  testCloudConnection,
  upsertConnectedUser,
} from './services/firebaseCollabService';
import { CloudCollabModal, CollabTab } from './components/CloudCollabModal';
import {
  fetchScadaObservations,
  loadScadaConfig,
  mergeScadaObservations,
  saveScadaConfig,
  ScadaPollingConfig,
  validateScadaEndpointUrl,
} from './engine/scadaPolling';
import {
  applyTagMappingsAndConvert,
  createScadaWebSocketClient,
  detectScadaAnomalies,
  generateSimulatedScadaReadings,
  loadScadaTagMappings,
  saveScadaTagMappings,
  ScadaTagMapping,
  ScadaWsClientHandle,
  validateScadaWebSocketUrl,
} from './engine/scadaStreamAdapter';
import {
  appendFrameToSession,
  createScadaIncidentSession,
  deleteReplaySession,
  listReplaySessions,
  parseIncidentSessionJson,
  saveReplaySession,
  ScadaIncidentSession,
} from './engine/scadaReplay';
import {
  createScadaMqttWsClient,
  DEFAULT_MQTT_TOPIC,
  validateMqttTopicFilter,
} from './engine/mqttWsClient';
import { createDefaultSpamCriteria, SpamAuditCriteria } from './engine/spamComplianceAndSizing';
import {
  HeatmapConfig,
  ScenarioDeltaReport,
  computeScenarioPressureDelta,
  createDefaultHeatmapConfig,
} from './engine/pressureHeatmap';
import { applyUtmZoneConversion } from './engine/georeference';
import { getUtmZoneInfo, resolveProjectionSync } from './engine/utmProjection';
import { parseZipArchive } from './utils/zipBuilder';
import { calculatePolylineLengthMeters, getUnitConversion } from './engine/units';
import { useInputMode } from './hooks/useInputMode';
import { getLocalizedShortcutGroups } from './data/keyboardShortcuts';
import {
  allocateCustomerPoints,
  deleteAssetsFromNetwork,
  INDOPANET_EXAMPLE_SCRIPTS,
  mergeTwoJunctions,
  reconnectLinkEndpoints,
  redrawLinkGeometry,
  reverseLinkDirection,
  runEpanetScript,
  ScriptExecutionResult,
  splitPipeAtPoint,
  traceNetwork,
} from './engine/reviewAndTools';
import {
  ProfileSamplePoint,
  replaceSplitPipeInProfileIds,
} from './engine/elevationProfile';
import {
  ConnectivitySubnetwork,
  connectCustomerPointToTarget,
  CustomerConnectTarget,
  mergeNodeIntoTarget,
  snapNodeOntoPipe,
} from './engine/nodeSnapTopology';
import {
  deletePipeVertex,
  insertPipeVertexAtPoint,
  movePipeVertex,
} from './engine/vertexEditing';
import {
  ELEVATION_SOURCES,
  fetchBatchElevationsMeters,
  isWithinIndonesiaBounds,
  parseUserDemFile,
  removeDemSourceOption,
  restoreAllDemSourceIds,
  sampleActiveDemElevationMeters,
  validateIndonesiaCoordinates,
} from './services/elevationService';
import {
  buildIndopanetProjectPayload,
  downloadBinaryFile,
  downloadTextFile,
  getElectronDesktopBridge,
  loadLocalRecentProjects,
  LocalFileHandle,
  pickLocalProjectFile,
  removeLocalRecentProject,
  saveToLocalDisk,
  upsertLocalRecentProject,
} from './services/localFileService';
import { HeaderBrandCluster, HeaderUtilityCluster } from './components/MenuBar';
import { FloatingEpsTimeline } from './components/FloatingEpsTimeline';
import { ActionToolbar, OperationalTab } from './components/ActionToolbar';
import { ActivityLeftPanel, LeftActivityTab } from './components/ActivityLeftPanel';
import { GisNetworkCanvas, LinkEditMode } from './components/GisNetworkCanvas';
import { RightSidePanel } from './components/RightSidePanel';
import type { BottomPanelTab } from './components/BottomWorkspacePanel';
import { StatusBar } from './components/StatusBar';
import {
  AboutLicenseModal,
  AssetSearchModal,
  ExportGeoJsonModal,
  OperationalDataModal,
  SimulationReportModal,
  SimulationSettingsModal,
  WelcomeModal,
} from './components/EpanetModals';
import { GeoreferenceModal } from './components/GeoreferenceModal';
import { LocalProjectsModal } from './components/LocalProjectsModal';
import { PwaInstallModal } from './components/PwaInstallModal';
import { usePWAInstall } from './hooks/usePWAInstall';
import { AssetDetailModal, DetailModalTarget } from './components/AssetDetailModal';
import type { ZoneImportSummary } from './components/ZoneImportWizardModal';
import {
  computeZonesBoundingBox,
  tagNetworkAssetsWithZones,
} from './engine/zoneImporters';
import type { BuildNetworkOutput } from './engine/gisModelBuilder';
import { isDesktopAppRuntime } from './utils/runtimeEnv';
import {
  AgentExecutionCallbacks,
  AgentWorkspaceSnapshotDeps,
} from './services/agentTools';
import { DonateModal } from './components/DonateModal';
import { FeedbackModal } from './components/FeedbackModal';
import { AppLoadingScreen } from './components/AppLoadingScreen';
import { NotificationCenter } from './components/NotificationCenter';
import {
  classifyNotificationTone,
  getNotificationDurationMs,
  NotificationItem,
} from './engine/notificationClassifier';
import { shouldShowWelcomeOnStartup } from './engine/startupState';
import type { DemoSimulationScenario } from './engine/demoNetworks';

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
  retries = 2
) {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await factory();
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise((resolve) => setTimeout(resolve, 300 * (attempt + 1)));
        }
      }
    }
    throw lastError;
  });
}

const BottomWorkspacePanel = lazyWithRetry(() =>
  import('./components/BottomWorkspacePanel').then((m) => ({ default: m.BottomWorkspacePanel }))
);
const ScriptExecutionModal = lazyWithRetry(() =>
  import('./components/ScriptExecutionModal').then((m) => ({ default: m.ScriptExecutionModal }))
);
const DemandsModal = lazyWithRetry(() =>
  import('./components/DemandsModal').then((m) => ({ default: m.DemandsModal }))
);
const CustomerPointWizardModal = lazyWithRetry(() =>
  import('./components/CustomerPointWizardModal').then((m) => ({ default: m.CustomerPointWizardModal }))
);
const CustomerAllocationModal = lazyWithRetry(() =>
  import('./components/CustomerAllocationModal').then((m) => ({ default: m.CustomerAllocationModal }))
);
const ZoneImportWizardModal = lazyWithRetry(() =>
  import('./components/ZoneImportWizardModal').then((m) => ({ default: m.ZoneImportWizardModal }))
);
const ModelBuilderModal = lazyWithRetry(() =>
  import('./components/ModelBuilderModal').then((m) => ({ default: m.ModelBuilderModal }))
);
const IndopanetAgentDrawer = lazyWithRetry(() =>
  import('./components/IndopanetAgentDrawer').then((m) => ({ default: m.IndopanetAgentDrawer }))
);
const HelpIndopanetModal = lazyWithRetry(() =>
  import('./components/HelpIndopanetModal').then((m) => ({ default: m.HelpIndopanetModal }))
);
const DemoSimulationModal = lazyWithRetry(() =>
  import('./components/DemoSimulationModal').then((m) => ({ default: m.DemoSimulationModal }))
);
const ElevationProfileModal = lazyWithRetry(() =>
  import('./components/ElevationProfileModal').then((m) => ({ default: m.ElevationProfileModal }))
);
const MapPrintLayoutModal = lazyWithRetry(() =>
  import('./components/MapPrintLayoutModal').then((m) => ({ default: m.MapPrintLayoutModal }))
);

const THEME_KEY = 'indopanet_dark_mode';
const SYMBOLOGY_THEMES_KEY = 'indopanet_symbology_themes_v1';
const AUTOSAVE_NETWORK_KEY = 'indopanet_autosave_v1';
const LANG_STORAGE_KEY = 'indopanet_lang_v1';
const BASEMAP_STORAGE_KEY = 'indopanet_basemap_v1';
const DISPLAY_UNIT_STORAGE_KEY = 'indopanet_display_unit_v1';

const VALID_BASEMAP_STYLES: ReadonlySet<BasemapStyle> = new Set([
  'carto-light',
  'carto-dark',
  'osm',
  'satellite',
  'satellite-hybrid',
  'topo',
  'cad-grid',
]);

function loadInitialNetwork(): HydraulicNetwork {
  try {
    const raw = localStorage.getItem(AUTOSAVE_NETWORK_KEY);
    if (raw) {
      const parsed: unknown = JSON.parse(raw);
      const sanitized = sanitizeLoadedNetwork(parsed);
      if (sanitized) {
        return sanitized;
      }
    }
  } catch {
    // ignore corrupt autosave
  }
  return buildEmptyNetwork('Proyek Baru Indopanet');
}

const COMPACT_SR_COLUMNS: SrColumnKey[] = [
  'id',
  'label',
  'baseDemand',
  'allocatedNodeId',
  'zone',
];

const FULL_SR_COLUMNS: SrColumnKey[] = [
  'id',
  'label',
  'customerNumber',
  'tariffClass',
  'monthlyUsageM3',
  'baseDemand',
  'allocatedNodeId',
  'allocatedPipeId',
  'zone',
  'coords',
];

function generateNextId(prefix: string, existingMap: Record<string, unknown>): string {
  let n = Object.keys(existingMap).length + 1;
  while (existingMap[`${prefix}-${n}`]) {
    n++;
  }
  return `${prefix}-${n}`;
}

export default function App() {
  useInputMode();
  const [network, setNetwork] = useState<HydraulicNetwork>(() => loadInitialNetwork());
  const networkRef = useRef<HydraulicNetwork>(network);
  networkRef.current = network;
  const [past, setPast] = useState<HydraulicNetwork[]>([]);
  const pastRef = useRef<HydraulicNetwork[]>(past);
  pastRef.current = past;
  const [future, setFuture] = useState<HydraulicNetwork[]>([]);
  const futureRef = useRef<HydraulicNetwork[]>(future);
  futureRef.current = future;
  const [isDirty, setIsDirty] = useState(false);

  const [simResult, setSimResult] = useState<SimulationResult | null>(null);
  const [baseSummary, setBaseSummary] = useState<SimulationSummary | null>(null);
  const [timestepIndex, setTimestepIndex] = useState(0);
  const [isPlayingEps, setIsPlayingEps] = useState(false);
  const [playSpeed, setPlaySpeed] = useState<1 | 2 | 5>(1);

  const [lang, setLang] = useState<'id' | 'en'>(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY);
      return saved === 'en' ? 'en' : 'id';
    } catch {
      return 'id';
    }
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'true';
    } catch {
      return false;
    }
  });

  // Map & Symbology states
  const [basemap, setBasemap] = useState<BasemapStyle>(() => {
    try {
      const saved = localStorage.getItem(BASEMAP_STORAGE_KEY) as BasemapStyle | null;
      if (saved && VALID_BASEMAP_STYLES.has(saved)) {
        if (saved === 'carto-light' || saved === 'carto-dark') {
          return darkMode ? 'carto-dark' : 'carto-light';
        }
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return darkMode ? 'carto-dark' : 'carto-light';
  });
  const [basemapVisible, setBasemapVisible] = useState(true);
  const [activeTool, setActiveTool] = useState<MapTool>('select');
  const [areaSelectionMode, setAreaSelectionMode] = useState<AreaSelectionMode>('rectangle');
  const [traceMode, setTraceMode] = useState<TraceMode>('boundary');
  const [linkEditMode, setLinkEditMode] = useState<LinkEditMode | null>(null);
  const [connectingCustomerId, setConnectingCustomerId] = useState<string | null>(null);
  const [defaultPipeDiameter, setDefaultPipeDiameter] = useState<number>(() =>
    getUnitConversion(network.options.flowUnits).isSI ? 200 : 8
  );
  const [defaultPipeRoughness, setDefaultPipeRoughness] = useState<number>(() =>
    network.options.headlossFormula === 'H-W'
      ? 130
      : network.options.headlossFormula === 'C-M'
        ? 0.013
        : 0.1
  );
  const prevUnitIsSIRef = useRef<boolean>(getUnitConversion(network.options.flowUnits).isSI);
  const prevHeadlossFormulaRef = useRef<string>(network.options.headlossFormula);
  useEffect(() => {
    const isSI = getUnitConversion(network.options.flowUnits).isSI;
    if (prevUnitIsSIRef.current !== isSI) {
      prevUnitIsSIRef.current = isSI;
      setDefaultPipeDiameter(isSI ? 200 : 8);
    }
    const formula = network.options.headlossFormula;
    if (prevHeadlossFormulaRef.current !== formula) {
      prevHeadlossFormulaRef.current = formula;
      setDefaultPipeRoughness(formula === 'H-W' ? 130 : formula === 'C-M' ? 0.013 : 0.1);
    }
  }, [network.options.flowUnits, network.options.headlossFormula]);
  const [selectedAssets, setSelectedAssets] = useState<AssetSelectionItem[]>([]);
  useEffect(() => {
    if (!connectingCustomerId) return;
    if (
      activeTool !== 'select' ||
      linkEditMode !== null ||
      !network.customerPoints?.[connectingCustomerId] ||
      selectedAssets.length !== 1 ||
      selectedAssets[0]?.kind !== 'customer' ||
      selectedAssets[0]?.id !== connectingCustomerId
    ) {
      setConnectingCustomerId(null);
    }
  }, [connectingCustomerId, activeTool, linkEditMode, network.customerPoints, selectedAssets]);
  const [nodeColorBy, setNodeColorBy] = useState<NodeColorBy>('pressure');
  const [nodeRangeMode, setNodeRangeMode] = useState<SymbologyRangeMode>('pretty');
  const [nodeRamp, setNodeRamp] = useState<ColorRampId>('yl-gn-bu');
  const [nodeClasses, setNodeClasses] = useState<number>(5);
  const [nodePaletteMode, setNodePaletteMode] = useState<SymbologyPaletteMode>('continuous');
  const [nodeReversed, setNodeReversed] = useState<boolean>(false);
  const [nodeManualBreaks, setNodeManualBreaks] = useState<number[]>([]);
  const [nodeManualColors, setNodeManualColors] = useState<string[]>([]);
  const [nodeSizeMode, setNodeSizeMode] = useState<NodeSizeMode>('1-20');
  const [linkColorBy, setLinkColorBy] = useState<LinkColorBy>('flow');
  const [linkRangeMode, setLinkRangeMode] = useState<SymbologyRangeMode>('quantile');
  const [linkRamp, setLinkRamp] = useState<ColorRampId>('ice-teal');
  const [linkClasses, setLinkClasses] = useState<number>(5);
  const [linkPaletteMode, setLinkPaletteMode] = useState<SymbologyPaletteMode>('continuous');
  const [linkReversed, setLinkReversed] = useState<boolean>(false);
  const [linkManualBreaks, setLinkManualBreaks] = useState<number[]>([]);
  const [linkManualColors, setLinkManualColors] = useState<string[]>([]);
  const [nodeLabelBy, setNodeLabelBy] = useState<NodeLabelBy>('pressure');
  const [linkLabelBy, setLinkLabelBy] = useState<LinkLabelBy>('flow');
  const [defaultNodeColor, setDefaultNodeColor] = useState('#38bdf8');
  const [defaultLinkColor, setDefaultLinkColor] = useState('#0c4a6e');
  const [symScaleScope, setSymScaleScope] = useState<SymbologyScaleScope>('current-step');
  const [savedThemes, setSavedThemes] = useState<SymbologyTheme[]>(() => {
    try {
      const raw = localStorage.getItem(SYMBOLOGY_THEMES_KEY);
      if (!raw) return [];
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (item): item is SymbologyTheme =>
          typeof item === 'object' &&
          item !== null &&
          typeof (item as SymbologyTheme).id === 'string' &&
          typeof (item as SymbologyTheme).name === 'string'
      );
    } catch {
      return [];
    }
  });
  const [activeThemeId, setActiveThemeId] = useState<string>('new-theme');
  const [showZones, setShowZones] = useState(false);
  const [zoneColorBy, setZoneColorBy] = useState<ZoneColorBy>('label');
  const [zonePalette, setZonePalette] = useState<ZonePaletteId>('spectrum-10');
  const [zoneLabelBy, setZoneLabelBy] = useState<ZoneLabelBy>('none');
  const [defaultZoneColor, setDefaultZoneColor] = useState<string>('#8b5cf6');
  const [showCustomerPoints, setShowCustomerPoints] = useState(true);
  const [showMapLabels, setShowMapLabels] = useState(true);
  const [showFlowArrows, setShowFlowArrows] = useState(true);
  const [showMapLegends, setShowMapLegends] = useState(false);
  const [gisOverlay, setGisOverlay] = useState<GeoJSON.FeatureCollection | null>(null);
  const [gisOverlayRaw, setGisOverlayRaw] = useState<string | undefined>(undefined);
  const [customMapLayers, setCustomMapLayers] = useState<CustomMapLayer[]>([]);
  const [elevationSource, setElevationSource] = useState<ElevationSourceId>('srtm-regional');
  const [visibleDemSourceIds, setVisibleDemSourceIds] = useState<ElevationSourceId[]>(() =>
    restoreAllDemSourceIds()
  );
  const [autoSrtmElevation, setAutoSrtmElevation] = useState<boolean>(true);
  const [datumOffsetM, setDatumOffsetM] = useState<number>(0);
  const [userDem, setUserDem] = useState<UserDemLayerConfig | null>(null);
  const [displayLengthUnit, setDisplayLengthUnit] = useState<ElevationUnit>(() => {
    try {
      const saved = localStorage.getItem(DISPLAY_UNIT_STORAGE_KEY);
      if (saved === 'm' || saved === 'ft') return saved;
    } catch {
      // ignore storage errors
    }
    return getUnitConversion(network.options.flowUnits).isSI ? 'm' : 'ft';
  });
  const handleToggleDisplayLengthUnit = useCallback(() => {
    setDisplayLengthUnit((prev) => (prev === 'm' ? 'ft' : 'm'));
  }, []);
  const [sensorObservations, setSensorObservations] = useState<SensorObservation[]>([]);
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    bounds?: [[number, number], [number, number]];
    ts: number;
  } | null>(null);
  const [currentViewport, setCurrentViewport] = useState<{
    lat: number;
    lng: number;
    zoom: number;
  }>({ lat: -2.5, lng: 118.0, zoom: 5 });

  // Panels visibility & active tabs
  const [leftPanelOpen, setLeftPanelOpen] = useState(false);
  const [leftTab, setLeftTab] = useState<LeftActivityTab>('map');
  const [reviewRefreshNonce, setReviewRefreshNonce] = useState(0);
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [isXlDesktop, setIsXlDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1280 : true
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 1280px)');
    const sync = () => setIsXlDesktop(mq.matches);
    sync();
    mq.addEventListener?.('change', sync);
    return () => mq.removeEventListener?.('change', sync);
  }, []);
  const [rightTab, setRightTab] = useState<'asset' | 'map'>('asset');
  const [bottomPanelOpen, setBottomPanelOpen] = useState(false);
  const [bottomTab, setBottomTab] = useState<BottomPanelTab>('tables');
  const [boqSettings, setBoqSettings] = useState<BoqSettings>(() => loadBoqSettings());
  const [iwaSettings, setIwaSettings] = useState<IwaBalanceSettings>(() => loadIwaSettings());
  const [spamCriteria, setSpamCriteria] = useState<SpamAuditCriteria>(() =>
    createDefaultSpamCriteria()
  );
  const [tableCatRequest, setTableCatRequest] = useState<{
    cat: 'pipes';
    nonce: number;
  } | null>(null);
  const [heatmapConfig, setHeatmapConfig] = useState<HeatmapConfig>(() =>
    createDefaultHeatmapConfig()
  );
  const [scenarioDeltaReport, setScenarioDeltaReport] =
    useState<ScenarioDeltaReport | null>(null);
  const [isComparingScenarioId, setIsComparingScenarioId] = useState<string | null>(null);
  const [isAutoCalibrating, setIsAutoCalibrating] = useState(false);
  const [autoCalResult, setAutoCalResult] = useState<AutoCalibrationResult | null>(null);
  const [isRunningCriticalBatch, setIsRunningCriticalBatch] = useState(false);
  const [criticalBatchResults, setCriticalBatchResults] = useState<CriticalBatchResult[] | null>(null);
  const [scadaConfig, setScadaConfig] = useState<ScadaPollingConfig>(() => loadScadaConfig());
  const [scadaTagMappings, setScadaTagMappings] = useState<ScadaTagMapping[]>(() =>
    loadScadaTagMappings()
  );
  const [scadaPollingActive, setScadaPollingActive] = useState(false);
  const [scadaFetching, setScadaFetching] = useState(false);
  const [scadaLastSync, setScadaLastSync] = useState<string | null>(null);
  const [scadaError, setScadaError] = useState<string | null>(null);
  const [scadaLastCount, setScadaLastCount] = useState<number>(0);
  // Session-only MQTT credentials: intentionally never persisted to localStorage.
  const [scadaMqttCredentials, setScadaMqttCredentials] = useState<{
    username: string;
    password: string;
  }>({ username: '', password: '' });
  const scadaWsRef = useRef<ScadaWsClientHandle | null>(null);
  const scadaSimTickRef = useRef<number>(0);
  const scadaTagMappingsRef = useRef<ScadaTagMapping[]>(scadaTagMappings);
  scadaTagMappingsRef.current = scadaTagMappings;
  const scadaSimResultRef = useRef<SimulationResult | null>(simResult);
  scadaSimResultRef.current = simResult;
  const timestepIndexRef = useRef<number>(timestepIndex);
  timestepIndexRef.current = timestepIndex;
  // Tahap 14: SCADA Incident Recorder & IndexedDB Time-Travel Replay
  const [scadaRecordingActive, setScadaRecordingActive] = useState(false);
  const [scadaRecordingSession, setScadaRecordingSession] = useState<ScadaIncidentSession | null>(null);
  const [scadaSavedReplaySessions, setScadaSavedReplaySessions] = useState<ScadaIncidentSession[]>([]);
  const [activeReplaySessionId, setActiveReplaySessionId] = useState<string | null>(null);
  const [replayFrameIndex, setReplayFrameIndex] = useState<number>(0);
  const [isPlayingReplay, setIsPlayingReplay] = useState(false);
  const [replaySpeed, setReplaySpeed] = useState<1 | 2 | 4>(1);
  const scadaRecordingRef = useRef<ScadaIncidentSession | null>(null);
  scadaRecordingRef.current = scadaRecordingSession;
  const [srVisibleColumns, setSrVisibleColumns] = useState<SrColumnKey[]>(COMPACT_SR_COLUMNS);

  // Initial branded loading splash (can be skipped via ?autostart=1)
  const isAutostartSkip = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);
  const [showBootSplash, setShowBootSplash] = useState<boolean>(() => !isAutostartSkip);
  const handleBootSplashComplete = useCallback(() => {
    setShowBootSplash(false);
  }, []);

  // Modals & Detail state
  // Show WelcomeModal immediately after loading if no project work exists yet;
  // otherwise resume directly into the active project workspace.
  const [welcomeOpen, setWelcomeOpen] = useState<boolean>(() =>
    shouldShowWelcomeOnStartup(network, isAutostartSkip)
  );
  const [simSettingsOpen, setSimSettingsOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [mapPrintOpen, setMapPrintOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [pwaInstallModalOpen, setPwaInstallModalOpen] = useState(false);
  const {
    isInstallable: isPwaInstallable,
    isInstalled: isPwaInstalled,
    isIOS: isPwaIOS,
    install: triggerPwaInstall,
  } = usePWAInstall();
  const [georefOpen, setGeorefOpen] = useState(false);
  const [exportGeoJsonOpen, setExportGeoJsonOpen] = useState(false);
  const [operationalModalTab, setOperationalModalTab] = useState<OperationalTab | null>(null);
  const [projectsModalOpen, setProjectsModalOpen] = useState(false);
  const [customerWizardOpen, setCustomerWizardOpen] = useState(false);
  const [zoneImportOpen, setZoneImportOpen] = useState(false);
  const [customerAllocOpen, setCustomerAllocOpen] = useState(false);
  const [modelBuilderOpen, setModelBuilderOpen] = useState(false);
  const [helpIndopanetOpen, setHelpIndopanetOpen] = useState(false);
  const [donateModalOpen, setDonateModalOpen] = useState(false);
  const [feedbackModalOpen, setFeedbackModalOpen] = useState(false);
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [elevationProfileLinkIds, setElevationProfileLinkIds] = useState<string[]>([]);
  const [elevationProfileScrubPoint, setElevationProfileScrubPoint] =
    useState<ProfileSamplePoint | null>(null);
  const [elevationProfilePeakPoint, setElevationProfilePeakPoint] =
    useState<ProfileSamplePoint | null>(null);
  const isDesktopRuntime = useMemo(() => isDesktopAppRuntime(), []);
  const [aiAgentOpen, setAiAgentOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<DetailModalTarget | null>(null);

  // Opt-In Cloud Collaboration State (100% dormant in local-first mode)
  const [cloudCollabOpen, setCloudCollabOpen] = useState(false);
  const [cloudUser, setCloudUser] = useState<FirebaseUser | null>(null);
  const [cloudAuthBusy, setCloudAuthBusy] = useState(false);
  const [cloudSyncBusy, setCloudSyncBusy] = useState(false);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudProjectId, setCloudProjectId] = useState<string | null>(null);
  const [cloudProjectName, setCloudProjectName] = useState<string>('');
  const [cloudProjectDescription, setCloudProjectDescription] = useState<string>('');
  const [cloudProjectTeamCount, setCloudProjectTeamCount] = useState<number | undefined>(undefined);
  const [cloudRole, setCloudRole] = useState<CollabRole>('owner');
  const [cloudIsMember, setCloudIsMember] = useState(false);
  const [cloudIsPublic, setCloudIsPublic] = useState(false);
  const [cloudAutoSync, setCloudAutoSync] = useState(true);
  const [cloudLiveCursor, setCloudLiveCursor] = useState(false);
  const [cloudLastSynced, setCloudLastSynced] = useState<string | null>(null);
  const [cloudSyncState, setCloudSyncState] = useState<CloudSyncState>('idle');
  const [cloudPendingPatches, setCloudPendingPatches] = useState<
    Array<{ ops: CollabPatchOp[]; baseVersion: number }>
  >([]);
  const [cloudExtrasNotice, setCloudExtrasNotice] = useState<string | null>(null);
  const [cloudOwnedProjects, setCloudOwnedProjects] = useState<CloudProjectSummary[]>([]);
  const [cloudJoinedProjects, setCloudJoinedProjects] = useState<
    Array<{ projectId: string; name: string; role: 'editor' | 'viewer'; ownerId: string }>
  >([]);
  const [cloudMembers, setCloudMembers] = useState<CollabMemberRecord[]>([]);
  const [cloudMembersLoadedFor, setCloudMembersLoadedFor] = useState<string | null>(null);
  const [cloudConnectedUsers, setCloudConnectedUsers] = useState<CollabConnectedUser[]>([]);
  const [cloudPresences, setCloudPresences] = useState<RemotePresence[]>([]);
  const [cloudComments, setCloudComments] = useState<SpatialComment[]>([]);
  const [cloudActivityEntries, setCloudActivityEntries] = useState<CollabActivityEntry[]>([]);
  const [cloudRevisions, setCloudRevisions] = useState<ProjectRevisionMeta[]>([]);
  const [cloudConflicts, setCloudConflicts] = useState<CollabConflict[]>([]);
  const [cloudModalTab, setCloudModalTab] = useState<CollabTab>('status');
  const [cloudFocusedCommentId, setCloudFocusedCommentId] = useState<string | null>(null);
  const [cloudPendingJoinId, setCloudPendingJoinId] = useState<string | null>(null);
  const cloudAuthInitRef = useRef(false);
  const cloudBaseNetworkRef = useRef<HydraulicNetwork | null>(null);
  const cloudVersionRef = useRef(0);
  const cloudApplyingRemoteRef = useRef(false);
  const cloudRemoteFlagTimerRef = useRef<number | null>(null);
  const cloudSeenPatchIdsRef = useRef<Set<string>>(new Set());
  const cloudLastPresenceAtRef = useRef(0);
  const cloudSyncTimerRef = useRef<number | null>(null);
  const cloudPendingPatchesRef = useRef<Array<{ ops: CollabPatchOp[]; baseVersion: number }>>([]);
  const cloudFlushingPendingRef = useRef(false);
  const cloudBackfilledTeamCountRef = useRef<string | null>(null);

  useEffect(() => {
    cloudPendingPatchesRef.current = cloudPendingPatches;
  }, [cloudPendingPatches]);

  // Detect optional ?cloudProject=<id> share link without forcing login or breaking offline boot
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sharedId = parseCloudProjectIdFromSearch(window.location.search);
    if (!sharedId) return;
    setCloudPendingJoinId(sharedId);
    setCloudModalTab('projects');
    setWelcomeOpen(false);
    setCloudCollabOpen(true);
  }, []);

  // Async simulation & Criticality states
  const [isSimulating, setIsSimulating] = useState(false);
  const [simProgressPct, setSimProgressPct] = useState(0);
  const [simProgressLabel, setSimProgressLabel] = useState('');
  const simAbortRef = useRef<AbortController | null>(null);
  const userTouchedModelRef = useRef(false);
  const [highlightedCriticality, setHighlightedCriticality] =
    useState<ValveCriticalityResult | null>(null);

  // Scripts & Scenarios
  const [scriptCode, setScriptCode] = useState<string>(INDOPANET_EXAMPLE_SCRIPTS[1].code);
  const [scriptOutput, setScriptOutput] = useState<ScriptExecutionResult | null>(null);
  const [scriptModalOpen, setScriptModalOpen] = useState(false);
  const [demandsModalOpen, setDemandsModalOpen] = useState(false);
  const [activeScriptTitle, setActiveScriptTitle] = useState<string | null>(null);
  const [scenariosEnabled, setScenariosEnabled] = useState(false);
  const [scenarios, setScenarios] = useState<ScenarioRecord[]>([]);
  const [activeScenarioId, setActiveScenarioId] = useState<string | null>(null);

  // 100% Local Disk File & Drafts Persistence (Zero Cloud)
  const [localProjects, setLocalProjects] = useState<LocalProjectRecord[]>(() =>
    loadLocalRecentProjects()
  );
  const [activeLocalFileName, setActiveLocalFileName] = useState<string | null>(null);
  const activeFileHandleRef = useRef<LocalFileHandle | null>(null);
  const fallbackFileInputRef = useRef<HTMLInputElement | null>(null);
  const calibrationSensorRef = useRef<HTMLInputElement | null>(null);
  const datumSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moveNodeDemTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isFetchingDem, setIsFetchingDem] = useState(false);

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const lastToastRef = useRef<{ msg: string; ts: number } | null>(null);

  useEffect(() => {
    return () => {
      if (moveNodeDemTimerRef.current) clearTimeout(moveNodeDemTimerRef.current);
      if (datumSyncTimerRef.current) clearTimeout(datumSyncTimerRef.current);
    };
  }, []);

  // Persist user UI preferences locally & keep <html lang> synchronized
  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    try {
      localStorage.setItem(BASEMAP_STORAGE_KEY, basemap);
    } catch {
      // ignore
    }
  }, [basemap]);

  useEffect(() => {
    try {
      localStorage.setItem(DISPLAY_UNIT_STORAGE_KEY, displayLengthUnit);
    } catch {
      // ignore
    }
  }, [displayLengthUnit]);

  useEffect(() => {
    let idleId: number | null = null;
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    const writeAutosave = () => {
      try {
        const nodeCount = Object.keys(network.nodes).length;
        if (nodeCount > 3500) return;
        const payload =
          network.coordinateBounds?.rawProjectedCoords && nodeCount > 500
            ? {
                ...network,
                coordinateBounds: {
                  ...network.coordinateBounds,
                  rawProjectedCoords: undefined,
                },
              }
            : network;
        localStorage.setItem(AUTOSAVE_NETWORK_KEY, JSON.stringify(payload));
      } catch {
        // ignore quota errors
      }
    };
    const timer = setTimeout(() => {
      if (typeof win.requestIdleCallback === 'function') {
        idleId = win.requestIdleCallback(writeAutosave, { timeout: 1000 });
      } else {
        writeAutosave();
      }
    }, 1200);
    const flushAutosaveNow = () => {
      const current = networkRef.current;
      try {
        const nodeCount = Object.keys(current.nodes).length;
        if (nodeCount > 3500) return;
        const payload =
          current.coordinateBounds?.rawProjectedCoords && nodeCount > 500
            ? {
                ...current,
                coordinateBounds: {
                  ...current.coordinateBounds,
                  rawProjectedCoords: undefined,
                },
              }
            : current;
        localStorage.setItem(AUTOSAVE_NETWORK_KEY, JSON.stringify(payload));
      } catch {
        // ignore quota errors
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushAutosaveNow();
    };
    window.addEventListener('beforeunload', flushAutosaveNow);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      clearTimeout(timer);
      if (idleId !== null && typeof win.cancelIdleCallback === 'function') {
        win.cancelIdleCallback(idleId);
      }
      window.removeEventListener('beforeunload', flushAutosaveNow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [network]);

  useEffect(() => {
    const activeNodes = Object.values(network.nodes).filter((n) => n.enabled !== false);
    const hasSource = activeNodes.some((n) => n.type === 'reservoir' || n.type === 'tank');
    if (activeNodes.length === 0 || !hasSource) return;

    const ctrl = new AbortController();
    runHydraulicSimulationAsync(network, { signal: ctrl.signal, lang })
      .then((res) => {
        if (!ctrl.signal.aborted && !userTouchedModelRef.current) {
          setSimResult(res);
          setBaseSummary(res.summary);
        }
      })
      .catch(() => {
        // Ignore silent startup cancellation
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 1024) {
        setRightPanelOpen(false);
        setLeftPanelOpen(false);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, String(darkMode));
    } catch {
      // ignore
    }
    setBasemap((prev) => {
      if (prev === 'carto-light' || prev === 'carto-dark') {
        return darkMode ? 'carto-dark' : 'carto-light';
      }
      return prev;
    });
  }, [darkMode]);

  const showToast = useCallback((msg: string) => {
    const trimmed = msg.trim();
    if (!trimmed) return;
    const now = Date.now();
    if (
      lastToastRef.current &&
      lastToastRef.current.msg === trimmed &&
      now - lastToastRef.current.ts < 450
    ) {
      return;
    }
    lastToastRef.current = { msg: trimmed, ts: now };
    const tone = classifyNotificationTone(trimmed);
    const item: NotificationItem = {
      id: `ntf_${now}_${Math.random().toString(36).slice(2, 7)}`,
      message: trimmed,
      tone,
      createdAt: now,
      durationMs: getNotificationDurationMs(tone),
    };
    setNotifications((prev) => [...prev.slice(-2), item]);
  }, []);

  const handleDismissNotification = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // EPS playback timer
  useEffect(() => {
    if (!isPlayingEps || !simResult || simResult.timesteps.length <= 1) return;
    const intervalMs = playSpeed === 5 ? 200 : playSpeed === 2 ? 450 : 900;
    const timer = setInterval(() => {
      setTimestepIndex((prev) => (prev + 1) % simResult.timesteps.length);
    }, intervalMs);
    return () => clearInterval(timer);
  }, [isPlayingEps, playSpeed, simResult]);

  // Network mutation helper with Undo/Redo history (ref-backed to avoid nested setState updaters)
  const resetHistory = useCallback(() => {
    pastRef.current = [];
    futureRef.current = [];
    setPast([]);
    setFuture([]);
  }, []);

  const commitNetwork = useCallback((updater: (prev: HydraulicNetwork) => HydraulicNetwork) => {
    userTouchedModelRef.current = true;
    const prev = networkRef.current;
    const next = updater(prev);
    if (next === prev) return;
    const nextPast = [...pastRef.current.slice(-39), prev];
    pastRef.current = nextPast;
    futureRef.current = [];
    networkRef.current = next;
    setPast(nextPast);
    setFuture([]);
    setNetwork(next);
    setIsDirty(true);
  }, []);

  const handleUndo = useCallback(() => {
    userTouchedModelRef.current = true;
    const p = pastRef.current;
    if (p.length === 0) return;
    const previous = p[p.length - 1];
    const curr = networkRef.current;
    const nextPast = p.slice(0, -1);
    const nextFuture = [curr, ...futureRef.current];
    pastRef.current = nextPast;
    futureRef.current = nextFuture;
    networkRef.current = previous;
    setPast(nextPast);
    setFuture(nextFuture);
    setNetwork(previous);
    setIsDirty(true);
  }, []);

  const handleRedo = useCallback(() => {
    userTouchedModelRef.current = true;
    const f = futureRef.current;
    if (f.length === 0) return;
    const next = f[0];
    const curr = networkRef.current;
    const nextPast = [...pastRef.current, curr];
    const nextFuture = f.slice(1);
    pastRef.current = nextPast;
    futureRef.current = nextFuture;
    networkRef.current = next;
    setPast(nextPast);
    setFuture(nextFuture);
    setNetwork(next);
    setIsDirty(true);
  }, []);

  const handleSelectAssets = useCallback(
    (items: AssetSelectionItem[], opts?: { keepTab?: boolean }) => {
      setSelectedAssets(items);
      if (items.length > 0 && !opts?.keepTab) {
        setRightTab('asset');
      }
    },
    []
  );

  const handleFocusAsset = useCallback(
    (kind: 'node' | 'link' | 'customer', id: string) => {
      handleSelectAssets([{ kind, id }]);
      if (kind === 'node') {
        const n = network.nodes[id];
        if (n) setFocusTarget({ lat: n.lat, lng: n.lng, zoom: 17, ts: Date.now() });
      } else if (kind === 'link') {
        const l = network.links[id];
        const n1 = l ? network.nodes[l.fromNode] : undefined;
        const n2 = l ? network.nodes[l.toNode] : undefined;
        if (n1 && n2) {
          setFocusTarget({
            lat: (n1.lat + n2.lat) / 2,
            lng: (n1.lng + n2.lng) / 2,
            zoom: 17,
            ts: Date.now(),
          });
        }
      } else if (kind === 'customer') {
        const cp = network.customerPoints?.[id];
        if (cp) setFocusTarget({ lat: cp.lat, lng: cp.lng, zoom: 17, ts: Date.now() });
      }
      setRightTab('asset');
      if (window.innerWidth >= 768) setRightPanelOpen(true);
    },
    [network.nodes, network.links, network.customerPoints, handleSelectAssets]
  );

  const handleAddMapLabel = useCallback(
    (input: AddMapLabelInput) => {
      commitNetwork((prev) => addMapLabel(prev, input));
    },
    [commitNetwork]
  );

  const handleUpdateMapLabel = useCallback(
    (id: string, patch: UpdateMapLabelPatch) => {
      commitNetwork((prev) => updateMapLabel(prev, id, patch));
    },
    [commitNetwork]
  );

  const handleMoveMapLabel = useCallback(
    (id: string, lat: number, lng: number) => {
      commitNetwork((prev) => moveMapLabel(prev, id, lat, lng));
    },
    [commitNetwork]
  );

  const handleRemoveMapLabel = useCallback(
    (id: string) => {
      commitNetwork((prev) => removeMapLabel(prev, id));
    },
    [commitNetwork]
  );

  const handleZoomToCoords = useCallback((lat: number, lng: number, zoom = 17) => {
    setFocusTarget({ lat, lng, zoom, ts: Date.now() });
  }, []);

  const handleOpenGraphForAsset = useCallback(
    (kind: 'node' | 'link', id: string) => {
      handleSelectAssets([{ kind, id }]);
      setBottomTab('timeseries');
      setBottomPanelOpen(true);
    },
    [handleSelectAssets]
  );

  const handleRunSimulation = useCallback(
    async (openModal = true, overrideNetwork?: HydraulicNetwork) => {
      const targetNetwork = overrideNetwork ?? network;
      const shouldOpenModal = typeof openModal === 'boolean' ? openModal : true;
      userTouchedModelRef.current = true;
      simAbortRef.current?.abort();
      const ctrl = new AbortController();
      simAbortRef.current = ctrl;
      setIsSimulating(true);
      setSimProgressPct(8);
      setSimProgressLabel(lang === 'en' ? 'Preparing EPANET 2.2 WASM...' : 'Menyiapkan EPANET 2.2 WASM...');

      try {
        const res = await runHydraulicSimulationAsync(targetNetwork, {
          signal: ctrl.signal,
          lang,
          onProgress: (pct, label) => {
            setSimProgressPct(pct);
            setSimProgressLabel(label);
          },
        });
        setSimResult(res);
        if (!activeScenarioId) {
          setBaseSummary(res.summary);
        }
        setTimestepIndex(0);
        setIsPlayingEps(false);
        setNotifications((prev) => prev.filter((n) => n.tone !== 'error'));
        if (shouldOpenModal) setReportModalOpen(true);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          showToast(lang === 'en' ? 'Simulation aborted by user.' : 'Simulasi dihentikan oleh pengguna.');
        } else {
          const errMessage =
            err instanceof Error
              ? err.message
              : lang === 'en'
                ? 'Simulation failed to run.'
                : 'Simulasi gagal dijalankan.';
          const rawRpt =
            err instanceof EpanetSimulationError && err.reportText
              ? err.reportText
              : errMessage;
          const diag = analyzeEpanetReport(rawRpt, [], targetNetwork, lang);
          const failedResult: SimulationResult = {
            timesteps: [],
            summary: {
              minPressure: 0,
              minPressureNodeId: '-',
              maxPressure: 0,
              maxPressureNodeId: '-',
              maxVelocity: 0,
              maxVelocityLinkId: '-',
              totalDemandPeak: 0,
              totalPumpEnergyKwh: 0,
              dailyEnergyCost: 0,
              negativePressureNodes: [],
              convergedAllSteps: false,
            },
            warnings: diag.warnings.length > 0 ? diag.warnings : [errMessage],
            diagnostics: diag.diagnostics,
            computeTimeMs: 0,
            engineUsed: 'epanet-wasm',
            hasErrors: true,
            reportText: rawRpt,
          };
          setSimResult(failedResult);
          showToast(errMessage);
          if (openModal) setReportModalOpen(true);
        }
      } finally {
        if (simAbortRef.current === ctrl) {
          simAbortRef.current = null;
          setIsSimulating(false);
        }
      }
    },
    [network, activeScenarioId, lang, showToast]
  );

  const handleStopSimulation = useCallback(() => {
    simAbortRef.current?.abort();
    setIsSimulating(false);
    setSimProgressPct(0);
    setSimProgressLabel('');
  }, []);

  const handleDeleteSelected = useCallback(() => {
    if (selectedAssets.length === 0) return;
    const outcome = deleteAssetsFromNetwork(network, selectedAssets);
    commitNetwork(() => outcome.network);
    setSelectedAssets([]);
    setElevationProfileLinkIds((prev) => {
      const remaining = prev.filter((id) => Boolean(outcome.network.links[id]));
      if (remaining.length === 0 && prev.length > 0) {
        setElevationProfileScrubPoint(null);
        setElevationProfilePeakPoint(null);
      }
      return remaining;
    });
    if (outcome.disconnectedCustomerCount > 0) {
      showToast(
        lang === 'en'
          ? `${selectedAssets.length} asset(s) deleted. ${outcome.disconnectedCustomerCount} customer point(s) disconnected (kept on map).`
          : `${selectedAssets.length} aset dihapus. ${outcome.disconnectedCustomerCount} titik pelanggan diputus sambungannya (tetap tersimpan).`
      );
    } else {
      showToast(
        lang === 'en'
          ? `${selectedAssets.length} asset(s) deleted.`
          : `${selectedAssets.length} aset dihapus.`
      );
    }
  }, [network, selectedAssets, commitNetwork, lang, showToast]);

  // Keyboard shortcuts (1, M, B, 2-8, Ctrl+K, Ctrl+Z/Y, Delete, F5)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchModalOpen((v) => !v);
        return;
      }
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable ||
          Boolean(target.closest('[contenteditable="true"], [role="textbox"]')))
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }
      if (e.key === 'F5') {
        e.preventDefault();
        handleRunSimulation(true);
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedAssets.length > 0) {
        e.preventDefault();
        handleDeleteSelected();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) {
        return;
      }

      const keyMap: Record<string, MapTool> = {
        '1': 'select',
        m: 'select-area',
        b: 'trace',
        '2': 'junction',
        '3': 'reservoir',
        '4': 'tank',
        '5': 'pipe',
        '6': 'pump',
        '7': 'valve',
        '8': 'customer-point',
      };
      const mapped = keyMap[e.key.toLowerCase()];
      if (mapped) setActiveTool(mapped);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleUndo, handleRedo, handleRunSimulation, handleDeleteSelected, selectedAssets.length]);

  const isSchematicMode = Boolean(network.coordinateBounds?.isSchematic && basemap === 'cad-grid');

  // CRUD handlers with NKRI Indonesia Bounds Validation & Auto-SRTM Elevation
  const handleCreateNode = useCallback(
    (
      type: 'junction' | 'reservoir' | 'tank',
      lat: number,
      lng: number,
      options?: { select?: boolean; silent?: boolean }
    ): string | null => {
      if (!isSchematicMode && !isWithinIndonesiaBounds(lat, lng)) {
        showToast(
          lang === 'en'
            ? 'Coordinates are outside Indonesia (NKRI: 94.5°–141.5° E, -11.5°–6.5° S).'
            : 'Koordinat di luar wilayah Indonesia (NKRI: 94.5°–141.5° BT, -11.5°–6.5° LS).'
        );
        return null;
      }

      const curNet = networkRef.current;
      const prefix = type === 'junction' ? 'J' : type === 'reservoir' ? 'R' : 'T';
      const newId = generateNextId(prefix, curNet.nodes);
      const firstNodeElev = Object.values(curNet.nodes)[0]?.elevation ?? 100;
      const conv = getUnitConversion(curNet.options.flowUnits);
      const srtmElevM =
        autoSrtmElevation && isWithinIndonesiaBounds(lat, lng)
          ? sampleActiveDemElevationMeters({ lat, lng }, elevationSource, datumOffsetM, userDem)
              .elevationM
          : null;
      const baseElev =
        srtmElevM !== null ? Math.round(srtmElevM * conv.mToLength * 10) / 10 : firstNodeElev;

      const newNode: NetworkNode =
        type === 'junction'
          ? {
              id: newId,
              type: 'junction',
              lat,
              lng,
              elevation: baseElev,
              baseDemand: 5,
            }
          : type === 'reservoir'
            ? {
                id: newId,
                type: 'reservoir',
                lat,
                lng,
                elevation: srtmElevM !== null ? baseElev : firstNodeElev + 20,
                head:
                  srtmElevM !== null
                    ? Math.round((baseElev + 25) * 10) / 10
                    : Math.round((firstNodeElev + 35) * 10) / 10,
              }
            : {
                id: newId,
                type: 'tank',
                lat,
                lng,
                elevation: srtmElevM !== null ? baseElev : firstNodeElev + 15,
                initLevel: 3,
                minLevel: 1,
                maxLevel: 6,
                diameter: 12,
                minVolume: 0,
                mixingModel: 'MIXED',
              };

      commitNetwork((prev) => ({
        ...prev,
        nodes: { ...prev.nodes, [newId]: newNode },
      }));
      if (options?.select !== false) {
        handleSelectAssets([{ kind: 'node', id: newId }]);
      }
      if (!options?.silent) {
        showToast(
          lang === 'en'
            ? `${type.toUpperCase()} ${newId} added${srtmElevM !== null ? ` (DEM ${baseElev} ${conv.lengthLabel})` : ''}.`
            : `${type.toUpperCase()} ${newId} ditambahkan${srtmElevM !== null ? ` (DEM ${baseElev} ${conv.lengthLabel})` : ''}.`
        );
      }

      // Optional Copernicus online refinement when enabled & reachable
      if (
        autoSrtmElevation &&
        elevationSource === 'copernicus-open-meteo' &&
        isWithinIndonesiaBounds(lat, lng)
      ) {
        fetchBatchElevationsMeters([{ lat, lng }], elevationSource, datumOffsetM)
          .then(([refinedM]) => {
            if (!Number.isFinite(refinedM)) return;
            const refinedUser = Math.round(refinedM * conv.mToLength * 10) / 10;
            setNetwork((prev) => {
              const cur = prev.nodes[newId];
              if (!cur) return prev;
              return {
                ...prev,
                nodes: {
                  ...prev.nodes,
                  [newId]:
                    cur.type === 'reservoir'
                      ? {
                          ...cur,
                          elevation: refinedUser,
                          head: Math.round((refinedUser + 25) * 10) / 10,
                        }
                      : { ...cur, elevation: refinedUser },
                },
              };
            });
          })
          .catch(() => {
            // Keep deterministic SRTM elevation
          });
      }

      return newId;
    },
    [
      isSchematicMode,
      autoSrtmElevation,
      datumOffsetM,
      elevationSource,
      userDem,
      commitNetwork,
      handleSelectAssets,
      lang,
      showToast,
    ]
  );

  const handleCreateCustomerPoint = useCallback(
    (lat: number, lng: number) => {
      if (!isSchematicMode && !isWithinIndonesiaBounds(lat, lng)) {
        showToast(
          lang === 'en'
            ? 'Customer point must be located within Indonesia (NKRI).'
            : 'Titik pelanggan harus berada di wilayah Indonesia (NKRI).'
        );
        return;
      }

      const curNet = networkRef.current;
      const existing = curNet.customerPoints ?? {};
      const newId = generateNextId('SR', existing);
      const draftCp: CustomerPoint = {
        id: newId,
        label: newId,
        lat,
        lng,
        baseDemand: 0.25,
      };
      commitNetwork((prev) => ({
        ...prev,
        customerPoints: { ...(prev.customerPoints ?? {}), [newId]: draftCp },
      }));
      handleSelectAssets([{ kind: 'customer', id: newId }]);
      if (typeof window !== 'undefined' && window.innerWidth >= 768) {
        setRightPanelOpen(true);
      }
      showToast(
        lang === 'en'
          ? `Customer point ${newId} added. Connect it to a pipe or node from the inspector.`
          : `Titik pelanggan ${newId} ditambahkan. Klik ikon hubung di panel kanan untuk sambungkan ke pipa/node.`
      );
    },
    [isSchematicMode, commitNetwork, handleSelectAssets, lang, showToast]
  );

  const handleMoveNode = useCallback(
    (nodeId: string, lat: number, lng: number) => {
      if (!isSchematicMode && !isWithinIndonesiaBounds(lat, lng)) {
        return;
      }
      userTouchedModelRef.current = true;
      commitNetwork((prev) => {
        const target = prev.nodes[nodeId];
        if (!target) return prev;
        const conv = getUnitConversion(prev.options.flowUnits);
        let nextElev = target.elevation;
        let nextHead = target.type === 'reservoir' ? target.head : undefined;
        if (autoSrtmElevation && !isSchematicMode && isWithinIndonesiaBounds(lat, lng)) {
          const sampled = sampleActiveDemElevationMeters(
            { lat, lng },
            elevationSource,
            datumOffsetM,
            userDem
          ).elevationM;
          if (sampled !== null && Number.isFinite(sampled)) {
            nextElev = Math.round(sampled * conv.mToLength * 10) / 10;
            if (target.type === 'reservoir') {
              const headOffset = Math.max(conv.isSI ? 5 : 16, target.head - target.elevation);
              nextHead = Math.round((nextElev + headOffset) * 10) / 10;
            }
          }
        }
        const nextNodes = {
          ...prev.nodes,
          [nodeId]: {
            ...target,
            lat,
            lng,
            elevation: nextElev,
            ...(target.type === 'reservoir' && nextHead !== undefined ? { head: nextHead } : {}),
          } as NetworkNode,
        };
        const nextLinks = { ...prev.links };
        for (const link of Object.values(prev.links)) {
          if (link.type === 'pipe' && (link.fromNode === nodeId || link.toNode === nodeId)) {
            const n1 = nextNodes[link.fromNode];
            const n2 = nextNodes[link.toNode];
            if (n1 && n2) {
              const distM = calculatePolylineLengthMeters([
                { lat: n1.lat, lng: n1.lng },
                ...link.vertices,
                { lat: n2.lat, lng: n2.lng },
              ]);
              nextLinks[link.id] = {
                ...link,
                length: Math.round(distM * conv.mToLength * 10) / 10,
              };
            }
          }
        }
        return { ...prev, nodes: nextNodes, links: nextLinks };
      });

      if (
        autoSrtmElevation &&
        !isSchematicMode &&
        elevationSource === 'copernicus-open-meteo' &&
        isWithinIndonesiaBounds(lat, lng)
      ) {
        if (moveNodeDemTimerRef.current) clearTimeout(moveNodeDemTimerRef.current);
        moveNodeDemTimerRef.current = setTimeout(() => {
          moveNodeDemTimerRef.current = null;
          fetchBatchElevationsMeters([{ lat, lng }], elevationSource, datumOffsetM, userDem)
            .then(([refinedM]) => {
              if (!Number.isFinite(refinedM)) return;
              setNetwork((prev) => {
                const cur = prev.nodes[nodeId];
                if (!cur) return prev;
                const conv = getUnitConversion(prev.options.flowUnits);
                const refinedUser = Math.round(refinedM * conv.mToLength * 10) / 10;
                if (Math.abs(refinedUser - cur.elevation) < 0.05) return prev;
                if (cur.type === 'reservoir') {
                  const headOffset = Math.max(conv.isSI ? 5 : 16, cur.head - cur.elevation);
                  return {
                    ...prev,
                    nodes: {
                      ...prev.nodes,
                      [nodeId]: {
                        ...cur,
                        elevation: refinedUser,
                        head: Math.round((refinedUser + headOffset) * 10) / 10,
                      },
                    },
                  };
                }
                return {
                  ...prev,
                  nodes: {
                    ...prev.nodes,
                    [nodeId]: { ...cur, elevation: refinedUser },
                  },
                };
              });
            })
            .catch(() => {
              // Keep synchronous fallback already applied
            });
        }, 250);
      }
    },
    [commitNetwork, isSchematicMode, autoSrtmElevation, elevationSource, datumOffsetM, userDem]
  );

  const handleSnapNodeToPipe = useCallback(
    (nodeId: string, targetPipeId: string, lat: number, lng: number) => {
      if (!isSchematicMode && !isWithinIndonesiaBounds(lat, lng)) {
        return;
      }
      userTouchedModelRef.current = true;
      let splitInfo: { newPipeIds: [string, string]; lat: number; lng: number } | null = null;

      commitNetwork((prev) => {
        const conv = getUnitConversion(prev.options.flowUnits);
        let elevationOverride: number | undefined;
        if (autoSrtmElevation && !isSchematicMode && isWithinIndonesiaBounds(lat, lng)) {
          const sampled = sampleActiveDemElevationMeters(
            { lat, lng },
            elevationSource,
            datumOffsetM,
            userDem
          ).elevationM;
          if (sampled !== null && Number.isFinite(sampled)) {
            elevationOverride = Math.round(sampled * conv.mToLength * 10) / 10;
          }
        }
        const res = snapNodeOntoPipe(prev, nodeId, targetPipeId, { lat, lng }, {
          elevationOverride,
        });
        if (!res) return prev;
        splitInfo = { newPipeIds: res.newPipeIds, lat: res.lat, lng: res.lng };
        return res.network;
      });

      if (!splitInfo) {
        handleMoveNode(nodeId, lat, lng);
        return;
      }

      const finalSplit = splitInfo as { newPipeIds: [string, string]; lat: number; lng: number };
      setElevationProfileLinkIds((prevIds) =>
        replaceSplitPipeInProfileIds(prevIds, targetPipeId, finalSplit.newPipeIds)
      );
      handleSelectAssets([{ kind: 'node', id: nodeId }]);
      showToast(
        lang === 'en'
          ? `Node ${nodeId} connected & split ${targetPipeId} → ${finalSplit.newPipeIds[0]}, ${finalSplit.newPipeIds[1]}`
          : `Node ${nodeId} tersambung & membelah ${targetPipeId} → ${finalSplit.newPipeIds[0]}, ${finalSplit.newPipeIds[1]}`
      );

      if (
        autoSrtmElevation &&
        !isSchematicMode &&
        elevationSource === 'copernicus-open-meteo' &&
        isWithinIndonesiaBounds(finalSplit.lat, finalSplit.lng)
      ) {
        fetchBatchElevationsMeters(
          [{ lat: finalSplit.lat, lng: finalSplit.lng }],
          elevationSource,
          datumOffsetM,
          userDem
        )
          .then(([refinedM]) => {
            if (!Number.isFinite(refinedM)) return;
            setNetwork((prev) => {
              const cur = prev.nodes[nodeId];
              if (!cur) return prev;
              const conv = getUnitConversion(prev.options.flowUnits);
              const refinedUser = Math.round(refinedM * conv.mToLength * 10) / 10;
              if (Math.abs(refinedUser - cur.elevation) < 0.05) return prev;
              return {
                ...prev,
                nodes: {
                  ...prev.nodes,
                  [nodeId]:
                    cur.type === 'reservoir'
                      ? {
                          ...cur,
                          elevation: refinedUser,
                          head:
                            Math.round(
                              (refinedUser + Math.max(conv.isSI ? 5 : 16, cur.head - cur.elevation)) *
                                10
                            ) / 10,
                        }
                      : { ...cur, elevation: refinedUser },
                },
              };
            });
          })
          .catch(() => {
            // Keep synchronous DEM elevation already applied
          });
      }
    },
    [
      isSchematicMode,
      commitNetwork,
      autoSrtmElevation,
      elevationSource,
      datumOffsetM,
      userDem,
      handleMoveNode,
      handleSelectAssets,
      showToast,
      lang,
    ]
  );

  const handleMergeNodes = useCallback(
    (sourceNodeId: string, targetNodeId: string) => {
      if (sourceNodeId === targetNodeId) return;
      userTouchedModelRef.current = true;
      let merged = false;
      commitNetwork((prev) => {
        const res = mergeNodeIntoTarget(prev, sourceNodeId, targetNodeId);
        if (!res) return prev;
        merged = true;
        return res.network;
      });
      if (merged) {
        handleSelectAssets([{ kind: 'node', id: targetNodeId }]);
        showToast(
          lang === 'en'
            ? `Node ${sourceNodeId} merged into ${targetNodeId}.`
            : `Node ${sourceNodeId} digabungkan ke ${targetNodeId}.`
        );
      }
    },
    [commitNetwork, handleSelectAssets, showToast, lang]
  );

  const handleCreateLink = useCallback(
    (
      type: 'pipe' | 'pump' | 'valve',
      fromNode: string,
      toNode: string,
      vertices: LatLngPoint[]
    ) => {
      const curNet = networkRef.current;
      const n1 = curNet.nodes[fromNode];
      const n2 = curNet.nodes[toNode];
      if (!n1 || !n2) return;

      const conv = getUnitConversion(curNet.options.flowUnits);
      const distM = calculatePolylineLengthMeters([
        { lat: n1.lat, lng: n1.lng },
        ...vertices,
        { lat: n2.lat, lng: n2.lng },
      ]);
      const prefix = type === 'pipe' ? 'P' : type === 'pump' ? 'PMP' : 'V';
      const newId = generateNextId(prefix, curNet.links);
      const firstPumpCurve = Object.values(curNet.curves).find((c) => {
        if (c.curveType !== 'PUMP' || !c.points || c.points.length === 0) return false;
        if (c.points.length === 1) return c.points[0].x > 0 && c.points[0].y > 0;
        const sorted = [...c.points].sort((a, b) => a.x - b.x);
        for (let i = 1; i < sorted.length; i++) {
          if (sorted[i].x <= sorted[i - 1].x || sorted[i].y >= sorted[i - 1].y) return false;
        }
        return true;
      })?.id;

      const pipeDiam =
        Number.isFinite(defaultPipeDiameter) && defaultPipeDiameter > 0
          ? defaultPipeDiameter
          : conv.isSI
            ? 200
            : 8;
      const pipeRough =
        Number.isFinite(defaultPipeRoughness) && defaultPipeRoughness > 0
          ? defaultPipeRoughness
          : curNet.options.headlossFormula === 'H-W'
            ? 130
            : curNet.options.headlossFormula === 'C-M'
              ? 0.013
              : 0.1;

      const newLink: NetworkLink =
        type === 'pipe'
          ? {
              id: newId,
              type: 'pipe',
              fromNode,
              toNode,
              vertices,
              length: Math.round(distM * conv.mToLength * 10) / 10,
              diameter: pipeDiam,
              roughness: pipeRough,
              minorLoss: 0,
              status: 'Open',
            }
          : type === 'pump'
            ? {
                id: newId,
                type: 'pump',
                fromNode,
                toNode,
                vertices,
                pumpType: firstPumpCurve ? 'custom-curve' : 'constant-power',
                curveId: firstPumpCurve,
                power: firstPumpCurve ? undefined : 30,
                speed: 1,
                status: 'Open',
                efficiency: 75,
              }
            : {
                id: newId,
                type: 'valve',
                fromNode,
                toNode,
                vertices,
                valveType: 'PRV',
                diameter: conv.isSI ? 200 : 8,
                setting: 30,
                minorLoss: 0.5,
                status: 'Active',
              };

      commitNetwork((prev) => ({
        ...prev,
        links: { ...prev.links, [newId]: newLink },
      }));
      handleSelectAssets([{ kind: 'link', id: newId }]);
      showToast(
        lang === 'en'
          ? `${type.toUpperCase()} ${newId} created (${fromNode} → ${toNode}).`
          : `${type.toUpperCase()} ${newId} dibuat (${fromNode} → ${toNode}).`
      );
    },
    [
      defaultPipeDiameter,
      defaultPipeRoughness,
      commitNetwork,
      handleSelectAssets,
      lang,
      showToast,
    ]
  );

  const handleUpdateNode = useCallback(
    (nodeId: string, patch: Partial<NetworkNode>) => {
      commitNetwork((prev) => {
        const cur = prev.nodes[nodeId];
        if (!cur) return prev;
        return {
          ...prev,
          nodes: { ...prev.nodes, [nodeId]: { ...cur, ...patch } as NetworkNode },
        };
      });
    },
    [commitNetwork]
  );

  const handleUpdateLink = useCallback(
    (linkId: string, patch: Partial<NetworkLink>) => {
      commitNetwork((prev) => {
        const cur = prev.links[linkId];
        if (!cur) return prev;
        return {
          ...prev,
          links: { ...prev.links, [linkId]: { ...cur, ...patch } as NetworkLink },
        };
      });
    },
    [commitNetwork]
  );

  const handleApplyPipeSizingBatch = useCallback(
    (updates: Array<{ linkId: string; diameter: number }>) => {
      if (updates.length === 0) return;
      commitNetwork((prev) => {
        const nextLinks = { ...prev.links };
        for (const u of updates) {
          const cur = nextLinks[u.linkId];
          if (cur && cur.type === 'pipe') {
            nextLinks[u.linkId] = { ...cur, diameter: u.diameter };
          }
        }
        return { ...prev, links: nextLinks };
      });
      showToast(
        lang === 'en'
          ? `Applied recommended diameter updates to ${updates.length} pipe(s). Re-run simulation to verify pressures.`
          : `Rekomendasi diameter diterapkan ke ${updates.length} pipa. Jalankan ulang simulasi untuk verifikasi tekanan.`
      );
    },
    [commitNetwork, lang]
  );

  const handleUpdateCustomer = useCallback(
    (cpId: string, patch: Partial<CustomerPoint>) => {
      commitNetwork((prev) => {
        const cur = prev.customerPoints?.[cpId];
        if (!cur) return prev;
        return {
          ...prev,
          customerPoints: {
            ...(prev.customerPoints ?? {}),
            [cpId]: { ...cur, ...patch },
          },
        };
      });
    },
    [commitNetwork]
  );

  const handleReverseLink = useCallback(
    (linkId: string) => {
      commitNetwork((prev) => reverseLinkDirection(prev, linkId));
      showToast(
        lang === 'en'
          ? `Link ${linkId} direction reversed.`
          : `Arah link ${linkId} berhasil dibalik.`
      );
    },
    [commitNetwork, lang, showToast]
  );

  const handleSplitPipe = useCallback(
    (pipeId: string) => {
      const curNet = networkRef.current;
      const pipe = curNet.links[pipeId];
      if (!pipe || pipe.type !== 'pipe') return;
      const nFrom = curNet.nodes[pipe.fromNode];
      const nTo = curNet.nodes[pipe.toNode];
      if (!nFrom || !nTo) return;
      const poly: LatLngPoint[] = [
        { lat: nFrom.lat, lng: nFrom.lng },
        ...pipe.vertices,
        { lat: nTo.lat, lng: nTo.lng },
      ];
      const midIdx = Math.max(0, Math.floor((poly.length - 1) / 2));
      const a = poly[midIdx];
      const b = poly[midIdx + 1] ?? a;
      const midPt: LatLngPoint = { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };

      const conv = getUnitConversion(curNet.options.flowUnits, curNet.options.specificGravity);
      let elevOverrideModelUnit: number | undefined;
      if (autoSrtmElevation && !isSchematicMode && isWithinIndonesiaBounds(midPt.lat, midPt.lng)) {
        const sampledM = sampleActiveDemElevationMeters(
          midPt,
          elevationSource,
          datumOffsetM,
          userDem
        ).elevationM;
        if (sampledM !== null && Number.isFinite(sampledM)) {
          elevOverrideModelUnit = Number((sampledM * conv.mToLength).toFixed(2));
        }
      }

      const res = splitPipeAtPoint(curNet, pipeId, midPt, {
        elevationOverride: elevOverrideModelUnit,
      });
      if (!res) return;
      commitNetwork(() => res.network);
      setElevationProfileLinkIds((prev) =>
        prev.includes(pipeId)
          ? replaceSplitPipeInProfileIds(prev, pipeId, res.newPipeIds)
          : prev
      );
      handleSelectAssets([{ kind: 'node', id: res.newJunctionId }]);
      showToast(
        lang === 'en'
          ? `Pipe ${pipeId} split at junction ${res.newJunctionId}.`
          : `Pipa ${pipeId} dipotong dengan junction baru ${res.newJunctionId}.`
      );

      if (
        autoSrtmElevation &&
        !isSchematicMode &&
        elevationSource === 'copernicus-open-meteo' &&
        isWithinIndonesiaBounds(midPt.lat, midPt.lng)
      ) {
        const createdId = res.newJunctionId;
        fetchBatchElevationsMeters([midPt], elevationSource, datumOffsetM, userDem)
          .then(([refinedM]) => {
            if (!Number.isFinite(refinedM)) return;
            setNetwork((prev) => {
              const cur = prev.nodes[createdId];
              if (!cur) return prev;
              const refinedUser = Number((refinedM * conv.mToLength).toFixed(2));
              if (Math.abs(refinedUser - cur.elevation) < 0.05) return prev;
              return {
                ...prev,
                nodes: {
                  ...prev.nodes,
                  [createdId]: { ...cur, elevation: refinedUser },
                },
              };
            });
          })
          .catch(() => {
            // Keep synchronous fallback
          });
      }
    },
    [
      autoSrtmElevation,
      commitNetwork,
      datumOffsetM,
      elevationSource,
      handleSelectAssets,
      isSchematicMode,
      lang,
      showToast,
      userDem,
    ]
  );

  const handleAutoSplitPipe = useCallback(
    (
      pipeId: string,
      splitLatLng: LatLngPoint,
      silent?: boolean,
      options?: {
        elevationOverrideMeters?: number;
        nodeType?: 'junction' | 'reservoir' | 'tank';
      }
    ): string | null => {
      const curNet = networkRef.current;
      const targetPipe = curNet.links[pipeId];
      if (!targetPipe || targetPipe.type !== 'pipe') return null;
      const nFrom = curNet.nodes[targetPipe.fromNode];
      const nTo = curNet.nodes[targetPipe.toNode];
      if (nFrom && nTo) {
        const dFrom = calculatePolylineLengthMeters([
          { lat: nFrom.lat, lng: nFrom.lng },
          splitLatLng,
        ]);
        const dTo = calculatePolylineLengthMeters([
          { lat: nTo.lat, lng: nTo.lng },
          splitLatLng,
        ]);
        if (dFrom < 1.2 || dTo < 1.2) {
          if (!silent) {
            showToast(
              lang === 'en'
                ? 'Position is too close to an existing endpoint node (< 1.2 m).'
                : 'Posisi terlalu dekat dengan node ujung yang sudah ada (< 1,2 m).'
            );
          }
          return null;
        }
      }

      const conv = getUnitConversion(curNet.options.flowUnits, curNet.options.specificGravity);
      let elevOverrideModelUnit: number | undefined;
      const sampledMeters =
        options?.elevationOverrideMeters !== undefined &&
        Number.isFinite(options.elevationOverrideMeters)
          ? options.elevationOverrideMeters
          : autoSrtmElevation &&
              !isSchematicMode &&
              isWithinIndonesiaBounds(splitLatLng.lat, splitLatLng.lng)
            ? sampleActiveDemElevationMeters(splitLatLng, elevationSource, datumOffsetM, userDem)
                .elevationM
            : null;
      if (sampledMeters !== null && Number.isFinite(sampledMeters)) {
        elevOverrideModelUnit = Number((sampledMeters * conv.mToLength).toFixed(2));
      }

      const res = splitPipeAtPoint(curNet, pipeId, splitLatLng, {
        elevationOverride: elevOverrideModelUnit,
        nodeType: options?.nodeType,
      });
      if (!res) return null;
      commitNetwork(() => res.network);
      setElevationProfileLinkIds((prev) =>
        prev.includes(pipeId)
          ? replaceSplitPipeInProfileIds(prev, pipeId, res.newPipeIds)
          : prev
      );
      if (!silent) {
        handleSelectAssets([{ kind: 'node', id: res.newJunctionId }]);
        showToast(
          lang === 'en'
            ? `Pipe ${pipeId} split at ${res.newJunctionId}.`
            : `Pipa ${pipeId} terpotong dengan node baru ${res.newJunctionId}.`
        );
      }

      if (
        autoSrtmElevation &&
        !isSchematicMode &&
        elevationSource === 'copernicus-open-meteo' &&
        isWithinIndonesiaBounds(splitLatLng.lat, splitLatLng.lng)
      ) {
        const createdId = res.newJunctionId;
        const createdNode = res.network.nodes[createdId];
        if (createdNode) {
          fetchBatchElevationsMeters(
            [{ lat: createdNode.lat, lng: createdNode.lng }],
            elevationSource,
            datumOffsetM,
            userDem
          )
            .then(([refinedM]) => {
              if (!Number.isFinite(refinedM)) return;
              setNetwork((prev) => {
                const cur = prev.nodes[createdId];
                if (!cur) return prev;
                const refinedUser = Number((refinedM * conv.mToLength).toFixed(2));
                if (Math.abs(refinedUser - cur.elevation) < 0.05) return prev;
                if (cur.type === 'reservoir') {
                  const headOffset = Math.max(conv.isSI ? 5 : 16, cur.head - cur.elevation);
                  return {
                    ...prev,
                    nodes: {
                      ...prev.nodes,
                      [createdId]: {
                        ...cur,
                        elevation: refinedUser,
                        head: Math.round((refinedUser + headOffset) * 10) / 10,
                      },
                    },
                  };
                }
                return {
                  ...prev,
                  nodes: {
                    ...prev.nodes,
                    [createdId]: { ...cur, elevation: refinedUser },
                  },
                };
              });
            })
            .catch(() => {
              // Keep synchronous elevation
            });
        }
      }
      return res.newJunctionId;
    },
    [
      autoSrtmElevation,
      commitNetwork,
      datumOffsetM,
      elevationSource,
      handleSelectAssets,
      isSchematicMode,
      lang,
      showToast,
      userDem,
    ]
  );

  const handleReconnectLinkEndpoints = useCallback(
    (linkId: string, newFromNodeId: string, newToNodeId: string) => {
      commitNetwork((prev) => reconnectLinkEndpoints(prev, linkId, newFromNodeId, newToNodeId));
      showToast(
        lang === 'en'
          ? `Link ${linkId} reconnected (${newFromNodeId} → ${newToNodeId}).`
          : `Link ${linkId} disambung ulang (${newFromNodeId} → ${newToNodeId}).`
      );
    },
    [commitNetwork, lang, showToast]
  );

  const handleRedrawLinkGeometry = useCallback(
    (linkId: string, newFromNodeId: string, newToNodeId: string, vertices: LatLngPoint[]) => {
      commitNetwork((prev) => redrawLinkGeometry(prev, linkId, newFromNodeId, newToNodeId, vertices));
      showToast(
        lang === 'en'
          ? `Pipe ${linkId} geometry redrawn.`
          : `Geometri pipa ${linkId} digambar ulang.`
      );
    },
    [commitNetwork, lang, showToast]
  );

  const handleInsertPipeVertex = useCallback(
    (
      linkId: string,
      point: LatLngPoint,
      options?: { snapToSegment?: boolean }
    ): number | null => {
      let insertedIdx: number | null = null;
      commitNetwork((prev) => {
        const res = insertPipeVertexAtPoint(prev, linkId, point, options);
        if (!res) return prev;
        insertedIdx = res.insertedIndex;
        return res.network;
      });
      return insertedIdx;
    },
    [commitNetwork]
  );

  const handleMovePipeVertex = useCallback(
    (linkId: string, vertexIndex: number, nextPos: LatLngPoint) => {
      commitNetwork((prev) => movePipeVertex(prev, linkId, vertexIndex, nextPos) ?? prev);
    },
    [commitNetwork]
  );

  const handleDeletePipeVertex = useCallback(
    (linkId: string, vertexIndex: number) => {
      commitNetwork((prev) => deletePipeVertex(prev, linkId, vertexIndex)?.network ?? prev);
    },
    [commitNetwork]
  );

  const handleMergeTwoJunctions = useCallback(
    (aId: string, bId: string) => {
      const merged = mergeTwoJunctions(network, aId, bId);
      if (!merged) return;
      commitNetwork(() => merged);
      handleSelectAssets([{ kind: 'node', id: aId }]);
      showToast(
        lang === 'en'
          ? `Junction ${bId} merged into ${aId}.`
          : `Junction ${bId} digabungkan ke ${aId}.`
      );
    },
    [network, commitNetwork, handleSelectAssets, lang, showToast]
  );

  const handleConnectCustomerTarget = useCallback(
    (cpId: string, target: CustomerConnectTarget) => {
      let connectedPipeId: string | undefined;
      let connectedNodeId: string | undefined;
      let didConnect = false;
      commitNetwork((prev) => {
        const res = connectCustomerPointToTarget(prev, cpId, target);
        if (!res) return prev;
        didConnect = true;
        connectedPipeId = res.allocatedPipeId;
        connectedNodeId = res.allocatedNodeId;
        return res.network;
      });
      setConnectingCustomerId(null);
      if (!didConnect) return;
      handleSelectAssets([{ kind: 'customer', id: cpId }]);
      showToast(
        lang === 'en'
          ? connectedPipeId
            ? `Customer point ${cpId} connected to pipe ${connectedPipeId} (junction ${connectedNodeId ?? '-'}).`
            : `Customer point ${cpId} connected to node ${connectedNodeId ?? '-'}.`
          : connectedPipeId
            ? `Titik pelanggan ${cpId} terhubung ke pipa ${connectedPipeId} (node ${connectedNodeId ?? '-'}).`
            : `Titik pelanggan ${cpId} terhubung ke node ${connectedNodeId ?? '-'}.`
      );
    },
    [commitNetwork, handleSelectAssets, lang, showToast]
  );

  const handleConnectCustomerPoint = useCallback(
    (cpId: string, pipeId: string) => {
      handleConnectCustomerTarget(cpId, { kind: 'pipe', pipeId });
    },
    [handleConnectCustomerTarget]
  );

  const handleDisconnectCustomerPoint = useCallback(
    (cpId: string) => {
      commitNetwork((prev) => {
        const cp = prev.customerPoints?.[cpId];
        if (!cp) return prev;
        return {
          ...prev,
          customerPoints: {
            ...(prev.customerPoints ?? {}),
            [cpId]: { ...cp, allocatedPipeId: undefined, allocatedNodeId: undefined },
          },
        };
      });
      showToast(
        lang === 'en'
          ? `Customer point ${cpId} disconnected.`
          : `Sambungan titik pelanggan ${cpId} diputus.`
      );
    },
    [commitNetwork, lang, showToast]
  );

  const handleBatchUpdateSelected = useCallback(
    (patch: {
      enabled?: boolean;
      elevation?: number;
      diameter?: number;
      roughness?: number;
      status?: PipeStatus;
      tag?: string;
      customAttribute?: { name: string; value: string | number | null };
    }) => {
      if (selectedAssets.length === 0) return;
      commitNetwork((prev) => {
        const nextNodes = { ...prev.nodes };
        const nextLinks = { ...prev.links };
        const nextCustomers = { ...(prev.customerPoints ?? {}) };
        for (const item of selectedAssets) {
          if (item.kind === 'node' && nextNodes[item.id]) {
            const cur = nextNodes[item.id];
            const nextAttrs = patch.customAttribute
              ? {
                  ...(cur.customAttributes ?? {}),
                  [patch.customAttribute.name]: patch.customAttribute.value,
                }
              : cur.customAttributes;
            nextNodes[item.id] = {
              ...cur,
              ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
              ...(patch.elevation !== undefined ? { elevation: patch.elevation } : {}),
              ...(patch.tag !== undefined ? { tag: patch.tag } : {}),
              ...(patch.customAttribute ? { customAttributes: nextAttrs } : {}),
            } as NetworkNode;
          } else if (item.kind === 'link' && nextLinks[item.id]) {
            const cur = nextLinks[item.id];
            const nextAttrs = patch.customAttribute
              ? {
                  ...(cur.customAttributes ?? {}),
                  [patch.customAttribute.name]: patch.customAttribute.value,
                }
              : cur.customAttributes;
            if (cur.type === 'pipe') {
              nextLinks[item.id] = {
                ...cur,
                ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
                ...(patch.diameter !== undefined ? { diameter: patch.diameter } : {}),
                ...(patch.roughness !== undefined ? { roughness: patch.roughness } : {}),
                ...(patch.status !== undefined ? { status: patch.status } : {}),
                ...(patch.tag !== undefined ? { tag: patch.tag } : {}),
                ...(patch.customAttribute ? { customAttributes: nextAttrs } : {}),
              };
            } else {
              nextLinks[item.id] = {
                ...cur,
                ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
                ...(patch.status !== undefined && patch.status !== 'CV'
                  ? { status: patch.status }
                  : {}),
                ...(patch.tag !== undefined ? { tag: patch.tag } : {}),
                ...(patch.customAttribute ? { customAttributes: nextAttrs } : {}),
              } as NetworkLink;
            }
          } else if (item.kind === 'customer' && nextCustomers[item.id]) {
            const cur = nextCustomers[item.id];
            const nextAttrs = patch.customAttribute
              ? {
                  ...(cur.customAttributes ?? {}),
                  [patch.customAttribute.name]: patch.customAttribute.value,
                }
              : cur.customAttributes;
            nextCustomers[item.id] = {
              ...cur,
              ...(patch.enabled !== undefined ? { enabled: patch.enabled } : {}),
              ...(patch.tag !== undefined ? { zone: patch.tag } : {}),
              ...(patch.customAttribute ? { customAttributes: nextAttrs } : {}),
            };
          }
        }
        return { ...prev, nodes: nextNodes, links: nextLinks, customerPoints: nextCustomers };
      });
      showToast(
        lang === 'en'
          ? `Batch update applied to ${selectedAssets.length} asset(s).`
          : `Pembaruan massal diterapkan ke ${selectedAssets.length} aset.`
      );
    },
    [selectedAssets, commitNetwork, lang, showToast]
  );

  const handleTraceFromAsset = useCallback(
    (kind: 'node' | 'link', id: string, modeOverride?: TraceMode) => {
      const activeMode = modeOverride ?? traceMode;
      const curTs = simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0];
      const traced = traceNetwork(network, kind, id, activeMode, curTs);
      const items: AssetSelectionItem[] = [
        ...traced.nodeIds.map((nid) => ({ kind: 'node' as const, id: nid })),
        ...traced.linkIds.map((lid) => ({ kind: 'link' as const, id: lid })),
      ];
      handleSelectAssets(items);
      const modeLabel =
        activeMode === 'upstream'
          ? lang === 'en'
            ? 'Upstream'
            : 'Hulu (Upstream)'
          : activeMode === 'downstream'
            ? lang === 'en'
              ? 'Downstream'
              : 'Hilir (Downstream)'
            : lang === 'en'
              ? 'Boundary'
              : 'Batas Katup';
      showToast(
        lang === 'en'
          ? `${modeLabel} trace: ${traced.nodeIds.length} node(s) & ${traced.linkIds.length} link(s) selected.`
          : `Trace ${modeLabel}: ${traced.nodeIds.length} node & ${traced.linkIds.length} link terpilih.`
      );
    },
    [network, traceMode, simResult, timestepIndex, handleSelectAssets, lang, showToast]
  );

  const handleAllocateCustomers = useCallback(() => {
    setCustomerAllocOpen(true);
  }, []);

  const syncNodesToActiveDem = useCallback(
    async (
      src: ElevationSourceId,
      offsetM: number,
      dem: UserDemLayerConfig | null,
      opts?: { showSyncToast?: boolean }
    ) => {
      const curNet = networkRef.current;
      if (curNet.coordinateBounds?.isSchematic) return;
      const inBoundsNodes = Object.values(curNet.nodes).filter((n) =>
        isWithinIndonesiaBounds(n.lat, n.lng)
      );
      if (inBoundsNodes.length === 0) return;

      const conv = getUnitConversion(curNet.options.flowUnits);
      setNetwork((prev) => {
        const nextNodes = { ...prev.nodes };
        let changed = false;
        for (const n of Object.values(prev.nodes)) {
          if (!isWithinIndonesiaBounds(n.lat, n.lng)) continue;
          const sampledM = sampleActiveDemElevationMeters(
            { lat: n.lat, lng: n.lng },
            src,
            offsetM,
            dem
          ).elevationM;
          if (sampledM === null || !Number.isFinite(sampledM)) continue;
          const nextElev = Math.round(sampledM * conv.mToLength * 10) / 10;
          if (Math.abs(nextElev - n.elevation) < 0.05) continue;
          changed = true;
          if (n.type === 'reservoir') {
            const headOffset = Math.max(conv.isSI ? 5 : 16, n.head - n.elevation);
            nextNodes[n.id] = {
              ...n,
              elevation: nextElev,
              head: Math.round((nextElev + headOffset) * 10) / 10,
            };
          } else {
            nextNodes[n.id] = { ...n, elevation: nextElev };
          }
        }
        return changed ? { ...prev, nodes: nextNodes } : prev;
      });

      if (src === 'copernicus-open-meteo') {
        try {
          const refinedMeters = await fetchBatchElevationsMeters(
            inBoundsNodes.map((n) => ({ lat: n.lat, lng: n.lng })),
            src,
            offsetM,
            dem
          );
          setNetwork((prev) => {
            const nextNodes = { ...prev.nodes };
            let changed = false;
            inBoundsNodes.forEach((orig, idx) => {
              const cur = nextNodes[orig.id];
              const m = refinedMeters[idx];
              if (!cur || !Number.isFinite(m)) return;
              const nextElev = Math.round(m * conv.mToLength * 10) / 10;
              if (Math.abs(nextElev - cur.elevation) < 0.05) return;
              changed = true;
              if (cur.type === 'reservoir') {
                const headOffset = Math.max(conv.isSI ? 5 : 16, cur.head - cur.elevation);
                nextNodes[cur.id] = {
                  ...cur,
                  elevation: nextElev,
                  head: Math.round((nextElev + headOffset) * 10) / 10,
                };
              } else {
                nextNodes[cur.id] = { ...cur, elevation: nextElev };
              }
            });
            return changed ? { ...prev, nodes: nextNodes } : prev;
          });
        } catch {
          // Keep synchronous regional fallback
        }
      }

      if (opts?.showSyncToast) {
        const srcLabel = ELEVATION_SOURCES.find((s) => s.id === src)?.label || src;
        showToast(
          lang === 'en'
            ? `Elevations synced with ${srcLabel}.`
            : `Elevasi semua node & pipa disinkronkan dengan ${srcLabel}.`
        );
      }
    },
    [lang, showToast]
  );

  const handleChangeElevationSource = useCallback(
    (nextSrc: ElevationSourceId) => {
      setElevationSource(nextSrc);
      if (autoSrtmElevation) {
        void syncNodesToActiveDem(nextSrc, datumOffsetM, userDem, { showSyncToast: true });
      }
    },
    [autoSrtmElevation, datumOffsetM, syncNodesToActiveDem, userDem]
  );

  const handleChangeDatumOffsetM = useCallback(
    (nextOffsetM: number) => {
      setDatumOffsetM(nextOffsetM);
      if (datumSyncTimerRef.current) clearTimeout(datumSyncTimerRef.current);
      if (autoSrtmElevation) {
        datumSyncTimerRef.current = setTimeout(() => {
          void syncNodesToActiveDem(elevationSource, nextOffsetM, userDem);
        }, 220);
      }
    },
    [autoSrtmElevation, elevationSource, syncNodesToActiveDem, userDem]
  );

  const handleUpdateUserDem = useCallback(
    (patch: Partial<UserDemLayerConfig>) => {
      setUserDem((prev) => {
        if (!prev) return prev;
        const nextDem = { ...prev, ...patch };
        if (autoSrtmElevation && elevationSource === 'user-dem') {
          void syncNodesToActiveDem('user-dem', datumOffsetM, nextDem);
        }
        return nextDem;
      });
    },
    [autoSrtmElevation, datumOffsetM, elevationSource, syncNodesToActiveDem]
  );

  const handleUploadUserDemFile = useCallback(
    async (file: File) => {
      try {
        const conv = getUnitConversion(network.options.flowUnits);
        const dem = await parseUserDemFile(file, conv.isSI ? 'm' : 'ft', 0);
        setUserDem(dem);
        setVisibleDemSourceIds((prev) => (prev.includes('user-dem') ? prev : [...prev, 'user-dem']));
        setElevationSource('user-dem');
        if (autoSrtmElevation) {
          void syncNodesToActiveDem('user-dem', datumOffsetM, dem);
        }
        showToast(
          lang === 'en'
            ? `User DEM "${file.name}" loaded (${dem.width ?? 0}×${dem.height ?? 0}).`
            : `DEM pengguna "${file.name}" dimuat (${dem.width ?? 0}×${dem.height ?? 0} sel).`
        );
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Failed to read DEM file.'
              : 'Gagal membaca berkas DEM.'
        );
      }
    },
    [
      autoSrtmElevation,
      datumOffsetM,
      lang,
      network.options.flowUnits,
      showToast,
      syncNodesToActiveDem,
    ]
  );

  const handleDeleteDemSource = useCallback(
    (targetId: ElevationSourceId) => {
      const targetLabel = ELEVATION_SOURCES.find((s) => s.id === targetId)?.label || targetId;
      if (targetId === 'user-dem' && userDem) {
        setUserDem(null);
      }
      const res = removeDemSourceOption(visibleDemSourceIds, targetId, elevationSource);
      if (!res.removed) {
        showToast(
          lang === 'en'
            ? 'At least one DEM source must remain in the list.'
            : 'Minimal 1 sumber DEM harus tersisa di daftar.'
        );
        return;
      }
      setVisibleDemSourceIds(res.visibleIds);
      if (res.nextActiveId !== elevationSource) {
        handleChangeElevationSource(res.nextActiveId);
      }
      showToast(
        lang === 'en'
          ? `DEM "${targetLabel}" removed from list.`
          : `DEM "${targetLabel}" dihapus dari daftar.`
      );
    },
    [elevationSource, handleChangeElevationSource, lang, showToast, userDem, visibleDemSourceIds]
  );

  const handleRestoreDemSources = useCallback(() => {
    setVisibleDemSourceIds(restoreAllDemSourceIds());
    showToast(
      lang === 'en' ? 'Default DEM source list restored.' : 'Daftar sumber DEM dipulihkan.'
    );
  }, [lang, showToast]);

  const handleFetchDemElevation = useCallback(
    async (target?: string | string[]) => {
      const targetNodes = Array.isArray(target)
        ? target.map((id) => network.nodes[id]).filter((n): n is NetworkNode => Boolean(n))
        : target
          ? network.nodes[target]
            ? [network.nodes[target]]
            : []
          : Object.values(network.nodes);
      if (targetNodes.length === 0) return;

      setIsFetchingDem(true);
      try {
        const elevationsM = await fetchBatchElevationsMeters(
          targetNodes.map((n) => ({ lat: n.lat, lng: n.lng })),
          elevationSource,
          datumOffsetM,
          userDem
        );
        const conv = getUnitConversion(network.options.flowUnits);
        commitNetwork((prev) => {
          const nextNodes = { ...prev.nodes };
          targetNodes.forEach((n, idx) => {
            const cur = nextNodes[n.id];
            if (!cur) return;
            const elevUser = Math.round(elevationsM[idx] * conv.mToLength * 10) / 10;
            if (cur.type === 'reservoir') {
              const headOffset = Math.max(conv.isSI ? 5 : 16, cur.head - cur.elevation);
              nextNodes[n.id] = {
                ...cur,
                elevation: elevUser,
                head: Math.round((elevUser + headOffset) * 10) / 10,
              };
            } else {
              nextNodes[n.id] = { ...cur, elevation: elevUser };
            }
          });
          return { ...prev, nodes: nextNodes };
        });
        const srcLabel =
          ELEVATION_SOURCES.find((s) => s.id === elevationSource)?.label || elevationSource;
        showToast(
          lang === 'en'
            ? `${srcLabel}${datumOffsetM !== 0 ? ` (offset ${datumOffsetM >= 0 ? '+' : ''}${datumOffsetM} m)` : ''} elevation synced for ${targetNodes.length} node(s).`
            : `Elevasi ${srcLabel}${datumOffsetM !== 0 ? ` (offset ${datumOffsetM >= 0 ? '+' : ''}${datumOffsetM} m)` : ''} disinkronkan untuk ${targetNodes.length} node.`
        );
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Failed to fetch DEM elevation.'
              : 'Gagal mengambil elevasi DEM.'
        );
      } finally {
        setIsFetchingDem(false);
      }
    },
    [network.nodes, network.options.flowUnits, elevationSource, datumOffsetM, userDem, commitNetwork, lang, showToast]
  );

  // File Import & Export handlers
  const handleImportInpFile = useCallback(
    async (file: File) => {
      userTouchedModelRef.current = true;
      try {
        const buffer = await file.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        const treatAsNet = isNetFileName(file.name) || hasEpanetNetSignature(bytes);
        const fallbackName = file.name.replace(/\.(inp|net|txt)$/i, '');
        const parsed = treatAsNet
          ? parseEpanetNetBytes(bytes, fallbackName, {
              utmZone: network.coordinateBounds?.preferredUtmZone,
            }).network
          : parseInpFile(new TextDecoder('utf-8').decode(bytes), fallbackName, {
              utmZone: network.coordinateBounds?.preferredUtmZone,
            });
        const coordGuard = validateCoordinateBounds(Object.values(parsed.nodes));
        if (parsed.coordinateBounds && !coordGuard.validWgs84) {
          parsed.coordinateBounds = {
            ...parsed.coordinateBounds,
            isSchematic: true,
            projectionStatus: 'projected-converted',
            projectionNote: coordGuard.note,
          };
        }
        networkRef.current = parsed;
        setNetwork(parsed);
        setDisplayLengthUnit(getUnitConversion(parsed.options.flowUnits).isSI ? 'm' : 'ft');
        setActiveLocalFileName(file.name);
        resetHistory();
        setSelectedAssets([]);
        setScenarios([]);
        setActiveScenarioId(null);
        setIsDirty(false);
        if (parsed.coordinateBounds?.isSchematic) {
          setBasemap('cad-grid');
        }
        setSimResult(null);
        setBaseSummary(null);
        setTimestepIndex(0);
        setLocalProjects(upsertLocalRecentProject(parsed, basemap, gisOverlayRaw, file.name));

        const nodeCount = Object.keys(parsed.nodes).length;
        const linkCount = Object.keys(parsed.links).length;
        const note =
          parsed.coordinateBounds?.isSchematic && parsed.coordinateBounds?.projectionNote
            ? ` — ${parsed.coordinateBounds.projectionNote}`
            : '';

        // Run hydraulic simulation with live cancellable progress without failing the file import itself
        simAbortRef.current?.abort();
        const ctrl = new AbortController();
        simAbortRef.current = ctrl;
        setIsSimulating(true);
        setSimProgressPct(8);
        setSimProgressLabel(lang === 'en' ? 'Preparing EPANET 2.2 WASM...' : 'Menyiapkan EPANET 2.2 WASM...');

        try {
          const res = await runHydraulicSimulationAsync(parsed, {
            signal: ctrl.signal,
            lang,
            onProgress: (pct, label) => {
              setSimProgressPct(pct);
              setSimProgressLabel(label);
            },
          });
          if (!ctrl.signal.aborted) {
            setSimResult(res);
            setBaseSummary(res.summary);
            setTimestepIndex(0);
            showToast(
              lang === 'en'
                ? `Opened ${file.name} (${nodeCount} nodes, ${linkCount} links)${note}`
                : `Berhasil membuka ${file.name} (${nodeCount} node, ${linkCount} link)${note}`
            );
          }
        } catch (simErr) {
          const isAbort = simErr instanceof Error && simErr.name === 'AbortError';
          if (isAbort) {
            showToast(
              lang === 'en'
                ? `Opened ${file.name} (${nodeCount} nodes, ${linkCount} links). Initial simulation aborted.`
                : `Berhasil membuka ${file.name} (${nodeCount} node, ${linkCount} link). Simulasi awal dihentikan.`
            );
          } else {
            const detail =
              simErr instanceof Error
                ? simErr.message
                : lang === 'en'
                  ? 'Initial simulation failed.'
                  : 'Simulasi awal gagal.';
            showToast(
              lang === 'en'
                ? `Opened ${file.name} (${nodeCount} nodes, ${linkCount} links), but simulation failed: ${detail}`
                : `Berhasil membuka ${file.name} (${nodeCount} node, ${linkCount} link), namun simulasi gagal: ${detail}`
            );
          }
        } finally {
          if (simAbortRef.current === ctrl) {
            simAbortRef.current = null;
            setIsSimulating(false);
          }
        }
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Failed to read .INP / .NET file.'
              : 'Gagal membaca berkas .INP / .NET'
        );
      }
    },
    [basemap, gisOverlayRaw, lang, network.coordinateBounds?.preferredUtmZone, showToast]
  );

  const handleChangeCoordinateSettings = useCallback(
    (patch: { preferredUtmZone?: string; displayCrs?: 'WGS84' | 'UTM' }) => {
      setNetwork((prev) => {
        const cur = prev.coordinateBounds ?? { isSchematic: false, projectionStatus: 'wgs84' };
        return {
          ...prev,
          coordinateBounds: {
            ...cur,
            ...patch,
          },
        };
      });
      setIsDirty(true);
      if (patch.preferredUtmZone && patch.preferredUtmZone !== 'auto') {
        const z = getUtmZoneInfo(patch.preferredUtmZone);
        if (z) {
          showToast(
            lang === 'en'
              ? `Regional reference set to UTM ${z.id} (EPSG:${z.epsg}) — ${z.regionShort}.`
              : `Referensi wilayah ditetapkan ke UTM ${z.id} (EPSG:${z.epsg}) — ${z.regionShort}.`
          );
        }
      }
    },
    [lang, showToast]
  );

  const handleConvertRawProjectedToUtm = useCallback(
    (utmZoneId: string) => {
      const converted = applyUtmZoneConversion(network, utmZoneId, false);
      commitNetwork(() => converted);
      setBasemap((prev) => (prev === 'cad-grid' ? (darkMode ? 'carto-dark' : 'carto-light') : prev));
      const allN = Object.values(converted.nodes);
      if (allN.length > 0) {
        const avgLat = allN.reduce((s, n) => s + n.lat, 0) / allN.length;
        const avgLng = allN.reduce((s, n) => s + n.lng, 0) / allN.length;
        setFocusTarget({ lat: avgLat, lng: avgLng, zoom: 14, ts: Date.now() });
      }
      const z = getUtmZoneInfo(utmZoneId);
      showToast(
        lang === 'en'
          ? `Converted projected coordinates using UTM ${utmZoneId} (EPSG:${z?.epsg ?? ''}).`
          : `Koordinat terproyeksi berhasil dikonversi memakai UTM ${utmZoneId} (EPSG:${z?.epsg ?? ''}).`
      );
    },
    [commitNetwork, darkMode, lang, network, showToast]
  );

  const handleSyncProjectionUtm = useCallback(() => {
    const nodeList = Object.values(network.nodes);
    const sync = resolveProjectionSync(nodeList, currentViewport);
    if (network.coordinateBounds?.rawProjectedCoords) {
      const preferred = network.coordinateBounds.preferredUtmZone;
      const targetZoneId =
        preferred && preferred !== 'auto' && getUtmZoneInfo(preferred)
          ? preferred
          : sync.preferredUtmZone;
      handleConvertRawProjectedToUtm(targetZoneId);
      return;
    }

    const check = validateIndonesiaCoordinates(nodeList, sync.preferredUtmZone);
    setNetwork((prev) => {
      const cur = prev.coordinateBounds ?? { isSchematic: false, projectionStatus: 'wgs84' as const };
      return {
        ...prev,
        coordinateBounds: {
          ...cur,
          isSchematic: false,
          preferredUtmZone: sync.preferredUtmZone,
          displayCrs: sync.displayCrs,
          projectionStatus: cur.projectionStatus === 'schematic-grid' ? 'wgs84' : cur.projectionStatus,
          projectionNote: check.note,
        },
      };
    });
    setIsDirty(true);
    showToast(
      lang === 'en'
        ? `Projection & UTM synced to UTM ${sync.zone.id} (EPSG:${sync.zone.epsg}) — ${sync.zone.regionShort}.`
        : `Proyeksi & Zona UTM disinkronkan ke UTM ${sync.zone.id} (EPSG:${sync.zone.epsg}) — ${sync.zone.regionShort}.`
    );
  }, [currentViewport, handleConvertRawProjectedToUtm, lang, network.coordinateBounds, network.nodes, showToast]);

  const handleSyncDisplayCrs = useCallback(() => {
    const nodeList = Object.values(network.nodes);
    const sync = resolveProjectionSync(nodeList, currentViewport);
    if (network.coordinateBounds?.rawProjectedCoords) {
      const preferred = network.coordinateBounds.preferredUtmZone;
      const targetZoneId =
        preferred && preferred !== 'auto' && getUtmZoneInfo(preferred)
          ? preferred
          : sync.preferredUtmZone;
      handleConvertRawProjectedToUtm(targetZoneId);
      return;
    }

    const nextCrs: 'WGS84' | 'UTM' = sync.displayCrs;
    setNetwork((prev) => {
      const cur = prev.coordinateBounds ?? { isSchematic: false, projectionStatus: 'wgs84' as const };
      return {
        ...prev,
        coordinateBounds: {
          ...cur,
          isSchematic: false,
          displayCrs: nextCrs,
          projectionStatus: cur.projectionStatus === 'schematic-grid' ? 'wgs84' : cur.projectionStatus,
        },
      };
    });
    setIsDirty(true);
    showToast(
      lang === 'en'
        ? `Coordinate display system synced to ${nextCrs === 'UTM' ? `UTM (Meters — ${sync.zone.id})` : 'WGS84 (EPSG:4326)'}.`
        : `Sistem tampilan koordinat disinkronkan ke ${nextCrs === 'UTM' ? `UTM Terproyeksi (${sync.zone.id} · Meter)` : 'WGS84 Geografis (EPSG:4326)'}.`
    );
  }, [currentViewport, handleConvertRawProjectedToUtm, lang, network.coordinateBounds, network.nodes, showToast]);

  const handleSyncUtmZoneOnly = useCallback(() => {
    const nodeList = Object.values(network.nodes);
    const sync = resolveProjectionSync(nodeList, currentViewport);
    if (network.coordinateBounds?.rawProjectedCoords) {
      handleConvertRawProjectedToUtm(sync.preferredUtmZone);
      return;
    }

    const check = validateIndonesiaCoordinates(nodeList, sync.preferredUtmZone);
    setNetwork((prev) => {
      const cur = prev.coordinateBounds ?? { isSchematic: false, projectionStatus: 'wgs84' as const };
      return {
        ...prev,
        coordinateBounds: {
          ...cur,
          isSchematic: false,
          preferredUtmZone: sync.preferredUtmZone,
          projectionStatus: cur.projectionStatus === 'schematic-grid' ? 'wgs84' : cur.projectionStatus,
          projectionNote: check.note,
        },
      };
    });
    setIsDirty(true);
    showToast(
      lang === 'en'
        ? `Indonesian UTM zone synced to UTM ${sync.zone.id} (EPSG:${sync.zone.epsg}) — ${sync.zone.regionShort}.`
        : `Zona UTM wilayah NKRI disinkronkan ke UTM ${sync.zone.id} (EPSG:${sync.zone.epsg}) — ${sync.zone.regionShort}.`
    );
  }, [currentViewport, handleConvertRawProjectedToUtm, lang, network.coordinateBounds, network.nodes, showToast]);

  const handleImportGeoJsonFile = useCallback(
    async (file: File) => {
      userTouchedModelRef.current = true;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const candidateNet =
          parsed?.format === 'indopanet-project-v1' && parsed?.network?.nodes && parsed?.network?.links
            ? parsed.network
            : parsed?.nodes && parsed?.links
              ? parsed
              : null;
        const loadedNet: HydraulicNetwork | null = candidateNet ? sanitizeLoadedNetwork(candidateNet) : null;

        if (loadedNet) {
          networkRef.current = loadedNet;
          setNetwork(loadedNet);
          setActiveLocalFileName(file.name);
          resetHistory();
          setSelectedAssets([]);
          setScenarios([]);
          setActiveScenarioId(null);
          setIsDirty(false);
          try {
            const res = await runHydraulicSimulationAsync(loadedNet, { lang });
            setSimResult(res);
            setBaseSummary(res.summary);
            setTimestepIndex(0);
          } catch {
            setSimResult(null);
            setBaseSummary(null);
          }
          setLocalProjects(upsertLocalRecentProject(loadedNet, basemap, gisOverlayRaw, file.name));
          showToast(
            lang === 'en'
              ? `Local project "${loadedNet.name}" (${file.name}) loaded.`
              : `Proyek lokal "${loadedNet.name}" (${file.name}) dimuat.`
          );
          return;
        }

        if (parsed?.type === 'FeatureCollection') {
          const fc = parsed as GeoJSON.FeatureCollection;
          const layerId = `geo_${Date.now()}`;
          setCustomMapLayers((prev) => [
            ...prev,
            {
              id: layerId,
              name: file.name,
              kind: 'geojson',
              visible: true,
              opacity: 0.85,
              geojson: fc as unknown as Record<string, unknown>,
            },
          ]);
          setGisOverlayRaw(text.slice(0, 150000));
          showToast(
            lang === 'en'
              ? `GIS layer "${file.name}" added (${fc.features.length} feature(s)).`
              : `Layer GIS "${file.name}" ditambahkan (${fc.features.length} fitur).`
          );
          return;
        }
        throw new Error(
          lang === 'en'
            ? 'File must be an Indopanet project (.idpnet.json/.indopanet.json/.ejsdb) or GeoJSON.'
            : 'Berkas harus berupa proyek Indopanet (.idpnet.json/.indopanet.json/.ejsdb) atau GeoJSON.'
        );
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Invalid project or GIS file.'
              : 'Berkas proyek/GIS tidak valid.'
        );
      }
    },
    [basemap, gisOverlayRaw, lang, showToast]
  );

  const handleBuiltGisModel = useCallback(
    async (output: BuildNetworkOutput) => {
      userTouchedModelRef.current = true;
      networkRef.current = output.network;
      setNetwork(output.network);
      setActiveLocalFileName(null);
      activeFileHandleRef.current = null;
      resetHistory();
      setSelectedAssets([]);
      setScenarios([]);
      setActiveScenarioId(null);
      setIsDirty(true);
      setSimResult(null);
      setBaseSummary(null);
      setTimestepIndex(0);
      setBasemap((prev) => (prev === 'cad-grid' ? (darkMode ? 'carto-dark' : 'carto-light') : prev));
      setGisOverlay(output.gisOverlay);
      setShowZones(output.stats.zones > 0);
      setShowCustomerPoints(true);

      const allNodes = Object.values(output.network.nodes);
      if (allNodes.length > 0) {
        const lats = allNodes.map((n) => n.lat);
        const lngs = allNodes.map((n) => n.lng);
        const minLat = Math.min(...lats);
        const maxLat = Math.max(...lats);
        const minLng = Math.min(...lngs);
        const maxLng = Math.max(...lngs);
        const span = Math.max(maxLat - minLat, maxLng - minLng);
        const zoom = span < 0.01 ? 16 : span < 0.05 ? 14 : span < 0.2 ? 12 : 10;
        setFocusTarget({
          lat: (minLat + maxLat) / 2,
          lng: (minLng + maxLng) / 2,
          zoom,
          ts: Date.now(),
        });
      }

      const nextBasemap = basemap === 'cad-grid' ? (darkMode ? 'carto-dark' : 'carto-light') : basemap;
      setLocalProjects(upsertLocalRecentProject(output.network, nextBasemap, undefined, undefined));

      const hasSource = allNodes.some((n) => n.type === 'reservoir' || n.type === 'tank');
      if (hasSource && Object.keys(output.network.links).length > 0) {
        try {
          const res = await runHydraulicSimulationAsync(output.network, { lang });
          setSimResult(res);
          setBaseSummary(res.summary);
        } catch {
          // Allow user to edit/connect sources then simulate
        }
      }

      const { pipes, junctions, pumps, valves, reservoirs, tanks, customerPoints } = output.stats;
      const summaryParts = [
        pipes > 0 ? `${pipes} ${lang === 'id' ? 'pipa' : 'pipes'}` : '',
        junctions > 0 ? `${junctions} junction` : '',
        reservoirs > 0 ? `${reservoirs} reservoir` : '',
        tanks > 0 ? `${tanks} tank` : '',
        pumps > 0 ? `${pumps} pump` : '',
        valves > 0 ? `${valves} valve` : '',
        customerPoints > 0 ? `${customerPoints} SR` : '',
      ].filter(Boolean);

      const topo = output.topologyReport;
      const topoNotes = topo
        ? [
            topo.intersectionsSplit > 0
              ? `${topo.intersectionsSplit} ${lang === 'id' ? 'persimpangan dipecah' : 'intersections split'}`
              : '',
            topo.tJunctionsSnapped > 0
              ? `${topo.tJunctionsSnapped} ${lang === 'id' ? 'T-junction tersambung' : 'T-junctions snapped'}`
              : '',
            topo.duplicatesRemoved > 0
              ? `${topo.duplicatesRemoved} ${lang === 'id' ? 'duplikat dihapus' : 'duplicates removed'}`
              : '',
          ].filter(Boolean)
        : [];
      const topoSuffix = topoNotes.length > 0 ? ` · ${topoNotes.join(', ')}` : '';

      showToast(
        lang === 'en'
          ? `Model "${output.network.name}" built (${summaryParts.join(', ')}${topoSuffix}).`
          : `Model "${output.network.name}" berhasil dibangun (${summaryParts.join(', ')}${topoSuffix}).`
      );
    },
    [basemap, darkMode, lang, showToast]
  );

  // Electron Desktop File Association startup & OS open-file listener
  useEffect(() => {
    const bridge = getElectronDesktopBridge();
    if (!bridge) return;

    const handleDesktopFile = async (payload: {
      filePath: string;
      name: string;
      content?: string;
      base64?: string;
      isBinary?: boolean;
    }) => {
      const lower = payload.name.toLowerCase();
      const isModelText = lower.endsWith('.inp');
      const isModelNet = lower.endsWith('.net');
      let f: File;
      if (payload.isBinary && payload.base64) {
        const binStr = atob(payload.base64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
        f = new File([bytes], payload.name, { type: 'application/octet-stream' });
      } else {
        f = new File([payload.content ?? ''], payload.name, {
          type: isModelText ? 'text/plain' : 'application/json',
        });
      }
      const isWritableProjectFile =
        !payload.isBinary &&
        (lower.endsWith('.idpnet.json') ||
          lower.endsWith('.indopanet.json') ||
          lower.endsWith('.indopanet'));
      activeFileHandleRef.current = isWritableProjectFile
        ? {
            name: payload.name,
            electronPath: payload.filePath,
            createWritable: async () => ({
              write: async (buf: string) => {
                await bridge.saveFileDialog?.({
                  suggestedName: payload.name,
                  content: buf,
                  existingPath: payload.filePath,
                });
              },
              close: async () => {},
            }),
          }
        : null;
      setWelcomeOpen(false);
      if (isModelText || isModelNet) {
        await handleImportInpFile(f);
      } else {
        await handleImportGeoJsonFile(f);
      }
    };

    bridge.consumePendingFile?.().then((pending) => {
      if (pending) {
        void handleDesktopFile(pending);
      }
    });

    const unsub = bridge.onOpenExternalFile?.((payload) => {
      void handleDesktopFile(payload);
    });
    return () => {
      unsub?.();
    };
  }, [handleImportInpFile, handleImportGeoJsonFile]);

  const handlePickFromDisk = useCallback(async () => {
    const picked = await pickLocalProjectFile();
    if (picked.status === 'cancelled') return;
    if (picked.status === 'fallback-needed') {
      fallbackFileInputRef.current?.click();
      return;
    }
    const lowerName = picked.file.name.toLowerCase();
    const isWritableProjectFile =
      lowerName.endsWith('.idpnet.json') ||
      lowerName.endsWith('.indopanet.json') ||
      lowerName.endsWith('.indopanet');
    activeFileHandleRef.current = isWritableProjectFile ? (picked.handle ?? null) : null;
    if (lowerName.endsWith('.inp') || lowerName.endsWith('.net')) {
      await handleImportInpFile(picked.file);
    } else {
      await handleImportGeoJsonFile(picked.file);
    }
  }, [handleImportInpFile, handleImportGeoJsonFile]);

  const handleSaveLocalFile = useCallback(
    async (forceSaveAs = false) => {
      const slug = network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'jaringan_indopanet';
      const suggestedName = activeLocalFileName?.endsWith('.json')
        ? activeLocalFileName.replace(/\.indopanet\.json$/i, '.idpnet.json')
        : `${slug}.idpnet.json`;
      const payload = buildIndopanetProjectPayload(network);
      const handleName = activeFileHandleRef.current?.name.toLowerCase() ?? '';
      const canOverwriteInPlace =
        handleName.endsWith('.idpnet.json') ||
        handleName.endsWith('.indopanet.json') ||
        handleName.endsWith('.indopanet');
      const outcome = await saveToLocalDisk({
        suggestedName,
        content: payload,
        existingHandle: canOverwriteInPlace ? activeFileHandleRef.current : null,
        forceSaveAs,
      });
      if ('cancelled' in outcome) return;

      if (outcome.handle) activeFileHandleRef.current = outcome.handle;
      setActiveLocalFileName(outcome.savedName);
      setLocalProjects(upsertLocalRecentProject(network, basemap, gisOverlayRaw, outcome.savedName));
      setIsDirty(false);
      showToast(
        outcome.method === 'fs-access'
          ? lang === 'en'
            ? `Saved directly to local disk "${outcome.savedName}".`
            : `Disimpan langsung ke disk lokal "${outcome.savedName}".`
          : lang === 'en'
            ? `Project downloaded to local disk as "${outcome.savedName}".`
            : `Proyek diunduh ke disk lokal sebagai "${outcome.savedName}".`
      );
    },
    [network, activeLocalFileName, basemap, gisOverlayRaw, lang, showToast]
  );

  const handleCompleteZoneImport = useCallback(
    (zones: ZonePolygon[]): ZoneImportSummary => {
      const result = tagNetworkAssetsWithZones(networkRef.current, zones);
      commitNetwork(() => result.network);
      setShowZones(true);
      setZoneColorBy('label');
      setBasemap((prev) => (prev === 'cad-grid' ? (darkMode ? 'carto-dark' : 'carto-light') : prev));

      const bbox = computeZonesBoundingBox(zones);
      if (bbox && (Object.keys(result.network.nodes).length === 0 || result.taggedNodes === 0)) {
        setFocusTarget({
          lat: (bbox[0][0] + bbox[1][0]) * 0.5,
          lng: (bbox[0][1] + bbox[1][1]) * 0.5,
          bounds: bbox,
          ts: Date.now(),
        });
      }

      showToast(
        lang === 'en'
          ? `Imported ${zones.length} zone(s) (${result.taggedNodes} nodes, ${result.taggedCustomers} customers tagged).`
          : `Diimpor ${zones.length} zona (${result.taggedNodes} node, ${result.taggedCustomers} pelanggan ditandai).`
      );

      return {
        zoneCount: zones.length,
        taggedNodes: result.taggedNodes,
        taggedLinks: result.taggedLinks,
        taggedCustomers: result.taggedCustomers,
      };
    },
    [commitNetwork, darkMode, lang, showToast]
  );

  const handleImportSensorFiles = useCallback(
    async (files: File[]) => {
      if (!files || files.length === 0) return;
      try {
        const parsedObs: SensorObservation[] = [];

        const parseSensorText = (entryName: string, text: string, batchTag: string) => {
          if (entryName.toLowerCase().endsWith('.json')) {
            const data = JSON.parse(text);
            const arr = Array.isArray(data)
              ? data
              : Array.isArray((data as { observations?: unknown[] })?.observations)
                ? (data as { observations: unknown[] }).observations
                : [];
            arr.forEach((rawItem, idx) => {
              const item = rawItem as Record<string, unknown>;
              const assetId = String(
                item.assetId || item.id || item.nodeId || item.linkId || ''
              ).trim();
              const val = Number(item.value);
              if (!assetId || !Number.isFinite(val)) return;
              const isLink = Boolean(network.links[assetId]);
              parsedObs.push({
                id: `obs_${batchTag}_${idx}`,
                assetKind: isLink ? 'link' : 'node',
                assetId,
                metric: isLink || item.metric === 'flow' ? 'flow' : 'pressure',
                value: val,
                timestamp: String(item.timestamp || '00:00'),
              });
            });
            return;
          }

          const lines = text
            .split(/\r?\n/)
            .map((l) => l.trim())
            .filter(Boolean);
          if (lines.length < 2) return;
          const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
          const idIdx = headers.findIndex(
            (h) => h === 'id' || h === 'asset_id' || h === 'node' || h === 'link'
          );
          const metricIdx = headers.findIndex((h) => h === 'metric' || h === 'parameter');
          const valIdx = headers.findIndex((h) => h === 'value' || h === 'nilai');
          const tsIdx = headers.findIndex((h) => h === 'timestamp' || h === 'time' || h === 'waktu');
          if (idIdx === -1 || valIdx === -1) return;

          for (let i = 1; i < lines.length; i++) {
            const cols = lines[i].split(',').map((c) => c.trim());
            const assetId = cols[idIdx];
            const val = Number(cols[valIdx]);
            if (!assetId || !Number.isFinite(val)) continue;
            const isLink = Boolean(network.links[assetId]);
            const metricRaw = metricIdx >= 0 ? cols[metricIdx]?.toLowerCase() : '';
            parsedObs.push({
              id: `obs_${batchTag}_${i}`,
              assetKind: isLink ? 'link' : 'node',
              assetId,
              metric: isLink || metricRaw === 'flow' ? 'flow' : 'pressure',
              value: val,
              timestamp: tsIdx >= 0 && cols[tsIdx] ? cols[tsIdx] : '00:00',
            });
          }
        };

        for (let fIdx = 0; fIdx < files.length; fIdx++) {
          const file = files[fIdx];
          if (file.name.toLowerCase().endsWith('.zip')) {
            const entries = await parseZipArchive(await file.arrayBuffer());
            const decoder = new TextDecoder('utf-8');
            entries.forEach((entry, eIdx) => {
              const lower = entry.path.toLowerCase();
              if (lower.endsWith('.csv') || lower.endsWith('.json') || lower.endsWith('.txt')) {
                parseSensorText(entry.path, decoder.decode(entry.bytes), `${fIdx}_${eIdx}`);
              }
            });
          } else {
            const text = await file.text();
            parseSensorText(file.name, text, `${fIdx}_0`);
          }
        }

        if (parsedObs.length === 0) {
          throw new Error(
            lang === 'en'
              ? 'No valid sensor observation rows found in selected file(s).'
              : 'Tidak ada baris data sensor valid yang ditemukan pada berkas terpilih.'
          );
        }

        setSensorObservations(parsedObs);
        const curTs = simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0];
        let matched = 0;
        let errSum = 0;
        if (curTs) {
          for (const obs of parsedObs) {
            if (obs.assetKind === 'node' && curTs.nodes[obs.assetId]) {
              errSum += Math.abs(curTs.nodes[obs.assetId].pressure - obs.value);
              matched++;
            } else if (obs.assetKind === 'link' && curTs.links[obs.assetId]) {
              errSum += Math.abs(Math.abs(curTs.links[obs.assetId].flow) - Math.abs(obs.value));
              matched++;
            }
          }
        }
        const maeText = matched > 0 ? ` — MAE vs model: ${(errSum / matched).toFixed(2)}` : '';
        showToast(
          lang === 'en'
            ? `${parsedObs.length} sensor record(s) loaded from ${files.length} file(s) (${matched} matched${maeText}).`
            : `${parsedObs.length} rekaman sensor dimuat dari ${files.length} berkas (${matched} aset cocok${maeText}).`
        );
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Failed to read sensor data file.'
              : 'Gagal membaca berkas data sensor.'
        );
      }
    },
    [network.links, simResult, timestepIndex, lang, showToast]
  );

  // Collections Left Panel: Selection Sets & Bookmarks CRUD
  const handleSaveSelectionSet = useCallback(
    (name: string) => {
      if (selectedAssets.length === 0) return;
      const rec: SelectionSetRecord = {
        id: `sel_${Date.now()}`,
        name: name.trim(),
        items: [...selectedAssets],
        createdAt: new Date().toISOString(),
      };
      commitNetwork((prev) => ({
        ...prev,
        selectionSets: [rec, ...(prev.selectionSets ?? [])],
      }));
      showToast(
        lang === 'en'
          ? `Selection set "${rec.name}" saved (${rec.items.length} assets).`
          : `Selection set "${rec.name}" disimpan (${rec.items.length} aset).`
      );
    },
    [selectedAssets, commitNetwork, lang, showToast]
  );

  const handleApplySelectionSet = useCallback(
    (setRec: SelectionSetRecord) => {
      const valid = setRec.items.filter((item) => {
        if (item.kind === 'node') return Boolean(network.nodes[item.id]);
        if (item.kind === 'link') return Boolean(network.links[item.id]);
        return Boolean(network.customerPoints?.[item.id]);
      });
      handleSelectAssets(valid);
      let latSum = 0;
      let lngSum = 0;
      let count = 0;
      for (const item of valid) {
        if (item.kind === 'node' && network.nodes[item.id]) {
          latSum += network.nodes[item.id].lat;
          lngSum += network.nodes[item.id].lng;
          count++;
        } else if (item.kind === 'customer' && network.customerPoints?.[item.id]) {
          latSum += network.customerPoints[item.id].lat;
          lngSum += network.customerPoints[item.id].lng;
          count++;
        } else if (item.kind === 'link' && network.links[item.id]) {
          const l = network.links[item.id];
          const n1 = network.nodes[l.fromNode];
          const n2 = network.nodes[l.toNode];
          if (n1 && n2) {
            latSum += (n1.lat + n2.lat) / 2;
            lngSum += (n1.lng + n2.lng) / 2;
            count++;
          }
        }
      }
      if (count > 0) {
        setFocusTarget({ lat: latSum / count, lng: lngSum / count, zoom: 15, ts: Date.now() });
      }
      showToast(
        lang === 'en'
          ? `Applied "${setRec.name}" (${valid.length} asset(s)).`
          : `Selection set "${setRec.name}" diterapkan (${valid.length} aset).`
      );
    },
    [network.nodes, network.links, network.customerPoints, handleSelectAssets, lang, showToast]
  );

  const handleRenameSelectionSet = useCallback(
    (id: string, name: string) => {
      commitNetwork((prev) => ({
        ...prev,
        selectionSets: (prev.selectionSets ?? []).map((s) =>
          s.id === id ? { ...s, name: name.trim() || s.name } : s
        ),
      }));
    },
    [commitNetwork]
  );

  const handleDeleteSelectionSet = useCallback(
    (id: string) => {
      commitNetwork((prev) => ({
        ...prev,
        selectionSets: (prev.selectionSets ?? []).filter((s) => s.id !== id),
      }));
      showToast(lang === 'en' ? 'Selection set removed.' : 'Selection set dihapus.');
    },
    [commitNetwork, lang, showToast]
  );

  const handleSaveBookmark = useCallback(
    (name: string) => {
      const bm: MapBookmark = {
        id: `bm_${Date.now()}`,
        name: name.trim(),
        lat: Number(currentViewport.lat.toFixed(6)),
        lng: Number(currentViewport.lng.toFixed(6)),
        zoom: currentViewport.zoom,
      };
      commitNetwork((prev) => ({
        ...prev,
        bookmarks: [bm, ...(prev.bookmarks ?? [])],
      }));
      showToast(
        lang === 'en'
          ? `Map bookmark "${bm.name}" saved.`
          : `Bookmark peta "${bm.name}" disimpan.`
      );
    },
    [currentViewport, commitNetwork, lang, showToast]
  );

  const handleFocusBookmark = useCallback(
    (bm: MapBookmark) => {
      setFocusTarget({ lat: bm.lat, lng: bm.lng, zoom: bm.zoom, ts: Date.now() });
      showToast(
        lang === 'en' ? `Navigated to bookmark "${bm.name}".` : `Menuju bookmark "${bm.name}".`
      );
    },
    [lang, showToast]
  );

  const handleDeleteBookmark = useCallback(
    (id: string) => {
      commitNetwork((prev) => ({
        ...prev,
        bookmarks: (prev.bookmarks ?? []).filter((b) => b.id !== id),
      }));
      showToast(lang === 'en' ? 'Bookmark deleted.' : 'Bookmark peta dihapus.');
    },
    [commitNetwork, lang, showToast]
  );

  const handleSaveSymbologyTheme = useCallback(
    (name: string) => {
      const theme: SymbologyTheme = {
        id: `thm_${Date.now()}`,
        name,
        nodeColorBy,
        nodeRangeMode,
        nodeRamp,
        nodeClasses,
        nodePaletteMode,
        nodeReversed,
        nodeManualBreaks: [...nodeManualBreaks],
        nodeManualColors: [...nodeManualColors],
        nodeSizeMode,
        nodeLabelBy,
        linkColorBy,
        linkRangeMode,
        linkRamp,
        linkClasses,
        linkPaletteMode,
        linkReversed,
        linkManualBreaks: [...linkManualBreaks],
        linkManualColors: [...linkManualColors],
        linkLabelBy,
      };
      setSavedThemes((prev) => {
        const next = [theme, ...prev.filter((t) => t.name !== name)];
        try {
          localStorage.setItem(SYMBOLOGY_THEMES_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setActiveThemeId(theme.id);
      showToast(
        lang === 'en'
          ? `Symbology theme "${name}" saved locally.`
          : `Tema simbologi "${name}" disimpan lokal.`
      );
    },
    [
      nodeColorBy,
      nodeRangeMode,
      nodeRamp,
      nodeClasses,
      nodePaletteMode,
      nodeReversed,
      nodeManualBreaks,
      nodeManualColors,
      nodeSizeMode,
      nodeLabelBy,
      linkColorBy,
      linkRangeMode,
      linkRamp,
      linkClasses,
      linkPaletteMode,
      linkReversed,
      linkManualBreaks,
      linkManualColors,
      linkLabelBy,
      lang,
      showToast,
    ]
  );

  const handleSelectSymbologyTheme = useCallback(
    (themeId: string) => {
      setActiveThemeId(themeId);
      if (themeId === 'new-theme') return;
      const found = savedThemes.find((t) => t.id === themeId);
      if (found) {
        setNodeColorBy(found.nodeColorBy);
        setNodeRangeMode(found.nodeRangeMode);
        setNodeRamp(found.nodeRamp);
        setNodeClasses(found.nodeClasses ?? 5);
        setNodePaletteMode(found.nodePaletteMode ?? 'continuous');
        setNodeReversed(Boolean(found.nodeReversed));
        setNodeManualBreaks(found.nodeManualBreaks ?? []);
        setNodeManualColors(found.nodeManualColors ?? []);
        setNodeSizeMode(found.nodeSizeMode);
        setNodeLabelBy(found.nodeLabelBy);
        setLinkColorBy(found.linkColorBy);
        setLinkRangeMode(found.linkRangeMode);
        setLinkRamp(found.linkRamp);
        setLinkClasses(found.linkClasses ?? 5);
        setLinkPaletteMode(found.linkPaletteMode ?? 'continuous');
        setLinkReversed(Boolean(found.linkReversed));
        setLinkManualBreaks(found.linkManualBreaks ?? []);
        setLinkManualColors(found.linkManualColors ?? []);
        setLinkLabelBy(found.linkLabelBy);
        showToast(
          lang === 'en' ? `Theme "${found.name}" applied.` : `Tema "${found.name}" diterapkan.`
        );
      }
    },
    [savedThemes, lang, showToast]
  );

  const handleClearSymbologyTheme = useCallback(() => {
    setActiveThemeId('new-theme');
    setNodeColorBy('none');
    setLinkColorBy('none');
    setNodeLabelBy('none');
    setLinkLabelBy('none');
    setNodeReversed(false);
    setLinkReversed(false);
    setNodeManualBreaks([]);
    setNodeManualColors([]);
    setLinkManualBreaks([]);
    setLinkManualColors([]);
    showToast(lang === 'en' ? 'Symbology theme cleared.' : 'Simbologi tema dibersihkan.');
  }, [lang, showToast]);

  const handleDeleteSymbologyTheme = useCallback(
    (themeId: string) => {
      if (themeId === 'new-theme') return;
      const target = savedThemes.find((t) => t.id === themeId);
      if (!target) return;
      setSavedThemes((prev) => {
        const next = prev.filter((t) => t.id !== themeId);
        try {
          localStorage.setItem(SYMBOLOGY_THEMES_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      if (activeThemeId === themeId) {
        setActiveThemeId('new-theme');
      }
      showToast(
        lang === 'en'
          ? `Symbology theme "${target.name}" deleted.`
          : `Tema simbologi "${target.name}" dihapus.`
      );
    },
    [savedThemes, activeThemeId, lang, showToast]
  );

  const handleLoadProjectRecord = useCallback(
    (record: LocalProjectRecord) => {
      userTouchedModelRef.current = true;
      try {
        const parsed = parseInpFile(record.inpContent, record.name);
        parsed.id = record.id;
        parsed.name = record.name;
        parsed.description = record.description;
        activeFileHandleRef.current = null;
        setActiveLocalFileName(record.fileName || null);
        networkRef.current = parsed;
        setNetwork(parsed);
        setDisplayLengthUnit(getUnitConversion(parsed.options.flowUnits).isSI ? 'm' : 'ft');
        setBasemap(record.basemap);
        if (record.gisOverlayGeoJson) {
          try {
            setGisOverlay(JSON.parse(record.gisOverlayGeoJson));
            setGisOverlayRaw(record.gisOverlayGeoJson);
          } catch {
            setGisOverlay(null);
          }
        }
        resetHistory();
        setSelectedAssets([]);
        setScenarios([]);
        setActiveScenarioId(null);
        setIsDirty(false);
        runHydraulicSimulationAsync(parsed, { lang })
          .then((res) => {
            setSimResult(res);
            setBaseSummary(res.summary);
            setTimestepIndex(0);
          })
          .catch(() => {
            setSimResult(null);
            setBaseSummary(null);
          });
        showToast(
          lang === 'en'
            ? `Local draft "${record.name}" loaded.`
            : `Draf lokal "${record.name}" dimuat.`
        );
      } catch {
        showToast(lang === 'en' ? 'Failed to load project draft.' : 'Gagal memuat draf proyek.');
      }
    },
    [lang, resetHistory, showToast]
  );

  const handleStartNewEmptyProject = useCallback(() => {
    userTouchedModelRef.current = true;
    const fresh = buildEmptyNetwork(lang === 'en' ? 'New Indopanet Project' : 'Proyek Baru Indopanet');
    activeFileHandleRef.current = null;
    setActiveLocalFileName(null);
    networkRef.current = fresh;
    setNetwork(fresh);
    setDisplayLengthUnit(getUnitConversion(fresh.options.flowUnits).isSI ? 'm' : 'ft');
    resetHistory();
    setSelectedAssets([]);
    setSimResult(null);
    setBaseSummary(null);
    setScenarios([]);
    setActiveScenarioId(null);
    setIsDirty(false);
    showToast(
      lang === 'en'
        ? 'Blank project created. Start drawing nodes and pipes anywhere in Indonesia.'
        : 'Proyek kosong baru dibuat. Mulai gambar junction & pipa di peta Indonesia.'
    );
  }, [lang, showToast]);

  const handleLoadDemoScenario = useCallback(
    (scenario: DemoSimulationScenario, autoSimulate: boolean) => {
      userTouchedModelRef.current = true;
      if (simAbortRef.current) {
        simAbortRef.current.abort();
        simAbortRef.current = null;
      }
      const demoNet = scenario.buildNetwork();
      activeFileHandleRef.current = null;
      setActiveLocalFileName(null);
      networkRef.current = demoNet;
      setNetwork(demoNet);
      setDisplayLengthUnit(getUnitConversion(demoNet.options.flowUnits).isSI ? 'm' : 'ft');
      resetHistory();
      setSelectedAssets([]);
      setElevationProfileLinkIds([]);
      setScenarios([]);
      setActiveScenarioId(null);
      setIsPlayingEps(false);
      setTimestepIndex(0);
      setIsDirty(false);

      // Automatically match node symbology for water quality / water age demos
      if (demoNet.options.qualityType === 'CHEMICAL') {
        setNodeColorBy('quality');
        setNodeLabelBy('quality');
      } else if (demoNet.options.qualityType === 'AGE') {
        setNodeColorBy('waterAge');
        setNodeLabelBy('waterAge');
      } else {
        setNodeColorBy('pressure');
        setNodeLabelBy('pressure');
      }
      setLinkColorBy('flow');
      setLinkLabelBy('flow');

      // Fit map viewport directly onto the demo's real Indonesian coordinates
      const demoNodes = Object.values(demoNet.nodes);
      if (demoNodes.length > 0) {
        let minLat = demoNodes[0].lat;
        let maxLat = demoNodes[0].lat;
        let minLng = demoNodes[0].lng;
        let maxLng = demoNodes[0].lng;
        for (const n of demoNodes) {
          if (n.lat < minLat) minLat = n.lat;
          if (n.lat > maxLat) maxLat = n.lat;
          if (n.lng < minLng) minLng = n.lng;
          if (n.lng > maxLng) maxLng = n.lng;
        }
        const span = Math.max(maxLat - minLat, maxLng - minLng);
        const zoom =
          span > 0.08 ? 13 : span > 0.025 ? 14 : span > 0.01 ? 15 : 16;
        setFocusTarget({
          lat: (minLat + maxLat) / 2,
          lng: (minLng + maxLng) / 2,
          zoom,
          ts: Date.now(),
        });
      }

      if (!autoSimulate) {
        setSimResult(null);
        setBaseSummary(null);
        showToast(
          lang === 'en'
            ? `Demo #${scenario.number} "${scenario.titleEn}" loaded. Click Simulate to run EPANET 2.2.`
            : `Demo #${scenario.number} "${scenario.titleId}" dimuat. Klik Simulasikan untuk menjalankan EPANET 2.2.`
        );
        return;
      }

      const ctrl = new AbortController();
      simAbortRef.current = ctrl;
      setIsSimulating(true);
      setSimProgressPct(15);
      setSimProgressLabel(lang === 'en' ? 'Running demo simulation...' : 'Menjalankan simulasi demo...');
      runHydraulicSimulationAsync(demoNet, {
        signal: ctrl.signal,
        lang,
        onProgress: (pct, label) => {
          setSimProgressPct(pct);
          setSimProgressLabel(label);
        },
      })
        .then((res) => {
          if (ctrl.signal.aborted) return;
          setSimResult(res);
          setBaseSummary(res.summary);
          setTimestepIndex(0);
          showToast(
            lang === 'en'
              ? `Demo #${scenario.number} "${scenario.titleEn}" simulated (${res.timesteps.length} step${res.timesteps.length > 1 ? 's' : ''}).`
              : `Demo #${scenario.number} "${scenario.titleId}" berhasil disimulasikan (${res.timesteps.length} langkah waktu).`
          );
        })
        .catch(() => {
          if (!ctrl.signal.aborted) {
            setSimResult(null);
            setBaseSummary(null);
            showToast(lang === 'en' ? 'Failed to run demo simulation.' : 'Gagal menjalankan simulasi demo.');
          }
        })
        .finally(() => {
          if (simAbortRef.current === ctrl) simAbortRef.current = null;
          setIsSimulating(false);
        });
    },
    [lang, resetHistory, showToast]
  );

  // Scripts Execution (17 Example Scripts + Custom Editor)
  const handleRunScript = useCallback(
    (overrideCode?: string, title?: string) => {
      const code = overrideCode ?? scriptCode;
      const nodeLinkSelection = selectedAssets.filter(
        (s): s is { kind: 'node' | 'link'; id: string } => s.kind === 'node' || s.kind === 'link'
      );
      const result = runEpanetScript(
        code,
        network,
        simResult,
        timestepIndex,
        nodeLinkSelection,
        (fromId, toId) => findHydraulicPath(network, fromId, toId)
      );
      setActiveScriptTitle(title ?? (lang === 'en' ? 'Custom JS Script' : 'Skrip JS Kustom'));
      setScriptOutput(result);
      if (result.modifiedNetwork) {
        commitNetwork(() => result.modifiedNetwork!);
      }
      if (result.newSelection) {
        handleSelectAssets(result.newSelection);
      }
      setBottomTab('scripts');
      setBottomPanelOpen(true);
      setScriptModalOpen(true);
      if (result.error) {
        showToast(lang === 'en' ? `Script error: ${result.error}` : `Kesalahan skrip: ${result.error}`);
      } else if (result.toastMessage) {
        showToast(result.toastMessage);
      } else {
        showToast(
          lang === 'en'
            ? 'Script executed successfully.'
            : 'Skrip berhasil dijalankan.'
        );
      }
    },
    [
      scriptCode,
      network,
      simResult,
      timestepIndex,
      selectedAssets,
      commitNetwork,
      handleSelectAssets,
      lang,
      showToast,
    ]
  );

  // Scenarios (Branching Pro feature)
  const handleCreateScenario = useCallback(
    async (name: string, demandMult: number) => {
      const variantNet: HydraulicNetwork = {
        ...network,
        options: { ...network.options, demandMultiplier: demandMult },
      };
      try {
        const res = await runHydraulicSimulationAsync(variantNet, { lang });
        const rec: ScenarioRecord = {
          id: `scn_${Date.now()}`,
          name,
          notes: `Demand ×${demandMult}`,
          demandMultiplier: demandMult,
          inpContent: exportToInp(variantNet),
          createdAt: new Date().toISOString(),
          summary: res.summary,
        };
        setScenarios((prev) => [rec, ...prev]);
        setScenariosEnabled(true);
        setActiveScenarioId(rec.id);
        showToast(lang === 'en' ? `Scenario "${name}" saved.` : `Skenario "${name}" disimpan.`);
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Failed to simulate scenario.'
              : 'Gagal mensimulasikan skenario.'
        );
      }
    },
    [network, lang, showToast]
  );

  const handleLoadScenario = useCallback(
    async (sc: ScenarioRecord) => {
      userTouchedModelRef.current = true;
      const parsed = parseInpFile(sc.inpContent, network.name);
      parsed.id = network.id;
      setNetwork(parsed);
      setActiveScenarioId(sc.id);
      try {
        const res = await runHydraulicSimulationAsync(parsed, { lang });
        setSimResult(res);
        setTimestepIndex(0);
      } catch {
        setSimResult(null);
      }
      showToast(
        lang === 'en'
          ? `Scenario branch "${sc.name}" is active.`
          : `Cabang skenario "${sc.name}" aktif.`
      );
    },
    [network.id, network.name, lang, showToast]
  );

  const handleDuplicateScenario = useCallback(
    (sc: ScenarioRecord) => {
      const copy: ScenarioRecord = {
        ...sc,
        id: `scn_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        name: `${sc.name} (${lang === 'en' ? 'Copy' : 'Salinan'})`,
        createdAt: new Date().toISOString(),
      };
      setScenarios((prev) => [copy, ...prev]);
      setScenariosEnabled(true);
      setActiveScenarioId(copy.id);
      showToast(
        lang === 'en'
          ? `Scenario "${copy.name}" duplicated.`
          : `Skenario "${copy.name}" diduplikasi.`
      );
    },
    [lang, showToast]
  );

  const handleSelectScenarioFromBar = useCallback(
    async (id: string | null) => {
      setActiveScenarioId(id);
      if (!id) {
        const base = { ...network, options: { ...network.options, demandMultiplier: 1 } };
        setNetwork(base);
        try {
          const res = await runHydraulicSimulationAsync(base, { lang });
          setSimResult(res);
          setBaseSummary(res.summary);
        } catch {
          setSimResult(null);
        }
        showToast(
          lang === 'en'
            ? 'Returned to Main branch (Demand ×1.0).'
            : 'Kembali ke cabang Main (Demand ×1.0).'
        );
        return;
      }
      const found = scenarios.find((s) => s.id === id);
      if (found) await handleLoadScenario(found);
    },
    [network, scenarios, handleLoadScenario, lang, showToast]
  );

  const handleClearScenarioDelta = useCallback(() => {
    setScenarioDeltaReport(null);
    setHeatmapConfig((prev) =>
      prev.metric === 'deltaPressure'
        ? { ...prev, metric: 'pressure', rampId: 'epanet-jet', enabled: false }
        : prev
    );
  }, []);

  const handleCompareScenarioDelta = useCallback(
    async (sc: ScenarioRecord) => {
      if (!simResult || simResult.timesteps.length === 0) {
        showToast(
          lang === 'en'
            ? 'Run a simulation on the active model first.'
            : 'Jalankan simulasi pada model aktif terlebih dahulu.'
        );
        return;
      }
      setIsComparingScenarioId(sc.id);
      try {
        const parsedScenario = parseInpFile(sc.inpContent, `${network.name} - ${sc.name}`);
        const scenSim = await runHydraulicSimulationAsync(parsedScenario, { lang });
        const report = computeScenarioPressureDelta(
          network,
          simResult,
          scenSim,
          timestepIndex,
          sc.id,
          sc.name
        );
        setScenarioDeltaReport(report);
        setHeatmapConfig((prev) => ({
          ...prev,
          enabled: true,
          metric: 'deltaPressure',
          rampId: 'diverging-rd-bu',
        }));
        showToast(
          lang === 'en'
            ? `ΔP map active for "${sc.name}" (${report.minDelta.toFixed(1)} to ${report.maxDelta > 0 ? '+' : ''}${report.maxDelta.toFixed(1)} ${report.pressureUnit}).`
            : `Peta ΔP aktif untuk "${sc.name}" (${report.minDelta.toFixed(1)} s/d ${report.maxDelta > 0 ? '+' : ''}${report.maxDelta.toFixed(1)} ${report.pressureUnit}).`
        );
      } catch (err) {
        showToast(
          err instanceof Error
            ? err.message
            : lang === 'en'
              ? 'Failed to compute scenario Δ pressure.'
              : 'Gagal menghitung selisih tekanan skenario.'
        );
      } finally {
        setIsComparingScenarioId(null);
      }
    },
    [network, simResult, timestepIndex, lang, showToast]
  );

  // Clear stale ΔP comparison when switching to a different project/network
  useEffect(() => {
    setScenarioDeltaReport(null);
    setHeatmapConfig((prev) =>
      prev.metric === 'deltaPressure'
        ? { ...prev, metric: 'pressure', rampId: 'epanet-jet' }
        : prev
    );
  }, [network.id]);

  const handleFocusIssue = useCallback(
    (issue: ReviewIssue) => {
      if (issue.assetKind === 'node' || issue.assetKind === 'link') {
        if (issue.assetId) handleFocusAsset(issue.assetKind, issue.assetId);
      } else if (issue.lat !== undefined && issue.lng !== undefined) {
        setFocusTarget({ lat: issue.lat, lng: issue.lng, zoom: 17, ts: Date.now() });
      }
    },
    [handleFocusAsset]
  );

  const handleSelectSubnetwork = useCallback(
    (subnet: ConnectivitySubnetwork) => {
      const items: AssetSelectionItem[] = [
        ...subnet.linkIds.map((id) => ({ kind: 'link' as const, id })),
        ...subnet.nodeIds.map((id) => ({ kind: 'node' as const, id })),
      ];
      handleSelectAssets(items);
      if (
        Number.isFinite(subnet.bounds.minLat) &&
        Number.isFinite(subnet.bounds.maxLat) &&
        Number.isFinite(subnet.bounds.minLng) &&
        Number.isFinite(subnet.bounds.maxLng)
      ) {
        const centerLat = (subnet.bounds.minLat + subnet.bounds.maxLat) / 2;
        const centerLng = (subnet.bounds.minLng + subnet.bounds.maxLng) / 2;
        const latSpan = Math.max(0.0004, subnet.bounds.maxLat - subnet.bounds.minLat);
        const lngSpan = Math.max(0.0004, subnet.bounds.maxLng - subnet.bounds.minLng);
        setFocusTarget({
          lat: centerLat,
          lng: centerLng,
          zoom: 18,
          bounds: [
            [subnet.bounds.minLat - latSpan * 0.25, subnet.bounds.minLng - lngSpan * 0.25],
            [subnet.bounds.maxLat + latSpan * 0.25, subnet.bounds.maxLng + lngSpan * 0.25],
          ],
          ts: Date.now(),
        });
      }
      setRightTab('asset');
      if (typeof window !== 'undefined' && window.innerWidth >= 768) {
        setRightPanelOpen(true);
      }
    },
    [handleSelectAssets]
  );

  const handleSimulateIsolationClose = useCallback(
    async (linkId: string) => {
      const target = network.links[linkId];
      if (!target) return;
      const updatedNet: HydraulicNetwork = {
        ...network,
        links: {
          ...network.links,
          [linkId]: { ...target, status: 'Closed' } as NetworkLink,
        },
      };
      commitNetwork(() => updatedNet);
      try {
        const res = await runHydraulicSimulationAsync(updatedNet, { lang });
        setSimResult(res);
        setTimestepIndex(0);
        showToast(
          lang === 'en'
            ? `Link ${linkId} closed & network re-simulated.`
            : `Link ${linkId} ditutup & jaringan disimulasikan ulang.`
        );
      } catch {
        showToast(lang === 'en' ? `Link ${linkId} closed.` : `Link ${linkId} ditutup.`);
      }
    },
    [network, commitNetwork, lang, showToast]
  );

  const handleApplyCalibrationSuggestions = useCallback(
    async (accepted: CalibrationSuggestion[]) => {
      if (accepted.length === 0) return;
      const nextNet = {
        ...network,
        links: { ...network.links },
        options: { ...network.options },
      };
      for (const s of accepted) {
        if (s.assetKind === 'network' && s.parameter === 'demandMultiplier') {
          nextNet.options = { ...nextNet.options, demandMultiplier: s.suggestedValue };
        } else if (s.assetKind === 'pipe' && s.parameter === 'roughness') {
          const cur = nextNet.links[s.assetId];
          if (cur && cur.type === 'pipe') {
            nextNet.links[s.assetId] = { ...cur, roughness: s.suggestedValue };
          }
        }
      }
      commitNetwork(() => nextNet);
      try {
        const res = await runHydraulicSimulationAsync(nextNet, { lang });
        setSimResult(res);
        setTimestepIndex(0);
        showToast(
          lang === 'en'
            ? `${accepted.length} calibration parameter(s) applied & simulated.`
            : `${accepted.length} parameter kalibrasi diterapkan & disimulasikan.`
        );
      } catch {
        showToast(
          lang === 'en'
            ? `${accepted.length} calibration parameter(s) applied.`
            : `${accepted.length} parameter kalibrasi diterapkan.`
        );
      }
    },
    [network, commitNetwork, lang, showToast]
  );

  useEffect(() => {
    setAutoCalResult(null);
    setCriticalBatchResults(null);
  }, [network.id]);

  const handleRunAutoCalibration = useCallback(async () => {
    if (!simResult || sensorObservations.length === 0 || isAutoCalibrating) return;
    setIsAutoCalibrating(true);
    try {
      const result = await runAutoCalibration(
        network,
        simResult,
        timestepIndex,
        sensorObservations,
        (candidateNet) => runSandboxSimulationAsync(candidateNet, { lang }),
        { maxEvaluations: 16, lang }
      );
      setAutoCalResult(result);
      if (result.finalRmse + 1e-4 < result.initialRmse) {
        commitNetwork(() => result.calibratedNetwork);
        setSimResult(result.calibratedSim);
        showToast(
          lang === 'en'
            ? `Auto-calibration done: RMSE ${result.initialRmse.toFixed(2)} → ${result.finalRmse.toFixed(2)} (-${result.improvementPct.toFixed(0)}%).`
            : `Auto-kalibrasi selesai: RMSE ${result.initialRmse.toFixed(2)} → ${result.finalRmse.toFixed(2)} (-${result.improvementPct.toFixed(0)}%).`
        );
      } else {
        showToast(
          lang === 'en'
            ? `Model is already near optimal (RMSE ${result.initialRmse.toFixed(2)}).`
            : `Model sudah mendekati optimal (RMSE ${result.initialRmse.toFixed(2)}).`
        );
      }
    } catch {
      showToast(
        lang === 'en' ? 'Auto-calibration failed.' : 'Auto-kalibrasi gagal dijalankan.'
      );
    } finally {
      setIsAutoCalibrating(false);
    }
  }, [network, simResult, timestepIndex, sensorObservations, isAutoCalibrating, commitNetwork, lang, showToast]);

  const handleRunCriticalBatch = useCallback(async () => {
    if (isRunningCriticalBatch) return;
    setIsRunningCriticalBatch(true);
    try {
      const results = await runCriticalScenariosBatch(
        network,
        simResult,
        timestepIndex,
        (variantNet) => runSandboxSimulationAsync(variantNet, { lang })
      );
      setCriticalBatchResults(results);
      const critCount = results.filter((r) => r.status === 'kritis').length;
      showToast(
        lang === 'en'
          ? `Batch complete: ${results.length} scenarios (${critCount} critical).`
          : `Batch selesai: ${results.length} skenario (${critCount} kritis).`
      );
    } catch {
      showToast(
        lang === 'en'
          ? 'Critical scenario batch failed.'
          : 'Gagal menjalankan batch skenario kritis.'
      );
    } finally {
      setIsRunningCriticalBatch(false);
    }
  }, [network, simResult, timestepIndex, isRunningCriticalBatch, lang, showToast]);

  const handleSaveBatchScenario = useCallback(
    (item: CriticalBatchResult) => {
      const rec = buildScenarioRecordFromBatch(item, exportToInp(item.variantNetwork), lang);
      setScenarios((prev) => [rec, ...prev]);
      setScenariosEnabled(true);
      showToast(
        lang === 'en'
          ? `Saved "${rec.name}" to Scenarios.`
          : `"${rec.name}" disimpan ke daftar Skenario.`
      );
    },
    [lang, showToast]
  );

  const handleSaveAllBatchScenarios = useCallback(() => {
    if (!criticalBatchResults || criticalBatchResults.length === 0) return;
    const records = criticalBatchResults.map((item) =>
      buildScenarioRecordFromBatch(item, exportToInp(item.variantNetwork), lang)
    );
    setScenarios((prev) => [...records, ...prev]);
    setScenariosEnabled(true);
      showToast(
        lang === 'en'
          ? `Saved ${records.length} critical scenarios.`
          : `${records.length} skenario kritis disimpan.`
      );
    }, [criticalBatchResults, lang, showToast]);

  const handleSaveCrisisScenario = useCallback(
    (report: CrisisSimulationReport) => {
      const record = buildScenarioRecordFromCrisis(report, lang);
      setScenarios((prev) => [record, ...prev]);
      setScenariosEnabled(true);
      showToast(
        lang === 'en'
          ? `Saved crisis scenario: ${record.name}`
          : `Skenario darurat disimpan: ${record.name}`
      );
    },
    [lang, showToast]
  );

  // --- Opt-In Cloud Collaboration Lifecycle (Zero Firebase calls until opened or redirect return) ---
  const cloudFirebaseReady = useMemo(() => isFirebaseConfigured(), []);
  const cloudFirebaseProjectId = useMemo(() => getFirebaseProjectId(), []);

  useEffect(() => {
    if (!cloudFirebaseReady || !hasPendingGoogleRedirect()) return;
    let cancelled = false;
    setCloudCollabOpen(true);
    setCloudAuthBusy(true);
    void consumeGoogleRedirectResult().then(({ user, error, hadPendingRedirectButEmpty }) => {
      if (cancelled) return;
      setCloudAuthBusy(false);
      if (user) {
        setCloudUser(user);
        setCloudError(null);
      } else if (error) {
        setCloudError(
          formatFirestoreCollabError(error, lang, { projectId: cloudFirebaseProjectId })
        );
      } else if (hadPendingRedirectButEmpty) {
        setCloudError(
          formatFirestoreCollabError(
            { code: 'auth/redirect-session-lost' },
            lang,
            { projectId: cloudFirebaseProjectId }
          )
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, [cloudFirebaseReady, cloudFirebaseProjectId, lang]);

  useEffect(() => {
    if (!cloudCollabOpen || cloudAuthInitRef.current || !cloudFirebaseReady) return;
    cloudAuthInitRef.current = true;
    void testCloudConnection();
    void consumeGoogleRedirectResult().then(({ user, error, hadPendingRedirectButEmpty }) => {
      if (user) {
        setCloudUser(user);
        setCloudError(null);
      } else if (error) {
        setCloudError(
          formatFirestoreCollabError(error, lang, { projectId: cloudFirebaseProjectId })
        );
      } else if (hadPendingRedirectButEmpty) {
        setCloudError(
          formatFirestoreCollabError(
            { code: 'auth/redirect-session-lost' },
            lang,
            { projectId: cloudFirebaseProjectId }
          )
        );
      }
    });
    const unsub = subscribeAuthUser((u) => {
      setCloudUser(u);
    });
    return () => {
      unsub();
      cloudAuthInitRef.current = false;
    };
  }, [cloudCollabOpen, cloudFirebaseReady, cloudFirebaseProjectId, lang]);

  const refreshCloudProjects = useCallback(async () => {
    if (!cloudUser) return;
    setCloudSyncBusy(true);
    setCloudError(null);
    try {
      const [owned, joined] = await Promise.all([
        listOwnedCloudProjects(),
        listJoinedCloudProjects(),
      ]);
      setCloudOwnedProjects(owned);
      setCloudJoinedProjects(joined);
    } catch (err) {
      setCloudError(formatFirestoreCollabError(err, lang));
    } finally {
      setCloudSyncBusy(false);
    }
  }, [cloudUser, lang]);

  useEffect(() => {
    if (cloudCollabOpen && cloudUser) {
      void refreshCloudProjects();
    }
  }, [cloudCollabOpen, cloudUser, refreshCloudProjects]);

  const resetCloudSessionState = useCallback(() => {
    setCloudProjectId(null);
    setCloudProjectName('');
    setCloudProjectDescription('');
    setCloudProjectTeamCount(undefined);
    setCloudIsMember(false);
    setCloudMembers([]);
    setCloudMembersLoadedFor(null);
    setCloudConnectedUsers([]);
    setCloudPresences([]);
    setCloudComments([]);
    setCloudActivityEntries([]);
    setCloudRevisions([]);
    setCloudPendingPatches([]);
    cloudPendingPatchesRef.current = [];
    setCloudSyncState('idle');
    setCloudExtrasNotice(null);
    cloudBaseNetworkRef.current = null;
    cloudBackfilledTeamCountRef.current = null;
  }, []);

  const flushPendingCloudPatches = useCallback(async () => {
    if (!cloudProjectId || !cloudUser || cloudRole === 'viewer') return;
    if (cloudFlushingPendingRef.current) return;
    const queue = cloudPendingPatchesRef.current;
    if (queue.length === 0) return;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setCloudSyncState('offline');
      return;
    }
    cloudFlushingPendingRef.current = true;
    setCloudSyncState('syncing');
    setCloudError(null);
    let remaining = [...queue];
    try {
      while (remaining.length > 0) {
        const nextItem = remaining[0];
        const pid = await pushPatchBatch(cloudProjectId, nextItem.ops, nextItem.baseVersion, lang);
        if (pid) cloudSeenPatchIdsRef.current.add(pid);
        remaining = remaining.slice(1);
        cloudPendingPatchesRef.current = remaining;
        setCloudPendingPatches(remaining);
      }
      setCloudSyncState('synced');
      setCloudLastSynced(new Date().toLocaleTimeString());
    } catch (err) {
      const offline = typeof navigator !== 'undefined' && !navigator.onLine;
      setCloudSyncState(offline ? 'offline' : 'error');
      setCloudError(formatFirestoreCollabError(err, lang));
    } finally {
      cloudFlushingPendingRef.current = false;
    }
  }, [cloudProjectId, cloudUser, cloudRole, lang]);

  // Monitor browser online/offline state for Cloud Sync status & automatic FIFO retry
  useEffect(() => {
    if (typeof window === 'undefined' || !cloudProjectId || !cloudUser) return;
    const handleOffline = () => {
      setCloudSyncState('offline');
    };
    const handleOnline = () => {
      if (cloudPendingPatchesRef.current.length > 0) {
        void flushPendingCloudPatches();
      } else {
        setCloudSyncState((prev) => (prev === 'offline' ? 'idle' : prev));
      }
    };
    if (!navigator.onLine) {
      setCloudSyncState('offline');
    }
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [cloudProjectId, cloudUser, flushPendingCloudPatches]);

  useEffect(() => {
    if (!cloudProjectId || !cloudUser) {
      setCloudMembers([]);
      setCloudMembersLoadedFor(null);
      setCloudConnectedUsers([]);
      setCloudPresences([]);
      setCloudComments([]);
      setCloudActivityEntries([]);
      return;
    }
    if (cloudUser.emailVerified) {
      void upsertConnectedUser(cloudProjectId, cloudUser).catch(() => {});
    }
    const unsubMembers = cloudIsMember
      ? subscribeProjectMembers(
          cloudProjectId,
          (members) => {
            setCloudMembers(members);
            setCloudMembersLoadedFor(cloudProjectId);
          },
          (err) => {
            setCloudMembers([]);
            setCloudMembersLoadedFor(null);
            setCloudError(formatFirestoreCollabError(err, lang));
          }
        )
      : (() => {
          setCloudMembers([]);
          setCloudMembersLoadedFor(null);
          return () => {};
        })();
    const unsubConnected = cloudIsMember
      ? subscribeConnectedUsers(
          cloudProjectId,
          setCloudConnectedUsers,
          () => {
            setCloudConnectedUsers([]);
          }
        )
      : (() => {
          setCloudConnectedUsers([]);
          return () => {};
        })();
    const unsubPresence = subscribeProjectPresence(
      cloudProjectId,
      setCloudPresences,
      (err) => {
        setCloudPresences([]);
        setCloudError(formatFirestoreCollabError(err, lang));
      }
    );
    const unsubComments = subscribeSpatialComments(
      cloudProjectId,
      setCloudComments,
      (err) => {
        setCloudComments([]);
        setCloudError(formatFirestoreCollabError(err, lang));
      }
    );
    const unsubPatches = subscribeProjectPatches(
      cloudProjectId,
      (batches) => {
        const entries: CollabActivityEntry[] = batches
          .map((b) => ({
            id: b.id,
            authorId: b.authorId,
            authorName: b.authorName,
            summary: b.summary,
            baseVersion: b.baseVersion,
            createdAtMs: b.createdAtMs,
          }))
          .sort((a, b) => b.createdAtMs - a.createdAtMs)
          .slice(0, 40);
        setCloudActivityEntries(entries);

        const fresh = batches.filter(
          (b) => !cloudSeenPatchIdsRef.current.has(b.id) && b.authorId !== cloudUser.uid
        );
        if (fresh.length === 0) {
          for (const b of batches) cloudSeenPatchIdsRef.current.add(b.id);
          return;
        }
        const mergedOps = fresh.flatMap((b) => b.ops);
        for (const b of batches) cloudSeenPatchIdsRef.current.add(b.id);
        if (mergedOps.length === 0) return;

        cloudApplyingRemoteRef.current = true;
        commitNetwork((prev) => {
          const applied = applyNetworkPatchesWithConflictResolution(prev, mergedOps, {
            localAuthorId: cloudUser.uid,
            localNodeBackup: prev.nodes,
          });
          if (applied.conflicts.length > 0) {
            setCloudConflicts((cPrev) => [...applied.conflicts, ...cPrev].slice(0, 40));
          }
          cloudBaseNetworkRef.current = JSON.parse(JSON.stringify(applied.network)) as HydraulicNetwork;
          cloudVersionRef.current += 1;
          return applied.network;
        });
        setCloudLastSynced(new Date().toLocaleTimeString());
        setCloudSyncState((prev) => (prev === 'offline' ? prev : 'synced'));
        if (cloudRemoteFlagTimerRef.current !== null) {
          window.clearTimeout(cloudRemoteFlagTimerRef.current);
        }
        cloudRemoteFlagTimerRef.current = window.setTimeout(() => {
          cloudApplyingRemoteRef.current = false;
          cloudRemoteFlagTimerRef.current = null;
        }, 80);
      },
      (err) => {
        setCloudError(formatFirestoreCollabError(err, lang));
      }
    );
    void listProjectRevisions(cloudProjectId)
      .then(setCloudRevisions)
      .catch(() => setCloudRevisions([]));

    return () => {
      if (cloudRemoteFlagTimerRef.current !== null) {
        window.clearTimeout(cloudRemoteFlagTimerRef.current);
        cloudRemoteFlagTimerRef.current = null;
        cloudApplyingRemoteRef.current = false;
      }
      unsubMembers();
      unsubConnected();
      unsubPresence();
      unsubComments();
      unsubPatches();
    };
  }, [cloudProjectId, cloudUser, cloudIsMember, commitNetwork, lang]);

  // Owner automatic backfill for legacy cloud projects missing or mismatched teamCount
  useEffect(() => {
    if (
      !cloudProjectId ||
      !cloudUser ||
      cloudRole !== 'owner' ||
      !cloudIsMember ||
      cloudMembersLoadedFor !== cloudProjectId
    ) {
      return;
    }
    const memberUids = cloudMembers.map((m) => m.uid);
    const expectedCount = Math.min(
      MAX_COLLAB_TEAM_SIZE,
      Math.max(1, getRegisteredTeamCount(cloudUser.uid, memberUids))
    );
    if (cloudProjectTeamCount === expectedCount) return;
    const backfillKey = `${cloudProjectId}:${expectedCount}`;
    if (cloudBackfilledTeamCountRef.current === backfillKey) return;
    cloudBackfilledTeamCountRef.current = backfillKey;
    void syncOwnerProjectTeamCount(cloudProjectId, cloudUser.uid, memberUids)
      .then((syncedCount) => {
        setCloudProjectTeamCount(syncedCount);
      })
      .catch(() => {
        cloudBackfilledTeamCountRef.current = null;
      });
  }, [cloudProjectId, cloudUser, cloudRole, cloudIsMember, cloudMembers, cloudMembersLoadedFor, cloudProjectTeamCount]);

  const handleCloudManualSync = useCallback(async () => {
    if (!cloudProjectId || !cloudUser || cloudRole === 'viewer') return;
    setCloudSyncBusy(true);
    setCloudSyncState('syncing');
    setCloudError(null);
    try {
      if (cloudPendingPatchesRef.current.length > 0) {
        await flushPendingCloudPatches();
      }
      const prevNet = cloudBaseNetworkRef.current;
      if (prevNet) {
        const ops = computeNetworkDiff(prevNet, network, {
          authorId: cloudUser.uid,
          authorName: cloudUser.displayName || cloudUser.email?.split('@')[0] || 'Engineer',
          baseVersion: cloudVersionRef.current,
        });
        if (ops.length > 0) {
          const pid = await pushPatchBatch(cloudProjectId, ops, cloudVersionRef.current, lang);
          if (pid) cloudSeenPatchIdsRef.current.add(pid);
        }
      }
      const inp = exportToInp(network);
      const packedExtras = packProjectExtras(network);
      if (packedExtras.truncated) {
        setCloudExtrasNotice(
          lang === 'en'
            ? `Additional GIS data (customers, zones, bookmarks, scenarios) exceeded 200 KB (${Math.round(packedExtras.sizeChars / 1024)} KB) and was skipped during cloud sync. Core INP model remains synced.`
            : `Data tambahan GIS (titik pelanggan, zona, bookmark, skenario) melebihi 200 KB (${Math.round(packedExtras.sizeChars / 1024)} KB) sehingga tidak ikut disinkronkan. Model INP utama tetap tersinkron.`
        );
      } else {
        setCloudExtrasNotice(null);
      }
      await createOrSaveCloudProject({
        id: cloudProjectId,
        name: network.name || cloudProjectName || cloudProjectId,
        description: network.description || '',
        basemap,
        flowUnits: network.options.flowUnits,
        headlossFormula: network.options.headlossFormula,
        nodeCount: Object.keys(network.nodes).length,
        linkCount: Object.keys(network.links).length,
        inpContent: inp,
        projectExtrasJson: packedExtras.json,
        isExistingOwnerUpdate: cloudRole === 'owner',
        isEditorUpdate: cloudRole === 'editor',
      });
      cloudBaseNetworkRef.current = JSON.parse(JSON.stringify(network)) as HydraulicNetwork;
      cloudVersionRef.current += 1;
      cloudPendingPatchesRef.current = [];
      setCloudPendingPatches([]);
      setCloudSyncState('synced');
      setCloudLastSynced(new Date().toLocaleTimeString());
      showToast(lang === 'en' ? 'Cloud project synchronized.' : 'Proyek cloud tersinkronisasi.');
    } catch (err) {
      const offline = typeof navigator !== 'undefined' && !navigator.onLine;
      setCloudSyncState(offline ? 'offline' : 'error');
      setCloudError(formatFirestoreCollabError(err, lang));
    } finally {
      setCloudSyncBusy(false);
    }
  }, [cloudProjectId, cloudUser, cloudRole, cloudProjectName, network, basemap, lang, showToast, flushPendingCloudPatches]);

  // Debounced granular diff auto-sync when connected & enabled
  useEffect(() => {
    if (
      !cloudProjectId ||
      !cloudUser ||
      !cloudAutoSync ||
      cloudRole === 'viewer' ||
      cloudApplyingRemoteRef.current
    ) {
      return;
    }
    const prevNet = cloudBaseNetworkRef.current;
    if (!prevNet) {
      cloudBaseNetworkRef.current = JSON.parse(JSON.stringify(network)) as HydraulicNetwork;
      return;
    }
    if (cloudSyncTimerRef.current !== null) {
      window.clearTimeout(cloudSyncTimerRef.current);
    }
    cloudSyncTimerRef.current = window.setTimeout(() => {
      const ops = computeNetworkDiff(prevNet, network, {
        authorId: cloudUser.uid,
        authorName: cloudUser.displayName || cloudUser.email?.split('@')[0] || 'Engineer',
        baseVersion: cloudVersionRef.current,
      });
      if (ops.length === 0) return;
      const baseVersion = cloudVersionRef.current;
      const snapshotNet = JSON.parse(JSON.stringify(network)) as HydraulicNetwork;

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        const nextQueue = [...cloudPendingPatchesRef.current, { ops, baseVersion }];
        cloudPendingPatchesRef.current = nextQueue;
        setCloudPendingPatches(nextQueue);
        cloudBaseNetworkRef.current = snapshotNet;
        cloudVersionRef.current += 1;
        setCloudSyncState('offline');
        return;
      }

      setCloudSyncState('syncing');
      void pushPatchBatch(cloudProjectId, ops, baseVersion, lang)
        .then((pid) => {
          if (pid) cloudSeenPatchIdsRef.current.add(pid);
          cloudBaseNetworkRef.current = snapshotNet;
          cloudVersionRef.current += 1;
          setCloudLastSynced(new Date().toLocaleTimeString());
          setCloudSyncState(cloudPendingPatchesRef.current.length > 0 ? 'error' : 'synced');
          if (cloudPendingPatchesRef.current.length > 0) {
            void flushPendingCloudPatches();
          }
        })
        .catch(() => {
          const nextQueue = [...cloudPendingPatchesRef.current, { ops, baseVersion }];
          cloudPendingPatchesRef.current = nextQueue;
          setCloudPendingPatches(nextQueue);
          cloudBaseNetworkRef.current = snapshotNet;
          cloudVersionRef.current += 1;
          const offline = typeof navigator !== 'undefined' && !navigator.onLine;
          setCloudSyncState(offline ? 'offline' : 'error');
        });
    }, 1500);
    return () => {
      if (cloudSyncTimerRef.current !== null) {
        window.clearTimeout(cloudSyncTimerRef.current);
        cloudSyncTimerRef.current = null;
      }
    };
  }, [network, cloudProjectId, cloudUser, cloudAutoSync, cloudRole, lang, flushPendingCloudPatches]);

  const handleCloudPublishCurrent = useCallback(async () => {
    if (!cloudUser) return;
    setCloudSyncBusy(true);
    setCloudSyncState('syncing');
    setCloudError(null);
    try {
      const newId = sanitizeCollabId(`${network.name || 'indopanet'}-${Date.now().toString(36)}`, 'ipn');
      const inp = exportToInp(network);
      const packedExtras = packProjectExtras(network);
      if (packedExtras.truncated) {
        setCloudExtrasNotice(
          lang === 'en'
            ? `Additional GIS data exceeded 200 KB (${Math.round(packedExtras.sizeChars / 1024)} KB) and was skipped during upload. Core INP model was published.`
            : `Data tambahan GIS melebihi 200 KB (${Math.round(packedExtras.sizeChars / 1024)} KB) sehingga tidak ikut diunggah. Model INP utama tetap berhasil diunggah.`
        );
      } else {
        setCloudExtrasNotice(null);
      }
      const savedId = await createOrSaveCloudProject({
        id: newId,
        name: network.name || 'Indopanet Project',
        description: network.description || '',
        basemap,
        flowUnits: network.options.flowUnits,
        headlossFormula: network.options.headlossFormula,
        nodeCount: Object.keys(network.nodes).length,
        linkCount: Object.keys(network.links).length,
        inpContent: inp,
        projectExtrasJson: packedExtras.json,
        isPublic: false,
      });
      cloudSeenPatchIdsRef.current = new Set();
      cloudPendingPatchesRef.current = [];
      setCloudPendingPatches([]);
      cloudBaseNetworkRef.current = JSON.parse(JSON.stringify(network)) as HydraulicNetwork;
      cloudVersionRef.current = 1;
      cloudBackfilledTeamCountRef.current = null;
      setCloudProjectId(savedId);
      setCloudProjectName(network.name || savedId);
      setCloudProjectDescription(network.description || '');
      setCloudProjectTeamCount(1);
      setCloudRole('owner');
      setCloudIsMember(true);
      setCloudIsPublic(false);
      setCloudSyncState('synced');
      setCloudLastSynced(new Date().toLocaleTimeString());
      await refreshCloudProjects();
      showToast(lang === 'en' ? `Published to cloud: ${savedId}` : `Diunggah ke cloud: ${savedId}`);
    } catch (err) {
      const offline = typeof navigator !== 'undefined' && !navigator.onLine;
      setCloudSyncState(offline ? 'offline' : 'error');
      setCloudError(formatFirestoreCollabError(err, lang));
    } finally {
      setCloudSyncBusy(false);
    }
  }, [cloudUser, network, basemap, refreshCloudProjects, lang, showToast]);

  const handleCloudOpenProject = useCallback(
    async (projectId: string) => {
      setCloudSyncBusy(true);
      setCloudSyncState('syncing');
      setCloudError(null);
      setCloudExtrasNotice(null);
      try {
        const proj = await loadCloudProjectById(projectId);
        if (!proj) {
          setCloudSyncState('idle');
          setCloudError(
            lang === 'en'
              ? 'Cloud project not found. Check the project ID or confirm the owner has not deleted it.'
              : 'Proyek cloud tidak ditemukan. Periksa kembali ID proyek atau pastikan proyek belum dihapus oleh pemiliknya.'
          );
          return;
        }
        const parsed = parseInpFile(proj.inpContent, `${proj.name}.inp`);
        const extras = unpackProjectExtras(proj.projectExtrasJson);
        const mergedNet: HydraulicNetwork = {
          ...parsed,
          id: proj.id,
          name: proj.name,
          description: proj.description,
          ...(extras.customerPoints ? { customerPoints: extras.customerPoints } : {}),
          ...(extras.zones ? { zones: extras.zones } : {}),
          ...(extras.bookmarks ? { bookmarks: extras.bookmarks } : {}),
          ...(extras.demandScenarios ? { demandScenarios: extras.demandScenarios } : {}),
        };
        cloudApplyingRemoteRef.current = true;
        cloudSeenPatchIdsRef.current = new Set();
        cloudPendingPatchesRef.current = [];
        setCloudPendingPatches([]);
        cloudBackfilledTeamCountRef.current = null;
        commitNetwork(() => mergedNet);
        cloudBaseNetworkRef.current = JSON.parse(JSON.stringify(mergedNet)) as HydraulicNetwork;
        cloudVersionRef.current = 1;
        setCloudProjectId(proj.id);
        setCloudProjectName(proj.name);
        setCloudProjectDescription(proj.description);
        setCloudProjectTeamCount(proj.teamCount);
        setCloudRole(proj.role);
        setCloudIsMember(proj.isMember);
        setCloudIsPublic(proj.isPublic);
        setCloudPendingJoinId(null);
        setCloudSyncState('synced');
        setCloudLastSynced(new Date().toLocaleTimeString());
        if (cloudRemoteFlagTimerRef.current !== null) {
          window.clearTimeout(cloudRemoteFlagTimerRef.current);
        }
        cloudRemoteFlagTimerRef.current = window.setTimeout(() => {
          cloudApplyingRemoteRef.current = false;
          cloudRemoteFlagTimerRef.current = null;
        }, 120);
        showToast(lang === 'en' ? `Opened cloud project: ${proj.name}` : `Membuka proyek cloud: ${proj.name}`);
      } catch (err) {
        const offline = typeof navigator !== 'undefined' && !navigator.onLine;
        setCloudSyncState(offline ? 'offline' : 'error');
        const msg = formatFirestoreCollabError(err, lang);
        setCloudError(msg);
        if (isTeamLimitError(err)) {
          showToast(msg);
          setCloudCollabOpen(true);
        }
      } finally {
        setCloudSyncBusy(false);
      }
    },
    [commitNetwork, lang, showToast]
  );

  const handleCloudCursorMove = useCallback(
    (lat: number, lng: number) => {
      if (!cloudProjectId || !cloudUser || !cloudLiveCursor || !cloudIsMember) return;
      const now = Date.now();
      if (now - cloudLastPresenceAtRef.current < 2500) return;
      cloudLastPresenceAtRef.current = now;
      const selId = selectedAssets[0]?.id;
      void publishMyPresence(cloudProjectId, {
        lat,
        lng,
        selectedAssetId: selId,
        lockedAssetId: selId && cloudRole !== 'viewer' ? selId : undefined,
      }).catch(() => {});
    },
    [cloudProjectId, cloudUser, cloudLiveCursor, cloudIsMember, selectedAssets, cloudRole]
  );

  const cloudRemoteCursors = useMemo(
    () =>
      cloudLiveCursor || cloudProjectId
        ? cloudPresences.filter((p) => p.userId !== cloudUser?.uid && Date.now() - p.updatedAtMs < 60_000)
        : [],
    [cloudLiveCursor, cloudProjectId, cloudPresences, cloudUser?.uid]
  );

  const cloudActiveLocks = useMemo(
    () => (cloudUser ? getActiveAssetLocks(cloudPresences, cloudUser.uid) : []),
    [cloudPresences, cloudUser]
  );

  const cloudSelectedAssetLockBanner = useMemo(() => {
    if (!cloudProjectId || selectedAssets.length === 0) return null;
    const lock = findActiveLockForAsset(cloudActiveLocks, selectedAssets[0]?.id);
    if (!lock) return null;
    return lang === 'en'
      ? `Asset ${lock.assetId} is currently being viewed/edited by ${lock.ownerName}. Coordinate edits to avoid conflicts.`
      : `Aset ${lock.assetId} sedang dibuka/diedit oleh ${lock.ownerName}. Koordinasikan perubahan agar tidak bentrok.`;
  }, [cloudProjectId, cloudActiveLocks, selectedAssets, lang]);

  const handleChangeScadaConfig = useCallback((next: ScadaPollingConfig) => {
    if (scadaConfig.transport !== next.transport) {
      scadaWsRef.current?.close();
      scadaWsRef.current = null;
      setScadaPollingActive(false);
    }
    setScadaConfig(next);
    saveScadaConfig(next);
    setScadaError(null);
  }, [scadaConfig.transport]);

  const handleChangeScadaTagMappings = useCallback((next: ScadaTagMapping[]) => {
    setScadaTagMappings(next);
    saveScadaTagMappings(next);
  }, []);

  const handleFetchScadaOnce = useCallback(
    async (silent = false) => {
      const transport = scadaConfig.transport ?? 'rest';
      if (transport === 'simulator') {
        const tick = scadaSimTickRef.current++;
        const rawObs = generateSimulatedScadaReadings(
          networkRef.current,
          scadaSimResultRef.current,
          timestepIndexRef.current,
          { tick, simulateAnomaly: Boolean(scadaConfig.simulateAnomaly) }
        );
        const mapped = applyTagMappingsAndConvert(rawObs, scadaTagMappingsRef.current);
        const nowLabel = new Date().toLocaleTimeString('id-ID', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        setSensorObservations((prev) => mergeScadaObservations(prev, mapped));
        setScadaLastSync(nowLabel);
        setScadaLastCount(mapped.length);
        setScadaError(null);
        if (!silent) {
          showToast(
            lang === 'en'
              ? `Simulator emitted ${mapped.length} sensor reading(s).`
              : `Simulator mengirim ${mapped.length} pembacaan sensor.`
          );
        }
        return;
      }

      if (transport === 'websocket' || transport === 'mqtt-ws') {
        return;
      }

      const check = validateScadaEndpointUrl(scadaConfig.endpointUrl);
      if (!check.ok) {
        setScadaError(lang === 'en' ? check.reasonEn : check.reasonId);
        setScadaPollingActive(false);
        return;
      }
      setScadaFetching(true);
      setScadaError(null);
      try {
        const { observations, fetchedAt } = await fetchScadaObservations(check.url, 10000);
        const mapped = applyTagMappingsAndConvert(observations, scadaTagMappingsRef.current);
        setSensorObservations((prev) => mergeScadaObservations(prev, mapped));
        setScadaLastSync(fetchedAt);
        setScadaLastCount(mapped.length);
        if (!silent) {
          showToast(
            lang === 'en'
              ? `SCADA synced: ${mapped.length} sensor reading(s).`
              : `SCADA tersinkron: ${mapped.length} pembacaan sensor.`
          );
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.name === 'AbortError'
              ? lang === 'en'
                ? 'Request timeout (10 s).'
                : 'Waktu tunggu habis (10 dtk).'
              : err.message
            : lang === 'en'
              ? 'Failed to fetch telemetry.'
              : 'Gagal mengambil data telemetri.';
        setScadaError(msg);
      } finally {
        setScadaFetching(false);
      }
    },
    [scadaConfig.transport, scadaConfig.endpointUrl, scadaConfig.simulateAnomaly, lang, showToast]
  );

  const handleToggleScadaPolling = useCallback(() => {
    const transport = scadaConfig.transport ?? 'rest';
    if (scadaPollingActive) {
      scadaWsRef.current?.close();
      scadaWsRef.current = null;
      setScadaPollingActive(false);
      return;
    }
    if (transport === 'websocket') {
      const check = validateScadaWebSocketUrl(scadaConfig.endpointUrl);
      if (!check.ok) {
        setScadaError(lang === 'en' ? check.reasonEn : check.reasonId);
        return;
      }
      setScadaError(null);
      setScadaPollingActive(true);
      return;
    }
    if (transport === 'mqtt-ws') {
      const urlCheck = validateScadaWebSocketUrl(scadaConfig.endpointUrl);
      if (!urlCheck.ok) {
        setScadaError(lang === 'en' ? urlCheck.reasonEn : urlCheck.reasonId);
        return;
      }
      const topicCheck = validateMqttTopicFilter(scadaConfig.mqttTopic ?? DEFAULT_MQTT_TOPIC);
      if (!topicCheck.ok) {
        setScadaError(lang === 'en' ? topicCheck.reasonEn : topicCheck.reasonId);
        return;
      }
      setScadaError(null);
      setScadaPollingActive(true);
      return;
    }
    if (transport === 'simulator') {
      setScadaError(null);
      setScadaPollingActive(true);
      void handleFetchScadaOnce(true);
      return;
    }
    const check = validateScadaEndpointUrl(scadaConfig.endpointUrl);
    if (!check.ok) {
      setScadaError(lang === 'en' ? check.reasonEn : check.reasonId);
      return;
    }
    setScadaPollingActive(true);
    void handleFetchScadaOnce(true);
  }, [
    scadaPollingActive,
    scadaConfig.transport,
    scadaConfig.endpointUrl,
    scadaConfig.mqttTopic,
    lang,
    handleFetchScadaOnce,
  ]);

  useEffect(() => {
    if (!scadaPollingActive) {
      scadaWsRef.current?.close();
      scadaWsRef.current = null;
      return;
    }
    const transport = scadaConfig.transport ?? 'rest';
    if (transport === 'websocket') {
      const check = validateScadaWebSocketUrl(scadaConfig.endpointUrl);
      if (!check.ok) {
        setScadaError(lang === 'en' ? check.reasonEn : check.reasonId);
        setScadaPollingActive(false);
        return;
      }
      const handle = createScadaWebSocketClient({
        url: check.url,
        onObservations: (obs) => {
          const mapped = applyTagMappingsAndConvert(obs, scadaTagMappingsRef.current);
          const nowLabel = new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });
          setSensorObservations((prev) => mergeScadaObservations(prev, mapped));
          setScadaLastSync(nowLabel);
          setScadaLastCount(mapped.length);
          setScadaError(null);
        },
        onStatus: (state, detail) => {
          if (state === 'error') {
            setScadaError(detail ?? (lang === 'en' ? 'WebSocket error.' : 'Kesalahan WebSocket.'));
          } else if (state === 'connected') {
            setScadaError(null);
          }
        },
      });
      scadaWsRef.current = handle;
      return () => {
        handle.close();
        if (scadaWsRef.current === handle) scadaWsRef.current = null;
      };
    }

    if (transport === 'mqtt-ws') {
      const urlCheck = validateScadaWebSocketUrl(scadaConfig.endpointUrl);
      if (!urlCheck.ok) {
        setScadaError(lang === 'en' ? urlCheck.reasonEn : urlCheck.reasonId);
        setScadaPollingActive(false);
        return;
      }
      const topicCheck = validateMqttTopicFilter(scadaConfig.mqttTopic ?? DEFAULT_MQTT_TOPIC);
      if (!topicCheck.ok) {
        setScadaError(lang === 'en' ? topicCheck.reasonEn : topicCheck.reasonId);
        setScadaPollingActive(false);
        return;
      }
      const handle = createScadaMqttWsClient({
        url: urlCheck.url,
        topic: topicCheck.topic,
        username: scadaMqttCredentials.username.trim() || undefined,
        password: scadaMqttCredentials.password || undefined,
        onObservations: (obs) => {
          const mapped = applyTagMappingsAndConvert(obs, scadaTagMappingsRef.current);
          const nowLabel = new Date().toLocaleTimeString('id-ID', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });
          setSensorObservations((prev) => mergeScadaObservations(prev, mapped));
          setScadaLastSync(nowLabel);
          setScadaLastCount(mapped.length);
          setScadaError(null);
        },
        onStatus: (state, detail) => {
          if (state === 'error') {
            setScadaError(
              detail ?? (lang === 'en' ? 'MQTT WebSocket error.' : 'Kesalahan MQTT WebSocket.')
            );
          } else if (state === 'connected') {
            setScadaError(null);
          }
        },
      });
      scadaWsRef.current = handle;
      return () => {
        handle.close();
        if (scadaWsRef.current === handle) scadaWsRef.current = null;
      };
    }

    const minSec = transport === 'simulator' ? 2 : 5;
    const ms = Math.max(minSec, scadaConfig.intervalSec) * 1000;
    const timer = window.setInterval(() => {
      void handleFetchScadaOnce(true);
    }, ms);
    return () => window.clearInterval(timer);
  }, [
    scadaPollingActive,
    scadaConfig.transport,
    scadaConfig.endpointUrl,
    scadaConfig.mqttTopic,
    scadaConfig.intervalSec,
    scadaMqttCredentials.username,
    scadaMqttCredentials.password,
    lang,
    handleFetchScadaOnce,
  ]);

  // Load persisted SCADA incident replay sessions from IndexedDB on mount
  useEffect(() => {
    let active = true;
    void listReplaySessions().then((rows) => {
      if (active) setScadaSavedReplaySessions(rows);
    });
    return () => {
      active = false;
    };
  }, []);

  const recordScadaSnapshot = useCallback(
    (obsList: SensorObservation[], customLabel?: string) => {
      const currentSess = scadaRecordingRef.current;
      if (!currentSess || obsList.length === 0) return;
      const cal = computeCalibrationProposals(
        networkRef.current,
        scadaSimResultRef.current,
        timestepIndexRef.current,
        obsList
      );
      const anomalies = detectScadaAnomalies(cal.comparisons);
      const { session: nextSession } = appendFrameToSession(
        currentSess,
        obsList,
        anomalies,
        customLabel
      );
      scadaRecordingRef.current = nextSession;
      setScadaRecordingSession(nextSession);
      setScadaSavedReplaySessions((prev) => [
        nextSession,
        ...prev.filter((s) => s.id !== nextSession.id),
      ]);
      void saveReplaySession(nextSession);
    },
    []
  );

  // Auto-append frame whenever live telemetry arrives while recording
  const prevRecordedSyncRef = useRef<string | null>(null);
  useEffect(() => {
    if (!scadaRecordingActive || !scadaLastSync || sensorObservations.length === 0) return;
    const key = `${scadaLastSync}:${sensorObservations.map((o) => `${o.id}=${o.value}`).join(',')}`;
    if (prevRecordedSyncRef.current === key) return;
    prevRecordedSyncRef.current = key;
    recordScadaSnapshot(sensorObservations);
  }, [scadaRecordingActive, scadaLastSync, sensorObservations, recordScadaSnapshot]);

  const handleToggleScadaRecording = useCallback(() => {
    if (scadaRecordingActive) {
      const curr = scadaRecordingRef.current;
      if (curr) {
        const finalized: ScadaIncidentSession = {
          ...curr,
          status: 'completed',
          updatedAt: new Date().toISOString(),
        };
        scadaRecordingRef.current = null;
        setScadaRecordingSession(null);
        setScadaSavedReplaySessions((prev) =>
          finalized.frames.length > 0
            ? [finalized, ...prev.filter((s) => s.id !== finalized.id)]
            : prev.filter((s) => s.id !== finalized.id)
        );
        if (finalized.frames.length > 0) {
          void saveReplaySession(finalized);
        } else {
          void deleteReplaySession(finalized.id);
        }
      }
      setScadaRecordingActive(false);
      return;
    }

    const created = createScadaIncidentSession({
      networkId: network.id,
      networkName: network.name,
      transport: scadaConfig.transport ?? 'simulator',
    });
    scadaRecordingRef.current = created;
    setScadaRecordingSession(created);
    setScadaRecordingActive(true);
    setActiveReplaySessionId(null);
    setIsPlayingReplay(false);
    if (sensorObservations.length > 0) {
      if (scadaLastSync) {
        prevRecordedSyncRef.current = `${scadaLastSync}:${sensorObservations.map((o) => `${o.id}=${o.value}`).join(',')}`;
      }
      recordScadaSnapshot(sensorObservations);
    }
  }, [
    scadaRecordingActive,
    scadaLastSync,
    network.id,
    network.name,
    scadaConfig.transport,
    sensorObservations,
    recordScadaSnapshot,
  ]);

  const handleSelectReplaySession = useCallback((sessionId: string | null) => {
    setIsPlayingReplay(false);
    setReplayFrameIndex(0);
    setActiveReplaySessionId(sessionId);
    if (sessionId) {
      setScadaRecordingActive(false);
      setScadaPollingActive(false);
    }
  }, []);

  const handleDeleteReplaySession = useCallback(
    (sessionId: string) => {
      if (activeReplaySessionId === sessionId) {
        setActiveReplaySessionId(null);
        setIsPlayingReplay(false);
        setReplayFrameIndex(0);
      }
      setScadaSavedReplaySessions((prev) => prev.filter((s) => s.id !== sessionId));
      void deleteReplaySession(sessionId);
    },
    [activeReplaySessionId]
  );

  const handleImportReplaySessionJson = useCallback(
    (rawJson: string) => {
      const parsed = parseIncidentSessionJson(rawJson);
      if (!parsed) {
        showToast(
          lang === 'en'
            ? 'Invalid SCADA replay JSON format.'
            : 'Format JSON rekaman SCADA tidak valid.'
        );
        return;
      }
      setScadaSavedReplaySessions((prev) => [
        parsed,
        ...prev.filter((s) => s.id !== parsed.id),
      ]);
      void saveReplaySession(parsed);
      setActiveReplaySessionId(parsed.id);
      setReplayFrameIndex(0);
      setIsPlayingReplay(false);
    },
    [lang, showToast]
  );

  const activeReplaySession = useMemo(
    () => scadaSavedReplaySessions.find((s) => s.id === activeReplaySessionId) ?? null,
    [scadaSavedReplaySessions, activeReplaySessionId]
  );

  useEffect(() => {
    if (!isPlayingReplay || !activeReplaySession || activeReplaySession.frames.length <= 1) {
      return;
    }
    const ms = Math.max(200, Math.round(900 / replaySpeed));
    const timer = window.setInterval(() => {
      setReplayFrameIndex((prev) => {
        if (prev >= activeReplaySession.frames.length - 1) {
          setIsPlayingReplay(false);
          return prev;
        }
        return prev + 1;
      });
    }, ms);
    return () => window.clearInterval(timer);
  }, [isPlayingReplay, activeReplaySession, replaySpeed]);

  const displayedSensorObservations = useMemo(() => {
    if (activeReplaySession && activeReplaySession.frames.length > 0) {
      const safeIdx = Math.min(replayFrameIndex, activeReplaySession.frames.length - 1);
      return activeReplaySession.frames[safeIdx].observations;
    }
    return sensorObservations;
  }, [activeReplaySession, replayFrameIndex, sensorObservations]);

  const currentTimestep = simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0];

  const highlightedCriticalityProp = useMemo(
    () =>
      highlightedCriticality
        ? {
            targetLinkId: highlightedCriticality.targetLinkId,
            isolatedNodeIds: highlightedCriticality.isolatedNodeIds,
            isolatedLinkIds: highlightedCriticality.isolatedLinkIds,
          }
        : null,
    [highlightedCriticality]
  );

  const handleDismissBanner = useCallback(() => setNotifications([]), []);

  const handleShowElevationProfile = useCallback((linkId: string) => {
    setElevationProfileScrubPoint(null);
    setElevationProfileLinkIds([linkId]);
  }, []);

  const handleCloseElevationProfile = useCallback(() => {
    setElevationProfileLinkIds([]);
    setElevationProfileScrubPoint(null);
    setElevationProfilePeakPoint(null);
  }, []);

  const handleActivateNodeTool = useCallback(() => setActiveTool('junction'), []);

  const handleToggleDisplayCrs = useCallback(() => {
    const nextCrs: 'WGS84' | 'UTM' =
      networkRef.current.coordinateBounds?.displayCrs === 'UTM' ? 'WGS84' : 'UTM';
    handleChangeCoordinateSettings({ displayCrs: nextCrs });
    showToast(
      lang === 'en'
        ? `Coordinate display switched to ${nextCrs === 'UTM' ? 'UTM (Meters)' : 'WGS84 (EPSG:4326)'}.`
        : `Tampilan koordinat diubah ke ${nextCrs === 'UTM' ? 'UTM Terproyeksi (Meter)' : 'WGS84 Geografis (EPSG:4326)'}.`
    );
  }, [handleChangeCoordinateSettings, lang, showToast]);

  const simResultRef = useRef<SimulationResult | null>(simResult);
  simResultRef.current = simResult;
  const currentViewportRef = useRef(currentViewport);
  useEffect(() => {
    currentViewportRef.current = currentViewport;
  }, [currentViewport]);

  const handleFitToNetwork = useCallback(() => {
    const allNodes = Object.values(networkRef.current.nodes);
    const allCustomers = Object.values(networkRef.current.customerPoints ?? {});
    const points = [
      ...allNodes.map((n) => ({ lat: n.lat, lng: n.lng })),
      ...allCustomers.map((c) => ({ lat: c.lat, lng: c.lng })),
    ];
    if (points.length === 0) {
      setFocusTarget({ lat: -2.5, lng: 118.0, zoom: 5, ts: Date.now() });
      return;
    }
    if (points.length === 1) {
      setFocusTarget({ lat: points[0].lat, lng: points[0].lng, zoom: 17, ts: Date.now() });
      return;
    }
    let minLat = points[0].lat;
    let maxLat = points[0].lat;
    let minLng = points[0].lng;
    let maxLng = points[0].lng;
    for (const p of points) {
      if (p.lat < minLat) minLat = p.lat;
      if (p.lat > maxLat) maxLat = p.lat;
      if (p.lng < minLng) minLng = p.lng;
      if (p.lng > maxLng) maxLng = p.lng;
    }
    setFocusTarget({
      lat: (minLat + maxLat) / 2,
      lng: (minLng + maxLng) / 2,
      zoom: 17.5,
      bounds: [
        [minLat, minLng],
        [maxLat, maxLng],
      ],
      ts: Date.now(),
    });
  }, []);

  const agentSnapshotDeps: AgentWorkspaceSnapshotDeps = useMemo(
    () => ({
      network,
      simResult,
      timestepIndex,
      basemap,
      elevationSource,
      datumOffsetM,
      userDem,
      viewportCenter: currentViewport,
      selectedAssets,
      nodeColorBy,
      linkColorBy,
      nodeLabelBy,
      linkLabelBy,
      darkMode,
      lang,
    }),
    [
      network,
      simResult,
      timestepIndex,
      basemap,
      elevationSource,
      datumOffsetM,
      userDem,
      currentViewport,
      selectedAssets,
      nodeColorBy,
      linkColorBy,
      nodeLabelBy,
      linkLabelBy,
      darkMode,
      lang,
    ]
  );

  const agentExecutionCallbacks: AgentExecutionCallbacks = useMemo(
    () => ({
      getNetwork: () => networkRef.current,
      setNetworkState: (updater) => {
        commitNetwork(updater);
      },
      getSimResult: () => simResultRef.current,
      setSimResultState: (res) => {
        simResultRef.current = res;
        setSimResult(res);
        setBaseSummary((prev) => prev ?? res.summary);
        setTimestepIndex(0);
        setIsPlayingEps(false);
      },
      getViewportCenter: () => currentViewportRef.current,
      flyTo: (lat, lng, zoom) => {
        currentViewportRef.current = { lat, lng, zoom };
        setFocusTarget({ lat, lng, zoom, ts: Date.now() });
      },
      elevationSource,
      datumOffsetM,
      userDem,
      onSetBasemap: setBasemap,
      onSetNodeColorBy: setNodeColorBy,
      onSetLinkColorBy: setLinkColorBy,
      onSetNodeLabelBy: setNodeLabelBy,
      onSetLinkLabelBy: setLinkLabelBy,
      onSetShowFlowArrows: setShowFlowArrows,
      onSetShowCustomerPoints: setShowCustomerPoints,
      onSetShowZones: setShowZones,
      onSetDarkMode: setDarkMode,
      onSetLang: setLang,
      onFitToNetwork: handleFitToNetwork,
      onOpenBottomTab: (tab) => {
        setBottomTab(tab);
        setBottomPanelOpen(true);
      },
      onOpenLeftTab: (tab) => {
        setLeftTab(tab);
        setLeftPanelOpen(true);
      },
      onOpenModal: (modal) => {
        switch (modal) {
          case 'help':
            setHelpIndopanetOpen(true);
            break;
          case 'demands':
            setDemandsModalOpen(true);
            break;
          case 'simSettings':
            setSimSettingsOpen(true);
            break;
          case 'operationalData':
            setOperationalModalTab('patterns');
            break;
          case 'modelBuilder':
            setModelBuilderOpen(true);
            break;
          case 'georeference':
            setGeorefOpen(true);
            break;
          case 'exportGeoJson':
            setExportGeoJsonOpen(true);
            break;
          case 'customerWizard':
            setCustomerWizardOpen(true);
            break;
          case 'customerAlloc':
            setCustomerAllocOpen(true);
            break;
          case 'report':
            setReportModalOpen(true);
            break;
          case 'printMap':
            setMapPrintOpen(true);
            break;
          default:
            break;
        }
      },
      onFocusAsset: (kind, id) => {
        handleSelectAssets([{ kind, id }]);
        const cur = networkRef.current;
        if (kind === 'node') {
          const n = cur.nodes[id];
          if (n) setFocusTarget({ lat: n.lat, lng: n.lng, zoom: 16, ts: Date.now() });
        } else {
          const l = cur.links[id];
          const n1 = l ? cur.nodes[l.fromNode] : undefined;
          const n2 = l ? cur.nodes[l.toNode] : undefined;
          if (n1 && n2) {
            setFocusTarget({
              lat: (n1.lat + n2.lat) / 2,
              lng: (n1.lng + n2.lng) / 2,
              zoom: 16,
              ts: Date.now(),
            });
          }
        }
        if (window.innerWidth >= 1024) setRightPanelOpen(true);
      },
      onUpdateReviewIssues: () => {
        setReviewRefreshNonce((n) => n + 1);
      },
      onToast: showToast,
      lang,
    }),
    [commitNetwork, elevationSource, datumOffsetM, userDem, handleFitToNetwork, handleSelectAssets, showToast, lang]
  );

  const mapPrintSymbology = useMemo(
    () => ({
      basemap,
      nodeColorBy,
      nodeRangeMode,
      nodeRamp,
      nodeClasses,
      nodePaletteMode,
      nodeReversed,
      nodeManualBreaks,
      nodeManualColors,
      nodeSizeMode,
      linkColorBy,
      linkRangeMode,
      linkRamp,
      linkClasses,
      linkPaletteMode,
      linkReversed,
      linkManualBreaks,
      linkManualColors,
      nodeLabelBy,
      linkLabelBy,
      defaultNodeColor,
      defaultLinkColor,
    }),
    [
      basemap,
      nodeColorBy,
      nodeRangeMode,
      nodeRamp,
      nodeClasses,
      nodePaletteMode,
      nodeReversed,
      nodeManualBreaks,
      nodeManualColors,
      nodeSizeMode,
      linkColorBy,
      linkRangeMode,
      linkRamp,
      linkClasses,
      linkPaletteMode,
      linkReversed,
      linkManualBreaks,
      linkManualColors,
      nodeLabelBy,
      linkLabelBy,
      defaultNodeColor,
      defaultLinkColor,
    ]
  );

  const mapPrintViewportBounds = useMemo(() => {
    const z = Math.max(2, Math.min(22, currentViewport.zoom || 13));
    const spanLng = (360 / Math.pow(2, z)) * 3.2;
    const spanLat = spanLng * 0.62 * Math.max(0.25, Math.cos((currentViewport.lat * Math.PI) / 180));
    return {
      minLat: currentViewport.lat - spanLat / 2,
      maxLat: currentViewport.lat + spanLat / 2,
      minLng: currentViewport.lng - spanLng / 2,
      maxLng: currentViewport.lng + spanLng / 2,
    };
  }, [currentViewport.lat, currentViewport.lng, currentViewport.zoom]);

  const sharedRightPanelProps = {
    lang,
    onChangeTab: setRightTab,
    network,
    timestep: currentTimestep,
    allTimesteps: simResult?.timesteps,
    selectedAssets,
    onSelectAssets: handleSelectAssets,
    onUpdateNode: handleUpdateNode,
    onUpdateLink: handleUpdateLink,
    onUpdateCustomer: handleUpdateCustomer,
    onDeleteSelected: handleDeleteSelected,
    onBatchUpdateSelected: handleBatchUpdateSelected,
    onZoomToAsset: handleFocusAsset,
    onOpenGraphForAsset: handleOpenGraphForAsset,
    onReverseLink: handleReverseLink,
    onSplitPipe: handleSplitPipe,
    onMergeTwoJunctions: handleMergeTwoJunctions,
    onConnectCustomerPoint: handleConnectCustomerPoint,
    onDisconnectCustomerPoint: handleDisconnectCustomerPoint,
    connectingCustomerId,
    onStartCustomerConnect: (cpId: string) => {
      setActiveTool('select');
      setLinkEditMode(null);
      setConnectingCustomerId(cpId);
    },
    onCancelCustomerConnect: () => setConnectingCustomerId(null),
    onRedrawPipe: (pipeId: string) => {
      setActiveTool('select');
      setLinkEditMode({ kind: 'redraw', linkId: pipeId });
    },
    onReconnectLink: (linkId: string) => {
      setActiveTool('select');
      setLinkEditMode({ kind: 'reconnect', linkId });
    },
    basemap,
    basemapVisible,
    onToggleBasemapVisible: () => setBasemapVisible((v) => !v),
    onChangeBasemap: setBasemap,
    nodeColorBy,
    onChangeNodeColorBy: setNodeColorBy,
    nodeRangeMode,
    onChangeNodeRangeMode: setNodeRangeMode,
    nodeRamp,
    onChangeNodeRamp: setNodeRamp,
    nodeClasses,
    onChangeNodeClasses: setNodeClasses,
    nodePaletteMode,
    onChangeNodePaletteMode: setNodePaletteMode,
    nodeReversed,
    onToggleNodeReversed: () => setNodeReversed((v) => !v),
    nodeManualBreaks,
    onChangeNodeManualBreaks: setNodeManualBreaks,
    nodeManualColors,
    onChangeNodeManualColors: setNodeManualColors,
    nodeSizeMode,
    onChangeNodeSizeMode: setNodeSizeMode,
    linkColorBy,
    onChangeLinkColorBy: setLinkColorBy,
    linkRangeMode,
    onChangeLinkRangeMode: setLinkRangeMode,
    linkRamp,
    onChangeLinkRamp: setLinkRamp,
    linkClasses,
    onChangeLinkClasses: setLinkClasses,
    linkPaletteMode,
    onChangeLinkPaletteMode: setLinkPaletteMode,
    linkReversed,
    onToggleLinkReversed: () => setLinkReversed((v) => !v),
    linkManualBreaks,
    onChangeLinkManualBreaks: setLinkManualBreaks,
    linkManualColors,
    onChangeLinkManualColors: setLinkManualColors,
    nodeLabelBy,
    onChangeNodeLabelBy: setNodeLabelBy,
    linkLabelBy,
    onChangeLinkLabelBy: setLinkLabelBy,
    defaultNodeColor,
    onChangeDefaultNodeColor: setDefaultNodeColor,
    defaultLinkColor,
    onChangeDefaultLinkColor: setDefaultLinkColor,
    symScaleScope,
    onChangeSymScaleScope: setSymScaleScope,
    savedThemes,
    activeThemeId,
    onSelectTheme: handleSelectSymbologyTheme,
    onSaveTheme: handleSaveSymbologyTheme,
    onDeleteTheme: handleDeleteSymbologyTheme,
    onClearTheme: handleClearSymbologyTheme,
    showZones,
    onToggleShowZones: () => setShowZones((v) => !v),
    zoneColorBy,
    onChangeZoneColorBy: setZoneColorBy,
    zonePalette,
    onChangeZonePalette: setZonePalette,
    zoneLabelBy,
    onChangeZoneLabelBy: setZoneLabelBy,
    defaultZoneColor,
    onChangeDefaultZoneColor: setDefaultZoneColor,
    showCustomerPoints,
    onToggleShowCustomerPoints: () => setShowCustomerPoints((v) => !v),
    showMapLabels,
    onToggleShowMapLabels: () => setShowMapLabels((v) => !v),
    onAddMapLabel: handleAddMapLabel,
    onUpdateMapLabel: handleUpdateMapLabel,
    onRemoveMapLabel: handleRemoveMapLabel,
    onZoomToCoords: handleZoomToCoords,
    showFlowArrows,
    onToggleShowFlowArrows: () => setShowFlowArrows((v) => !v),
    showMapLegends,
    onToggleShowMapLegends: () => setShowMapLegends((v) => !v),
    heatmapConfig,
    onChangeHeatmapConfig: setHeatmapConfig,
    heatmapDeltaReport: scenarioDeltaReport,
    onClearHeatmapDelta: handleClearScenarioDelta,
    onFetchDemSingle: (nodeId: string) => handleFetchDemElevation(nodeId),
    onFetchDemAll: () => handleFetchDemElevation(),
    onFetchDemNodes: (nodeIds: string[]) => handleFetchDemElevation(nodeIds),
    onShowElevationProfile: (linkId: string) => {
      setElevationProfileScrubPoint(null);
      setElevationProfileLinkIds([linkId]);
    },
    isFetchingDem,
    elevationSource,
    visibleDemSourceIds,
    onChangeElevationSource: handleChangeElevationSource,
    onDeleteDemSource: handleDeleteDemSource,
    onRestoreDemSources: handleRestoreDemSources,
    autoSrtmElevation,
    onToggleAutoSrtmElevation: () => {
      setAutoSrtmElevation((v) => {
        const next = !v;
        if (next) {
          void syncNodesToActiveDem(elevationSource, datumOffsetM, userDem, {
            showSyncToast: true,
          });
        }
        return next;
      });
    },
    datumOffsetM,
    onChangeDatumOffsetM: handleChangeDatumOffsetM,
    userDem,
    onUploadUserDemFile: handleUploadUserDemFile,
    onUpdateUserDem: handleUpdateUserDem,
    onClearUserDem: () => {
      setUserDem(null);
      if (elevationSource === 'user-dem') {
        handleChangeElevationSource(
          visibleDemSourceIds.find((id) => id !== 'user-dem') ?? 'srtm-regional'
        );
      }
      showToast(lang === 'en' ? 'User DEM layer removed.' : 'Layer DEM pengguna dihapus.');
    },
    onImportGeoJsonFile: handleImportGeoJsonFile,
    hasGeoOverlay:
      gisOverlay !== null || customMapLayers.some((l) => l.kind === 'geojson'),
    onClearGeoOverlay: () => {
      setGisOverlay(null);
      setGisOverlayRaw(undefined);
      setCustomMapLayers((prev) => prev.filter((l) => l.kind !== 'geojson'));
      showToast(lang === 'en' ? 'GeoJSON layer removed.' : 'Layer GeoJSON dihapus.');
    },
    customMapLayers,
    onAddCustomXyzLayer: (name: string, url: string) => {
      setCustomMapLayers((prev) => [
        ...prev,
        {
          id: `xyz_${Date.now()}`,
          name,
          kind: 'xyz',
          url,
          opacity: 0.75,
          visible: true,
        },
      ]);
      showToast(
        lang === 'en' ? `XYZ layer "${name}" added.` : `Layer XYZ "${name}" ditambahkan.`
      );
    },
    onToggleCustomLayer: (layerId: string) =>
      setCustomMapLayers((prev) =>
        prev.map((l) => (l.id === layerId ? { ...l, visible: !l.visible } : l))
      ),
    onRemoveCustomLayer: (layerId: string) => {
      setCustomMapLayers((prev) => prev.filter((l) => l.id !== layerId));
      showToast(lang === 'en' ? 'Custom layer removed.' : 'Layer kustom dihapus.');
    },
    currentViewport,
    onChangeCoordinateSettings: handleChangeCoordinateSettings,
    onConvertRawProjectedToUtm: handleConvertRawProjectedToUtm,
    onSyncProjectionUtm: handleSyncProjectionUtm,
    onSyncDisplayCrs: handleSyncDisplayCrs,
    onSyncUtmZone: handleSyncUtmZoneOnly,
    displayLengthUnit,
    onToggleDisplayLengthUnit: handleToggleDisplayLengthUnit,
  };

  return (
    <I18nProvider lang={lang} onChangeLang={setLang}>
      {showBootSplash && <AppLoadingScreen lang={lang} onComplete={handleBootSplashComplete} />}
      <div className="h-dvh w-full max-w-full flex flex-col overflow-hidden bg-[#F4F7FA] dark:bg-[#070B12] text-slate-900 dark:text-slate-100">
      {/* Hidden input fallback for iframe File Open */}
      <input
        ref={fallbackFileInputRef}
        type="file"
        accept=".inp,.net,.idpnet.json,.indopanet.json,.json,.ejsdb"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            const lower = f.name.toLowerCase();
            if (lower.endsWith('.inp') || lower.endsWith('.net')) handleImportInpFile(f);
            else handleImportGeoJsonFile(f);
          }
          e.target.value = '';
        }}
      />
      {/* Hidden input for Calibration panel multi-file / ZIP sensor upload */}
      <input
        ref={calibrationSensorRef}
        type="file"
        accept=".csv,.json,.txt,.zip"
        multiple
        className="hidden"
        onChange={(e) => {
          const list = e.target.files ? Array.from(e.target.files) : [];
          if (list.length > 0) void handleImportSensorFiles(list);
          e.target.value = '';
        }}
      />

      {/* Unified Single-Row Studio Header */}
      <ActionToolbar
        brandSlot={
          <HeaderBrandCluster
            projectName={network.name}
            activeLocalFileName={activeLocalFileName}
            isDirty={isDirty}
            lang={lang}
            onOpenWelcome={() => setWelcomeOpen(true)}
            onOpenLocalProjects={() => setProjectsModalOpen(true)}
            scenariosEnabled={scenariosEnabled}
            scenarios={scenarios}
            activeScenarioId={activeScenarioId}
            onToggleScenarios={() => {
              setScenariosEnabled((v) => {
                const next = !v;
                if (next && scenarios.length === 0) {
                  setBottomTab('scenarios');
                  setBottomPanelOpen(true);
                }
                return next;
              });
            }}
            onSelectScenario={handleSelectScenarioFromBar}
            onCreateScenario={() => {
              setScenariosEnabled(true);
              setBottomTab('scenarios');
              setBottomPanelOpen(true);
            }}
            onOpenBottomComparison={() => {
              setBottomTab('scenarios');
              setBottomPanelOpen(true);
            }}
          />
        }
        utilitySlot={
          <HeaderUtilityCluster
            projectName={network.name}
            activeLocalFileName={activeLocalFileName}
            isDirty={isDirty}
            lang={lang}
            darkMode={darkMode}
            onToggleLang={() => setLang((l) => (l === 'id' ? 'en' : 'id'))}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            onOpenWelcome={() => setWelcomeOpen(true)}
            onOpenLocalProjects={() => setProjectsModalOpen(true)}
            isPwaInstalled={isPwaInstalled}
            onInstallPwa={() => {
              if (isPwaInstallable) {
                void triggerPwaInstall().then((outcome) => {
                  if (outcome === 'unavailable') {
                    setPwaInstallModalOpen(true);
                  } else if (outcome === 'accepted') {
                    showToast(
                      lang === 'en'
                        ? 'Indopanet installed as a desktop/mobile app.'
                        : 'Indopanet berhasil diinstal sebagai aplikasi PWA.'
                    );
                  }
                });
              } else {
                setPwaInstallModalOpen(true);
              }
            }}
            onOpenHelpIndopanet={() => setHelpIndopanetOpen(true)}
            onOpenShortcuts={() => setShortcutsOpen(true)}
            onOpenAbout={() => setAboutModalOpen(true)}
            onOpenScripts={() => {
              setLeftTab('scripts');
              setLeftPanelOpen(true);
            }}
            onOpenDonateModal={() => setDonateModalOpen(true)}
            onOpenFeedbackModal={() => setFeedbackModalOpen(true)}
          />
        }
        lang={lang}
        canUndo={past.length > 0}
        canRedo={future.length > 0}
        hasSimulation={simResult !== null}
        isSimulating={isSimulating}
        simProgressPct={simProgressPct}
        simProgressLabel={simProgressLabel}
        hasActiveScenario={activeScenarioId !== null}
        recentProjects={localProjects}
        leftPanelOpen={leftPanelOpen}
        bottomPanelOpen={bottomPanelOpen}
        rightPanelOpen={rightPanelOpen}
        timesteps={simResult?.timesteps ?? []}
        timestepIndex={timestepIndex}
        isPlayingEps={isPlayingEps}
        playSpeed={playSpeed}
        onNewProject={handleStartNewEmptyProject}
        onOpenLocalProjects={() => setProjectsModalOpen(true)}
        onPickFromDisk={handlePickFromDisk}
        onLoadRecentProject={handleLoadProjectRecord}
        onSaveProject={() => handleSaveLocalFile(false)}
        onSaveAsProject={() => handleSaveLocalFile(true)}
        onImportInpFile={handleImportInpFile}
        onImportGeoJsonFile={handleImportGeoJsonFile}
        onOpenModelBuilder={() => setModelBuilderOpen(true)}
        onOpenCustomerImportWizard={() => setCustomerWizardOpen(true)}
        onOpenZoneImportWizard={() => setZoneImportOpen(true)}
        onImportSensorFiles={handleImportSensorFiles}
        onOpenGeoreference={() => setGeorefOpen(true)}
        onExportInp={() => {
          const slug = network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
          downloadTextFile(`${slug}.inp`, exportToInp(network));
          showToast(
            lang === 'en' ? `File "${slug}.inp" exported.` : `Berkas "${slug}.inp" diekspor.`
          );
        }}
        onExportScenarioAsProject={() => {
          const activeSc = scenarios.find((s) => s.id === activeScenarioId);
          const scSlug = (activeSc?.name || network.name).toLowerCase().replace(/[^a-z0-9]+/g, '_');
          const standalone = {
            ...network,
            name: activeSc ? `${network.name} - ${activeSc.name}` : network.name,
          };
          downloadTextFile(
            `${scSlug}.idpnet.json`,
            buildIndopanetProjectPayload(standalone),
            'application/json'
          );
          showToast(
            lang === 'en'
              ? `Scenario exported as standalone project "${scSlug}.idpnet.json".`
              : `Skenario diekspor sebagai proyek mandiri "${scSlug}.idpnet.json".`
          );
        }}
        onExportGeoJson={() => setExportGeoJsonOpen(true)}
        onExportCsv={() => {
          if (!simResult) return;
          const slug = network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
          downloadTextFile(
            `${slug}_hasil.csv`,
            exportResultsCSV(network, simResult, timestepIndex, lang),
            'text/csv;charset=utf-8'
          );
          showToast(lang === 'en' ? 'CSV report exported.' : 'Laporan CSV diekspor.');
        }}
        onExportXlsx={async () => {
          const slug = network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
          const { exportResultsXlsx } = await import('./engine/xlsxExporter');
          const xlsxBytes = exportResultsXlsx(network, simResult, timestepIndex, lang, boqSettings, iwaSettings);
          downloadBinaryFile(
            `${slug}_indopanet.xlsx`,
            xlsxBytes,
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          );
          showToast(
            lang === 'en'
              ? `Multi-sheet Excel workbook "${slug}_indopanet.xlsx" (9 sheets) exported.`
              : `Workbook Excel "${slug}_indopanet.xlsx" (9 sheet termasuk RAB, IWA & Energi) diekspor.`
          );
        }}
        onExportDxf={async () => {
          const { exportToDxf } = await import('./engine/dxfExporter');
          const { dxfText, stats } = exportToDxf(network, {
            timestep: currentTimestep,
            includeCustomerPoints: true,
            includeZones: true,
            includeLabels: true,
          });
          const slug = network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
          downloadTextFile(`${slug}_utm_${stats.utmZoneId}.dxf`, dxfText, 'application/dxf;charset=utf-8');
          showToast(
            lang === 'en'
              ? `CAD DXF "${slug}_utm_${stats.utmZoneId}.dxf" exported (${stats.entityCount} entities, UTM ${stats.utmZoneId}).`
              : `Berkas CAD "${slug}_utm_${stats.utmZoneId}.dxf" diekspor (${stats.entityCount} entitas, UTM ${stats.utmZoneId}).`
          );
        }}
        onExportKml={async () => {
          const { exportNetworkToKml } = await import('./engine/kmlCodec');
          const { kmlText, stats } = exportNetworkToKml(network, {
            timestep: currentTimestep,
            includeCustomerPoints: true,
            includeZones: true,
          });
          const slug = network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'indopanet';
          downloadTextFile(
            `${slug}.kml`,
            kmlText,
            'application/vnd.google-earth.kml+xml;charset=utf-8'
          );
          showToast(
            lang === 'en'
              ? `Google Earth KML "${slug}.kml" exported (${stats.linkCount} links, ${stats.nodeCount} nodes).`
              : `Google Earth "${slug}.kml" diekspor (${stats.linkCount} link, ${stats.nodeCount} node).`
          );
        }}
        onExportKmz={async () => {
          const { buildKmzFromKml, exportNetworkToKml } = await import('./engine/kmlCodec');
          const { kmlText, stats } = exportNetworkToKml(network, {
            timestep: currentTimestep,
            includeCustomerPoints: true,
            includeZones: true,
          });
          const kmzBytes = buildKmzFromKml(kmlText);
          const slug = network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'indopanet';
          downloadBinaryFile(`${slug}.kmz`, kmzBytes, 'application/vnd.google-earth.kmz');
          showToast(
            lang === 'en'
              ? `Google Earth KMZ "${slug}.kmz" exported (${stats.linkCount} links, ${stats.nodeCount} nodes).`
              : `Google Earth "${slug}.kmz" diekspor (${stats.linkCount} link, ${stats.nodeCount} node).`
          );
        }}
        onExportExecutivePdf={async () => {
          if (!simResult) return;
          const { exportExecutiveReportPdf } = await import('./services/executivePdfExporter');
          const { filename, pageCount } = await exportExecutiveReportPdf(network, simResult, {
            lang,
            boqSettings,
            iwaSettings,
            timestepIndex,
          });
          showToast(
            lang === 'en'
              ? `Executive PDF "${filename}" (${pageCount} pages) exported.`
              : `Laporan Eksekutif PDF "${filename}" (${pageCount} halaman) berhasil diekspor.`
          );
        }}
        onAllocateCustomers={handleAllocateCustomers}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onOpenOperational={(tab) => setOperationalModalTab(tab)}
        onOpenDataTables={() => {
          setBottomTab('tables');
          setBottomPanelOpen(true);
        }}
        onOpenHglProfile={() => {
          setBottomTab('hgl');
          setBottomPanelOpen(true);
        }}
        onOpenDemoModal={() => setDemoModalOpen(true)}
        onRunSimulation={() => handleRunSimulation(true)}
        onStopSimulation={handleStopSimulation}
        onOpenSimSettings={() => setSimSettingsOpen(true)}
        onOpenReport={() => setReportModalOpen(true)}
        onOpenMapPrint={() => setMapPrintOpen(true)}
        showAiAgent={!isDesktopRuntime}
        aiAgentOpen={aiAgentOpen}
        onToggleAiAgent={() => setAiAgentOpen((v) => !v)}
        onOpenCloudCollab={() => setCloudCollabOpen(true)}
        cloudConnected={Boolean(cloudProjectId && cloudUser)}
        cloudPeerCount={cloudRemoteCursors.length}
        cloudSyncState={cloudSyncState}
        cloudPendingCount={cloudPendingPatches.length}
        onTogglePlayEps={() => setIsPlayingEps((p) => !p)}
        onCyclePlaySpeed={() =>
          setPlaySpeed((s) => (s === 1 ? 2 : s === 2 ? 5 : 1))
        }
        onChangeTimestepIndex={setTimestepIndex}
        onOpenSearch={() => setSearchModalOpen(true)}
        onToggleLeftPanel={() => setLeftPanelOpen((v) => !v)}
        onToggleBottomPanel={() => setBottomPanelOpen((v) => !v)}
        onToggleRightPanel={() => setRightPanelOpen((v) => !v)}
      />

      {/* Main Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative bg-[var(--surface-canvas)] lg:p-1.5 lg:gap-1.5">
        <ActivityLeftPanel
          lang={lang}
          isOpen={leftPanelOpen}
          activeTab={leftTab}
          externalReviewTrigger={reviewRefreshNonce}
          onChangeTab={setLeftTab}
          onToggleOpen={setLeftPanelOpen}
          network={network}
          selectedAssets={selectedAssets}
          scriptCode={scriptCode}
          onChangeScriptCode={setScriptCode}
          onRunScript={handleRunScript}
          hasScriptOutput={scriptOutput !== null}
          onOpenScriptModal={() => setScriptModalOpen(true)}
          onFocusIssue={handleFocusIssue}
          onSelectSubnetwork={handleSelectSubnetwork}
          onSelectZone={(zoneName) => {
            const matchedNodes = Object.values(network.nodes)
              .filter((n) => ((n.tag || '').trim() || 'DMA Utama') === zoneName)
              .map((n) => ({ kind: 'node' as const, id: n.id }));
            handleSelectAssets(matchedNodes);
            if (matchedNodes[0]) {
              const n = network.nodes[matchedNodes[0].id];
              if (n) setFocusTarget({ lat: n.lat, lng: n.lng, zoom: 15, ts: Date.now() });
            }
            showToast(
              lang === 'en'
                ? `Zone "${zoneName}" selected (${matchedNodes.length} nodes).`
                : `Zona "${zoneName}" dipilih (${matchedNodes.length} node).`
            );
          }}
          onSelectAsset={handleFocusAsset}
          onFocusCoords={(lat, lng, zoom) =>
            setFocusTarget({ lat, lng, zoom: zoom ?? 17, ts: Date.now() })
          }
          onOpenOperational={(tab) => setOperationalModalTab(tab)}
          onSaveSelectionSet={handleSaveSelectionSet}
          onApplySelectionSet={handleApplySelectionSet}
          onRenameSelectionSet={handleRenameSelectionSet}
          onDeleteSelectionSet={handleDeleteSelectionSet}
          onSaveBookmark={handleSaveBookmark}
          onFocusBookmark={handleFocusBookmark}
          onDeleteBookmark={handleDeleteBookmark}
          onNotify={showToast}
          simResult={simResult}
          timestepIndex={timestepIndex}
          spamCriteria={spamCriteria}
          onChangeSpamCriteria={setSpamCriteria}
          onUpdateNetwork={commitNetwork}
          onOpenPipeAutoSizing={() => {
            setBottomTab('tables');
            setTableCatRequest({ cat: 'pipes', nonce: Date.now() });
            setBottomPanelOpen(true);
          }}
          mapPanelContent={
            <RightSidePanel
              {...sharedRightPanelProps}
              panelMode="map-only"
              activeTab="map"
              isOpen={leftPanelOpen && leftTab === 'map'}
              onClose={() => setLeftPanelOpen(false)}
            />
          }
        />

        <main className="flex-1 flex flex-col min-w-0 min-h-0 relative lg:gap-1.5">
          <div className="flex-1 relative min-h-0 flex">
            <div className="relative flex-1 h-full min-w-0 flex lg:rounded-[8px] lg:border lg:border-slate-300/80 lg:dark:border-slate-800 lg:overflow-hidden">
              <GisNetworkCanvas
                lang={lang}
                network={network}
                timestep={currentTimestep}
                allTimesteps={simResult?.timesteps}
                symScaleScope={symScaleScope}
                basemap={basemap}
                basemapVisible={basemapVisible}
                basemapLabelsVisible={true}
                onChangeBasemap={setBasemap}
                activeTool={activeTool}
                onChangeTool={setActiveTool}
                areaSelectionMode={areaSelectionMode}
                onChangeAreaSelectionMode={setAreaSelectionMode}
                traceMode={traceMode}
                onChangeTraceMode={setTraceMode}
                selectedAssets={selectedAssets}
                onSelectAssets={handleSelectAssets}
                onTraceFromAsset={handleTraceFromAsset}
                nodeColorBy={nodeColorBy}
                nodeRangeMode={nodeRangeMode}
                nodeRamp={nodeRamp}
                nodeClasses={nodeClasses}
                nodePaletteMode={nodePaletteMode}
                nodeReversed={nodeReversed}
                nodeManualBreaks={nodeManualBreaks}
                nodeManualColors={nodeManualColors}
                nodeSizeMode={nodeSizeMode}
                linkColorBy={linkColorBy}
                linkRangeMode={linkRangeMode}
                linkRamp={linkRamp}
                linkClasses={linkClasses}
                linkPaletteMode={linkPaletteMode}
                linkReversed={linkReversed}
                linkManualBreaks={linkManualBreaks}
                linkManualColors={linkManualColors}
                nodeLabelBy={nodeLabelBy}
                linkLabelBy={linkLabelBy}
                defaultNodeColor={defaultNodeColor}
                defaultLinkColor={defaultLinkColor}
                showZones={showZones}
                zoneColorBy={zoneColorBy}
                zonePalette={zonePalette}
                zoneLabelBy={zoneLabelBy}
                defaultZoneColor={defaultZoneColor}
                showCustomerPoints={showCustomerPoints}
                showMapLabels={showMapLabels}
                onMoveMapLabel={handleMoveMapLabel}
                showFlowArrows={showFlowArrows}
                showMapLegends={showMapLegends}
                elevationSource={elevationSource}
                datumOffsetM={datumOffsetM}
                userDem={userDem}
                gisOverlay={gisOverlay}
                customMapLayers={customMapLayers}
                sensorObservations={displayedSensorObservations}
                highlightedCriticality={highlightedCriticalityProp}
                heatmapConfig={heatmapConfig}
                heatmapDeltaReport={scenarioDeltaReport}
                focusTarget={focusTarget}
                remoteCursors={cloudRemoteCursors}
                spatialComments={cloudProjectId ? cloudComments : []}
                onMapCursorMoveLatLng={cloudLiveCursor && cloudProjectId ? handleCloudCursorMove : undefined}
                onSelectSpatialComment={(commentId) => {
                  setCloudFocusedCommentId(commentId);
                  setCloudModalTab('comments');
                  setCloudCollabOpen(true);
                }}
                onViewportChange={setCurrentViewport}
                onToggleDisplayCrs={handleToggleDisplayCrs}
                linkEditMode={linkEditMode}
                onUpdateLinkEditMode={setLinkEditMode}
                onCreateNode={handleCreateNode}
                onAutoSplitPipe={handleAutoSplitPipe}
                onCreateCustomerPoint={handleCreateCustomerPoint}
                onMoveNode={handleMoveNode}
                onSnapNodeToPipe={handleSnapNodeToPipe}
                onMergeNodes={handleMergeNodes}
                onCreateLink={handleCreateLink}
                defaultPipeDiameter={defaultPipeDiameter}
                defaultPipeRoughness={defaultPipeRoughness}
                onChangeDefaultPipeDiameter={setDefaultPipeDiameter}
                onChangeDefaultPipeRoughness={setDefaultPipeRoughness}
                connectingCustomerId={connectingCustomerId}
                onConnectCustomerTarget={handleConnectCustomerTarget}
                onCancelCustomerConnect={() => setConnectingCustomerId(null)}
                onReconnectLinkEndpoints={handleReconnectLinkEndpoints}
                onRedrawLinkGeometry={handleRedrawLinkGeometry}
                onInsertPipeVertex={handleInsertPipeVertex}
                onMovePipeVertex={handleMovePipeVertex}
                onDeletePipeVertex={handleDeletePipeVertex}
                onStatusToast={showToast}
                bannerMessage={cloudSelectedAssetLockBanner}
                onDismissBanner={handleDismissBanner}
                onShowElevationProfile={handleShowElevationProfile}
                activeElevationProfileLinkIds={elevationProfileLinkIds}
                elevationProfileScrubPoint={elevationProfileScrubPoint}
                elevationProfilePeakPoint={elevationProfilePeakPoint}
                displayLengthUnit={displayLengthUnit}
                onToggleDisplayLengthUnit={handleToggleDisplayLengthUnit}
                darkMode={darkMode}
              />

              {/* Modern Stacked Notification Center — Top-Right of Map Canvas */}
              <NotificationCenter
                items={notifications}
                lang={lang}
                onDismiss={handleDismissNotification}
              />

              {/* Floating EPS Timeline Scrubber — Desktop (>=1280px) only; docked below map on mobile/iPad */}
              {isXlDesktop && elevationProfileLinkIds.length === 0 && (simResult?.timesteps.length ?? 0) > 1 && (
                <FloatingEpsTimeline
                  variant="floating"
                  lang={lang}
                  timesteps={simResult?.timesteps ?? []}
                  timestepIndex={timestepIndex}
                  isPlayingEps={isPlayingEps}
                  playSpeed={playSpeed}
                  onTogglePlayEps={() => setIsPlayingEps((p) => !p)}
                  onCyclePlaySpeed={() =>
                    setPlaySpeed((s) => (s === 1 ? 2 : s === 2 ? 5 : 1))
                  }
                  onChangeTimestepIndex={setTimestepIndex}
                />
              )}

              {elevationProfileLinkIds.length > 0 && (
                <Suspense fallback={null}>
                  <ElevationProfileModal
                    isOpen={true}
                    linkIds={elevationProfileLinkIds}
                    network={network}
                    lang={lang}
                    activeTool={activeTool}
                    displayLengthUnit={displayLengthUnit}
                    elevationSource={elevationSource}
                    datumOffsetM={datumOffsetM}
                    userDem={userDem}
                    preferredUtmZone={network.coordinateBounds?.preferredUtmZone}
                    displayCrs={network.coordinateBounds?.displayCrs}
                    isSyncingDem={isFetchingDem}
                    onClose={handleCloseElevationProfile}
                    onFocusPoint={setElevationProfileScrubPoint}
                    onPeakChange={setElevationProfilePeakPoint}
                    onActivateNodeTool={handleActivateNodeTool}
                    onSelectProfileTool={setActiveTool}
                    onSnapNode={(linkId, pt, elevMeters) => {
                      const nodeType =
                        activeTool === 'reservoir' || activeTool === 'tank' ? activeTool : 'junction';
                      handleAutoSplitPipe(linkId, pt, false, {
                        elevationOverrideMeters: elevMeters,
                        nodeType,
                      });
                    }}
                    onSyncNodesDem={(nodeIds) => handleFetchDemElevation(nodeIds)}
                    onSyncUtmZone={(zoneId) =>
                      handleChangeCoordinateSettings({
                        preferredUtmZone: zoneId,
                        displayCrs: 'UTM',
                      })
                    }
                    onToggleDisplayCrs={handleToggleDisplayCrs}
                  />
                </Suspense>
              )}
            </div>
          </div>

          {/* Docked EPS Timeline Strip — Mobile & iPad (<1280px), zero overlap with map controls */}
          {!isXlDesktop && elevationProfileLinkIds.length === 0 && (simResult?.timesteps.length ?? 0) > 1 && (
            <FloatingEpsTimeline
              variant="docked"
              lang={lang}
              timesteps={simResult?.timesteps ?? []}
              timestepIndex={timestepIndex}
              isPlayingEps={isPlayingEps}
              playSpeed={playSpeed}
              onTogglePlayEps={() => setIsPlayingEps((p) => !p)}
              onCyclePlaySpeed={() =>
                setPlaySpeed((s) => (s === 1 ? 2 : s === 2 ? 5 : 1))
              }
              onChangeTimestepIndex={setTimestepIndex}
            />
          )}

          {bottomPanelOpen && (
            <Suspense fallback={null}>
              <BottomWorkspacePanel
                lang={lang}
                isOpen={true}
                activeTab={bottomTab}
                onChangeTab={setBottomTab}
                onClose={() => setBottomPanelOpen(false)}
                network={network}
                simResult={simResult}
                timestepIndex={timestepIndex}
                selectedAssets={selectedAssets}
            onSelectAsset={handleFocusAsset}
            onOpenAssetDetail={(target) => setDetailTarget(target)}
            srVisibleColumns={srVisibleColumns}
            onOpenSrColumnsModal={() =>
              setSrVisibleColumns((prev) =>
                prev.length > COMPACT_SR_COLUMNS.length ? COMPACT_SR_COLUMNS : FULL_SR_COLUMNS
              )
            }
            highlightedCriticalityLinkId={highlightedCriticality?.targetLinkId ?? null}
            onHighlightCriticality={setHighlightedCriticality}
            onSimulateIsolationClose={handleSimulateIsolationClose}
            sensorObservations={displayedSensorObservations}
            onImportSensorPrompt={() => calibrationSensorRef.current?.click()}
            onUpdateObservationValue={(obsId, nextVal) =>
              setSensorObservations((prev) =>
                prev.map((o) => (o.id === obsId ? { ...o, value: nextVal } : o))
              )
            }
            onApplyCalibrationSuggestions={handleApplyCalibrationSuggestions}
            onRunAutoCalibration={handleRunAutoCalibration}
            isAutoCalibrating={isAutoCalibrating}
            autoCalResult={autoCalResult}
            scadaConfig={scadaConfig}
            onChangeScadaConfig={handleChangeScadaConfig}
            scadaPollingActive={scadaPollingActive}
            scadaFetching={scadaFetching}
            scadaLastSync={scadaLastSync}
            scadaLastCount={scadaLastCount}
            scadaError={scadaError}
            onFetchScadaOnce={() => void handleFetchScadaOnce(false)}
            onToggleScadaPolling={handleToggleScadaPolling}
            scadaTagMappings={scadaTagMappings}
            onChangeScadaTagMappings={handleChangeScadaTagMappings}
            scadaMqttCredentials={scadaMqttCredentials}
            onChangeScadaMqttCredentials={setScadaMqttCredentials}
            scadaReplayProps={{
              isRecording: scadaRecordingActive,
              recordingSession: scadaRecordingSession,
              savedSessions: scadaSavedReplaySessions,
              activeReplaySessionId,
              replayFrameIndex,
              isPlayingReplay,
              playbackSpeed: replaySpeed,
              onToggleRecording: handleToggleScadaRecording,
              onCaptureFrameNow: () => recordScadaSnapshot(sensorObservations),
              onSelectReplaySession: handleSelectReplaySession,
              onSetReplayFrameIndex: (idx) => {
                setIsPlayingReplay(false);
                setReplayFrameIndex(idx);
              },
              onTogglePlayReplay: () => {
                if (!activeReplaySession || activeReplaySession.frames.length <= 1) return;
                if (replayFrameIndex >= activeReplaySession.frames.length - 1) {
                  setReplayFrameIndex(0);
                }
                setIsPlayingReplay((v) => !v);
              },
              onChangePlaybackSpeed: setReplaySpeed,
              onDeleteReplaySession: handleDeleteReplaySession,
              onImportReplaySessionJson: handleImportReplaySessionJson,
            }}
            scriptOutput={scriptOutput}
            scenarios={scenarios}
            activeScenarioId={activeScenarioId}
            baseSummary={baseSummary}
            onCreateScenario={handleCreateScenario}
            onDuplicateScenario={handleDuplicateScenario}
            onLoadScenario={handleLoadScenario}
            onDeleteScenario={(id) => {
              setScenarios((prev) => prev.filter((s) => s.id !== id));
              if (activeScenarioId === id) setActiveScenarioId(null);
              if (scenarioDeltaReport?.scenarioId === id) handleClearScenarioDelta();
            }}
            onCompareScenarioDelta={handleCompareScenarioDelta}
            scenarioDeltaReport={scenarioDeltaReport}
            onClearScenarioDelta={handleClearScenarioDelta}
            isComparingScenarioId={isComparingScenarioId}
            onRunCriticalBatch={handleRunCriticalBatch}
            isRunningCriticalBatch={isRunningCriticalBatch}
            criticalBatchResults={criticalBatchResults}
            onSaveBatchScenario={handleSaveBatchScenario}
            onSaveAllBatchScenarios={handleSaveAllBatchScenarios}
            onSaveCrisisScenario={handleSaveCrisisScenario}
            onExportScenarioAsProject={(sc) => {
              const parsed = parseInpFile(sc.inpContent, `${network.name} - ${sc.name}`);
              const slug = `${network.name}_${sc.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '_');
              downloadTextFile(
                `${slug}.idpnet.json`,
                buildIndopanetProjectPayload(parsed),
                'application/json'
              );
              showToast(
                lang === 'en'
                  ? `Scenario exported as standalone project "${slug}.idpnet.json".`
                  : `Skenario diekspor sebagai proyek mandiri "${slug}.idpnet.json".`
              );
            }}
            elevationSource={elevationSource}
            datumOffsetM={datumOffsetM}
            userDem={userDem}
            displayLengthUnit={displayLengthUnit}
            onUpdateNode={handleUpdateNode}
            onUpdateLink={handleUpdateLink}
            onUpdateCustomer={handleUpdateCustomer}
            canUndo={past.length > 0}
            canRedo={future.length > 0}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onOpenScriptModal={() => setScriptModalOpen(true)}
            boqSettings={boqSettings}
            onChangeBoqSettings={setBoqSettings}
            spamCriteria={spamCriteria}
            onApplyPipeSizingBatch={handleApplyPipeSizingBatch}
            tableCatRequest={tableCatRequest}
            onUpdateNetwork={commitNetwork}
            onExportXlsx={async () => {
              const slug = network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
              const { exportResultsXlsx } = await import('./engine/xlsxExporter');
              const xlsxBytes = exportResultsXlsx(network, simResult, timestepIndex, lang, boqSettings, iwaSettings);
              downloadBinaryFile(
                `${slug}_indopanet.xlsx`,
                xlsxBytes,
                'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
              );
              showToast(
                lang === 'en'
                  ? `Multi-sheet Excel workbook "${slug}_indopanet.xlsx" (9 sheets) exported.`
                  : `Workbook Excel "${slug}_indopanet.xlsx" (9 sheet termasuk RAB, IWA & Energi) diekspor.`
              );
            }}
              />
            </Suspense>
          )}
        </main>

        <RightSidePanel
          {...sharedRightPanelProps}
          panelMode="asset-only"
          activeTab="asset"
          isOpen={rightPanelOpen}
          onClose={() => setRightPanelOpen(false)}
        />
      </div>

      {/* Bottom Status Bar */}
      <StatusBar
        lang={lang}
        options={network.options}
        demandScenarios={network.demandScenarios}
        coordinateBounds={network.coordinateBounds}
        simResult={simResult}
        scenariosEnabled={scenariosEnabled}
        scenarios={scenarios}
        activeScenarioId={activeScenarioId}
        onToggleScenarios={() => {
          setScenariosEnabled((v) => {
            const next = !v;
            if (next && scenarios.length === 0) {
              setBottomTab('scenarios');
              setBottomPanelOpen(true);
            }
            return next;
          });
        }}
        onSelectScenario={handleSelectScenarioFromBar}
        onCreateScenario={() => {
          setScenariosEnabled(true);
          setBottomTab('scenarios');
          setBottomPanelOpen(true);
        }}
        onOpenSimSettings={() => setSimSettingsOpen(true)}
        onOpenDemandsModal={() => setDemandsModalOpen(true)}
        onOpenSimReport={() => setReportModalOpen(true)}
        onOpenProjection={() => {
          setLeftTab('map');
          setLeftPanelOpen(true);
        }}
        onOpenBottomComparison={() => {
          setBottomTab('scenarios');
          setBottomPanelOpen(true);
        }}
        onOpenAbout={() => setAboutModalOpen(true)}
        displayLengthUnit={displayLengthUnit}
        onToggleDisplayLengthUnit={handleToggleDisplayLengthUnit}
        nodeCount={Object.keys(network.nodes).length}
        linkCount={Object.keys(network.links).length}
      />

      {/* Modals */}
      <WelcomeModal
        isOpen={welcomeOpen}
        lang={lang}
        onClose={() => setWelcomeOpen(false)}
        onStartNewProject={handleStartNewEmptyProject}
        onImportInpFile={handleImportInpFile}
        onImportGeoJsonFile={handleImportGeoJsonFile}
        onOpenModelBuilder={() => setModelBuilderOpen(true)}
        onOpenLocalProjects={() => setProjectsModalOpen(true)}
        onToggleLang={() => setLang((l) => (l === 'id' ? 'en' : 'id'))}
      />

      {modelBuilderOpen && (
        <Suspense fallback={null}>
          <ModelBuilderModal
            isOpen={true}
            lang={lang}
            darkMode={darkMode}
            defaultUtmZone={
              network.coordinateBounds?.preferredUtmZone &&
              network.coordinateBounds.preferredUtmZone !== 'auto'
                ? network.coordinateBounds.preferredUtmZone
                : '48S'
            }
            demOpts={{ elevationSource, datumOffsetM, userDem }}
            onClose={() => setModelBuilderOpen(false)}
            onBuildComplete={handleBuiltGisModel}
          />
        </Suspense>
      )}

      <SimulationSettingsModal
        isOpen={simSettingsOpen}
        lang={lang}
        options={network.options}
        patterns={network.patterns}
        nodeIds={Object.keys(network.nodes)}
        onClose={() => setSimSettingsOpen(false)}
        onSave={(opts: SimulationOptions) => {
          const prevIsSI = getUnitConversion(network.options.flowUnits).isSI;
          const nextIsSI = getUnitConversion(opts.flowUnits).isSI;
          commitNetwork((prev) => ({ ...prev, options: opts }));
          if (prevIsSI !== nextIsSI) {
            setDisplayLengthUnit(nextIsSI ? 'm' : 'ft');
          }
          showToast(
            lang === 'en'
              ? 'Simulation settings saved. Click Simulate to update.'
              : 'Pengaturan simulasi disimpan. Klik Simulasikan untuk memperbarui.'
          );
        }}
      />

      <OperationalDataModal
        isOpen={operationalModalTab !== null}
        initialTab={operationalModalTab ?? 'patterns'}
        network={network}
        selectedAssets={selectedAssets}
        onClose={() => setOperationalModalTab(null)}
        onUpdateNetwork={commitNetwork}
      />

      {customerWizardOpen && (
        <Suspense fallback={null}>
          <CustomerPointWizardModal
            isOpen={true}
            network={network}
            onClose={() => setCustomerWizardOpen(false)}
            onImportComplete={(imported, autoOpenAlloc) => {
              const count = Object.keys(imported).length;
              commitNetwork((prev) => ({
                ...prev,
                customerPoints: { ...(prev.customerPoints ?? {}), ...imported },
              }));
              setShowCustomerPoints(true);
              showToast(
                lang === 'en'
                  ? `${count} customer point(s) imported.`
                  : `${count} titik pelanggan berhasil diimpor.`
              );
              if (autoOpenAlloc) {
                setCustomerAllocOpen(true);
              }
            }}
          />
        </Suspense>
      )}

      {zoneImportOpen && (
        <Suspense fallback={null}>
          <ZoneImportWizardModal
            isOpen={true}
            lang={lang}
            defaultUtmZone={
              network.coordinateBounds?.preferredUtmZone &&
              network.coordinateBounds.preferredUtmZone !== 'auto'
                ? network.coordinateBounds.preferredUtmZone
                : resolveProjectionSync(Object.values(network.nodes), currentViewport).preferredUtmZone
            }
            activePaletteId={zonePalette}
            onClose={() => setZoneImportOpen(false)}
            onImportComplete={handleCompleteZoneImport}
          />
        </Suspense>
      )}

      {customerAllocOpen && (
        <Suspense fallback={null}>
          <CustomerAllocationModal
            isOpen={true}
            network={network}
            selectedAssets={selectedAssets}
            onClose={() => setCustomerAllocOpen(false)}
            onOpenImportWizard={() => {
              setCustomerAllocOpen(false);
              setCustomerWizardOpen(true);
            }}
            onExecuteAllocation={(updated, allocatedCount) => {
              commitNetwork((prev) => ({ ...prev, customerPoints: updated }));
              showToast(
                lang === 'en'
                  ? `${allocatedCount} customer point(s) allocated to network.`
                  : `${allocatedCount} titik pelanggan berhasil dialokasikan ke jaringan.`
              );
            }}
            onExecuteAllocationReport={(report, { activateCustomerScenario }) => {
              commitNetwork((prev) => {
                const nextOptions = report.writesToJunctions
                  ? {
                      ...prev.options,
                      demandIncludeCustomerPoints: false,
                    }
                  : activateCustomerScenario && prev.options.demandIncludeCustomerPoints === false
                    ? {
                        ...prev.options,
                        demandIncludeCustomerPoints: true,
                      }
                    : prev.options;
                return {
                  ...prev,
                  customerPoints: report.updated,
                  nodes: report.writesToJunctions ? report.updatedNodes : prev.nodes,
                  options: nextOptions,
                };
              });
              const methodSummary =
                report.method === 'nearest-pipe-split'
                  ? lang === 'en'
                    ? `${report.splitAllocatedCount} split across 2 nodes`
                    : `${report.splitAllocatedCount} terbagi 2 node`
                  : report.method === 'nearest-junction'
                    ? lang === 'en'
                      ? 'nearest junction'
                      : 'junction terdekat'
                    : lang === 'en'
                      ? 'nearest pipe endpoint'
                      : 'ujung pipa terdekat';
              const unallocMsg =
                report.unallocatedCount > 0
                  ? lang === 'en'
                    ? ` · ${report.unallocatedCount} unallocated`
                    : ` · ${report.unallocatedCount} tidak terjangkau`
                  : '';
              showToast(
                lang === 'en'
                  ? `${report.allocatedCount} customer point(s) allocated (${report.totalAllocatedLps.toFixed(2)} L/s · ${methodSummary}${unallocMsg}).`
                  : `${report.allocatedCount} titik pelanggan dialokasikan (${report.totalAllocatedLps.toFixed(2)} L/s · ${methodSummary}${unallocMsg}).`
              );
            }}
          />
        </Suspense>
      )}

      <SimulationReportModal
        isOpen={reportModalOpen}
        lang={lang}
        simResult={simResult}
        network={network}
        displayLengthUnit={displayLengthUnit}
        onClose={() => setReportModalOpen(false)}
        onOpenTables={() => {
          setBottomTab('tables');
          setBottomPanelOpen(true);
        }}
        onOpenMapPrint={() => setMapPrintOpen(true)}
        onSelectAsset={handleFocusAsset}
        onOpenOperational={(tab) => setOperationalModalTab(tab)}
        iwaSettings={iwaSettings}
        onChangeIwaSettings={setIwaSettings}
        onUpdateNetwork={commitNetwork}
        onExportDxf={async () => {
          const { exportToDxf } = await import('./engine/dxfExporter');
          const { dxfText, stats } = exportToDxf(network, {
            timestep: currentTimestep,
            includeCustomerPoints: true,
            includeZones: true,
            includeLabels: true,
          });
          const slug = network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
          downloadTextFile(`${slug}_utm_${stats.utmZoneId}.dxf`, dxfText, 'application/dxf;charset=utf-8');
          showToast(
            lang === 'en'
              ? `CAD DXF "${slug}_utm_${stats.utmZoneId}.dxf" exported (${stats.entityCount} entities, UTM ${stats.utmZoneId}).`
              : `Berkas CAD "${slug}_utm_${stats.utmZoneId}.dxf" diekspor (${stats.entityCount} entitas, UTM ${stats.utmZoneId}).`
          );
        }}
        onExportExecutivePdf={async () => {
          if (!simResult) return;
          const { exportExecutiveReportPdf } = await import('./services/executivePdfExporter');
          const { filename, pageCount } = await exportExecutiveReportPdf(network, simResult, {
            lang,
            boqSettings,
            iwaSettings,
            timestepIndex,
          });
          showToast(
            lang === 'en'
              ? `Executive PDF "${filename}" (${pageCount} pages) exported.`
              : `Laporan Eksekutif PDF "${filename}" (${pageCount} halaman) berhasil diekspor.`
          );
        }}
      />

      <AssetSearchModal
        isOpen={searchModalOpen}
        lang={lang}
        network={network}
        onClose={() => setSearchModalOpen(false)}
        onSelectAsset={handleFocusAsset}
      />

      <AssetDetailModal
        lang={lang}
        target={detailTarget}
        network={network}
        timestep={currentTimestep}
        darkMode={darkMode}
        displayLengthUnit={displayLengthUnit}
        onClose={() => setDetailTarget(null)}
        onFocusMainMap={(lat, lng, assetKind, assetId) => {
          if (assetKind && assetId) {
            handleFocusAsset(assetKind, assetId);
          } else {
            setFocusTarget({ lat, lng, zoom: 17, ts: Date.now() });
          }
        }}
      />

      <LocalProjectsModal
        isOpen={projectsModalOpen}
        onClose={() => setProjectsModalOpen(false)}
        localProjects={localProjects}
        currentProjectId={network.id}
        currentProjectName={network.name}
        activeLocalFileName={activeLocalFileName}
        onRenameCurrentProject={(name) =>
          setNetwork((prev) => ({ ...prev, name }))
        }
        onSaveToLocalFile={() => handleSaveLocalFile(false)}
        onSaveAsLocalFile={() => handleSaveLocalFile(true)}
        onPickFromDisk={handlePickFromDisk}
        onLoadProject={handleLoadProjectRecord}
        onDeleteLocalProject={(projectId) => {
          setLocalProjects(removeLocalRecentProject(projectId));
          showToast(
            lang === 'en'
              ? 'Local draft removed from browser history.'
              : 'Draf lokal dihapus dari riwayat browser.'
          );
        }}
        onNewEmptyProject={handleStartNewEmptyProject}
        onImportInpClick={() => setWelcomeOpen(true)}
      />

      <PwaInstallModal
        isOpen={pwaInstallModalOpen}
        lang={lang}
        isInstallable={isPwaInstallable}
        isIOS={isPwaIOS}
        onTriggerNativeInstall={() => {
          void triggerPwaInstall().then((outcome) => {
            if (outcome === 'accepted') {
              setPwaInstallModalOpen(false);
              showToast(
                lang === 'en'
                  ? 'Indopanet installed as a standalone app.'
                  : 'Indopanet berhasil diinstal sebagai aplikasi PWA.'
              );
            }
          });
        }}
        onClose={() => setPwaInstallModalOpen(false)}
      />

      <GeoreferenceModal
        isOpen={georefOpen}
        lang={lang}
        network={network}
        onClose={() => setGeorefOpen(false)}
        onApply={(transformed) => {
          commitNetwork(() => transformed);
          setBasemap((prev) => (prev === 'cad-grid' ? (darkMode ? 'carto-dark' : 'carto-light') : prev));
          const allN = Object.values(transformed.nodes);
          if (allN.length > 0) {
            const avgLat = allN.reduce((s, n) => s + n.lat, 0) / allN.length;
            const avgLng = allN.reduce((s, n) => s + n.lng, 0) / allN.length;
            setFocusTarget({ lat: avgLat, lng: avgLng, zoom: 14, ts: Date.now() });
          }
          showToast(
            lang === 'en'
              ? 'Georeference transform applied to network.'
              : 'Transformasi georeference berhasil diterapkan ke jaringan.'
          );
        }}
      />

      <ExportGeoJsonModal
        isOpen={exportGeoJsonOpen}
        lang={lang}
        hasSimulation={simResult !== null}
        selectedCount={selectedAssets.length}
        customerCount={Object.keys(network.customerPoints ?? {}).length}
        defaultUtmZone={
          network.coordinateBounds?.preferredUtmZone &&
          network.coordinateBounds.preferredUtmZone !== 'auto'
            ? network.coordinateBounds.preferredUtmZone
            : '48S'
        }
        onClose={() => setExportGeoJsonOpen(false)}
        onExport={async ({ format = 'geojson', crsCode = 'wgs84', includeResults, selectedOnly, includeCustomerPoints }) => {
          const slug = network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
          const selectedAssetKeys = selectedOnly
            ? new Set(selectedAssets.map((a) => `${a.kind}:${a.id}`))
            : undefined;
          if (format === 'shapefile') {
            const [{ exportNetworkToShapefileZip }, { makeCrsSpec }] = await Promise.all([
              import('./engine/shapefileExporter'),
              import('./engine/utmProjection'),
            ]);
            const targetCrs =
              crsCode === 'wgs84' || crsCode === '4326'
                ? makeCrsSpec('wgs84', '4326')
                : crsCode === '3857'
                  ? makeCrsSpec('web_mercator', '3857')
                  : crsCode.startsWith('tm3:')
                    ? makeCrsSpec('tm3', crsCode.slice(4))
                    : makeCrsSpec('utm', crsCode.replace(/^utm:/, ''));
            const { bytes, summary } = exportNetworkToShapefileZip(network, {
              crs: targetCrs,
              timestep: includeResults ? currentTimestep : undefined,
              includeResults,
              selectedAssetKeys,
              includeCustomerPoints,
              includeZones: true,
            });
            downloadBinaryFile(summary.fileName, bytes, 'application/zip');
            showToast(
              lang === 'en'
                ? `Shapefile "${summary.fileName}" exported (${summary.layers.nodes} nodes, ${summary.layers.links} links, ${summary.crs.labelEn}).`
                : `Shapefile "${summary.fileName}" berhasil diekspor (${summary.layers.nodes} node, ${summary.layers.links} link, ${summary.crs.labelId}).`
            );
            return;
          }
          downloadTextFile(
            `${slug}.geojson`,
            exportToGeoJSON(network, {
              timestep: includeResults ? currentTimestep : undefined,
              includeResults,
              selectedAssetKeys,
              includeCustomerPoints,
            }),
            'application/geo+json'
          );
          showToast(
            lang === 'en'
              ? `GeoJSON "${slug}.geojson" exported.`
              : `Berkas GeoJSON "${slug}.geojson" berhasil diekspor.`
          );
        }}
      />

      <AboutLicenseModal
        isOpen={aboutModalOpen}
        lang={lang}
        onClose={() => setAboutModalOpen(false)}
      />

      {helpIndopanetOpen && (
        <Suspense fallback={null}>
          <HelpIndopanetModal
            isOpen={true}
            lang={lang}
            isDesktopRuntime={isDesktopRuntime}
            onClose={() => setHelpIndopanetOpen(false)}
          />
        </Suspense>
      )}

      <DonateModal
        isOpen={donateModalOpen}
        lang={lang}
        onClose={() => setDonateModalOpen(false)}
      />

      <FeedbackModal
        isOpen={feedbackModalOpen}
        lang={lang}
        onClose={() => setFeedbackModalOpen(false)}
      />

      {demoModalOpen && (
        <Suspense fallback={null}>
          <DemoSimulationModal
            isOpen={true}
            lang={lang}
            onClose={() => setDemoModalOpen(false)}
            onSelectDemo={handleLoadDemoScenario}
          />
        </Suspense>
      )}

      {mapPrintOpen && (
        <Suspense fallback={null}>
          <MapPrintLayoutModal
            isOpen={true}
            lang={lang}
            network={network}
            timestep={currentTimestep ?? null}
            timesteps={simResult?.timesteps}
            initialTimestepIndex={timestepIndex}
            symbology={mapPrintSymbology}
            heatmapConfig={heatmapConfig}
            heatmapDeltaReport={scenarioDeltaReport}
            viewportBounds={mapPrintViewportBounds}
            onClose={() => setMapPrintOpen(false)}
            onToast={(msg) => showToast(msg)}
          />
        </Suspense>
      )}

      {demandsModalOpen && (
        <Suspense fallback={null}>
          <DemandsModal
            isOpen={true}
            lang={lang}
            network={network}
            onClose={() => setDemandsModalOpen(false)}
            onApplyNetwork={(nextNet, runSim) => {
              commitNetwork(() => nextNet);
              if (runSim) {
                void handleRunSimulation(false, nextNet);
                showToast(
                  lang === 'en'
                    ? 'Demand scenario applied & simulated.'
                    : 'Skenario kebutuhan diterapkan & disimulasikan.'
                );
              } else {
                showToast(
                  lang === 'en'
                    ? 'Demand scenario updated. Click Simulate to recalculate.'
                    : 'Skenario kebutuhan diperbarui. Klik Simulasikan untuk menghitung ulang.'
                );
              }
            }}
          />
        </Suspense>
      )}

      {scriptModalOpen && (
        <Suspense fallback={null}>
          <ScriptExecutionModal
            isOpen={true}
            lang={lang}
            scriptTitle={activeScriptTitle}
            scriptOutput={scriptOutput}
            network={network}
            onClose={() => setScriptModalOpen(false)}
            onRerun={() => handleRunScript(scriptOutput?.code ?? scriptCode, activeScriptTitle ?? undefined)}
            onMinimizeToPanel={() => {
              setScriptModalOpen(false);
              setBottomTab('scripts');
              setBottomPanelOpen(true);
            }}
            onFocusAsset={(kind, id) => {
              handleFocusAsset(kind, id);
            }}
            onZoomToSelection={() => {
              const coords: Array<{ lat: number; lng: number }> = [];
              selectedAssets.forEach((s) => {
                if (s.kind === 'node') {
                  const n = network.nodes[s.id];
                  if (n) coords.push({ lat: n.lat, lng: n.lng });
                } else if (s.kind === 'link') {
                  const l = network.links[s.id];
                  if (l) {
                    const a = network.nodes[l.fromNode];
                    const b = network.nodes[l.toNode];
                    if (a) coords.push({ lat: a.lat, lng: a.lng });
                    if (b) coords.push({ lat: b.lat, lng: b.lng });
                  }
                }
              });
              if (coords.length > 0) {
                const minLat = Math.min(...coords.map((c) => c.lat));
                const maxLat = Math.max(...coords.map((c) => c.lat));
                const minLng = Math.min(...coords.map((c) => c.lng));
                const maxLng = Math.max(...coords.map((c) => c.lng));
                const span = Math.max(maxLat - minLat, maxLng - minLng);
                const zoom = span > 0.08 ? 13 : span > 0.025 ? 14 : span > 0.01 ? 15 : 16;
                setFocusTarget({
                  lat: (minLat + maxLat) / 2,
                  lng: (minLng + maxLng) / 2,
                  zoom,
                  ts: Date.now(),
                });
              }
            }}
            onUndo={handleUndo}
            canUndo={past.length > 0}
          />
        </Suspense>
      )}

      {!isDesktopRuntime && aiAgentOpen && (
        <Suspense fallback={null}>
          <IndopanetAgentDrawer
            isOpen={true}
            lang={lang}
            onClose={() => setAiAgentOpen(false)}
            snapshotDeps={agentSnapshotDeps}
            executionCallbacks={agentExecutionCallbacks}
          />
        </Suspense>
      )}

      <CloudCollabModal
        open={cloudCollabOpen}
        onClose={() => setCloudCollabOpen(false)}
        lang={lang}
        firebaseAvailable={cloudFirebaseReady}
        firebaseProjectId={cloudFirebaseProjectId}
        user={cloudUser}
        authBusy={cloudAuthBusy}
        syncBusy={cloudSyncBusy}
        activeProjectId={cloudProjectId}
        activeProjectName={cloudProjectName}
        activeProjectDescription={cloudProjectDescription}
        activeRole={cloudRole}
        isMember={cloudIsMember}
        isLocalDirty={isDirty}
        activeIsPublic={cloudIsPublic}
        autoSyncEnabled={cloudAutoSync}
        liveCursorEnabled={cloudLiveCursor}
        lastSyncedLabel={cloudLastSynced}
        syncState={cloudSyncState}
        pendingPatchCount={cloudPendingPatches.length}
        extrasNotice={cloudExtrasNotice}
        ownedProjects={cloudOwnedProjects}
        joinedProjects={cloudJoinedProjects}
        members={cloudMembers}
        connectedUsers={cloudConnectedUsers}
        presences={cloudPresences}
        activeLocks={cloudActiveLocks}
        comments={cloudComments}
        activityEntries={cloudActivityEntries}
        revisions={cloudRevisions}
        conflicts={cloudConflicts}
        selectedAssetId={selectedAssets[0]?.id ?? null}
        errorMessage={cloudError}
        onSignIn={async () => {
          setCloudAuthBusy(true);
          setCloudError(null);
          try {
            const u = await signInWithGoogleCollab();
            if (u) setCloudUser(u);
          } catch (err) {
            setCloudError(
              formatFirestoreCollabError(err, lang, { projectId: cloudFirebaseProjectId })
            );
          } finally {
            setCloudAuthBusy(false);
          }
        }}
        onSignInRedirect={async () => {
          setCloudAuthBusy(true);
          setCloudError(null);
          try {
            await signInWithGoogleRedirectCollab();
          } catch (err) {
            setCloudError(
              formatFirestoreCollabError(err, lang, { projectId: cloudFirebaseProjectId })
            );
            setCloudAuthBusy(false);
          }
        }}
        onSignOut={async () => {
          if (cloudProjectId) await removeMyPresence(cloudProjectId);
          await signOutCollab();
          setCloudUser(null);
          resetCloudSessionState();
        }}
        onToggleAutoSync={setCloudAutoSync}
        onToggleLiveCursor={setCloudLiveCursor}
        onPublishCurrentProject={handleCloudPublishCurrent}
        onManualSyncNow={handleCloudManualSync}
        onRetryPendingSync={() => {
          void flushPendingCloudPatches();
        }}
        onDisconnectProject={() => {
          if (cloudProjectId) void removeMyPresence(cloudProjectId);
          resetCloudSessionState();
        }}
        onOpenCloudProject={handleCloudOpenProject}
        onRenameCloudProject={async (nextName, nextDesc) => {
          if (!cloudProjectId || cloudRole !== 'owner') return;
          setCloudSyncBusy(true);
          setCloudError(null);
          try {
            const saved = await renameCloudProject(cloudProjectId, nextName, nextDesc);
            setCloudProjectName(saved.name);
            setCloudProjectDescription(saved.description);
            commitNetwork((prev) => ({
              ...prev,
              name: saved.name,
              description: saved.description,
            }));
            await refreshCloudProjects();
            showToast(
              lang === 'en' ? `Project renamed: ${saved.name}` : `Nama proyek diperbarui: ${saved.name}`
            );
          } catch (err) {
            setCloudError(formatFirestoreCollabError(err, lang));
          } finally {
            setCloudSyncBusy(false);
          }
        }}
        onLeaveCloudProject={async () => {
          if (!cloudProjectId || cloudRole === 'owner') return;
          setCloudSyncBusy(true);
          setCloudError(null);
          try {
            const leftId = cloudProjectId;
            await leaveCloudProject(leftId);
            resetCloudSessionState();
            await refreshCloudProjects();
            showToast(
              lang === 'en' ? `Left project: ${leftId}` : `Keluar dari proyek: ${leftId}`
            );
          } catch (err) {
            setCloudError(formatFirestoreCollabError(err, lang));
          } finally {
            setCloudSyncBusy(false);
          }
        }}
        onTogglePublic={async (pub) => {
          if (!cloudProjectId) return;
          try {
            await setCloudProjectPublic(cloudProjectId, pub);
            setCloudIsPublic(pub);
          } catch (err) {
            setCloudError(formatFirestoreCollabError(err, lang));
          }
        }}
        onRefreshProjects={refreshCloudProjects}
        onAddMember={async (uid, displayName, role, photoURL) => {
          if (!cloudProjectId) return;
          try {
            await addProjectMember(cloudProjectId, uid, displayName, role, photoURL);
            showToast(
              lang === 'en'
                ? `Saved access for ${displayName} (${role.toUpperCase()})`
                : `Akses disimpan untuk ${displayName} (${role.toUpperCase()})`
            );
          } catch (err) {
            const msg = formatFirestoreCollabError(err, lang);
            setCloudError(msg);
            if (isTeamLimitError(err)) showToast(msg);
          }
        }}
        onRemoveMember={async (uid) => {
          if (!cloudProjectId) return;
          try {
            await removeProjectMember(cloudProjectId, uid);
          } catch (err) {
            setCloudError(formatFirestoreCollabError(err, lang));
          }
        }}
        onTeamLimitReached={() => {
          const msg = getTeamLimitReachedMessage(lang);
          setCloudError(msg);
          showToast(msg);
        }}
        onAddComment={async (text, anchorSelected) => {
          if (!cloudProjectId) return;
          let lat = currentViewport?.lat ?? -6.2;
          let lng = currentViewport?.lng ?? 106.8;
          let assetId: string | undefined;
          if (anchorSelected && selectedAssets[0]) {
            const sel = selectedAssets[0];
            assetId = sel.id;
            if (sel.kind === 'node' && network.nodes[sel.id]) {
              lat = network.nodes[sel.id].lat;
              lng = network.nodes[sel.id].lng;
            } else if (sel.kind === 'link' && network.links[sel.id]) {
              const lk = network.links[sel.id];
              const n1 = network.nodes[lk.fromNode];
              const n2 = network.nodes[lk.toNode];
              if (n1 && n2) {
                lat = (n1.lat + n2.lat) / 2;
                lng = (n1.lng + n2.lng) / 2;
              }
            }
          }
          try {
            await addSpatialComment(cloudProjectId, { text, lat, lng, assetId });
          } catch (err) {
            setCloudError(formatFirestoreCollabError(err, lang));
          }
        }}
        onToggleCommentStatus={async (commentId, nextStatus) => {
          if (!cloudProjectId) return;
          try {
            await setSpatialCommentStatus(cloudProjectId, commentId, nextStatus);
          } catch (err) {
            setCloudError(formatFirestoreCollabError(err, lang));
          }
        }}
        onDeleteComment={async (commentId) => {
          if (!cloudProjectId) return;
          try {
            await deleteSpatialComment(cloudProjectId, commentId);
          } catch (err) {
            setCloudError(formatFirestoreCollabError(err, lang));
          }
        }}
        onFocusComment={(comment) => {
          setFocusTarget({ lat: comment.lat, lng: comment.lng, zoom: 18, ts: Date.now() });
          setCloudCollabOpen(false);
        }}
        onCreateRevision={async (label, notes) => {
          if (!cloudProjectId || !cloudUser) return;
          setCloudSyncBusy(true);
          try {
            const packedExtras = packProjectExtras(network);
            if (packedExtras.truncated) {
              setCloudExtrasNotice(
                lang === 'en'
                  ? `Additional GIS data exceeded 200 KB (${Math.round(packedExtras.sizeChars / 1024)} KB) and was omitted from this revision snapshot.`
                  : `Data tambahan GIS melebihi 200 KB (${Math.round(packedExtras.sizeChars / 1024)} KB) sehingga tidak disertakan dalam snapshot revisi ini.`
              );
            } else {
              setCloudExtrasNotice(null);
            }
            const rev = createRevisionSnapshot(cloudProjectId, network, {
              label,
              notes,
              authorId: cloudUser.uid,
              authorName: cloudUser.displayName || cloudUser.email?.split('@')[0] || 'Engineer',
            });
            await saveProjectRevision(rev);
            setCloudRevisions((prev) => [rev, ...prev]);
            showToast(lang === 'en' ? `Revision saved: ${rev.label}` : `Revisi disimpan: ${rev.label}`);
          } catch (err) {
            setCloudError(formatFirestoreCollabError(err, lang));
          } finally {
            setCloudSyncBusy(false);
          }
        }}
        onRestoreRevision={(rev) => {
          const restored = restoreNetworkFromRevision(rev, network);
          commitNetwork(() => restored);
          cloudBaseNetworkRef.current = JSON.parse(JSON.stringify(restored)) as HydraulicNetwork;
          setCloudCollabOpen(false);
          showToast(lang === 'en' ? `Rolled back to: ${rev.label}` : `Dipulihkan ke revisi: ${rev.label}`);
        }}
        onDeleteRevision={async (revisionId) => {
          if (!cloudProjectId || cloudRole !== 'owner') return;
          setCloudSyncBusy(true);
          try {
            await deleteProjectRevision(cloudProjectId, revisionId);
            setCloudRevisions((prev) => prev.filter((r) => r.id !== revisionId));
            showToast(lang === 'en' ? 'Revision deleted.' : 'Revisi berhasil dihapus.');
          } catch (err) {
            setCloudError(formatFirestoreCollabError(err, lang));
          } finally {
            setCloudSyncBusy(false);
          }
        }}
        onClearConflicts={() => setCloudConflicts([])}
        initialTab={cloudModalTab}
        focusedCommentId={cloudFocusedCommentId}
        pendingJoinProjectId={cloudPendingJoinId}
        onDeleteCloudProject={async (projectId) => {
          setCloudSyncBusy(true);
          setCloudError(null);
          try {
            await deleteCloudProject(projectId);
            if (cloudProjectId === projectId) {
              resetCloudSessionState();
            }
            await refreshCloudProjects();
            showToast(lang === 'en' ? `Deleted cloud project: ${projectId}` : `Proyek cloud dihapus: ${projectId}`);
          } catch (err) {
            setCloudError(formatFirestoreCollabError(err, lang));
          } finally {
            setCloudSyncBusy(false);
          }
        }}
      />

      {/* Keyboard Shortcuts Modal */}
      {shortcutsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'id' ? 'Pintasan Keyboard' : 'Keyboard shortcuts'}
          className="fixed inset-0 z-[920] bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white dark:bg-[#0D131F] border border-slate-200 dark:border-slate-800 rounded-xl shadow-[0_24px_56px_-16px_rgba(15,23,42,0.35)] w-full max-w-md max-h-[90dvh] flex flex-col overflow-hidden text-xs">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-[#F4F7FA] dark:bg-[#090E17] flex items-center justify-between shrink-0">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 tracking-tight">
                {lang === 'id' ? 'Pintasan Keyboard' : 'Keyboard shortcuts'}
              </h2>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                aria-label={lang === 'id' ? 'Tutup' : 'Close'}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto space-y-4">
              {getLocalizedShortcutGroups(lang).map((group) => (
                <div key={group.id} className="space-y-2">
                  <h3 className="text-[10.5px] font-semibold uppercase tracking-wider text-[#0E7490] dark:text-cyan-400">
                    {group.title}
                  </h3>
                  <div className="grid grid-cols-[84px_minmax(0,1fr)] gap-y-2 gap-x-3 items-start">
                    {group.items.map((item) => (
                      <React.Fragment key={item.id}>
                        <kbd className="inline-flex items-center justify-center px-2 py-0.5 font-mono text-[11px] bg-slate-100 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 rounded-md w-full text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          {item.key}
                        </kbd>
                        <span className="text-slate-700 dark:text-slate-300 leading-snug pt-0.5">
                          {item.description}
                        </span>
                      </React.Fragment>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      </div>
    </I18nProvider>
  );
}
