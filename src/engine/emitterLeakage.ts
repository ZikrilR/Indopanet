import { HydraulicNetwork, SimulationResult } from './types';
import { getUnitConversion } from './units';

export interface EmitterHotspotRow {
  nodeId: string;
  zone: string;
  emitterCoeff: number;
  avgPressureM: number;
  avgLeakFlowUnit: number;
  avgLeakM3Day: number;
  peakLeakM3Day: number;
  shareOfSivPct: number;
}

export interface EmitterLeakageReport {
  exponent: number;
  flowLabel: string;
  hasSimulation: boolean;
  sivM3Day: number;
  activeNodeCount: number;
  totalAvgLeakM3Day: number;
  totalPeakLeakM3Day: number;
  leakagePctOfSiv: number;
  hotspots: EmitterHotspotRow[];
  zoneLeakM3Day: Record<string, number>;
}

/**
 * Inverse solver for EPANET emitter equation Q = K * P^n.
 * Returns coefficient K in active model flow units per (pressure unit)^n.
 */
export function estimateRecommendedEmitterCoeff(
  targetLossM3Day: number,
  avgPressureModelUnits: number,
  exponent: number,
  flowToM3s: number
): number {
  if (
    !Number.isFinite(targetLossM3Day) ||
    targetLossM3Day <= 0 ||
    !Number.isFinite(avgPressureModelUnits) ||
    avgPressureModelUnits <= 0 ||
    !Number.isFinite(flowToM3s) ||
    flowToM3s <= 0
  ) {
    return 0;
  }
  const n = Number.isFinite(exponent) && exponent > 0 ? exponent : 0.5;
  const targetM3s = targetLossM3Day / 86_400;
  const targetFlowUnits = targetM3s / flowToM3s;
  return targetFlowUnits / Math.pow(avgPressureModelUnits, n);
}

/**
 * Computes physical leakage from junction emitter coefficients using Q = K * max(0, P)^n.
 * Connects directly to IWA Real Losses (% of SIV).
 */
export function computeEmitterLeakageReport(
  network: HydraulicNetwork,
  simResult: SimulationResult | null,
  coeffOverrides?: Record<string, number>
): EmitterLeakageReport {
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const flowToM3Day = conv.flowToM3s * 86_400;
  const pressureToM = conv.pressurePerM > 0 ? 1 / conv.pressurePerM : 1;
  const exponent =
    typeof network.options.emitterExponent === 'number' &&
    Number.isFinite(network.options.emitterExponent) &&
    network.options.emitterExponent > 0
      ? network.options.emitterExponent
      : 0.5;

  const timesteps = simResult?.timesteps ?? [];
  const hasSimulation = timesteps.length > 0;

  let sivM3Day = 0;
  if (hasSimulation) {
    let sumSupply = 0;
    let sumDemandFallback = 0;
    for (const ts of timesteps) {
      if (Number.isFinite(ts.totalSupply) && ts.totalSupply > 0) sumSupply += ts.totalSupply * flowToM3Day;
      if (Number.isFinite(ts.totalDemand) && ts.totalDemand > 0) sumDemandFallback += ts.totalDemand * flowToM3Day;
    }
    sivM3Day = (sumSupply > 0 ? sumSupply : sumDemandFallback) / timesteps.length;
  } else {
    const mult = Number.isFinite(network.options.demandMultiplier) ? network.options.demandMultiplier : 1;
    for (const node of Object.values(network.nodes)) {
      if (node.type === 'junction' && node.enabled !== false) {
        sivM3Day += Math.max(0, node.baseDemand * mult) * flowToM3Day;
      }
    }
  }

  const hotspots: EmitterHotspotRow[] = [];
  const zoneLeakM3Day: Record<string, number> = {};
  let totalAvgLeakM3Day = 0;
  let totalPeakLeakM3Day = 0;

  for (const node of Object.values(network.nodes)) {
    if (node.type !== 'junction' || node.enabled === false) continue;
    const rawCoeff =
      coeffOverrides && Object.prototype.hasOwnProperty.call(coeffOverrides, node.id)
        ? coeffOverrides[node.id]
        : node.emitterCoeff;
    const k = typeof rawCoeff === 'number' && Number.isFinite(rawCoeff) && rawCoeff > 0 ? rawCoeff : 0;
    if (k <= 0) continue;

    let sumP = 0;
    let sumQ = 0;
    let peakQ = 0;
    let count = 0;

    if (hasSimulation) {
      for (const ts of timesteps) {
        const nr = ts.nodes[node.id];
        if (!nr || !Number.isFinite(nr.pressure)) continue;
        const pPos = Math.max(0, nr.pressure);
        const qUnit = pPos > 0 ? k * Math.pow(pPos, exponent) : 0;
        sumP += pPos * pressureToM;
        sumQ += qUnit;
        if (qUnit > peakQ) peakQ = qUnit;
        count++;
      }
    }

    const avgPressureM = count > 0 ? sumP / count : 0;
    const avgLeakFlowUnit = count > 0 ? sumQ / count : 0;
    const avgLeakM3Day = avgLeakFlowUnit * flowToM3Day;
    const peakLeakM3Day = peakQ * flowToM3Day;
    const zone = (node.tag || '').trim() || 'Umum / Tanpa Zona';

    totalAvgLeakM3Day += avgLeakM3Day;
    totalPeakLeakM3Day += peakLeakM3Day;
    zoneLeakM3Day[zone] = (zoneLeakM3Day[zone] ?? 0) + avgLeakM3Day;

    hotspots.push({
      nodeId: node.id,
      zone,
      emitterCoeff: k,
      avgPressureM,
      avgLeakFlowUnit,
      avgLeakM3Day,
      peakLeakM3Day,
      shareOfSivPct: sivM3Day > 0 ? (avgLeakM3Day / sivM3Day) * 100 : 0,
    });
  }

  hotspots.sort((a, b) => b.avgLeakM3Day - a.avgLeakM3Day || b.emitterCoeff - a.emitterCoeff);

  return {
    exponent,
    flowLabel: conv.flowLabel,
    hasSimulation,
    sivM3Day,
    activeNodeCount: hotspots.length,
    totalAvgLeakM3Day,
    totalPeakLeakM3Day,
    leakagePctOfSiv: sivM3Day > 0 ? Math.min(90, (totalAvgLeakM3Day / sivM3Day) * 100) : 0,
    hotspots,
    zoneLeakM3Day,
  };
}

export function exportEmitterLeakageCsv(
  report: EmitterLeakageReport,
  lang: 'id' | 'en' = 'id'
): string {
  const isEn = lang === 'en';
  const header = isEn
    ? `Node ID,Zone,Emitter K,Avg Pressure (m),Avg Leakage (${report.flowLabel}),Avg Leakage (m3/day),Peak Leakage (m3/day),% of SIV`
    : `Node ID,Zona,Koef. Emitter K,P Rata-rata (m),Bocor Rata-rata (${report.flowLabel}),Bocor Rata-rata (m3/hari),Bocor Puncak (m3/hari),% dari SIV`;
  const lines = [header];
  for (const row of report.hotspots) {
    lines.push(
      `"${row.nodeId}","${row.zone.replace(/"/g, '""')}",${row.emitterCoeff.toFixed(4)},${row.avgPressureM.toFixed(2)},${row.avgLeakFlowUnit.toFixed(3)},${row.avgLeakM3Day.toFixed(2)},${row.peakLeakM3Day.toFixed(2)},${row.shareOfSivPct.toFixed(2)}`
    );
  }
  return lines.join('\n');
}
