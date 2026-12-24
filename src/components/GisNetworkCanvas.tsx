import React, { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import L from 'leaflet';
import {
  BoxSelect,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  GitMerge,
  Home,
  LocateFixed,
  MapPin,
  Minus,
  MoreVertical,
  MousePointer2,
  Mountain,
  Plus,
  Search,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  HeatmapConfig,
  ScenarioDeltaReport,
  getHeatmapMetricUnit,
} from '../engine/pressureHeatmap';
import {
  RenderedHeatmapOverlay,
  buildHeatmapOverlayImage,
  getHeatmapMetricLabel,
} from '../utils/heatmapOverlay';
import { COLOR_RAMPS } from '../utils/colorScales';
import {
  JunctionIcon,
  PipeIcon,
  PumpIcon,
  ReservoirIcon,
  TankIcon,
  ValveIcon,
} from './HydraulicSymbols';
import {
  AreaSelectionMode,
  AssetSelectionItem,
  BasemapStyle,
  ColorRampId,
  CustomMapLayer,
  ElevationSourceId,
  ElevationUnit,
  HydraulicNetwork,
  LatLngPoint,
  LinkColorBy,
  LinkLabelBy,
  MapTool,
  NodeColorBy,
  NodeLabelBy,
  NodeSizeMode,
  SensorObservation,
  SymbologyPaletteMode,
  SymbologyRangeMode,
  SymbologyScaleScope,
  TimestepResult,
  TraceMode,
  UserDemLayerConfig,
  ZoneColorBy,
  ZoneLabelBy,
  ZonePaletteId,
} from '../engine/types';
import { INDONESIA_FULL_BOUNDS } from '../engine/pipeLibraryPresets';
import { computeZoneSummaries } from '../engine/reviewAndTools';
import {
  buildZoneColorLookup,
  computePolygonLabelPoint,
  resolveZoneLabelText,
} from '../engine/zoneImporters';
import {
  ProfileSamplePoint,
  projectLatLngToPolyline,
} from '../engine/elevationProfile';
import { convertLengthValue, getUnitConversion, metersToFeet } from '../engine/units';
import {
  filterIndonesianCities,
  getDemCacheVersion,
  getLoadedBpsVillageCount,
  IndonesianRegionEntry,
  prefetchCopernicusElevations,
  preloadIndonesianBpsCatalog,
  sampleActiveDemElevationMeters,
  searchIndonesianRegionsOnline,
  splitHighlightSegments,
  subscribeDemCache,
} from '../services/elevationService';
import { detectNaturalUtmZone, latLngToUtm } from '../engine/utmProjection';
import {
  classifyValueColor,
  computeClassifiedScale,
  computeNodeRadiusPx,
  formatLegendBreaks,
} from '../utils/colorScales';
import { getTranslations } from '../i18n/translations';
import { useInputMode } from '../hooks/useInputMode';
import { hitTestSpatialCommentPin } from '../engine/cloudCollabSync';
import { escapeLabelHtml, resolveMapLabelCoords } from '../engine/mapLabels';
import { buildNetworkSpatialIndex } from '../engine/rbushSpatialIndex';

export type LinkEditMode =
  | { kind: 'redraw'; linkId: string }
  | { kind: 'reconnect'; linkId: string; newFromNodeId?: string }
  | { kind: 'vertices'; linkId: string };

export interface GisNetworkCanvasProps {
  lang: 'id' | 'en';
  network: HydraulicNetwork;
  timestep?: TimestepResult;
  allTimesteps?: TimestepResult[];
  symScaleScope?: SymbologyScaleScope;
  basemap: BasemapStyle;
  basemapVisible: boolean;
  basemapLabelsVisible: boolean;
  onChangeBasemap: (style: BasemapStyle) => void;
  activeTool: MapTool;
  onChangeTool: (tool: MapTool) => void;
  areaSelectionMode: AreaSelectionMode;
  onChangeAreaSelectionMode: (mode: AreaSelectionMode) => void;
  traceMode: TraceMode;
  onChangeTraceMode: (mode: TraceMode) => void;
  selectedAssets: AssetSelectionItem[];
  onSelectAssets: (items: AssetSelectionItem[]) => void;
  onTraceFromAsset: (kind: 'node' | 'link', id: string, mode: TraceMode) => void;
  nodeColorBy: NodeColorBy;
  nodeRangeMode: SymbologyRangeMode;
  nodeRamp: ColorRampId;
  nodeClasses: number;
  nodePaletteMode: SymbologyPaletteMode;
  nodeReversed: boolean;
  nodeManualBreaks: number[];
  nodeManualColors: string[];
  nodeSizeMode: NodeSizeMode;
  linkColorBy: LinkColorBy;
  linkRangeMode: SymbologyRangeMode;
  linkRamp: ColorRampId;
  linkClasses: number;
  linkPaletteMode: SymbologyPaletteMode;
  linkReversed: boolean;
  linkManualBreaks: number[];
  linkManualColors: string[];
  nodeLabelBy: NodeLabelBy;
  linkLabelBy: LinkLabelBy;
  defaultNodeColor: string;
  defaultLinkColor: string;
  showZones: boolean;
  zoneColorBy?: ZoneColorBy;
  zonePalette?: ZonePaletteId;
  zoneLabelBy?: ZoneLabelBy;
  defaultZoneColor?: string;
  showCustomerPoints: boolean;
  showFlowArrows: boolean;
  showMapLegends?: boolean;
  elevationSource: ElevationSourceId;
  datumOffsetM: number;
  userDem: UserDemLayerConfig | null;
  gisOverlay: GeoJSON.FeatureCollection | null;
  customMapLayers?: CustomMapLayer[];
  sensorObservations?: SensorObservation[];
  highlightedCriticality?: {
    targetLinkId: string;
    isolatedNodeIds: string[];
    isolatedLinkIds: string[];
  } | null;
  heatmapConfig?: HeatmapConfig;
  heatmapDeltaReport?: ScenarioDeltaReport | null;
  focusTarget: {
    lat: number;
    lng: number;
    zoom?: number;
    bounds?: [[number, number], [number, number]];
    ts: number;
  } | null;
  linkEditMode: LinkEditMode | null;
  onUpdateLinkEditMode: (mode: LinkEditMode | null) => void;
  onCreateNode: (
    type: 'junction' | 'reservoir' | 'tank',
    lat: number,
    lng: number,
    options?: { select?: boolean; silent?: boolean }
  ) => string | null;
  onAutoSplitPipe: (
    pipeId: string,
    splitLatLng: LatLngPoint,
    silent?: boolean,
    options?: {
      elevationOverrideMeters?: number;
      nodeType?: 'junction' | 'reservoir' | 'tank';
    }
  ) => string | null;
  onCreateCustomerPoint: (lat: number, lng: number) => void;
  onMoveNode: (nodeId: string, lat: number, lng: number) => void;
  onSnapNodeToPipe?: (nodeId: string, targetPipeId: string, lat: number, lng: number) => void;
  onMergeNodes?: (sourceNodeId: string, targetNodeId: string) => void;
  onCreateLink: (
    type: 'pipe' | 'pump' | 'valve',
    fromNode: string,
    toNode: string,
    vertices: LatLngPoint[]
  ) => void;
  defaultPipeDiameter?: number;
  defaultPipeRoughness?: number;
  onChangeDefaultPipeDiameter?: (diam: number) => void;
  onChangeDefaultPipeRoughness?: (rough: number) => void;
  connectingCustomerId?: string | null;
  onConnectCustomerTarget?: (
    cpId: string,
    target:
      | { kind: 'pipe'; pipeId: string; snapLatLng?: LatLngPoint }
      | { kind: 'node'; nodeId: string }
  ) => void;
  onCancelCustomerConnect?: () => void;
  onReconnectLinkEndpoints: (
    linkId: string,
    newFromNodeId: string,
    newToNodeId: string
  ) => void;
  onRedrawLinkGeometry: (
    linkId: string,
    newFromNodeId: string,
    newToNodeId: string,
    vertices: LatLngPoint[]
  ) => void;
  onInsertPipeVertex?: (
    linkId: string,
    point: LatLngPoint,
    options?: { snapToSegment?: boolean }
  ) => number | null;
  onMovePipeVertex?: (linkId: string, vertexIndex: number, latLng: LatLngPoint) => void;
  onDeletePipeVertex?: (linkId: string, vertexIndex: number) => void;
  onStatusToast: (msg: string) => void;
  onViewportChange?: (viewport: { lat: number; lng: number; zoom: number }) => void;
  onToggleDisplayCrs?: () => void;
  displayLengthUnit?: ElevationUnit;
  onToggleDisplayLengthUnit?: () => void;
  bannerMessage: string | null;
  onDismissBanner: () => void;
  onShowElevationProfile?: (linkId: string) => void;
  activeElevationProfileLinkIds?: string[];
  elevationProfileScrubPoint?: ProfileSamplePoint | null;
  elevationProfilePeakPoint?: ProfileSamplePoint | null;
  showMapLabels?: boolean;
  onMoveMapLabel?: (id: string, lat: number, lng: number) => void;
  remoteCursors?: Array<{
    userId: string;
    displayName: string;
    color: string;
    lat: number;
    lng: number;
  }>;
  spatialComments?: Array<{
    id: string;
    authorName: string;
    text: string;
    lat: number;
    lng: number;
    status: 'open' | 'resolved';
    assetId?: string;
  }>;
  onMapCursorMoveLatLng?: (lat: number, lng: number) => void;
  onSelectSpatialComment?: (commentId: string) => void;
  darkMode: boolean;
}

const BASEMAP_CONFIG: Record<
  BasemapStyle,
  {
    label: string;
    url?: string;
    overlayUrls?: Array<{ url: string; maxNativeZoom: number; opacity?: number }>;
    attribution?: string;
    maxNativeZoom: number;
    maxZoom: number;
    previewBg: string;
    previewStyle: string;
  }
> = {
  'carto-light': {
    label: 'Monochrome',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri, HERE, Garmin',
    maxNativeZoom: 16,
    maxZoom: 24,
    previewBg: '#e2e8f0',
    previewStyle: 'linear-gradient(135deg, #f1f5f9 0%, #cbd5e1 100%)',
  },
  osm: {
    label: 'OpenStreetMap',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxNativeZoom: 19,
    maxZoom: 24,
    previewBg: '#cbd5e1',
    previewStyle: 'linear-gradient(135deg, #dcfce7 0%, #bfdbfe 55%, #fef3c7 100%)',
  },
  'carto-dark': {
    label: 'Dark Canvas',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri, HERE, Garmin',
    maxNativeZoom: 16,
    maxZoom: 24,
    previewBg: '#1e293b',
    previewStyle: 'linear-gradient(135deg, #0f172a 0%, #334155 100%)',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri World Imagery',
    maxNativeZoom: 17,
    maxZoom: 24,
    previewBg: '#14532d',
    previewStyle: 'linear-gradient(135deg, #064e3b 0%, #14532d 50%, #0f172a 100%)',
  },
  'satellite-hybrid': {
    label: 'Satellite Hybrid',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    overlayUrls: [
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
        maxNativeZoom: 16,
        opacity: 0.92,
      },
      {
        url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}',
        maxNativeZoom: 16,
        opacity: 0.95,
      },
    ],
    attribution: '&copy; Esri World Imagery, Transportation &amp; Boundaries',
    maxNativeZoom: 17,
    maxZoom: 24,
    previewBg: '#0f172a',
    previewStyle: 'linear-gradient(135deg, #065f46 0%, #0f172a 60%, #1e3a8a 100%)',
  },
  topo: {
    label: 'Topography',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri World Topo Map',
    maxNativeZoom: 17,
    maxZoom: 24,
    previewBg: '#d9f99d',
    previewStyle: 'linear-gradient(135deg, #ecfccb 0%, #bbf7d0 55%, #bae6fd 100%)',
  },
  'cad-grid': {
    label: 'CAD Grid',
    maxNativeZoom: 24,
    maxZoom: 24,
    previewBg: '#f8fafc',
    previewStyle:
      'repeating-linear-gradient(0deg, rgba(2,132,199,0.16) 0 1px, transparent 1px 10px), repeating-linear-gradient(90deg, rgba(2,132,199,0.16) 0 1px, #f8fafc 1px 10px)',
  },
};

function pointToSegmentDistance(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  if (dx === 0 && dy === 0) return Math.hypot(px - x1, py - y1);
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function pointInScreenPolygon(x: number, y: number, poly: Array<{ x: number; y: number }>): boolean {
  if (poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function formatSymbologyValue(v: number): string {
  if (!Number.isFinite(v)) return '0';
  const abs = Math.abs(v);
  if (abs === 0) return '0';
  if (abs >= 100) return String(Number(v.toFixed(1)));
  return String(Number(v.toFixed(3)));
}

interface CursorDemReadoutProps {
  lang: 'id' | 'en';
  elevationSource: ElevationSourceId;
  datumOffsetM: number;
  userDem: UserDemLayerConfig | null;
  flowUnits: HydraulicNetwork['options']['flowUnits'];
  specificGravity: number;
  displayLengthUnit?: ElevationUnit;
  preferredUtmZone?: string;
  displayCrs?: 'WGS84' | 'UTM';
  cursorListenerRef: React.MutableRefObject<((pos: LatLngPoint) => void) | null>;
  initialPos: LatLngPoint;
  onToggleDisplayCrs?: () => void;
  onToggleDisplayLengthUnit?: () => void;
}

const CursorDemReadout: React.FC<CursorDemReadoutProps> = React.memo(
  ({
    lang,
    elevationSource,
    datumOffsetM,
    userDem,
    flowUnits,
    specificGravity,
    displayLengthUnit,
    preferredUtmZone,
    displayCrs = 'WGS84',
    cursorListenerRef,
    initialPos,
    onToggleDisplayCrs,
    onToggleDisplayLengthUnit,
  }) => {
    const [pos, setPos] = useState<LatLngPoint>(initialPos);
    const demCacheVersion = useSyncExternalStore(
      subscribeDemCache,
      getDemCacheVersion,
      getDemCacheVersion
    );

    useEffect(() => {
      cursorListenerRef.current = setPos;
      return () => {
        if (cursorListenerRef.current === setPos) {
          cursorListenerRef.current = null;
        }
      };
    }, [cursorListenerRef]);

    useEffect(() => {
      if (elevationSource !== 'copernicus-open-meteo' || !pos) return;
      const timer = window.setTimeout(() => {
        void prefetchCopernicusElevations([pos]);
      }, 220);
      return () => window.clearTimeout(timer);
    }, [elevationSource, pos]);

    const conv = getUnitConversion(flowUnits, specificGravity);
    const cursorDemInfo = useMemo(() => {
      void demCacheVersion;
      const sample = sampleActiveDemElevationMeters(
        pos,
        elevationSource,
        datumOffsetM,
        userDem
      );
      const activeUnit: ElevationUnit =
        displayLengthUnit ?? (userDem?.enabled ? userDem.unit : conv.isSI ? 'm' : 'ft');
      const altUnit: ElevationUnit = activeUnit === 'm' ? 'ft' : 'm';
      const displayVal =
        sample.elevationM === null
          ? null
          : activeUnit === 'ft'
            ? Number(metersToFeet(sample.elevationM).toFixed(1))
            : Number(sample.elevationM.toFixed(1));
      const altVal =
        sample.elevationM === null
          ? null
          : altUnit === 'ft'
            ? Number(metersToFeet(sample.elevationM).toFixed(1))
            : Number(sample.elevationM.toFixed(1));
      return {
        displayVal,
        altVal,
        unit: activeUnit,
        altUnit,
      };
    }, [pos, elevationSource, datumOffsetM, userDem, conv.isSI, displayLengthUnit, demCacheVersion]);

    const utm = latLngToUtm(
      pos.lat,
      pos.lng,
      preferredUtmZone && preferredUtmZone !== 'auto' ? preferredUtmZone : undefined
    );
    const fallbackZone = detectNaturalUtmZone(pos.lat, pos.lng).id;

    return (
      <div
        data-testid="cursor-dem-elevation"
        className="indopanet-hud flex items-center gap-1.5 sm:gap-2 px-2 sm:px-2.5 py-1 rounded-md text-[10.5px] sm:text-[11px] font-mono text-slate-700 dark:text-slate-200 tabular-nums max-w-[calc(100vw-7rem)] sm:max-w-none overflow-hidden"
      >
        <Mountain className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
        <span className="font-medium truncate">
          {cursorDemInfo.displayVal !== null
            ? `${cursorDemInfo.displayVal} ${cursorDemInfo.unit}`
            : 'N/A'}
        </span>
        {cursorDemInfo.altVal !== null && (
          <span className="text-[10px] text-slate-500 dark:text-slate-400 hidden md:inline">
            ({cursorDemInfo.altVal} {cursorDemInfo.altUnit})
          </span>
        )}
        {onToggleDisplayLengthUnit && (
          <button
            type="button"
            data-testid="cursor-unit-toggle"
            onClick={onToggleDisplayLengthUnit}
            title={
              lang === 'en'
                ? 'Toggle elevation & length display unit (m / ft)'
                : 'Ganti satuan elevasi & panjang (m / ft)'
            }
            className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[#0B6E8C] dark:text-cyan-300 text-[10px] font-semibold hover:border-[#0B6E8C]/50 dark:hover:border-cyan-500/50 transition-colors"
          >
            {cursorDemInfo.unit}
          </button>
        )}
        <button
          type="button"
          onClick={onToggleDisplayCrs}
          title={
            lang === 'en'
              ? 'Click to toggle WGS84 ↔ UTM display'
              : 'Klik untuk beralih tampilan WGS84 ↔ UTM'
          }
          className="text-[10px] text-slate-500 dark:text-slate-400 hover:text-[#0B6E8C] dark:hover:text-cyan-300 hidden sm:inline border-l border-slate-200 dark:border-slate-700 pl-2 transition-colors"
        >
          {displayCrs === 'UTM'
            ? `UTM ${utm.zoneId} · E ${Math.round(utm.easting)} · N ${Math.round(utm.northing)}`
            : `${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)} · ${
                preferredUtmZone && preferredUtmZone !== 'auto' ? preferredUtmZone : fallbackZone
              }`}
        </button>
      </div>
    );
  }
);

export const GisNetworkCanvas: React.FC<GisNetworkCanvasProps> = React.memo(({
  lang,
  network,
  timestep,
  allTimesteps = [],
  symScaleScope = 'current-step',
  basemap,
  basemapVisible,
  onChangeBasemap,
  activeTool,
  onChangeTool,
  areaSelectionMode,
  onChangeAreaSelectionMode,
  traceMode,
  onChangeTraceMode,
  selectedAssets,
  onSelectAssets,
  onTraceFromAsset,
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
  showZones,
  zoneColorBy = 'label',
  zonePalette = 'spectrum-10',
  zoneLabelBy = 'none',
  defaultZoneColor = '#8b5cf6',
  showCustomerPoints,
  showFlowArrows,
  showMapLegends = false,
  elevationSource,
  datumOffsetM,
  userDem,
  gisOverlay,
  customMapLayers = [],
  sensorObservations = [],
  highlightedCriticality = null,
  heatmapConfig,
  heatmapDeltaReport = null,
  focusTarget,
  linkEditMode,
  onUpdateLinkEditMode,
  onCreateNode,
  onAutoSplitPipe,
  onCreateCustomerPoint,
  onMoveNode,
  onSnapNodeToPipe,
  onMergeNodes,
  onCreateLink,
  defaultPipeDiameter,
  defaultPipeRoughness,
  onChangeDefaultPipeDiameter,
  onChangeDefaultPipeRoughness,
  connectingCustomerId = null,
  onConnectCustomerTarget,
  onCancelCustomerConnect,
  onReconnectLinkEndpoints,
  onRedrawLinkGeometry,
  onInsertPipeVertex,
  onMovePipeVertex,
  onDeletePipeVertex,
  onStatusToast,
  onViewportChange,
  onToggleDisplayCrs,
  displayLengthUnit: displayLengthUnitProp,
  onToggleDisplayLengthUnit,
  bannerMessage,
  onDismissBanner,
  onShowElevationProfile,
  activeElevationProfileLinkIds = [],
  elevationProfileScrubPoint = null,
  elevationProfilePeakPoint = null,
  showMapLabels = true,
  onMoveMapLabel,
  remoteCursors = [],
  spatialComments = [],
  onMapCursorMoveLatLng,
  onSelectSpatialComment,
  darkMode,
}) => {
  const { isTouchMode } = useInputMode();
  const isTouchModeRef = useRef(isTouchMode);
  isTouchModeRef.current = isTouchMode;

  // Touch-friendly modifier toggles (active only in Touch Mode on tablets/iPads/phones)
  const [touchMultiSelect, setTouchMultiSelect] = useState(false);
  const [touchBypassSplit, setTouchBypassSplit] = useState(false);
  const [touchChainedDraw, setTouchChainedDraw] = useState(false);
  const [touchConnectToNode, setTouchConnectToNode] = useState(false);
  const [touchBarAwake, setTouchBarAwake] = useState(false);
  const touchBarTimerRef = useRef<number | null>(null);

  const touchMultiSelectRef = useRef(touchMultiSelect);
  touchMultiSelectRef.current = touchMultiSelect;
  const touchBypassSplitRef = useRef(touchBypassSplit);
  touchBypassSplitRef.current = touchBypassSplit;
  const touchChainedDrawRef = useRef(touchChainedDraw);
  touchChainedDrawRef.current = touchChainedDraw;
  const touchConnectToNodeRef = useRef(touchConnectToNode);
  touchConnectToNodeRef.current = touchConnectToNode;

  const wakeTouchBar = useCallback(() => {
    if (!isTouchModeRef.current) return;
    setTouchBarAwake(true);
    if (touchBarTimerRef.current !== null) {
      window.clearTimeout(touchBarTimerRef.current);
    }
    touchBarTimerRef.current = window.setTimeout(() => {
      setTouchBarAwake(false);
      touchBarTimerRef.current = null;
    }, 15_000);
  }, []);

  useEffect(() => {
    if (!isTouchMode) {
      setTouchMultiSelect(false);
      setTouchBypassSplit(false);
      setTouchChainedDraw(false);
      setTouchConnectToNode(false);
      setTouchBarAwake(false);
      if (touchBarTimerRef.current !== null) {
        window.clearTimeout(touchBarTimerRef.current);
        touchBarTimerRef.current = null;
      }
      return;
    }

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.pointerType === 'pen') {
        wakeTouchBar();
      }
    };
    const onTouchStart = () => {
      wakeTouchBar();
    };

    window.addEventListener('pointerdown', onPointerDown, { capture: true, passive: true });
    window.addEventListener('touchstart', onTouchStart, { capture: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', onPointerDown, { capture: true });
      window.removeEventListener('touchstart', onTouchStart, { capture: true });
      if (touchBarTimerRef.current !== null) {
        window.clearTimeout(touchBarTimerRef.current);
        touchBarTimerRef.current = null;
      }
    };
  }, [isTouchMode, wakeTouchBar]);

  useEffect(() => {
    if (activeTool !== 'select') setTouchMultiSelect(false);
    if (activeTool !== 'pipe') setTouchChainedDraw(false);
    if (
      activeTool !== 'pipe' &&
      activeTool !== 'pump' &&
      activeTool !== 'valve' &&
      activeTool !== 'junction' &&
      activeTool !== 'reservoir' &&
      activeTool !== 'tank'
    ) {
      setTouchBypassSplit(false);
    }
  }, [activeTool]);

  useEffect(() => {
    if (!connectingCustomerId) setTouchConnectToNode(false);
  }, [connectingCustomerId]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const basemapLayersRef = useRef<L.TileLayer[]>([]);
  const customTileLayersRef = useRef<Record<string, L.TileLayer>>({});
  const heatmapOverlayRef = useRef<L.ImageOverlay | null>(null);
  const mapLabelsLayerRef = useRef<L.LayerGroup | null>(null);
  const onMoveMapLabelRef = useRef(onMoveMapLabel);
  onMoveMapLabelRef.current = onMoveMapLabel;
  const [heatmapLegendInfo, setHeatmapLegendInfo] = useState<RenderedHeatmapOverlay | null>(null);
  const citySearchBoxRef = useRef<HTMLDivElement | null>(null);
  const pipeContextMenuRef = useRef<HTMLDivElement | null>(null);
  const vertexContextMenuRef = useRef<HTMLDivElement | null>(null);
  const mapContextMenuRef = useRef<HTMLDivElement | null>(null);
  const searchSeqRef = useRef(0);
  const searchTimerRef = useRef<number | null>(null);

  const [basemapMenuOpen, setBasemapMenuOpen] = useState(false);
  const [nodeLegendCollapsed, setNodeLegendCollapsed] = useState(false);
  const [linkLegendCollapsed, setLinkLegendCollapsed] = useState(false);
  const [mobileLegendOpen, setMobileLegendOpen] = useState(false);
  const [currentZoom, setCurrentZoom] = useState<number>(5);

  // BPS Location / Region Search state (separate from Ctrl+K Asset Search)
  const [cityQuery, setCityQuery] = useState('');
  const [citySuggestions, setCitySuggestions] = useState<IndonesianRegionEntry[]>(() =>
    filterIndonesianCities('')
  );
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const [citySearchLoading, setCitySearchLoading] = useState(false);
  const [searchedLocationMarker, setSearchedLocationMarker] =
    useState<IndonesianRegionEntry | null>(null);

  // Interactive drawing / dragging / area selection states
  const [draftLinkStart, setDraftLinkStart] = useState<string | null>(null);
  const [draftVertices, setDraftVertices] = useState<LatLngPoint[]>([]);
  const [hoverSnapNodeId, setHoverSnapNodeId] = useState<string | null>(null);
  const hoverSnapNodeIdRef = useRef<string | null>(null);
  const hoverPosRef = useRef<LatLngPoint | null>(null);
  const mapCenterPosRef = useRef<LatLngPoint>({ lat: -2.5, lng: 118.0 });
  const cursorListenerRef = useRef<((pos: LatLngPoint) => void) | null>(null);
  const cursorEmitTimerRef = useRef<number | null>(null);
  const lastCursorEmitTsRef = useRef<number>(0);
  const cityQueryRef = useRef<string>(cityQuery);
  cityQueryRef.current = cityQuery;
  const cityDropdownOpenRef = useRef<boolean>(cityDropdownOpen);
  cityDropdownOpenRef.current = cityDropdownOpen;

  const [marqueeRect, setMarqueeRect] = useState<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  } | null>(null);
  const [areaPolyPoints, setAreaPolyPoints] = useState<LatLngPoint[]>([]);
  const [freehandPoints, setFreehandPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [dragEndpointState, setDragEndpointState] = useState<{
    linkId: string;
    end: 'from' | 'to';
    lat: number;
    lng: number;
  } | null>(null);
  const [pipeContextMenu, setPipeContextMenu] = useState<{
    linkId: string;
    x: number;
    y: number;
  } | null>(null);
  const [vertexToolMode, setVertexToolMode] = useState<'move' | 'add' | 'delete'>('move');
  const [selectedVertexIdx, setSelectedVertexIdx] = useState<number | null>(null);
  const [vertexContextMenu, setVertexContextMenu] = useState<{
    linkId: string;
    x: number;
    y: number;
    latLng: LatLngPoint;
    vertexIndex: number | null;
  } | null>(null);
  const [mapContextMenu, setMapContextMenu] = useState<{
    lat: number;
    lng: number;
    x: number;
    y: number;
  } | null>(null);
  const draggingVertexRef = useRef<{
    linkId: string;
    vertexIndex: number;
    startPtX: number;
    startPtY: number;
    currentLat: number;
    currentLng: number;
    moved: boolean;
  } | null>(null);
  const [pipeSnapPreview, setPipeSnapPreview] = useState<{
    linkId: string;
    latLng: LatLngPoint;
    elevM: number | null;
  } | null>(null);
  const pipeSnapPreviewRef = useRef<{
    linkId: string;
    latLng: LatLngPoint;
    elevM: number | null;
  } | null>(null);

  const draggingNodeRef = useRef<{
    id: string;
    startLat: number;
    startLng: number;
    startPtX: number;
    startPtY: number;
    currentLat: number;
    currentLng: number;
    moved: boolean;
    snapTarget:
      | { kind: 'node'; nodeId: string; lat: number; lng: number }
      | { kind: 'pipe'; linkId: string; lat: number; lng: number }
      | null;
  } | null>(null);
  const suppressClickUntilRef = useRef<number>(0);
  const draggingEndpointRef = useRef<{ linkId: string; end: 'from' | 'to' } | null>(null);
  const marqueeStartRef = useRef<{ x: number; y: number } | null>(null);
  const freehandActiveRef = useRef<boolean>(false);
  const freehandPointsRef = useRef<Array<{ x: number; y: number }>>([]);
  const arrowPhaseRef = useRef<number>(0);
  const isZoomAnimatingRef = useRef<boolean>(false);
  const zoomAnimTimerRef = useRef<number | null>(null);
  const scheduledDrawRafRef = useRef<number>(0);
  const lastDrawMsRef = useRef<number>(8);
  const visibleLinkCountRef = useRef<number>(0);
  const lastPointerMoveAtRef = useRef<number>(0);
  const hoverHitRafRef = useRef<number>(0);
  const pendingHoverRef = useRef<{
    containerPoint: L.Point;
    latLng: LatLngPoint;
    shiftKey: boolean;
  } | null>(null);

  const zones = useMemo(
    () => (showZones ? computeZoneSummaries(network) : []),
    [showZones, network]
  );

  const propsRef = useRef({
    lang,
    network,
    timestep,
    allTimesteps,
    symScaleScope,
    basemap,
    basemapVisible,
    activeTool,
    areaSelectionMode,
    traceMode,
    selectedAssets,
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
    showZones,
    zoneColorBy,
    zonePalette,
    zoneLabelBy,
    defaultZoneColor,
    showCustomerPoints,
    showFlowArrows,
    elevationSource,
    datumOffsetM,
    userDem,
    gisOverlay,
    customMapLayers,
    sensorObservations,
    highlightedCriticality,
    zones,
    darkMode,
    displayLengthUnit: displayLengthUnitProp,
    searchedLocationMarker,
    draftLinkStart,
    draftVertices,
    hoverSnapNodeId,
    marqueeRect,
    areaPolyPoints,
    freehandPoints,
    dragEndpointState,
    pipeSnapPreview,
    activeElevationProfileLinkIds,
    elevationProfileScrubPoint,
    elevationProfilePeakPoint,
    remoteCursors,
    spatialComments,
    onMapCursorMoveLatLng,
    onSelectSpatialComment,
    linkEditMode,
    vertexToolMode,
    selectedVertexIdx,
    onUpdateLinkEditMode,
    onCreateNode,
    onAutoSplitPipe,
    onCreateCustomerPoint,
    onMoveNode,
    onSnapNodeToPipe,
    onMergeNodes,
    onCreateLink,
    connectingCustomerId,
    onConnectCustomerTarget,
    onCancelCustomerConnect,
    onReconnectLinkEndpoints,
    onRedrawLinkGeometry,
    onInsertPipeVertex,
    onMovePipeVertex,
    onDeletePipeVertex,
    onSelectAssets,
    onTraceFromAsset,
    onStatusToast,
    onViewportChange,
    onShowElevationProfile,
  });

  propsRef.current = {
    lang,
    network,
    timestep,
    allTimesteps,
    symScaleScope,
    basemap,
    basemapVisible,
    activeTool,
    areaSelectionMode,
    traceMode,
    selectedAssets,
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
    showZones,
    zoneColorBy,
    zonePalette,
    zoneLabelBy,
    defaultZoneColor,
    showCustomerPoints,
    showFlowArrows,
    elevationSource,
    datumOffsetM,
    userDem,
    gisOverlay,
    customMapLayers,
    sensorObservations,
    highlightedCriticality,
    zones,
    darkMode,
    displayLengthUnit: displayLengthUnitProp,
    searchedLocationMarker,
    draftLinkStart,
    draftVertices,
    hoverSnapNodeId,
    marqueeRect,
    areaPolyPoints,
    freehandPoints,
    dragEndpointState,
    pipeSnapPreview,
    activeElevationProfileLinkIds,
    elevationProfileScrubPoint,
    elevationProfilePeakPoint,
    remoteCursors,
    spatialComments,
    onMapCursorMoveLatLng,
    onSelectSpatialComment,
    linkEditMode,
    vertexToolMode,
    selectedVertexIdx,
    onUpdateLinkEditMode,
    onCreateNode,
    onAutoSplitPipe,
    onCreateCustomerPoint,
    onMoveNode,
    onSnapNodeToPipe,
    onMergeNodes,
    onCreateLink,
    connectingCustomerId,
    onConnectCustomerTarget,
    onCancelCustomerConnect,
    onReconnectLinkEndpoints,
    onRedrawLinkGeometry,
    onInsertPipeVertex,
    onMovePipeVertex,
    onDeletePipeVertex,
    onSelectAssets,
    onTraceFromAsset,
    onStatusToast,
    onViewportChange,
    onShowElevationProfile,
  };

  const selectInsideScreenPolygon = useCallback((screenPoly: Array<{ x: number; y: number }>) => {
    const map = mapRef.current;
    if (!map || screenPoly.length < 3) return;
    const net = propsRef.current.network;
    const picked: AssetSelectionItem[] = [];
    const pickedNodeIds = new Set<string>();

    for (const node of Object.values(net.nodes)) {
      const p = map.latLngToContainerPoint([node.lat, node.lng]);
      if (pointInScreenPolygon(p.x, p.y, screenPoly)) {
        picked.push({ kind: 'node', id: node.id });
        pickedNodeIds.add(node.id);
      }
    }
    for (const link of Object.values(net.links)) {
      const n1 = net.nodes[link.fromNode];
      const n2 = net.nodes[link.toNode];
      if (!n1 || !n2) continue;
      const midP = map.latLngToContainerPoint([(n1.lat + n2.lat) / 2, (n1.lng + n2.lng) / 2]);
      if (
        (pickedNodeIds.has(link.fromNode) && pickedNodeIds.has(link.toNode)) ||
        pointInScreenPolygon(midP.x, midP.y, screenPoly)
      ) {
        picked.push({ kind: 'link', id: link.id });
      }
    }
    if (propsRef.current.showCustomerPoints) {
      for (const cp of Object.values(net.customerPoints ?? {})) {
        const p = map.latLngToContainerPoint([cp.lat, cp.lng]);
        if (pointInScreenPolygon(p.x, p.y, screenPoly)) {
          picked.push({ kind: 'customer', id: cp.id });
        }
      }
    }
    propsRef.current.onSelectAssets(picked);
  }, []);

  const getSymbologyScales = useCallback(() => {
    const p = propsRef.current;
    const net = p.network;
    const ts = p.timestep;
    const steps =
      p.symScaleScope === 'all-steps' && p.allTimesteps.length > 0
        ? p.allTimesteps
        : ts
          ? [ts]
          : [];

    const convS = getUnitConversion(net.options.flowUnits, net.options.specificGravity);
    const modelLenUnitS: 'm' | 'ft' = convS.isSI ? 'm' : 'ft';
    const activeLenUnitS: 'm' | 'ft' = p.displayLengthUnit ?? modelLenUnitS;

    const nodeVals: number[] = [];
    if (p.nodeColorBy !== 'none') {
      if (p.nodeColorBy === 'elevation') {
        for (const node of Object.values(net.nodes)) {
          nodeVals.push(convertLengthValue(node.elevation, modelLenUnitS, activeLenUnitS));
        }
      } else {
        for (const step of steps) {
          for (const node of Object.values(net.nodes)) {
            const r = step.nodes[node.id];
            if (!r) continue;
            if (p.nodeColorBy === 'pressure' && node.type === 'junction') nodeVals.push(r.pressure);
            else if (p.nodeColorBy === 'head') {
              nodeVals.push(convertLengthValue(r.head, modelLenUnitS, activeLenUnitS));
            } else if (
              (p.nodeColorBy === 'demand' || p.nodeColorBy === 'actualDemand') &&
              node.type === 'junction'
            )
              nodeVals.push(Math.abs(r.demand));
            else if (p.nodeColorBy === 'waterAge') nodeVals.push(r.waterAge);
            else if (p.nodeColorBy === 'quality') nodeVals.push(r.quality);
          }
        }
      }
    }

    const linkVals: number[] = [];
    if (p.linkColorBy !== 'none' && p.linkColorBy !== 'status') {
      if (p.linkColorBy === 'diameter' || p.linkColorBy === 'roughness') {
        for (const link of Object.values(net.links)) {
          if (p.linkColorBy === 'diameter' && link.type !== 'pump') linkVals.push(link.diameter);
          else if (p.linkColorBy === 'roughness' && link.type === 'pipe') linkVals.push(link.roughness);
        }
      } else {
        for (const step of steps) {
          for (const link of Object.values(net.links)) {
            const r = step.links[link.id];
            if (!r) continue;
            if (p.linkColorBy === 'flow') linkVals.push(Math.abs(r.flow));
            else if (p.linkColorBy === 'velocity') linkVals.push(r.velocity);
            else if (p.linkColorBy === 'unitHeadloss') linkVals.push(r.unitHeadloss);
          }
        }
      }
    }

    const nodeScale = computeClassifiedScale(nodeVals, p.nodeRangeMode, p.nodeRamp, {
      classes: p.nodeClasses,
      reversed: p.nodeReversed,
      paletteMode: p.nodePaletteMode,
      manualBreaks: p.nodeManualBreaks,
      manualColors: p.nodeManualColors,
    });
    const linkScale = computeClassifiedScale(linkVals, p.linkRangeMode, p.linkRamp, {
      classes: p.linkClasses,
      reversed: p.linkReversed,
      paletteMode: p.linkPaletteMode,
      manualBreaks: p.linkManualBreaks,
      manualColors: p.linkManualColors,
    });
    return { nodeScale, linkScale };
  }, []);

  const memoizedSymbologyScales = useMemo(
    () => getSymbologyScales(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      network,
      timestep,
      allTimesteps,
      symScaleScope,
      nodeColorBy,
      nodeRangeMode,
      nodeRamp,
      nodeClasses,
      nodePaletteMode,
      nodeReversed,
      nodeManualBreaks,
      nodeManualColors,
      linkColorBy,
      linkRangeMode,
      linkRamp,
      linkClasses,
      linkPaletteMode,
      linkReversed,
      linkManualBreaks,
      linkManualColors,
      displayLengthUnitProp,
    ]
  );
  const symbologyScalesRef = useRef(memoizedSymbologyScales);
  symbologyScalesRef.current = memoizedSymbologyScales;

  const memoizedSpatialIndex = useMemo(() => buildNetworkSpatialIndex(network), [network]);
  const spatialIndexRef = useRef(memoizedSpatialIndex);
  spatialIndexRef.current = memoizedSpatialIndex;

  const drawCanvas = useCallback(() => {
    const map = mapRef.current;
    const canvas = canvasRef.current;
    if (!map || !canvas || isZoomAnimatingRef.current) return;

    const frameStartMs = performance.now();
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);

    const {
      network: net,
      timestep: ts,
      basemap: bm,
      basemapVisible: bmVis,
      activeTool: curActiveTool,
      selectedAssets: selList,
      nodeColorBy: nBy,
      nodeRangeMode: nMode,
      nodeSizeMode: nSize,
      linkColorBy: lBy,
      linkRangeMode: lMode,
      nodeLabelBy: nLblBy,
      linkLabelBy: lLblBy,
      defaultNodeColor: defNodeCol,
      defaultLinkColor: defLinkCol,
      showZones: zonesOn,
      zoneColorBy: zColorBy,
      zonePalette: zPalette,
      zoneLabelBy: zLabelBy,
      defaultZoneColor: defZoneCol,
      showCustomerPoints: cpsOn,
      showFlowArrows: showArrows,
      gisOverlay: overlay,
      customMapLayers: extraLayers,
      sensorObservations: sensors,
      highlightedCriticality: crit,
      zones: zoneList,
      darkMode: isDark,
      displayLengthUnit: curDispLenUnit,
      searchedLocationMarker: curSearchMarker,
      draftLinkStart: linkStartId,
      draftVertices: verts,
      hoverSnapNodeId: snapId,
      marqueeRect: mRect,
      areaPolyPoints: polyPts,
      freehandPoints: fhPts,
      dragEndpointState: dragEp,
      pipeSnapPreview: curSnapPreview,
      activeElevationProfileLinkIds: curProfileLinks,
      elevationProfileScrubPoint: curProfileScrub,
      elevationProfilePeakPoint: curProfilePeak,
      remoteCursors: curRemoteCursors,
      spatialComments: curSpatialComments,
      linkEditMode: editMode,
      vertexToolMode: curVertexMode,
      selectedVertexIdx: curSelVertexIdx,
    } = propsRef.current;
    const curHover = hoverPosRef.current;

    const critNodes = new Set(crit?.isolatedNodeIds ?? []);
    const critLinks = new Set(crit?.isolatedLinkIds ?? []);
    const profileLinkSet = new Set(curProfileLinks);

    const zoom = map.getZoom();
    const zoomFactor = Math.max(0.55, Math.min(2.1, Math.pow(1.16, zoom - 15)));
    const useDarkHalo = isDark || bm === 'satellite' || bm === 'satellite-hybrid';
    const selNodes = new Set(selList.filter((s) => s.kind === 'node').map((s) => s.id));
    const selLinks = new Set(selList.filter((s) => s.kind === 'link').map((s) => s.id));
    const selCustomers = new Set(selList.filter((s) => s.kind === 'customer').map((s) => s.id));

    if (bm === 'cad-grid' || !bmVis) {
      ctx.fillStyle = isDark ? '#07111f' : '#f0f9ff';
      ctx.fillRect(0, 0, rect.width, rect.height);
      const step = 40;
      ctx.strokeStyle = isDark ? 'rgba(56,189,248,0.12)' : 'rgba(2,132,199,0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let x = 0; x < rect.width; x += step) {
        ctx.moveTo(x + 0.5, 0);
        ctx.lineTo(x + 0.5, rect.height);
      }
      for (let y = 0; y < rect.height; y += step) {
        ctx.moveTo(0, y + 0.5);
        ctx.lineTo(rect.width, y + 0.5);
      }
      ctx.stroke();
    }

    const project = (lat: number, lng: number) => map.latLngToContainerPoint([lat, lng]);
    const paddedBounds = map.getBounds().pad(0.18);
    const viewMinLat = paddedBounds.getSouth();
    const viewMaxLat = paddedBounds.getNorth();
    const viewMinLng = paddedBounds.getWest();
    const viewMaxLng = paddedBounds.getEast();
    const inViewLatLng = (lat: number, lng: number) =>
      lat >= viewMinLat && lat <= viewMaxLat && lng >= viewMinLng && lng <= viewMaxLng;

    // Zone polygons underneath network (imported polygons + fallback tagged node hulls)
    const importedZones = net.zones ?? [];
    const zoneLabelQueue: Array<{ text: string; x: number; y: number }> = [];
    if (zonesOn) {
      if (importedZones.length > 0) {
        const zoneColors = buildZoneColorLookup(
          importedZones,
          zColorBy,
          zPalette,
          defZoneCol || '#8b5cf6'
        );
        for (const z of importedZones) {
          const rings = z.rings && z.rings.length > 0 ? z.rings : [z.coordinates];
          const validRings = rings.filter((r) => r.length >= 3);
          if (validRings.length === 0) continue;

          // Fast viewport bbox reject
          let zMinLat = Infinity;
          let zMaxLat = -Infinity;
          let zMinLng = Infinity;
          let zMaxLng = -Infinity;
          for (const r of validRings) {
            for (const pt of r) {
              if (pt.lat < zMinLat) zMinLat = pt.lat;
              if (pt.lat > zMaxLat) zMaxLat = pt.lat;
              if (pt.lng < zMinLng) zMinLng = pt.lng;
              if (pt.lng > zMaxLng) zMaxLng = pt.lng;
            }
          }
          if (
            zMaxLat < viewMinLat ||
            zMinLat > viewMaxLat ||
            zMaxLng < viewMinLng ||
            zMinLng > viewMaxLng
          ) {
            continue;
          }

          const col = zoneColors.get(z.id) || z.color || '#8b5cf6';
          ctx.save();
          ctx.beginPath();
          for (const ring of validRings) {
            ring.forEach((pt, idx) => {
              const p = project(pt.lat, pt.lng);
              if (idx === 0) ctx.moveTo(p.x, p.y);
              else ctx.lineTo(p.x, p.y);
            });
            ctx.closePath();
          }
          ctx.fillStyle = `${col}38`;
          ctx.strokeStyle = `${col}99`;
          ctx.lineWidth = 1.25;
          ctx.fill('evenodd');
          ctx.stroke();
          ctx.restore();

          const lblText = resolveZoneLabelText(z, zLabelBy);
          if (lblText) {
            const anchor = computePolygonLabelPoint(z);
            if (anchor && inViewLatLng(anchor.lat, anchor.lng)) {
              const sp = project(anchor.lat, anchor.lng);
              zoneLabelQueue.push({ text: lblText, x: sp.x, y: sp.y });
            }
          }
        }
      } else {
        for (const z of zoneList) {
          if (z.hull.length < 3) continue;
          if (
            z.name === 'DMA Utama' &&
            !Object.values(net.nodes).some((n) => (n.tag || '').trim() === 'DMA Utama') &&
            !Object.values(net.links).some((l) => (l.tag || '').trim() === 'DMA Utama')
          ) {
            continue;
          }
          ctx.save();
          ctx.beginPath();
          z.hull.forEach((pt, idx) => {
            const p = project(pt.lat, pt.lng);
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          ctx.closePath();
          ctx.fillStyle = `${z.color}28`;
          ctx.strokeStyle = `${z.color}88`;
          ctx.lineWidth = 1.4;
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }
    }

    // GIS GeoJSON Overlay (primary + custom map layers)
    const geoCollections: GeoJSON.FeatureCollection[] = [];
    if (overlay && Array.isArray(overlay.features)) geoCollections.push(overlay);
    for (const cl of extraLayers) {
      if (cl.visible && cl.kind === 'geojson' && cl.geojson) {
        geoCollections.push(cl.geojson as unknown as GeoJSON.FeatureCollection);
      }
    }
    for (const fc of geoCollections) {
      if (!Array.isArray(fc.features)) continue;
      ctx.save();
      ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.6)' : 'rgba(2, 132, 199, 0.55)';
      ctx.fillStyle = isDark ? 'rgba(6, 182, 212, 0.12)' : 'rgba(14, 165, 233, 0.09)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      for (const feat of fc.features) {
        if (!feat.geometry) continue;
        const drawRing = (coords: number[][], close: boolean) => {
          if (coords.length < 2) return;
          ctx.beginPath();
          coords.forEach(([lng, lat], idx) => {
            const p = project(lat, lng);
            if (idx === 0) ctx.moveTo(p.x, p.y);
            else ctx.lineTo(p.x, p.y);
          });
          if (close) {
            ctx.closePath();
            ctx.fill();
          }
          ctx.stroke();
        };
        if (feat.geometry.type === 'Polygon') feat.geometry.coordinates.forEach((r) => drawRing(r, true));
        else if (feat.geometry.type === 'MultiPolygon')
          feat.geometry.coordinates.forEach((poly) => poly.forEach((r) => drawRing(r, true)));
        else if (feat.geometry.type === 'LineString') drawRing(feat.geometry.coordinates, false);
        else if (feat.geometry.type === 'MultiLineString')
          feat.geometry.coordinates.forEach((l) => drawRing(l, false));
      }
      ctx.restore();
    }

    const { nodeScale, linkScale } = symbologyScalesRef.current;
    const conv = getUnitConversion(net.options.flowUnits, net.options.specificGravity);
    const modelLenUnit: ElevationUnit = conv.isSI ? 'm' : 'ft';
    const activeLenUnit: ElevationUnit = curDispLenUnit ?? modelLenUnit;

    // Customer Point allocation lines & markers (RBush R-Tree viewport-culled)
    const activeConnectCpId = propsRef.current.connectingCustomerId;
    const spatialIndex = spatialIndexRef.current;
    if (cpsOn && spatialIndex.customerCount > 0) {
      const visibleCustomers = spatialIndex.queryCustomers(
        viewMinLat,
        viewMinLng,
        viewMaxLat,
        viewMaxLng
      );
      for (let ci = 0; ci < visibleCustomers.length; ci++) {
        const cp = visibleCustomers[ci];
        const pCp = project(cp.lat, cp.lng);
        const allocPipe = cp.allocatedPipeId ? net.links[cp.allocatedPipeId] : undefined;
        let connLatLng: LatLngPoint | null = null;
        if (allocPipe) {
          const pFrom = net.nodes[allocPipe.fromNode];
          const pTo = net.nodes[allocPipe.toNode];
          if (pFrom && pTo) {
            const poly = [
              { lat: pFrom.lat, lng: pFrom.lng },
              ...allocPipe.vertices,
              { lat: pTo.lat, lng: pTo.lng },
            ];
            const proj = projectLatLngToPolyline({ lat: cp.lat, lng: cp.lng }, poly);
            if (proj) connLatLng = proj.projLatLng;
          }
        } else if (cp.allocatedNodeId && net.nodes[cp.allocatedNodeId]) {
          const tNode = net.nodes[cp.allocatedNodeId];
          connLatLng = { lat: tNode.lat, lng: tNode.lng };
        }

        if (connLatLng) {
          const pT = project(connLatLng.lat, connLatLng.lng);
          ctx.save();
          const isHighlight = selCustomers.has(cp.id) || activeConnectCpId === cp.id;
          ctx.strokeStyle = isHighlight
            ? '#7c3aed'
            : isDark
              ? 'rgba(45, 212, 191, 0.85)'
              : 'rgba(15, 118, 110, 0.78)';
          ctx.lineWidth = isHighlight ? 2.0 : 1.45;
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(pCp.x, pCp.y);
          ctx.lineTo(pT.x, pT.y);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = isHighlight ? '#7c3aed' : isDark ? '#2dd4bf' : '#0f766e';
          ctx.beginPath();
          ctx.arc(pT.x, pT.y, 2.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        ctx.save();
        if (selCustomers.has(cp.id) || activeConnectCpId === cp.id) {
          ctx.strokeStyle = activeConnectCpId === cp.id ? '#7c3aed' : '#0284c7';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(pCp.x - 6.5, pCp.y - 6.5, 13, 13, 3.5);
          ctx.stroke();
        }
        ctx.fillStyle = cp.enabled === false ? '#94a3b8' : cp.allocatedNodeId ? '#0f766e' : '#d97706';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.roundRect(pCp.x - 4.5, pCp.y - 4.5, 9, 9, 2.2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    // Links (RBush R-Tree viewport-culled + batched LOD fast-path for >2,500 visible links)
    let visibleLinkCount = 0;
    const labelableLinks: Array<{
      link: (typeof net.links)[string];
      a: L.Point;
      b: L.Point;
      segLen: number;
    }> = [];
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const activeDragNode = draggingNodeRef.current?.moved ? draggingNodeRef.current : null;
    const culledLinks = spatialIndex.queryLinks(viewMinLat, viewMinLng, viewMaxLat, viewMaxLng);
    if (dragEp && net.links[dragEp.linkId] && !culledLinks.some((l) => l.id === dragEp.linkId)) {
      culledLinks.push(net.links[dragEp.linkId]);
    }
    const denseLodMode = culledLinks.length >= 2500;
    const wantLinkLabels = !denseLodMode && lLblBy !== 'none' && zoom >= 12;
    const batchedPipePaths = denseLodMode
      ? new Map<string, { color: string; width: number; segs: Array<Array<{ x: number; y: number }>> }>()
      : null;

    for (let li = 0; li < culledLinks.length; li++) {
      const link = culledLinks[li];
      const n1 = net.nodes[link.fromNode];
      const n2 = net.nodes[link.toNode];
      if (!n1 || !n2) continue;

      // Hide original static geometry of links attached to a currently dragged node
      // (they are rendered as crisp dashed blue rubber-band preview lines on top)
      if (
        activeDragNode &&
        (link.fromNode === activeDragNode.id || link.toNode === activeDragNode.id)
      ) {
        continue;
      }

      const isDragFrom = dragEp && dragEp.linkId === link.id && dragEp.end === 'from';
      const isDragTo = dragEp && dragEp.linkId === link.id && dragEp.end === 'to';
      const lat1 = isDragFrom ? dragEp.lat : n1.lat;
      const lng1 = isDragFrom ? dragEp.lng : n1.lng;
      const lat2 = isDragTo ? dragEp.lat : n2.lat;
      const lng2 = isDragTo ? dragEp.lng : n2.lng;

      // Fast geographic bounding-box reject before calling Leaflet latLngToContainerPoint
      let lMinLat = lat1 < lat2 ? lat1 : lat2;
      let lMaxLat = lat1 > lat2 ? lat1 : lat2;
      let lMinLng = lng1 < lng2 ? lng1 : lng2;
      let lMaxLng = lng1 > lng2 ? lng1 : lng2;
      for (let vi = 0; vi < link.vertices.length; vi++) {
        const v = link.vertices[vi];
        if (v.lat < lMinLat) lMinLat = v.lat;
        if (v.lat > lMaxLat) lMaxLat = v.lat;
        if (v.lng < lMinLng) lMinLng = v.lng;
        if (v.lng > lMaxLng) lMaxLng = v.lng;
      }
      if (
        lMaxLat < viewMinLat ||
        lMinLat > viewMaxLat ||
        lMaxLng < viewMinLng ||
        lMinLng > viewMaxLng
      ) {
        continue;
      }

      visibleLinkCount += 1;

      const startCoord = project(lat1, lng1);
      const endCoord = project(lat2, lng2);
      const activeDragVert =
        draggingVertexRef.current &&
        draggingVertexRef.current.linkId === link.id &&
        draggingVertexRef.current.moved
          ? draggingVertexRef.current
          : null;
      const effectiveVertices = activeDragVert
        ? link.vertices.map((v, vi) =>
            vi === activeDragVert.vertexIndex
              ? { lat: activeDragVert.currentLat, lng: activeDragVert.currentLng }
              : v
          )
        : link.vertices;
      const pts =
        effectiveVertices.length === 0
          ? [startCoord, endCoord]
          : [startCoord, ...effectiveVertices.map((v) => project(v.lat, v.lng)), endCoord];

      const isSelected = selLinks.has(link.id);
      const isVertexEditTarget = editMode?.kind === 'vertices' && editMode.linkId === link.id;
      const isDragSnapPipe =
        activeDragNode?.snapTarget?.kind === 'pipe' &&
        activeDragNode.snapTarget.linkId === link.id;
      const lr = ts?.links[link.id];
      const isClosed =
        (lr && (lr.status === 'Closed' || lr.status === 'CV-Closed')) ||
        link.status === 'Closed';

      let strokeColor = defLinkCol || (isDark ? '#38bdf8' : '#0369a1');
      if (link.type === 'pump') strokeColor = '#0284c7';
      else if (link.type === 'valve') strokeColor = '#059669';
      else if (lBy === 'status') {
        strokeColor = isClosed ? '#ef4444' : '#10b981';
      } else if (lBy !== 'none') {
        let val = 0;
        if (lBy === 'diameter') val = link.diameter;
        else if (lBy === 'roughness') val = link.roughness;
        else if (lr) {
          if (lBy === 'flow') val = Math.abs(lr.flow);
          else if (lBy === 'velocity') val = lr.velocity;
          else if (lBy === 'unitHeadloss') val = lr.unitHeadloss;
        }
        strokeColor = classifyValueColor(val, linkScale, lMode);
      }

      if (isClosed && lBy === 'none') strokeColor = '#94a3b8';
      if (isDragSnapPipe) strokeColor = '#2563eb';

      const baseDiam = link.type !== 'pump' ? link.diameter : 250;
      const diamNorm = conv.isSI ? baseDiam / 150 : baseDiam / 6;
      const widthPx = Math.max(1.5, Math.min(8.5, (1.8 + diamNorm * 1.05) * zoomFactor));

      const isCritTarget = crit?.targetLinkId === link.id;
      const isCritIsolated = critLinks.has(link.id);
      const isProfiledLink = profileLinkSet.has(link.id);

      if (
        isDragSnapPipe ||
        isSelected ||
        isCritTarget ||
        isCritIsolated ||
        isProfiledLink ||
        isVertexEditTarget
      ) {
        ctx.strokeStyle = isDragSnapPipe
          ? 'rgba(37, 99, 235, 0.34)'
          : isCritTarget
            ? 'rgba(225, 29, 72, 0.5)'
            : isCritIsolated
              ? 'rgba(245, 158, 11, 0.45)'
              : isProfiledLink
                ? 'rgba(185, 28, 28, 0.42)'
                : isVertexEditTarget
                  ? 'rgba(2, 132, 199, 0.38)'
                  : 'rgba(6, 182, 212, 0.48)';
        ctx.lineWidth =
          widthPx + (isDragSnapPipe ? 9 : isProfiledLink ? 10 : isVertexEditTarget ? 9 : 8) * zoomFactor;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
          else ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.stroke();
      }

      // Batched Canvas2D LOD fast-path: group standard unhighlighted pipes into one stroke call per style
      if (
        batchedPipePaths &&
        link.type === 'pipe' &&
        !isClosed &&
        !isDragSnapPipe &&
        !isSelected &&
        !isCritTarget &&
        !isCritIsolated &&
        !isProfiledLink &&
        !isVertexEditTarget &&
        link.status !== 'CV'
      ) {
        const wBucket = Math.max(1, Math.round(widthPx * 2) / 2);
        const batchKey = `${strokeColor}|${wBucket}`;
        let group = batchedPipePaths.get(batchKey);
        if (!group) {
          group = { color: strokeColor, width: wBucket, segs: [] };
          batchedPipePaths.set(batchKey, group);
        }
        group.segs.push(pts);
        continue;
      }

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = isDragSnapPipe ? Math.max(widthPx + 1.2, 3.2) : widthPx;
      if (isClosed) ctx.setLineDash([6 * zoomFactor, 5 * zoomFactor]);
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
        else ctx.lineTo(pts[i].x, pts[i].y);
      }
      ctx.stroke();
      if (isClosed) ctx.setLineDash([]);

      // Single selected link: draw draggable endpoint handles inset ~14px along link ends
      if (isSelected && selList.length === 1 && pts.length >= 2 && !isVertexEditTarget) {
        const pStart = pts[0];
        const pStartNext = pts[1];
        const dStart = Math.hypot(pStartNext.x - pStart.x, pStartNext.y - pStart.y);
        const hFrom =
          dStart > 28
            ? {
                x: pStart.x + ((pStartNext.x - pStart.x) / dStart) * 14,
                y: pStart.y + ((pStartNext.y - pStart.y) / dStart) * 14,
              }
            : pStart;

        const pEnd = pts[pts.length - 1];
        const pEndPrev = pts[pts.length - 2];
        const dEnd = Math.hypot(pEndPrev.x - pEnd.x, pEndPrev.y - pEnd.y);
        const hTo =
          dEnd > 28
            ? {
                x: pEnd.x + ((pEndPrev.x - pEnd.x) / dEnd) * 14,
                y: pEnd.y + ((pEndPrev.y - pEnd.y) / dEnd) * 14,
              }
            : pEnd;

        for (const endPt of [hFrom, hTo]) {
          ctx.save();
          ctx.fillStyle = '#06b6d4';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(endPt.x, endPt.y, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      let bestSegIdx = Math.floor((pts.length - 1) / 2);
      let bestSegLen = -1;
      for (let i = 0; i < pts.length - 1; i++) {
        const sLen = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
        if (sLen > bestSegLen) {
          bestSegLen = sLen;
          bestSegIdx = i;
        }
      }
      const a = pts[bestSegIdx];
      const b = pts[bestSegIdx + 1];
      const segLen = Math.max(0, bestSegLen);
      const angle = Math.atan2(b.y - a.y, b.x - a.x);

      if (wantLinkLabels && segLen >= 28) {
        labelableLinks.push({ link, a, b, segLen });
      }

      if (!denseLodMode && showArrows && lr && !isClosed && Math.abs(lr.flow) > 1e-4 && segLen > 24) {
        const flowForward = lr.flow >= 0;
        const dirAngle = flowForward ? angle : angle + Math.PI;
        const arrowCount = segLen > 170 ? 3 : segLen > 95 ? 2 : 1;
        const phaseShift = (arrowPhaseRef.current % 1) * (1 / arrowCount);
        const chevScale = Math.max(0.75, Math.min(1.25, zoomFactor));

        for (let ci = 0; ci < arrowCount; ci++) {
          const baseFrac = (ci + 0.5) / arrowCount;
          let frac = flowForward ? baseFrac + phaseShift : baseFrac - phaseShift;
          if (frac > 0.88) frac -= 0.72;
          if (frac < 0.12) frac += 0.72;
          const ax = a.x + (b.x - a.x) * frac;
          const ay = a.y + (b.y - a.y) * frac;

          ctx.save();
          ctx.translate(ax, ay);
          ctx.rotate(dirAngle);
          ctx.scale(chevScale, chevScale);
          ctx.fillStyle = strokeColor;
          ctx.strokeStyle = isDark ? '#0f172a' : '#ffffff';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(5.5, 0);
          ctx.lineTo(-4, -3.8);
          ctx.lineTo(-1.8, 0);
          ctx.lineTo(-4, 3.8);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
      }

      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      if (link.type === 'pipe' && link.status === 'CV' && segLen > 20) {
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(angle);
        ctx.scale(zoomFactor, zoomFactor);
        ctx.fillStyle = isClosed ? '#ef4444' : '#0ea5e9';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(5.5, 0);
        ctx.lineTo(-4.5, -5);
        ctx.lineTo(-4.5, 5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = isDark ? '#e0f2fe' : '#0f172a';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(6.2, -5.5);
        ctx.lineTo(6.2, 5.5);
        ctx.stroke();
        ctx.restore();
      } else if (link.type === 'pump') {
        ctx.save();
        ctx.translate(mx, my);
        ctx.scale(zoomFactor, zoomFactor);
        ctx.fillStyle = isClosed ? '#64748b' : '#0284c7';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.save();
        ctx.rotate(angle);
        ctx.fillRect(0, -9, 10, 4.5);
        ctx.strokeRect(0, -9, 10, 4.5);
        ctx.restore();
        ctx.beginPath();
        ctx.arc(0, 0, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.rotate(angle);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(4.2, 0);
        ctx.lineTo(-3, -3.5);
        ctx.lineTo(-3, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      } else if (link.type === 'valve') {
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(angle);
        ctx.scale(zoomFactor, zoomFactor);
        ctx.fillStyle = isClosed ? '#ef4444' : '#059669';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-7.5, -5.5);
        ctx.lineTo(7.5, 5.5);
        ctx.lineTo(7.5, -5.5);
        ctx.lineTo(-7.5, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        if (zoom >= 13.5) {
          ctx.save();
          ctx.font = `700 ${Math.round(9 * Math.min(1.2, zoomFactor))}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 3;
          ctx.strokeStyle = useDarkHalo ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.95)';
          ctx.fillStyle = isClosed ? '#fca5a5' : useDarkHalo ? '#6ee7b7' : '#047857';
          const tagY = my - 12 * zoomFactor;
          ctx.strokeText(link.valveType, mx, tagY);
          ctx.fillText(link.valveType, mx, tagY);
          ctx.restore();
        }
      }
    }
    if (batchedPipePaths && batchedPipePaths.size > 0) {
      for (const group of batchedPipePaths.values()) {
        ctx.strokeStyle = group.color;
        ctx.lineWidth = group.width;
        ctx.beginPath();
        for (let si = 0; si < group.segs.length; si++) {
          const seg = group.segs[si];
          ctx.moveTo(seg[0].x, seg[0].y);
          for (let pi = 1; pi < seg.length; pi++) {
            ctx.lineTo(seg[pi].x, seg[pi].y);
          }
        }
        ctx.stroke();
      }
    }
    visibleLinkCountRef.current = visibleLinkCount;

    // O(1) spatial hash grid for non-overlapping labels (replaces O(N^2) scan on large networks)
    const CELL_PX = 48;
    const MAX_LABELS = 140;
    let placedLabelCount = 0;
    const labelGrid = new Map<number, Array<{ x1: number; y1: number; x2: number; y2: number }>>();
    const cellKey = (cx: number, cy: number) => (cx + 2048) * 8192 + (cy + 2048);
    const canPlaceBox = (x1: number, y1: number, x2: number, y2: number): boolean => {
      if (placedLabelCount >= MAX_LABELS) return false;
      const cx0 = Math.floor((x1 - 4) / CELL_PX);
      const cx1 = Math.floor((x2 + 4) / CELL_PX);
      const cy0 = Math.floor((y1 - 2) / CELL_PX);
      const cy1 = Math.floor((y2 + 2) / CELL_PX);
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cy = cy0; cy <= cy1; cy++) {
          const bucket = labelGrid.get(cellKey(cx, cy));
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i++) {
            const b = bucket[i];
            if (x1 < b.x2 + 4 && x2 + 4 > b.x1 && y1 < b.y2 + 2 && y2 + 2 > b.y1) {
              return false;
            }
          }
        }
      }
      const box = { x1, y1, x2, y2 };
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cy = cy0; cy <= cy1; cy++) {
          const k = cellKey(cx, cy);
          let bucket = labelGrid.get(k);
          if (!bucket) {
            bucket = [];
            labelGrid.set(k, bucket);
          }
          bucket.push(box);
        }
      }
      placedLabelCount += 1;
      return true;
    };

    // Draft Link (or Redraw Pipe preview)
    const activeRedrawLink = editMode?.kind === 'redraw' ? net.links[editMode.linkId] : null;
    const effectiveStartId = activeRedrawLink ? activeRedrawLink.fromNode : linkStartId;
    if (effectiveStartId && net.nodes[effectiveStartId]) {
      const startN = net.nodes[effectiveStartId];
      const pStart = project(startN.lat, startN.lng);
      const draftPts = [pStart, ...verts.map((v) => project(v.lat, v.lng))];
      const snapEndLatLng =
        snapId && net.nodes[snapId]
          ? { lat: net.nodes[snapId].lat, lng: net.nodes[snapId].lng }
          : curSnapPreview
            ? curSnapPreview.latLng
            : curHover;
      if (snapEndLatLng) draftPts.push(project(snapEndLatLng.lat, snapEndLatLng.lng));

      ctx.save();
      ctx.strokeStyle = activeRedrawLink ? '#06b6d4' : '#0284c7';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      draftPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.restore();
    }

    // Interactive Customer Point Connect Preview Line + Snap Crosshair
    if (activeConnectCpId && net.customerPoints?.[activeConnectCpId]) {
      const connCp = net.customerPoints[activeConnectCpId];
      const pCp = project(connCp.lat, connCp.lng);
      const targetLL =
        snapId && net.nodes[snapId]
          ? { lat: net.nodes[snapId].lat, lng: net.nodes[snapId].lng }
          : curSnapPreview
            ? curSnapPreview.latLng
            : curHover;
      if (targetLL) {
        const pTarget = project(targetLL.lat, targetLL.lng);
        ctx.save();
        ctx.strokeStyle = '#7c3aed';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(pCp.x, pCp.y);
        ctx.lineTo(pTarget.x, pTarget.y);
        ctx.stroke();
        ctx.setLineDash([]);

        if (curSnapPreview || (snapId && net.nodes[snapId])) {
          ctx.strokeStyle = '#0f172a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(pTarget.x - 5, pTarget.y - 5);
          ctx.lineTo(pTarget.x + 5, pTarget.y + 5);
          ctx.moveTo(pTarget.x + 5, pTarget.y - 5);
          ctx.lineTo(pTarget.x - 5, pTarget.y + 5);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Nodes (viewport-culled)
    const sensorNodeMap = new Map<string, SensorObservation>();
    for (const s of sensors) {
      if (s.assetKind !== 'node') continue;
      if (!sensorNodeMap.has(s.assetId) || s.metric === 'pressure') {
        sensorNodeMap.set(s.assetId, s);
      }
    }
    const pendingTelemetryBadges: Array<{
      x: number;
      y: number;
      rOuter: number;
      color: string;
      text: string;
    }> = [];
    const skipDenseJunctionLabels = visibleLinkCount > 900;
    const nodeFontPx = Math.max(10, Math.min(12.5, 10.5 * Math.sqrt(zoomFactor)));
    const nodeLabelFont = `600 ${nodeFontPx.toFixed(1)}px "Plus Jakarta Sans", "JetBrains Mono", sans-serif`;
    const nodeStrokeBase = isDark ? '#0f172a' : '#0c4a6e';
    const fUnit = conv.flowLabel === 'LPS' ? 'l/s' : conv.flowLabel.toLowerCase();

    const visibleNodes = spatialIndex.queryNodes(
      viewMinLat,
      viewMinLng,
      viewMaxLat,
      viewMaxLng
    );
    for (let ni = 0; ni < visibleNodes.length; ni++) {
      const node = visibleNodes[ni];
      if (activeDragNode && node.id === activeDragNode.id) continue;
      const p = project(node.lat, node.lng);
      if (p.x < -40 || p.y < -40 || p.x > rect.width + 40 || p.y > rect.height + 40) continue;

      const isSelected = selNodes.has(node.id);
      const isSnap =
        snapId === node.id ||
        (activeDragNode?.snapTarget?.kind === 'node' &&
          activeDragNode.snapTarget.nodeId === node.id);
      const nr = ts?.nodes[node.id];

      let nodeMetricVal = convertLengthValue(node.elevation, modelLenUnit, activeLenUnit);
      if (nBy === 'pressure' && nr) nodeMetricVal = nr.pressure;
      else if (nBy === 'head' && nr) {
        nodeMetricVal = convertLengthValue(nr.head, modelLenUnit, activeLenUnit);
      } else if ((nBy === 'demand' || nBy === 'actualDemand') && nr) {
        nodeMetricVal = Math.abs(nr.demand);
      } else if (nBy === 'waterAge' && nr) nodeMetricVal = nr.waterAge;
      else if (nBy === 'quality' && nr) nodeMetricVal = nr.quality;

      let fillColor = defNodeCol || '#38bdf8';
      if (node.type === 'reservoir') fillColor = '#f43f5e';
      else if (node.type === 'tank') fillColor = '#0284c7';
      else if (nBy !== 'none') {
        fillColor = classifyValueColor(nodeMetricVal, nodeScale, nMode);
      }

      const baseR = 5.3 * zoomFactor;
      const junctionRadius = Math.max(
        2.6,
        nBy !== 'none'
          ? computeNodeRadiusPx(nodeMetricVal, nodeScale.min, nodeScale.max, nSize, baseR)
          : baseR
      );
      const accessoryHalf = 9 * zoomFactor;

      const liveObs = sensorNodeMap.get(node.id);
      if (liveObs) {
        const simMetricVal = nr
          ? liveObs.metric === 'head'
            ? nr.head
            : liveObs.metric === 'level'
              ? Math.max(0, nr.head - node.elevation)
              : nr.pressure
          : null;
        const absErr = simMetricVal !== null ? Math.abs(simMetricVal - liveObs.value) : null;
        const isCritical =
          (liveObs.metric === 'pressure' && liveObs.value < 0) ||
          (absErr !== null && absErr >= 4.0);
        const isDrift = !isCritical && absErr !== null && absErr >= 2.0;
        const ringColor = isCritical
          ? '#e11d48'
          : isDrift
            ? '#d97706'
            : absErr !== null
              ? '#059669'
              : '#0ea5e9';
        const rOuter = (node.type === 'junction' ? junctionRadius : accessoryHalf) + 4.5 * zoomFactor;
        ctx.save();
        ctx.strokeStyle = ringColor;
        ctx.lineWidth = isCritical ? 2.4 : 1.8;
        ctx.beginPath();
        ctx.arc(p.x, p.y, rOuter, 0, Math.PI * 2);
        ctx.stroke();

        // Queue compact live telemetry badge pill (drawn after node labels via canPlaceBox)
        if (zoom >= 12 || sensorNodeMap.size <= 16) {
          pendingTelemetryBadges.push({
            x: p.x,
            y: p.y,
            rOuter,
            color: ringColor,
            text: `${liveObs.value.toFixed(1)}m`,
          });
        }
        ctx.restore();
      }

      if (critNodes.has(node.id)) {
        ctx.strokeStyle = '#e11d48';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(
          p.x,
          p.y,
          (node.type === 'junction' ? junctionRadius : accessoryHalf) + 6 * zoomFactor,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }

      if (isSelected || isSnap) {
        ctx.strokeStyle = isSnap ? '#10b981' : '#0284c7';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(
          p.x,
          p.y,
          node.type === 'junction' ? junctionRadius + 4.5 : accessoryHalf + 5,
          0,
          Math.PI * 2
        );
        ctx.stroke();
      }

      if (node.type === 'junction') {
        ctx.strokeStyle = nodeStrokeBase;
        ctx.lineWidth = 1.4;
        ctx.fillStyle = fillColor;
        ctx.beginPath();
        ctx.arc(p.x, p.y, junctionRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (node.type === 'reservoir') {
        ctx.save();
        ctx.strokeStyle = nodeStrokeBase;
        ctx.lineWidth = 1.4;
        ctx.translate(p.x, p.y);
        ctx.scale(zoomFactor, zoomFactor);
        ctx.fillStyle = fillColor;
        ctx.beginPath();
        ctx.moveTo(-10, -7);
        ctx.lineTo(-7.5, 8);
        ctx.lineTo(7.5, 8);
        ctx.lineTo(10, -7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-7, -1);
        ctx.quadraticCurveTo(-3.5, -3.5, 0, -1);
        ctx.quadraticCurveTo(3.5, 1.5, 7, -1);
        ctx.stroke();
        ctx.restore();
      } else {
        ctx.save();
        ctx.strokeStyle = nodeStrokeBase;
        ctx.lineWidth = 1.4;
        ctx.translate(p.x, p.y);
        ctx.scale(zoomFactor, zoomFactor);
        ctx.fillStyle = fillColor;
        ctx.beginPath();
        ctx.roundRect(-8.5, -9.5, 17, 19, 3);
        ctx.fill();
        ctx.stroke();

        const pct = nr?.tankPercent ?? 50;
        ctx.fillStyle = '#bae6fd';
        const fillH = Math.max(2, (pct / 100) * 13);
        ctx.fillRect(-4.5, 6.5 - fillH, 9, fillH);
        ctx.restore();
      }

      if (
        nLblBy !== 'none' &&
        placedLabelCount < MAX_LABELS &&
        (node.type !== 'junction' || isSelected || (zoom >= 12 && !skipDenseJunctionLabels))
      ) {
        let labelStr: string | null = null;
        if (nLblBy === 'id') labelStr = node.id;
        else if (nLblBy === 'elevation')
          labelStr = `${formatSymbologyValue(
            convertLengthValue(node.elevation, modelLenUnit, activeLenUnit)
          )} ${activeLenUnit}`;
        else if (nLblBy === 'pressure' && nr) {
          labelStr =
            node.type === 'reservoir'
              ? `${formatSymbologyValue(
                  convertLengthValue(nr.head, modelLenUnit, activeLenUnit)
                )} ${activeLenUnit}`
              : `${formatSymbologyValue(nr.pressure)} ${conv.pressureLabel}`;
        } else if (nLblBy === 'head' && nr)
          labelStr = `${formatSymbologyValue(
            convertLengthValue(nr.head, modelLenUnit, activeLenUnit)
          )} ${activeLenUnit}`;
        else if (nLblBy === 'demand' && nr)
          labelStr = `${formatSymbologyValue(nr.demand)} ${fUnit}`;
        else if (nLblBy === 'waterAge' && nr)
          labelStr = `${formatSymbologyValue(nr.waterAge)} h`;
        else if (nLblBy === 'quality' && nr)
          labelStr =
            net.options.qualityType === 'TRACE'
              ? `${formatSymbologyValue(nr.quality)}%`
              : `${formatSymbologyValue(nr.quality)} ${net.options.massUnits || 'mg/L'}`;
        else if (!nr) labelStr = node.id;

        if (labelStr) {
          ctx.font = nodeLabelFont;
          const tw = ctx.measureText(labelStr).width;
          const rOff = (node.type === 'junction' ? junctionRadius : accessoryHalf) + 5;

          const candidates: Array<{ x: number; y: number; align: CanvasTextAlign }> = [
            { x: p.x + rOff, y: p.y + 1, align: 'left' },
            { x: p.x, y: p.y + rOff + 7, align: 'center' },
            { x: p.x - rOff, y: p.y + 1, align: 'right' },
            { x: p.x, y: p.y - rOff - 7, align: 'center' },
          ];

          for (const cand of candidates) {
            const x1 =
              cand.align === 'left'
                ? cand.x - 2
                : cand.align === 'right'
                  ? cand.x - tw - 2
                  : cand.x - tw / 2 - 2;
            const y1 = cand.y - 7;
            if (canPlaceBox(x1, y1, x1 + tw + 4, y1 + 14)) {
              ctx.textAlign = cand.align;
              ctx.textBaseline = 'middle';
              ctx.lineJoin = 'round';
              ctx.miterLimit = 2;
              ctx.lineWidth = 3.4;
              ctx.strokeStyle = useDarkHalo
                ? 'rgba(15, 23, 42, 0.94)'
                : 'rgba(255, 255, 255, 0.96)';
              ctx.fillStyle = useDarkHalo ? '#ffffff' : '#0f172a';
              ctx.strokeText(labelStr, cand.x, cand.y);
              ctx.fillText(labelStr, cand.x, cand.y);
              break;
            }
          }
        }
      }
    }

    if (pendingTelemetryBadges.length > 0) {
      ctx.save();
      ctx.font = '600 9.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const b of pendingTelemetryBadges) {
        const tw = ctx.measureText(b.text).width;
        const bw = tw + 8;
        const bh = 13.5;
        const gap = 3.5;
        const candidates = [
          { bx: b.x - bw / 2, by: b.y - b.rOuter - bh - gap },
          { bx: b.x - bw / 2, by: b.y + b.rOuter + gap },
          { bx: b.x - b.rOuter - bw - gap, by: b.y - bh / 2 },
          { bx: b.x + b.rOuter + gap, by: b.y - bh / 2 },
        ];
        let chosen = candidates[0];
        for (const cand of candidates) {
          if (canPlaceBox(cand.bx - 2, cand.by - 2, cand.bx + bw + 2, cand.by + bh + 2)) {
            chosen = cand;
            break;
          }
        }
        ctx.fillStyle = b.color;
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.lineWidth = 1.35;
        ctx.beginPath();
        ctx.roundRect(chosen.bx, chosen.by, bw, bh, 3.5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(b.text, chosen.bx + bw / 2, chosen.by + bh / 2 + 0.5);
      }
      ctx.restore();
    }

    // Spatial Comments (anchored to geographic lat/lng or asset coordinates)
    if (curSpatialComments && curSpatialComments.length > 0) {
      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = '700 9px "Plus Jakarta Sans", sans-serif';
      for (const cm of curSpatialComments) {
        if (!Number.isFinite(cm.lat) || !Number.isFinite(cm.lng)) continue;
        const p = project(cm.lat, cm.lng);
        if (p.x < -30 || p.y < -30 || p.x > rect.width + 30 || p.y > rect.height + 30) continue;
        const resolved = cm.status === 'resolved';
        ctx.fillStyle = resolved ? 'rgba(100,116,139,0.78)' : '#0284c7';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(p.x, p.y - 12, 8.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(p.x - 3.5, p.y - 5);
        ctx.lineTo(p.x, p.y);
        ctx.lineTo(p.x + 3.5, p.y - 5);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(resolved ? '✓' : '!', p.x, p.y - 11.5);
      }
      ctx.restore();
    }

    // Remote Collaborator Live Cursors (geographic lat/lng projected live at current zoom)
    if (curRemoteCursors && curRemoteCursors.length > 0) {
      ctx.save();
      ctx.font = '600 10px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      for (const rc of curRemoteCursors) {
        if (!Number.isFinite(rc.lat) || !Number.isFinite(rc.lng)) continue;
        const p = project(rc.lat, rc.lng);
        if (p.x < -40 || p.y < -40 || p.x > rect.width + 40 || p.y > rect.height + 40) continue;
        // Pointer arrow
        ctx.fillStyle = rc.color;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + 11, p.y + 5);
        ctx.lineTo(p.x + 5.5, p.y + 6.5);
        ctx.lineTo(p.x + 4, p.y + 12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        // Name tag
        const label = rc.displayName.slice(0, 18);
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = rc.color;
        ctx.beginPath();
        ctx.roundRect(p.x + 10, p.y + 10, tw + 8, 15, 4);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.fillText(label, p.x + 14, p.y + 17.5);
      }
      ctx.restore();
    }

    // Link / Pipe rotated labels (reuses projected segments from Links pass, respects MAX_LABELS)
    if (wantLinkLabels && placedLabelCount < MAX_LABELS && !skipDenseJunctionLabels) {
      const linkFontPx = Math.max(9.5, Math.min(12, 10 * Math.sqrt(zoomFactor)));
      const linkLabelFont = `600 ${linkFontPx.toFixed(1)}px "Plus Jakarta Sans", "JetBrains Mono", sans-serif`;
      ctx.font = linkLabelFont;

      for (let li = 0; li < labelableLinks.length && placedLabelCount < MAX_LABELS; li++) {
        const { link, a, b } = labelableLinks[li];
        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        if (mx < -60 || my < -60 || mx > rect.width + 60 || my > rect.height + 60) continue;

        const lr = ts?.links[link.id];
        let text: string | null = null;
        if (lLblBy === 'id') text = link.id;
        else if (lLblBy === 'diameter' && link.type !== 'pump')
          text = `${formatSymbologyValue(link.diameter)} ${conv.diamLabel}`;
        else if (lLblBy === 'length' && link.type === 'pipe')
          text = `${formatSymbologyValue(
            convertLengthValue(link.length, modelLenUnit, activeLenUnit)
          )} ${activeLenUnit}`;
        else if (lLblBy === 'roughness' && link.type === 'pipe')
          text = `${formatSymbologyValue(link.roughness)}`;
        else if (lLblBy === 'flow' && lr)
          text = `${formatSymbologyValue(lr.flow)} ${fUnit}`;
        else if (lLblBy === 'velocity' && lr)
          text = `${formatSymbologyValue(lr.velocity)} ${conv.velocityLabel}`;
        else if (lLblBy === 'unitHeadloss' && lr)
          text = `${formatSymbologyValue(lr.unitHeadloss)} ${conv.headlossLabel}`;
        else if (lLblBy === 'status') text = lr?.status || link.status;
        else if (!lr) text = link.id;

        if (!text) continue;

        const rawAngle = Math.atan2(b.y - a.y, b.x - a.x);
        let textAngle = rawAngle;
        if (textAngle > Math.PI / 2 || textAngle < -Math.PI / 2) {
          textAngle += Math.PI;
        }
        const perpOffset =
          link.type === 'pump' || link.type === 'valve'
            ? 14 * zoomFactor
            : link.type === 'pipe' && link.status === 'CV'
              ? 11 * zoomFactor
              : 0;
        const lx = mx + Math.sin(textAngle) * perpOffset;
        const ly = my - Math.cos(textAngle) * perpOffset;

        const tw = ctx.measureText(text).width;
        const cosA = Math.abs(Math.cos(textAngle));
        const sinA = Math.abs(Math.sin(textAngle));
        const boxW = tw * cosA + 14 * sinA;
        const boxH = tw * sinA + 14 * cosA;
        const bx1 = lx - Math.min(boxW, 72) / 2;
        const by1 = ly - Math.min(boxH, 40) / 2;

        if (canPlaceBox(bx1, by1, bx1 + Math.min(boxW, 72), by1 + Math.min(boxH, 40))) {
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(textAngle);
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.lineJoin = 'round';
          ctx.miterLimit = 2;
          ctx.lineWidth = 3.4;
          ctx.strokeStyle = useDarkHalo
            ? 'rgba(15, 23, 42, 0.94)'
            : 'rgba(255, 255, 255, 0.96)';
          ctx.fillStyle = useDarkHalo ? '#ffffff' : '#0f172a';
          ctx.strokeText(text, 0, 0);
          ctx.fillText(text, 0, 0);
          ctx.restore();
        }
      }
    }

    // Zone polygon labels (centered inside each polygon with overlap guard)
    if (zonesOn && zoneLabelQueue.length > 0) {
      const zFontPx = Math.max(9.5, Math.min(11.5, 10 * Math.sqrt(zoomFactor)));
      ctx.save();
      ctx.font = `700 ${zFontPx.toFixed(1)}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.miterLimit = 2;
      ctx.lineWidth = 3.4;
      ctx.strokeStyle = useDarkHalo
        ? 'rgba(15, 23, 42, 0.92)'
        : 'rgba(255, 255, 255, 0.94)';
      ctx.fillStyle = useDarkHalo ? '#f8fafc' : '#1e293b';

      const placedZoneBoxes: Array<[number, number, number, number]> = [];
      for (const item of zoneLabelQueue) {
        if (item.x < -80 || item.y < -40 || item.x > rect.width + 80 || item.y > rect.height + 40) {
          continue;
        }
        const tw = ctx.measureText(item.text).width;
        const bx1 = item.x - tw * 0.5 - 4;
        const by1 = item.y - 8;
        const bx2 = item.x + tw * 0.5 + 4;
        const by2 = item.y + 8;
        let overlaps = false;
        for (let k = 0; k < placedZoneBoxes.length; k++) {
          const b = placedZoneBoxes[k];
          if (!(bx2 < b[0] || bx1 > b[2] || by2 < b[1] || by1 > b[3])) {
            overlaps = true;
            break;
          }
        }
        if (overlaps) continue;
        placedZoneBoxes.push([bx1, by1, bx2, by2]);
        ctx.strokeText(item.text, item.x, item.y);
        ctx.fillText(item.text, item.x, item.y);
      }
      ctx.restore();
    }

    // Marquee Rectangle
    if (mRect) {
      const rx = Math.min(mRect.x1, mRect.x2);
      const ry = Math.min(mRect.y1, mRect.y2);
      const rw = Math.abs(mRect.x2 - mRect.x1);
      const rh = Math.abs(mRect.y2 - mRect.y1);
      ctx.save();
      ctx.fillStyle = 'rgba(2, 132, 199, 0.14)';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 3]);
      ctx.fillRect(rx, ry, rw, rh);
      ctx.strokeRect(rx, ry, rw, rh);
      ctx.restore();
    }

    // Polygon Area Selection Overlay
    if (polyPts.length > 0) {
      const screenPoly = polyPts.map((pt) => project(pt.lat, pt.lng));
      if (curHover) screenPoly.push(project(curHover.lat, curHover.lng));
      ctx.save();
      ctx.fillStyle = 'rgba(6, 182, 212, 0.14)';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      screenPoly.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      if (screenPoly.length >= 3) {
        ctx.closePath();
        ctx.fill();
      }
      ctx.stroke();
      ctx.setLineDash([]);
      screenPoly.slice(0, polyPts.length).forEach((p, idx) => {
        ctx.fillStyle = idx === 0 ? '#06b6d4' : '#ffffff';
        ctx.beginPath();
        ctx.arc(p.x, p.y, idx === 0 ? 5 : 3.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();
    }

    // Freehand Lasso Overlay
    if (fhPts.length > 1) {
      ctx.save();
      ctx.fillStyle = 'rgba(6, 182, 212, 0.16)';
      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      fhPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Searched BPS Location Marker Pin
    if (curSearchMarker) {
      const sp = project(curSearchMarker.lat, curSearchMarker.lng);
      if (sp.x >= -60 && sp.y >= -60 && sp.x <= rect.width + 60 && sp.y <= rect.height + 60) {
        ctx.save();
        ctx.fillStyle = 'rgba(2, 132, 199, 0.16)';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#e11d48';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const pinLabel = curSearchMarker.desa || curSearchMarker.name;
        ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
        const tw = ctx.measureText(pinLabel).width;
        const boxX = sp.x - tw / 2 - 8;
        const boxY = sp.y - 34;
        ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 255, 255, 0.95)';
        ctx.strokeStyle = '#0284c7';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(boxX, boxY, tw + 16, 20, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isDark ? '#f8fafc' : '#0f172a';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pinLabel, sp.x, boxY + 10);
        ctx.restore();
      }
    }

    // Elevation Profile Peak (Max Elevation) Diamond Marker on Map
    if (curProfilePeak) {
      const pp = project(curProfilePeak.latLng.lat, curProfilePeak.latLng.lng);
      if (pp.x >= -40 && pp.y >= -40 && pp.x <= rect.width + 40 && pp.y <= rect.height + 40) {
        ctx.save();
        ctx.fillStyle = '#d97706';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pp.x, pp.y - 7);
        ctx.lineTo(pp.x + 7, pp.y);
        ctx.lineTo(pp.x, pp.y + 7);
        ctx.lineTo(pp.x - 7, pp.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        const peakElevDisp =
          activeLenUnit === 'ft'
            ? `${metersToFeet(curProfilePeak.elevM).toFixed(1)} ft`
            : `${curProfilePeak.elevM.toFixed(1)} m`;
        const peakTxt = `Maks ${peakElevDisp}`;
        ctx.font = '700 10px "JetBrains Mono", monospace';
        const tw = ctx.measureText(peakTxt).width;
        const bx = pp.x - tw / 2 - 6;
        const by = pp.y - 28;
        ctx.fillStyle = isDark ? 'rgba(15, 23, 42, 0.92)' : 'rgba(255, 251, 235, 0.96)';
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw + 12, 17, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isDark ? '#fbbf24' : '#92400e';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(peakTxt, pp.x, by + 8.5);
        ctx.restore();
      }
    }

    // Elevation Profile Synchronized Hover Scrubbing Tracking Marker
    if (curProfileScrub) {
      const sp = project(curProfileScrub.latLng.lat, curProfileScrub.latLng.lng);
      if (sp.x >= -40 && sp.y >= -40 && sp.x <= rect.width + 40 && sp.y <= rect.height + 40) {
        const isPlaceNodeMode =
          curActiveTool === 'junction' ||
          curActiveTool === 'reservoir' ||
          curActiveTool === 'tank';
        ctx.save();
        ctx.fillStyle = isPlaceNodeMode ? 'rgba(16, 185, 129, 0.24)' : 'rgba(220, 38, 38, 0.22)';
        ctx.strokeStyle = isPlaceNodeMode ? '#059669' : '#991b1b';
        ctx.lineWidth = 1.8;
        if (isPlaceNodeMode) ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = isPlaceNodeMode ? '#059669' : '#dc2626';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const elevTxt =
          activeLenUnit === 'ft'
            ? `${metersToFeet(curProfileScrub.elevM).toFixed(1)} ft`
            : `${curProfileScrub.elevM.toFixed(1)} m`;
        const slopeSign = curProfileScrub.slopePct >= 0 ? '+' : '';
        const scrubBadge = isPlaceNodeMode
          ? `Snap ${curProfileScrub.linkId} · ${elevTxt}`
          : `${elevTxt} · ${slopeSign}${curProfileScrub.slopePct.toFixed(1)}%`;
        ctx.font = '700 10.5px "JetBrains Mono", monospace';
        const tw = ctx.measureText(scrubBadge).width;
        const bx = sp.x - tw / 2 - 7;
        const by = sp.y + 16;
        ctx.fillStyle = isPlaceNodeMode
          ? isDark
            ? 'rgba(6, 78, 59, 0.95)'
            : 'rgba(236, 253, 245, 0.96)'
          : isDark
            ? 'rgba(15, 23, 42, 0.94)'
            : 'rgba(127, 29, 29, 0.94)';
        ctx.strokeStyle = isPlaceNodeMode ? '#10b981' : '#fca5a5';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw + 14, 18, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isPlaceNodeMode ? (isDark ? '#a7f3d0' : '#065f46') : '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(scrubBadge, sp.x, by + 9);
        ctx.restore();
      }
    }

    // EPANET-style square Vertex Handles when editing vertices on a pipe
    if (editMode?.kind === 'vertices' && net.links[editMode.linkId]) {
      const targetLink = net.links[editMode.linkId];
      const activeDragVert =
        draggingVertexRef.current &&
        draggingVertexRef.current.linkId === targetLink.id &&
        draggingVertexRef.current.moved
          ? draggingVertexRef.current
          : null;
      const vertsToDraw = activeDragVert
        ? targetLink.vertices.map((v, vi) =>
            vi === activeDragVert.vertexIndex
              ? { lat: activeDragVert.currentLat, lng: activeDragVert.currentLng }
              : v
          )
        : targetLink.vertices;
      vertsToDraw.forEach((v, vi) => {
        const vp = project(v.lat, v.lng);
        if (vp.x < -20 || vp.y < -20 || vp.x > rect.width + 20 || vp.y > rect.height + 20) return;
        const isSelV = curSelVertexIdx === vi;
        const isDelMode = curVertexMode === 'delete';
        const size = isSelV ? 10 : 8;
        const half = size / 2;
        ctx.save();
        if (isSelV) {
          ctx.fillStyle = isDelMode ? '#e11d48' : '#0284c7';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
        } else if (isDelMode) {
          ctx.fillStyle = '#fff1f2';
          ctx.strokeStyle = '#e11d48';
          ctx.lineWidth = 1.8;
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 1.8;
        }
        ctx.fillRect(vp.x - half, vp.y - half, size, size);
        ctx.strokeRect(vp.x - half, vp.y - half, size, size);
        ctx.restore();
      });
    }

    // Live Node-on-Pipe Snap Preview when Node Tool hovers near a pipe
    if (curSnapPreview) {
      const sn = project(curSnapPreview.latLng.lat, curSnapPreview.latLng.lng);
      if (sn.x >= -40 && sn.y >= -40 && sn.x <= rect.width + 40 && sn.y <= rect.height + 40) {
        ctx.save();
        ctx.strokeStyle = '#10b981';
        ctx.fillStyle = 'rgba(16, 185, 129, 0.22)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.arc(sn.x, sn.y, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#059669';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(sn.x, sn.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        if (curSnapPreview.elevM !== null) {
          const snapElevTxt =
            activeLenUnit === 'ft'
              ? `${metersToFeet(curSnapPreview.elevM).toFixed(1)} ft`
              : `${curSnapPreview.elevM.toFixed(1)} m`;
          const badge = `Snap ${curSnapPreview.linkId} · ${snapElevTxt}`;
          ctx.font = '700 10px "JetBrains Mono", monospace';
          const tw = ctx.measureText(badge).width;
          const bx = sn.x - tw / 2 - 6;
          const by = sn.y - 30;
          ctx.fillStyle = isDark ? 'rgba(6, 78, 59, 0.95)' : 'rgba(236, 253, 245, 0.96)';
          ctx.strokeStyle = '#10b981';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(bx, by, tw + 12, 18, 4);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = isDark ? '#a7f3d0' : '#065f46';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(badge, sn.x, by + 9);
        }
        ctx.restore();
      }
    }
    // Live Dragged Node Rubber-Band Preview + Magnetic Pipe/Node Snap Indicator
    if (activeDragNode) {
      const dp = project(activeDragNode.currentLat, activeDragNode.currentLng);
      ctx.save();
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 5]);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      for (const link of Object.values(net.links)) {
        if (link.fromNode !== activeDragNode.id && link.toNode !== activeDragNode.id) continue;
        const n1 = net.nodes[link.fromNode];
        const n2 = net.nodes[link.toNode];
        if (!n1 || !n2) continue;
        const pStart = link.fromNode === activeDragNode.id ? dp : project(n1.lat, n1.lng);
        const pEnd = link.toNode === activeDragNode.id ? dp : project(n2.lat, n2.lng);
        const rPts = [
          pStart,
          ...link.vertices.map((v) => project(v.lat, v.lng)),
          pEnd,
        ];
        ctx.beginPath();
        for (let i = 0; i < rPts.length; i++) {
          if (i === 0) ctx.moveTo(rPts[i].x, rPts[i].y);
          else ctx.lineTo(rPts[i].x, rPts[i].y);
        }
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // Snap halo ring when magnetized onto a pipe or existing node
      if (activeDragNode.snapTarget) {
        ctx.fillStyle = 'rgba(37, 99, 235, 0.20)';
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(dp.x, dp.y, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        const snapLabel =
          activeDragNode.snapTarget.kind === 'pipe'
            ? propsRef.current.lang === 'en'
              ? `Connect & Split ${activeDragNode.snapTarget.linkId}`
              : `Sambung ke ${activeDragNode.snapTarget.linkId}`
            : propsRef.current.lang === 'en'
              ? `Merge into ${activeDragNode.snapTarget.nodeId}`
              : `Gabung ke ${activeDragNode.snapTarget.nodeId}`;

        ctx.font = '700 10px "JetBrains Mono", monospace';
        const tw = ctx.measureText(snapLabel).width;
        const bx = dp.x - tw / 2 - 7;
        const by = dp.y - 32;
        ctx.fillStyle = isDark ? 'rgba(30, 58, 138, 0.96)' : 'rgba(239, 246, 255, 0.96)';
        ctx.strokeStyle = '#2563eb';
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.roundRect(bx, by, tw + 14, 18, 4);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = isDark ? '#bfdbfe' : '#1d4ed8';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(snapLabel, dp.x, by + 9);
      }

      // Hollow crisp blue-outlined dragged node marker
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#2563eb';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(dp.x, dp.y, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    lastDrawMsRef.current = Math.max(1, performance.now() - frameStartMs);
  }, []);

  const findNearestNodeAt = useCallback(
    (containerPt: L.Point, cursorLatLng?: LatLngPoint, excludeNodeId?: string) => {
      const map = mapRef.current;
      if (!map) return null;
      const net = propsRef.current.network;
      const ll = cursorLatLng ?? map.containerPointToLatLng(containerPt);
      const bounds = map.getBounds();
      const size = map.getSize();
      const tolFactor = isTouchModeRef.current ? 42 : 28;
      const latTol = ((bounds.getNorth() - bounds.getSouth()) / Math.max(1, size.y)) * tolFactor;
      const lngTol = ((bounds.getEast() - bounds.getWest()) / Math.max(1, size.x)) * tolFactor;

      let bestNode: string | null = null;
      let bestNodeDist = isTouchModeRef.current ? 28 : 16;
      const nearNodes = spatialIndexRef.current.queryNodes(
        ll.lat - latTol,
        ll.lng - lngTol,
        ll.lat + latTol,
        ll.lng + lngTol
      );
      for (let i = 0; i < nearNodes.length; i++) {
        const node = nearNodes[i];
        if (excludeNodeId && node.id === excludeNodeId) continue;
        const p = map.latLngToContainerPoint([node.lat, node.lng]);
        const d = Math.hypot(containerPt.x - p.x, containerPt.y - p.y);
        if (d < bestNodeDist) {
          bestNodeDist = d;
          bestNode = node.id;
        }
      }
      return bestNode;
    },
    []
  );

  const findHitAt = useCallback((containerPt: L.Point) => {
    const map = mapRef.current;
    if (!map) {
      return {
        nodeId: null as string | null,
        linkId: null as string | null,
        customerId: null as string | null,
        endpointHandle: null as { linkId: string; end: 'from' | 'to' } | null,
      };
    }
    const net = propsRef.current.network;
    const selList = propsRef.current.selectedAssets;

    // Check endpoint handles on a single selected link first
    if (selList.length === 1 && selList[0].kind === 'link') {
      const selLink = net.links[selList[0].id];
      if (selLink) {
        const nFrom = net.nodes[selLink.fromNode];
        const nTo = net.nodes[selLink.toNode];
        if (nFrom && nTo) {
          const pts = [
            map.latLngToContainerPoint([nFrom.lat, nFrom.lng]),
            ...selLink.vertices.map((v) => map.latLngToContainerPoint([v.lat, v.lng])),
            map.latLngToContainerPoint([nTo.lat, nTo.lng]),
          ];
          const pFrom = pts[0];
          const pFromNext = pts[1];
          const dFrom = Math.hypot(pFromNext.x - pFrom.x, pFromNext.y - pFrom.y);
          const hFrom =
            dFrom > 28
              ? {
                  x: pFrom.x + ((pFromNext.x - pFrom.x) / dFrom) * 14,
                  y: pFrom.y + ((pFromNext.y - pFrom.y) / dFrom) * 14,
                }
              : pFrom;

          const pTo = pts[pts.length - 1];
          const pToPrev = pts[pts.length - 2];
          const dTo = Math.hypot(pToPrev.x - pTo.x, pToPrev.y - pTo.y);
          const hTo =
            dTo > 28
              ? {
                  x: pTo.x + ((pToPrev.x - pTo.x) / dTo) * 14,
                  y: pTo.y + ((pToPrev.y - pTo.y) / dTo) * 14,
                }
              : pTo;

          const epHitRadius = isTouchModeRef.current ? 22 : 10;
          if (Math.hypot(containerPt.x - hFrom.x, containerPt.y - hFrom.y) < epHitRadius) {
            return {
              nodeId: selLink.fromNode,
              linkId: null,
              customerId: null,
              endpointHandle: { linkId: selLink.id, end: 'from' as const },
            };
          }
          if (Math.hypot(containerPt.x - hTo.x, containerPt.y - hTo.y) < epHitRadius) {
            return {
              nodeId: selLink.toNode,
              linkId: null,
              customerId: null,
              endpointHandle: { linkId: selLink.id, end: 'to' as const },
            };
          }
        }
      }
    }

    const cursorLL = map.containerPointToLatLng(containerPt);
    const bounds = map.getBounds();
    const size = map.getSize();
    const tolFactor = isTouchModeRef.current ? 42 : 28;
    const latTol = ((bounds.getNorth() - bounds.getSouth()) / Math.max(1, size.y)) * tolFactor;
    const lngTol = ((bounds.getEast() - bounds.getWest()) / Math.max(1, size.x)) * tolFactor;

    let bestNode: string | null = null;
    let bestNodeDist = isTouchModeRef.current ? 28 : 16;
    const hitNodes = spatialIndexRef.current.queryNodes(
      cursorLL.lat - latTol,
      cursorLL.lng - lngTol,
      cursorLL.lat + latTol,
      cursorLL.lng + lngTol
    );
    for (let i = 0; i < hitNodes.length; i++) {
      const node = hitNodes[i];
      const p = map.latLngToContainerPoint([node.lat, node.lng]);
      const d = Math.hypot(containerPt.x - p.x, containerPt.y - p.y);
      if (d < bestNodeDist) {
        bestNodeDist = d;
        bestNode = node.id;
      }
    }
    if (bestNode) return { nodeId: bestNode, linkId: null, customerId: null, endpointHandle: null };

    if (propsRef.current.showCustomerPoints) {
      let bestCp: string | null = null;
      let bestCpDist = isTouchModeRef.current ? 24 : 13;
      const hitCps = spatialIndexRef.current.queryCustomers(
        cursorLL.lat - latTol,
        cursorLL.lng - lngTol,
        cursorLL.lat + latTol,
        cursorLL.lng + lngTol
      );
      for (let i = 0; i < hitCps.length; i++) {
        const cp = hitCps[i];
        const p = map.latLngToContainerPoint([cp.lat, cp.lng]);
        const d = Math.hypot(containerPt.x - p.x, containerPt.y - p.y);
        if (d < bestCpDist) {
          bestCpDist = d;
          bestCp = cp.id;
        }
      }
      if (bestCp) return { nodeId: null, linkId: null, customerId: bestCp, endpointHandle: null };
    }

    let bestLink: string | null = null;
    let bestLinkDist = isTouchModeRef.current ? 22 : 11;
    const hitLinks = spatialIndexRef.current.queryLinks(
      cursorLL.lat - latTol,
      cursorLL.lng - lngTol,
      cursorLL.lat + latTol,
      cursorLL.lng + lngTol
    );
    for (let li = 0; li < hitLinks.length; li++) {
      const link = hitLinks[li];
      const n1 = net.nodes[link.fromNode];
      const n2 = net.nodes[link.toNode];
      if (!n1 || !n2) continue;

      const pts =
        link.vertices.length === 0
          ? [map.latLngToContainerPoint([n1.lat, n1.lng]), map.latLngToContainerPoint([n2.lat, n2.lng])]
          : [
              map.latLngToContainerPoint([n1.lat, n1.lng]),
              ...link.vertices.map((v) => map.latLngToContainerPoint([v.lat, v.lng])),
              map.latLngToContainerPoint([n2.lat, n2.lng]),
            ];
      for (let i = 0; i < pts.length - 1; i++) {
        const d = pointToSegmentDistance(
          containerPt.x,
          containerPt.y,
          pts[i].x,
          pts[i].y,
          pts[i + 1].x,
          pts[i + 1].y
        );
        if (d < bestLinkDist) {
          bestLinkDist = d;
          bestLink = link.id;
        }
      }
    }
    return { nodeId: null, linkId: bestLink, customerId: null, endpointHandle: null };
  }, []);

  const findVertexHandleAt = useCallback((containerPt: L.Point, linkId: string): number | null => {
    const map = mapRef.current;
    if (!map) return null;
    const link = propsRef.current.network.links[linkId];
    if (!link || link.vertices.length === 0) return null;
    let bestIdx: number | null = null;
    let bestDist = isTouchModeRef.current ? 22 : 11;
    for (let i = 0; i < link.vertices.length; i++) {
      const v = link.vertices[i];
      const p = map.latLngToContainerPoint([v.lat, v.lng]);
      const d = Math.hypot(containerPt.x - p.x, containerPt.y - p.y);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    return bestIdx;
  }, []);

  const findPipeSnapAt = useCallback(
    (
      containerPt: L.Point,
      cursorLatLng: LatLngPoint,
      maxScreenDistPx = 18,
      excludeNodeId?: string
    ) => {
      const map = mapRef.current;
      if (!map) return null;
      const effectiveMaxDist = maxScreenDistPx + (isTouchModeRef.current ? 8 : 0);
      const net = propsRef.current.network;
      const activeProfileSet = new Set(propsRef.current.activeElevationProfileLinkIds ?? []);
      const bounds = map.getBounds();
      const size = map.getSize();
      const pxPad = effectiveMaxDist + 14;
      const latTol = ((bounds.getNorth() - bounds.getSouth()) / Math.max(1, size.y)) * pxPad;
      const lngTol = ((bounds.getEast() - bounds.getWest()) / Math.max(1, size.x)) * pxPad;

      let bestPipeId: string | null = null;
      let bestScore = Infinity;
      let bestProjLatLng: LatLngPoint | null = null;

      const snapCandidates = spatialIndexRef.current.queryLinks(
        cursorLatLng.lat - latTol,
        cursorLatLng.lng - lngTol,
        cursorLatLng.lat + latTol,
        cursorLatLng.lng + lngTol
      );
      for (let li = 0; li < snapCandidates.length; li++) {
        const link = snapCandidates[li];
        if (link.type !== 'pipe') continue;
        if (excludeNodeId && (link.fromNode === excludeNodeId || link.toNode === excludeNodeId)) {
          continue;
        }
        const n1 = net.nodes[link.fromNode];
        const n2 = net.nodes[link.toNode];
        if (!n1 || !n2) continue;

        const geoPts: LatLngPoint[] = [
          { lat: n1.lat, lng: n1.lng },
          ...link.vertices,
          { lat: n2.lat, lng: n2.lng },
        ];
        const screenPts = geoPts.map((pt) => map.latLngToContainerPoint([pt.lat, pt.lng]));
        let minSegD = Infinity;
        for (let i = 0; i < screenPts.length - 1; i++) {
          const d = pointToSegmentDistance(
            containerPt.x,
            containerPt.y,
            screenPts[i].x,
            screenPts[i].y,
            screenPts[i + 1].x,
            screenPts[i + 1].y
          );
          if (d < minSegD) minSegD = d;
        }
        if (minSegD < maxScreenDistPx) {
          // Slightly favor pipes currently displayed in the active Elevation Profile
          const score = activeProfileSet.has(link.id) ? minSegD * 0.65 : minSegD;
          if (score < bestScore) {
            const proj = projectLatLngToPolyline(cursorLatLng, geoPts);
            if (proj) {
              bestScore = score;
              bestPipeId = link.id;
              bestProjLatLng = proj.projLatLng;
            }
          }
        }
      }
      if (!bestPipeId || !bestProjLatLng) return null;
      return { linkId: bestPipeId, projLatLng: bestProjLatLng };
    },
    []
  );

  useEffect(() => {
    if (!mapDivRef.current || mapRef.current) return;

    const map = L.map(mapDivRef.current, {
      center: [-2.5, 118.0],
      zoom: 5,
      minZoom: 3,
      maxZoom: 24,
      zoomControl: false,
      preferCanvas: true,
      fadeAnimation: false,
      zoomAnimationThreshold: 3,
      zoomSnap: 0.25,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 80,
      wheelDebounceTime: 60,
    });
    map.fitBounds(INDONESIA_FULL_BOUNDS, { padding: [20, 20] });
    mapRef.current = map;

    const scheduleCanvasRedraw = () => {
      if (scheduledDrawRafRef.current) return;
      scheduledDrawRafRef.current = requestAnimationFrame(() => {
        scheduledDrawRafRef.current = 0;
        if (!isZoomAnimatingRef.current) drawCanvas();
      });
    };

    const handleZoomAnim = (ev: L.ZoomAnimEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (isZoomAnimatingRef.current) {
        isZoomAnimatingRef.current = false;
        canvas.style.transition = 'none';
        canvas.style.transform = '';
      }
      const curZoom = map.getZoom();
      if (ev.zoom === curZoom && ev.center.equals(map.getCenter())) return;

      const scale = map.getZoomScale(ev.zoom, curZoom);
      // Guard against multi-level zoom jumps creating giant GPU compositor bitmaps ("Aw, Snap!" OOM)
      if (
        !Number.isFinite(scale) ||
        Math.abs(ev.zoom - curZoom) > 3.5 ||
        scale > 8 ||
        scale < 0.125
      ) {
        isZoomAnimatingRef.current = true;
        canvas.style.transition = 'none';
        canvas.style.transform = '';
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
        if (zoomAnimTimerRef.current !== null) window.clearTimeout(zoomAnimTimerRef.current);
        zoomAnimTimerRef.current = window.setTimeout(() => {
          handleZoomFinish();
        }, 360);
        return;
      }

      const centerPt = map.latLngToContainerPoint(ev.center);
      const viewHalf = map.getSize().divideBy(2);
      const offsetX = viewHalf.x - centerPt.x * scale;
      const offsetY = viewHalf.y - centerPt.y * scale;

      isZoomAnimatingRef.current = true;
      canvas.style.transformOrigin = '0 0';
      void canvas.offsetWidth;
      canvas.style.transition = ev.noUpdate
        ? 'none'
        : 'transform 0.25s cubic-bezier(0, 0, 0.25, 1)';
      canvas.style.transform = `translate3d(${offsetX}px, ${offsetY}px, 0) scale(${scale})`;

      if (zoomAnimTimerRef.current !== null) window.clearTimeout(zoomAnimTimerRef.current);
      zoomAnimTimerRef.current = window.setTimeout(() => {
        if (isZoomAnimatingRef.current) {
          isZoomAnimatingRef.current = false;
          if (canvasRef.current) {
            canvasRef.current.style.transition = 'none';
            canvasRef.current.style.transform = '';
          }
          drawCanvas();
        }
      }, 340);
    };

    const handleZoomFinish = () => {
      if (zoomAnimTimerRef.current !== null) {
        window.clearTimeout(zoomAnimTimerRef.current);
        zoomAnimTimerRef.current = null;
      }
      isZoomAnimatingRef.current = false;
      const canvas = canvasRef.current;
      if (canvas) {
        canvas.style.transition = 'none';
        canvas.style.transform = '';
      }
      drawCanvas();
    };

    const emitViewport = () => {
      const c = map.getCenter();
      const z = Number(map.getZoom().toFixed(2));
      setCurrentZoom((prev) => (prev === z ? prev : z));
      const centerObj = { lat: Number(c.lat.toFixed(6)), lng: Number(c.lng.toFixed(6)) };
      mapCenterPosRef.current = centerObj;
      if (!hoverPosRef.current) {
        cursorListenerRef.current?.(centerObj);
      }
      propsRef.current.onViewportChange?.({
        lat: centerObj.lat,
        lng: centerObj.lng,
        zoom: z,
      });
    };

    const syncRender = () => {
      if (!isZoomAnimatingRef.current) scheduleCanvasRedraw();
    };
    map.on('zoomanim', handleZoomAnim);
    map.on('zoomend', handleZoomFinish);
    map.on('zoomend', emitViewport);
    map.on('viewreset', handleZoomFinish);
    map.on('move', syncRender);
    map.on('zoom', syncRender);
    map.on('moveend', () => {
      syncRender();
      emitViewport();
    });
    map.on('resize', syncRender);
    emitViewport();

    const updateHoverSnap = (nextId: string | null) => {
      if (hoverSnapNodeIdRef.current !== nextId) {
        hoverSnapNodeIdRef.current = nextId;
        setHoverSnapNodeId(nextId);
      }
    };

    const updatePipeSnapPreview = (
      next: { linkId: string; latLng: LatLngPoint; elevM: number | null } | null
    ) => {
      const prev = pipeSnapPreviewRef.current;
      if (
        prev === null &&
        next === null
      ) {
        return;
      }
      if (
        prev &&
        next &&
        prev.linkId === next.linkId &&
        Math.abs(prev.latLng.lat - next.latLng.lat) < 1e-6 &&
        Math.abs(prev.latLng.lng - next.latLng.lng) < 1e-6 &&
        prev.elevM === next.elevM
      ) {
        return;
      }
      pipeSnapPreviewRef.current = next;
      setPipeSnapPreview(next);
    };

    const emitCursorThrottled = (ll: LatLngPoint) => {
      const now = performance.now();
      if (now - lastCursorEmitTsRef.current >= 95) {
        lastCursorEmitTsRef.current = now;
        if (cursorEmitTimerRef.current !== null) {
          window.clearTimeout(cursorEmitTimerRef.current);
          cursorEmitTimerRef.current = null;
        }
        cursorListenerRef.current?.(ll);
      } else if (cursorEmitTimerRef.current === null) {
        cursorEmitTimerRef.current = window.setTimeout(() => {
          cursorEmitTimerRef.current = null;
          lastCursorEmitTsRef.current = performance.now();
          if (hoverPosRef.current) {
            cursorListenerRef.current?.(hoverPosRef.current);
          }
        }, 95);
      }
    };

    const handleDragMove = (containerPoint: L.Point, ll: LatLngPoint): boolean => {
      if (marqueeStartRef.current) {
        setMarqueeRect({
          x1: marqueeStartRef.current.x,
          y1: marqueeStartRef.current.y,
          x2: containerPoint.x,
          y2: containerPoint.y,
        });
        return true;
      }

      if (freehandActiveRef.current) {
        freehandPointsRef.current.push({ x: containerPoint.x, y: containerPoint.y });
        setFreehandPoints([...freehandPointsRef.current]);
        return true;
      }

      if (draggingEndpointRef.current) {
        const ep = draggingEndpointRef.current;
        setDragEndpointState({ linkId: ep.linkId, end: ep.end, lat: ll.lat, lng: ll.lng });
        updateHoverSnap(findNearestNodeAt(containerPoint, ll));
        return true;
      }

      const draggingV = draggingVertexRef.current;
      if (draggingV) {
        const distPx = Math.hypot(
          containerPoint.x - draggingV.startPtX,
          containerPoint.y - draggingV.startPtY
        );
        if (!draggingV.moved && distPx < (isTouchModeRef.current ? 5 : 2)) {
          return true;
        }
        draggingV.moved = true;
        draggingV.currentLat = ll.lat;
        draggingV.currentLng = ll.lng;
        scheduleCanvasRedraw();
        return true;
      }

      const dragging = draggingNodeRef.current;
      if (dragging) {
        const distFromStartPx = Math.hypot(
          containerPoint.x - dragging.startPtX,
          containerPoint.y - dragging.startPtY
        );
        if (!dragging.moved && distFromStartPx < (isTouchModeRef.current ? 6 : 3)) {
          return true;
        }
        dragging.moved = true;

        const net = propsRef.current.network;
        const nearNodeId = findNearestNodeAt(containerPoint, ll, dragging.id);
        if (nearNodeId && net.nodes[nearNodeId]) {
          const tn = net.nodes[nearNodeId];
          dragging.snapTarget = { kind: 'node', nodeId: nearNodeId, lat: tn.lat, lng: tn.lng };
          dragging.currentLat = tn.lat;
          dragging.currentLng = tn.lng;
        } else {
          const pipeSnap = findPipeSnapAt(containerPoint, ll, 18, dragging.id);
          if (pipeSnap) {
            dragging.snapTarget = {
              kind: 'pipe',
              linkId: pipeSnap.linkId,
              lat: pipeSnap.projLatLng.lat,
              lng: pipeSnap.projLatLng.lng,
            };
            dragging.currentLat = pipeSnap.projLatLng.lat;
            dragging.currentLng = pipeSnap.projLatLng.lng;
          } else {
            dragging.snapTarget = null;
            dragging.currentLat = ll.lat;
            dragging.currentLng = ll.lng;
          }
        }
        scheduleCanvasRedraw();
        return true;
      }

      return false;
    };

    const startDragAt = (containerPoint: L.Point, ll: LatLngPoint, shiftKey: boolean): boolean => {
      const {
        activeTool: tool,
        areaSelectionMode: aMode,
        linkEditMode: editMode,
        vertexToolMode: vMode,
        network: net,
      } = propsRef.current;

      if (editMode?.kind === 'vertices') {
        const targetLink = net.links[editMode.linkId];
        if (!targetLink) return false;
        const vIdx = findVertexHandleAt(containerPoint, editMode.linkId);
        if (vIdx !== null && vMode === 'move') {
          const vert = targetLink.vertices[vIdx];
          if (vert) {
            map.dragging.disable();
            draggingVertexRef.current = {
              linkId: editMode.linkId,
              vertexIndex: vIdx,
              startPtX: containerPoint.x,
              startPtY: containerPoint.y,
              currentLat: vert.lat,
              currentLng: vert.lng,
              moved: false,
            };
            setSelectedVertexIdx(vIdx);
            return true;
          }
        }
        return false;
      }
      if (editMode) return false;

      if (tool === 'select-area') {
        if (aMode === 'rectangle') {
          map.dragging.disable();
          marqueeStartRef.current = { x: containerPoint.x, y: containerPoint.y };
          setMarqueeRect({
            x1: containerPoint.x,
            y1: containerPoint.y,
            x2: containerPoint.x,
            y2: containerPoint.y,
          });
          return true;
        }
        if (aMode === 'freehand') {
          map.dragging.disable();
          freehandActiveRef.current = true;
          freehandPointsRef.current = [{ x: containerPoint.x, y: containerPoint.y }];
          setFreehandPoints([...freehandPointsRef.current]);
          return true;
        }
      }

      if (tool === 'select') {
        const hit = findHitAt(containerPoint);
        // Dragging endpoint handle (inset cyan dot on selected link) reconnects endpoint
        if (hit.endpointHandle) {
          map.dragging.disable();
          draggingEndpointRef.current = hit.endpointHandle;
          setDragEndpointState({
            ...hit.endpointHandle,
            lat: ll.lat,
            lng: ll.lng,
          });
          return true;
        }
        const multiActive = shiftKey || touchMultiSelectRef.current;
        if (hit.nodeId && !multiActive) {
          const hitNode = propsRef.current.network.nodes[hit.nodeId];
          if (hitNode) {
            map.dragging.disable();
            draggingNodeRef.current = {
              id: hit.nodeId,
              startLat: hitNode.lat,
              startLng: hitNode.lng,
              startPtX: containerPoint.x,
              startPtY: containerPoint.y,
              currentLat: hitNode.lat,
              currentLng: hitNode.lng,
              moved: false,
              snapTarget: null,
            };
            propsRef.current.onSelectAssets([{ kind: 'node', id: hit.nodeId }]);
            return true;
          }
        }
      }
      return false;
    };

    const commitDragAt = (containerPoint: L.Point): boolean => {
      if (marqueeStartRef.current) {
        const start = marqueeStartRef.current;
        marqueeStartRef.current = null;
        map.dragging.enable();
        const xMin = Math.min(start.x, containerPoint.x);
        const xMax = Math.max(start.x, containerPoint.x);
        const yMin = Math.min(start.y, containerPoint.y);
        const yMax = Math.max(start.y, containerPoint.y);
        setMarqueeRect(null);

        if (xMax - xMin > 6 || yMax - yMin > 6) {
          suppressClickUntilRef.current = performance.now() + 280;
          selectInsideScreenPolygon([
            { x: xMin, y: yMin },
            { x: xMax, y: yMin },
            { x: xMax, y: yMax },
            { x: xMin, y: yMax },
          ]);
        }
        return true;
      }

      if (freehandActiveRef.current) {
        freehandActiveRef.current = false;
        map.dragging.enable();
        const poly = freehandPointsRef.current;
        freehandPointsRef.current = [];
        setFreehandPoints([]);
        if (poly.length >= 4) {
          suppressClickUntilRef.current = performance.now() + 280;
          selectInsideScreenPolygon(poly);
        }
        return true;
      }

      if (draggingEndpointRef.current) {
        const ep = draggingEndpointRef.current;
        draggingEndpointRef.current = null;
        setDragEndpointState(null);
        map.dragging.enable();
        suppressClickUntilRef.current = performance.now() + 280;
        const hit = findHitAt(containerPoint);
        const link = propsRef.current.network.links[ep.linkId];
        if (link && hit.nodeId) {
          const nextFrom = ep.end === 'from' ? hit.nodeId : link.fromNode;
          const nextTo = ep.end === 'to' ? hit.nodeId : link.toNode;
          if (nextFrom !== nextTo) {
            propsRef.current.onReconnectLinkEndpoints(ep.linkId, nextFrom, nextTo);
          }
        }
        return true;
      }

      if (draggingVertexRef.current) {
        const finishedV = draggingVertexRef.current;
        draggingVertexRef.current = null;
        map.dragging.enable();
        if (finishedV.moved) {
          suppressClickUntilRef.current = performance.now() + 280;
          propsRef.current.onMovePipeVertex?.(finishedV.linkId, finishedV.vertexIndex, {
            lat: finishedV.currentLat,
            lng: finishedV.currentLng,
          });
        }
        scheduleCanvasRedraw();
        return true;
      }

      if (draggingNodeRef.current) {
        const finished = draggingNodeRef.current;
        draggingNodeRef.current = null;
        map.dragging.enable();
        if (finished.moved) {
          suppressClickUntilRef.current = performance.now() + 280;
          if (finished.snapTarget?.kind === 'pipe' && propsRef.current.onSnapNodeToPipe) {
            propsRef.current.onSnapNodeToPipe(
              finished.id,
              finished.snapTarget.linkId,
              finished.snapTarget.lat,
              finished.snapTarget.lng
            );
          } else if (finished.snapTarget?.kind === 'node' && propsRef.current.onMergeNodes) {
            propsRef.current.onMergeNodes(finished.id, finished.snapTarget.nodeId);
          } else {
            propsRef.current.onMoveNode(finished.id, finished.currentLat, finished.currentLng);
          }
        }
        scheduleCanvasRedraw();
        return true;
      }

      return false;
    };

    const cancelActiveDrags = () => {
      let cancelled = false;
      if (marqueeStartRef.current) {
        marqueeStartRef.current = null;
        setMarqueeRect(null);
        cancelled = true;
      }
      if (freehandActiveRef.current) {
        freehandActiveRef.current = false;
        freehandPointsRef.current = [];
        setFreehandPoints([]);
        cancelled = true;
      }
      if (draggingEndpointRef.current) {
        draggingEndpointRef.current = null;
        setDragEndpointState(null);
        cancelled = true;
      }
      if (draggingVertexRef.current) {
        draggingVertexRef.current = null;
        cancelled = true;
      }
      if (draggingNodeRef.current) {
        draggingNodeRef.current = null;
        cancelled = true;
      }
      if (cancelled) {
        map.dragging.enable();
        scheduleCanvasRedraw();
      }
    };

    const openContextAt = (containerPoint: L.Point, ll: LatLngPoint): boolean => {
      const curEdit = propsRef.current.linkEditMode;
      const net = propsRef.current.network;
      if (curEdit?.kind === 'vertices' && net.links[curEdit.linkId]) {
        const vIdx = findVertexHandleAt(containerPoint, curEdit.linkId);
        const snap = findPipeSnapAt(containerPoint, ll, 18);
        const hit = findHitAt(containerPoint);
        const hitsEditedPipe =
          vIdx !== null ||
          hit.linkId === curEdit.linkId ||
          snap?.linkId === curEdit.linkId;
        if (hitsEditedPipe) {
          setPipeContextMenu(null);
          setMapContextMenu(null);
          if (vIdx !== null) {
            setSelectedVertexIdx(vIdx);
          }
          const boxRect = containerRef.current?.getBoundingClientRect();
          const maxX = boxRect ? Math.max(12, boxRect.width - 196) : containerPoint.x;
          const maxY = boxRect ? Math.max(12, boxRect.height - 156) : containerPoint.y;
          setVertexContextMenu({
            linkId: curEdit.linkId,
            x: Math.min(Math.max(8, containerPoint.x + 4), maxX),
            y: Math.min(Math.max(8, containerPoint.y + 4), maxY),
            latLng: ll,
            vertexIndex: vIdx,
          });
          return true;
        }
      }

      setVertexContextMenu(null);
      const hit = findHitAt(containerPoint);
      let targetPipeId: string | null =
        !hit.nodeId && !hit.customerId && hit.linkId && net.links[hit.linkId]?.type === 'pipe'
          ? hit.linkId
          : null;
      if (!targetPipeId && !hit.nodeId && !hit.customerId) {
        const snap = findPipeSnapAt(containerPoint, ll, 16);
        if (snap) targetPipeId = snap.linkId;
      }

      if (!targetPipeId) {
        setPipeContextMenu(null);
        const boxRect = containerRef.current?.getBoundingClientRect();
        const menuW = 248;
        const menuH = 148;
        const maxX = boxRect ? Math.max(8, boxRect.width - menuW - 8) : containerPoint.x;
        const maxY = boxRect ? Math.max(8, boxRect.height - menuH - 8) : containerPoint.y;
        setMapContextMenu({
          lat: ll.lat,
          lng: ll.lng,
          x: Math.min(Math.max(8, containerPoint.x + 4), maxX),
          y: Math.min(Math.max(8, containerPoint.y + 4), maxY),
        });
        return true;
      }

      setMapContextMenu(null);
      const boxRect = containerRef.current?.getBoundingClientRect();
      const maxX = boxRect ? Math.max(12, boxRect.width - 236) : containerPoint.x;
      const maxY = boxRect ? Math.max(12, boxRect.height - 175) : containerPoint.y;
      setPipeContextMenu({
        linkId: targetPipeId,
        x: Math.min(Math.max(8, containerPoint.x + 4), maxX),
        y: Math.min(Math.max(8, containerPoint.y + 4), maxY),
      });
      return true;
    };

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      const ll = { lat: e.latlng.lat, lng: e.latlng.lng };
      hoverPosRef.current = ll;
      lastPointerMoveAtRef.current = performance.now();
      emitCursorThrottled(ll);
      propsRef.current.onMapCursorMoveLatLng?.(ll.lat, ll.lng);

      if (handleDragMove(e.containerPoint, ll)) {
        return;
      }

      const pCur = propsRef.current;
      if (
        pCur.draftLinkStart ||
        pCur.connectingCustomerId ||
        pCur.linkEditMode?.kind === 'redraw' ||
        (pCur.activeTool === 'select-area' &&
          pCur.areaSelectionMode === 'polygon' &&
          pCur.areaPolyPoints.length > 0)
      ) {
        scheduleCanvasRedraw();
      }

      // Coalesce hover hit-testing to at most 1 lightweight pass per animation frame
      pendingHoverRef.current = {
        containerPoint: e.containerPoint,
        latLng: ll,
        shiftKey:
          Boolean(e.originalEvent?.shiftKey) ||
          (pCur.connectingCustomerId ? touchConnectToNodeRef.current : touchBypassSplitRef.current),
      };
      if (!hoverHitRafRef.current) {
        hoverHitRafRef.current = requestAnimationFrame(() => {
          hoverHitRafRef.current = 0;
          const pending = pendingHoverRef.current;
          if (!pending) return;
          pendingHoverRef.current = null;

          const cur = propsRef.current;
          const tool = cur.activeTool;
          if (cur.connectingCustomerId) {
            if (pending.shiftKey) {
              const nearNode = findNearestNodeAt(pending.containerPoint, pending.latLng);
              updateHoverSnap(nearNode);
              updatePipeSnapPreview(null);
            } else {
              const snap = findPipeSnapAt(pending.containerPoint, pending.latLng, 22);
              updateHoverSnap(null);
              updatePipeSnapPreview(
                snap ? { linkId: snap.linkId, latLng: snap.projLatLng, elevM: null } : null
              );
            }
          } else if (tool === 'pipe' || tool === 'pump' || tool === 'valve') {
            const nearNode = findNearestNodeAt(pending.containerPoint, pending.latLng);
            updateHoverSnap(nearNode);
            if (!nearNode && !pending.shiftKey) {
              const snap = findPipeSnapAt(pending.containerPoint, pending.latLng, 16);
              updatePipeSnapPreview(
                snap ? { linkId: snap.linkId, latLng: snap.projLatLng, elevM: null } : null
              );
            } else {
              updatePipeSnapPreview(null);
            }
          } else if (tool === 'select' || cur.linkEditMode !== null) {
            const nearNode = findNearestNodeAt(pending.containerPoint, pending.latLng);
            updateHoverSnap(nearNode);
            updatePipeSnapPreview(null);
          } else if (tool === 'junction' || tool === 'reservoir' || tool === 'tank') {
            const nearNode = findNearestNodeAt(pending.containerPoint, pending.latLng);
            if (!nearNode && !pending.shiftKey) {
              const snap = findPipeSnapAt(pending.containerPoint, pending.latLng, 18);
              if (snap) {
                const elevRes = sampleActiveDemElevationMeters(
                  snap.projLatLng,
                  cur.elevationSource,
                  cur.datumOffsetM,
                  cur.userDem
                );
                updatePipeSnapPreview({
                  linkId: snap.linkId,
                  latLng: snap.projLatLng,
                  elevM: elevRes.elevationM,
                });
              } else {
                updatePipeSnapPreview(null);
              }
            } else {
              updatePipeSnapPreview(null);
            }
            updateHoverSnap(nearNode);
          } else {
            updateHoverSnap(null);
            updatePipeSnapPreview(null);
          }
        });
      }
    });

    map.on('contextmenu', (e: L.LeafletMouseEvent) => {
      if (openContextAt(e.containerPoint, { lat: e.latlng.lat, lng: e.latlng.lng })) {
        e.originalEvent.preventDefault();
        e.originalEvent.stopPropagation();
      }
    });

    map.on('movestart zoomstart', () => {
      setPipeContextMenu(null);
      setVertexContextMenu(null);
      setMapContextMenu(null);
    });

    map.on('mousedown', (e: L.LeafletMouseEvent) => {
      setPipeContextMenu(null);
      setVertexContextMenu(null);
      setMapContextMenu(null);
      if (propsRef.current.linkEditMode?.kind === 'vertices' && e.originalEvent.button === 2) {
        return;
      }
      startDragAt(
        e.containerPoint,
        { lat: e.latlng.lat, lng: e.latlng.lng },
        Boolean(e.originalEvent.shiftKey)
      );
    });

    map.on('mouseup', (e: L.LeafletMouseEvent) => {
      commitDragAt(e.containerPoint);
    });

    // Native touch gestures (single-finger drag & long-press context menu; 2-finger pinch-zoom preserved)
    const mapContainerEl = map.getContainer();
    let longPressTimer: number | null = null;
    let touchStartPt: L.Point | null = null;
    let touchLastPt: L.Point | null = null;

    const clearLongPress = () => {
      if (longPressTimer !== null) {
        window.clearTimeout(longPressTimer);
        longPressTimer = null;
      }
    };

    const touchToMapPoint = (touch: Touch) => {
      const rect = mapContainerEl.getBoundingClientRect();
      const pt = L.point(touch.clientX - rect.left, touch.clientY - rect.top);
      const latlng = map.containerPointToLatLng(pt);
      return { pt, ll: { lat: latlng.lat, lng: latlng.lng } };
    };

    const onContainerTouchStart = (ev: TouchEvent) => {
      clearLongPress();
      // Multi-touch (pinch-zoom / 2-finger pan): immediately abort any single-finger drag
      if (ev.touches.length >= 2) {
        cancelActiveDrags();
        touchStartPt = null;
        touchLastPt = null;
        return;
      }
      if (ev.touches.length !== 1) return;

      const targetEl = ev.target as HTMLElement | null;
      if (
        targetEl &&
        (targetEl.closest('[role="menu"]') || targetEl.closest('.indopanet-hud'))
      ) {
        return;
      }

      const { pt, ll } = touchToMapPoint(ev.touches[0]);
      touchStartPt = pt;
      touchLastPt = pt;
      hoverPosRef.current = ll;
      lastPointerMoveAtRef.current = performance.now();

      const startedDrag = startDragAt(pt, ll, false);
      if (startedDrag) {
        ev.stopPropagation();
      }

      // Long-press (~500ms stationary touch) opens pipe or vertex context menu without a mouse
      if (
        !marqueeStartRef.current &&
        !freehandActiveRef.current &&
        !draggingEndpointRef.current
      ) {
        longPressTimer = window.setTimeout(() => {
          longPressTimer = null;
          if (!touchStartPt) return;
          const activeDragMoved =
            Boolean(draggingNodeRef.current?.moved) ||
            Boolean(draggingVertexRef.current?.moved);
          if (activeDragMoved) return;
          cancelActiveDrags();
          const curLl = map.containerPointToLatLng(touchStartPt);
          const opened = openContextAt(touchStartPt, { lat: curLl.lat, lng: curLl.lng });
          if (opened) {
            suppressClickUntilRef.current = performance.now() + 450;
            try {
              navigator.vibrate?.(12);
            } catch {
              // Ignore unsupported vibrate
            }
          }
        }, 500);
      }
    };

    const onContainerTouchMove = (ev: TouchEvent) => {
      if (ev.touches.length >= 2) {
        clearLongPress();
        cancelActiveDrags();
        touchStartPt = null;
        touchLastPt = null;
        return;
      }
      if (ev.touches.length !== 1) return;

      const { pt, ll } = touchToMapPoint(ev.touches[0]);
      touchLastPt = pt;
      hoverPosRef.current = ll;
      lastPointerMoveAtRef.current = performance.now();

      if (touchStartPt && Math.hypot(pt.x - touchStartPt.x, pt.y - touchStartPt.y) > 10) {
        clearLongPress();
      }

      if (handleDragMove(pt, ll)) {
        if (ev.cancelable) ev.preventDefault();
        ev.stopPropagation();
      }
    };

    const onContainerTouchEnd = (ev: TouchEvent) => {
      clearLongPress();
      if (ev.touches.length > 0) return;
      const endTouch = ev.changedTouches[0];
      const endPt = endTouch ? touchToMapPoint(endTouch).pt : touchLastPt;
      touchStartPt = null;
      touchLastPt = null;
      if (endPt) {
        commitDragAt(endPt);
      } else {
        cancelActiveDrags();
      }
    };

    const onContainerTouchCancel = () => {
      clearLongPress();
      touchStartPt = null;
      touchLastPt = null;
      cancelActiveDrags();
    };

    mapContainerEl.addEventListener('touchstart', onContainerTouchStart, { passive: true });
    mapContainerEl.addEventListener('touchmove', onContainerTouchMove, { passive: false });
    mapContainerEl.addEventListener('touchend', onContainerTouchEnd, { passive: true });
    mapContainerEl.addEventListener('touchcancel', onContainerTouchCancel, { passive: true });

    map.on('dblclick', (e: L.LeafletMouseEvent) => {
      const {
        network: net,
        activeTool: tool,
        areaSelectionMode: aMode,
        areaPolyPoints: polyPts,
        draftLinkStart: startId,
        draftVertices: verts,
        onCreateNode: createN,
        onAutoSplitPipe: autoSplit,
        onCreateLink: createL,
      } = propsRef.current;

      if (tool === 'select-area' && aMode === 'polygon' && polyPts.length >= 3) {
        const screenPoly = polyPts.map((pt) => map.latLngToContainerPoint([pt.lat, pt.lng]));
        setAreaPolyPoints([]);
        selectInsideScreenPolygon(screenPoly);
        return;
      }

      if ((tool === 'pipe' || tool === 'pump' || tool === 'valve') && startId) {
        L.DomEvent.stopPropagation(e);
        const hit = findHitAt(e.containerPoint);
        const bypassSplit = Boolean(e.originalEvent.shiftKey) || touchBypassSplitRef.current;
        const clickPt = { lat: e.latlng.lat, lng: e.latlng.lng };
        let targetNodeId: string | null = hit.nodeId && hit.nodeId !== startId ? hit.nodeId : null;

        if (!targetNodeId && !bypassSplit) {
          const pipeSnap = findPipeSnapAt(e.containerPoint, clickPt, 16);
          const candidatePipeId =
            pipeSnap?.linkId ?? (hit.linkId && net.links[hit.linkId]?.type === 'pipe' ? hit.linkId : null);
          if (candidatePipeId) {
            const splitJ = autoSplit(candidatePipeId, pipeSnap?.projLatLng ?? clickPt, true);
            if (splitJ && splitJ !== startId) targetNodeId = splitJ;
          }
        }

        if (!targetNodeId) {
          const autoEndId = createN('junction', clickPt.lat, clickPt.lng, {
            select: false,
            silent: true,
          });
          if (autoEndId && autoEndId !== startId) targetNodeId = autoEndId;
        }

        if (targetNodeId) {
          // Strip trailing vertex added by the first click of this double-click
          const cleanVerts = [...verts];
          while (cleanVerts.length > 0) {
            const last = cleanVerts[cleanVerts.length - 1];
            if (Math.hypot(last.lat - clickPt.lat, last.lng - clickPt.lng) < 2e-5) {
              cleanVerts.pop();
            } else {
              break;
            }
          }
          createL(tool, startId, targetNodeId, cleanVerts);
        }
        setDraftLinkStart(null);
        setDraftVertices([]);
        updatePipeSnapPreview(null);
      }
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (performance.now() < suppressClickUntilRef.current) return;
      const {
        lang: curLang,
        network: net,
        activeTool: tool,
        areaSelectionMode: aMode,
        areaPolyPoints: polyPts,
        traceMode: tMode,
        selectedAssets: curSel,
        draftLinkStart: startId,
        draftVertices: verts,
        linkEditMode: editMode,
        connectingCustomerId: connCpId,
        onConnectCustomerTarget: connectCpFn,
        onUpdateLinkEditMode: setEditMode,
        onCreateNode: createN,
        onAutoSplitPipe: autoSplit,
        onCreateCustomerPoint: createCp,
        onCreateLink: createL,
        onReconnectLinkEndpoints: reconnectFn,
        onRedrawLinkGeometry: redrawFn,
        onSelectAssets: selectList,
        onTraceFromAsset: traceFn,
        onStatusToast: toast,
        spatialComments: curComments,
        onSelectSpatialComment: selectCommentFn,
      } = propsRef.current;

      // Priority -1: Spatial Comment Pin Click (when in select tool mode)
      if (tool === 'select' && !connCpId && selectCommentFn && curComments && curComments.length > 0) {
        const pins = curComments
          .filter((cm) => Number.isFinite(cm.lat) && Number.isFinite(cm.lng))
          .map((cm) => {
            const pt = map.latLngToContainerPoint([cm.lat, cm.lng]);
            return { id: cm.id, x: pt.x, y: pt.y };
          });
        const hitCommentId = hitTestSpatialCommentPin(e.containerPoint.x, e.containerPoint.y, pins, 14);
        if (hitCommentId) {
          selectCommentFn(hitCommentId);
          return;
        }
      }

      // Priority 0: Interactive Customer Point Connect Mode
      if (connCpId) {
        const clickPt = { lat: e.latlng.lat, lng: e.latlng.lng };
        const connectNodeMode = Boolean(e.originalEvent.shiftKey) || touchConnectToNodeRef.current;
        if (connectNodeMode) {
          const nearNode = findNearestNodeAt(e.containerPoint, clickPt);
          if (nearNode) {
            connectCpFn?.(connCpId, { kind: 'node', nodeId: nearNode });
            updateHoverSnap(null);
            updatePipeSnapPreview(null);
          } else {
            toast(
              curLang === 'en'
                ? isTouchModeRef.current
                  ? 'Tap a node while "Connect to Node" is active.'
                  : 'Hold Shift and click a node to connect the customer point.'
                : isTouchModeRef.current
                  ? 'Ketuk simpul (node) saat tombol Sambung ke Node aktif.'
                  : 'Tahan Shift dan klik simpul (node) untuk menghubungkan titik pelanggan.'
            );
          }
          return;
        }
        const snap = findPipeSnapAt(e.containerPoint, clickPt, 22);
        const hit = findHitAt(e.containerPoint);
        const pipeId =
          snap?.linkId ?? (hit.linkId && net.links[hit.linkId]?.type === 'pipe' ? hit.linkId : null);
        if (pipeId) {
          connectCpFn?.(connCpId, {
            kind: 'pipe',
            pipeId,
            snapLatLng: snap?.projLatLng ?? clickPt,
          });
          updateHoverSnap(null);
          updatePipeSnapPreview(null);
        } else {
          toast(
            curLang === 'en'
              ? 'Click on a pipe to connect, or hold Shift + click a node.'
              : 'Klik pada pipa untuk menghubungkan, atau tahan Shift + klik simpul.'
          );
        }
        return;
      }

      // Interactive Vertex / Redraw / Reconnect link mode takes priority
      if (editMode) {
        const hit = findHitAt(e.containerPoint);
        const targetLink = net.links[editMode.linkId];
        if (!targetLink) {
          setEditMode(null);
          return;
        }
        if (editMode.kind === 'vertices') {
          const vIdx = findVertexHandleAt(e.containerPoint, targetLink.id);
          const curVMode = propsRef.current.vertexToolMode;
          if (curVMode === 'delete') {
            if (vIdx !== null) {
              propsRef.current.onDeletePipeVertex?.(targetLink.id, vIdx);
              setSelectedVertexIdx(null);
              if (targetLink.vertices.length <= 1) {
                setVertexToolMode('move');
              }
            } else {
              toast(
                curLang === 'en'
                  ? 'Click a square vertex handle on the pipe to delete it.'
                  : 'Klik titik kotak vertex pada pipa untuk menghapusnya.'
              );
            }
            return;
          }
          if (curVMode === 'add') {
            const snap = findPipeSnapAt(
              e.containerPoint,
              { lat: e.latlng.lat, lng: e.latlng.lng },
              14
            );
            const snapOnLine = snap?.linkId === targetLink.id;
            const newIdx = propsRef.current.onInsertPipeVertex?.(
              targetLink.id,
              { lat: e.latlng.lat, lng: e.latlng.lng },
              { snapToSegment: Boolean(snapOnLine) }
            );
            if (newIdx !== null && newIdx !== undefined) {
              setSelectedVertexIdx(newIdx);
              setVertexToolMode('move');
            }
            return;
          }
          if (vIdx !== null) {
            setSelectedVertexIdx(vIdx);
          } else {
            setSelectedVertexIdx(null);
          }
          return;
        }
        if (editMode.kind === 'reconnect') {
          if (!hit.nodeId) {
            toast(
              curLang === 'en'
                ? 'Click a node to assign the new endpoint.'
                : 'Klik node tujuan untuk menyambungkan ulang link.'
            );
            return;
          }
          if (!editMode.newFromNodeId) {
            setEditMode({ kind: 'reconnect', linkId: targetLink.id, newFromNodeId: hit.nodeId });
            toast(
              curLang === 'en'
                ? `Start node set to ${hit.nodeId}. Now click target node.`
                : `Node awal diatur ke ${hit.nodeId}. Sekarang klik node tujuan.`
            );
          } else if (hit.nodeId !== editMode.newFromNodeId) {
            reconnectFn(targetLink.id, editMode.newFromNodeId, hit.nodeId);
            setEditMode(null);
          }
          return;
        }
        if (editMode.kind === 'redraw') {
          if (hit.nodeId && hit.nodeId !== targetLink.fromNode) {
            redrawFn(targetLink.id, targetLink.fromNode, hit.nodeId, verts);
            setDraftVertices([]);
            setEditMode(null);
          } else if (!hit.nodeId) {
            setDraftVertices((prev) => [...prev, { lat: e.latlng.lat, lng: e.latlng.lng }]);
          }
          return;
        }
      }

      if (tool === 'select-area') {
        if (aMode === 'polygon') {
          const nextPt = { lat: e.latlng.lat, lng: e.latlng.lng };
          if (polyPts.length >= 3) {
            const firstScreen = map.latLngToContainerPoint([polyPts[0].lat, polyPts[0].lng]);
            const dist = Math.hypot(
              e.containerPoint.x - firstScreen.x,
              e.containerPoint.y - firstScreen.y
            );
            if (dist < 14) {
              const screenPoly = polyPts.map((pt) => map.latLngToContainerPoint([pt.lat, pt.lng]));
              setAreaPolyPoints([]);
              selectInsideScreenPolygon(screenPoly);
              return;
            }
          }
          setAreaPolyPoints((prev) => [...prev, nextPt]);
        }
        return;
      }

      if (tool === 'select') {
        const hit = findHitAt(e.containerPoint);
        const picked: AssetSelectionItem | null = hit.nodeId
          ? { kind: 'node', id: hit.nodeId }
          : hit.customerId
            ? { kind: 'customer', id: hit.customerId }
            : hit.linkId
              ? { kind: 'link', id: hit.linkId }
              : null;

        const multiSelectActive = Boolean(e.originalEvent.shiftKey) || touchMultiSelectRef.current;
        if (!picked) {
          if (!multiSelectActive) selectList([]);
          return;
        }
        if (multiSelectActive) {
          const exists = curSel.some((s) => s.kind === picked.kind && s.id === picked.id);
          selectList(
            exists
              ? curSel.filter((s) => !(s.kind === picked.kind && s.id === picked.id))
              : [...curSel, picked]
          );
        } else {
          selectList([picked]);
        }
        return;
      }

      if (tool === 'trace') {
        const hit = findHitAt(e.containerPoint);
        if (hit.nodeId) traceFn('node', hit.nodeId, tMode);
        else if (hit.linkId) traceFn('link', hit.linkId, tMode);
        else
          toast(
            curLang === 'en'
              ? 'Click on a node or pipe to run network trace.'
              : 'Klik pada node atau pipa untuk menelusuri konektivitas.'
          );
        return;
      }

      if (tool === 'customer-point') {
        createCp(e.latlng.lat, e.latlng.lng);
        return;
      }

      if (tool === 'junction' || tool === 'reservoir' || tool === 'tank') {
        const hit = findHitAt(e.containerPoint);
        const bypassSplit = Boolean(e.originalEvent.shiftKey) || touchBypassSplitRef.current;
        const snap =
          !bypassSplit && !hit.nodeId
            ? findPipeSnapAt(e.containerPoint, { lat: e.latlng.lat, lng: e.latlng.lng }, 18)
            : null;
        // Auto-split pipe when placing a Junction, Reservoir, or Tank directly on a pipe
        if (snap && net.links[snap.linkId]?.type === 'pipe') {
          const elevRes = sampleActiveDemElevationMeters(
            snap.projLatLng,
            propsRef.current.elevationSource,
            propsRef.current.datumOffsetM,
            propsRef.current.userDem
          );
          autoSplit(snap.linkId, snap.projLatLng, false, {
            elevationOverrideMeters: elevRes.elevationM ?? undefined,
            nodeType: tool,
          });
          setPipeSnapPreview(null);
          return;
        }
        createN(tool, e.latlng.lat, e.latlng.lng);
        return;
      }

      if (tool === 'pipe' || tool === 'pump' || tool === 'valve') {
        const hit = findHitAt(e.containerPoint);
        const bypassSplit = Boolean(e.originalEvent.shiftKey) || touchBypassSplitRef.current;
        const chained =
          Boolean(e.originalEvent.ctrlKey || e.originalEvent.metaKey) || touchChainedDrawRef.current;
        const clickPt = { lat: e.latlng.lat, lng: e.latlng.lng };

        if (!startId) {
          if (hit.nodeId) {
            setDraftLinkStart(hit.nodeId);
            setDraftVertices([]);
          } else {
            const pipeSnap = !bypassSplit ? findPipeSnapAt(e.containerPoint, clickPt, 16) : null;
            const candidatePipeId =
              pipeSnap?.linkId ??
              (!bypassSplit && hit.linkId && net.links[hit.linkId]?.type === 'pipe'
                ? hit.linkId
                : null);
            if (candidatePipeId) {
              const newJ = autoSplit(candidatePipeId, pipeSnap?.projLatLng ?? clickPt, true);
              if (newJ) {
                setDraftLinkStart(newJ);
                setDraftVertices([]);
              }
            } else {
              // Auto-create a starting Junction when clicking anywhere on empty map (matches video)
              const autoStartId = createN('junction', clickPt.lat, clickPt.lng, {
                select: false,
                silent: true,
              });
              if (autoStartId) {
                setDraftLinkStart(autoStartId);
                setDraftVertices([]);
              }
            }
          }
          updatePipeSnapPreview(null);
        } else {
          let targetNodeId: string | null = hit.nodeId && hit.nodeId !== startId ? hit.nodeId : null;
          if (!targetNodeId && !bypassSplit) {
            const pipeSnap = findPipeSnapAt(e.containerPoint, clickPt, 16);
            const candidatePipeId =
              pipeSnap?.linkId ??
              (hit.linkId && net.links[hit.linkId]?.type === 'pipe' ? hit.linkId : null);
            if (candidatePipeId) {
              const splitJ = autoSplit(candidatePipeId, pipeSnap?.projLatLng ?? clickPt, true);
              if (splitJ && splitJ !== startId) targetNodeId = splitJ;
            }
          }

          if (targetNodeId) {
            createL(tool, startId, targetNodeId, verts);
            if (chained && tool === 'pipe') {
              setDraftLinkStart(targetNodeId);
              setDraftVertices([]);
            } else {
              setDraftLinkStart(null);
              setDraftVertices([]);
            }
            updatePipeSnapPreview(null);
          } else if (!hit.nodeId) {
            setDraftVertices((prev) => {
              const last = prev[prev.length - 1];
              if (last && Math.hypot(last.lat - clickPt.lat, last.lng - clickPt.lng) < 1e-7) {
                return prev;
              }
              return [...prev, clickPt];
            });
          }
        }
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
      drawCanvas();
    });
    if (containerRef.current) resizeObserver.observe(containerRef.current);

    return () => {
      if (zoomAnimTimerRef.current !== null) {
        window.clearTimeout(zoomAnimTimerRef.current);
        zoomAnimTimerRef.current = null;
      }
      if (cursorEmitTimerRef.current !== null) {
        window.clearTimeout(cursorEmitTimerRef.current);
        cursorEmitTimerRef.current = null;
      }
      if (scheduledDrawRafRef.current) {
        cancelAnimationFrame(scheduledDrawRafRef.current);
        scheduledDrawRafRef.current = 0;
      }
      if (hoverHitRafRef.current) {
        cancelAnimationFrame(hoverHitRafRef.current);
        hoverHitRafRef.current = 0;
      }
      clearLongPress();
      mapContainerEl.removeEventListener('touchstart', onContainerTouchStart);
      mapContainerEl.removeEventListener('touchmove', onContainerTouchMove);
      mapContainerEl.removeEventListener('touchend', onContainerTouchEnd);
      mapContainerEl.removeEventListener('touchcancel', onContainerTouchCancel);
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [drawCanvas, findHitAt, findNearestNodeAt, findPipeSnapAt, selectInsideScreenPolygon]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const oldLyr of basemapLayersRef.current) {
      map.removeLayer(oldLyr);
    }
    basemapLayersRef.current = [];
    const cfg = BASEMAP_CONFIG[basemap];
    const TRANSPARENT_TILE_FALLBACK =
      'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    if (basemapVisible && cfg.url) {
      const layer = L.tileLayer(cfg.url, {
        attribution: cfg.attribution,
        maxNativeZoom: cfg.maxNativeZoom,
        maxZoom: cfg.maxZoom,
        errorTileUrl: TRANSPARENT_TILE_FALLBACK,
        updateWhenIdle: true,
        updateWhenZooming: false,
        keepBuffer: 1,
        detectRetina: false,
      });
      layer.addTo(map);
      basemapLayersRef.current.push(layer);

      if (cfg.overlayUrls && cfg.overlayUrls.length > 0) {
        cfg.overlayUrls.forEach((ov, idx) => {
          const overlayLayer = L.tileLayer(ov.url, {
            maxNativeZoom: ov.maxNativeZoom,
            maxZoom: cfg.maxZoom,
            opacity: ov.opacity ?? 0.95,
            zIndex: 250 + idx,
            errorTileUrl: TRANSPARENT_TILE_FALLBACK,
            updateWhenIdle: true,
            updateWhenZooming: false,
            keepBuffer: 1,
            detectRetina: false,
          });
          overlayLayer.addTo(map);
          basemapLayersRef.current.push(overlayLayer);
        });
      }
    }
    drawCanvas();
  }, [basemap, basemapVisible, drawCanvas]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const lyr of Object.values(customTileLayersRef.current)) {
      map.removeLayer(lyr);
    }
    customTileLayersRef.current = {};

    const TRANSPARENT_TILE_FALLBACK =
      'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
    for (const cl of customMapLayers) {
      if (cl.visible && cl.kind === 'xyz' && cl.url) {
        const tl = L.tileLayer(cl.url, {
          opacity: cl.opacity,
          maxNativeZoom: 18,
          maxZoom: 24,
          errorTileUrl: TRANSPARENT_TILE_FALLBACK,
          updateWhenIdle: true,
          updateWhenZooming: false,
          keepBuffer: 1,
          detectRetina: false,
        });
        tl.addTo(map);
        customTileLayersRef.current[cl.id] = tl;
      }
    }
    drawCanvas();
  }, [customMapLayers, drawCanvas]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const removeOverlay = () => {
      if (heatmapOverlayRef.current) {
        map.removeLayer(heatmapOverlayRef.current);
        heatmapOverlayRef.current = null;
      }
    };

    if (!heatmapConfig?.enabled) {
      removeOverlay();
      setHeatmapLegendInfo(null);
      return;
    }

    const rendered = buildHeatmapOverlayImage(
      network,
      timestep,
      heatmapConfig,
      heatmapDeltaReport,
      darkMode
    );
    if (!rendered) {
      removeOverlay();
      setHeatmapLegendInfo(null);
      return;
    }

    // Place between basemap tiles (200) and reference label overlays (250)
    // so street labels remain legible and strictly below vector pipes (400).
    let pane = map.getPane('indopanetHeatmapPane');
    if (!pane) {
      pane = map.createPane('indopanetHeatmapPane');
      pane.style.zIndex = '240';
      pane.style.pointerEvents = 'none';
    }

    const bounds = L.latLngBounds(
      [rendered.bounds.south, rendered.bounds.west],
      [rendered.bounds.north, rendered.bounds.east]
    );

    if (heatmapOverlayRef.current) {
      heatmapOverlayRef.current.setUrl(rendered.dataUrl);
      heatmapOverlayRef.current.setBounds(bounds);
      heatmapOverlayRef.current.setOpacity(heatmapConfig.opacity);
    } else {
      heatmapOverlayRef.current = L.imageOverlay(rendered.dataUrl, bounds, {
        opacity: heatmapConfig.opacity,
        interactive: false,
        pane: 'indopanetHeatmapPane',
      }).addTo(map);
    }

    setHeatmapLegendInfo(rendered);
  }, [network, timestep, heatmapConfig, heatmapDeltaReport, darkMode]);

  useEffect(() => {
    return () => {
      const map = mapRef.current;
      if (map && heatmapOverlayRef.current) {
        map.removeLayer(heatmapOverlayRef.current);
        heatmapOverlayRef.current = null;
      }
    };
  }, []);

  // Dedicated Leaflet layer group for EPANET [LABELS] draggable text annotations
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!mapLabelsLayerRef.current) {
      mapLabelsLayerRef.current = L.layerGroup().addTo(map);
    }
    const group = mapLabelsLayerRef.current;
    group.clearLayers();

    if (!showMapLabels) return;
    const labels = network.mapLabels || [];
    if (labels.length === 0) return;

    let pane = map.getPane('indopanetMapLabelsPane');
    if (!pane) {
      pane = map.createPane('indopanetMapLabelsPane');
      pane.style.zIndex = '645';
    }

    const bg = darkMode ? 'rgba(15, 23, 42, 0.88)' : 'rgba(255, 255, 255, 0.92)';
    const fg = darkMode ? '#e2e8f0' : '#0f172a';
    const border = darkMode ? 'rgba(56, 189, 248, 0.45)' : 'rgba(14, 116, 144, 0.4)';
    const lineColor = darkMode ? 'rgba(56, 189, 248, 0.5)' : 'rgba(14, 116, 144, 0.45)';

    for (const lbl of labels) {
      const coords = resolveMapLabelCoords(network, lbl);
      if (!coords) continue;

      const anchor = lbl.anchorNodeId ? network.nodes[lbl.anchorNodeId] : undefined;
      if (anchor && Number.isFinite(anchor.lat) && Number.isFinite(anchor.lng)) {
        L.polyline(
          [
            [anchor.lat, anchor.lng],
            [coords.lat, coords.lng],
          ],
          {
            color: lineColor,
            weight: 1,
            dashArray: '3 3',
            interactive: false,
            pane: 'indopanetMapLabelsPane',
          }
        ).addTo(group);
      }

      const safeText = escapeLabelHtml(lbl.text);
      const safeId = escapeLabelHtml(lbl.id);
      const icon = L.divIcon({
        className: 'indopanet-map-label-icon',
        html: `<div data-testid="map-label-marker-${safeId}" data-label-id="${safeId}" style="display:inline-block;white-space:nowrap;padding:2px 6px;border-radius:3px;border:1px solid ${border};background:${bg};color:${fg};font-family:Inter,system-ui,sans-serif;font-size:11px;font-weight:600;line-height:1.25;box-shadow:0 1px 3px rgba(0,0,0,0.16);cursor:grab;transform:translate(-50%,-50%);user-select:none;">${safeText}</div>`,
        iconSize: [0, 0],
        iconAnchor: [0, 0],
      });

      const marker = L.marker([coords.lat, coords.lng], {
        icon,
        draggable: Boolean(onMoveMapLabelRef.current),
        pane: 'indopanetMapLabelsPane',
        zIndexOffset: 200,
      });

      marker.on('dragend', () => {
        const ll = marker.getLatLng();
        onMoveMapLabelRef.current?.(lbl.id, ll.lat, ll.lng);
      });

      marker.addTo(group);
    }
  }, [network.mapLabels, network.nodes, showMapLabels, darkMode]);

  useEffect(() => {
    return () => {
      const map = mapRef.current;
      if (map && mapLabelsLayerRef.current) {
        map.removeLayer(mapLabelsLayerRef.current);
        mapLabelsLayerRef.current = null;
      }
    };
  }, []);

  // BPS village catalog (3.8 MB) is loaded lazily when the user focuses the location search box.

  useEffect(() => {
    const onDocDown = (ev: PointerEvent) => {
      if (
        citySearchBoxRef.current &&
        !citySearchBoxRef.current.contains(ev.target as Node)
      ) {
        setCityDropdownOpen(false);
      }
      if (
        pipeContextMenuRef.current &&
        !pipeContextMenuRef.current.contains(ev.target as Node)
      ) {
        setPipeContextMenu(null);
      }
      if (
        vertexContextMenuRef.current &&
        !vertexContextMenuRef.current.contains(ev.target as Node)
      ) {
        setVertexContextMenu(null);
      }
      if (
        mapContextMenuRef.current &&
        !mapContextMenuRef.current.contains(ev.target as Node)
      ) {
        setMapContextMenu(null);
      }
    };
    document.addEventListener('pointerdown', onDocDown);
    return () => {
      document.removeEventListener('pointerdown', onDocDown);
      if (searchTimerRef.current !== null) {
        window.clearTimeout(searchTimerRef.current);
      }
    };
  }, []);

  const fitToNetwork = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const coords = Object.values(network.nodes).map((n) => [n.lat, n.lng] as [number, number]);
    if (coords.length === 0) {
      map.fitBounds(INDONESIA_FULL_BOUNDS, { padding: [24, 24] });
      return;
    }
    if (coords.length === 1) {
      map.setView(coords[0], 16);
      return;
    }
    const bounds = L.latLngBounds(coords);
    map.fitBounds(bounds, {
      paddingTopLeft: [110, 100],
      paddingBottomRight: [90, 75],
      maxZoom: 17.5,
    });
  }, [network.nodes]);

  const handleCopyWgs84 = useCallback(
    async (lat: number, lng: number, order: 'latlng' | 'lnglat') => {
      const value =
        order === 'latlng'
          ? `${lat.toFixed(6)}, ${lng.toFixed(6)}`
          : `${lng.toFixed(6)}, ${lat.toFixed(6)}`;
      let copied = false;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(value);
          copied = true;
        }
      } catch {
        copied = false;
      }
      if (!copied) {
        try {
          const textarea = document.createElement('textarea');
          textarea.value = value;
          textarea.setAttribute('readonly', '');
          textarea.style.position = 'fixed';
          textarea.style.top = '-9999px';
          textarea.style.left = '-9999px';
          document.body.appendChild(textarea);
          textarea.select();
          copied = document.execCommand('copy');
          document.body.removeChild(textarea);
        } catch {
          copied = false;
        }
      }
      setMapContextMenu(null);
      if (copied) {
        const label = order === 'latlng' ? 'WGS84' : 'WGS84 GeoJSON';
        onStatusToast(
          lang === 'id'
            ? `Koordinat ${label} disalin: ${value}`
            : `Copied ${label} coordinates: ${value}`
        );
      } else {
        onStatusToast(
          lang === 'id'
            ? `Gagal menyalin koordinat: ${value}`
            : `Failed to copy coordinates: ${value}`
        );
      }
    },
    [lang, onStatusToast]
  );

  useEffect(() => {
    fitToNetwork();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [network.id]);

  useEffect(() => {
    if (!focusTarget || !mapRef.current) return;
    if (focusTarget.bounds) {
      mapRef.current.fitBounds(focusTarget.bounds, {
        paddingTopLeft: [110, 100],
        paddingBottomRight: [90, 75],
        maxZoom: focusTarget.zoom ?? 17.5,
        animate: true,
      });
    } else {
      mapRef.current.setView([focusTarget.lat, focusTarget.lng], focusTarget.zoom ?? 16, {
        animate: true,
      });
    }
  }, [focusTarget]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDraftLinkStart(null);
        setDraftVertices([]);
        setAreaPolyPoints([]);
        setFreehandPoints([]);
        freehandActiveRef.current = false;
        draggingEndpointRef.current = null;
        if (draggingNodeRef.current) {
          draggingNodeRef.current = null;
          mapRef.current?.dragging.enable();
          drawCanvas();
        }
        if (draggingVertexRef.current) {
          draggingVertexRef.current = null;
          mapRef.current?.dragging.enable();
          drawCanvas();
        }
        setDragEndpointState(null);
        setPipeContextMenu(null);
        setVertexContextMenu(null);
        setMapContextMenu(null);
        setVertexToolMode('move');
        setSelectedVertexIdx(null);
        setPipeSnapPreview(null);
        propsRef.current.onUpdateLinkEditMode(null);
        propsRef.current.onCancelCustomerConnect?.();
      } else if (
        e.key === 'Enter' &&
        propsRef.current.activeTool === 'select-area' &&
        propsRef.current.areaSelectionMode === 'polygon' &&
        propsRef.current.areaPolyPoints.length >= 3 &&
        mapRef.current
      ) {
        const screenPoly = propsRef.current.areaPolyPoints.map((pt) =>
          mapRef.current!.latLngToContainerPoint([pt.lat, pt.lng])
        );
        setAreaPolyPoints([]);
        selectInsideScreenPolygon(screenPoly);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectInsideScreenPolygon]);

  useEffect(() => {
    drawCanvas();
  }, [
    network,
    timestep,
    selectedAssets,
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
    showZones,
    zoneColorBy,
    zonePalette,
    zoneLabelBy,
    defaultZoneColor,
    showCustomerPoints,
    gisOverlay,
    customMapLayers,
    sensorObservations,
    highlightedCriticality,
    darkMode,
    displayLengthUnitProp,
    searchedLocationMarker,
    draftLinkStart,
    draftVertices,
    hoverSnapNodeId,
    marqueeRect,
    areaPolyPoints,
    freehandPoints,
    dragEndpointState,
    pipeSnapPreview,
    connectingCustomerId,
    activeElevationProfileLinkIds,
    elevationProfileScrubPoint,
    elevationProfilePeakPoint,
    remoteCursors,
    spatialComments,
    linkEditMode,
    vertexToolMode,
    selectedVertexIdx,
    activeTool,
    drawCanvas,
  ]);

  useEffect(() => {
    setVertexToolMode('move');
    setSelectedVertexIdx(null);
    setVertexContextMenu(null);
    setMapContextMenu(null);
    draggingVertexRef.current = null;
  }, [linkEditMode?.kind, linkEditMode?.linkId]);

  useEffect(() => {
    setDraftLinkStart(null);
    setDraftVertices([]);
    pipeSnapPreviewRef.current = null;
    setPipeSnapPreview(null);
    const map = mapRef.current;
    if (map) {
      const disableDblZoom =
        activeTool === 'pipe' ||
        activeTool === 'pump' ||
        activeTool === 'valve' ||
        (activeTool === 'select-area' && areaSelectionMode === 'polygon');
      if (disableDblZoom) map.doubleClickZoom.disable();
      else map.doubleClickZoom.enable();
    }
  }, [activeTool, areaSelectionMode]);

  const hasActiveFlowArrows = useMemo(() => {
    if (!showFlowArrows || !timestep) return false;
    for (const lr of Object.values(timestep.links)) {
      if (lr.status !== 'Closed' && lr.status !== 'CV-Closed' && Math.abs(lr.flow) > 1e-4) {
        return true;
      }
    }
    return false;
  }, [showFlowArrows, timestep]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId = 0;
    let lastDraw = performance.now();

    const startOrStop = () => {
      cancelAnimationFrame(rafId);
      rafId = 0;
      if (!hasActiveFlowArrows || mq.matches || document.visibilityState !== 'visible') {
        drawCanvas();
        return;
      }
      lastDraw = performance.now();
      const tick = (now: number) => {
        if (document.visibilityState !== 'visible') {
          rafId = 0;
          return;
        }
        // Adapt frame budget so large networks never starve user input or freeze the browser tab
        const adaptiveInterval = Math.max(80, Math.min(400, Math.round(lastDrawMsRef.current * 4)));
        const pointerActive = now - lastPointerMoveAtRef.current < 120;
        const tooDenseToAnimate = visibleLinkCountRef.current > 900;
        if (!pointerActive && !tooDenseToAnimate && now - lastDraw >= adaptiveInterval) {
          const dt = Math.min(0.25, (now - lastDraw) / 1000);
          lastDraw = now;
          if (!isZoomAnimatingRef.current) {
            arrowPhaseRef.current = (arrowPhaseRef.current + dt * 0.45) % 1;
            drawCanvas();
          }
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    };

    startOrStop();
    mq.addEventListener?.('change', startOrStop);
    document.addEventListener('visibilitychange', startOrStop);
    return () => {
      cancelAnimationFrame(rafId);
      mq.removeEventListener?.('change', startOrStop);
      document.removeEventListener('visibilitychange', startOrStop);
    };
  }, [hasActiveFlowArrows, drawCanvas]);

  const { nodeScale, linkScale } = memoizedSymbologyScales;
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);

  const flyToCity = useCallback((entry: IndonesianRegionEntry) => {
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current);
      searchTimerRef.current = null;
    }
    searchSeqRef.current += 1;
    setCitySearchLoading(false);
    setCityQuery(entry.name);
    setCityDropdownOpen(false);
    setSearchedLocationMarker(entry);

    const map = mapRef.current;
    if (!map) return;
    map.stop();

    const curCenter = map.getCenter();
    const curZoom = map.getZoom();
    const targetZoom = Math.max(entry.zoom || 15, 15.5);
    const largeJump =
      Math.abs(targetZoom - curZoom) > 4 ||
      Math.hypot(entry.lat - curCenter.lat, entry.lng - curCenter.lng) > 0.4;

    if (entry.bounds) {
      const [south, west, north, east] = entry.bounds;
      const validBounds =
        Number.isFinite(south) &&
        Number.isFinite(west) &&
        Number.isFinite(north) &&
        Number.isFinite(east) &&
        south >= -12 &&
        north <= 7 &&
        west >= 94 &&
        east <= 142 &&
        south < north &&
        west < east;
      if (validBounds) {
        map.fitBounds(
          [
            [south, west],
            [north, east],
          ],
          {
            padding: [36, 36],
            maxZoom: 16,
            animate: !largeJump,
          }
        );
        return;
      }
    }
    if (largeJump) {
      map.setView([entry.lat, entry.lng], targetZoom, { animate: false });
    } else {
      map.flyTo([entry.lat, entry.lng], targetZoom, { duration: 0.55 });
    }
  }, []);

  const activeLegendLenUnit = displayLengthUnitProp ?? conv.lengthLabel;
  const nodeLegendTitle = useMemo(() => {
    if (nodeColorBy === 'pressure') return `${lang === 'en' ? 'Pressure' : 'Tekanan'} (${conv.pressureLabel})`;
    if (nodeColorBy === 'head') return `Head (${activeLegendLenUnit})`;
    if (nodeColorBy === 'elevation') return `${lang === 'en' ? 'Elevation' : 'Elevasi'} (${activeLegendLenUnit})`;
    if (nodeColorBy === 'demand' || nodeColorBy === 'actualDemand') {
      const fUnit = conv.flowLabel === 'LPS' ? 'l/s' : conv.flowLabel.toLowerCase();
      return `${nodeColorBy === 'actualDemand' ? 'Demand Akt.' : 'Demand'} (${fUnit})`;
    }
    if (nodeColorBy === 'waterAge') return lang === 'en' ? 'Water Age (h)' : 'Umur Air (j)';
    if (nodeColorBy === 'quality') {
      return network.options.qualityType === 'TRACE'
        ? 'Trace (%)'
        : `${network.options.chemicalName} (${network.options.massUnits || 'mg/L'})`;
    }
    return 'Node';
  }, [
    lang,
    nodeColorBy,
    conv,
    activeLegendLenUnit,
    network.options.chemicalName,
    network.options.massUnits,
    network.options.qualityType,
  ]);

  const linkLegendTitle = useMemo(() => {
    const fUnit = conv.flowLabel === 'LPS' ? 'l/s' : conv.flowLabel.toLowerCase();
    if (linkColorBy === 'flow') return `${lang === 'en' ? 'Flow' : 'Aliran'} (${fUnit})`;
    if (linkColorBy === 'velocity') return `${lang === 'en' ? 'Velocity' : 'Kecepatan'} (${conv.velocityLabel})`;
    if (linkColorBy === 'unitHeadloss') return `Headloss (${conv.headlossLabel})`;
    if (linkColorBy === 'diameter') return `Diameter (${conv.diamLabel})`;
    if (linkColorBy === 'roughness') return lang === 'en' ? 'Roughness' : 'Kekasaran';
    return lang === 'en' ? 'Links' : 'Tautan';
  }, [lang, linkColorBy, conv]);

  const mt = getTranslations(lang).mapTools;
  const mapTools: Array<{
    id: MapTool;
    label: string;
    tip: string;
    shortcut: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'select', label: mt.select, tip: mt.select, shortcut: '1', icon: MousePointer2 },
    { id: 'select-area', label: mt.selectArea, tip: mt.selectArea, shortcut: 'M', icon: BoxSelect },
    { id: 'trace', label: mt.trace, tip: mt.trace, shortcut: 'B', icon: GitMerge },
    { id: 'junction', label: mt.junction, tip: mt.junctionTip, shortcut: '2', icon: JunctionIcon },
    { id: 'reservoir', label: mt.reservoir, tip: mt.reservoirTip, shortcut: '3', icon: ReservoirIcon },
    { id: 'tank', label: mt.tank, tip: mt.tankTip, shortcut: '4', icon: TankIcon },
    { id: 'pipe', label: mt.pipe, tip: mt.pipeTip, shortcut: '5', icon: PipeIcon },
    { id: 'pump', label: mt.pump, tip: mt.pumpTip, shortcut: '6', icon: PumpIcon },
    { id: 'valve', label: mt.valve, tip: mt.valveTip, shortcut: '7', icon: ValveIcon },
    { id: 'customer-point', label: mt.customerPoint, tip: mt.customerPoint, shortcut: '8', icon: Home },
  ];

  const showSubModeBar = activeTool === 'select-area' || activeTool === 'trace';

  const activeLinkWord =
    activeTool === 'pump'
      ? lang === 'en'
        ? 'pump'
        : 'pompa'
      : activeTool === 'valve'
        ? lang === 'en'
          ? 'valve'
          : 'katup'
        : lang === 'en'
          ? 'pipe'
          : 'pipa';

  const finishPolygonSelection = useCallback(() => {
    const map = mapRef.current;
    if (!map || areaPolyPoints.length < 3) return;
    const screenPoly = areaPolyPoints.map((pt) => map.latLngToContainerPoint([pt.lat, pt.lng]));
    setAreaPolyPoints([]);
    selectInsideScreenPolygon(screenPoly);
  }, [areaPolyPoints, selectInsideScreenPolygon]);

  const finishDraftLink = useCallback(() => {
    const map = mapRef.current;
    if (!draftLinkStart || draftVertices.length === 0) return;
    const tool = activeTool === 'pump' || activeTool === 'valve' ? activeTool : 'pipe';
    const endPt = draftVertices[draftVertices.length - 1];
    const bodyVerts = draftVertices.slice(0, -1);
    let targetNodeId: string | null = null;

    if (map && !touchBypassSplitRef.current) {
      const endScreen = map.latLngToContainerPoint([endPt.lat, endPt.lng]);
      const pipeSnap = findPipeSnapAt(endScreen, endPt, 18);
      if (pipeSnap) {
        const splitJ = onAutoSplitPipe(pipeSnap.linkId, pipeSnap.projLatLng, true);
        if (splitJ && splitJ !== draftLinkStart) targetNodeId = splitJ;
      }
    }

    if (!targetNodeId) {
      const autoEndId = onCreateNode('junction', endPt.lat, endPt.lng, {
        select: false,
        silent: true,
      });
      if (autoEndId && autoEndId !== draftLinkStart) targetNodeId = autoEndId;
    }

    if (targetNodeId) {
      onCreateLink(tool, draftLinkStart, targetNodeId, bodyVerts);
      if (touchChainedDrawRef.current && tool === 'pipe') {
        setDraftLinkStart(targetNodeId);
        setDraftVertices([]);
      } else {
        setDraftLinkStart(null);
        setDraftVertices([]);
      }
    } else {
      setDraftLinkStart(null);
      setDraftVertices([]);
    }
    pipeSnapPreviewRef.current = null;
    setPipeSnapPreview(null);
  }, [activeTool, draftLinkStart, draftVertices, findPipeSnapAt, onAutoSplitPipe, onCreateLink, onCreateNode]);

  const selectedSinglePipeId = useMemo(() => {
    if (selectedAssets.length !== 1 || selectedAssets[0].kind !== 'link') return null;
    const lnk = network.links[selectedAssets[0].id];
    return lnk?.type === 'pipe' ? lnk.id : null;
  }, [selectedAssets, network.links]);

  const openSelectedPipeContextMenu = useCallback(() => {
    if (!selectedSinglePipeId) return;
    const map = mapRef.current;
    const boxRect = containerRef.current?.getBoundingClientRect();
    let x = boxRect ? Math.max(12, Math.round(boxRect.width / 2 - 112)) : 120;
    let y = boxRect ? Math.max(12, Math.round(boxRect.height / 2 - 80)) : 140;
    const lnk = network.links[selectedSinglePipeId];
    if (map && lnk) {
      const n1 = network.nodes[lnk.fromNode];
      const n2 = network.nodes[lnk.toNode];
      if (n1 && n2) {
        const midLat = (n1.lat + n2.lat) / 2;
        const midLng = (n1.lng + n2.lng) / 2;
        const p = map.latLngToContainerPoint([midLat, midLng]);
        const maxX = boxRect ? Math.max(12, boxRect.width - 236) : p.x;
        const maxY = boxRect ? Math.max(12, boxRect.height - 175) : p.y;
        x = Math.min(Math.max(12, p.x - 112), maxX);
        y = Math.min(Math.max(12, p.y - 80), maxY);
      }
    }
    setVertexContextMenu(null);
    setMapContextMenu(null);
    setPipeContextMenu({ linkId: selectedSinglePipeId, x, y });
  }, [selectedSinglePipeId, network.links, network.nodes]);

  const bottomInstructionText = useMemo(() => {
    const isEn = lang === 'en';
    if (linkEditMode?.kind === 'vertices') {
      if (vertexToolMode === 'add') {
        return isEn
          ? `Add Vertex (${linkEditMode.linkId}): ${isTouchMode ? 'tap' : 'click'} along the pipe or anywhere to insert a bend vertex.`
          : `Add Vertex (${linkEditMode.linkId}): ${isTouchMode ? 'ketuk' : 'klik'} di pipa atau area peta untuk menambah titik belok (vertex).`;
      }
      if (vertexToolMode === 'delete') {
        return isEn
          ? `Delete Vertex (${linkEditMode.linkId}): ${isTouchMode ? 'tap' : 'click'} any square vertex handle on the pipe to remove it.`
          : `Delete Vertex (${linkEditMode.linkId}): ${isTouchMode ? 'ketuk' : 'klik'} kotak vertex pada pipa untuk menghapusnya.`;
      }
      return isEn
        ? `Vertices (${linkEditMode.linkId}): drag square handles, ${isTouchMode ? 'long-press pipe/vertex' : 'right-click pipe/vertex'}, or use Add / Delete / Quit Editing.`
        : `Vertices (${linkEditMode.linkId}): geser kotak vertex, ${isTouchMode ? 'tekan tahan pipa/vertex' : 'klik kanan pipa/vertex'}, atau gunakan Add / Delete / Quit Editing.`;
    }
    if (connectingCustomerId) {
      return isEn
        ? isTouchMode
          ? 'Tap a pipe to connect the customer point, or turn on "Connect to Node".'
          : 'Click on a pipe to connect the customer point. Hold Shift to connect to a specific node.'
        : isTouchMode
          ? 'Ketuk pada pipa untuk menghubungkan titik pelanggan, atau aktifkan tombol Sambung ke Node.'
          : 'Klik pada pipa untuk menghubungkan titik pelanggan. Tahan Shift untuk menyambungkan titik pelanggan ke simpul tertentu.';
    }
    if ((activeTool === 'pipe' || activeTool === 'pump' || activeTool === 'valve') && draftLinkStart) {
      return isEn
        ? isTouchMode
          ? `Tap to add bends. Tap a node/pipe or press Done to finish ${activeLinkWord}.`
          : `Click to place vertices. Snap to a node/pipe or double-click to finish ${activeLinkWord}.`
        : isTouchMode
          ? `Ketuk untuk menambah titik belok. Ketuk simpul/pipa atau tekan Selesai untuk mengakhiri ${activeLinkWord}.`
          : `Klik untuk menempatkan titik. Tersambung di sambungan atau klik dua kali untuk mengakhiri ${activeLinkWord}.`;
    }
    if (activeTool === 'pipe' || activeTool === 'pump' || activeTool === 'valve') {
      return isEn
        ? `${isTouchMode ? 'Tap' : 'Click'} on an existing node to draw a ${activeLinkWord}, or ${isTouchMode ? 'tap' : 'click'} anywhere to start with a new junction.`
        : `${isTouchMode ? 'Ketuk' : 'Klik'} pada node yang ada untuk menggambar ${activeLinkWord}, atau ${isTouchMode ? 'ketuk' : 'klik'} di mana saja untuk memulai dengan sambungan baru.`;
    }
    if (activeTool === 'junction') {
      return isEn
        ? `${isTouchMode ? 'Tap' : 'Click'} anywhere to place a junction (or on a pipe to split).`
        : `${isTouchMode ? 'Ketuk' : 'Klik'} di mana saja untuk menempatkan sambungan (atau pada pipa untuk membagi).`;
    }
    if (activeTool === 'tank') {
      return isEn
        ? `${isTouchMode ? 'Tap' : 'Click'} anywhere to place a tank (or on a pipe to insert inline).`
        : `${isTouchMode ? 'Ketuk' : 'Klik'} di mana saja untuk menempatkan tangki (atau pada pipa untuk menyisipkan).`;
    }
    if (activeTool === 'reservoir') {
      return isEn
        ? `${isTouchMode ? 'Tap' : 'Click'} anywhere to place a reservoir (or on a pipe to insert inline).`
        : `${isTouchMode ? 'Ketuk' : 'Klik'} di mana saja untuk menempatkan reservoir (atau pada pipa untuk menyisipkan).`;
    }
    if (activeTool === 'customer-point') {
      return isEn
        ? `${isTouchMode ? 'Tap' : 'Click'} anywhere to place a customer point.`
        : `${isTouchMode ? 'Ketuk' : 'Klik'} di mana saja untuk menempatkan titik pelanggan.`;
    }
    return null;
  }, [activeTool, connectingCustomerId, draftLinkStart, activeLinkWord, linkEditMode, vertexToolMode, lang, isTouchMode]);

  return (
    <div
      ref={containerRef}
      data-testid="gis-map-viewport"
      className={`relative flex-1 h-full w-full overflow-hidden select-none ${
        activeTool === 'select' && !linkEditMode && !connectingCustomerId
          ? 'cursor-default'
          : 'cursor-crosshair'
      }`}
    >
      <div ref={mapDivRef} className="absolute inset-0 z-0" />
      <canvas
        ref={canvasRef}
        data-testid="hydraulic-network-canvas"
        className="absolute inset-0 z-[400] pointer-events-none w-full h-full"
      />

      {/* Top-Center Floating 10-Tool Toolbar + Separate Indonesian City/Region Search Box on Right */}
      <div className="absolute top-2.5 sm:top-3 left-1/2 -translate-x-1/2 z-[510] flex flex-col sm:flex-row items-stretch sm:items-stretch gap-1.5 sm:gap-2 w-fit max-w-[calc(100%-1rem)] sm:max-w-[calc(100%-1.5rem)]">
        <div
          role="radiogroup"
          aria-label={lang === 'id' ? 'Alat Gambar dan Seleksi Peta' : 'Map Drawing and Selection Tools'}
          className="indopanet-hud flex flex-wrap sm:flex-nowrap items-center justify-center gap-0.5 rounded-[8px] px-1 py-1 max-w-[196px] sm:max-w-none shrink-0"
        >
          {mapTools.map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            const titleText =
              tool.tip !== tool.label
                ? `${tool.label} (${tool.shortcut}) — ${tool.tip}`
                : `${tool.label} (${tool.shortcut})`;
            return (
              <button
                key={tool.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={tool.label}
                title={titleText}
                onClick={() => onChangeTool(tool.id)}
                className={`ipn-icon-btn w-8 h-8 flex items-center justify-center rounded-[6px] shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400 ${
                  active
                    ? 'bg-[#0B6E8C] dark:bg-cyan-500 text-white dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>

        {/* Dedicated Indonesian BPS Village/Region Search Box (Right of Floating Toolbar) */}
        <div ref={citySearchBoxRef} className="relative flex w-full sm:w-[352px] sm:shrink sm:min-w-[160px] min-w-0">
          <div className="indopanet-hud flex items-center gap-1.5 rounded-lg px-2 py-1.5 sm:px-3 sm:py-0 w-full h-9 sm:h-full focus-within:border-[#0B6E8C] dark:focus-within:border-cyan-500/80 transition-colors">
            <Search className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
            <input
              type="text"
              data-testid="bps-location-search-input"
              aria-label={lang === 'en' ? 'Search Location / Region' : 'Cari Lokasi / Wilayah'}
              value={cityQuery}
              onFocus={() => {
                setCitySuggestions(filterIndonesianCities(cityQuery));
                setCityDropdownOpen(true);
                if (getLoadedBpsVillageCount() < 1000) {
                  void preloadIndonesianBpsCatalog().then(() => {
                    if (cityDropdownOpenRef.current) {
                      setCitySuggestions(filterIndonesianCities(cityQueryRef.current));
                    }
                  });
                }
              }}
              onChange={(e) => {
                const v = e.target.value;
                setCityQuery(v);
                setCitySuggestions(filterIndonesianCities(v));
                setCityDropdownOpen(true);

                if (searchTimerRef.current !== null) {
                  window.clearTimeout(searchTimerRef.current);
                }
                const trimmed = v.trim();
                if (trimmed.length < 2) {
                  setCitySearchLoading(false);
                  return;
                }
                const seq = ++searchSeqRef.current;
                setCitySearchLoading(true);
                searchTimerRef.current = window.setTimeout(async () => {
                  try {
                    const online = await searchIndonesianRegionsOnline(trimmed);
                    if (seq === searchSeqRef.current) {
                      setCitySuggestions(online);
                      setCitySearchLoading(false);
                    }
                  } catch {
                    if (seq === searchSeqRef.current) {
                      setCitySearchLoading(false);
                    }
                  }
                }, 140);
              }}
              onKeyDown={async (e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  const seq = ++searchSeqRef.current;
                  setCitySearchLoading(true);
                  const online = await searchIndonesianRegionsOnline(cityQuery);
                  if (seq === searchSeqRef.current) {
                    setCitySearchLoading(false);
                    setCitySuggestions(online);
                    setCityDropdownOpen(true);
                    if (online[0]) flyToCity(online[0]);
                  }
                } else if (e.key === 'Escape') {
                  setCityDropdownOpen(false);
                }
              }}
              placeholder={
                lang === 'en' ? 'Search Location / Region' : 'Cari Lokasi / Wilayah'
              }
              className="flex-1 min-w-0 bg-transparent text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            {citySearchLoading && (
              <span className="text-[10px] text-sky-600 dark:text-cyan-400 shrink-0 animate-pulse">
                ...
              </span>
            )}
            {cityQuery && (
              <button
                type="button"
                aria-label={lang === 'id' ? 'Bersihkan pencarian lokasi' : 'Clear location search'}
                onClick={() => {
                  searchSeqRef.current += 1;
                  setCityQuery('');
                  setCitySuggestions(filterIndonesianCities(''));
                  setCitySearchLoading(false);
                  setCityDropdownOpen(false);
                  setSearchedLocationMarker(null);
                }}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {cityDropdownOpen && (
            <div
              data-testid="bps-location-search-dropdown"
              className="indopanet-hud absolute left-1/2 -translate-x-1/2 sm:left-auto sm:translate-x-0 sm:right-0 top-full mt-1.5 w-[min(20rem,calc(100vw-1rem))] max-h-72 overflow-y-auto rounded-lg py-1 z-[540]"
            >
              {citySuggestions.length === 0 ? (
                <div className="px-3 py-2.5 text-xs text-slate-500 dark:text-slate-400">
                  {citySearchLoading
                    ? lang === 'en'
                      ? 'Searching Indonesian BPS locations...'
                      : 'Mencari wilayah BPS Indonesia...'
                    : lang === 'en'
                      ? 'Location not found'
                      : 'Lokasi tidak ditemukan'}
                </div>
              ) : (
                citySuggestions.map((city, idx) => {
                  const segments = splitHighlightSegments(city.name, cityQuery);
                  return (
                    <button
                      key={`${city.bpsCode || 'bps'}-${city.name}-${city.lat.toFixed(4)}-${city.lng.toFixed(4)}-${idx}`}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        if (searchTimerRef.current !== null) {
                          window.clearTimeout(searchTimerRef.current);
                          searchTimerRef.current = null;
                        }
                        searchSeqRef.current += 1;
                      }}
                      onClick={() => flyToCity(city)}
                      className="w-full text-left px-3 py-2 text-xs hover:bg-slate-100/80 dark:hover:bg-sky-950/60 flex items-start justify-between gap-2 border-b border-slate-100 dark:border-slate-800/70 last:border-b-0"
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="font-medium text-slate-800 dark:text-slate-100 leading-snug break-words">
                            {segments.map((seg, idx) =>
                              seg.match ? (
                                <mark
                                  key={idx}
                                  className="bg-amber-200/80 dark:bg-amber-500/35 text-slate-900 dark:text-amber-100 rounded px-0.5"
                                >
                                  {seg.text}
                                </mark>
                              ) : (
                                <span key={idx}>{seg.text}</span>
                              )
                            )}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {city.province}
                            {city.bpsCode ? ` · BPS ${city.bpsCode}` : ''} · {city.lat.toFixed(4)},{' '}
                            {city.lng.toFixed(4)}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
      </div>

      {/* Pipe Tool Floating Diameter & Roughness HUD (matches video 00:47-00:54) */}
      {activeTool === 'pipe' &&
        !linkEditMode &&
        !connectingCustomerId &&
        onChangeDefaultPipeDiameter &&
        onChangeDefaultPipeRoughness && (
          <div
            data-testid="pipe-drawing-hud"
            className="indopanet-hud absolute top-[132px] sm:top-14 left-1/2 -translate-x-1/2 z-[495] flex flex-wrap items-center justify-center gap-2 sm:gap-3 rounded-lg px-2.5 sm:px-3 py-1.5 text-xs w-auto max-w-[calc(100%-1rem)]"
          >
            <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
              <span>Diameter ({conv.diamLabel})</span>
              <input
                type="number"
                data-testid="pipe-hud-diameter"
                min={1}
                step={conv.isSI ? 10 : 1}
                value={defaultPipeDiameter ?? (conv.isSI ? 200 : 8)}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v > 0) onChangeDefaultPipeDiameter(v);
                }}
                className="w-16 h-6 px-1.5 font-mono text-right bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
            </label>
            <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300 font-medium">
              <span>{lang === 'en' ? 'Roughness' : 'Kekasaran'}</span>
              <input
                type="number"
                data-testid="pipe-hud-roughness"
                min={0.0001}
                step={network.options.headlossFormula === 'H-W' ? 5 : 0.01}
                value={defaultPipeRoughness ?? (network.options.headlossFormula === 'H-W' ? 130 : 0.1)}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  if (Number.isFinite(v) && v > 0) onChangeDefaultPipeRoughness(v);
                }}
                className="w-16 h-6 px-1.5 font-mono text-right bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-1 focus:ring-sky-500"
              />
            </label>
          </div>
        )}

      {/* Sub-mode selector bar (Select Area / Trace) */}
      {showSubModeBar && !draftLinkStart && !linkEditMode && !connectingCustomerId && (
        <div className="indopanet-hud absolute top-[132px] sm:top-14 left-1/2 -translate-x-1/2 z-[495] flex flex-wrap items-center justify-center gap-1 rounded-md px-2 py-1 text-[11px] max-w-[calc(100%-1rem)]">
          {activeTool === 'select-area' && (
            <>
              {(
                [
                  ['rectangle', lang === 'en' ? 'Rectangle' : 'Kotak'],
                  ['polygon', lang === 'en' ? 'Polygon' : 'Poligon'],
                  ['freehand', lang === 'en' ? 'Freehand' : 'Bebas'],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    onChangeAreaSelectionMode(m);
                    setAreaPolyPoints([]);
                  }}
                  className={`px-2 py-0.5 rounded font-medium transition-colors ${
                    areaSelectionMode === m
                      ? 'bg-[#0B6E8C] dark:bg-cyan-500 text-white dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
              {areaSelectionMode === 'polygon' && areaPolyPoints.length > 0 && (
                <div className="flex items-center gap-1 pl-1">
                  <span className="text-[#0B6E8C] dark:text-cyan-300 font-mono tabular-nums">
                    ({areaPolyPoints.length} pt)
                  </span>
                  <button
                    type="button"
                    data-testid="polygon-finish-btn"
                    disabled={areaPolyPoints.length < 3}
                    onClick={finishPolygonSelection}
                    className="px-2 py-0.5 rounded bg-[#0B6E8C] dark:bg-cyan-500 text-white dark:text-slate-950 font-semibold disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-1"
                  >
                    <Check className="w-3 h-3" />
                    <span>{lang === 'id' ? 'Selesai' : 'Done'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="polygon-cancel-btn"
                    onClick={() => setAreaPolyPoints([])}
                    className="px-2 py-0.5 rounded bg-slate-200/80 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-medium hover:bg-slate-300/80 dark:hover:bg-slate-700"
                  >
                    {lang === 'id' ? 'Batal' : 'Cancel'}
                  </button>
                </div>
              )}
            </>
          )}

          {activeTool === 'trace' && (
            <>
              {(
                [
                  ['boundary', lang === 'en' ? 'Boundary' : 'Zona Batas'],
                  ['upstream', lang === 'en' ? 'Upstream' : 'Hulu'],
                  ['downstream', lang === 'en' ? 'Downstream' : 'Hilir'],
                ] as const
              ).map(([m, label]) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => onChangeTraceMode(m)}
                  className={`px-2 py-0.5 rounded font-medium transition-colors ${
                    traceMode === m
                      ? 'bg-[#0B6E8C] dark:bg-cyan-500 text-white dark:text-slate-950'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </>
          )}
        </div>
      )}

      {/* Link Edit Mode (Vertices / Redraw / Reconnect) */}
      {linkEditMode?.kind === 'vertices' ? (
        <div
          data-testid="vertex-editing-hud"
          className="indopanet-hud absolute top-[132px] sm:top-14 left-1/2 -translate-x-1/2 z-[500] flex flex-wrap items-center justify-center gap-1 sm:gap-1.5 px-2.5 py-1.5 rounded-lg text-xs max-w-[calc(100%-1rem)]"
        >
          <span className="font-mono font-bold text-[11px] text-[#0B6E8C] dark:text-cyan-400 px-1.5 tabular-nums">
            {lang === 'id' ? 'Simpul' : 'Vertices'} · {linkEditMode.linkId} ({network.links[linkEditMode.linkId]?.vertices.length ?? 0})
          </span>
          <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 hidden sm:inline" />
          <button
            type="button"
            data-testid="vertex-tool-add"
            onClick={() => setVertexToolMode((prev) => (prev === 'add' ? 'move' : 'add'))}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1.5 transition-colors ${
              vertexToolMode === 'add'
                ? 'bg-[#0B6E8C] dark:bg-cyan-500 text-white dark:text-slate-950 shadow-xs'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'id' ? 'Tambah Simpul' : 'Add Vertex'}</span>
          </button>
          <button
            type="button"
            data-testid="vertex-tool-delete"
            disabled={(network.links[linkEditMode.linkId]?.vertices.length ?? 0) === 0}
            onClick={() => {
              const target = network.links[linkEditMode.linkId];
              if (!target || target.vertices.length === 0) return;
              if (
                selectedVertexIdx !== null &&
                selectedVertexIdx >= 0 &&
                selectedVertexIdx < target.vertices.length
              ) {
                onDeletePipeVertex?.(linkEditMode.linkId, selectedVertexIdx);
                setSelectedVertexIdx(null);
                setVertexToolMode('move');
              } else {
                setVertexToolMode((prev) => (prev === 'delete' ? 'move' : 'delete'));
              }
            }}
            className={`px-2.5 py-1 rounded-md font-medium flex items-center gap-1.5 transition-colors disabled:opacity-45 disabled:cursor-not-allowed ${
              vertexToolMode === 'delete'
                ? 'bg-rose-600 text-white shadow-sm'
                : 'text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-700 dark:hover:text-rose-300'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{lang === 'id' ? 'Hapus Simpul' : 'Delete Vertex'}</span>
          </button>
          <span className="h-4 w-px bg-slate-200 dark:bg-slate-700 hidden sm:inline" />
          <button
            type="button"
            data-testid="vertex-tool-quit"
            onClick={() => {
              setVertexContextMenu(null);
              setVertexToolMode('move');
              setSelectedVertexIdx(null);
              onUpdateLinkEditMode(null);
            }}
            className="px-2.5 py-1 rounded-md font-medium flex items-center gap-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            <span>{lang === 'id' ? 'Selesai Ubah' : 'Quit Editing'}</span>
          </button>
        </div>
      ) : linkEditMode ? (
        <div className="absolute top-[132px] sm:top-14 left-1/2 -translate-x-1/2 z-[500] flex items-center gap-2.5 px-3 py-1.5 bg-[#090E17] border border-cyan-500/40 text-white text-xs rounded-lg shadow-lg max-w-[calc(100%-1rem)]">
          <span>
            {linkEditMode.kind === 'redraw'
              ? lang === 'en'
                ? `Redrawing ${linkEditMode.linkId}: click path vertices then target node`
                : `Gambar ulang ${linkEditMode.linkId}: klik jalur lalu node tujuan`
              : linkEditMode.newFromNodeId
                ? lang === 'en'
                  ? `Reconnect ${linkEditMode.linkId} from ${linkEditMode.newFromNodeId}: click target node`
                  : `Sambungkan ulang ${linkEditMode.linkId} dari ${linkEditMode.newFromNodeId}: klik node tujuan`
                : lang === 'en'
                  ? `Reconnect ${linkEditMode.linkId}: click new start node`
                  : `Sambungkan ulang ${linkEditMode.linkId}: klik node awal baru`}
          </span>
          <button
            type="button"
            onClick={() => {
              onUpdateLinkEditMode(null);
              setDraftVertices([]);
            }}
            aria-label={lang === 'id' ? 'Batalkan edit link' : 'Cancel link edit'}
            className="text-cyan-300 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : null}

      {/* Touch Mode Quick Action Bar (soft frosted bar, lowered thumb-zone position, wakes on touch & auto-hides after 15s) */}
      {isTouchMode && !linkEditMode && (
        (() => {
          const showConnectNode = Boolean(connectingCustomerId);
          const showSelectChips = !connectingCustomerId && activeTool === 'select';
          const showPipeMenuBtn = showSelectChips && Boolean(selectedSinglePipeId);
          const showLinkChips =
            !connectingCustomerId &&
            (activeTool === 'pipe' || activeTool === 'pump' || activeTool === 'valve');
          const showNodeChips =
            !connectingCustomerId &&
            (activeTool === 'junction' || activeTool === 'reservoir' || activeTool === 'tank');

          if (!showConnectNode && !showSelectChips && !showLinkChips && !showNodeChips) {
            return null;
          }

          const keepVisible =
            touchMultiSelect ||
            touchBypassSplit ||
            touchChainedDraw ||
            touchConnectToNode ||
            Boolean(connectingCustomerId) ||
            Boolean(draftLinkStart);
          const isBarVisible = touchBarAwake || keepVisible;
          const hasBottomBanner = Boolean(bottomInstructionText);
          const positionClass = hasBottomBanner
            ? 'bottom-[90px] sm:bottom-[118px]'
            : 'bottom-[64px] sm:bottom-[68px]';

          return (
            <div
              data-testid="touch-action-bar"
              data-visible={isBarVisible ? 'true' : 'false'}
              aria-hidden={!isBarVisible}
              className={`absolute ${positionClass} left-1/2 -translate-x-1/2 z-[500] flex flex-wrap justify-center items-center gap-0.5 rounded-[8px] bg-white/98 dark:bg-[#0D1524]/98 border border-slate-200 dark:border-slate-700 shadow-[0_4px_12px_-2px_rgba(15,23,42,0.14)] dark:shadow-[0_6px_16px_-2px_rgba(0,0,0,0.55)] p-1 text-[12px] tracking-[-0.01em] max-w-[calc(100%-1.5rem)] transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none ${
                isBarVisible
                  ? 'opacity-100 translate-y-0 pointer-events-auto'
                  : 'opacity-0 translate-y-2 pointer-events-none'
              }`}
            >
              {showConnectNode && (
                <button
                  type="button"
                  data-testid="touch-connect-node-toggle"
                  aria-pressed={touchConnectToNode}
                  tabIndex={isBarVisible ? 0 : -1}
                  onClick={() => {
                    wakeTouchBar();
                    setTouchConnectToNode((v) => !v);
                  }}
                  className={`min-h-[38px] px-3.5 rounded-lg font-medium whitespace-nowrap select-none transition-colors duration-150 flex items-center gap-1.5 ${
                    touchConnectToNode
                      ? 'bg-[#0B6E8C]/12 dark:bg-cyan-400/15 text-[#0B6E8C] dark:text-cyan-200'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] active:bg-slate-900/[0.08] dark:active:bg-white/[0.1]'
                  }`}
                >
                  {touchConnectToNode ? (
                    <Check className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <LocateFixed className="w-3.5 h-3.5 shrink-0 opacity-70" />
                  )}
                  <span>{lang === 'id' ? 'Sambung ke Node' : 'Connect to Node'}</span>
                </button>
              )}

              {showSelectChips && (
                <button
                  type="button"
                  data-testid="touch-multiselect-toggle"
                  aria-pressed={touchMultiSelect}
                  tabIndex={isBarVisible ? 0 : -1}
                  onClick={() => {
                    wakeTouchBar();
                    setTouchMultiSelect((v) => !v);
                  }}
                  className={`min-h-[38px] px-3.5 rounded-lg font-medium whitespace-nowrap select-none transition-colors duration-150 flex items-center gap-1.5 ${
                    touchMultiSelect
                      ? 'bg-[#0B6E8C]/12 dark:bg-cyan-400/15 text-[#0B6E8C] dark:text-cyan-200'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] active:bg-slate-900/[0.08] dark:active:bg-white/[0.1]'
                  }`}
                >
                  {touchMultiSelect && <Check className="w-3.5 h-3.5 shrink-0" />}
                  <span>{lang === 'id' ? 'Multi pilih' : 'Multi select'}</span>
                </button>
              )}

              {showPipeMenuBtn && (
                <>
                  <span
                    aria-hidden="true"
                    className="h-5 w-px bg-slate-900/10 dark:bg-white/10 mx-0.5 shrink-0"
                  />
                  <button
                    type="button"
                    data-testid="touch-pipe-menu-btn"
                    tabIndex={isBarVisible ? 0 : -1}
                    onClick={() => {
                      wakeTouchBar();
                      openSelectedPipeContextMenu();
                    }}
                    className="min-h-[38px] px-3 rounded-lg font-medium whitespace-nowrap select-none transition-colors duration-150 text-slate-700 dark:text-slate-200 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] active:bg-slate-900/[0.08] dark:active:bg-white/[0.1] flex items-center gap-1.5"
                  >
                    <MoreVertical className="w-3.5 h-3.5 shrink-0 opacity-70" />
                    <span>{lang === 'id' ? 'Menu pipa' : 'Pipe menu'}</span>
                  </button>
                </>
              )}

              {showLinkChips && activeTool === 'pipe' && (
                <button
                  type="button"
                  data-testid="touch-chained-toggle"
                  aria-pressed={touchChainedDraw}
                  tabIndex={isBarVisible ? 0 : -1}
                  onClick={() => {
                    wakeTouchBar();
                    setTouchChainedDraw((v) => !v);
                  }}
                  className={`min-h-[38px] px-3.5 rounded-lg font-medium whitespace-nowrap select-none transition-colors duration-150 flex items-center gap-1.5 ${
                    touchChainedDraw
                      ? 'bg-[#0B6E8C]/12 dark:bg-cyan-400/15 text-[#0B6E8C] dark:text-cyan-200'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] active:bg-slate-900/[0.08] dark:active:bg-white/[0.1]'
                  }`}
                >
                  {touchChainedDraw && <Check className="w-3.5 h-3.5 shrink-0" />}
                  <span>{lang === 'id' ? 'Berantai' : 'Chained'}</span>
                </button>
              )}

              {(showLinkChips || showNodeChips) && (
                <>
                  {showLinkChips && activeTool === 'pipe' && (
                    <span
                      aria-hidden="true"
                      className="h-5 w-px bg-slate-900/10 dark:bg-white/10 mx-0.5 shrink-0"
                    />
                  )}
                  <button
                    type="button"
                    data-testid="touch-bypass-split-toggle"
                    aria-pressed={touchBypassSplit}
                    tabIndex={isBarVisible ? 0 : -1}
                    onClick={() => {
                      wakeTouchBar();
                      setTouchBypassSplit((v) => !v);
                    }}
                    className={`min-h-[38px] px-3.5 rounded-lg font-medium whitespace-nowrap select-none transition-colors duration-150 flex items-center gap-1.5 ${
                      touchBypassSplit
                        ? 'bg-amber-500/14 dark:bg-amber-400/15 text-amber-800 dark:text-amber-200'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] active:bg-slate-900/[0.08] dark:active:bg-white/[0.1]'
                    }`}
                  >
                    {touchBypassSplit && <Check className="w-3.5 h-3.5 shrink-0" />}
                    <span>{lang === 'id' ? 'Lewati potong' : 'No auto-split'}</span>
                  </button>
                </>
              )}

              {showLinkChips && draftLinkStart && (
                <>
                  <span
                    aria-hidden="true"
                    className="h-5 w-px bg-slate-900/10 dark:bg-white/10 mx-0.5 shrink-0"
                  />
                  <button
                    type="button"
                    data-testid="touch-finish-link-btn"
                    disabled={draftVertices.length === 0}
                    tabIndex={isBarVisible ? 0 : -1}
                    onClick={() => {
                      wakeTouchBar();
                      finishDraftLink();
                    }}
                    className="min-h-[38px] px-3.5 rounded-lg font-medium whitespace-nowrap select-none bg-[#0B6E8C]/12 dark:bg-cyan-400/15 text-[#0B6E8C] dark:text-cyan-200 disabled:opacity-35 disabled:cursor-not-allowed flex items-center gap-1 transition-colors duration-150"
                  >
                    <Check className="w-3.5 h-3.5 shrink-0" />
                    <span>{lang === 'id' ? 'Selesai' : 'Done'}</span>
                  </button>
                  <button
                    type="button"
                    data-testid="touch-cancel-link-btn"
                    tabIndex={isBarVisible ? 0 : -1}
                    onClick={() => {
                      wakeTouchBar();
                      setDraftLinkStart(null);
                      setDraftVertices([]);
                      pipeSnapPreviewRef.current = null;
                      setPipeSnapPreview(null);
                    }}
                    className="min-h-[38px] px-3 rounded-lg font-medium whitespace-nowrap select-none text-slate-600 dark:text-slate-300 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.06] transition-colors duration-150"
                  >
                    {lang === 'id' ? 'Batal' : 'Cancel'}
                  </button>
                </>
              )}
            </div>
          );
        })()
      )}

      {/* Bottom-Center Floating Contextual Instruction Banner */}
      {bottomInstructionText && (
        <div
          data-testid="map-bottom-instruction-banner"
          className={`indopanet-hud items-center gap-2 absolute bottom-20 sm:bottom-[72px] left-1/2 -translate-x-1/2 z-[500] rounded-lg px-3 sm:px-3.5 py-1.5 text-[11px] sm:text-[11.5px] text-slate-700 dark:text-slate-200 max-w-[min(540px,calc(100%-1rem))] sm:max-w-[min(540px,calc(100%-140px))] ${
            connectingCustomerId || draftLinkStart ? 'flex' : 'hidden sm:flex'
          }`}
        >
          <span className="leading-snug">{bottomInstructionText}</span>
          {connectingCustomerId ? (
            <button
              type="button"
              onClick={() => onCancelCustomerConnect?.()}
              aria-label={lang === 'id' ? 'Batalkan sambungkan pelanggan' : 'Cancel customer connect'}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            draftLinkStart && (
              <button
                type="button"
                onClick={() => {
                  setDraftLinkStart(null);
                  setDraftVertices([]);
                }}
                aria-label={lang === 'id' ? 'Batalkan gambar' : 'Cancel drawing'}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )
          )}
        </div>
      )}

      {/* Mobile Legend Toggle & Popover (<sm) */}
      {showMapLegends && (nodeColorBy !== 'none' || (linkColorBy !== 'none' && linkColorBy !== 'status')) && (
        <div className="sm:hidden absolute top-[132px] left-2 z-[500] pointer-events-auto">
          <button
            type="button"
            onClick={() => setMobileLegendOpen((v) => !v)}
            aria-expanded={mobileLegendOpen}
            aria-label={lang === 'id' ? 'Tampilkan legenda peta' : 'Toggle map legend'}
            className="indopanet-hud px-2 py-1 rounded-md text-[10.5px] font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1"
          >
            <SlidersHorizontal className="w-3 h-3 text-[#0B6E8C] dark:text-cyan-400" />
            <span>{lang === 'id' ? 'Legenda' : 'Legend'}</span>
          </button>
          {mobileLegendOpen && (
            <div className="mt-1.5 flex flex-col gap-1.5 w-[min(210px,calc(100vw-1rem))] max-h-[45dvh] overflow-y-auto">
              {nodeColorBy !== 'none' && (
                <div className="indopanet-hud rounded-lg p-2 text-[11px]">
                  <div className="font-bold text-slate-900 dark:text-slate-100 truncate mb-1.5">
                    {nodeLegendTitle}
                  </div>
                  <div className="w-full h-2.5 rounded-[2px] overflow-hidden flex flex-row">
                    {nodeRangeMode === 'continuous' ? (
                      <div
                        className="w-full h-full"
                        style={{ background: `linear-gradient(90deg, ${nodeScale.colors.join(', ')})` }}
                      />
                    ) : (
                      nodeScale.colors.map((hex, idx) => (
                        <div key={`${hex}-${idx}`} className="flex-1 h-full" style={{ backgroundColor: hex }} />
                      ))
                    )}
                  </div>
                  <div className="relative w-full h-3 mt-1">
                    {formatLegendBreaks(nodeScale.breaks, lang).map((label, idx) => (
                      <span
                        key={idx}
                        style={{ left: `${((idx + 1) * 100) / Math.max(2, nodeScale.colors.length)}%` }}
                        className="absolute top-0 -translate-x-1/2 text-[9.5px] font-medium tabular-nums text-slate-800 dark:text-slate-200 leading-none whitespace-nowrap"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {linkColorBy !== 'none' && linkColorBy !== 'status' && (
                <div className="indopanet-hud rounded-lg p-2 text-[11px]">
                  <div className="font-bold text-slate-900 dark:text-slate-100 truncate mb-1.5">
                    {linkLegendTitle}
                  </div>
                  <div className="w-full h-2.5 rounded-[2px] overflow-hidden flex flex-row">
                    {linkRangeMode === 'continuous' ? (
                      <div
                        className="w-full h-full"
                        style={{ background: `linear-gradient(90deg, ${linkScale.colors.join(', ')})` }}
                      />
                    ) : (
                      linkScale.colors.map((hex, idx) => (
                        <div key={`${hex}-${idx}`} className="flex-1 h-full" style={{ backgroundColor: hex }} />
                      ))
                    )}
                  </div>
                  <div className="relative w-full h-3 mt-1">
                    {formatLegendBreaks(linkScale.breaks, lang).map((label, idx) => (
                      <span
                        key={idx}
                        style={{ left: `${((idx + 1) * 100) / Math.max(2, linkScale.colors.length)}%` }}
                        className="absolute top-0 -translate-x-1/2 text-[9.5px] font-medium tabular-nums text-slate-800 dark:text-slate-200 leading-none whitespace-nowrap"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Top-Left Horizontal Stacked Collapsible Legend Cards (Supports 3..7 classes cleanly) */}
      {showMapLegends && (nodeColorBy !== 'none' || (linkColorBy !== 'none' && linkColorBy !== 'status')) && (
        <div
          data-testid="map-floating-legends"
          className="hidden sm:flex flex-col gap-2 absolute top-16 left-3 z-[500] w-[200px] md:w-[220px] max-w-[calc(100%-1.5rem)] pointer-events-auto"
        >
          {nodeColorBy !== 'none' && (
            <div className="indopanet-hud rounded-lg p-2.5">
              <button
                type="button"
                onClick={() => setNodeLegendCollapsed((v) => !v)}
                className="w-full flex items-center justify-between gap-1 text-left text-xs font-bold text-slate-900 dark:text-slate-100"
              >
                <span className="truncate">{nodeLegendTitle}</span>
                {nodeLegendCollapsed ? (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                )}
              </button>
              {!nodeLegendCollapsed && (
                <div className="mt-2">
                  {nodeRangeMode === 'continuous' ? (
                    <div
                      className="w-full h-3 rounded-[3px]"
                      style={{
                        background: `linear-gradient(90deg, ${nodeScale.colors.join(', ')})`,
                      }}
                    />
                  ) : (
                    <div className="w-full h-3 rounded-[3px] overflow-hidden flex flex-row">
                      {nodeScale.colors.map((hex, idx) => (
                        <div key={`${hex}-${idx}`} className="flex-1 h-full" style={{ backgroundColor: hex }} />
                      ))}
                    </div>
                  )}
                  <div className="relative w-full h-3.5 mt-1">
                    {formatLegendBreaks(nodeScale.breaks, lang).map((label, idx) => (
                      <span
                        key={idx}
                        style={{ left: `${((idx + 1) * 100) / Math.max(2, nodeScale.colors.length)}%` }}
                        className="absolute top-0 -translate-x-1/2 text-[10.5px] font-medium tabular-nums text-slate-800 dark:text-slate-200 leading-none whitespace-nowrap"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {linkColorBy !== 'none' && linkColorBy !== 'status' && (
            <div className="indopanet-hud rounded-lg p-2.5">
              <button
                type="button"
                onClick={() => setLinkLegendCollapsed((v) => !v)}
                className="w-full flex items-center justify-between gap-1 text-left text-xs font-bold text-slate-900 dark:text-slate-100"
              >
                <span className="truncate">{linkLegendTitle}</span>
                {linkLegendCollapsed ? (
                  <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                )}
              </button>
              {!linkLegendCollapsed && (
                <div className="mt-2">
                  {linkRangeMode === 'continuous' ? (
                    <div
                      className="w-full h-3 rounded-[3px]"
                      style={{
                        background: `linear-gradient(90deg, ${linkScale.colors.join(', ')})`,
                      }}
                    />
                  ) : (
                    <div className="w-full h-3 rounded-[3px] overflow-hidden flex flex-row">
                      {linkScale.colors.map((hex, idx) => (
                        <div key={`${hex}-${idx}`} className="flex-1 h-full" style={{ backgroundColor: hex }} />
                      ))}
                    </div>
                  )}
                  <div className="relative w-full h-3.5 mt-1">
                    {formatLegendBreaks(linkScale.breaks, lang).map((label, idx) => (
                      <span
                        key={idx}
                        style={{ left: `${((idx + 1) * 100) / Math.max(2, linkScale.colors.length)}%` }}
                        className="absolute top-0 -translate-x-1/2 text-[10.5px] font-medium tabular-nums text-slate-800 dark:text-slate-200 leading-none whitespace-nowrap"
                      >
                        {label}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Bottom-Left Compact Basemap Thumbnail Switcher */}
      <div className="absolute bottom-3 sm:bottom-4 left-2 sm:left-3 z-[500] flex items-end gap-2">
        <div className="relative">
          <button
            type="button"
            data-testid="basemap-switcher-btn"
            onClick={() => setBasemapMenuOpen((v) => !v)}
            aria-label={lang === 'id' ? 'Ganti Peta Dasar' : 'Switch Basemap'}
            title={BASEMAP_CONFIG[basemap].label}
            className="min-w-[70px] sm:min-w-[78px] h-11 sm:h-12 rounded-md border-2 border-white dark:border-slate-700 shadow-md overflow-hidden flex items-end justify-center text-[9px] font-semibold text-white bg-slate-800"
            style={{ background: BASEMAP_CONFIG[basemap].previewStyle }}
          >
            <span className="w-full text-center bg-black/65 py-0.5 px-1.5 whitespace-nowrap">
              {BASEMAP_CONFIG[basemap].label}
            </span>
          </button>

          {basemapMenuOpen && (
            <div
              data-testid="basemap-switcher-menu"
              className="indopanet-hud absolute bottom-14 left-0 w-52 max-w-[calc(100vw-1.5rem)] rounded-lg py-1.5 z-[520]"
            >
              {(Object.keys(BASEMAP_CONFIG) as BasemapStyle[]).map((key) => {
                const cfg = BASEMAP_CONFIG[key];
                return (
                  <button
                    key={key}
                    type="button"
                    data-testid={`basemap-option-${key}`}
                    onClick={() => {
                      onChangeBasemap(key);
                      setBasemapMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-1.5 text-xs flex items-center gap-2.5 transition-colors ${
                      basemap === key
                        ? 'bg-[#0B6E8C]/10 dark:bg-cyan-500/15 text-[#0B6E8C] dark:text-cyan-300 font-semibold'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <span
                      className="w-6 h-4 rounded border border-white/70 dark:border-slate-600 shadow-sm shrink-0"
                      style={{ background: cfg.previewStyle }}
                    />
                    <span className="truncate">{cfg.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {heatmapConfig?.enabled && heatmapLegendInfo && (
          <div
            data-testid="map-heatmap-legend"
            className="indopanet-hud hidden sm:flex flex-col gap-1 rounded-md px-2.5 py-1.5 min-w-[188px] max-w-[240px]"
          >
            <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-slate-700 dark:text-slate-200 leading-none">
              <span className="truncate">
                {getHeatmapMetricLabel(heatmapConfig.metric, lang)}
              </span>
              <span className="font-mono text-[9.5px] font-normal text-slate-500 dark:text-slate-400 shrink-0">
                IDW · {heatmapLegendInfo.sampleCount}
              </span>
            </div>
            <div
              className="h-2 w-full rounded-sm border border-black/10 dark:border-white/15"
              style={{
                background: `linear-gradient(90deg, ${(
                  COLOR_RAMPS[heatmapConfig.rampId]?.colors ?? COLOR_RAMPS['epanet-jet'].colors
                ).join(', ')})`,
              }}
            />
            <div className="flex items-center justify-between text-[9.5px] font-mono tabular-nums text-slate-600 dark:text-slate-300 leading-none">
              <span>
                {lang === 'id'
                  ? heatmapLegendInfo.domainMin.toFixed(1).replace('.', ',')
                  : heatmapLegendInfo.domainMin.toFixed(1)}
              </span>
              <span>
                {heatmapConfig.metric === 'deltaPressure'
                  ? lang === 'en'
                    ? '0.0'
                    : '0,0'
                  : lang === 'id'
                    ? ((heatmapLegendInfo.domainMin + heatmapLegendInfo.domainMax) * 0.5)
                        .toFixed(1)
                        .replace('.', ',')
                    : ((heatmapLegendInfo.domainMin + heatmapLegendInfo.domainMax) * 0.5).toFixed(1)}
              </span>
              <span>
                {(() => {
                  const raw = heatmapLegendInfo.domainMax.toFixed(1);
                  const txt = lang === 'id' ? raw.replace('.', ',') : raw;
                  const prefix =
                    heatmapConfig.metric === 'deltaPressure' && heatmapLegendInfo.domainMax > 0
                      ? '+'
                      : '';
                  return `${prefix}${txt} ${getHeatmapMetricUnit(heatmapConfig.metric, network)}`;
                })()}
              </span>
            </div>
          </div>
        )}

        {highlightedCriticality && (
          <div
            data-testid="map-isolation-legend"
            className="indopanet-hud hidden sm:flex flex-col gap-1 rounded-md px-2.5 py-1.5 min-w-[188px] max-w-[240px]"
          >
            <div className="flex items-center justify-between gap-2 text-[10px] font-semibold text-rose-700 dark:text-rose-300 leading-none">
              <span className="truncate">
                {lang === 'en' ? 'Valve Isolation:' : 'Isolasi Katup:'}{' '}
                <span className="font-mono">{highlightedCriticality.targetLinkId}</span>
              </span>
            </div>
            <div className="flex items-center gap-3 text-[9.5px] text-slate-600 dark:text-slate-300 leading-none">
              <span className="inline-flex items-center gap-1">
                <span className="inline-block w-2.5 h-1.5 rounded-sm bg-rose-600" />
                {lang === 'en' ? 'Closed' : 'Ditutup'}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="inline-block w-2.5 h-1.5 rounded-sm bg-amber-500" />
                {lang === 'en' ? 'Isolated' : 'Terputus'}
              </span>
            </div>
            <div className="text-[9.5px] font-mono tabular-nums text-slate-500 dark:text-slate-400 leading-none">
              {highlightedCriticality.isolatedNodeIds.length} node ·{' '}
              {highlightedCriticality.isolatedLinkIds.length}{' '}
              {lang === 'en' ? 'pipes' : 'pipa'}
            </div>
          </div>
        )}
      </div>

      {/* Bottom-Right Map Controls + Real-Time Cursor DEM Elevation Readout */}
      <div className="absolute bottom-6 sm:bottom-7 right-2 sm:right-3 z-[500] flex flex-col items-end gap-2">
        <button
          type="button"
          onClick={fitToNetwork}
          aria-label={lang === 'id' ? 'Fokus ke jaringan' : 'Fit to network'}
          title={
            Object.keys(network.nodes).length > 0
              ? lang === 'id'
                ? 'Fokus ke jaringan'
                : 'Fit to network'
              : lang === 'id'
                ? 'Fokus Indonesia'
                : 'Fit Indonesia'
          }
          className="indopanet-hud p-2 text-[#0B6E8C] dark:text-cyan-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <LocateFixed className="w-4 h-4" />
        </button>

        <div className="indopanet-hud flex flex-col rounded-lg overflow-hidden">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn(1, { animate: !isZoomAnimatingRef.current })}
            aria-label={lang === 'id' ? 'Perbesar peta' : 'Zoom in'}
            className="p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border-b border-slate-200/80 dark:border-slate-700/80 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
          <div
            data-testid="map-zoom-level"
            className="px-1 py-0.5 text-[9px] font-mono text-center text-slate-500 dark:text-slate-400 border-b border-slate-200/80 dark:border-slate-700/80 tabular-nums"
          >
            {currentZoom.toFixed(1)}z
          </div>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut(1, { animate: !isZoomAnimatingRef.current })}
            aria-label={lang === 'id' ? 'Perkecil peta' : 'Zoom out'}
            className="p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        <CursorDemReadout
          lang={lang}
          elevationSource={elevationSource}
          datumOffsetM={datumOffsetM}
          userDem={userDem}
          flowUnits={network.options.flowUnits}
          specificGravity={network.options.specificGravity}
          displayLengthUnit={displayLengthUnitProp}
          preferredUtmZone={network.coordinateBounds?.preferredUtmZone}
          displayCrs={network.coordinateBounds?.displayCrs}
          cursorListenerRef={cursorListenerRef}
          initialPos={hoverPosRef.current ?? mapCenterPosRef.current}
          onToggleDisplayCrs={onToggleDisplayCrs}
          onToggleDisplayLengthUnit={onToggleDisplayLengthUnit}
        />
      </div>

      {/* Right-Click Floating Context Menu on Pipe */}
      {pipeContextMenu && (
        <div
          ref={pipeContextMenuRef}
          role="menu"
          data-testid="pipe-context-menu"
          aria-label={lang === 'id' ? `Menu Pipa ${pipeContextMenu.linkId}` : `Pipe ${pipeContextMenu.linkId} Menu`}
          style={{ left: pipeContextMenu.x, top: pipeContextMenu.y }}
          className="indopanet-hud absolute z-[650] w-56 rounded-lg py-1 text-xs overflow-hidden"
        >
          <div className="px-3 py-1.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
            <span className="font-mono font-bold text-[11px] text-[#0B6E8C] dark:text-cyan-400">
              {lang === 'id' ? 'Pipa' : 'Pipe'} {pipeContextMenu.linkId}
            </span>
            <button
              type="button"
              onClick={() => setPipeContextMenu(null)}
              aria-label={lang === 'id' ? 'Tutup menu' : 'Close menu'}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            type="button"
            role="menuitem"
            data-testid="ctx-show-elevation-profile"
            onClick={() => {
              const targetId = pipeContextMenu.linkId;
              setPipeContextMenu(null);
              onShowElevationProfile?.(targetId);
            }}
            className="w-full text-left px-3 py-2 flex items-center gap-2 text-slate-800 dark:text-slate-100 hover:bg-rose-50 dark:hover:bg-rose-950/50 hover:text-rose-800 dark:hover:text-rose-200 font-medium transition-colors"
          >
            <Mountain className="w-3.5 h-3.5 text-red-700 dark:text-red-400 shrink-0" />
            <span>
              {lang === 'id' ? 'Tampilkan Profil Ketinggian' : 'Show Elevation Profile'}
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="ctx-edit-vertices"
            onClick={() => {
              const targetId = pipeContextMenu.linkId;
              setPipeContextMenu(null);
              setVertexToolMode('move');
              setSelectedVertexIdx(null);
              onSelectAssets([{ kind: 'link', id: targetId }]);
              onUpdateLinkEditMode({ kind: 'vertices', linkId: targetId });
            }}
            className="w-full text-left px-3 py-2 flex items-center gap-2 text-slate-800 dark:text-slate-100 hover:bg-slate-100/80 dark:hover:bg-sky-950/50 hover:text-sky-800 dark:hover:text-cyan-200 font-medium transition-colors"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              aria-hidden="true"
              className="text-sky-600 dark:text-cyan-400 shrink-0"
            >
              <path d="M2 12L8 4L14 11" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="6" y="2" width="4" height="4" fill="white" stroke="currentColor" strokeWidth="1.5" />
            </svg>
            <span>{lang === 'id' ? 'Simpul Pipa (Vertices)' : 'Edit Vertices'}</span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="ctx-select-pipe"
            onClick={() => {
              const targetId = pipeContextMenu.linkId;
              setPipeContextMenu(null);
              onSelectAssets([{ kind: 'link', id: targetId }]);
            }}
            className="w-full text-left px-3 py-1.5 flex items-center gap-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors"
          >
            <MousePointer2 className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 shrink-0" />
            <span>{lang === 'id' ? 'Pilih Pipa di Inspector' : 'Select Pipe in Inspector'}</span>
          </button>
        </div>
      )}

      {/* EPANET-style Right-Click Vertex Editing Context Menu */}
      {vertexContextMenu && (
        <div
          ref={vertexContextMenuRef}
          role="menu"
          data-testid="vertex-context-menu"
          aria-label={
            lang === 'id'
              ? `Menu Vertex Pipa ${vertexContextMenu.linkId}`
              : `Pipe ${vertexContextMenu.linkId} Vertex Menu`
          }
          style={{ left: vertexContextMenu.x, top: vertexContextMenu.y }}
          className="indopanet-hud absolute z-[660] w-44 rounded-lg py-1 text-[13px] text-slate-900 dark:text-slate-100 overflow-hidden"
        >
          <button
            type="button"
            role="menuitem"
            data-testid="vertex-ctx-add"
            onClick={() => {
              const { linkId, latLng } = vertexContextMenu;
              setVertexContextMenu(null);
              const insertedIdx = onInsertPipeVertex?.(linkId, latLng, { snapToSegment: true });
              if (insertedIdx !== null && insertedIdx !== undefined) {
                setSelectedVertexIdx(insertedIdx);
              }
              setVertexToolMode('move');
            }}
            className="w-full text-left px-4 py-1.5 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors"
          >
            {lang === 'id' ? 'Tambah Simpul' : 'Add Vertex'}
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="vertex-ctx-delete"
            disabled={vertexContextMenu.vertexIndex === null}
            onClick={() => {
              const { linkId, vertexIndex } = vertexContextMenu;
              setVertexContextMenu(null);
              if (vertexIndex !== null) {
                onDeletePipeVertex?.(linkId, vertexIndex);
                setSelectedVertexIdx(null);
              }
            }}
            className="w-full text-left px-4 py-1.5 hover:bg-rose-50 dark:hover:bg-rose-950/50 disabled:text-slate-400 dark:disabled:text-slate-600 disabled:hover:bg-transparent disabled:cursor-not-allowed transition-colors"
          >
            {lang === 'id' ? 'Hapus Simpul' : 'Delete Vertex'}
          </button>
          <div className="my-1 border-t border-slate-200 dark:border-slate-700" />
          <button
            type="button"
            role="menuitem"
            data-testid="vertex-ctx-quit"
            onClick={() => {
              setVertexContextMenu(null);
              setVertexToolMode('move');
              setSelectedVertexIdx(null);
              onUpdateLinkEditMode(null);
            }}
            className="w-full text-left px-4 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {lang === 'id' ? 'Selesai Ubah' : 'Quit Editing'}
          </button>
        </div>
      )}

      {/* Right-Click Floating Context Menu to Copy WGS84 Coordinates */}
      {mapContextMenu && (
        <div
          ref={mapContextMenuRef}
          role="menu"
          data-testid="map-context-menu"
          aria-label={
            lang === 'id'
              ? 'Menu Koordinat WGS84 Peta'
              : 'Map WGS84 Coordinates Menu'
          }
          style={{ left: mapContextMenu.x, top: mapContextMenu.y }}
          className="indopanet-hud absolute z-[720] w-[248px] rounded-[8px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1524] shadow-[0_6px_18px_-4px_rgba(15,23,42,0.16)] py-1 text-xs overflow-hidden"
        >
          <div className="px-3 py-1.5 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="font-semibold text-[11px] tracking-wide text-[#0B6E8C] dark:text-cyan-400">
              WGS84 (EPSG:4326)
            </span>
            <button
              type="button"
              onClick={() => setMapContextMenu(null)}
              aria-label={lang === 'id' ? 'Tutup menu' : 'Close menu'}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <div
            data-testid="map-ctx-coord-preview"
            className="px-3 py-1.5 bg-slate-50/90 dark:bg-slate-900/70 border-b border-slate-200/70 dark:border-slate-800 font-mono text-[11px] text-slate-700 dark:text-slate-200 tabular-nums select-all"
          >
            {mapContextMenu.lat.toFixed(6)}, {mapContextMenu.lng.toFixed(6)}
          </div>
          <button
            type="button"
            role="menuitem"
            data-testid="map-ctx-copy-latlng"
            onClick={() => {
              void handleCopyWgs84(mapContextMenu.lat, mapContextMenu.lng, 'latlng');
            }}
            className="w-full text-left px-3 py-2 flex items-center gap-2 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-[#0B6E8C] dark:hover:text-cyan-300 font-medium transition-colors"
          >
            <Copy className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
            <span>
              {lang === 'id' ? 'Salin Koordinat (Lat, Lng)' : 'Copy Coordinates (Lat, Lng)'}
            </span>
          </button>
          <button
            type="button"
            role="menuitem"
            data-testid="map-ctx-copy-lnglat"
            onClick={() => {
              void handleCopyWgs84(mapContextMenu.lat, mapContextMenu.lng, 'lnglat');
            }}
            className="w-full text-left px-3 py-1.5 flex items-center gap-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 hover:text-[#0B6E8C] dark:hover:text-cyan-300 transition-colors"
          >
            <Copy className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
            <span>
              {lang === 'id'
                ? 'Salin (Lng, Lat / GeoJSON)'
                : 'Copy (Lng, Lat / GeoJSON)'}
            </span>
          </button>
        </div>
      )}
    </div>
  );
});
