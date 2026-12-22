import {
  HydraulicNetwork,
  NetworkLink,
  NetworkNode,
  PipeLink,
  SimulationResult,
} from './types';

export type FlushingPriority = 'kritis' | 'tinggi' | 'sedang';

export type FlushingReasonCode =
  | 'dead-end'
  | 'low-velocity'
  | 'high-age'
  | 'low-chlorine'
  | 'low-pressure-warning';

export interface FlushingPlannerOptions {
  /** Self-cleansing velocity threshold in m/s (default 0.30). */
  minScourVelocityMs: number;
  /** Target flushing velocity in m/s for sediment removal (default 1.20). */
  targetFlushVelocityMs: number;
  /** Water age threshold in hours (default 24). */
  ageThresholdHours: number;
  /** Free chlorine minimum threshold in mg/L for CHEMICAL mode (default 0.20). */
  minChlorineMgL: number;
  /** Minimum safe pressure during flushing in m (default 10). */
  minFlushPressureM: number;
  /** Pipe volume turnover multiplier during flushing (default 3). */
  turnoverCycles: number;
  /** Estimated water production cost in Rp/m³ (default 3500). */
  waterCostPerM3Idr: number;
  /** Maximum number of recommended points to return (default 12). */
  maxRecommendations: number;
}

export function createDefaultFlushingOptions(): FlushingPlannerOptions {
  return {
    minScourVelocityMs: 0.3,
    targetFlushVelocityMs: 1.2,
    ageThresholdHours: 24,
    minChlorineMgL: 0.2,
    minFlushPressureM: 10,
    turnoverCycles: 3,
    waterCostPerM3Idr: 3500,
    maxRecommendations: 12,
  };
}

export interface FlushingPointRecommendation {
  rank: number;
  nodeId: string;
  zone: string;
  isDeadEnd: boolean;
  degree: number;
  upstreamLinkId: string | null;
  upstreamDiameterMm: number;
  upstreamLengthM: number;
  maxAdjVelocityMs: number;
  maxWaterAgeHours: number;
  minChlorineMgL: number | null;
  avgPressureM: number;
  targetFlowLps: number;
  pipeVolumeM3: number;
  estimatedVolumeM3: number;
  durationMinutes: number;
  estimatedCostIdr: number;
  score: number;
  priority: FlushingPriority;
  reasons: FlushingReasonCode[];
  recommendedInterval: 'Mingguan' | '2 Mingguan' | 'Bulanan';
  lowPressureRisk: boolean;
}

export interface AutoFlushingPlan {
  options: FlushingPlannerOptions;
  qualityType: HydraulicNetwork['options']['qualityType'];
  points: FlushingPointRecommendation[];
  totalJunctionsAnalyzed: number;
  deadEndCount: number;
  stagnantPointCount: number;
  totalFlushVolumeM3: number;
  totalDurationMinutes: number;
  totalEstimatedCostIdr: number;
}

function safePipeVolumeM3(pipe: PipeLink | null): number {
  if (!pipe) return 0;
  const dM = Math.max(0.025, (Number.isFinite(pipe.diameter) ? pipe.diameter : 100) / 1000);
  const lenM = Math.max(10, Number.isFinite(pipe.length) ? pipe.length : 100);
  return (Math.PI / 4) * dM * dM * lenM;
}

/**
 * Computes deterministic auto-flushing (washout / hydrant) recommendations
 * combining dead-end topology, low velocity stagnation, water age, and residual chlorine.
 */
export function computeAutoFlushingPlan(
  network: HydraulicNetwork,
  simResult: SimulationResult | null,
  customOptions?: Partial<FlushingPlannerOptions>
): AutoFlushingPlan {
  const defaults = createDefaultFlushingOptions();
  const options: FlushingPlannerOptions = {
    minScourVelocityMs:
      typeof customOptions?.minScourVelocityMs === 'number' && Number.isFinite(customOptions.minScourVelocityMs)
        ? Math.max(0.05, Math.min(2, customOptions.minScourVelocityMs))
        : defaults.minScourVelocityMs,
    targetFlushVelocityMs:
      typeof customOptions?.targetFlushVelocityMs === 'number' && Number.isFinite(customOptions.targetFlushVelocityMs)
        ? Math.max(0.4, Math.min(3.5, customOptions.targetFlushVelocityMs))
        : defaults.targetFlushVelocityMs,
    ageThresholdHours:
      typeof customOptions?.ageThresholdHours === 'number' && Number.isFinite(customOptions.ageThresholdHours)
        ? Math.max(1, Math.min(240, customOptions.ageThresholdHours))
        : defaults.ageThresholdHours,
    minChlorineMgL:
      typeof customOptions?.minChlorineMgL === 'number' && Number.isFinite(customOptions.minChlorineMgL)
        ? Math.max(0, Math.min(2, customOptions.minChlorineMgL))
        : defaults.minChlorineMgL,
    minFlushPressureM:
      typeof customOptions?.minFlushPressureM === 'number' && Number.isFinite(customOptions.minFlushPressureM)
        ? Math.max(0, Math.min(60, customOptions.minFlushPressureM))
        : defaults.minFlushPressureM,
    turnoverCycles:
      typeof customOptions?.turnoverCycles === 'number' && Number.isFinite(customOptions.turnoverCycles)
        ? Math.max(1, Math.min(10, customOptions.turnoverCycles))
        : defaults.turnoverCycles,
    waterCostPerM3Idr:
      typeof customOptions?.waterCostPerM3Idr === 'number' && Number.isFinite(customOptions.waterCostPerM3Idr)
        ? Math.max(0, customOptions.waterCostPerM3Idr)
        : defaults.waterCostPerM3Idr,
    maxRecommendations:
      typeof customOptions?.maxRecommendations === 'number' && Number.isFinite(customOptions.maxRecommendations)
        ? Math.max(1, Math.min(50, Math.floor(customOptions.maxRecommendations)))
        : defaults.maxRecommendations,
  };

  const qualityType = network.options.qualityType || 'NONE';
  const massUnits = network.options.massUnits === 'ug/L' ? 'ug/L' : 'mg/L';
  const isChemical = qualityType === 'CHEMICAL';
  const isAge = qualityType === 'AGE';

  const activeNodes: NetworkNode[] = Object.values(network.nodes).filter(
    (n) => n.enabled !== false
  );
  const activeJunctions = activeNodes
    .filter((n) => n.type === 'junction')
    .sort((a, b) => a.id.localeCompare(b.id));
  const activeLinks: NetworkLink[] = Object.values(network.links).filter(
    (l) => l.enabled !== false && network.nodes[l.fromNode] && network.nodes[l.toNode]
  );

  const incidentLinks = new Map<string, NetworkLink[]>();
  for (const n of activeNodes) incidentLinks.set(n.id, []);
  for (const l of activeLinks) {
    incidentLinks.get(l.fromNode)?.push(l);
    incidentLinks.get(l.toNode)?.push(l);
  }

  let deadEndCount = 0;
  let stagnantPointCount = 0;
  const candidates: FlushingPointRecommendation[] = [];

  for (const j of activeJunctions) {
    const inc = incidentLinks.get(j.id) ?? [];
    const degree = inc.length;
    if (degree === 0) continue; // isolated node with no pipe cannot be flushed

    const isDeadEnd = degree === 1;
    if (isDeadEnd) deadEndCount++;

    // Find max velocity across incident pipes/links across all timesteps
    let maxAdjVelocityMs = 0;
    let upstreamPipe: PipeLink | null = null;
    for (const link of inc) {
      if (link.type === 'pipe') {
        if (!upstreamPipe || link.diameter >= upstreamPipe.diameter) {
          upstreamPipe = link;
        }
      }
      if (simResult && simResult.timesteps.length > 0) {
        for (const ts of simResult.timesteps) {
          const lr = ts.links[link.id];
          if (lr && Number.isFinite(lr.velocity)) {
            const v = Math.abs(lr.velocity);
            if (v > maxAdjVelocityMs) maxAdjVelocityMs = v;
          }
        }
      }
    }

    // Node pressure, water age, and chlorine statistics
    let sumP = 0;
    let countP = 0;
    let maxWaterAgeHours = 0;
    let minChlorineRaw = Infinity;
    if (simResult && simResult.timesteps.length > 0) {
      for (const ts of simResult.timesteps) {
        const nr = ts.nodes[j.id];
        if (!nr) continue;
        if (Number.isFinite(nr.pressure)) {
          sumP += nr.pressure;
          countP++;
        }
        if (isAge && Number.isFinite(nr.quality) && nr.quality > maxWaterAgeHours) {
          maxWaterAgeHours = nr.quality;
        } else if (isAge && Number.isFinite(nr.waterAge) && nr.waterAge > maxWaterAgeHours) {
          maxWaterAgeHours = nr.waterAge;
        }
        if (isChemical && Number.isFinite(nr.quality)) {
          const mgL = massUnits === 'ug/L' ? nr.quality / 1000 : nr.quality;
          if (mgL < minChlorineRaw) minChlorineRaw = mgL;
        }
      }
    }
    const avgPressureM = countP > 0 ? sumP / countP : 0;
    const minChlorineMgL = isChemical && Number.isFinite(minChlorineRaw) ? minChlorineRaw : null;

    // Evaluate flushing triggers & composite risk score (0..100)
    const reasons: FlushingReasonCode[] = [];
    let score = 0;

    if (isDeadEnd) {
      reasons.push('dead-end');
      score += 38;
    }

    const hasLowVelocity =
      simResult && simResult.timesteps.length > 0 && maxAdjVelocityMs < options.minScourVelocityMs;
    if (hasLowVelocity) {
      reasons.push('low-velocity');
      const deficitRatio = Math.max(
        0,
        Math.min(1, (options.minScourVelocityMs - maxAdjVelocityMs) / Math.max(0.05, options.minScourVelocityMs))
      );
      score += 18 + deficitRatio * 14;
    }

    const hasHighAge = maxWaterAgeHours >= options.ageThresholdHours;
    if (hasHighAge) {
      reasons.push('high-age');
      const ageRatio = Math.min(2, maxWaterAgeHours / Math.max(1, options.ageThresholdHours));
      score += 14 + ageRatio * 8;
    }

    const hasLowChlorine =
      minChlorineMgL !== null && minChlorineMgL < options.minChlorineMgL;
    if (hasLowChlorine) {
      reasons.push('low-chlorine');
      const clRatio = Math.max(
        0,
        Math.min(1, (options.minChlorineMgL - minChlorineMgL) / Math.max(0.05, options.minChlorineMgL))
      );
      score += 16 + clRatio * 10;
    }

    const lowPressureRisk =
      simResult !== null && simResult.timesteps.length > 0 && avgPressureM < options.minFlushPressureM;
    if (lowPressureRisk && reasons.length > 0) {
      reasons.push('low-pressure-warning');
    }

    if (hasLowVelocity || hasHighAge || hasLowChlorine) {
      stagnantPointCount++;
    }

    // Only recommend nodes that have at least one flushing trigger (or top dead-ends)
    if (reasons.length === 0) continue;

    const pipeVolM3 = upstreamPipe ? safePipeVolumeM3(upstreamPipe) : 1.5;
    const diamMm = upstreamPipe?.diameter ?? 100;
    const lenM = upstreamPipe?.length ?? 100;
    const dM = Math.max(0.05, diamMm / 1000);
    const rawTargetFlowLps = ((Math.PI / 4) * dM * dM * options.targetFlushVelocityMs) * 1000;
    const targetFlowLps = Math.max(2, Math.min(40, rawTargetFlowLps));
    const estimatedVolumeM3 = Math.max(0.5, pipeVolM3 * options.turnoverCycles);
    const durationMinutes = Math.max(
      5,
      Math.ceil((estimatedVolumeM3 * 1000) / (targetFlowLps * 60))
    );
    const estimatedCostIdr = Math.round(estimatedVolumeM3 * options.waterCostPerM3Idr);

    const priority: FlushingPriority =
      score >= 58 ? 'kritis' : score >= 35 ? 'tinggi' : 'sedang';
    const recommendedInterval: FlushingPointRecommendation['recommendedInterval'] =
      priority === 'kritis'
        ? 'Mingguan'
        : priority === 'tinggi'
          ? '2 Mingguan'
          : 'Bulanan';

    candidates.push({
      rank: 0,
      nodeId: j.id,
      zone: (j.tag || '').trim() || 'Umum',
      isDeadEnd,
      degree,
      upstreamLinkId: upstreamPipe?.id ?? null,
      upstreamDiameterMm: diamMm,
      upstreamLengthM: lenM,
      maxAdjVelocityMs,
      maxWaterAgeHours,
      minChlorineMgL,
      avgPressureM,
      targetFlowLps,
      pipeVolumeM3: pipeVolM3,
      estimatedVolumeM3,
      durationMinutes,
      estimatedCostIdr,
      score: Math.round(Math.min(100, score) * 10) / 10,
      priority,
      reasons,
      recommendedInterval,
      lowPressureRisk,
    });
  }

  candidates.sort(
    (a, b) =>
      b.score - a.score ||
      Number(b.isDeadEnd) - Number(a.isDeadEnd) ||
      a.maxAdjVelocityMs - b.maxAdjVelocityMs ||
      a.nodeId.localeCompare(b.nodeId)
  );

  const points = candidates.slice(0, options.maxRecommendations).map((p, idx) => ({
    ...p,
    rank: idx + 1,
  }));

  return {
    options,
    qualityType,
    points,
    totalJunctionsAnalyzed: activeJunctions.length,
    deadEndCount,
    stagnantPointCount,
    totalFlushVolumeM3: points.reduce((s, p) => s + p.estimatedVolumeM3, 0),
    totalDurationMinutes: points.reduce((s, p) => s + p.durationMinutes, 0),
    totalEstimatedCostIdr: points.reduce((s, p) => s + p.estimatedCostIdr, 0),
  };
}

/**
 * Pure immutable updater tagging recommended flushing points inside `customAttributes`
 * so existing DMA `node.tag` values are preserved.
 */
export function applyFlushingAttributesToNetwork(
  network: HydraulicNetwork,
  plan: AutoFlushingPlan
): HydraulicNetwork {
  const nextNodes = { ...network.nodes };
  for (const pt of plan.points) {
    const node = nextNodes[pt.nodeId];
    if (!node) continue;
    nextNodes[pt.nodeId] = {
      ...node,
      customAttributes: {
        ...(node.customAttributes ?? {}),
        flushPriority: pt.priority,
        flushInterval: pt.recommendedInterval,
        flushVolumeM3: Number(pt.estimatedVolumeM3.toFixed(2)),
        flushDurationMin: pt.durationMinutes,
      },
    };
  }
  return {
    ...network,
    nodes: nextNodes,
  };
}

export function exportFlushingPlanCsv(
  plan: AutoFlushingPlan,
  networkName: string,
  lang: 'id' | 'en'
): string {
  const isEn = lang === 'en';
  const rows: string[] = [];
  rows.push(
    `# ${isEn ? 'Auto-Flushing Schedule' : 'Jadwal Pengurasan (Flushing) Otomatis'} - ${networkName}`
  );
  rows.push(
    isEn
      ? 'Rank,Node ID,Zone,Dead-End,Upstream Pipe,DN (mm),Max Vel (m/s),Max Age (h),Min Cl (mg/L),Flush Flow (L/s),Volume (m3),Duration (min),Cost (Rp),Priority,Interval,Reasons'
      : 'Peringkat,ID Simpul,Zona,Ujung Buntu,Pipa Hulu,DN (mm),V Maks (m/s),Usia Maks (jam),Cl Min (mg/L),Debit Kuras (L/d),Volume (m3),Durasi (menit),Biaya (Rp),Prioritas,Jadwal,Alasan'
  );
  for (const p of plan.points) {
    rows.push(
      [
        p.rank,
        p.nodeId,
        p.zone,
        p.isDeadEnd ? 'YA' : 'TIDAK',
        p.upstreamLinkId ?? '-',
        Math.round(p.upstreamDiameterMm),
        p.maxAdjVelocityMs.toFixed(2),
        p.maxWaterAgeHours.toFixed(1),
        p.minChlorineMgL !== null ? p.minChlorineMgL.toFixed(3) : '-',
        p.targetFlowLps.toFixed(2),
        p.estimatedVolumeM3.toFixed(2),
        p.durationMinutes,
        p.estimatedCostIdr,
        p.priority,
        p.recommendedInterval,
        p.reasons.join('|'),
      ].join(',')
    );
  }
  return rows.join('\n');
}
