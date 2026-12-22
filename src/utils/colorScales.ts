import {
  ColorRampId,
  LinkColorBy,
  NodeColorBy,
  NodeSizeMode,
  SymbologyPaletteMode,
  SymbologyRangeMode,
} from '../engine/types';

export interface ColorStop {
  t: number; // 0..1
  color: string;
}

export interface RampDefinition {
  id: ColorRampId;
  name: string;
  kind: SymbologyPaletteMode;
  colors: string[]; // 5 canonical stops from low to high
}

export const COLOR_RAMPS: Record<ColorRampId, RampDefinition> = {
  'yl-gn-bu': {
    id: 'yl-gn-bu',
    name: 'Yellow – Green – Navy',
    kind: 'continuous',
    colors: ['#e8ee5a', '#81d066', '#2aa87c', '#0e7c7b', '#26546c'],
  },
  'ice-teal': {
    id: 'ice-teal',
    name: 'Ice – Teal – Deep Blue',
    kind: 'continuous',
    colors: ['#cae8e6', '#83c5ce', '#569bb5', '#3e7597', '#2b506e'],
  },
  'epanet-jet': {
    id: 'epanet-jet',
    name: 'EPANET Classic (Blue–Red)',
    kind: 'continuous',
    colors: ['#2563eb', '#06b6d4', '#10b981', '#f59e0b', '#dc2626'],
  },
  viridis: {
    id: 'viridis',
    name: 'Viridis',
    kind: 'continuous',
    colors: ['#440154', '#3b528b', '#21918c', '#5ec962', '#fde725'],
  },
  plasma: {
    id: 'plasma',
    name: 'Plasma',
    kind: 'continuous',
    colors: ['#0d0887', '#7e03a8', '#cc4778', '#f89540', '#f0f921'],
  },
  'amber-crimson': {
    id: 'amber-crimson',
    name: 'Amber – Crimson',
    kind: 'continuous',
    colors: ['#fef3c7', '#fcd34d', '#f59e0b', '#ea580c', '#991b1b'],
  },
  'diverging-rd-bu': {
    id: 'diverging-rd-bu',
    name: 'Diverging Red – Blue',
    kind: 'diverging',
    colors: ['#b91c1c', '#f87171', '#f8fafc', '#60a5fa', '#1d4ed8'],
  },
  'diverging-br-bg': {
    id: 'diverging-br-bg',
    name: 'Diverging Brown – Teal',
    kind: 'diverging',
    colors: ['#8c510a', '#dfc27d', '#f5f5f5', '#80cdc1', '#01665e'],
  },
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [100, 116, 139];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, '0'))
      .join('')
  );
}

/**
 * Resamples a ramp definition into `classes` discrete hex stops (3..7),
 * optionally reversing direction or enforcing diverging mode when requested.
 */
export function resampleRampColors(
  rampId: ColorRampId,
  classes = 5,
  reversed = false,
  paletteMode?: SymbologyPaletteMode
): string[] {
  const count = Math.max(3, Math.min(7, Math.round(classes || 5)));
  let resolvedRampId = rampId;
  if (paletteMode === 'diverging' && COLOR_RAMPS[rampId]?.kind !== 'diverging') {
    resolvedRampId = 'diverging-rd-bu';
  } else if (paletteMode === 'continuous' && COLOR_RAMPS[rampId]?.kind === 'diverging') {
    resolvedRampId = 'yl-gn-bu';
  }
  const baseColors = COLOR_RAMPS[resolvedRampId]?.colors ?? COLOR_RAMPS['yl-gn-bu'].colors;
  const out: string[] = [];

  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0.5 : i / (count - 1);
    const scaled = t * (baseColors.length - 1);
    const idx = Math.min(baseColors.length - 2, Math.floor(scaled));
    const localT = scaled - idx;
    const [r1, g1, b1] = hexToRgb(baseColors[idx]);
    const [r2, g2, b2] = hexToRgb(baseColors[idx + 1]);
    out.push(rgbToHex(r1 + (r2 - r1) * localT, g1 + (g2 - g1) * localT, b1 + (b2 - b1) * localT));
  }

  return reversed ? out.reverse() : out;
}

export function interpolatePalette(
  value: number,
  min: number,
  max: number,
  colors: string[]
): string {
  if (!Number.isFinite(value) || colors.length === 0) return '#64748b';
  if (colors.length === 1) return colors[0];
  const span = max - min;
  const t = span > 1e-9 ? Math.max(0, Math.min(1, (value - min) / span)) : 0.5;
  const scaled = t * (colors.length - 1);
  const idx = Math.min(colors.length - 2, Math.floor(scaled));
  const localT = scaled - idx;
  const [r1, g1, b1] = hexToRgb(colors[idx]);
  const [r2, g2, b2] = hexToRgb(colors[idx + 1]);
  const r = Math.round(r1 + (r2 - r1) * localT);
  const g = Math.round(g1 + (g2 - g1) * localT);
  const b = Math.round(b1 + (b2 - b1) * localT);
  return `rgb(${r}, ${g}, ${b})`;
}

export function interpolateRamp(value: number, min: number, max: number): string {
  return interpolatePalette(value, min, max, COLOR_RAMPS['epanet-jet'].colors);
}

function niceStep(range: number, bins: number): number {
  if (range <= 0) return 1;
  const rough = range / bins;
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / mag;
  let nice = 1;
  if (norm >= 7.5) nice = 10;
  else if (norm >= 3.5) nice = 5;
  else if (norm >= 1.5) nice = 2;
  return nice * mag;
}

/**
 * Fisher-Jenks optimal 1D natural breaks algorithm.
 * Returns `classes - 1` strictly sorted break thresholds separating `classes` clusters.
 */
export function computeJenksBreaks(sortedValues: number[], classes: number): number[] {
  const n = sortedValues.length;
  const k = Math.max(2, Math.min(classes, n));
  if (n <= 1 || k <= 1) return [];

  const lowerClassLimits: number[][] = Array.from({ length: n + 1 }, () =>
    Array(k + 1).fill(0)
  );
  const varianceCombinations: number[][] = Array.from({ length: n + 1 }, () =>
    Array(k + 1).fill(Infinity)
  );

  for (let i = 1; i <= k; i++) {
    lowerClassLimits[1][i] = 1;
    varianceCombinations[1][i] = 0;
  }

  for (let l = 2; l <= n; l++) {
    let sum = 0;
    let sumSq = 0;
    let w = 0;

    for (let m = 1; m <= l; m++) {
      const lowerIdx = l - m + 1;
      const val = sortedValues[lowerIdx - 1];
      w++;
      sum += val;
      sumSq += val * val;
      const variance = Math.max(0, sumSq - (sum * sum) / w);

      const i4 = lowerIdx - 1;
      if (i4 !== 0) {
        for (let j = 2; j <= k; j++) {
          const cand = variance + varianceCombinations[i4][j - 1];
          if (varianceCombinations[l][j] >= cand) {
            lowerClassLimits[l][j] = lowerIdx;
            varianceCombinations[l][j] = cand;
          }
        }
      }
    }
    lowerClassLimits[l][1] = 1;
    varianceCombinations[l][1] = varianceCombinations[l][1];
    // Set single-class variance properly
    const totalSumSq = sumSq - (sum * sum) / w;
    varianceCombinations[l][1] = Math.max(0, totalSumSq);
  }

  const classBreaks: number[] = Array(classes - 1).fill(sortedValues[n - 1]);
  let kClass = n;
  for (let j = k; j >= 2; j--) {
    const id = lowerClassLimits[kClass][j] - 2;
    const clampedIdx = Math.max(0, Math.min(n - 1, id));
    if (j - 2 < classBreaks.length) {
      classBreaks[j - 2] = sortedValues[clampedIdx];
    }
    kClass = Math.max(1, lowerClassLimits[kClass][j] - 1);
  }

  // Ensure exact count `classes - 1` even if unique values < classes
  const out = classBreaks.slice(0, classes - 1);
  while (out.length < classes - 1) {
    const min = sortedValues[0];
    const max = sortedValues[n - 1];
    const idx = out.length + 1;
    out.push(min + ((max - min) * idx) / classes);
  }
  return out.sort((a, b) => a - b);
}

export interface ClassifiedScale {
  min: number;
  max: number;
  breaks: number[]; // `classes - 1` boundary thresholds separating `classes` discrete buckets
  colors: string[]; // `classes` hex colors from low to high
}

export interface ComputeScaleOptions {
  classes?: number;
  reversed?: boolean;
  paletteMode?: SymbologyPaletteMode;
  manualBreaks?: number[];
  manualColors?: string[];
}

export function computeClassifiedScale(
  values: number[],
  mode: SymbologyRangeMode,
  rampId: ColorRampId,
  options: ComputeScaleOptions = {}
): ClassifiedScale {
  const classes = Math.max(3, Math.min(7, Math.round(options.classes ?? 5)));
  const resampled = resampleRampColors(rampId, classes, options.reversed, options.paletteMode);

  let colors = resampled;
  if (mode === 'manual' && options.manualColors && options.manualColors.length > 0) {
    colors = Array.from({ length: classes }, (_, i) => options.manualColors![i] || resampled[i]);
  }

  const clean = values.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (clean.length === 0) {
    const fallbackBreaks = Array.from({ length: classes - 1 }, (_, i) =>
      Number((((i + 1) * 25) / classes).toFixed(2))
    );
    if (mode === 'manual' && options.manualBreaks && options.manualBreaks.length >= classes - 1) {
      return {
        min: 0,
        max: 25,
        breaks: options.manualBreaks.slice(0, classes - 1).sort((a, b) => a - b),
        colors,
      };
    }
    return { min: 0, max: 25, breaks: fallbackBreaks, colors };
  }

  const min = clean[0];
  let max = clean[clean.length - 1];
  if (max - min < 1e-6) max = min + 1;

  const breaks: number[] = [];

  if (mode === 'manual') {
    if (options.manualBreaks && options.manualBreaks.length >= classes - 1) {
      const sortedManual = options.manualBreaks
        .slice(0, classes - 1)
        .map((b, idx) => (Number.isFinite(b) ? b : min + ((max - min) / classes) * (idx + 1)))
        .sort((a, b) => a - b);
      breaks.push(...sortedManual);
    } else {
      const step = (max - min) / classes;
      for (let i = 1; i < classes; i++) breaks.push(Number((min + step * i).toPrecision(4)));
    }
  } else if (mode === 'jenks') {
    if (clean[clean.length - 1] - clean[0] < 1e-6) {
      const step = (max - min) / classes;
      for (let i = 1; i < classes; i++) breaks.push(min + step * i);
    } else {
      const jenks = computeJenksBreaks(clean, classes);
      breaks.push(...jenks);
    }
  } else if (mode === 'pretty') {
    const step = niceStep(max - min, classes);
    const start = Math.ceil(min / step) * step;
    for (let i = 0; i < classes - 1; i++) {
      breaks.push(start + step * i);
    }
    if (breaks.length !== classes - 1 || breaks[0] >= max || breaks[breaks.length - 1] <= min) {
      breaks.length = 0;
      const eqStep = (max - min) / classes;
      for (let i = 1; i < classes; i++) breaks.push(min + eqStep * i);
    }
  } else if (mode === 'quantile') {
    if (clean[clean.length - 1] - clean[0] < 1e-6) {
      const step = (max - min) / classes;
      for (let i = 1; i < classes; i++) breaks.push(min + step * i);
    } else {
      for (let i = 1; i < classes; i++) {
        const pos = (i / classes) * (clean.length - 1);
        const lo = Math.floor(pos);
        const hi = Math.min(clean.length - 1, Math.ceil(pos));
        const frac = pos - lo;
        breaks.push(clean[lo] + (clean[hi] - clean[lo]) * frac);
      }
    }
  } else {
    const step = (max - min) / classes;
    for (let i = 1; i < classes; i++) breaks.push(min + step * i);
  }

  return { min, max, breaks, colors };
}

export function classifyValueColor(
  value: number,
  scale: ClassifiedScale,
  mode: SymbologyRangeMode
): string {
  if (!Number.isFinite(value)) return '#64748b';
  if (mode === 'continuous') {
    return interpolatePalette(value, scale.min, scale.max, scale.colors);
  }
  for (let i = 0; i < scale.breaks.length; i++) {
    if (value <= scale.breaks[i]) {
      return scale.colors[i] ?? scale.colors[0];
    }
  }
  return scale.colors[scale.colors.length - 1];
}

export function computeNodeRadiusPx(
  value: number,
  min: number,
  max: number,
  sizeMode: NodeSizeMode,
  fallbackRadius: number
): number {
  if (sizeMode === 'uniform' || !Number.isFinite(value)) return fallbackRadius;
  const span = max - min;
  const t = span > 1e-6 ? Math.max(0, Math.min(1, (value - min) / span)) : 0.5;
  if (sizeMode === '1-20') return Math.max(2.5, Math.min(10, 2.5 + t * 7.5));
  if (sizeMode === '2-14') return 2 + t * 6;
  return 3.5 + t * 8;
}

export function formatLegendBreak(val: number, lang: 'id' | 'en'): string {
  if (!Number.isFinite(val)) return '0';
  const abs = Math.abs(val);
  const sep = lang === 'id' ? ',' : '.';
  if (abs > 0 && abs < 0.001) {
    return val.toExponential(3).replace('.', sep).replace('+', '');
  }
  let raw: string;
  if (abs >= 100 || Math.abs(val - Math.round(val)) < 1e-4) {
    raw = String(Math.round(val));
  } else if (abs >= 10) {
    raw = Number(val.toFixed(1)).toString();
  } else {
    raw = Number(val.toPrecision(3)).toString();
  }
  return raw.replace('.', sep);
}

/**
 * Formats an ordered array of legend break values with adaptive precision so
 * distinct adjacent values do not collapse into duplicate rounded labels.
 */
export function formatLegendBreaks(values: number[], lang: 'id' | 'en'): string[] {
  const sep = lang === 'id' ? ',' : '.';
  const labels = values.map((v) => formatLegendBreak(v, lang));
  for (let i = 1; i < values.length; i += 1) {
    if (labels[i] === labels[i - 1] && Math.abs(values[i] - values[i - 1]) > 1e-6) {
      for (let digits = 2; digits <= 4; digits += 1) {
        const a = Number(values[i - 1].toFixed(digits)).toString().replace('.', sep);
        const b = Number(values[i].toFixed(digits)).toString().replace('.', sep);
        if (a !== b) {
          labels[i - 1] = a;
          labels[i] = b;
          break;
        }
      }
    }
  }
  return labels;
}

export const NODE_COLOR_LABELS: Record<NodeColorBy, string> = {
  none: 'Seragam',
  pressure: 'Tekanan',
  head: 'Hydraulic Head',
  elevation: 'Elevasi',
  demand: 'Demand',
  actualDemand: 'Demand Aktual',
  waterAge: 'Umur Air',
  quality: 'Kualitas / Trace',
};

export const LINK_COLOR_LABELS: Record<LinkColorBy, string> = {
  none: 'Seragam',
  flow: 'Aliran (abs.)',
  velocity: 'Kecepatan',
  unitHeadloss: 'Headloss Unit',
  diameter: 'Diameter',
  roughness: 'Kekasaran',
  status: 'Status Operasi',
};

export const LEGEND_GRADIENT_CSS =
  'linear-gradient(90deg, #2563eb 0%, #06b6d4 25%, #10b981 50%, #f59e0b 75%, #dc2626 100%)';
