import {
  ColorRampId,
  HydraulicNetwork,
  SimulationResult,
  TimestepResult,
} from './types';
import { COLOR_RAMPS } from '../utils/colorScales';
import { getUnitConversion } from './units';

export type HeatmapMetric =
  | 'pressure'
  | 'head'
  | 'elevation'
  | 'waterAge'
  | 'deltaPressure';

export interface HeatmapConfig {
  enabled: boolean;
  metric: HeatmapMetric;
  rampId: ColorRampId;
  opacity: number; // 0.1..0.95
  power: number; // IDW exponent, default 2
  resolution: number; // grid max dimension, default 160
  influenceRadiusFactor: number; // 0.15..1.0 of network span
  showContours: boolean;
  contourBands: number; // 4..14
}

export function createDefaultHeatmapConfig(): HeatmapConfig {
  return {
    enabled: false,
    metric: 'pressure',
    rampId: 'epanet-jet',
    opacity: 0.55,
    power: 2,
    resolution: 160,
    influenceRadiusFactor: 0.42,
    showContours: true,
    contourBands: 8,
  };
}

export interface HeatmapSamplePoint {
  id: string;
  lat: number;
  lng: number;
  value: number;
}

export interface GeoBounds {
  south: number;
  west: number;
  north: number;
  east: number;
}

export interface IdwGrid {
  cols: number;
  rows: number;
  bounds: GeoBounds;
  /** Row 0 = north edge (top of image), Row rows-1 = south edge (bottom). */
  values: Float32Array;
  /** 0..255 soft alpha mask fading out far from sample nodes. */
  alphaMask: Uint8Array;
  min: number;
  max: number;
  sampleCount: number;
}

export interface NodeDeltaEntry {
  nodeId: string;
  basePressure: number;
  scenarioPressure: number;
  delta: number;
}

export interface ScenarioDeltaReport {
  scenarioId: string;
  scenarioName: string;
  timestepHours: number;
  timestepLabel: string;
  pressureUnit: string;
  nodeDeltas: Record<string, NodeDeltaEntry>;
  minDelta: number;
  maxDelta: number;
  maxAbsDelta: number;
  avgDelta: number;
  improvedCount: number;
  worsenedCount: number;
  unchangedCount: number;
  totalNodes: number;
}

const METERS_PER_DEG_LAT = 111_320;

export function getDefaultRampForMetric(metric: HeatmapMetric): ColorRampId {
  switch (metric) {
    case 'deltaPressure':
      return 'diverging-rd-bu';
    case 'pressure':
      return 'epanet-jet';
    case 'head':
      return 'viridis';
    case 'elevation':
      return 'yl-gn-bu';
    case 'waterAge':
      return 'amber-crimson';
  }
}

export function getHeatmapMetricUnit(
  metric: HeatmapMetric,
  network: HydraulicNetwork
): string {
  const conv = getUnitConversion(network.options.flowUnits);
  switch (metric) {
    case 'pressure':
    case 'deltaPressure':
      return conv.pressureLabel;
    case 'head':
    case 'elevation':
      return conv.lengthLabel;
    case 'waterAge':
      return 'jam';
  }
}

/**
 * Collect finite geospatial sample points for the chosen heatmap metric.
 * Reservoirs/tanks are excluded for pressure and deltaPressure so fixed/free
 * heads do not distort distribution junction pressure contours.
 */
export function collectHeatmapSamples(
  network: HydraulicNetwork,
  timestep: TimestepResult | null | undefined,
  metric: HeatmapMetric,
  deltaReport?: ScenarioDeltaReport | null
): HeatmapSamplePoint[] {
  const out: HeatmapSamplePoint[] = [];

  for (const node of Object.values(network.nodes)) {
    if (!Number.isFinite(node.lat) || !Number.isFinite(node.lng)) continue;

    if (metric === 'elevation') {
      if (Number.isFinite(node.elevation)) {
        out.push({ id: node.id, lat: node.lat, lng: node.lng, value: node.elevation });
      }
      continue;
    }

    if (metric === 'deltaPressure') {
      if (node.type !== 'junction') continue;
      const entry = deltaReport?.nodeDeltas[node.id];
      if (entry && Number.isFinite(entry.delta)) {
        out.push({ id: node.id, lat: node.lat, lng: node.lng, value: entry.delta });
      }
      continue;
    }

    const nr = timestep?.nodes[node.id];
    if (!nr) continue;

    if (metric === 'pressure') {
      if (node.type !== 'junction') continue;
      if (Number.isFinite(nr.pressure)) {
        out.push({ id: node.id, lat: node.lat, lng: node.lng, value: nr.pressure });
      }
    } else if (metric === 'head') {
      if (Number.isFinite(nr.head)) {
        out.push({ id: node.id, lat: node.lat, lng: node.lng, value: nr.head });
      }
    } else if (metric === 'waterAge') {
      if (node.type === 'reservoir') continue;
      if (Number.isFinite(nr.waterAge)) {
        out.push({ id: node.id, lat: node.lat, lng: node.lng, value: nr.waterAge });
      }
    }
  }

  return out;
}

/**
 * Compute pressure delta (scenario - active base) per junction node at the
 * closest matching simulation timestep.
 */
export function computeScenarioPressureDelta(
  network: HydraulicNetwork,
  baseSim: SimulationResult,
  scenarioSim: SimulationResult,
  timestepIndex: number,
  scenarioId: string,
  scenarioName: string
): ScenarioDeltaReport {
  const conv = getUnitConversion(network.options.flowUnits);
  const pressureUnit = conv.pressureLabel;

  const baseTs =
    baseSim.timesteps[Math.min(Math.max(0, timestepIndex), baseSim.timesteps.length - 1)];

  if (!baseTs || scenarioSim.timesteps.length === 0) {
    return {
      scenarioId,
      scenarioName,
      timestepHours: baseTs?.timeHours ?? 0,
      timestepLabel: baseTs?.timeLabel ?? '00:00',
      pressureUnit,
      nodeDeltas: {},
      minDelta: 0,
      maxDelta: 0,
      maxAbsDelta: 0,
      avgDelta: 0,
      improvedCount: 0,
      worsenedCount: 0,
      unchangedCount: 0,
      totalNodes: 0,
    };
  }

  // Match closest timeHours in scenarioSim so EPS comparisons stay aligned
  let scenTs = scenarioSim.timesteps[0];
  let bestTimeDiff = Math.abs(scenTs.timeHours - baseTs.timeHours);
  for (let i = 1; i < scenarioSim.timesteps.length; i++) {
    const candidate = scenarioSim.timesteps[i];
    const diff = Math.abs(candidate.timeHours - baseTs.timeHours);
    if (diff < bestTimeDiff) {
      bestTimeDiff = diff;
      scenTs = candidate;
    }
  }

  const nodeDeltas: Record<string, NodeDeltaEntry> = {};
  const threshold = conv.isSI ? 0.05 : 0.07; // ~5 cm water column tolerance
  let minDelta = Infinity;
  let maxDelta = -Infinity;
  let sumDelta = 0;
  let improvedCount = 0;
  let worsenedCount = 0;
  let unchangedCount = 0;
  let totalNodes = 0;

  for (const node of Object.values(network.nodes)) {
    if (node.type !== 'junction') continue;
    const baseNode = baseTs.nodes[node.id];
    const scenNode = scenTs.nodes[node.id];
    if (!baseNode || !scenNode) continue;
    if (!Number.isFinite(baseNode.pressure) || !Number.isFinite(scenNode.pressure)) continue;

    const delta = scenNode.pressure - baseNode.pressure;
    nodeDeltas[node.id] = {
      nodeId: node.id,
      basePressure: baseNode.pressure,
      scenarioPressure: scenNode.pressure,
      delta,
    };
    if (delta < minDelta) minDelta = delta;
    if (delta > maxDelta) maxDelta = delta;
    sumDelta += delta;
    totalNodes++;

    if (delta > threshold) improvedCount++;
    else if (delta < -threshold) worsenedCount++;
    else unchangedCount++;
  }

  if (totalNodes === 0) {
    minDelta = 0;
    maxDelta = 0;
  }

  return {
    scenarioId,
    scenarioName,
    timestepHours: baseTs.timeHours,
    timestepLabel: baseTs.timeLabel,
    pressureUnit,
    nodeDeltas,
    minDelta,
    maxDelta,
    maxAbsDelta: Math.max(Math.abs(minDelta), Math.abs(maxDelta)),
    avgDelta: totalNodes > 0 ? sumDelta / totalNodes : 0,
    improvedCount,
    worsenedCount,
    unchangedCount,
    totalNodes,
  };
}

export interface BuildIdwOptions {
  resolution?: number;
  power?: number;
  influenceRadiusFactor?: number;
  paddingFactor?: number;
}

/**
 * Deterministic latitude-corrected Inverse Distance Weighting (IDW) grid builder.
 * Pure TypeScript — safe to run in Node unit tests and browser.
 */
export function buildIdwGrid(
  samples: HeatmapSamplePoint[],
  options: BuildIdwOptions = {}
): IdwGrid | null {
  const valid = samples.filter(
    (s) => Number.isFinite(s.lat) && Number.isFinite(s.lng) && Number.isFinite(s.value)
  );
  if (valid.length === 0) return null;

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minVal = Infinity;
  let maxVal = -Infinity;

  for (const s of valid) {
    if (s.lat < minLat) minLat = s.lat;
    if (s.lat > maxLat) maxLat = s.lat;
    if (s.lng < minLng) minLng = s.lng;
    if (s.lng > maxLng) maxLng = s.lng;
    if (s.value < minVal) minVal = s.value;
    if (s.value > maxVal) maxVal = s.value;
  }

  const midLat = (minLat + maxLat) * 0.5;
  const cosLat = Math.max(0.15, Math.cos((midLat * Math.PI) / 180));
  const metersPerDegLng = METERS_PER_DEG_LAT * cosLat;

  // Ensure degenerate single-node or collinear sets still get a visible footprint
  const rawHeightM = Math.max(120, (maxLat - minLat) * METERS_PER_DEG_LAT);
  const rawWidthM = Math.max(120, (maxLng - minLng) * metersPerDegLng);
  const spanM = Math.hypot(rawWidthM, rawHeightM);

  const paddingFactor = Math.max(0.08, Math.min(0.45, options.paddingFactor ?? 0.22));
  const power = Math.max(1, Math.min(5, options.power ?? 2));
  const halfPower = power * 0.5;
  const radiusFactor = Math.max(0.12, Math.min(1.5, options.influenceRadiusFactor ?? 0.42));
  const maxInfluenceM = Math.max(60, spanM * radiusFactor);
  const fadeStartM = maxInfluenceM * 0.45;
  const fadeSpanM = Math.max(1, maxInfluenceM - fadeStartM);
  const maxInfluenceSq = maxInfluenceM * maxInfluenceM;

  // Ensure grid bounds extend past the network with room for soft radial fade
  // so the overlay never clips abruptly against a hard rectangular edge.
  const padLatM = Math.max(rawHeightM * paddingFactor, maxInfluenceM * 0.55);
  const padLngM = Math.max(rawWidthM * paddingFactor, maxInfluenceM * 0.55);
  const padLat = Math.max(0.0008, padLatM / METERS_PER_DEG_LAT);
  const padLng = Math.max(0.0008, padLngM / metersPerDegLng);

  const bounds: GeoBounds = {
    south: minLat - padLat,
    north: maxLat + padLat,
    west: minLng - padLng,
    east: maxLng + padLng,
  };

  const totalHeightM = (bounds.north - bounds.south) * METERS_PER_DEG_LAT;
  const totalWidthM = (bounds.east - bounds.west) * metersPerDegLng;
  const maxDim = Math.max(24, Math.min(240, Math.round(options.resolution ?? 160)));

  let cols: number;
  let rows: number;
  if (totalWidthM >= totalHeightM) {
    cols = maxDim;
    rows = Math.max(24, Math.round((totalHeightM / totalWidthM) * maxDim));
  } else {
    rows = maxDim;
    cols = Math.max(24, Math.round((totalWidthM / totalHeightM) * maxDim));
  }

  // Pre-project sample points into local meters relative to southwest corner
  const n = valid.length;
  const sx = new Float64Array(n);
  const sy = new Float64Array(n);
  const sv = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    sx[i] = (valid[i].lng - bounds.west) * metersPerDegLng;
    sy[i] = (valid[i].lat - bounds.south) * METERS_PER_DEG_LAT;
    sv[i] = valid[i].value;
  }

  const values = new Float32Array(cols * rows);
  const alphaMask = new Uint8Array(cols * rows);
  const cellW = totalWidthM / cols;
  const cellH = totalHeightM / rows;

  for (let r = 0; r < rows; r++) {
    // Row 0 corresponds to north (top edge of image)
    const py = totalHeightM - (r + 0.5) * cellH;
    const rowOffset = r * cols;

    for (let c = 0; c < cols; c++) {
      const px = (c + 0.5) * cellW;
      let weightSum = 0;
      let weightedValSum = 0;
      let minDistSq = Infinity;
      let exactHitVal: number | null = null;

      for (let i = 0; i < n; i++) {
        const dx = px - sx[i];
        const dy = py - sy[i];
        const d2 = dx * dx + dy * dy;
        if (d2 < minDistSq) minDistSq = d2;

        if (d2 < 1e-6) {
          exactHitVal = sv[i];
          break;
        }
        // Skip extremely distant points only if well past max influence
        const w = halfPower === 1 ? 1 / d2 : Math.pow(d2, -halfPower);
        weightSum += w;
        weightedValSum += w * sv[i];
      }

      const idx = rowOffset + c;
      let maskA = 0;
      if (exactHitVal !== null) {
        values[idx] = exactHitVal;
        maskA = 255;
      } else {
        values[idx] = weightSum > 0 ? weightedValSum / weightSum : minVal;
        if (minDistSq < maxInfluenceSq) {
          const dist = Math.sqrt(minDistSq);
          if (dist <= fadeStartM) {
            maskA = 255;
          } else {
            const t = 1 - Math.min(1, (dist - fadeStartM) / fadeSpanM);
            const smooth = t * t * (3 - 2 * t);
            maskA = Math.round(smooth * 255);
          }
        }
      }

      // Soft outer raster edge feather (10% margin) guarantees zero hard box edges
      // even when user sets a large IDW influence radius.
      if (maskA > 0) {
        const edgeX = Math.min(c, cols - 1 - c) / Math.max(1, cols * 0.12);
        const edgeY = Math.min(r, rows - 1 - r) / Math.max(1, rows * 0.12);
        const edgeT = Math.max(0, Math.min(1, Math.min(edgeX, edgeY)));
        if (edgeT < 1) {
          const feather = edgeT * edgeT * (3 - 2 * edgeT);
          maskA = Math.round(maskA * feather);
        }
      }
      alphaMask[idx] = maskA;
    }
  }

  return {
    cols,
    rows,
    bounds,
    values,
    alphaMask,
    min: minVal,
    max: maxVal,
    sampleCount: n,
  };
}

function hexToRgbTuple(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [100, 116, 139];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function sampleRampRgb(tRaw: number, paletteRgb: Array<[number, number, number]>): [number, number, number] {
  const t = Math.max(0, Math.min(1, Number.isFinite(tRaw) ? tRaw : 0.5));
  const len = paletteRgb.length;
  if (len === 0) return [100, 116, 139];
  if (len === 1) return paletteRgb[0];
  const scaled = t * (len - 1);
  const idx = Math.min(len - 2, Math.floor(scaled));
  const localT = scaled - idx;
  const a = paletteRgb[idx];
  const b = paletteRgb[idx + 1];
  return [
    Math.round(a[0] + (b[0] - a[0]) * localT),
    Math.round(a[1] + (b[1] - a[1]) * localT),
    Math.round(a[2] + (b[2] - a[2]) * localT),
  ];
}

export interface RenderGridOptions {
  /** Zero-centered diverging mode (used for Δ Tekanan: red = drop, white = 0, blue = gain). */
  divergingZeroCentered?: boolean;
  /** Optional explicit domain override for consistent legends. */
  domainMin?: number;
  domainMax?: number;
  showContours?: boolean;
  contourBands?: number;
  darkMode?: boolean;
}

export interface RenderedHeatmapData {
  rgba: Uint8ClampedArray;
  domainMin: number;
  domainMax: number;
  contourInterval: number;
}

/**
 * Render an IDW grid to an RGBA pixel buffer (with optional crisp isolines).
 * Returns the exact color domain used so UI legends match pixels 1:1.
 */
export function renderIdwGridToRgba(
  grid: IdwGrid,
  rampId: ColorRampId,
  options: RenderGridOptions = {}
): RenderedHeatmapData {
  const rampColors =
    COLOR_RAMPS[rampId]?.colors ?? COLOR_RAMPS['epanet-jet'].colors;
  const paletteRgb = rampColors.map(hexToRgbTuple);

  let domainMin: number;
  let domainMax: number;
  if (options.divergingZeroCentered) {
    const absMax = Math.max(
      Math.abs(options.domainMin ?? grid.min),
      Math.abs(options.domainMax ?? grid.max),
      0.01
    );
    domainMin = -absMax;
    domainMax = absMax;
  } else {
    domainMin = options.domainMin ?? grid.min;
    domainMax = options.domainMax ?? grid.max;
    if (Math.abs(domainMax - domainMin) < 1e-6) {
      domainMax = domainMin + 1;
    }
  }

  const span = domainMax - domainMin;
  const bands = Math.max(3, Math.min(18, Math.round(options.contourBands ?? 8)));
  const contourInterval = span / bands;
  const showContours = Boolean(options.showContours);
  const contourColor: [number, number, number] = options.darkMode
    ? [241, 245, 249]
    : [15, 23, 42];

  const { cols, rows, values, alphaMask } = grid;
  const rgba = new Uint8ClampedArray(cols * rows * 4);

  // Precompute band indices for sharp contour line detection
  const bandIdx = showContours ? new Int16Array(cols * rows) : null;
  if (bandIdx) {
    for (let i = 0; i < cols * rows; i++) {
      bandIdx[i] = Math.floor((values[i] - domainMin) / contourInterval);
    }
  }

  for (let r = 0; r < rows; r++) {
    const rowOffset = r * cols;
    for (let c = 0; c < cols; c++) {
      const idx = rowOffset + c;
      const maskA = alphaMask[idx];
      const outIdx = idx * 4;
      if (maskA === 0) {
        rgba[outIdx + 3] = 0;
        continue;
      }

      const v = values[idx];
      const t = (v - domainMin) / span;
      let [red, green, blue] = sampleRampRgb(t, paletteRgb);
      let finalAlpha = maskA;

      // For diverging Δ Tekanan, gently soften alpha right at Δ ≈ 0 so unchanged zones stay clear
      if (options.divergingZeroCentered) {
        const normalizedAbs = Math.abs(v) / (span * 0.5);
        const deltaWeight = Math.min(1, 0.22 + normalizedAbs * 1.45);
        finalAlpha = Math.round(maskA * deltaWeight);
      }

      if (bandIdx) {
        const curBand = bandIdx[idx];
        const isEdge =
          (c + 1 < cols && alphaMask[idx + 1] > 40 && bandIdx[idx + 1] !== curBand) ||
          (r + 1 < rows && alphaMask[idx + cols] > 40 && bandIdx[idx + cols] !== curBand);
        if (isEdge && maskA > 45) {
          // Crisp semi-opaque isoline blended on top of the raster fill
          const blend = 0.62;
          red = Math.round(red * (1 - blend) + contourColor[0] * blend);
          green = Math.round(green * (1 - blend) + contourColor[1] * blend);
          blue = Math.round(blue * (1 - blend) + contourColor[2] * blend);
          finalAlpha = Math.max(finalAlpha, Math.round(maskA * 0.92));
        }
      }

      rgba[outIdx] = red;
      rgba[outIdx + 1] = green;
      rgba[outIdx + 2] = blue;
      rgba[outIdx + 3] = finalAlpha;
    }
  }

  return {
    rgba,
    domainMin,
    domainMax,
    contourInterval,
  };
}

export interface ContourSegment {
  /** Normalized [0..1] coordinates relative to the grid image bounds. */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  level: number;
}

/**
 * Pure Marching Squares contour isoline extractor with linear edge interpolation.
 * Only emits segments inside cells with visible alphaMask (> 85) so lines fade
 * naturally within the network footprint instead of forming floating rings.
 */
export function extractContourSegments(
  grid: IdwGrid,
  domainMin: number,
  domainMax: number,
  bands: number
): ContourSegment[] {
  const { cols, rows, values, alphaMask } = grid;
  if (cols < 2 || rows < 2) return [];
  const span = domainMax - domainMin;
  if (!Number.isFinite(span) || span < 1e-6) return [];

  const safeBands = Math.max(3, Math.min(18, Math.round(bands)));
  const step = span / safeBands;
  const invW = 1 / (cols - 1);
  const invH = 1 / (rows - 1);
  const segments: ContourSegment[] = [];

  const interp = (a: number, b: number, level: number): number => {
    const denom = b - a;
    if (Math.abs(denom) < 1e-9) return 0.5;
    return Math.max(0, Math.min(1, (level - a) / denom));
  };

  for (let b = 1; b < safeBands; b++) {
    const level = domainMin + b * step;

    for (let r = 0; r < rows - 1; r++) {
      const rowA = r * cols;
      const rowB = (r + 1) * cols;

      for (let c = 0; c < cols - 1; c++) {
        // Require cell to lie within visible heatmap footprint
        if (
          alphaMask[rowA + c] < 85 ||
          alphaMask[rowA + c + 1] < 85 ||
          alphaMask[rowB + c + 1] < 85 ||
          alphaMask[rowB + c] < 85
        ) {
          continue;
        }

        const vTL = values[rowA + c];
        const vTR = values[rowA + c + 1];
        const vBR = values[rowB + c + 1];
        const vBL = values[rowB + c];

        let mask = 0;
        if (vTL >= level) mask |= 8;
        if (vTR >= level) mask |= 4;
        if (vBR >= level) mask |= 2;
        if (vBL >= level) mask |= 1;
        if (mask === 0 || mask === 15) continue;

        const top = { x: (c + interp(vTL, vTR, level)) * invW, y: r * invH };
        const right = { x: (c + 1) * invW, y: (r + interp(vTR, vBR, level)) * invH };
        const bottom = { x: (c + interp(vBL, vBR, level)) * invW, y: (r + 1) * invH };
        const left = { x: c * invW, y: (r + interp(vTL, vBL, level)) * invH };

        const pushSeg = (p1: { x: number; y: number }, p2: { x: number; y: number }) => {
          segments.push({ x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, level });
        };

        switch (mask) {
          case 1:
          case 14:
            pushSeg(left, bottom);
            break;
          case 2:
          case 13:
            pushSeg(bottom, right);
            break;
          case 3:
          case 12:
            pushSeg(left, right);
            break;
          case 4:
          case 11:
            pushSeg(top, right);
            break;
          case 5: {
            const avg = (vTL + vTR + vBR + vBL) * 0.25;
            if (avg >= level) {
              pushSeg(left, top);
              pushSeg(bottom, right);
            } else {
              pushSeg(left, bottom);
              pushSeg(top, right);
            }
            break;
          }
          case 6:
          case 9:
            pushSeg(top, bottom);
            break;
          case 7:
          case 8:
            pushSeg(left, top);
            break;
          case 10: {
            const avg = (vTL + vTR + vBR + vBL) * 0.25;
            if (avg >= level) {
              pushSeg(left, bottom);
              pushSeg(top, right);
            } else {
              pushSeg(left, top);
              pushSeg(bottom, right);
            }
            break;
          }
        }
      }
    }
  }

  return segments;
}
