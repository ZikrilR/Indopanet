import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Activity,
  BoxSelect,
  ChevronDown,
  ChevronRight,
  Circle,
  Database,
  GitMerge,
  Home,
  LocateFixed,
  MapPin,
  Minus,
  MousePointer2,
  Mountain,
  Plus,
  Search,
  SlidersHorizontal,
  Triangle,
  X,
} from 'lucide-react';
import {
  AreaSelectionMode,
  AssetSelectionItem,
  BasemapStyle,
  ColorRampId,
  CustomMapLayer,
  ElevationSourceId,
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
} from '../engine/types';
import { INDONESIA_FULL_BOUNDS } from '../engine/pipeLibraryPresets';
import { computeZoneSummaries } from '../engine/reviewAndTools';
import { getUnitConversion } from '../engine/units';
import {
  filterIndonesianCities,
  IndonesianRegionEntry,
  sampleActiveDemElevationMeters,
  searchIndonesianRegionsOnline,
} from '../services/elevationService';
import { detectNaturalUtmZone, latLngToUtm } from '../engine/utmProjection';
import {
  classifyValueColor,
  computeClassifiedScale,
  computeNodeRadiusPx,
  formatLegendBreak,
} from '../utils/colorScales';

export type LinkEditMode =
  | { kind: 'redraw'; linkId: string }
  | { kind: 'reconnect'; linkId: string; newFromNodeId?: string };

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
  showCustomerPoints: boolean;
  showFlowArrows: boolean;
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
  focusTarget: { lat: number; lng: number; zoom?: number; ts: number } | null;
  linkEditMode: LinkEditMode | null;
  onUpdateLinkEditMode: (mode: LinkEditMode | null) => void;
  onCreateNode: (type: 'junction' | 'reservoir' | 'tank', lat: number, lng: number) => void;
  onAutoSplitPipe: (pipeId: string, splitLatLng: LatLngPoint, silent?: boolean) => string | null;
  onCreateCustomerPoint: (lat: number, lng: number) => void;
  onMoveNode: (nodeId: string, lat: number, lng: number) => void;
  onCreateLink: (
    type: 'pipe' | 'pump' | 'valve',
    fromNode: string,
    toNode: string,
    vertices: LatLngPoint[]
  ) => void;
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
  onStatusToast: (msg: string) => void;
  onViewportChange?: (viewport: { lat: number; lng: number; zoom: number }) => void;
  onToggleDisplayCrs?: () => void;
  bannerMessage: string | null;
  onDismissBanner: () => void;
  darkMode: boolean;
}

const BASEMAP_CONFIG: Record<
  BasemapStyle,
  { label: string; url?: string; attribution?: string; maxZoom: number; previewBg: string }
> = {
  'carto-light': {
    label: 'Monochrome',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri, HERE, Garmin',
    maxZoom: 16,
    previewBg: '#e2e8f0',
  },
  osm: {
    label: 'OpenStreetMap',
    url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
    maxZoom: 19,
    previewBg: '#cbd5e1',
  },
  'carto-dark': {
    label: 'Dark Canvas',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri, HERE, Garmin',
    maxZoom: 16,
    previewBg: '#1e293b',
  },
  satellite: {
    label: 'Satellite',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri World Imagery',
    maxZoom: 19,
    previewBg: '#14532d',
  },
  topo: {
    label: 'Topography',
    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
    attribution: '&copy; Esri World Topo Map',
    maxZoom: 19,
    previewBg: '#d9f99d',
  },
  'cad-grid': {
    label: 'CAD Grid',
    maxZoom: 21,
    previewBg: '#f8fafc',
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

export const GisNetworkCanvas: React.FC<GisNetworkCanvasProps> = ({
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
  showCustomerPoints,
  showFlowArrows,
  elevationSource,
  datumOffsetM,
  userDem,
  gisOverlay,
  customMapLayers = [],
  sensorObservations = [],
  highlightedCriticality = null,
  focusTarget,
  linkEditMode,
  onUpdateLinkEditMode,
  onCreateNode,
  onAutoSplitPipe,
  onCreateCustomerPoint,
  onMoveNode,
  onCreateLink,
  onReconnectLinkEndpoints,
  onRedrawLinkGeometry,
  onStatusToast,
  onViewportChange,
  onToggleDisplayCrs,
  bannerMessage,
  onDismissBanner,
  darkMode,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapDivRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const customTileLayersRef = useRef<Record<string, L.TileLayer>>({});

  const [basemapMenuOpen, setBasemapMenuOpen] = useState(false);
  const [nodeLegendCollapsed, setNodeLegendCollapsed] = useState(false);
  const [linkLegendCollapsed, setLinkLegendCollapsed] = useState(false);

  // City / Region Search state (separate from Ctrl+K Asset Search)
  const [cityQuery, setCityQuery] = useState('');
  const [citySuggestions, setCitySuggestions] = useState<IndonesianRegionEntry[]>(() =>
    filterIndonesianCities('')
  );
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);

  // Interactive drawing / dragging / area selection states
  const [draftLinkStart, setDraftLinkStart] = useState<string | null>(null);
  const [draftVertices, setDraftVertices] = useState<LatLngPoint[]>([]);
  const [hoverSnapNodeId, setHoverSnapNodeId] = useState<string | null>(null);
  const [hoverPos, setHoverPos] = useState<LatLngPoint | null>(null);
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

  const draggingNodeRef = useRef<{ id: string; moved: boolean } | null>(null);
  const draggingEndpointRef = useRef<{ linkId: string; end: 'from' | 'to' } | null>(null);
  const marqueeStartRef = useRef<{ x: number; y: number } | null>(null);
  const freehandActiveRef = useRef<boolean>(false);
  const freehandPointsRef = useRef<Array<{ x: number; y: number }>>([]);
  const arrowPhaseRef = useRef<number>(0);
  const isZoomAnimatingRef = useRef<boolean>(false);
  const zoomAnimTimerRef = useRef<number | null>(null);

  const zones = useMemo(() => computeZoneSummaries(network), [network]);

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
    showCustomerPoints,
    showFlowArrows,
    gisOverlay,
    customMapLayers,
    sensorObservations,
    highlightedCriticality,
    zones,
    darkMode,
    draftLinkStart,
    draftVertices,
    hoverSnapNodeId,
    hoverPos,
    marqueeRect,
    areaPolyPoints,
    freehandPoints,
    dragEndpointState,
    linkEditMode,
    onUpdateLinkEditMode,
    onCreateNode,
    onAutoSplitPipe,
    onCreateCustomerPoint,
    onMoveNode,
    onCreateLink,
    onReconnectLinkEndpoints,
    onRedrawLinkGeometry,
    onSelectAssets,
    onTraceFromAsset,
    onStatusToast,
    onViewportChange,
  });

  useEffect(() => {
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
      showCustomerPoints,
      showFlowArrows,
      gisOverlay,
      customMapLayers,
      sensorObservations,
      highlightedCriticality,
      zones,
      darkMode,
      draftLinkStart,
      draftVertices,
      hoverSnapNodeId,
      hoverPos,
      marqueeRect,
      areaPolyPoints,
      freehandPoints,
      dragEndpointState,
      linkEditMode,
      onUpdateLinkEditMode,
      onCreateNode,
      onAutoSplitPipe,
      onCreateCustomerPoint,
      onMoveNode,
      onCreateLink,
      onReconnectLinkEndpoints,
      onRedrawLinkGeometry,
      onSelectAssets,
      onTraceFromAsset,
      onStatusToast,
      onViewportChange,
    };
  });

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

    const nodeVals: number[] = [];
    if (p.nodeColorBy !== 'none') {
      if (p.nodeColorBy === 'elevation') {
        for (const node of Object.values(net.nodes)) nodeVals.push(node.elevation);
      } else {
        for (const step of steps) {
          for (const node of Object.values(net.nodes)) {
            const r = step.nodes[node.id];
            if (!r) continue;
            if (p.nodeColorBy === 'pressure' && node.type === 'junction') nodeVals.push(r.pressure);
            else if (p.nodeColorBy === 'head') nodeVals.push(r.head);
            else if (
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

  const drawCanvas = useCallback(() => {
    const map = mapRef.current;
    const canvas = canvasRef.current;
    if (!map || !canvas || isZoomAnimatingRef.current) return;

    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dpr = window.devicePixelRatio || 1;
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
      showCustomerPoints: cpsOn,
      showFlowArrows: showArrows,
      gisOverlay: overlay,
      customMapLayers: extraLayers,
      sensorObservations: sensors,
      highlightedCriticality: crit,
      zones: zoneList,
      darkMode: isDark,
      draftLinkStart: linkStartId,
      draftVertices: verts,
      hoverSnapNodeId: snapId,
      hoverPos: curHover,
      marqueeRect: mRect,
      areaPolyPoints: polyPts,
      freehandPoints: fhPts,
      dragEndpointState: dragEp,
      linkEditMode: editMode,
    } = propsRef.current;

    const critNodes = new Set(crit?.isolatedNodeIds ?? []);
    const critLinks = new Set(crit?.isolatedLinkIds ?? []);

    const zoom = map.getZoom();
    const zoomFactor = Math.max(0.55, Math.min(1.65, Math.pow(1.2, zoom - 15)));
    const useDarkHalo = isDark || bm === 'satellite';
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

    // Zone polygons underneath network (only for explicitly tagged zones)
    if (zonesOn) {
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
        ctx.fillStyle = `${z.color}14`;
        ctx.strokeStyle = `${z.color}55`;
        ctx.lineWidth = 1.4;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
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

    const { nodeScale, linkScale } = getSymbologyScales();
    const conv = getUnitConversion(net.options.flowUnits, net.options.specificGravity);

    // Customer Point allocation lines & markers
    if (cpsOn) {
      Object.values(net.customerPoints ?? {}).forEach((cp) => {
        const pCp = project(cp.lat, cp.lng);
        if (cp.allocatedNodeId && net.nodes[cp.allocatedNodeId]) {
          const tNode = net.nodes[cp.allocatedNodeId];
          const pT = project(tNode.lat, tNode.lng);
          ctx.save();
          ctx.strokeStyle = isDark ? 'rgba(148, 163, 184, 0.45)' : 'rgba(100, 116, 139, 0.45)';
          ctx.lineWidth = 1;
          ctx.setLineDash([3, 3]);
          ctx.beginPath();
          ctx.moveTo(pCp.x, pCp.y);
          ctx.lineTo(pT.x, pT.y);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        if (selCustomers.has(cp.id)) {
          ctx.strokeStyle = '#0284c7';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.roundRect(pCp.x - 6.5, pCp.y - 6.5, 13, 13, 3.5);
          ctx.stroke();
        }
        ctx.fillStyle = cp.enabled === false ? '#94a3b8' : cp.allocatedNodeId ? '#0f766e' : '#d97706';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(pCp.x - 4, pCp.y - 4, 8, 8, 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
    }

    // Links
    for (const link of Object.values(net.links)) {
      const n1 = net.nodes[link.fromNode];
      const n2 = net.nodes[link.toNode];
      if (!n1 || !n2) continue;

      const startCoord =
        dragEp && dragEp.linkId === link.id && dragEp.end === 'from'
          ? project(dragEp.lat, dragEp.lng)
          : project(n1.lat, n1.lng);
      const endCoord =
        dragEp && dragEp.linkId === link.id && dragEp.end === 'to'
          ? project(dragEp.lat, dragEp.lng)
          : project(n2.lat, n2.lng);

      const pts = [startCoord, ...link.vertices.map((v) => project(v.lat, v.lng)), endCoord];

      const isSelected = selLinks.has(link.id);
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

      const baseDiam = link.type !== 'pump' ? link.diameter : 250;
      const diamNorm = conv.isSI ? baseDiam / 150 : baseDiam / 6;
      const widthPx = Math.max(1.5, Math.min(8.5, (1.8 + diamNorm * 1.05) * zoomFactor));

      const isCritTarget = crit?.targetLinkId === link.id;
      const isCritIsolated = critLinks.has(link.id);

      if (isSelected || isCritTarget || isCritIsolated) {
        ctx.save();
        ctx.strokeStyle = isCritTarget
          ? 'rgba(225, 29, 72, 0.5)'
          : isCritIsolated
            ? 'rgba(245, 158, 11, 0.45)'
            : 'rgba(6, 182, 212, 0.48)';
        ctx.lineWidth = widthPx + 8 * zoomFactor;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = widthPx;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (isClosed) ctx.setLineDash([6 * zoomFactor, 5 * zoomFactor]);
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.restore();

      // Single selected link: draw draggable endpoint handles inset ~14px along link ends
      if (isSelected && selList.length === 1 && pts.length >= 2) {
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

      if (showArrows && lr && !isClosed && Math.abs(lr.flow) > 1e-4 && segLen > 24) {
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

    const placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
    const canPlaceBox = (x1: number, y1: number, x2: number, y2: number): boolean => {
      for (const b of placedBoxes) {
        if (x1 < b.x2 + 4 && x2 + 4 > b.x1 && y1 < b.y2 + 2 && y2 + 2 > b.y1) return false;
      }
      placedBoxes.push({ x1, y1, x2, y2 });
      return true;
    };

    // Draft Link (or Redraw Pipe preview)
    const activeRedrawLink = editMode?.kind === 'redraw' ? net.links[editMode.linkId] : null;
    const effectiveStartId = activeRedrawLink ? activeRedrawLink.fromNode : linkStartId;
    if (effectiveStartId && net.nodes[effectiveStartId]) {
      const startN = net.nodes[effectiveStartId];
      const pStart = project(startN.lat, startN.lng);
      const draftPts = [pStart, ...verts.map((v) => project(v.lat, v.lng))];
      if (curHover) draftPts.push(project(curHover.lat, curHover.lng));

      ctx.save();
      ctx.strokeStyle = activeRedrawLink ? '#06b6d4' : '#0284c7';
      ctx.lineWidth = 2.6;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      draftPts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.restore();
    }

    // Nodes
    const sensorNodeSet = new Set(
      sensors.filter((s) => s.assetKind === 'node').map((s) => s.assetId)
    );

    for (const node of Object.values(net.nodes)) {
      const p = project(node.lat, node.lng);
      if (p.x < -40 || p.y < -40 || p.x > rect.width + 40 || p.y > rect.height + 40) continue;

      const isSelected = selNodes.has(node.id);
      const isSnap = snapId === node.id;
      const nr = ts?.nodes[node.id];

      let nodeMetricVal = node.elevation;
      if (nBy === 'pressure' && nr) nodeMetricVal = nr.pressure;
      else if (nBy === 'head' && nr) nodeMetricVal = nr.head;
      else if ((nBy === 'demand' || nBy === 'actualDemand') && nr) nodeMetricVal = Math.abs(nr.demand);
      else if (nBy === 'waterAge' && nr) nodeMetricVal = nr.waterAge;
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

      if (sensorNodeSet.has(node.id)) {
        ctx.save();
        ctx.strokeStyle = '#0ea5e9';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(
          p.x,
          p.y,
          (node.type === 'junction' ? junctionRadius : accessoryHalf) + 4 * zoomFactor,
          0,
          Math.PI * 2
        );
        ctx.stroke();
        ctx.restore();
      }

      if (critNodes.has(node.id)) {
        ctx.save();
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
        ctx.restore();
      }

      if (isSelected || isSnap) {
        ctx.save();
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
        ctx.restore();
      }

      ctx.save();
      ctx.strokeStyle = isDark ? '#0f172a' : '#0c4a6e';
      ctx.lineWidth = 1.4;

      if (node.type === 'junction') {
        ctx.fillStyle = fillColor;
        ctx.beginPath();
        ctx.arc(p.x, p.y, junctionRadius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (node.type === 'reservoir') {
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
      } else {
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
      }
      ctx.restore();

      if (nLblBy !== 'none' && (zoom >= 12 || node.type !== 'junction')) {
        const fUnit = conv.flowLabel === 'LPS' ? 'l/s' : conv.flowLabel.toLowerCase();
        let labelStr: string | null = null;
        if (nLblBy === 'id') labelStr = node.id;
        else if (nLblBy === 'elevation')
          labelStr = `${formatSymbologyValue(node.elevation)} ${conv.lengthLabel}`;
        else if (nLblBy === 'pressure' && nr) {
          labelStr =
            node.type === 'reservoir'
              ? `${formatSymbologyValue(nr.head)} ${conv.lengthLabel}`
              : `${formatSymbologyValue(nr.pressure)} ${conv.pressureLabel}`;
        } else if (nLblBy === 'head' && nr)
          labelStr = `${formatSymbologyValue(nr.head)} ${conv.lengthLabel}`;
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
          ctx.save();
          const fontPx = Math.max(10, Math.min(12.5, 10.5 * Math.sqrt(zoomFactor)));
          ctx.font = `600 ${fontPx.toFixed(1)}px "Plus Jakarta Sans", "JetBrains Mono", sans-serif`;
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
          ctx.restore();
        }
      }
    }

    // Link / Pipe rotated labels
    if (lLblBy !== 'none' && zoom >= 12) {
      const fUnit = conv.flowLabel === 'LPS' ? 'l/s' : conv.flowLabel.toLowerCase();
      for (const link of Object.values(net.links)) {
        const n1 = net.nodes[link.fromNode];
        const n2 = net.nodes[link.toNode];
        if (!n1 || !n2) continue;
        const pts = [
          project(n1.lat, n1.lng),
          ...link.vertices.map((v) => project(v.lat, v.lng)),
          project(n2.lat, n2.lng),
        ];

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
        if (bestSegLen < 28) continue;

        const mx = (a.x + b.x) / 2;
        const my = (a.y + b.y) / 2;
        if (mx < -60 || my < -60 || mx > rect.width + 60 || my > rect.height + 60) continue;

        const lr = ts?.links[link.id];
        let text: string | null = null;
        if (lLblBy === 'id') text = link.id;
        else if (lLblBy === 'diameter' && link.type !== 'pump')
          text = `${formatSymbologyValue(link.diameter)} ${conv.diamLabel}`;
        else if (lLblBy === 'length' && link.type === 'pipe')
          text = `${formatSymbologyValue(link.length)} ${conv.lengthLabel}`;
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

        ctx.save();
        const fontPx = Math.max(9.5, Math.min(12, 10 * Math.sqrt(zoomFactor)));
        ctx.font = `600 ${fontPx.toFixed(1)}px "Plus Jakarta Sans", "JetBrains Mono", sans-serif`;
        const tw = ctx.measureText(text).width;
        const cosA = Math.abs(Math.cos(textAngle));
        const sinA = Math.abs(Math.sin(textAngle));
        const boxW = tw * cosA + 14 * sinA;
        const boxH = tw * sinA + 14 * cosA;
        const bx1 = lx - Math.min(boxW, 72) / 2;
        const by1 = ly - Math.min(boxH, 40) / 2;

        if (canPlaceBox(bx1, by1, bx1 + Math.min(boxW, 72), by1 + Math.min(boxH, 40))) {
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
        }
        ctx.restore();
      }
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
  }, [getSymbologyScales]);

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

          if (Math.hypot(containerPt.x - hFrom.x, containerPt.y - hFrom.y) < 10) {
            return {
              nodeId: selLink.fromNode,
              linkId: null,
              customerId: null,
              endpointHandle: { linkId: selLink.id, end: 'from' as const },
            };
          }
          if (Math.hypot(containerPt.x - hTo.x, containerPt.y - hTo.y) < 10) {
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

    let bestNode: string | null = null;
    let bestNodeDist = 16;
    for (const node of Object.values(net.nodes)) {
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
      let bestCpDist = 13;
      for (const cp of Object.values(net.customerPoints ?? {})) {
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
    let bestLinkDist = 11;
    for (const link of Object.values(net.links)) {
      const n1 = net.nodes[link.fromNode];
      const n2 = net.nodes[link.toNode];
      if (!n1 || !n2) continue;
      const pts = [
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

  useEffect(() => {
    if (!mapDivRef.current || mapRef.current) return;

    const map = L.map(mapDivRef.current, {
      center: [-2.5, 118.0],
      zoom: 5,
      zoomControl: false,
      preferCanvas: true,
      zoomSnap: 0.5,
      zoomDelta: 0.5,
      wheelPxPerZoomLevel: 85,
    });
    map.fitBounds(INDONESIA_FULL_BOUNDS, { padding: [20, 20] });
    mapRef.current = map;

    const handleZoomAnim = (ev: L.ZoomAnimEvent) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (isZoomAnimatingRef.current) {
        isZoomAnimatingRef.current = false;
        canvas.style.transition = 'none';
        canvas.style.transform = '';
        drawCanvas();
      }
      const curZoom = map.getZoom();
      if (ev.zoom === curZoom && ev.center.equals(map.getCenter())) return;

      const scale = map.getZoomScale(ev.zoom, curZoom);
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
      propsRef.current.onViewportChange?.({
        lat: Number(c.lat.toFixed(6)),
        lng: Number(c.lng.toFixed(6)),
        zoom: Math.round(map.getZoom()),
      });
    };

    const syncRender = () => {
      if (!isZoomAnimatingRef.current) drawCanvas();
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

    map.on('mousemove', (e: L.LeafletMouseEvent) => {
      const ll = { lat: e.latlng.lat, lng: e.latlng.lng };
      setHoverPos(ll);

      if (marqueeStartRef.current) {
        setMarqueeRect({
          x1: marqueeStartRef.current.x,
          y1: marqueeStartRef.current.y,
          x2: e.containerPoint.x,
          y2: e.containerPoint.y,
        });
        return;
      }

      if (freehandActiveRef.current) {
        freehandPointsRef.current.push({ x: e.containerPoint.x, y: e.containerPoint.y });
        setFreehandPoints([...freehandPointsRef.current]);
        return;
      }

      if (draggingEndpointRef.current) {
        const ep = draggingEndpointRef.current;
        setDragEndpointState({ linkId: ep.linkId, end: ep.end, lat: ll.lat, lng: ll.lng });
        const hit = findHitAt(e.containerPoint);
        setHoverSnapNodeId(hit.nodeId);
        return;
      }

      const dragging = draggingNodeRef.current;
      if (dragging) {
        dragging.moved = true;
        propsRef.current.onMoveNode(dragging.id, ll.lat, ll.lng);
        return;
      }

      const tool = propsRef.current.activeTool;
      if (
        tool === 'pipe' ||
        tool === 'pump' ||
        tool === 'valve' ||
        tool === 'select' ||
        propsRef.current.linkEditMode !== null
      ) {
        const hit = findHitAt(e.containerPoint);
        setHoverSnapNodeId(hit.nodeId);
      } else {
        setHoverSnapNodeId(null);
      }
    });

    map.on('mousedown', (e: L.LeafletMouseEvent) => {
      const { activeTool: tool, areaSelectionMode: aMode, linkEditMode: editMode } = propsRef.current;
      if (editMode) return;

      if (tool === 'select-area') {
        if (aMode === 'rectangle') {
          map.dragging.disable();
          marqueeStartRef.current = { x: e.containerPoint.x, y: e.containerPoint.y };
          setMarqueeRect({
            x1: e.containerPoint.x,
            y1: e.containerPoint.y,
            x2: e.containerPoint.x,
            y2: e.containerPoint.y,
          });
          return;
        }
        if (aMode === 'freehand') {
          map.dragging.disable();
          freehandActiveRef.current = true;
          freehandPointsRef.current = [{ x: e.containerPoint.x, y: e.containerPoint.y }];
          setFreehandPoints([...freehandPointsRef.current]);
          return;
        }
      }

      if (tool === 'select') {
        const hit = findHitAt(e.containerPoint);
        // Dragging endpoint handle (inset cyan dot on selected link) or Alt+drag on node reconnects endpoint
        if (hit.endpointHandle) {
          map.dragging.disable();
          draggingEndpointRef.current = hit.endpointHandle;
          setDragEndpointState({
            ...hit.endpointHandle,
            lat: e.latlng.lat,
            lng: e.latlng.lng,
          });
          return;
        }
        if (hit.nodeId && !e.originalEvent.shiftKey) {
          map.dragging.disable();
          draggingNodeRef.current = { id: hit.nodeId, moved: false };
          propsRef.current.onSelectAssets([{ kind: 'node', id: hit.nodeId }]);
        }
      }
    });

    map.on('mouseup', (e: L.LeafletMouseEvent) => {
      if (marqueeStartRef.current) {
        const start = marqueeStartRef.current;
        marqueeStartRef.current = null;
        map.dragging.enable();
        const xMin = Math.min(start.x, e.containerPoint.x);
        const xMax = Math.max(start.x, e.containerPoint.x);
        const yMin = Math.min(start.y, e.containerPoint.y);
        const yMax = Math.max(start.y, e.containerPoint.y);
        setMarqueeRect(null);

        if (xMax - xMin > 6 || yMax - yMin > 6) {
          selectInsideScreenPolygon([
            { x: xMin, y: yMin },
            { x: xMax, y: yMin },
            { x: xMax, y: yMax },
            { x: xMin, y: yMax },
          ]);
        }
        return;
      }

      if (freehandActiveRef.current) {
        freehandActiveRef.current = false;
        map.dragging.enable();
        const poly = freehandPointsRef.current;
        freehandPointsRef.current = [];
        setFreehandPoints([]);
        if (poly.length >= 4) {
          selectInsideScreenPolygon(poly);
        }
        return;
      }

      if (draggingEndpointRef.current) {
        const ep = draggingEndpointRef.current;
        draggingEndpointRef.current = null;
        setDragEndpointState(null);
        map.dragging.enable();
        const hit = findHitAt(e.containerPoint);
        const link = propsRef.current.network.links[ep.linkId];
        if (link && hit.nodeId) {
          const nextFrom = ep.end === 'from' ? hit.nodeId : link.fromNode;
          const nextTo = ep.end === 'to' ? hit.nodeId : link.toNode;
          if (nextFrom !== nextTo) {
            propsRef.current.onReconnectLinkEndpoints(ep.linkId, nextFrom, nextTo);
          }
        }
        return;
      }

      if (draggingNodeRef.current) {
        draggingNodeRef.current = null;
        map.dragging.enable();
      }
    });

    map.on('dblclick', () => {
      const { activeTool: tool, areaSelectionMode: aMode, areaPolyPoints: polyPts } = propsRef.current;
      if (tool === 'select-area' && aMode === 'polygon' && polyPts.length >= 3) {
        const screenPoly = polyPts.map((pt) => map.latLngToContainerPoint([pt.lat, pt.lng]));
        setAreaPolyPoints([]);
        selectInsideScreenPolygon(screenPoly);
      }
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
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
      } = propsRef.current;

      // Interactive Redraw / Reconnect link mode takes priority
      if (editMode) {
        const hit = findHitAt(e.containerPoint);
        const targetLink = net.links[editMode.linkId];
        if (!targetLink) {
          setEditMode(null);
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

        if (!picked) {
          if (!e.originalEvent.shiftKey) selectList([]);
          return;
        }
        if (e.originalEvent.shiftKey) {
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
        // Auto-split pipe when placing a junction directly on a pipe (hold Shift to bypass)
        if (
          tool === 'junction' &&
          !e.originalEvent.shiftKey &&
          !hit.nodeId &&
          hit.linkId &&
          net.links[hit.linkId]?.type === 'pipe'
        ) {
          autoSplit(hit.linkId, { lat: e.latlng.lat, lng: e.latlng.lng }, false);
          return;
        }
        createN(tool, e.latlng.lat, e.latlng.lng);
        return;
      }

      if (tool === 'pipe' || tool === 'pump' || tool === 'valve') {
        const hit = findHitAt(e.containerPoint);
        const bypassSplit = e.originalEvent.shiftKey;
        const chained = e.originalEvent.ctrlKey || e.originalEvent.metaKey;

        if (!startId) {
          if (hit.nodeId) {
            setDraftLinkStart(hit.nodeId);
            setDraftVertices([]);
          } else if (
            tool === 'pipe' &&
            !bypassSplit &&
            hit.linkId &&
            net.links[hit.linkId]?.type === 'pipe'
          ) {
            const newJ = autoSplit(hit.linkId, { lat: e.latlng.lat, lng: e.latlng.lng }, true);
            if (newJ) {
              setDraftLinkStart(newJ);
              setDraftVertices([]);
            }
          } else {
            toast(
              curLang === 'en'
                ? 'Click a starting node or existing pipe first.'
                : 'Klik node awal atau pipa terlebih dahulu untuk menggambar link.'
            );
          }
        } else {
          let targetNodeId: string | null = hit.nodeId && hit.nodeId !== startId ? hit.nodeId : null;
          if (
            !targetNodeId &&
            tool === 'pipe' &&
            !bypassSplit &&
            hit.linkId &&
            net.links[hit.linkId]?.type === 'pipe'
          ) {
            const splitJ = autoSplit(hit.linkId, { lat: e.latlng.lat, lng: e.latlng.lng }, true);
            if (splitJ && splitJ !== startId) targetNodeId = splitJ;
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
          } else if (!hit.nodeId) {
            setDraftVertices((prev) => [...prev, { lat: e.latlng.lat, lng: e.latlng.lng }]);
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
      resizeObserver.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, [drawCanvas, findHitAt, selectInsideScreenPolygon]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
      tileLayerRef.current = null;
    }
    const cfg = BASEMAP_CONFIG[basemap];
    if (basemapVisible && cfg.url) {
      const layer = L.tileLayer(cfg.url, {
        attribution: cfg.attribution,
        maxZoom: cfg.maxZoom,
      });
      layer.addTo(map);
      tileLayerRef.current = layer;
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

    for (const cl of customMapLayers) {
      if (cl.visible && cl.kind === 'xyz' && cl.url) {
        const tl = L.tileLayer(cl.url, { opacity: cl.opacity, maxZoom: 19 });
        tl.addTo(map);
        customTileLayersRef.current[cl.id] = tl;
      }
    }
    drawCanvas();
  }, [customMapLayers, drawCanvas]);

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
      paddingTopLeft: [65, 100],
      paddingBottomRight: [55, 55],
      maxZoom: 16,
    });
  }, [network.nodes]);

  useEffect(() => {
    fitToNetwork();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [network.id]);

  useEffect(() => {
    if (!focusTarget || !mapRef.current) return;
    mapRef.current.setView([focusTarget.lat, focusTarget.lng], focusTarget.zoom ?? 16, {
      animate: true,
    });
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
        setDragEndpointState(null);
        propsRef.current.onUpdateLinkEditMode(null);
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
    showCustomerPoints,
    gisOverlay,
    customMapLayers,
    sensorObservations,
    highlightedCriticality,
    darkMode,
    draftLinkStart,
    draftVertices,
    hoverSnapNodeId,
    hoverPos,
    marqueeRect,
    areaPolyPoints,
    freehandPoints,
    dragEndpointState,
    linkEditMode,
    drawCanvas,
  ]);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let rafId = 0;
    let lastDraw = performance.now();

    const startOrStop = () => {
      cancelAnimationFrame(rafId);
      if (!showFlowArrows || !timestep || mq.matches) {
        drawCanvas();
        return;
      }
      lastDraw = performance.now();
      const tick = (now: number) => {
        if (now - lastDraw >= 60) {
          const dt = (now - lastDraw) / 1000;
          lastDraw = now;
          arrowPhaseRef.current = (arrowPhaseRef.current + dt * 0.45) % 1;
          drawCanvas();
        }
        rafId = requestAnimationFrame(tick);
      };
      rafId = requestAnimationFrame(tick);
    };

    startOrStop();
    mq.addEventListener?.('change', startOrStop);
    return () => {
      cancelAnimationFrame(rafId);
      mq.removeEventListener?.('change', startOrStop);
    };
  }, [showFlowArrows, timestep, drawCanvas]);

  const { nodeScale, linkScale } = useMemo(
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
    ]
  );
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);

  const cursorDemInfo = useMemo(() => {
    const sample = sampleActiveDemElevationMeters(hoverPos, elevationSource, datumOffsetM, userDem);
    const activeUnit = userDem?.enabled ? userDem.unit : conv.isSI ? 'm' : 'ft';
    const displayVal =
      sample.elevationM === null
        ? null
        : activeUnit === 'ft'
          ? Number((sample.elevationM * 3.28084).toFixed(1))
          : sample.elevationM;
    return {
      displayVal,
      unit: activeUnit,
      sourceKind: sample.sourceKind,
    };
  }, [hoverPos, elevationSource, datumOffsetM, userDem, conv.isSI]);

  const flyToCity = useCallback((entry: IndonesianRegionEntry) => {
    setCityQuery(entry.name);
    setCityDropdownOpen(false);
    mapRef.current?.flyTo([entry.lat, entry.lng], entry.zoom, { duration: 0.85 });
  }, []);

  const nodeLegendTitle = useMemo(() => {
    if (nodeColorBy === 'pressure') return `${lang === 'en' ? 'Pressure' : 'Tekanan'} (${conv.pressureLabel})`;
    if (nodeColorBy === 'head') return `Head (${conv.lengthLabel})`;
    if (nodeColorBy === 'elevation') return `${lang === 'en' ? 'Elevation' : 'Elevasi'} (${conv.lengthLabel})`;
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

  const mapTools: Array<{
    id: MapTool;
    label: string;
    shortcut: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'select', label: lang === 'id' ? 'Pilih' : 'Select', shortcut: '1', icon: MousePointer2 },
    { id: 'select-area', label: lang === 'id' ? 'Pilih area' : 'Select area', shortcut: 'M', icon: BoxSelect },
    { id: 'trace', label: lang === 'id' ? 'Telusuri pilihan' : 'Selection trace', shortcut: 'B', icon: GitMerge },
    { id: 'junction', label: 'Junction', shortcut: '2', icon: Circle },
    { id: 'reservoir', label: 'Reservoir', shortcut: '3', icon: Triangle },
    { id: 'tank', label: lang === 'id' ? 'Tangki' : 'Tank', shortcut: '4', icon: Database },
    { id: 'pipe', label: lang === 'id' ? 'Pipa' : 'Pipe', shortcut: '5', icon: Activity },
    { id: 'pump', label: lang === 'id' ? 'Pompa' : 'Pump', shortcut: '6', icon: Plus },
    { id: 'valve', label: lang === 'id' ? 'Katup' : 'Valve', shortcut: '7', icon: SlidersHorizontal },
    { id: 'customer-point', label: lang === 'id' ? 'Titik pelanggan' : 'Customer point', shortcut: '8', icon: Home },
  ];

  const showSubModeBar =
    activeTool === 'select-area' ||
    activeTool === 'trace' ||
    activeTool === 'junction' ||
    activeTool === 'pipe';

  return (
    <div
      ref={containerRef}
      data-testid="gis-map-viewport"
      className={`relative flex-1 h-full w-full overflow-hidden select-none ${
        activeTool === 'select' && !linkEditMode ? 'cursor-default' : 'cursor-crosshair'
      }`}
    >
      <div ref={mapDivRef} className="absolute inset-0 z-0" />
      <canvas
        ref={canvasRef}
        data-testid="hydraulic-network-canvas"
        className="absolute inset-0 z-[400] pointer-events-none w-full h-full"
      />

      {/* Top-Center Floating 10-Tool Toolbar + Separate Indonesian City/Region Search Box on Right */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[500] flex items-center gap-2 max-w-[96vw]">
        <div
          role="radiogroup"
          aria-label={lang === 'id' ? 'Alat Gambar dan Seleksi Peta' : 'Map Drawing and Selection Tools'}
          className="flex items-center gap-0.5 bg-sky-50/92 dark:bg-slate-900/92 backdrop-blur-md border border-sky-200/85 dark:border-sky-800/70 rounded-lg shadow-md px-1.5 py-1 overflow-x-auto"
        >
          {mapTools.map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                role="radio"
                aria-checked={active}
                aria-label={tool.label}
                title={`${tool.label} (${tool.shortcut})`}
                onClick={() => onChangeTool(tool.id)}
                className={`w-8 h-8 flex items-center justify-center rounded-md transition-colors shrink-0 ${
                  active
                    ? 'bg-sky-600 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-4 h-4" />
              </button>
            );
          })}
        </div>

        {/* Dedicated Indonesian Region / City Search Box (Right of Floating Toolbar) */}
        <div className="relative hidden md:block">
          <div className="flex items-center gap-1.5 bg-sky-50/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200/85 dark:border-sky-800/70 rounded-lg shadow-md px-2.5 py-1.5 w-56">
            <Search className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 shrink-0" />
            <input
              type="text"
              aria-label={lang === 'id' ? 'Cari kota atau wilayah Indonesia' : 'Search Indonesian city or region'}
              value={cityQuery}
              onFocus={() => {
                setCitySuggestions(filterIndonesianCities(cityQuery));
                setCityDropdownOpen(true);
              }}
              onChange={(e) => {
                const v = e.target.value;
                setCityQuery(v);
                setCitySuggestions(filterIndonesianCities(v));
                setCityDropdownOpen(true);
              }}
              onKeyDown={async (e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  const online = await searchIndonesianRegionsOnline(cityQuery);
                  setCitySuggestions(online);
                  setCityDropdownOpen(true);
                  if (online[0]) flyToCity(online[0]);
                } else if (e.key === 'Escape') {
                  setCityDropdownOpen(false);
                }
              }}
              placeholder={
                lang === 'en' ? 'Search Indonesian city...' : 'Cari kota / wilayah...'
              }
              className="flex-1 min-w-0 bg-transparent text-xs text-slate-800 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
            />
            {cityQuery && (
              <button
                type="button"
                aria-label={lang === 'id' ? 'Bersihkan pencarian kota' : 'Clear city search'}
                onClick={() => {
                  setCityQuery('');
                  setCitySuggestions(filterIndonesianCities(''));
                  setCityDropdownOpen(false);
                }}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          {cityDropdownOpen && citySuggestions.length > 0 && (
            <div className="absolute right-0 top-10 w-64 max-h-60 overflow-y-auto bg-white/98 dark:bg-slate-900/98 backdrop-blur-md border border-sky-200 dark:border-sky-800 rounded-lg shadow-xl py-1 z-[540]">
              {citySuggestions.map((city) => (
                <button
                  key={`${city.name}-${city.lat}-${city.lng}`}
                  type="button"
                  onClick={() => flyToCity(city)}
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-sky-50 dark:hover:bg-sky-950/60 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                    <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                      {city.name}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-500 shrink-0 truncate max-w-24">
                    {city.province}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sub-mode selector pill bar (Select Area / Trace / Drawing Tips) */}
      {showSubModeBar && !draftLinkStart && !linkEditMode && (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-[495] flex items-center gap-1 bg-white/92 dark:bg-slate-900/92 backdrop-blur-md border border-sky-200/80 dark:border-sky-800/70 rounded-md shadow-sm px-2 py-1 text-[11px]">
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
                  className={`px-2 py-0.5 rounded font-medium ${
                    areaSelectionMode === m
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
              {areaSelectionMode === 'polygon' && areaPolyPoints.length > 0 && (
                <span className="text-sky-700 dark:text-cyan-300 pl-1">
                  ({areaPolyPoints.length} pt — Enter / {lang === 'id' ? 'klik ganda' : 'dblclick'})
                </span>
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
                  className={`px-2 py-0.5 rounded font-medium ${
                    traceMode === m
                      ? 'bg-sky-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {label}
                </button>
              ))}
            </>
          )}

          {(activeTool === 'junction' || activeTool === 'pipe') && (
            <span className="text-slate-600 dark:text-slate-300 px-1">
              {activeTool === 'junction'
                ? lang === 'en'
                  ? 'Click pipe to auto-split · Hold Shift to bypass'
                  : 'Klik pipa untuk auto-split · Tahan Shift untuk lewati'
                : lang === 'en'
                  ? 'Click pipe to auto-split · Hold Ctrl for chained pipes'
                  : 'Klik pipa untuk auto-split · Tahan Ctrl untuk berantai'}
            </span>
          )}
        </div>
      )}

      {/* Link Edit Mode (Redraw / Reconnect) OR Draft Link OR Notification Banner */}
      {linkEditMode ? (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-[500] flex items-center gap-2.5 px-3 py-1.5 bg-sky-900 text-white text-xs rounded-lg shadow-md">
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
            className="text-sky-200 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : draftLinkStart ? (
        <div className="absolute top-14 left-1/2 -translate-x-1/2 z-[500] flex items-center gap-2.5 px-3 py-1.5 bg-slate-900/95 text-white text-xs rounded-lg shadow-md">
          <span>
            {lang === 'id' ? 'Menggambar dari' : 'Drawing from'}{' '}
            <strong className="font-mono text-cyan-300">{draftLinkStart}</strong> —{' '}
            {lang === 'id'
              ? 'klik node/pipa tujuan (Ctrl = berantai)'
              : 'click target node/pipe (Ctrl = chain)'}
          </span>
          <button
            type="button"
            onClick={() => {
              setDraftLinkStart(null);
              setDraftVertices([]);
            }}
            aria-label={lang === 'id' ? 'Batalkan gambar' : 'Cancel drawing'}
            className="text-slate-300 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        bannerMessage && (
          <div className="absolute top-22 left-1/2 -translate-x-1/2 z-[490] flex items-center gap-2.5 px-3.5 py-1.5 bg-sky-50/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200/85 dark:border-sky-800/70 rounded-lg shadow-md text-xs text-slate-800 dark:text-slate-200 max-w-[calc(100%-24px)]">
            <span className="truncate">{bannerMessage}</span>
            <button
              type="button"
              onClick={onDismissBanner}
              aria-label={lang === 'id' ? 'Tutup pesan' : 'Dismiss message'}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )
      )}

      {/* Top-Left Vertical Stacked Collapsible Legend Cards (Supports 3..7 classes cleanly) */}
      {(nodeColorBy !== 'none' || (linkColorBy !== 'none' && linkColorBy !== 'status')) && (
        <div
          data-testid="map-floating-legends"
          className="hidden sm:flex flex-col gap-2 absolute top-16 left-3 z-[500] w-36 pointer-events-auto"
        >
          {nodeColorBy !== 'none' && (
            <div className="bg-sky-50/92 dark:bg-slate-900/92 backdrop-blur-md border border-sky-200/85 dark:border-sky-800/70 rounded-md shadow-md p-2.5">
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
                <div className="mt-2.5 flex items-stretch gap-2.5">
                  {nodeRangeMode === 'continuous' ? (
                    <div
                      className="w-3.5 h-[120px] rounded-[3px] shrink-0"
                      style={{
                        background: `linear-gradient(180deg, ${nodeScale.colors.join(', ')})`,
                      }}
                    />
                  ) : (
                    <div className="w-3.5 h-[120px] rounded-[3px] overflow-hidden flex flex-col shrink-0">
                      {nodeScale.colors.map((hex, idx) => (
                        <div key={`${hex}-${idx}`} className="flex-1" style={{ backgroundColor: hex }} />
                      ))}
                    </div>
                  )}
                  <div className="relative flex-1 h-[120px]">
                    {nodeScale.breaks.map((brk, idx) => (
                      <span
                        key={idx}
                        style={{ top: `${((idx + 1) * 100) / Math.max(2, nodeScale.colors.length)}%` }}
                        className="absolute left-0 -translate-y-1/2 text-[11px] font-medium tabular-nums text-slate-800 dark:text-slate-200 leading-none"
                      >
                        {formatLegendBreak(brk, lang)}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {linkColorBy !== 'none' && linkColorBy !== 'status' && (
            <div className="bg-sky-50/92 dark:bg-slate-900/92 backdrop-blur-md border border-sky-200/85 dark:border-sky-800/70 rounded-md shadow-md p-2.5">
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
                <div className="mt-2.5 flex items-stretch gap-2.5">
                  {linkRangeMode === 'continuous' ? (
                    <div
                      className="w-3.5 h-[120px] rounded-[3px] shrink-0"
                      style={{
                        background: `linear-gradient(180deg, ${linkScale.colors.join(', ')})`,
                      }}
                    />
                  ) : (
                    <div className="w-3.5 h-[120px] rounded-[3px] overflow-hidden flex flex-col shrink-0">
                      {linkScale.colors.map((hex, idx) => (
                        <div key={`${hex}-${idx}`} className="flex-1" style={{ backgroundColor: hex }} />
                      ))}
                    </div>
                  )}
                  <div className="relative flex-1 h-[120px]">
                    {linkScale.breaks.map((brk, idx) => (
                      <span
                        key={idx}
                        style={{ top: `${((idx + 1) * 100) / Math.max(2, linkScale.colors.length)}%` }}
                        className="absolute left-0 -translate-y-1/2 text-[11px] font-medium tabular-nums text-slate-800 dark:text-slate-200 leading-none"
                      >
                        {formatLegendBreak(brk, lang)}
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
      <div className="absolute bottom-4 left-3 z-[500] flex items-end gap-2">
        <div className="relative">
          <button
            type="button"
            onClick={() => setBasemapMenuOpen((v) => !v)}
            aria-label={lang === 'id' ? 'Ganti Peta Dasar' : 'Switch Basemap'}
            title={BASEMAP_CONFIG[basemap].label}
            className="min-w-[68px] h-12 rounded-md border-2 border-white dark:border-slate-700 shadow-md overflow-hidden flex items-end justify-center text-[9px] font-semibold text-white bg-slate-800"
            style={{ backgroundColor: BASEMAP_CONFIG[basemap].previewBg }}
          >
            <span className="w-full text-center bg-black/60 py-0.5 px-1.5 whitespace-nowrap">
              {BASEMAP_CONFIG[basemap].label}
            </span>
          </button>

          {basemapMenuOpen && (
            <div className="absolute bottom-14 left-0 w-44 bg-sky-50/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200 dark:border-sky-800/70 rounded-lg shadow-xl py-1 z-[520]">
              {(Object.keys(BASEMAP_CONFIG) as BasemapStyle[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    onChangeBasemap(key);
                    setBasemapMenuOpen(false);
                  }}
                  className={`w-full text-left px-3 py-1.5 text-xs ${
                    basemap === key
                      ? 'bg-sky-100 dark:bg-sky-950/60 text-sky-700 dark:text-cyan-300 font-semibold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-sky-100/60 dark:hover:bg-slate-800'
                  }`}
                >
                  {BASEMAP_CONFIG[key].label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Bottom-Right Map Controls + Real-Time Cursor DEM Elevation Readout */}
      <div className="absolute bottom-7 right-3 z-[500] flex flex-col items-end gap-2">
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
          className="p-2 bg-sky-50/92 dark:bg-slate-900/92 backdrop-blur-md text-sky-900 dark:text-cyan-200 border border-sky-200/85 dark:border-sky-800/70 rounded-lg shadow-sm hover:bg-sky-100 dark:hover:bg-slate-800"
        >
          <LocateFixed className="w-4 h-4" />
        </button>

        <div className="flex flex-col bg-sky-50/92 dark:bg-slate-900/92 backdrop-blur-md border border-sky-200/85 dark:border-sky-800/70 rounded-lg shadow-sm overflow-hidden">
          <button
            type="button"
            onClick={() => mapRef.current?.zoomIn()}
            aria-label={lang === 'id' ? 'Perbesar peta' : 'Zoom in'}
            className="p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 border-b border-slate-200 dark:border-slate-700"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => mapRef.current?.zoomOut()}
            aria-label={lang === 'id' ? 'Perkecil peta' : 'Zoom out'}
            className="p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        <div
          data-testid="cursor-dem-elevation"
          className="flex items-center gap-2 px-2.5 py-1 bg-sky-50/92 dark:bg-slate-900/92 backdrop-blur-md border border-sky-200/85 dark:border-sky-800/70 rounded-md shadow-sm text-[11px] font-mono text-slate-700 dark:text-slate-200 tabular-nums"
        >
          <Mountain className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 shrink-0" />
          <span>
            {cursorDemInfo.displayVal !== null
              ? `${cursorDemInfo.displayVal} ${cursorDemInfo.unit}`
              : 'N/A'}
          </span>
          {hoverPos && (() => {
            const prefZone = network.coordinateBounds?.preferredUtmZone;
            const displayCrs = network.coordinateBounds?.displayCrs || 'WGS84';
            const utm = latLngToUtm(
              hoverPos.lat,
              hoverPos.lng,
              prefZone && prefZone !== 'auto' ? prefZone : undefined
            );
            const fallbackZone = detectNaturalUtmZone(hoverPos.lat, hoverPos.lng).id;
            return (
              <button
                type="button"
                onClick={onToggleDisplayCrs}
                title={
                  lang === 'en'
                    ? 'Click to toggle WGS84 ↔ UTM display'
                    : 'Klik untuk beralih tampilan WGS84 ↔ UTM'
                }
                className="text-[10px] text-slate-500 dark:text-slate-400 hover:text-sky-700 dark:hover:text-cyan-300 hidden sm:inline border-l border-sky-200 dark:border-slate-700 pl-2"
              >
                {displayCrs === 'UTM'
                  ? `UTM ${utm.zoneId} · E ${Math.round(utm.easting)} · N ${Math.round(utm.northing)}`
                  : `${hoverPos.lat.toFixed(4)}, ${hoverPos.lng.toFixed(4)} · ${
                      prefZone && prefZone !== 'auto' ? prefZone : fallbackZone
                    }`}
              </button>
            );
          })()}
        </div>
      </div>
    </div>
  );
};
