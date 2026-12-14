import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  AreaSelectionMode,
  AssetSelectionItem,
  BasemapStyle,
  CalibrationSuggestion,
  ColorRampId,
  CustomMapLayer,
  CustomerPoint,
  ElevationSourceId,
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
} from './engine/types';
import { buildEmptyNetwork } from './engine/pipeLibraryPresets';
import {
  findHydraulicPath,
  runHydraulicSimulationAsync,
} from './engine/solver';
import { I18nProvider } from './i18n/I18nContext';
import { parseInpFile, validateCoordinateBounds } from './engine/inpParser';
import { exportResultsCSV, exportToGeoJSON, exportToInp } from './engine/inpExporter';
import { exportResultsXlsx } from './engine/xlsxExporter';
import { applyUtmZoneConversion } from './engine/georeference';
import { getUtmZoneInfo } from './engine/utmProjection';
import { parseZipArchive } from './utils/zipBuilder';
import { calculatePolylineLengthMeters, getUnitConversion } from './engine/units';
import {
  allocateCustomerPoints,
  deleteAssetsFromNetwork,
  EPANETJS_EXAMPLE_SCRIPTS,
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
  ELEVATION_SOURCES,
  fetchBatchElevationsMeters,
  isWithinIndonesiaBounds,
  parseUserDemFile,
  sampleActiveDemElevationMeters,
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
import { MenuBar } from './components/MenuBar';
import { ActionToolbar, OperationalTab } from './components/ActionToolbar';
import { ActivityLeftPanel, LeftActivityTab } from './components/ActivityLeftPanel';
import { GisNetworkCanvas, LinkEditMode } from './components/GisNetworkCanvas';
import { RightSidePanel } from './components/RightSidePanel';
import { BottomPanelTab, BottomWorkspacePanel } from './components/BottomWorkspacePanel';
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
import { DesktopExeModal } from './components/DesktopExeModal';
import { AssetDetailModal, DetailModalTarget } from './components/AssetDetailModal';
import { CustomerPointWizardModal } from './components/CustomerPointWizardModal';
import { CustomerAllocationModal } from './components/CustomerAllocationModal';
import { ModelBuilderModal } from './components/ModelBuilderModal';
import type { BuildNetworkOutput } from './engine/gisModelBuilder';
import { isDesktopAppRuntime } from './utils/runtimeEnv';
import {
  AgentExecutionCallbacks,
  AgentWorkspaceSnapshotDeps,
} from './services/agentTools';
import { IndopanetAgentDrawer } from './components/IndopanetAgentDrawer';
import { HelpIndopanetModal } from './components/HelpIndopanetModal';

const THEME_KEY = 'indopanet_dark_mode';
const SYMBOLOGY_THEMES_KEY = 'indopanet_symbology_themes_v1';
const AUTOSAVE_NETWORK_KEY = 'indopanet_autosave_v1';
const LANG_STORAGE_KEY = 'indopanet_lang_v1';

function loadInitialNetwork(): HydraulicNetwork {
  try {
    const raw = localStorage.getItem(AUTOSAVE_NETWORK_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as HydraulicNetwork;
      if (parsed && parsed.nodes && parsed.links && parsed.options) {
        return parsed;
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

function pointInRing(lat: number, lng: number, ring: number[][]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0];
    const yi = ring[i][1];
    const xj = ring[j][0];
    const yj = ring[j][1];
    const intersect =
      yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function generateNextId(prefix: string, existingMap: Record<string, unknown>): string {
  let n = Object.keys(existingMap).length + 1;
  while (existingMap[`${prefix}-${n}`]) {
    n++;
  }
  return `${prefix}-${n}`;
}

export default function App() {
  const [network, setNetwork] = useState<HydraulicNetwork>(() => loadInitialNetwork());
  const networkRef = useRef<HydraulicNetwork>(network);
  networkRef.current = network;
  const [past, setPast] = useState<HydraulicNetwork[]>([]);
  const [future, setFuture] = useState<HydraulicNetwork[]>([]);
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
  const [basemap, setBasemap] = useState<BasemapStyle>('carto-light');
  const [basemapVisible, setBasemapVisible] = useState(true);
  const [activeTool, setActiveTool] = useState<MapTool>('select');
  const [areaSelectionMode, setAreaSelectionMode] = useState<AreaSelectionMode>('rectangle');
  const [traceMode, setTraceMode] = useState<TraceMode>('boundary');
  const [linkEditMode, setLinkEditMode] = useState<LinkEditMode | null>(null);
  const [selectedAssets, setSelectedAssets] = useState<AssetSelectionItem[]>([]);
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
      return raw ? (JSON.parse(raw) as SymbologyTheme[]) : [];
    } catch {
      return [];
    }
  });
  const [activeThemeId, setActiveThemeId] = useState<string>('new-theme');
  const [showZones, setShowZones] = useState(false);
  const [showCustomerPoints, setShowCustomerPoints] = useState(true);
  const [showFlowArrows, setShowFlowArrows] = useState(true);
  const [gisOverlay, setGisOverlay] = useState<GeoJSON.FeatureCollection | null>(null);
  const [gisOverlayRaw, setGisOverlayRaw] = useState<string | undefined>(undefined);
  const [customMapLayers, setCustomMapLayers] = useState<CustomMapLayer[]>([]);
  const [elevationSource, setElevationSource] = useState<ElevationSourceId>('srtm-regional');
  const [autoSrtmElevation, setAutoSrtmElevation] = useState<boolean>(true);
  const [datumOffsetM, setDatumOffsetM] = useState<number>(0);
  const [userDem, setUserDem] = useState<UserDemLayerConfig | null>(null);
  const [sensorObservations, setSensorObservations] = useState<SensorObservation[]>([]);
  const [focusTarget, setFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    ts: number;
  } | null>(null);
  const [currentViewport, setCurrentViewport] = useState<{
    lat: number;
    lng: number;
    zoom: number;
  }>({ lat: -2.5, lng: 118.0, zoom: 5 });

  // Panels visibility & active tabs
  const [leftPanelOpen, setLeftPanelOpen] = useState(false);
  const [leftTab, setLeftTab] = useState<LeftActivityTab>('review');
  const [rightPanelOpen, setRightPanelOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 900 : true
  );
  const [rightTab, setRightTab] = useState<'asset' | 'map'>('asset');
  const [bottomPanelOpen, setBottomPanelOpen] = useState(false);
  const [bottomTab, setBottomTab] = useState<BottomPanelTab>('tables');
  const [srVisibleColumns, setSrVisibleColumns] = useState<SrColumnKey[]>(COMPACT_SR_COLUMNS);

  // Modals & Detail state
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [simSettingsOpen, setSimSettingsOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [searchModalOpen, setSearchModalOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [aboutModalOpen, setAboutModalOpen] = useState(false);
  const [desktopExeModalOpen, setDesktopExeModalOpen] = useState(false);
  const [georefOpen, setGeorefOpen] = useState(false);
  const [exportGeoJsonOpen, setExportGeoJsonOpen] = useState(false);
  const [operationalModalTab, setOperationalModalTab] = useState<OperationalTab | null>(null);
  const [projectsModalOpen, setProjectsModalOpen] = useState(false);
  const [customerWizardOpen, setCustomerWizardOpen] = useState(false);
  const [customerAllocOpen, setCustomerAllocOpen] = useState(false);
  const [modelBuilderOpen, setModelBuilderOpen] = useState(false);
  const [helpIndopanetOpen, setHelpIndopanetOpen] = useState(false);
  const isDesktopRuntime = useMemo(() => isDesktopAppRuntime(), []);
  const [aiAgentOpen, setAiAgentOpen] = useState(false);
  const [detailTarget, setDetailTarget] = useState<DetailModalTarget | null>(null);

  // Async simulation & Criticality states
  const [isSimulating, setIsSimulating] = useState(false);
  const [simProgressPct, setSimProgressPct] = useState(0);
  const [simProgressLabel, setSimProgressLabel] = useState('');
  const simAbortRef = useRef<AbortController | null>(null);
  const userTouchedModelRef = useRef(false);
  const [highlightedCriticality, setHighlightedCriticality] =
    useState<ValveCriticalityResult | null>(null);

  // Scripts & Scenarios
  const [scriptCode, setScriptCode] = useState<string>(EPANETJS_EXAMPLE_SCRIPTS[1].code);
  const [scriptOutput, setScriptOutput] = useState<ScriptExecutionResult | null>(null);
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
  const [isFetchingDem, setIsFetchingDem] = useState(false);

  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  // Auto-save active network locally & run initial WASM solve if restoring a saved non-empty network
  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    const timer = setTimeout(() => {
      try {
        localStorage.setItem(AUTOSAVE_NETWORK_KEY, JSON.stringify(network));
      } catch {
        // ignore quota errors
      }
    }, 350);
    return () => clearTimeout(timer);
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
      if (window.innerWidth < 768) {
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
  }, [darkMode]);

  const showToast = useCallback((msg: string) => {
    setBannerMessage(msg);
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

  // Network mutation helper with Undo/Redo history
  const commitNetwork = useCallback((updater: (prev: HydraulicNetwork) => HydraulicNetwork) => {
    userTouchedModelRef.current = true;
    setNetwork((prev) => {
      const next = updater(prev);
      setPast((p) => [...p.slice(-39), prev]);
      setFuture([]);
      return next;
    });
    setIsDirty(true);
  }, []);

  const handleUndo = useCallback(() => {
    userTouchedModelRef.current = true;
    setPast((p) => {
      if (p.length === 0) return p;
      const previous = p[p.length - 1];
      setNetwork((curr) => {
        setFuture((f) => [curr, ...f]);
        return previous;
      });
      setIsDirty(true);
      return p.slice(0, -1);
    });
  }, []);

  const handleRedo = useCallback(() => {
    userTouchedModelRef.current = true;
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setNetwork((curr) => {
        setPast((p) => [...p, curr]);
        return next;
      });
      setIsDirty(true);
      return f.slice(1);
    });
  }, []);

  const handleSelectAssets = useCallback((items: AssetSelectionItem[]) => {
    setSelectedAssets(items);
    if (items.length > 0) {
      setRightTab('asset');
    }
  }, []);

  const handleFocusAsset = useCallback(
    (kind: 'node' | 'link' | 'customer', id: string) => {
      handleSelectAssets([{ kind, id }]);
      if (kind === 'node') {
        const n = network.nodes[id];
        if (n) setFocusTarget({ lat: n.lat, lng: n.lng, zoom: 16, ts: Date.now() });
      } else if (kind === 'link') {
        const l = network.links[id];
        const n1 = l ? network.nodes[l.fromNode] : undefined;
        const n2 = l ? network.nodes[l.toNode] : undefined;
        if (n1 && n2) {
          setFocusTarget({
            lat: (n1.lat + n2.lat) / 2,
            lng: (n1.lng + n2.lng) / 2,
            zoom: 16,
            ts: Date.now(),
          });
        }
      } else if (kind === 'customer') {
        const cp = network.customerPoints?.[id];
        if (cp) setFocusTarget({ lat: cp.lat, lng: cp.lng, zoom: 17, ts: Date.now() });
      }
      if (window.innerWidth >= 900) setRightPanelOpen(true);
    },
    [network.nodes, network.links, network.customerPoints, handleSelectAssets]
  );

  const handleOpenGraphForAsset = useCallback(
    (kind: 'node' | 'link', id: string) => {
      handleSelectAssets([{ kind, id }]);
      setBottomTab('timeseries');
      setBottomPanelOpen(true);
    },
    [handleSelectAssets]
  );

  const handleRunSimulation = useCallback(
    async (openModal = true) => {
      userTouchedModelRef.current = true;
      simAbortRef.current?.abort();
      const ctrl = new AbortController();
      simAbortRef.current = ctrl;
      setIsSimulating(true);
      setSimProgressPct(8);
      setSimProgressLabel('Menyiapkan EPANET 2.2 WASM...');

      try {
        const res = await runHydraulicSimulationAsync(network, {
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
        setBannerMessage(null);
        if (openModal) setReportModalOpen(true);
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          showToast(lang === 'en' ? 'Simulation aborted by user.' : 'Simulasi dihentikan oleh pengguna.');
        } else {
          showToast(
            err instanceof Error
              ? err.message
              : lang === 'en'
                ? 'Simulation failed to run.'
                : 'Simulasi gagal dijalankan.'
          );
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
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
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
    (type: 'junction' | 'reservoir' | 'tank', lat: number, lng: number) => {
      if (!isSchematicMode && !isWithinIndonesiaBounds(lat, lng)) {
        showToast(
          lang === 'en'
            ? 'Coordinates are outside Indonesia (NKRI: 94.5°–141.5° E, -11.5°–6.5° S).'
            : 'Koordinat di luar wilayah Indonesia (NKRI: 94.5°–141.5° BT, -11.5°–6.5° LS).'
        );
        return;
      }

      const prefix = type === 'junction' ? 'J' : type === 'reservoir' ? 'R' : 'T';
      const newId = generateNextId(prefix, network.nodes);
      const firstNodeElev = Object.values(network.nodes)[0]?.elevation ?? 100;
      const conv = getUnitConversion(network.options.flowUnits);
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
      handleSelectAssets([{ kind: 'node', id: newId }]);
      showToast(
        lang === 'en'
          ? `${type.toUpperCase()} ${newId} added${srtmElevM !== null ? ` (DEM ${baseElev} ${conv.lengthLabel})` : ''}.`
          : `${type.toUpperCase()} ${newId} ditambahkan${srtmElevM !== null ? ` (DEM ${baseElev} ${conv.lengthLabel})` : ''}.`
      );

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
    },
    [
      isSchematicMode,
      network.nodes,
      network.options.flowUnits,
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

      const existing = network.customerPoints ?? {};
      const newId = generateNextId('SR', existing);
      const draftCp: CustomerPoint = {
        id: newId,
        label: `Pelanggan ${newId}`,
        lat,
        lng,
        baseDemand: 0.25,
      };
      const nextNet: HydraulicNetwork = {
        ...network,
        customerPoints: { ...existing, [newId]: draftCp },
      };
      const { updated } = allocateCustomerPoints(nextNet, 350);
      commitNetwork((prev) => ({
        ...prev,
        customerPoints: updated,
      }));
      const alloc = updated[newId];
      showToast(
        alloc?.allocatedNodeId
          ? `${newId} ditambahkan & dialokasikan ke ${alloc.allocatedNodeId}.`
          : `${newId} ditambahkan.`
      );
    },
    [isSchematicMode, network, commitNetwork, showToast]
  );

  const handleMoveNode = useCallback(
    (nodeId: string, lat: number, lng: number) => {
      if (!isSchematicMode && !isWithinIndonesiaBounds(lat, lng)) {
        return;
      }
      userTouchedModelRef.current = true;
      setIsDirty(true);
      setNetwork((prev) => {
        const target = prev.nodes[nodeId];
        if (!target) return prev;
        const conv = getUnitConversion(prev.options.flowUnits);
        const nextNodes = {
          ...prev.nodes,
          [nodeId]: { ...target, lat, lng },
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
    },
    [isSchematicMode]
  );

  const handleCreateLink = useCallback(
    (
      type: 'pipe' | 'pump' | 'valve',
      fromNode: string,
      toNode: string,
      vertices: LatLngPoint[]
    ) => {
      const n1 = network.nodes[fromNode];
      const n2 = network.nodes[toNode];
      if (!n1 || !n2) return;

      const conv = getUnitConversion(network.options.flowUnits);
      const distM = calculatePolylineLengthMeters([
        { lat: n1.lat, lng: n1.lng },
        ...vertices,
        { lat: n2.lat, lng: n2.lng },
      ]);
      const prefix = type === 'pipe' ? 'P' : type === 'pump' ? 'PMP' : 'V';
      const newId = generateNextId(prefix, network.links);
      const firstCurve = Object.keys(network.curves)[0];

      const newLink: NetworkLink =
        type === 'pipe'
          ? {
              id: newId,
              type: 'pipe',
              fromNode,
              toNode,
              vertices,
              length: Math.round(distM * conv.mToLength * 10) / 10,
              diameter: conv.isSI ? 200 : 8,
              roughness: network.options.headlossFormula === 'H-W' ? 130 : 0.1,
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
                curveId: firstCurve,
                power: firstCurve ? undefined : 30,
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
      showToast(`${type.toUpperCase()} ${newId} dibuat (${fromNode} → ${toNode}).`);
    },
    [
      network.nodes,
      network.links,
      network.curves,
      network.options,
      commitNetwork,
      handleSelectAssets,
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
      const res = splitPipeAtPoint(networkRef.current, pipeId);
      if (!res) return;
      networkRef.current = res.network;
      commitNetwork(() => res.network);
      handleSelectAssets([{ kind: 'node', id: res.newJunctionId }]);
      showToast(
        lang === 'en'
          ? `Pipe ${pipeId} split at junction ${res.newJunctionId}.`
          : `Pipa ${pipeId} dipotong dengan junction baru ${res.newJunctionId}.`
      );
    },
    [commitNetwork, handleSelectAssets, lang, showToast]
  );

  const handleAutoSplitPipe = useCallback(
    (pipeId: string, splitLatLng: LatLngPoint, silent?: boolean): string | null => {
      const res = splitPipeAtPoint(networkRef.current, pipeId, splitLatLng);
      if (!res) return null;
      networkRef.current = res.network;
      commitNetwork(() => res.network);
      if (!silent) {
        handleSelectAssets([{ kind: 'node', id: res.newJunctionId }]);
        showToast(
          lang === 'en'
            ? `Pipe ${pipeId} auto-split at junction ${res.newJunctionId}.`
            : `Pipa ${pipeId} otomatis terpotong di junction ${res.newJunctionId}.`
        );
      }
      return res.newJunctionId;
    },
    [commitNetwork, handleSelectAssets, lang, showToast]
  );

  const handleReconnectLinkEndpoints = useCallback(
    (linkId: string, newFromNodeId: string, newToNodeId: string) => {
      const next = reconnectLinkEndpoints(networkRef.current, linkId, newFromNodeId, newToNodeId);
      networkRef.current = next;
      commitNetwork(() => next);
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
      const next = redrawLinkGeometry(
        networkRef.current,
        linkId,
        newFromNodeId,
        newToNodeId,
        vertices
      );
      networkRef.current = next;
      commitNetwork(() => next);
      showToast(
        lang === 'en'
          ? `Pipe ${linkId} geometry redrawn.`
          : `Geometri pipa ${linkId} digambar ulang.`
      );
    },
    [commitNetwork, lang, showToast]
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

  const handleConnectCustomerPoint = useCallback(
    (cpId: string, pipeId: string) => {
      commitNetwork((prev) => {
        const cp = prev.customerPoints?.[cpId];
        const pipe = prev.links[pipeId];
        if (!cp || !pipe) return prev;
        const nA = prev.nodes[pipe.fromNode];
        const nB = prev.nodes[pipe.toNode];
        let targetNodeId = pipe.fromNode;
        if (nA && nB) {
          const dA = calculatePolylineLengthMeters([cp, nA]);
          const dB = calculatePolylineLengthMeters([cp, nB]);
          if (nA.type === 'junction' && nB.type !== 'junction') targetNodeId = nA.id;
          else if (nB.type === 'junction' && nA.type !== 'junction') targetNodeId = nB.id;
          else targetNodeId = dA <= dB ? nA.id : nB.id;
        }
        return {
          ...prev,
          customerPoints: {
            ...(prev.customerPoints ?? {}),
            [cpId]: { ...cp, allocatedPipeId: pipeId, allocatedNodeId: targetNodeId },
          },
        };
      });
      showToast(
        lang === 'en'
          ? `Customer point ${cpId} connected to pipe ${pipeId}.`
          : `Titik pelanggan ${cpId} dihubungkan ke pipa ${pipeId}.`
      );
    },
    [commitNetwork, lang, showToast]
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

  const handleUploadUserDemFile = useCallback(
    async (file: File) => {
      try {
        const conv = getUnitConversion(network.options.flowUnits);
        const dem = await parseUserDemFile(file, conv.isSI ? 'm' : 'ft', 0);
        setUserDem(dem);
        setElevationSource('user-dem');
        showToast(
          lang === 'en'
            ? `User DEM "${file.name}" loaded (${dem.width ?? 0}×${dem.height ?? 0}).`
            : `DEM pengguna "${file.name}" dimuat (${dem.width ?? 0}×${dem.height ?? 0} sel).`
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal membaca berkas DEM.');
      }
    },
    [network.options.flowUnits, lang, showToast]
  );

  const handleFetchDemElevation = useCallback(
    async (singleNodeId?: string) => {
      const targetNodes = singleNodeId
        ? network.nodes[singleNodeId]
          ? [network.nodes[singleNodeId]]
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
            nextNodes[n.id] =
              cur.type === 'reservoir'
                ? { ...cur, elevation: elevUser, head: elevUser + 5 }
                : { ...cur, elevation: elevUser };
          });
          return { ...prev, nodes: nextNodes };
        });
        const srcLabel =
          ELEVATION_SOURCES.find((s) => s.id === elevationSource)?.label || elevationSource;
        showToast(
          `Elevasi ${srcLabel}${datumOffsetM !== 0 ? ` (offset ${datumOffsetM >= 0 ? '+' : ''}${datumOffsetM} m)` : ''} disinkronkan untuk ${targetNodes.length} node.`
        );
      } finally {
        setIsFetchingDem(false);
      }
    },
    [network.nodes, network.options.flowUnits, elevationSource, datumOffsetM, userDem, commitNetwork, showToast]
  );

  // File Import & Export handlers
  const handleImportInpFile = useCallback(
    async (file: File) => {
      userTouchedModelRef.current = true;
      try {
        const text = await file.text();
        const parsed = parseInpFile(text, file.name.replace(/\.inp$/i, ''), {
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
        setNetwork(parsed);
        setActiveLocalFileName(file.name);
        setPast([]);
        setFuture([]);
        setSelectedAssets([]);
        setScenarios([]);
        setActiveScenarioId(null);
        setIsDirty(false);
        if (parsed.coordinateBounds?.isSchematic) {
          setBasemap('cad-grid');
        }
        const res = await runHydraulicSimulationAsync(parsed, { lang });
        setSimResult(res);
        setBaseSummary(res.summary);
        setTimestepIndex(0);
        setLocalProjects(upsertLocalRecentProject(parsed, basemap, gisOverlayRaw, file.name));
        const note =
          parsed.coordinateBounds?.isSchematic && parsed.coordinateBounds?.projectionNote
            ? ` — ${parsed.coordinateBounds.projectionNote}`
            : '';
        showToast(
          `Berhasil membuka ${file.name} (${Object.keys(parsed.nodes).length} node, ${Object.keys(parsed.links).length} link)${note}`
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal membaca berkas .INP');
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
      setBasemap((prev) => (prev === 'cad-grid' ? 'carto-light' : prev));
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
    [commitNetwork, lang, network, showToast]
  );

  const handleImportGeoJsonFile = useCallback(
    async (file: File) => {
      userTouchedModelRef.current = true;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        const loadedNet: HydraulicNetwork | null =
          parsed?.format === 'indopanet-project-v1' && parsed?.network?.nodes && parsed?.network?.links
            ? (parsed.network as HydraulicNetwork)
            : parsed?.nodes && parsed?.links
              ? (parsed as HydraulicNetwork)
              : null;

        if (loadedNet) {
          setNetwork(loadedNet);
          setActiveLocalFileName(file.name);
          setPast([]);
          setFuture([]);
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
          showToast(`Proyek lokal "${loadedNet.name}" (${file.name}) dimuat.`);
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
          showToast(`Layer GIS "${file.name}" ditambahkan (${fc.features.length} fitur).`);
          return;
        }
        throw new Error('Berkas harus berupa proyek Indopanet (.indopanet.json/.ejsdb) atau GeoJSON.');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Berkas proyek/GIS tidak valid.');
      }
    },
    [basemap, gisOverlayRaw, lang, showToast]
  );

  const handleBuiltGisModel = useCallback(
    async (output: BuildNetworkOutput) => {
      userTouchedModelRef.current = true;
      setNetwork(output.network);
      setActiveLocalFileName(null);
      activeFileHandleRef.current = null;
      setPast([]);
      setFuture([]);
      setSelectedAssets([]);
      setScenarios([]);
      setActiveScenarioId(null);
      setIsDirty(true);
      setSimResult(null);
      setBaseSummary(null);
      setTimestepIndex(0);
      setBasemap((prev) => (prev === 'cad-grid' ? 'carto-light' : prev));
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

      const nextBasemap = basemap === 'cad-grid' ? 'carto-light' : basemap;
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

      showToast(
        lang === 'en'
          ? `Model "${output.network.name}" built (${summaryParts.join(', ')}).`
          : `Model "${output.network.name}" berhasil dibangun (${summaryParts.join(', ')}).`
      );
    },
    [basemap, lang, showToast]
  );

  // Electron Desktop File Association startup & OS open-file listener
  useEffect(() => {
    const bridge = getElectronDesktopBridge();
    if (!bridge) return;

    const handleDesktopFile = async (payload: { filePath: string; name: string; content: string }) => {
      const f = new File([payload.content], payload.name, {
        type: payload.name.toLowerCase().endsWith('.inp') ? 'text/plain' : 'application/json',
      });
      activeFileHandleRef.current = {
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
      };
      if (payload.name.toLowerCase().endsWith('.inp')) {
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
    activeFileHandleRef.current = picked.handle ?? null;
    if (picked.file.name.toLowerCase().endsWith('.inp')) {
      await handleImportInpFile(picked.file);
    } else {
      await handleImportGeoJsonFile(picked.file);
    }
  }, [handleImportInpFile, handleImportGeoJsonFile]);

  const handleSaveLocalFile = useCallback(
    async (forceSaveAs = false) => {
      const slug = network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_') || 'jaringan_indopanet';
      const suggestedName = activeLocalFileName?.endsWith('.json')
        ? activeLocalFileName
        : `${slug}.indopanet.json`;
      const payload = buildIndopanetProjectPayload(network);
      const outcome = await saveToLocalDisk({
        suggestedName,
        content: payload,
        existingHandle: activeFileHandleRef.current,
        forceSaveAs,
      });
      if ('cancelled' in outcome) return;

      if (outcome.handle) activeFileHandleRef.current = outcome.handle;
      setActiveLocalFileName(outcome.savedName);
      setLocalProjects(upsertLocalRecentProject(network, basemap, gisOverlayRaw, outcome.savedName));
      setIsDirty(false);
      showToast(
        outcome.method === 'fs-access'
          ? `Disimpan langsung ke disk lokal "${outcome.savedName}".`
          : `Proyek diunduh ke disk lokal sebagai "${outcome.savedName}".`
      );
    },
    [network, activeLocalFileName, basemap, gisOverlayRaw, showToast]
  );

  const handleImportZonesFile = useCallback(
    async (file: File) => {
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (parsed?.type !== 'FeatureCollection' || !Array.isArray(parsed.features)) {
          throw new Error('Berkas zona harus berupa GeoJSON FeatureCollection.');
        }
        const fc = parsed as GeoJSON.FeatureCollection;
        setGisOverlay(fc);
        setGisOverlayRaw(text.slice(0, 150000));
        setShowZones(true);

        let taggedCount = 0;
        commitNetwork((prev) => {
          const nextNodes = { ...prev.nodes };
          for (const node of Object.values(nextNodes)) {
            for (const feat of fc.features) {
              if (!feat.geometry) continue;
              const props = (feat.properties || {}) as Record<string, unknown>;
              const zName = String(
                props.name || props.zone || props.zona || props.dma || file.name.replace(/\.[^.]+$/, '')
              );
              const rings: number[][][] =
                feat.geometry.type === 'Polygon'
                  ? feat.geometry.coordinates
                  : feat.geometry.type === 'MultiPolygon'
                    ? feat.geometry.coordinates.flat()
                    : [];
              if (rings.some((ring) => pointInRing(node.lat, node.lng, ring))) {
                nextNodes[node.id] = { ...node, tag: zName };
                taggedCount++;
                break;
              }
            }
          }
          return { ...prev, nodes: nextNodes };
        });
        showToast(
          `Zona "${file.name}" dimuat (${fc.features.length} poligon, ${taggedCount} node ditandai).`
        );
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Gagal membaca berkas zona GeoJSON.');
      }
    },
    [commitNetwork, showToast]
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
        showToast(err instanceof Error ? err.message : 'Gagal membaca berkas data sensor.');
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
    [showToast]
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
      showToast(`Tema simbologi "${name}" disimpan lokal.`);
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
        showToast(`Tema "${found.name}" diterapkan.`);
      }
    },
    [savedThemes, showToast]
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
    showToast('Simbologi tema dibersihkan.');
  }, [showToast]);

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
        setNetwork(parsed);
        setBasemap(record.basemap);
        if (record.gisOverlayGeoJson) {
          try {
            setGisOverlay(JSON.parse(record.gisOverlayGeoJson));
            setGisOverlayRaw(record.gisOverlayGeoJson);
          } catch {
            setGisOverlay(null);
          }
        }
        setPast([]);
        setFuture([]);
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
        showToast(`Draf lokal "${record.name}" dimuat.`);
      } catch {
        showToast('Gagal memuat draf proyek.');
      }
    },
    [lang, showToast]
  );

  const handleStartNewEmptyProject = useCallback(() => {
    userTouchedModelRef.current = true;
    const fresh = buildEmptyNetwork(lang === 'en' ? 'New Indopanet Project' : 'Proyek Baru Indopanet');
    activeFileHandleRef.current = null;
    setActiveLocalFileName(null);
    setNetwork(fresh);
    setPast([]);
    setFuture([]);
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

  // Scripts Execution (16 Pro Example Scripts + Custom Editor)
  const handleRunScript = useCallback(
    (overrideCode?: string) => {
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
      setScriptOutput(result);
      if (result.modifiedNetwork) {
        commitNetwork(() => result.modifiedNetwork!);
      }
      if (result.newSelection) {
        handleSelectAssets(result.newSelection);
      }
      setBottomTab('scripts');
      setBottomPanelOpen(true);
      if (result.error) {
        showToast(lang === 'en' ? `Script error: ${result.error}` : `Kesalahan skrip: ${result.error}`);
      } else {
        showToast(
          lang === 'en'
            ? 'Script executed. Check the Script Output tab below.'
            : 'Skrip dijalankan. Lihat tab Output Skrip di bawah.'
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

  const currentTimestep = simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0];

  const simResultRef = useRef<SimulationResult | null>(simResult);
  simResultRef.current = simResult;
  const currentViewportRef = useRef(currentViewport);
  currentViewportRef.current = currentViewport;

  const handleFitToNetwork = useCallback(() => {
    const allNodes = Object.values(networkRef.current.nodes);
    if (allNodes.length === 0) {
      setFocusTarget({ lat: -2.5, lng: 118.0, zoom: 5, ts: Date.now() });
      return;
    }
    let minLat = allNodes[0].lat;
    let maxLat = allNodes[0].lat;
    let minLng = allNodes[0].lng;
    let maxLng = allNodes[0].lng;
    for (const n of allNodes) {
      if (n.lat < minLat) minLat = n.lat;
      if (n.lat > maxLat) maxLat = n.lat;
      if (n.lng < minLng) minLng = n.lng;
      if (n.lng > maxLng) maxLng = n.lng;
    }
    const span = Math.max(maxLat - minLat, maxLng - minLng);
    const zoom =
      span > 12 ? 5 : span > 5 ? 7 : span > 1.5 ? 9 : span > 0.35 ? 11 : span > 0.08 ? 13 : span > 0.015 ? 15 : 16;
    setFocusTarget({
      lat: (minLat + maxLat) / 2,
      lng: (minLng + maxLng) / 2,
      zoom,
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
        const next = updater(networkRef.current);
        networkRef.current = next;
        commitNetwork(() => next);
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
        if (window.innerWidth >= 900) setRightPanelOpen(true);
      },
      onUpdateReviewIssues: () => {},
      onToast: showToast,
      lang,
    }),
    [commitNetwork, elevationSource, datumOffsetM, userDem, handleFitToNetwork, handleSelectAssets, showToast, lang]
  );

  return (
    <I18nProvider lang={lang} onChangeLang={setLang}>
      <div className="h-screen w-screen flex flex-col overflow-hidden bg-sky-50/40 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Hidden input fallback for iframe File Open */}
      <input
        ref={fallbackFileInputRef}
        type="file"
        accept=".inp,.indopanet.json,.json,.ejsdb"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            if (f.name.toLowerCase().endsWith('.inp')) handleImportInpFile(f);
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

      {/* Row 1: Indopanet Futuristic Light-Blue Header (No Cloud/Login) */}
      <MenuBar
        projectName={network.name}
        activeLocalFileName={activeLocalFileName}
        isDirty={isDirty}
        lang={lang}
        darkMode={darkMode}
        onToggleLang={() => setLang((l) => (l === 'id' ? 'en' : 'id'))}
        onToggleDarkMode={() => setDarkMode((d) => !d)}
        onOpenWelcome={() => setWelcomeOpen(true)}
        onOpenLocalProjects={() => setProjectsModalOpen(true)}
        onOpenDesktopExeModal={() => setDesktopExeModalOpen(true)}
        onOpenHelpIndopanet={() => setHelpIndopanetOpen(true)}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onOpenAbout={() => setAboutModalOpen(true)}
        onOpenScripts={() => {
          setLeftTab('scripts');
          setLeftPanelOpen(true);
        }}
      />

      {/* Row 2: Action Toolbar + Inline EPS Player */}
      <ActionToolbar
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
        onImportZonesFile={handleImportZonesFile}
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
            `${scSlug}.indopanet.json`,
            buildIndopanetProjectPayload(standalone),
            'application/json'
          );
          showToast(
            lang === 'en'
              ? `Scenario exported as standalone project "${scSlug}.indopanet.json".`
              : `Skenario diekspor sebagai proyek mandiri "${scSlug}.indopanet.json".`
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
        onExportXlsx={() => {
          const slug = network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
          const xlsxBytes = exportResultsXlsx(network, simResult, timestepIndex, lang);
          downloadBinaryFile(
            `${slug}_indopanet.xlsx`,
            xlsxBytes,
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
          );
          showToast(
            lang === 'en'
              ? `Multi-sheet Excel workbook "${slug}_indopanet.xlsx" exported.`
              : `Workbook Excel "${slug}_indopanet.xlsx" (6 sheet) diekspor.`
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
        onRunSimulation={() => handleRunSimulation(true)}
        onStopSimulation={handleStopSimulation}
        onOpenSimSettings={() => setSimSettingsOpen(true)}
        onOpenReport={() => setReportModalOpen(true)}
        showAiAgent={!isDesktopRuntime}
        aiAgentOpen={aiAgentOpen}
        onToggleAiAgent={() => setAiAgentOpen((v) => !v)}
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
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        <ActivityLeftPanel
          lang={lang}
          isOpen={leftPanelOpen}
          activeTab={leftTab}
          onChangeTab={setLeftTab}
          onToggleOpen={setLeftPanelOpen}
          network={network}
          selectedAssets={selectedAssets}
          scriptCode={scriptCode}
          onChangeScriptCode={setScriptCode}
          onRunScript={handleRunScript}
          onFocusIssue={handleFocusIssue}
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
        />

        <main className="flex-1 flex flex-col min-w-0 min-h-0 relative">
          <div className="flex-1 relative min-h-0 flex">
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
              onTraceFromAsset={(kind, id, mode) => handleTraceFromAsset(kind, id, mode)}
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
              showCustomerPoints={showCustomerPoints}
              showFlowArrows={showFlowArrows}
              elevationSource={elevationSource}
              datumOffsetM={datumOffsetM}
              userDem={userDem}
              gisOverlay={gisOverlay}
              customMapLayers={customMapLayers}
              sensorObservations={sensorObservations}
              highlightedCriticality={
                highlightedCriticality
                  ? {
                      targetLinkId: highlightedCriticality.targetLinkId,
                      isolatedNodeIds: highlightedCriticality.isolatedNodeIds,
                      isolatedLinkIds: highlightedCriticality.isolatedLinkIds,
                    }
                  : null
              }
              focusTarget={focusTarget}
              onViewportChange={setCurrentViewport}
              onToggleDisplayCrs={() =>
                handleChangeCoordinateSettings({
                  displayCrs:
                    network.coordinateBounds?.displayCrs === 'UTM' ? 'WGS84' : 'UTM',
                })
              }
              linkEditMode={linkEditMode}
              onUpdateLinkEditMode={setLinkEditMode}
              onCreateNode={handleCreateNode}
              onAutoSplitPipe={handleAutoSplitPipe}
              onCreateCustomerPoint={handleCreateCustomerPoint}
              onMoveNode={handleMoveNode}
              onCreateLink={handleCreateLink}
              onReconnectLinkEndpoints={handleReconnectLinkEndpoints}
              onRedrawLinkGeometry={handleRedrawLinkGeometry}
              onStatusToast={showToast}
              bannerMessage={bannerMessage}
              onDismissBanner={() => setBannerMessage(null)}
              darkMode={darkMode}
            />
          </div>

          <BottomWorkspacePanel
            lang={lang}
            isOpen={bottomPanelOpen}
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
            sensorObservations={sensorObservations}
            onImportSensorPrompt={() => calibrationSensorRef.current?.click()}
            onUpdateObservationValue={(obsId, nextVal) =>
              setSensorObservations((prev) =>
                prev.map((o) => (o.id === obsId ? { ...o, value: nextVal } : o))
              )
            }
            onApplyCalibrationSuggestions={handleApplyCalibrationSuggestions}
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
            }}
            onExportScenarioAsProject={(sc) => {
              const parsed = parseInpFile(sc.inpContent, `${network.name} - ${sc.name}`);
              const slug = `${network.name}_${sc.name}`.toLowerCase().replace(/[^a-z0-9]+/g, '_');
              downloadTextFile(
                `${slug}.indopanet.json`,
                buildIndopanetProjectPayload(parsed),
                'application/json'
              );
              showToast(
                lang === 'en'
                  ? `Scenario exported as standalone project "${slug}.indopanet.json".`
                  : `Skenario diekspor sebagai proyek mandiri "${slug}.indopanet.json".`
              );
            }}
            elevationSource={elevationSource}
            datumOffsetM={datumOffsetM}
            userDem={userDem}
          />
        </main>

        <RightSidePanel
          lang={lang}
          isOpen={rightPanelOpen}
          activeTab={rightTab}
          onChangeTab={setRightTab}
          network={network}
          timestep={currentTimestep}
          selectedAssets={selectedAssets}
          onSelectAssets={handleSelectAssets}
          onUpdateNode={handleUpdateNode}
          onUpdateLink={handleUpdateLink}
          onUpdateCustomer={handleUpdateCustomer}
          onDeleteSelected={handleDeleteSelected}
          onBatchUpdateSelected={handleBatchUpdateSelected}
          onZoomToAsset={handleFocusAsset}
          onOpenGraphForAsset={handleOpenGraphForAsset}
          onReverseLink={handleReverseLink}
          onSplitPipe={handleSplitPipe}
          onMergeTwoJunctions={handleMergeTwoJunctions}
          onConnectCustomerPoint={handleConnectCustomerPoint}
          onDisconnectCustomerPoint={handleDisconnectCustomerPoint}
          onRedrawPipe={(pipeId) => {
            setActiveTool('select');
            setLinkEditMode({ kind: 'redraw', linkId: pipeId });
          }}
          onReconnectLink={(linkId) => {
            setActiveTool('select');
            setLinkEditMode({ kind: 'reconnect', linkId });
          }}
          basemap={basemap}
          basemapVisible={basemapVisible}
          onToggleBasemapVisible={() => setBasemapVisible((v) => !v)}
          onChangeBasemap={setBasemap}
          nodeColorBy={nodeColorBy}
          onChangeNodeColorBy={setNodeColorBy}
          nodeRangeMode={nodeRangeMode}
          onChangeNodeRangeMode={setNodeRangeMode}
          nodeRamp={nodeRamp}
          onChangeNodeRamp={setNodeRamp}
          nodeClasses={nodeClasses}
          onChangeNodeClasses={setNodeClasses}
          nodePaletteMode={nodePaletteMode}
          onChangeNodePaletteMode={setNodePaletteMode}
          nodeReversed={nodeReversed}
          onToggleNodeReversed={() => setNodeReversed((v) => !v)}
          nodeManualBreaks={nodeManualBreaks}
          onChangeNodeManualBreaks={setNodeManualBreaks}
          nodeManualColors={nodeManualColors}
          onChangeNodeManualColors={setNodeManualColors}
          nodeSizeMode={nodeSizeMode}
          onChangeNodeSizeMode={setNodeSizeMode}
          linkColorBy={linkColorBy}
          onChangeLinkColorBy={setLinkColorBy}
          linkRangeMode={linkRangeMode}
          onChangeLinkRangeMode={setLinkRangeMode}
          linkRamp={linkRamp}
          onChangeLinkRamp={setLinkRamp}
          linkClasses={linkClasses}
          onChangeLinkClasses={setLinkClasses}
          linkPaletteMode={linkPaletteMode}
          onChangeLinkPaletteMode={setLinkPaletteMode}
          linkReversed={linkReversed}
          onToggleLinkReversed={() => setLinkReversed((v) => !v)}
          linkManualBreaks={linkManualBreaks}
          onChangeLinkManualBreaks={setLinkManualBreaks}
          linkManualColors={linkManualColors}
          onChangeLinkManualColors={setLinkManualColors}
          nodeLabelBy={nodeLabelBy}
          onChangeNodeLabelBy={setNodeLabelBy}
          linkLabelBy={linkLabelBy}
          onChangeLinkLabelBy={setLinkLabelBy}
          defaultNodeColor={defaultNodeColor}
          onChangeDefaultNodeColor={setDefaultNodeColor}
          defaultLinkColor={defaultLinkColor}
          onChangeDefaultLinkColor={setDefaultLinkColor}
          symScaleScope={symScaleScope}
          onChangeSymScaleScope={setSymScaleScope}
          savedThemes={savedThemes}
          activeThemeId={activeThemeId}
          onSelectTheme={handleSelectSymbologyTheme}
          onSaveTheme={handleSaveSymbologyTheme}
          onClearTheme={handleClearSymbologyTheme}
          showZones={showZones}
          onToggleShowZones={() => setShowZones((v) => !v)}
          showCustomerPoints={showCustomerPoints}
          onToggleShowCustomerPoints={() => setShowCustomerPoints((v) => !v)}
          showFlowArrows={showFlowArrows}
          onToggleShowFlowArrows={() => setShowFlowArrows((v) => !v)}
          onFetchDemSingle={(nodeId) => handleFetchDemElevation(nodeId)}
          onFetchDemAll={() => handleFetchDemElevation()}
          isFetchingDem={isFetchingDem}
          elevationSource={elevationSource}
          onChangeElevationSource={setElevationSource}
          autoSrtmElevation={autoSrtmElevation}
          onToggleAutoSrtmElevation={() => setAutoSrtmElevation((v) => !v)}
          datumOffsetM={datumOffsetM}
          onChangeDatumOffsetM={setDatumOffsetM}
          userDem={userDem}
          onUploadUserDemFile={handleUploadUserDemFile}
          onUpdateUserDem={(patch) =>
            setUserDem((prev) => (prev ? { ...prev, ...patch } : prev))
          }
          onClearUserDem={() => {
            setUserDem(null);
            if (elevationSource === 'user-dem') setElevationSource('srtm-regional');
            showToast(lang === 'en' ? 'User DEM layer removed.' : 'Layer DEM pengguna dihapus.');
          }}
          onImportGeoJsonFile={handleImportGeoJsonFile}
          hasGeoOverlay={
            gisOverlay !== null || customMapLayers.some((l) => l.kind === 'geojson')
          }
          onClearGeoOverlay={() => {
            setGisOverlay(null);
            setGisOverlayRaw(undefined);
            setCustomMapLayers((prev) => prev.filter((l) => l.kind !== 'geojson'));
            showToast(lang === 'en' ? 'GeoJSON layer removed.' : 'Layer GeoJSON dihapus.');
          }}
          customMapLayers={customMapLayers}
          onAddCustomXyzLayer={(name, url) => {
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
          }}
          onToggleCustomLayer={(layerId) =>
            setCustomMapLayers((prev) =>
              prev.map((l) => (l.id === layerId ? { ...l, visible: !l.visible } : l))
            )
          }
          onRemoveCustomLayer={(layerId) => {
            setCustomMapLayers((prev) => prev.filter((l) => l.id !== layerId));
            showToast(lang === 'en' ? 'Custom layer removed.' : 'Layer kustom dihapus.');
          }}
          currentViewport={currentViewport}
          onChangeCoordinateSettings={handleChangeCoordinateSettings}
          onConvertRawProjectedToUtm={handleConvertRawProjectedToUtm}
        />
      </div>

      {/* Bottom Status Bar */}
      <StatusBar
        lang={lang}
        options={network.options}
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
        onOpenProjection={() => {
          setRightTab('map');
          setRightPanelOpen(true);
        }}
        onOpenBottomComparison={() => {
          setBottomTab('scenarios');
          setBottomPanelOpen(true);
        }}
        onOpenAbout={() => setAboutModalOpen(true)}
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

      <ModelBuilderModal
        isOpen={modelBuilderOpen}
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

      <SimulationSettingsModal
        isOpen={simSettingsOpen}
        lang={lang}
        options={network.options}
        patterns={network.patterns}
        nodeIds={Object.keys(network.nodes)}
        onClose={() => setSimSettingsOpen(false)}
        onSave={(opts: SimulationOptions) => {
          commitNetwork((prev) => ({ ...prev, options: opts }));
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

      <CustomerPointWizardModal
        isOpen={customerWizardOpen}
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

      <CustomerAllocationModal
        isOpen={customerAllocOpen}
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
      />

      <SimulationReportModal
        isOpen={reportModalOpen}
        lang={lang}
        simResult={simResult}
        network={network}
        onClose={() => setReportModalOpen(false)}
        onOpenTables={() => {
          setBottomTab('tables');
          setBottomPanelOpen(true);
        }}
        onSelectAsset={handleFocusAsset}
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

      <DesktopExeModal
        isOpen={desktopExeModalOpen}
        lang={lang}
        onClose={() => setDesktopExeModalOpen(false)}
        onToast={showToast}
      />

      <GeoreferenceModal
        isOpen={georefOpen}
        lang={lang}
        network={network}
        onClose={() => setGeorefOpen(false)}
        onApply={(transformed) => {
          commitNetwork(() => transformed);
          setBasemap((prev) => (prev === 'cad-grid' ? 'carto-light' : prev));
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
        onClose={() => setExportGeoJsonOpen(false)}
        onExport={({ includeResults, selectedOnly, includeCustomerPoints }) => {
          const slug = network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
          const selectedAssetKeys = selectedOnly
            ? new Set(selectedAssets.map((a) => `${a.kind}:${a.id}`))
            : undefined;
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

      <HelpIndopanetModal
        isOpen={helpIndopanetOpen}
        lang={lang}
        isDesktopRuntime={isDesktopRuntime}
        onClose={() => setHelpIndopanetOpen(false)}
      />

      {!isDesktopRuntime && (
        <IndopanetAgentDrawer
          isOpen={aiAgentOpen}
          lang={lang}
          onClose={() => setAiAgentOpen(false)}
          snapshotDeps={agentSnapshotDeps}
          executionCallbacks={agentExecutionCallbacks}
        />
      )}

      {/* Keyboard Shortcuts Modal */}
      {shortcutsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={lang === 'id' ? 'Pintasan Keyboard' : 'Keyboard shortcuts'}
          className="fixed inset-0 z-[920] bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200 dark:border-sky-800 rounded-xl shadow-2xl w-full max-w-md overflow-hidden text-xs">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {lang === 'id' ? 'Pintasan Keyboard' : 'Keyboard shortcuts'}
              </h2>
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                aria-label={lang === 'id' ? 'Tutup' : 'Close'}
                className="text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 grid grid-cols-2 gap-y-2 gap-x-4">
              {(lang === 'en'
                ? [
                    ['1', 'Select tool'],
                    ['M', 'Select area'],
                    ['B', 'Selection trace'],
                    ['2 / 3 / 4', 'Junction / Reservoir / Tank'],
                    ['5 / 6 / 7', 'Pipe / Pump / Valve'],
                    ['8', 'Customer point'],
                    ['Ctrl + K', 'Search assets'],
                    ['Ctrl + Z / Y', 'Undo / Redo'],
                    ['F5', 'Run Simulation'],
                    ['Delete', 'Delete selected assets'],
                  ]
                : [
                    ['1', 'Alat Pilih'],
                    ['M', 'Pilih area'],
                    ['B', 'Telusur seleksi'],
                    ['2 / 3 / 4', 'Junction / Reservoir / Tank'],
                    ['5 / 6 / 7', 'Pipa / Pompa / Katup'],
                    ['8', 'Titik pelanggan'],
                    ['Ctrl + K', 'Cari aset'],
                    ['Ctrl + Z / Y', 'Urungkan / Ulangi'],
                    ['F5', 'Jalankan Simulasi'],
                    ['Delete', 'Hapus aset terpilih'],
                  ]
              ).map(([k, desc]) => (
                <React.Fragment key={k}>
                  <kbd className="px-2 py-0.5 font-mono text-[11px] bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded w-fit">
                    {k}
                  </kbd>
                  <span className="text-slate-700 dark:text-slate-300 self-center">{desc}</span>
                </React.Fragment>
              ))}
            </div>
          </div>
        </div>
      )}
      </div>
    </I18nProvider>
  );
}
