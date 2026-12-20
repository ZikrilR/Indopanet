import { HydraulicNetwork, SimulationResult } from './types';
import { getUnitConversion } from './units';

export type FrequencyMetric = 'pressure' | 'velocity' | 'unitHeadloss';

export interface FrequencyPoint {
  id: string;
  value: number;
  cumulativePct: number;
}

export interface FrequencyDistributionReport {
  metric: FrequencyMetric;
  unitLabel: string;
  totalCount: number;
  min: number;
  max: number;
  avg: number;
  p10: number;
  p50: number;
  p90: number;
  complianceLabelId: string;
  complianceLabelEn: string;
  compliancePct: number | null;
  points: FrequencyPoint[];
}

export interface SystemFlowBalancePoint {
  timeHours: number;
  timeLabel: string;
  produced: number;
  consumed: number;
  /** Positive = tank filling, Negative = tank draining (discharge into network). */
  tankNet: number;
}

export interface SystemFlowBalanceReport {
  flowLabel: string;
  peakSupply: number;
  peakDemand: number;
  maxMagnitude: number;
  points: SystemFlowBalancePoint[];
}

export interface MultiSeriesLine {
  id: string;
  color: string;
  values: Array<{ timeHours: number; timeLabel: string; value: number }>;
}

export interface MultiSeriesReport {
  metric: string;
  unitLabel: string;
  minVal: number;
  maxVal: number;
  lines: MultiSeriesLine[];
}

export const MULTI_SERIES_PALETTE = [
  '#0284c7', // sky-600
  '#e11d48', // rose-600
  '#059669', // emerald-600
  '#d97706', // amber-600
  '#7c3aed', // violet-600
];

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  const idx = (p / 100) * (sorted.length - 1);
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const frac = idx - lo;
  return sorted[lo] * (1 - frac) + sorted[hi] * frac;
}

/**
 * Pure EPANET Desktop Frequency Plot distribution for active timestep.
 */
export function computeFrequencyDistribution(
  network: HydraulicNetwork,
  simResult: SimulationResult | null,
  timestepIndex: number,
  metric: FrequencyMetric
): FrequencyDistributionReport {
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const ts = simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0];

  const unitLabel =
    metric === 'pressure'
      ? conv.pressureLabel
      : metric === 'velocity'
        ? conv.velocityLabel
        : conv.isSI
          ? 'm/km'
          : 'ft/kft';

  if (!ts) {
    return {
      metric,
      unitLabel,
      totalCount: 0,
      min: 0,
      max: 0,
      avg: 0,
      p10: 0,
      p50: 0,
      p90: 0,
      complianceLabelId: '',
      complianceLabelEn: '',
      compliancePct: null,
      points: [],
    };
  }

  const raw: Array<{ id: string; value: number }> = [];
  if (metric === 'pressure') {
    for (const [id, node] of Object.entries(network.nodes)) {
      if (node.type !== 'junction' || node.enabled === false) continue;
      const res = ts.nodes[id];
      if (res && Number.isFinite(res.pressure)) {
        raw.push({ id, value: res.pressure });
      }
    }
  } else {
    for (const [id, link] of Object.entries(network.links)) {
      if (link.type !== 'pipe' || link.enabled === false) continue;
      const res = ts.links[id];
      if (!res) continue;
      const val =
        metric === 'velocity' ? Math.abs(res.velocity) : Math.abs(res.unitHeadloss);
      if (Number.isFinite(val)) {
        raw.push({ id, value: val });
      }
    }
  }

  raw.sort((a, b) => a.value - b.value);
  const n = raw.length;
  const vals = raw.map((r) => r.value);
  const sum = vals.reduce((acc, v) => acc + v, 0);
  const points: FrequencyPoint[] = raw.map((r, i) => ({
    id: r.id,
    value: r.value,
    cumulativePct: ((i + 1) / Math.max(1, n)) * 100,
  }));

  let compliancePct: number | null = null;
  let complianceLabelId = '';
  let complianceLabelEn = '';

  if (n > 0 && metric === 'pressure') {
    const pressureToM = conv.pressurePerM > 0 ? 1 / conv.pressurePerM : 1;
    const ok = vals.filter((v) => v * pressureToM >= 10).length;
    compliancePct = (ok / n) * 100;
    complianceLabelId = '≥ 10 m (Min)';
    complianceLabelEn = '≥ 10 m (Min)';
  } else if (n > 0 && metric === 'velocity') {
    const velToMs = conv.isSI ? 1 : 0.3048;
    const ok = vals.filter((v) => {
      const ms = v * velToMs;
      return ms >= 0.3 && ms <= 3.0;
    }).length;
    compliancePct = (ok / n) * 100;
    complianceLabelId = '0,3–3,0 m/s';
    complianceLabelEn = '0.3–3.0 m/s';
  }

  return {
    metric,
    unitLabel,
    totalCount: n,
    min: n > 0 ? vals[0] : 0,
    max: n > 0 ? vals[n - 1] : 0,
    avg: n > 0 ? sum / n : 0,
    p10: percentile(vals, 10),
    p50: percentile(vals, 50),
    p90: percentile(vals, 90),
    complianceLabelId,
    complianceLabelEn,
    compliancePct,
    points,
  };
}

/**
 * Pure EPANET Desktop System Flow Balance across all simulation timesteps.
 */
export function computeSystemFlowBalance(
  network: HydraulicNetwork,
  simResult: SimulationResult | null
): SystemFlowBalanceReport {
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const timesteps = simResult?.timesteps ?? [];
  const tankIds = Object.values(network.nodes)
    .filter((n) => n.type === 'tank' && n.enabled !== false)
    .map((n) => n.id);
  const reservoirIds = Object.values(network.nodes)
    .filter((n) => n.type === 'reservoir' && n.enabled !== false)
    .map((n) => n.id);

  let peakSupply = 0;
  let peakDemand = 0;
  let maxMagnitude = 0;

  const points: SystemFlowBalancePoint[] = timesteps.map((ts) => {
    let tankNet = 0;
    for (const tid of tankIds) {
      const nr = ts.nodes[tid];
      if (nr && Number.isFinite(nr.demand)) {
        // In EPANET, positive demand at a tank means inflow (filling); negative means outflow.
        tankNet += nr.demand;
      }
    }
    let produced = 0;
    if (reservoirIds.length > 0) {
      for (const rid of reservoirIds) {
        const nr = ts.nodes[rid];
        if (nr && Number.isFinite(nr.demand) && nr.demand < 0) {
          produced += -nr.demand;
        }
      }
    } else {
      produced = Math.max(0, Number.isFinite(ts.totalSupply) ? ts.totalSupply : 0);
    }
    const consumed = Math.max(0, Number.isFinite(ts.totalDemand) ? ts.totalDemand : 0);
    if (produced > peakSupply) peakSupply = produced;
    if (consumed > peakDemand) peakDemand = consumed;
    maxMagnitude = Math.max(maxMagnitude, produced, consumed, Math.abs(tankNet));
    return {
      timeHours: ts.timeHours,
      timeLabel: ts.timeLabel,
      produced: Number(produced.toFixed(3)),
      consumed: Number(consumed.toFixed(3)),
      tankNet: Number(tankNet.toFixed(3)),
    };
  });

  return {
    flowLabel: conv.flowLabel,
    peakSupply,
    peakDemand,
    maxMagnitude: Math.max(1, maxMagnitude),
    points,
  };
}

/**
 * Aligns multiple node or link time-series onto one shared axis for overlay comparison.
 */
export function buildMultiElementSeries(
  network: HydraulicNetwork,
  simResult: SimulationResult | null,
  kind: 'node' | 'link',
  ids: string[],
  metric: 'pressure' | 'head' | 'demand' | 'waterAge' | 'quality' | 'flow' | 'velocity'
): MultiSeriesReport {
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const unitLabel =
    metric === 'pressure'
      ? conv.pressureLabel
      : metric === 'head'
        ? conv.lengthLabel
        : metric === 'demand' || metric === 'flow'
          ? conv.flowLabel
          : metric === 'velocity'
            ? conv.velocityLabel
            : metric === 'waterAge'
              ? 'h'
              : network.options.qualityType === 'TRACE'
                ? '%'
                : 'mg/L';

  const timesteps = simResult?.timesteps ?? [];
  const uniqueIds = Array.from(new Set(ids)).slice(0, MULTI_SERIES_PALETTE.length);

  let minVal = Infinity;
  let maxVal = -Infinity;

  const lines: MultiSeriesLine[] = uniqueIds.map((id, idx) => {
    const values = timesteps.map((ts) => {
      let value = 0;
      if (kind === 'node') {
        const nr = ts.nodes[id];
        if (nr) {
          if (metric === 'pressure') value = nr.pressure;
          else if (metric === 'head') value = nr.head;
          else if (metric === 'demand') value = nr.demand;
          else if (metric === 'waterAge') value = nr.waterAge;
          else if (metric === 'quality') value = nr.quality;
        }
      } else {
        const lr = ts.links[id];
        if (lr) {
          if (metric === 'flow') value = lr.flow;
          else if (metric === 'velocity') value = Math.abs(lr.velocity);
        }
      }
      if (!Number.isFinite(value)) value = 0;
      if (value < minVal) minVal = value;
      if (value > maxVal) maxVal = value;
      return { timeHours: ts.timeHours, timeLabel: ts.timeLabel, value };
    });
    return {
      id,
      color: MULTI_SERIES_PALETTE[idx % MULTI_SERIES_PALETTE.length],
      values,
    };
  });

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    minVal = 0;
    maxVal = 1;
  }

  return { metric, unitLabel, minVal, maxVal, lines };
}

export function exportFrequencyCsv(report: FrequencyDistributionReport): string {
  const lines = [`Element ID,${report.metric} (${report.unitLabel}),Cumulative (%)`];
  for (const p of report.points) {
    lines.push(`${p.id},${p.value.toFixed(3)},${p.cumulativePct.toFixed(2)}`);
  }
  return lines.join('\n');
}

export function exportFlowBalanceCsv(report: SystemFlowBalanceReport): string {
  const lines = [
    `Time,Supply (${report.flowLabel}),Demand (${report.flowLabel}),Tank Net (${report.flowLabel})`,
  ];
  for (const p of report.points) {
    lines.push(`${p.timeLabel},${p.produced.toFixed(3)},${p.consumed.toFixed(3)},${p.tankNet.toFixed(3)}`);
  }
  return lines.join('\n');
}

export function exportMultiSeriesCsv(report: MultiSeriesReport): string {
  if (report.lines.length === 0) return 'Time';
  const header = ['Time', ...report.lines.map((l) => `${l.id} (${report.unitLabel})`)];
  const rows = [header.join(',')];
  const count = report.lines[0].values.length;
  for (let i = 0; i < count; i++) {
    const label = report.lines[0].values[i].timeLabel;
    rows.push([label, ...report.lines.map((l) => l.values[i].value.toFixed(3))].join(','));
  }
  return rows.join('\n');
}
