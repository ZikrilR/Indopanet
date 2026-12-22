/**
 * Multi-objective pipe diameter optimizer (Capital Cost from BOQ/RAB vs SPAM Min Pressure & Max Velocity).
 * Uses a deterministic 2-phase greedy sensitivity algorithm evaluated against EPANET 2.2 WASM:
 *   Phase 1 — Feasibility repair (upsize high-headloss / high-velocity pipes by Δbenefit / Δcost)
 *   Phase 2 — Cost pruning (downsize oversized pipes by Δsavings / Δheadloss while staying strictly feasible)
 * Never mutates the input network; returns a reviewable proposal and Pareto progression points.
 */

import {
  BoqSettings,
  createDefaultBoqSettings,
  getDefaultPipeUnitPricePerM,
  getEffectivePriceDiameters,
  getExcavationRatePerM,
  makePipePriceKey,
  normalizePipeMaterialFamily,
  PipeMaterialFamily,
} from './boqEstimator';
import { cloneNetworkForSandbox } from './epanetRunnerCore';
import { HydraulicNetwork, PipeLink, SimulationResult } from './types';
import { getUnitConversion } from './units';

export interface PipeOptimizationConfig {
  targetMinPressureM: number; // SPAM minimum pressure at demand/all junctions (e.g. 10 m)
  targetMaxVelocityMs: number; // Max allowable pipe velocity (e.g. 2.5 m/s)
  minDiameterMm: number; // Commercial floor (e.g. 50 mm)
  maxDiameterMm: number; // Commercial ceiling (e.g. 600 mm)
  maxIterations: number; // Bounded evaluation budget for responsiveness
  allowedPipeIds?: string[]; // Optional subset when optimizing selected pipes only
  evaluateOnlyDemandNodes?: boolean; // True = check junctions with baseDemand > 0 (fallback to all)
}

export interface PipeOptimizationPoint {
  step: number;
  phase: 'baseline' | 'repair' | 'prune';
  costIdr: number;
  minPressureM: number;
  maxVelocityMs: number;
  feasible: boolean;
  label: string;
}

export interface PipeOptimizationChange {
  pipeId: string;
  material: PipeMaterialFamily;
  lengthM: number;
  oldDiameterMm: number;
  newDiameterMm: number;
  oldCostIdr: number;
  newCostIdr: number;
  costDeltaIdr: number;
  status: 'upsize' | 'downsize';
  finalVelocityMs: number;
  finalUnitHeadloss: number;
}

export interface OptimizationSnapshotMetrics {
  totalPipeCostIdr: number;
  minPressureM: number;
  maxVelocityMs: number;
  deficitNodeCount: number;
  overVelocityPipeCount: number;
  worstNodeId: string | null;
  feasible: boolean;
}

export interface PipeOptimizationReport {
  baseline: OptimizationSnapshotMetrics;
  optimized: OptimizationSnapshotMetrics;
  savingsIdr: number; // Positive = money saved, negative = extra investment required
  savingsPct: number;
  changes: PipeOptimizationChange[];
  paretoPoints: PipeOptimizationPoint[];
  evaluations: number;
  converged: boolean;
  candidateDiametersMm: number[];
  notesId: string[];
  notesEn: string[];
}

export interface PipeOptimizerRunOptions {
  boqSettings?: Partial<BoqSettings>;
  config?: Partial<PipeOptimizationConfig>;
  evaluateSimulation: (net: HydraulicNetwork) => Promise<SimulationResult>;
  onProgress?: (pct: number, label: string) => void;
  shouldAbort?: () => boolean;
}

export function createDefaultPipeOptimizationConfig(): PipeOptimizationConfig {
  return {
    targetMinPressureM: 10,
    targetMaxVelocityMs: 2.5,
    minDiameterMm: 50,
    maxDiameterMm: 600,
    maxIterations: 28,
    evaluateOnlyDemandNodes: true,
  };
}

function mergeBoqSettings(partial?: Partial<BoqSettings>): BoqSettings {
  const defaults = createDefaultBoqSettings();
  return {
    ...defaults,
    ...(partial ?? {}),
    pipePriceOverrides: {
      ...defaults.pipePriceOverrides,
      ...(partial?.pipePriceOverrides ?? {}),
    },
    valvePriceOverrides: {
      ...defaults.valvePriceOverrides,
      ...(partial?.valvePriceOverrides ?? {}),
    },
    itemPriceOverrides: {
      ...defaults.itemPriceOverrides,
      ...(partial?.itemPriceOverrides ?? {}),
    },
    customDiametersMm: Array.isArray(partial?.customDiametersMm)
      ? partial.customDiametersMm
      : defaults.customDiametersMm,
  };
}

/**
 * Estimates direct capital cost (pipe supply + optional excavation) for a single pipe at a given nominal diameter (mm).
 * Matches `boqEstimator.ts` pricing rules and custom user overrides.
 */
export function estimateSinglePipeCostIdr(
  pipe: PipeLink,
  nominalDiameterMm: number,
  lengthM: number,
  settings: BoqSettings
): number {
  const family = normalizePipeMaterialFamily(pipe.material);
  const key = makePipePriceKey(family, nominalDiameterMm);
  const unitPipe =
    settings.pipePriceOverrides[key] ?? getDefaultPipeUnitPricePerM(family, nominalDiameterMm);
  const excavPerM = settings.includeExcavation
    ? getExcavationRatePerM(nominalDiameterMm, settings.excavationBaseRatePerM)
    : 0;
  return Math.round(Math.max(0, lengthM) * (unitPipe + excavPerM));
}

function computeTotalManagedPipeCostIdr(
  net: HydraulicNetwork,
  managedPipeIds: string[],
  settings: BoqSettings,
  isSI: boolean
): number {
  const lengthToM = isSI ? 1 : 0.3048;
  const diamToMm = isSI ? 1 : 25.4;
  let total = 0;
  for (const pid of managedPipeIds) {
    const link = net.links[pid];
    if (!link || link.type !== 'pipe') continue;
    total += estimateSinglePipeCostIdr(
      link,
      Math.round(link.diameter * diamToMm),
      link.length * lengthToM,
      settings
    );
  }
  return total;
}

function evaluateMetricsFromSimulation(
  net: HydraulicNetwork,
  sim: SimulationResult,
  managedPipeIds: string[],
  settings: BoqSettings,
  cfg: PipeOptimizationConfig,
  isSI: boolean
): {
  metrics: OptimizationSnapshotMetrics;
  pipeVelMs: Map<string, number>;
  pipeHeadloss: Map<string, number>;
} {
  const pressureToM = isSI ? 1 : 0.70307;
  const velToMs = isSI ? 1 : 0.3048;
  const pipeVelMs = new Map<string, number>();
  const pipeHeadloss = new Map<string, number>();

  const junctions = Object.values(net.nodes).filter(
    (n) => n.type === 'junction' && n.enabled !== false
  );
  const demandJunctions = junctions.filter((j) => j.type === 'junction' && j.baseDemand > 0);
  const targetJunctions =
    cfg.evaluateOnlyDemandNodes && demandJunctions.length > 0 ? demandJunctions : junctions;

  let minPressureM = Infinity;
  let worstNodeId: string | null = null;
  let deficitNodeCount = 0;
  let maxVelocityMs = 0;
  let overVelocityPipeCount = 0;

  // Evaluate worst-case across all timesteps (supports steady-state & EPS!)
  const steps = sim.timesteps.length > 0 ? sim.timesteps : [];
  for (const ts of steps) {
    for (const j of targetJunctions) {
      const nr = ts.nodes[j.id];
      if (!nr || !Number.isFinite(nr.pressure)) continue;
      const pM = nr.pressure * pressureToM;
      if (pM < minPressureM) {
        minPressureM = pM;
        worstNodeId = j.id;
      }
    }
    for (const pid of managedPipeIds) {
      const lr = ts.links[pid];
      if (!lr) continue;
      const vMs = Math.abs(lr.velocity) * velToMs;
      const hl = Math.abs(lr.unitHeadloss);
      if (vMs > (pipeVelMs.get(pid) ?? 0)) pipeVelMs.set(pid, vMs);
      if (hl > (pipeHeadloss.get(pid) ?? 0)) pipeHeadloss.set(pid, hl);
      if (vMs > maxVelocityMs) maxVelocityMs = vMs;
    }
  }

  // Count distinct junctions below target at any timestep
  if (steps.length > 0) {
    for (const j of targetJunctions) {
      const below = steps.some((ts) => {
        const nr = ts.nodes[j.id];
        return nr && Number.isFinite(nr.pressure) && nr.pressure * pressureToM < cfg.targetMinPressureM - 0.01;
      });
      if (below) deficitNodeCount += 1;
    }
    for (const pid of managedPipeIds) {
      if ((pipeVelMs.get(pid) ?? 0) > cfg.targetMaxVelocityMs + 0.01) {
        overVelocityPipeCount += 1;
      }
    }
  }

  if (!Number.isFinite(minPressureM)) minPressureM = 0;
  const totalPipeCostIdr = computeTotalManagedPipeCostIdr(net, managedPipeIds, settings, isSI);
  const feasible = deficitNodeCount === 0 && overVelocityPipeCount === 0;

  return {
    metrics: {
      totalPipeCostIdr,
      minPressureM: Number(minPressureM.toFixed(2)),
      maxVelocityMs: Number(maxVelocityMs.toFixed(2)),
      deficitNodeCount,
      overVelocityPipeCount,
      worstNodeId,
      feasible,
    },
    pipeVelMs,
    pipeHeadloss,
  };
}

function nearestCandidateIndex(diamMm: number, candidates: number[]): number {
  let bestIdx = 0;
  let bestDiff = Infinity;
  for (let i = 0; i < candidates.length; i += 1) {
    const d = Math.abs(candidates[i] - diamMm);
    if (d < bestDiff) {
      bestDiff = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Runs a deterministic 2-phase cost-vs-pressure pipe optimization on a cloned sandbox network.
 */
export async function runPipeOptimization(
  network: HydraulicNetwork,
  opts: PipeOptimizerRunOptions
): Promise<PipeOptimizationReport> {
  const settings = mergeBoqSettings(opts.boqSettings);
  const cfg: PipeOptimizationConfig = {
    ...createDefaultPipeOptimizationConfig(),
    ...(opts.config ?? {}),
  };
  cfg.targetMinPressureM = Math.max(0, Number(cfg.targetMinPressureM) || 0);
  cfg.targetMaxVelocityMs = Math.max(0.3, Number(cfg.targetMaxVelocityMs) || 2.5);
  cfg.maxIterations = Math.max(4, Math.min(80, Math.round(cfg.maxIterations || 28)));

  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const isSI = conv.isSI;
  const lengthToM = isSI ? 1 : 0.3048;
  const diamToMm = isSI ? 1 : 25.4;
  const mmToModelDiam = isSI ? 1 : 1 / 25.4;

  const allowedSet =
    opts.config?.allowedPipeIds && opts.config.allowedPipeIds.length > 0
      ? new Set(opts.config.allowedPipeIds)
      : null;

  const managedPipeIds = Object.values(network.links)
    .filter(
      (l): l is PipeLink =>
        l.type === 'pipe' &&
        l.enabled !== false &&
        l.status !== 'Closed' &&
        (!allowedSet || allowedSet.has(l.id))
    )
    .map((l) => l.id);

  const allEffective = getEffectivePriceDiameters(settings);
  const candidateDiametersMm = allEffective.filter(
    (d) => d >= cfg.minDiameterMm && d <= cfg.maxDiameterMm
  );
  if (candidateDiametersMm.length === 0) {
    candidateDiametersMm.push(Math.max(50, Math.round(cfg.minDiameterMm)));
  }

  const notesId: string[] = [];
  const notesEn: string[] = [];

  if (managedPipeIds.length === 0) {
    const emptyMetrics: OptimizationSnapshotMetrics = {
      totalPipeCostIdr: 0,
      minPressureM: 0,
      maxVelocityMs: 0,
      deficitNodeCount: 0,
      overVelocityPipeCount: 0,
      worstNodeId: null,
      feasible: true,
    };
    notesId.push('Tidak ada pipa aktif yang memenuhi cakupan optimasi.');
    notesEn.push('No active pipes match the optimization scope.');
    return {
      baseline: emptyMetrics,
      optimized: emptyMetrics,
      savingsIdr: 0,
      savingsPct: 0,
      changes: [],
      paretoPoints: [],
      evaluations: 0,
      converged: true,
      candidateDiametersMm,
      notesId,
      notesEn,
    };
  }

  // Record original diameters so we never mutate caller's network
  const origDiamMmMap = new Map<string, number>();
  for (const pid of managedPipeIds) {
    const pipe = network.links[pid] as PipeLink;
    origDiamMmMap.set(pid, Math.round(pipe.diameter * diamToMm));
  }

  const workNet = cloneNetworkForSandbox(network);
  let evaluations = 0;

  opts.onProgress?.(5, 'Evaluasi baseline EPANET...');
  const baseSim = await opts.evaluateSimulation(workNet);
  evaluations += 1;
  let current = evaluateMetricsFromSimulation(
    workNet,
    baseSim,
    managedPipeIds,
    settings,
    cfg,
    isSI
  );
  const baseline = { ...current.metrics };

  const paretoPoints: PipeOptimizationPoint[] = [
    {
      step: 0,
      phase: 'baseline',
      costIdr: baseline.totalPipeCostIdr,
      minPressureM: baseline.minPressureM,
      maxVelocityMs: baseline.maxVelocityMs,
      feasible: baseline.feasible,
      label: 'Baseline',
    },
  ];

  // Track candidate index per pipe (starting from nearest commercial diameter)
  const diamIdxMap = new Map<string, number>();
  for (const pid of managedPipeIds) {
    const pipe = workNet.links[pid] as PipeLink;
    diamIdxMap.set(pid, nearestCandidateIndex(pipe.diameter * diamToMm, candidateDiametersMm));
  }

  let stepCounter = 0;
  let iterBudget = cfg.maxIterations;

  // Phase 1: Feasibility repair (upsize bottleneck pipes until SPAM pressure & velocity are met)
  while (!current.metrics.feasible && iterBudget > 0 && !opts.shouldAbort?.()) {
    iterBudget -= 1;
    // Score upsize candidates by hydraulic impact per extra cost
    const upsizeCandidates = managedPipeIds
      .map((pid) => {
        const pipe = workNet.links[pid] as PipeLink;
        const idx = diamIdxMap.get(pid) ?? 0;
        if (idx >= candidateDiametersMm.length - 1) return null;
        const curDn = candidateDiametersMm[idx];
        const nextDn = candidateDiametersMm[idx + 1];
        const vel = current.pipeVelMs.get(pid) ?? 0;
        const hl = current.pipeHeadloss.get(pid) ?? 0;
        const isOverVel = vel > cfg.targetMaxVelocityMs;
        if (hl < 1e-4 && !isOverVel) return null;
        const lenM = pipe.length * lengthToM;
        const deltaCost = Math.max(
          1,
          estimateSinglePipeCostIdr(pipe, nextDn, lenM, settings) -
            estimateSinglePipeCostIdr(pipe, curDn, lenM, settings)
        );
        // Priority: velocity violation boost + headloss drop potential per rupiah
        const hlPotential = hl * lenM * (1 - Math.pow(curDn / nextDn, 4.87));
        const velBoost = isOverVel ? (vel - cfg.targetMaxVelocityMs) * 25 : 0;
        const score = (hlPotential + velBoost) / (deltaCost / 1_000_000);
        return { pid, nextIdx: idx + 1, nextDn, score };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.score - a.score);

    if (upsizeCandidates.length === 0) break;

    const best = upsizeCandidates[0];
    const pipe = workNet.links[best.pid] as PipeLink;
    const prevModelDiam = pipe.diameter;
    const prevIdx = diamIdxMap.get(best.pid) ?? 0;
    pipe.diameter = Number((best.nextDn * mmToModelDiam).toFixed(4));
    diamIdxMap.set(best.pid, best.nextIdx);

    opts.onProgress?.(
      Math.min(55, 10 + Math.round(((cfg.maxIterations - iterBudget) / cfg.maxIterations) * 45)),
      `Perbaikan tekanan: upsize ${best.pid} → DN${best.nextDn}`
    );

    const nextSim = await opts.evaluateSimulation(workNet);
    evaluations += 1;
    const nextEval = evaluateMetricsFromSimulation(
      workNet,
      nextSim,
      managedPipeIds,
      settings,
      cfg,
      isSI
    );

    const improvedPressure = nextEval.metrics.minPressureM > current.metrics.minPressureM + 0.02;
    const improvedVelocity =
      nextEval.metrics.overVelocityPipeCount < current.metrics.overVelocityPipeCount ||
      (current.metrics.overVelocityPipeCount > 0 &&
        nextEval.metrics.maxVelocityMs < current.metrics.maxVelocityMs - 0.02);

    if (improvedPressure || improvedVelocity || nextEval.metrics.feasible) {
      current = nextEval;
      stepCounter += 1;
      paretoPoints.push({
        step: stepCounter,
        phase: 'repair',
        costIdr: current.metrics.totalPipeCostIdr,
        minPressureM: current.metrics.minPressureM,
        maxVelocityMs: current.metrics.maxVelocityMs,
        feasible: current.metrics.feasible,
        label: `+${best.pid} DN${best.nextDn}`,
      });
    } else {
      // Revert non-helpful upsize and stop forcing this pipe
      pipe.diameter = prevModelDiam;
      diamIdxMap.set(best.pid, prevIdx);
      break;
    }
  }

  // Phase 2: Cost pruning (try downsizing oversized pipes while preserving strict feasibility)
  const triedDownsizeAtDn = new Set<string>();
  while (current.metrics.feasible && iterBudget > 0 && !opts.shouldAbort?.()) {
    const downsizeCandidates = managedPipeIds
      .map((pid) => {
        const pipe = workNet.links[pid] as PipeLink;
        const idx = diamIdxMap.get(pid) ?? 0;
        if (idx <= 0) return null;
        const curDn = candidateDiametersMm[idx];
        const prevDn = candidateDiametersMm[idx - 1];
        const key = `${pid}@${curDn}`;
        if (triedDownsizeAtDn.has(key)) return null;
        const lenM = pipe.length * lengthToM;
        const savings =
          estimateSinglePipeCostIdr(pipe, curDn, lenM, settings) -
          estimateSinglePipeCostIdr(pipe, prevDn, lenM, settings);
        if (savings <= 0) return null;
        const vel = current.pipeVelMs.get(pid) ?? 0;
        const hl = Math.max(0.05, current.pipeHeadloss.get(pid) ?? 0);
        // Prefer low-velocity oversized pipes with high savings per incremental headloss
        const estimatedRatio = Math.pow(curDn / prevDn, 4.87) - 1;
        const velPenalty = vel * Math.pow(curDn / prevDn, 2) > cfg.targetMaxVelocityMs ? 100 : 1;
        const score = (savings / 1_000_000) / (Math.max(0.1, hl * estimatedRatio) * velPenalty);
        return { pid, curDn, prevIdx: idx - 1, prevDn, key, score };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.score - a.score);

    if (downsizeCandidates.length === 0) break;

    const cand = downsizeCandidates[0];
    triedDownsizeAtDn.add(cand.key);
    iterBudget -= 1;

    const pipe = workNet.links[cand.pid] as PipeLink;
    const savedModelDiam = pipe.diameter;
    const savedIdx = diamIdxMap.get(cand.pid) ?? 0;
    pipe.diameter = Number((cand.prevDn * mmToModelDiam).toFixed(4));
    diamIdxMap.set(cand.pid, cand.prevIdx);

    opts.onProgress?.(
      Math.min(96, 55 + Math.round(((cfg.maxIterations - iterBudget) / cfg.maxIterations) * 40)),
      `Efisiensi biaya: uji downsize ${cand.pid} → DN${cand.prevDn}`
    );

    const trialSim = await opts.evaluateSimulation(workNet);
    evaluations += 1;
    const trialEval = evaluateMetricsFromSimulation(
      workNet,
      trialSim,
      managedPipeIds,
      settings,
      cfg,
      isSI
    );

    if (trialEval.metrics.feasible) {
      current = trialEval;
      stepCounter += 1;
      paretoPoints.push({
        step: stepCounter,
        phase: 'prune',
        costIdr: current.metrics.totalPipeCostIdr,
        minPressureM: current.metrics.minPressureM,
        maxVelocityMs: current.metrics.maxVelocityMs,
        feasible: true,
        label: `-${cand.pid} DN${cand.prevDn}`,
      });
    } else {
      // Revert: downsizing violated pressure or velocity constraint
      pipe.diameter = savedModelDiam;
      diamIdxMap.set(cand.pid, savedIdx);
    }
  }

  // Build final diff list
  const changes: PipeOptimizationChange[] = [];
  for (const pid of managedPipeIds) {
    const origPipe = network.links[pid] as PipeLink;
    const finalPipe = workNet.links[pid] as PipeLink;
    const oldDn = origDiamMmMap.get(pid) ?? Math.round(origPipe.diameter * diamToMm);
    const newDn = Math.round(finalPipe.diameter * diamToMm);
    if (Math.abs(newDn - oldDn) < 1) continue;
    const lenM = origPipe.length * lengthToM;
    const oldCost = estimateSinglePipeCostIdr(origPipe, oldDn, lenM, settings);
    const newCost = estimateSinglePipeCostIdr(origPipe, newDn, lenM, settings);
    changes.push({
      pipeId: pid,
      material: normalizePipeMaterialFamily(origPipe.material),
      lengthM: Number(lenM.toFixed(1)),
      oldDiameterMm: oldDn,
      newDiameterMm: newDn,
      oldCostIdr: oldCost,
      newCostIdr: newCost,
      costDeltaIdr: newCost - oldCost,
      status: newDn > oldDn ? 'upsize' : 'downsize',
      finalVelocityMs: Number((current.pipeVelMs.get(pid) ?? 0).toFixed(2)),
      finalUnitHeadloss: Number((current.pipeHeadloss.get(pid) ?? 0).toFixed(2)),
    });
  }
  changes.sort((a, b) => a.costDeltaIdr - b.costDeltaIdr);

  const savingsIdr = baseline.totalPipeCostIdr - current.metrics.totalPipeCostIdr;
  const savingsPct =
    baseline.totalPipeCostIdr > 0
      ? Number(((savingsIdr / baseline.totalPipeCostIdr) * 100).toFixed(1))
      : 0;

  if (!current.metrics.feasible) {
    notesId.push(
      `Batas iterasi/diameter tercapai — tekanan minimum ${current.metrics.minPressureM} m (target ${cfg.targetMinPressureM} m). Pertimbangkan naikkan DN maks atau tambah head pompa/reservoir.`
    );
    notesEn.push(
      `Iteration/diameter limit reached — min pressure ${current.metrics.minPressureM} m (target ${cfg.targetMinPressureM} m). Consider raising max DN or pump/reservoir head.`
    );
  } else if (changes.length === 0) {
    notesId.push('Ukuran pipa saat ini sudah optimal untuk target tekanan & kecepatan yang dipilih.');
    notesEn.push('Current pipe sizes are already optimal for the selected pressure and velocity limits.');
  } else if (savingsIdr > 0) {
    notesId.push(
      `Ditemukan ${changes.length} perubahan diameter dengan penghematan biaya pipa ${savingsPct}% sambil menjaga tekanan ≥ ${cfg.targetMinPressureM} m.`
    );
    notesEn.push(
      `Found ${changes.length} diameter change(s) saving ${savingsPct}% pipe cost while maintaining pressure ≥ ${cfg.targetMinPressureM} m.`
    );
  } else {
    notesId.push(
      `Memerlukan peningkatan diameter pada ${changes.filter((c) => c.status === 'upsize').length} pipa untuk memenuhi standar tekanan ≥ ${cfg.targetMinPressureM} m.`
    );
    notesEn.push(
      `Requires upsizing ${changes.filter((c) => c.status === 'upsize').length} pipe(s) to meet pressure ≥ ${cfg.targetMinPressureM} m.`
    );
  }

  opts.onProgress?.(100, 'Optimasi selesai.');

  return {
    baseline,
    optimized: current.metrics,
    savingsIdr,
    savingsPct,
    changes,
    paretoPoints,
    evaluations,
    converged: current.metrics.feasible,
    candidateDiametersMm,
    notesId,
    notesEn,
  };
}

/**
 * Applies approved optimization diameter changes cleanly onto a network (immutable copy for Undo/Redo).
 */
export function applyPipeOptimizationToNetwork(
  network: HydraulicNetwork,
  changes: PipeOptimizationChange[]
): HydraulicNetwork {
  if (changes.length === 0) return network;
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const mmToModelDiam = conv.isSI ? 1 : 1 / 25.4;
  const nextLinks = { ...network.links };
  for (const ch of changes) {
    const link = nextLinks[ch.pipeId];
    if (!link || link.type !== 'pipe') continue;
    nextLinks[ch.pipeId] = {
      ...link,
      diameter: Number((ch.newDiameterMm * mmToModelDiam).toFixed(4)),
    };
  }
  return {
    ...network,
    links: nextLinks,
  };
}
