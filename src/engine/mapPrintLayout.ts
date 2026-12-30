import {
  HydraulicNetwork,
  LinkColorBy,
  NetworkLink,
  NodeColorBy,
  NodeSizeMode,
  TimestepResult,
  ColorRampId,
  SymbologyPaletteMode,
  SymbologyRangeMode,
} from './types';
import {
  ClassifiedScale,
  classifyValueColor,
  computeClassifiedScale,
  computeNodeRadiusPx,
  formatLegendBreak,
  LINK_COLOR_LABELS,
  NODE_COLOR_LABELS,
} from '../utils/colorScales';
import {
  detectNaturalUtmZone,
  getUtmZoneInfo,
  latLngToUtm,
  utmToLatLng,
} from './utmProjection';
import { getUnitConversion } from './units';
import {
  buildIdwGrid,
  collectHeatmapSamples,
  ContourSegment,
  extractContourSegments,
  getHeatmapMetricUnit,
  HeatmapMetric,
  IdwGrid,
  renderIdwGridToRgba,
  ScenarioDeltaReport,
} from './pressureHeatmap';
import { COLOR_RAMPS } from '../utils/colorScales';

export type PrintPaperSize = 'A4' | 'A3' | 'A2';
export type PrintOrientation = 'landscape' | 'portrait';
export type PrintTitleBlockStyle = 'sidebar' | 'bottom';
export type PrintGridMode = 'utm' | 'wgs84' | 'none';
export type PrintDpi = 150 | 200 | 300;
export type PrintBackgroundMode = 'basemap' | 'white' | 'blueprint';
export type PrintLinkSizeMode = 'diameter' | 'flow' | 'velocity' | 'uniform';

export interface MapPrintConfig {
  paperSize: PrintPaperSize;
  orientation: PrintOrientation;
  titleBlockStyle: PrintTitleBlockStyle;
  dpi: PrintDpi;
  backgroundMode: PrintBackgroundMode;
  title: string;
  subtitle: string;
  organization: string;
  location: string;
  docNumber: string;
  revision: string;
  dateText: string;
  drawnBy: string;
  checkedBy: string;
  approvedBy: string;
  notes: string;
  showGrid: PrintGridMode;
  showNorthArrow: boolean;
  showScaleBar: boolean;
  showLegend: boolean;
  showNodeSymbology: boolean;
  showLinkSymbology: boolean;
  showSummary: boolean;
  showLogo: boolean;
  showNodeLabels: boolean;
  showLinkLabels: boolean;
  showFlowArrows: boolean;
  showCustomerPoints: boolean;
  showZones: boolean;
  showAssetCounts: boolean;
  showHeatmap: boolean;
  showHeatmapContours: boolean;
  heatmapMetric: HeatmapMetric;
  heatmapRampId: ColorRampId;
  heatmapOpacity: number;
  heatmapContourBands: number;
  heatmapRadiusFactor: number;
  nodeSizeScale: number;
  linkSizeMode: PrintLinkSizeMode;
  linkSizeScale: number;
  customerSizeScale: number;
  assetSizeScale: number;
  flowArrowScale: number;
  labelSizeScale: number;
  useCurrentTimestep: boolean;
  fitMode: 'network' | 'viewport';
}

export interface PaperDimensionsMm {
  widthMm: number;
  heightMm: number;
}

export interface RectMm {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SheetLayoutMm {
  paper: PaperDimensionsMm;
  outerMarginMm: number;
  frameRect: RectMm;
  mapRect: RectMm;
  titleBlockRect: RectMm;
}

export interface GeoBounds {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
}

export interface ProjectedMapWindow {
  bounds: GeoBounds;
  centerLat: number;
  centerLng: number;
  metersWidth: number;
  metersHeight: number;
  metersPerMm: number;
  scaleDenominator: number;
  scaleBarMeters: number;
  scaleBarLabel: string;
  scaleBarMm: number;
  project: (lat: number, lng: number) => { xMm: number; yMm: number };
}

export interface GridLineTick {
  axis: 'x' | 'y';
  posMm: number;
  label: string;
  value: number;
}

export interface LegendClassEntry {
  color: string;
  label: string;
}

export interface PrintLegendSection {
  title: string;
  unit: string;
  mode: SymbologyRangeMode;
  colors: string[];
  entries: LegendClassEntry[];
}

export interface PrintHydraulicSummary {
  nodeCount: number;
  junctionCount: number;
  reservoirCount: number;
  tankCount: number;
  linkCount: number;
  pipeCount: number;
  pumpCount: number;
  valveCount: number;
  customerCount: number;
  totalPipeLengthM: number;
  minPressureText: string;
  maxPressureText: string;
  maxVelocityText: string;
  totalDemandText: string;
  timeLabel: string | null;
}

const PAPER_SIZES_MM: Record<PrintPaperSize, { short: number; long: number }> = {
  A4: { short: 210, long: 297 },
  A3: { short: 297, long: 420 },
  A2: { short: 420, long: 594 },
};

export function getPaperDimensionsMm(
  size: PrintPaperSize,
  orientation: PrintOrientation
): PaperDimensionsMm {
  const base = PAPER_SIZES_MM[size] ?? PAPER_SIZES_MM.A3;
  return orientation === 'landscape'
    ? { widthMm: base.long, heightMm: base.short }
    : { widthMm: base.short, heightMm: base.long };
}

/**
 * Computes pixel dimensions for rendering a paper sheet at the chosen DPI.
 * Caps maximum edge length so browsers never exceed canvas memory limits.
 */
export function getSheetPixelSize(
  paper: PaperDimensionsMm,
  dpi: number,
  maxEdgePx = 4200
): { widthPx: number; heightPx: number; pxPerMm: number } {
  const rawPxPerMm = dpi / 25.4;
  const rawW = paper.widthMm * rawPxPerMm;
  const rawH = paper.heightMm * rawPxPerMm;
  const largest = Math.max(rawW, rawH);
  const scale = largest > maxEdgePx ? maxEdgePx / largest : 1;
  const pxPerMm = rawPxPerMm * scale;
  return {
    widthPx: Math.max(100, Math.round(paper.widthMm * pxPerMm)),
    heightPx: Math.max(100, Math.round(paper.heightMm * pxPerMm)),
    pxPerMm,
  };
}

/**
 * Calculates non-overlapping frame, map viewport, and engineering title block (kop gambar)
 * rectangles inside the selected paper sheet in millimeters.
 */
export function computeSheetLayoutMm(
  paperSize: PrintPaperSize,
  orientation: PrintOrientation,
  titleBlockStyle: PrintTitleBlockStyle
): SheetLayoutMm {
  const paper = getPaperDimensionsMm(paperSize, orientation);
  const outerMarginMm = paperSize === 'A2' ? 12 : paperSize === 'A3' ? 10 : 8;
  const innerGapMm = paperSize === 'A2' ? 4 : 3;
  // Reserve clean gutter on top & left inside neatline so UTM/WGS84 tick labels never clip
  const tickGutterTopMm = 5.5;
  const tickGutterLeftMm = 6.0;

  const frameRect: RectMm = {
    x: outerMarginMm,
    y: outerMarginMm,
    w: paper.widthMm - outerMarginMm * 2,
    h: paper.heightMm - outerMarginMm * 2,
  };

  if (titleBlockStyle === 'sidebar') {
    const preferredSidebarW =
      paperSize === 'A2' ? 108 : paperSize === 'A3' ? 84 : orientation === 'landscape' ? 68 : 58;
    const sidebarW = Math.min(preferredSidebarW, Math.max(52, frameRect.w * 0.3));
    const mapRect: RectMm = {
      x: frameRect.x + tickGutterLeftMm,
      y: frameRect.y + tickGutterTopMm,
      w: frameRect.w - sidebarW - tickGutterLeftMm - innerGapMm * 2,
      h: frameRect.h - tickGutterTopMm - innerGapMm,
    };
    const titleBlockRect: RectMm = {
      x: mapRect.x + mapRect.w + innerGapMm,
      y: frameRect.y + innerGapMm,
      w: sidebarW,
      h: frameRect.h - innerGapMm * 2,
    };
    return { paper, outerMarginMm, frameRect, mapRect, titleBlockRect };
  }

  // Bottom strip kop gambar (classic for portrait or wide horizontal layouts)
  const preferredBottomH =
    paperSize === 'A2' ? 54 : paperSize === 'A3' ? 46 : orientation === 'portrait' ? 48 : 38;
  const bottomH = Math.min(preferredBottomH, Math.max(34, frameRect.h * 0.25));
  const mapRect: RectMm = {
    x: frameRect.x + tickGutterLeftMm,
    y: frameRect.y + tickGutterTopMm,
    w: frameRect.w - tickGutterLeftMm - innerGapMm,
    h: frameRect.h - bottomH - tickGutterTopMm - innerGapMm * 2,
  };
  const titleBlockRect: RectMm = {
    x: frameRect.x + innerGapMm,
    y: mapRect.y + mapRect.h + innerGapMm,
    w: frameRect.w - innerGapMm * 2,
    h: bottomH,
  };
  return { paper, outerMarginMm, frameRect, mapRect, titleBlockRect };
}

/**
 * Computes tight geographic bounds over all visible network assets.
 */
export function computeNetworkGeoBounds(
  network: HydraulicNetwork,
  options?: { includeCustomers?: boolean; includeZones?: boolean }
): GeoBounds {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  const expand = (lat: number, lng: number) => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  };

  Object.values(network.nodes).forEach((n) => expand(n.lat, n.lng));
  Object.values(network.links).forEach((l) => {
    l.vertices?.forEach((v) => expand(v.lat, v.lng));
  });

  if (options?.includeCustomers && network.customerPoints) {
    Object.values(network.customerPoints).forEach((c) => expand(c.lat, c.lng));
  }

  if (options?.includeZones && network.zones) {
    network.zones.forEach((z) => {
      z.coordinates?.forEach((pt) => expand(pt.lat, pt.lng));
    });
  }

  if (!Number.isFinite(minLat) || !Number.isFinite(minLng)) {
    // Fallback centered on Jakarta if empty network
    return {
      minLat: -6.22,
      maxLat: -6.18,
      minLng: 106.8,
      maxLng: 106.85,
    };
  }

  // Ensure non-zero extent for single-node networks
  if (Math.abs(maxLat - minLat) < 0.0005) {
    minLat -= 0.0015;
    maxLat += 0.0015;
  }
  if (Math.abs(maxLng - minLng) < 0.0005) {
    minLng -= 0.0015;
    maxLng += 0.0015;
  }

  return { minLat, maxLat, minLng, maxLng };
}

export function pickNiceScaleDistanceMeters(targetMeters: number): number {
  if (!Number.isFinite(targetMeters) || targetMeters <= 0) return 100;
  const pow = Math.pow(10, Math.floor(Math.log10(targetMeters)));
  const norm = targetMeters / pow;
  let nice = 1;
  if (norm >= 7.5) nice = 10;
  else if (norm >= 4.0) nice = 5;
  else if (norm >= 2.0) nice = 2.5;
  else if (norm >= 1.4) nice = 2;
  return nice * pow;
}

export function formatScaleDistanceLabel(meters: number): string {
  if (meters >= 1000) {
    const km = meters / 1000;
    return `${Number.isInteger(km) ? km : km.toFixed(1)} km`;
  }
  return `${Math.round(meters)} m`;
}

export function formatScaleRatio(scaleDenominator: number): string {
  if (!Number.isFinite(scaleDenominator) || scaleDenominator <= 0) return '1 : —';
  let rounded: number;
  if (scaleDenominator >= 10000) {
    rounded = Math.round(scaleDenominator / 500) * 500;
  } else if (scaleDenominator >= 2000) {
    rounded = Math.round(scaleDenominator / 100) * 100;
  } else if (scaleDenominator >= 500) {
    rounded = Math.round(scaleDenominator / 50) * 50;
  } else {
    rounded = Math.max(10, Math.round(scaleDenominator / 10) * 10);
  }
  return `1 : ${rounded.toLocaleString('id-ID')}`;
}

/**
 * Fits a GeoBounds rectangle inside `mapRect` preserving true ground aspect ratio
 * (using local cosine-latitude equirectangular scaling, accurate to <0.1% at city scale).
 */
export function createProjectedMapWindow(
  rawBounds: GeoBounds,
  mapRect: RectMm,
  paddingFraction = 0.1
): ProjectedMapWindow {
  const centerLat = (rawBounds.minLat + rawBounds.maxLat) / 2;
  const centerLng = (rawBounds.minLng + rawBounds.maxLng) / 2;
  const cosLat = Math.max(0.1, Math.cos((centerLat * Math.PI) / 180));
  const metersPerDegLat = 111132.92;
  const metersPerDegLng = 111412.84 * cosLat;

  const rawHeightM = Math.max(20, (rawBounds.maxLat - rawBounds.minLat) * metersPerDegLat);
  const rawWidthM = Math.max(20, (rawBounds.maxLng - rawBounds.minLng) * metersPerDegLng);

  const paddedW = rawWidthM * (1 + paddingFraction * 2);
  const paddedH = rawHeightM * (1 + paddingFraction * 2);

  const mapAspect = mapRect.w / Math.max(1, mapRect.h);
  const dataAspect = paddedW / Math.max(1, paddedH);

  let metersWidth = paddedW;
  let metersHeight = paddedH;
  if (dataAspect > mapAspect) {
    metersHeight = paddedW / mapAspect;
  } else {
    metersWidth = paddedH * mapAspect;
  }

  const halfLat = metersHeight / 2 / metersPerDegLat;
  const halfLng = metersWidth / 2 / metersPerDegLng;

  const bounds: GeoBounds = {
    minLat: centerLat - halfLat,
    maxLat: centerLat + halfLat,
    minLng: centerLng - halfLng,
    maxLng: centerLng + halfLng,
  };

  const metersPerMm = metersWidth / Math.max(1, mapRect.w);
  const scaleDenominator = metersPerMm * 1000;

  // Target scale bar occupies ~22% of map width (clamped to 24..62 mm)
  const targetBarMm = Math.min(62, Math.max(24, mapRect.w * 0.22));
  const scaleBarMeters = pickNiceScaleDistanceMeters(targetBarMm * metersPerMm);
  const scaleBarMm = scaleBarMeters / Math.max(1e-6, metersPerMm);

  const project = (lat: number, lng: number) => {
    const xRatio = (lng - bounds.minLng) / Math.max(1e-12, bounds.maxLng - bounds.minLng);
    const yRatio = (bounds.maxLat - lat) / Math.max(1e-12, bounds.maxLat - bounds.minLat);
    return {
      xMm: mapRect.x + xRatio * mapRect.w,
      yMm: mapRect.y + yRatio * mapRect.h,
    };
  };

  return {
    bounds,
    centerLat,
    centerLng,
    metersWidth,
    metersHeight,
    metersPerMm,
    scaleDenominator,
    scaleBarMeters,
    scaleBarLabel: formatScaleDistanceLabel(scaleBarMeters),
    scaleBarMm,
    project,
  };
}

function pickNiceGridStep(span: number, targetLines = 5): number {
  if (!Number.isFinite(span) || span <= 0) return 100;
  const rough = span / Math.max(2, targetLines);
  const pow = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / pow;
  if (norm >= 7.5) return 10 * pow;
  if (norm >= 3.5) return 5 * pow;
  if (norm >= 1.5) return 2 * pow;
  return pow;
}

export function resolveEffectiveUtmZoneId(
  network: HydraulicNetwork,
  centerLat: number,
  centerLng: number
): string {
  const preferred = network.coordinateBounds?.preferredUtmZone;
  if (preferred && preferred !== 'auto' && getUtmZoneInfo(preferred)) {
    return preferred;
  }
  return detectNaturalUtmZone(centerLat, centerLng).id;
}

/**
 * Generates coordinate grid lines (graticule ticks) in UTM meters or WGS84 degrees.
 */
export function computeGridTicks(
  proj: ProjectedMapWindow,
  mapRect: RectMm,
  mode: PrintGridMode,
  utmZoneId: string
): GridLineTick[] {
  if (mode === 'none') return [];
  const ticks: GridLineTick[] = [];

  if (mode === 'wgs84') {
    const latSpan = proj.bounds.maxLat - proj.bounds.minLat;
    const lngSpan = proj.bounds.maxLng - proj.bounds.minLng;
    const latStep = pickNiceGridStep(latSpan, Math.max(3, Math.round(mapRect.h / 45)));
    const lngStep = pickNiceGridStep(lngSpan, Math.max(3, Math.round(mapRect.w / 55)));
    const latDec = latStep < 0.001 ? 5 : latStep < 0.01 ? 4 : latStep < 0.1 ? 3 : 2;
    const lngDec = lngStep < 0.001 ? 5 : lngStep < 0.01 ? 4 : lngStep < 0.1 ? 3 : 2;

    const firstLat = Math.ceil(proj.bounds.minLat / latStep) * latStep;
    for (let lat = firstLat; lat <= proj.bounds.maxLat + 1e-9; lat += latStep) {
      const pt = proj.project(lat, proj.centerLng);
      if (pt.yMm >= mapRect.y + 4 && pt.yMm <= mapRect.y + mapRect.h - 4) {
        ticks.push({
          axis: 'y',
          posMm: pt.yMm,
          label: `${Math.abs(lat).toFixed(latDec)}°${lat < 0 ? 'S' : 'N'}`,
          value: lat,
        });
      }
    }

    const firstLng = Math.ceil(proj.bounds.minLng / lngStep) * lngStep;
    for (let lng = firstLng; lng <= proj.bounds.maxLng + 1e-9; lng += lngStep) {
      const pt = proj.project(proj.centerLat, lng);
      if (pt.xMm >= mapRect.x + 6 && pt.xMm <= mapRect.x + mapRect.w - 6) {
        ticks.push({
          axis: 'x',
          posMm: pt.xMm,
          label: `${Math.abs(lng).toFixed(lngDec)}°${lng >= 0 ? 'E' : 'W'}`,
          value: lng,
        });
      }
    }
    return ticks;
  }

  // UTM grid in meters
  const corners = [
    latLngToUtm(proj.bounds.minLat, proj.bounds.minLng, utmZoneId),
    latLngToUtm(proj.bounds.minLat, proj.bounds.maxLng, utmZoneId),
    latLngToUtm(proj.bounds.maxLat, proj.bounds.minLng, utmZoneId),
    latLngToUtm(proj.bounds.maxLat, proj.bounds.maxLng, utmZoneId),
  ];
  const minE = Math.min(...corners.map((c) => c.easting));
  const maxE = Math.max(...corners.map((c) => c.easting));
  const minN = Math.min(...corners.map((c) => c.northing));
  const maxN = Math.max(...corners.map((c) => c.northing));

  const stepE = Math.max(50, pickNiceGridStep(maxE - minE, Math.max(3, Math.round(mapRect.w / 55))));
  const stepN = Math.max(50, pickNiceGridStep(maxN - minN, Math.max(3, Math.round(mapRect.h / 45))));

  const firstE = Math.ceil(minE / stepE) * stepE;
  const centerN = (minN + maxN) / 2;
  for (let e = firstE; e <= maxE; e += stepE) {
    try {
      const ll = utmToLatLng(e, centerN, utmZoneId);
      const pt = proj.project(ll.lat, ll.lng);
      if (pt.xMm >= mapRect.x + 8 && pt.xMm <= mapRect.x + mapRect.w - 8) {
        ticks.push({
          axis: 'x',
          posMm: pt.xMm,
          label: `${Math.round(e).toLocaleString('id-ID')} E`,
          value: e,
        });
      }
    } catch {
      // skip invalid edge coordinate
    }
  }

  const firstN = Math.ceil(minN / stepN) * stepN;
  const centerE = (minE + maxE) / 2;
  for (let n = firstN; n <= maxN; n += stepN) {
    try {
      const ll = utmToLatLng(centerE, n, utmZoneId);
      const pt = proj.project(ll.lat, ll.lng);
      if (pt.yMm >= mapRect.y + 6 && pt.yMm <= mapRect.y + mapRect.h - 6) {
        ticks.push({
          axis: 'y',
          posMm: pt.yMm,
          label: `${Math.round(n).toLocaleString('id-ID')} N`,
          value: n,
        });
      }
    } catch {
      // skip invalid edge coordinate
    }
  }

  return ticks;
}

export function getNodeMetricValue(
  network: HydraulicNetwork,
  nodeId: string,
  metric: NodeColorBy,
  timestep: TimestepResult | null
): number | null {
  const n = network.nodes[nodeId];
  if (!n) return null;
  const res = timestep?.nodes[nodeId];
  switch (metric) {
    case 'elevation':
      return n.elevation;
    case 'demand':
      return n.type === 'junction' ? n.baseDemand : 0;
    case 'actualDemand':
      return res ? res.demand : null;
    case 'pressure':
      if (!res) return null;
      return Math.abs(res.pressure) < 1e-3 ? 0 : res.pressure;
    case 'head':
      return res ? res.head : n.type === 'reservoir' ? n.head : null;
    case 'waterAge':
      return res ? res.waterAge : null;
    case 'quality':
      return res ? res.quality : n.initQuality ?? null;
    default:
      return null;
  }
}

export function getLinkMetricValue(
  network: HydraulicNetwork,
  linkId: string,
  metric: LinkColorBy,
  timestep: TimestepResult | null
): number | null {
  const l = network.links[linkId];
  if (!l) return null;
  const res = timestep?.links[linkId];
  switch (metric) {
    case 'diameter':
      return l.type === 'pipe' || l.type === 'valve' ? l.diameter : null;
    case 'roughness':
      return l.type === 'pipe' ? l.roughness : null;
    case 'flow':
      return res ? Math.abs(res.flow) : null;
    case 'velocity':
      return res ? Math.abs(res.velocity) : null;
    case 'unitHeadloss':
      return res ? Math.abs(res.unitHeadloss) : null;
    default:
      return null;
  }
}

export function buildLegendSection(
  title: string,
  unit: string,
  values: number[],
  mode: SymbologyRangeMode,
  rampId: ColorRampId,
  lang: 'id' | 'en',
  opts?: {
    classes?: number;
    reversed?: boolean;
    paletteMode?: SymbologyPaletteMode;
    manualBreaks?: number[];
    manualColors?: string[];
  }
): { scale: ClassifiedScale; section: PrintLegendSection } {
  const scale = computeClassifiedScale(values, mode, rampId, opts);
  const entries: LegendClassEntry[] = [];

  if (mode === 'continuous') {
    entries.push({
      color: scale.colors[0],
      label: `${formatLegendBreak(scale.min, lang)} – ${formatLegendBreak(scale.max, lang)} ${unit}`.trim(),
    });
  } else {
    const clsCount = scale.colors.length;
    for (let i = 0; i < clsCount; i++) {
      const low = i === 0 ? scale.min : scale.breaks[i - 1];
      const high = i === clsCount - 1 ? scale.max : scale.breaks[i];
      const loTxt = formatLegendBreak(Math.min(low, high), lang);
      const hiTxt = formatLegendBreak(Math.max(low, high), lang);
      entries.push({
        color: scale.colors[i],
        label: i === 0 && low > scale.breaks[0]
          ? `≤ ${formatLegendBreak(scale.breaks[0], lang)}`
          : i === clsCount - 1 && high < scale.breaks[scale.breaks.length - 1]
            ? `> ${formatLegendBreak(scale.breaks[scale.breaks.length - 1], lang)}`
            : `${loTxt} – ${hiTxt}`,
      });
    }
  }

  return {
    scale,
    section: {
      title,
      unit,
      mode,
      colors: scale.colors,
      entries,
    },
  };
}

export function getMetricUnitLabel(
  network: HydraulicNetwork,
  kind: 'node' | 'link',
  metric: NodeColorBy | LinkColorBy
): string {
  const u = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  if (kind === 'node') {
    switch (metric as NodeColorBy) {
      case 'pressure':
      case 'head':
        return u.pressureLabel;
      case 'elevation':
        return u.lengthLabel;
      case 'demand':
      case 'actualDemand':
        return u.flowLabel;
      case 'waterAge':
        return 'jam';
      case 'quality':
        return network.options.qualityType === 'TRACE' ? '%' : network.options.massUnits ?? 'mg/L';
      default:
        return '';
    }
  }
  switch (metric as LinkColorBy) {
    case 'flow':
      return u.flowLabel;
    case 'velocity':
      return u.velocityLabel;
    case 'unitHeadloss':
      return u.headlossLabel;
    case 'diameter':
      return u.diamLabel;
    case 'roughness':
      return network.options.headlossFormula === 'D-W' ? 'mm' : 'C';
    default:
      return '';
  }
}

export function getMetricDisplayLabel(
  kind: 'node' | 'link',
  metric: NodeColorBy | LinkColorBy,
  lang: 'id' | 'en'
): string {
  if (kind === 'node') {
    const idLabel = NODE_COLOR_LABELS[metric as NodeColorBy] ?? String(metric);
    if (lang === 'id') return idLabel;
    const enMap: Record<NodeColorBy, string> = {
      none: 'Uniform',
      pressure: 'Pressure',
      head: 'Hydraulic Head',
      elevation: 'Elevation',
      demand: 'Base Demand',
      actualDemand: 'Actual Demand',
      waterAge: 'Water Age',
      quality: 'Quality / Trace',
    };
    return enMap[metric as NodeColorBy] ?? idLabel;
  }
  const idLabel = LINK_COLOR_LABELS[metric as LinkColorBy] ?? String(metric);
  if (lang === 'id') return idLabel;
  const enMap: Record<LinkColorBy, string> = {
    none: 'Uniform',
    flow: 'Flow (abs.)',
    velocity: 'Velocity',
    unitHeadloss: 'Unit Headloss',
    diameter: 'Diameter',
    roughness: 'Roughness',
    status: 'Operation Status',
  };
  return enMap[metric as LinkColorBy] ?? idLabel;
}

export function computePrintHydraulicSummary(
  network: HydraulicNetwork,
  timestep: TimestepResult | null
): PrintHydraulicSummary {
  const nodes = Object.values(network.nodes);
  const links = Object.values(network.links);
  const u = getUnitConversion(network.options.flowUnits, network.options.specificGravity);

  const junctionCount = nodes.filter((n) => n.type === 'junction').length;
  const reservoirCount = nodes.filter((n) => n.type === 'reservoir').length;
  const tankCount = nodes.filter((n) => n.type === 'tank').length;

  const pipeCount = links.filter((l) => l.type === 'pipe').length;
  const pumpCount = links.filter((l) => l.type === 'pump').length;
  const valveCount = links.filter((l) => l.type === 'valve').length;

  const totalPipeLengthM = links.reduce((sum, l) => {
    if (l.type === 'pipe' && Number.isFinite(l.length)) {
      return sum + l.length * u.lengthToM;
    }
    return sum;
  }, 0);

  const customerCount = network.customerPoints ? Object.keys(network.customerPoints).length : 0;

  return {
    nodeCount: nodes.length,
    junctionCount,
    reservoirCount,
    tankCount,
    linkCount: links.length,
    pipeCount,
    pumpCount,
    valveCount,
    customerCount,
    totalPipeLengthM,
    minPressureText: timestep ? `${timestep.minPressure.toFixed(2)} ${u.pressureLabel}` : '—',
    maxPressureText: timestep ? `${timestep.maxPressure.toFixed(2)} ${u.pressureLabel}` : '—',
    maxVelocityText: timestep ? `${timestep.maxVelocity.toFixed(2)} ${u.velocityLabel}` : '—',
    totalDemandText: timestep ? `${timestep.totalDemand.toFixed(2)} ${u.flowLabel}` : '—',
    timeLabel: timestep?.timeLabel ?? null,
  };
}

export function resolveNodePrintColor(
  value: number | null,
  nodeColorBy: NodeColorBy,
  scale: ClassifiedScale | null,
  mode: SymbologyRangeMode,
  fallbackColor: string
): string {
  if (nodeColorBy === 'none' || !scale || value === null || !Number.isFinite(value)) {
    return fallbackColor;
  }
  return classifyValueColor(value, scale, mode);
}

export function resolveLinkPrintColor(
  value: number | null,
  linkStatus: string | undefined,
  linkColorBy: LinkColorBy,
  scale: ClassifiedScale | null,
  mode: SymbologyRangeMode,
  fallbackColor: string
): string {
  if (linkColorBy === 'status') {
    if (linkStatus === 'Closed' || linkStatus === 'CV-Closed') return '#dc2626';
    if (linkStatus === 'Active') return '#d97706';
    return '#0e7490';
  }
  if (linkColorBy === 'none' || !scale || value === null || !Number.isFinite(value)) {
    return fallbackColor;
  }
  return classifyValueColor(value, scale, mode);
}

/**
 * Computes print marker radius (in paper millimeters) for a node, mirroring
 * canvas proportional scaling (`nodeSizeMode`) multiplied by user print `nodeSizeScale`.
 */
export function resolvePrintNodeRadiusMm(
  nodeType: 'junction' | 'reservoir' | 'tank',
  metricVal: number | null,
  nodeColorBy: NodeColorBy,
  nodeScale: ClassifiedScale | null,
  nodeSizeMode: NodeSizeMode | undefined,
  nodeSizeScale: number,
  assetSizeScale?: number
): number {
  const scale = Math.max(0.4, Math.min(2.6, Number.isFinite(nodeSizeScale) ? nodeSizeScale : 1));
  const specialScale =
    assetSizeScale !== undefined
      ? Math.max(0.4, Math.min(2.6, Number.isFinite(assetSizeScale) ? assetSizeScale : 1))
      : scale;
  if (nodeType === 'reservoir') return 2.4 * specialScale;
  if (nodeType === 'tank') return 2.3 * specialScale;

  const baseMm = 1.45;
  if (
    nodeSizeMode &&
    nodeSizeMode !== 'uniform' &&
    nodeColorBy !== 'none' &&
    nodeScale &&
    metricVal !== null &&
    Number.isFinite(metricVal)
  ) {
    const pxR = computeNodeRadiusPx(metricVal, nodeScale.min, nodeScale.max, nodeSizeMode, 5.3);
    const factor = pxR / 5.3;
    return Math.max(0.55, baseMm * factor * scale);
  }
  return baseMm * scale;
}

export function resolvePrintCustomerRadiusMm(customerSizeScale: number): number {
  const scale = Math.max(0.4, Math.min(2.6, Number.isFinite(customerSizeScale) ? customerSizeScale : 1));
  return 0.72 * scale;
}

export function resolvePrintAccessorySizeMm(
  kind: 'pump' | 'valve' | 'arrow',
  scaleFactor: number
): number {
  const scale = Math.max(0.4, Math.min(2.6, Number.isFinite(scaleFactor) ? scaleFactor : 1));
  const base = kind === 'pump' ? 1.8 : kind === 'valve' ? 1.65 : 1.45;
  return base * scale;
}

/**
 * Computes print link stroke width (in paper millimeters) based on diameter,
 * active flow/velocity, or uniform thickness, scaled by `linkSizeScale`.
 */
export function resolvePrintLinkWidthMm(
  link: NetworkLink,
  diamToM: number,
  linkSizeMode: PrintLinkSizeMode | undefined,
  linkSizeScale: number,
  metricRange?: { min: number; max: number } | null,
  flow?: number | null,
  velocity?: number | null
): number {
  const scale = Math.max(0.4, Math.min(2.6, Number.isFinite(linkSizeScale) ? linkSizeScale : 1));
  const mode = linkSizeMode ?? 'diameter';

  let baseMm: number;
  if (mode === 'uniform') {
    baseMm = 0.72;
  } else if (mode === 'flow' || mode === 'velocity') {
    const val =
      mode === 'flow'
        ? flow !== null && flow !== undefined && Number.isFinite(flow)
          ? Math.abs(flow)
          : null
        : velocity !== null && velocity !== undefined && Number.isFinite(velocity)
          ? Math.abs(velocity)
          : null;
    if (val !== null && metricRange) {
      const span = Math.max(1e-6, metricRange.max - metricRange.min);
      const t = Math.max(0, Math.min(1, (val - metricRange.min) / span));
      baseMm = 0.42 + t * 1.18;
    } else {
      baseMm = 0.65;
    }
  } else {
    const diamMm =
      link.type === 'pipe' || link.type === 'valve' ? link.diameter * diamToM * 1000 : 150;
    baseMm = Math.max(0.45, Math.min(1.45, 0.35 + (diamMm / 400) * 0.85));
  }

  return Math.max(0.25, Math.min(3.8, baseMm * scale));
}

export function createDefaultPrintConfig(
  network: HydraulicNetwork,
  lang: 'id' | 'en'
): MapPrintConfig {
  const now = new Date();
  const dateText = now.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  return {
    paperSize: 'A3',
    orientation: 'landscape',
    titleBlockStyle: 'sidebar',
    dpi: 200,
    backgroundMode: 'basemap',
    title: network.name || (lang === 'id' ? 'Peta Jaringan Distribusi Air Minum' : 'Water Distribution Network Map'),
    subtitle:
      lang === 'id'
        ? 'Hasil Simulasi Hidrolika EPANET 2.2'
        : 'EPANET 2.2 Hydraulic Simulation Results',
    organization: lang === 'id' ? 'Divisi Perencanaan Teknis SPAM' : 'Water Supply Engineering Division',
    location: '',
    docNumber: 'SPAM-MAP-001',
    revision: 'Rev. 0',
    dateText,
    drawnBy: '',
    checkedBy: '',
    approvedBy: '',
    notes:
      lang === 'id'
        ? 'Datum WGS 84. Periksa kondisi lapangan sebelum pelaksanaan konstruksi.'
        : 'WGS 84 datum. Verify field conditions prior to construction.',
    showGrid: 'utm',
    showNorthArrow: true,
    showScaleBar: true,
    showLegend: true,
    showNodeSymbology: true,
    showLinkSymbology: true,
    showSummary: true,
    showLogo: true,
    showNodeLabels: true,
    showLinkLabels: false,
    showFlowArrows: true,
    showCustomerPoints: true,
    showZones: true,
    showAssetCounts: true,
    showHeatmap: false,
    showHeatmapContours: true,
    heatmapMetric: 'pressure',
    heatmapRampId: 'epanet-jet',
    heatmapOpacity: 0.55,
    heatmapContourBands: 8,
    heatmapRadiusFactor: 0.42,
    nodeSizeScale: 1,
    linkSizeMode: 'diameter',
    linkSizeScale: 1,
    customerSizeScale: 1,
    assetSizeScale: 1,
    flowArrowScale: 1,
    labelSizeScale: 1,
    useCurrentTimestep: true,
    fitMode: 'network',
  };
}

export interface PrintHeatmapLayer {
  grid: IdwGrid;
  rgba: Uint8ClampedArray;
  domainMin: number;
  domainMax: number;
  contourInterval: number;
  contourSegments: ContourSegment[];
  legendSection: PrintLegendSection;
}

export function getPrintHeatmapMetricTitle(
  metric: HeatmapMetric,
  lang: 'id' | 'en'
): string {
  switch (metric) {
    case 'pressure':
      return lang === 'en' ? 'IDW Heatmap: Pressure' : 'Heatmap IDW: Tekanan';
    case 'head':
      return lang === 'en' ? 'IDW Heatmap: Hydraulic Head' : 'Heatmap IDW: Head Hidrolik';
    case 'elevation':
      return lang === 'en' ? 'IDW Heatmap: Elevation' : 'Heatmap IDW: Elevasi';
    case 'waterAge':
      return lang === 'en' ? 'IDW Heatmap: Water Age' : 'Heatmap IDW: Umur Air';
    case 'deltaPressure':
      return lang === 'en' ? 'IDW Heatmap: Δ Pressure' : 'Heatmap IDW: Δ Tekanan';
  }
}

/**
 * Pure computation of the IDW heatmap raster, Marching Squares contour segments,
 * and continuous legend section for print layout rendering & unit tests.
 */
export function buildPrintHeatmapLayer(
  network: HydraulicNetwork,
  timestep: TimestepResult | null | undefined,
  config: MapPrintConfig,
  lang: 'id' | 'en',
  options?: {
    deltaReport?: ScenarioDeltaReport | null;
    darkMode?: boolean;
  }
): PrintHeatmapLayer | null {
  if (!config.showHeatmap) return null;
  const metric = config.heatmapMetric ?? 'pressure';
  const deltaReport = options?.deltaReport ?? null;
  if (metric === 'deltaPressure' && !deltaReport) return null;

  const samples = collectHeatmapSamples(network, timestep, metric, deltaReport);
  if (samples.length === 0) return null;

  const grid = buildIdwGrid(samples, {
    resolution: 180,
    power: 2,
    influenceRadiusFactor: config.heatmapRadiusFactor ?? 0.42,
  });
  if (!grid) return null;

  const isDiverging = metric === 'deltaPressure';
  const rampId = config.heatmapRampId ?? 'epanet-jet';
  const contourBands = config.heatmapContourBands ?? 8;

  const rendered = renderIdwGridToRgba(grid, rampId, {
    divergingZeroCentered: isDiverging,
    domainMin: isDiverging && deltaReport ? -deltaReport.maxAbsDelta : grid.min,
    domainMax: isDiverging && deltaReport ? deltaReport.maxAbsDelta : grid.max,
    showContours: false,
    contourBands,
    darkMode: Boolean(options?.darkMode),
  });

  const showContours = config.showHeatmapContours ?? true;
  const contourSegments = showContours
    ? extractContourSegments(grid, rendered.domainMin, rendered.domainMax, contourBands)
    : [];

  const unit = getHeatmapMetricUnit(metric, network);
  const minTxt = formatLegendBreak(rendered.domainMin, lang);
  const maxTxt = formatLegendBreak(rendered.domainMax, lang);
  const maxPrefix = isDiverging && rendered.domainMax > 0 ? '+' : '';
  const contourSuffix =
    showContours && contourSegments.length > 0
      ? lang === 'en'
        ? ` · Contour Δ ${formatLegendBreak(rendered.contourInterval, lang)}`
        : ` · Kontur Δ ${formatLegendBreak(rendered.contourInterval, lang)}`
      : '';
  const rampColors = COLOR_RAMPS[rampId]?.colors ?? COLOR_RAMPS['epanet-jet'].colors;

  const legendSection: PrintLegendSection = {
    title: getPrintHeatmapMetricTitle(metric, lang),
    unit,
    mode: 'continuous',
    colors: [...rampColors],
    entries: [
      {
        color: rampColors[0],
        label: `${minTxt} – ${maxPrefix}${maxTxt} ${unit}${contourSuffix}`.trim(),
      },
    ],
  };

  return {
    grid,
    rgba: rendered.rgba,
    domainMin: rendered.domainMin,
    domainMax: rendered.domainMax,
    contourInterval: rendered.contourInterval,
    contourSegments,
    legendSection,
  };
}

