import { HydraulicNetwork, SensorObservation, SimulationResult } from './types';
import { computeCalibrationProposals } from './solver';

export interface AutoCalibrationOptions {
  /** Optimize global demandMultiplier (default true). */
  optimizeDemand?: boolean;
  /** Optimize global pipe roughness scale factor (default true). */
  optimizeRoughness?: boolean;
  /** Bounds for demandMultiplier (relative to current). */
  minDemandScale?: number;
  maxDemandScale?: number;
  /** Bounds for pipe roughness scale factor (relative to current). */
  minRoughnessScale?: number;
  maxRoughnessScale?: number;
  /** Maximum simulation evaluations (default 14). */
  maxEvaluations?: number;
  /** Language for summary text. */
  lang?: 'id' | 'en';
}

export interface AutoCalibrationStep {
  evalIndex: number;
  demandMultiplier: number;
  roughnessScale: number;
  rmse: number;
  mae: number;
  r2: number;
}

export interface AutoCalibrationResult {
  initialRmse: number;
  finalRmse: number;
  initialMae: number;
  finalMae: number;
  initialR2: number;
  finalR2: number;
  improvementPct: number;
  baseDemandMultiplier: number;
  bestDemandMultiplier: number;
  bestRoughnessScale: number;
  evaluations: number;
  history: AutoCalibrationStep[];
  calibratedNetwork: HydraulicNetwork;
  calibratedSim: SimulationResult;
  updatedPipeCount: number;
}

function applyCalibrationParams(
  baseNetwork: HydraulicNetwork,
  demandMultiplier: number,
  roughnessScale: number
): { network: HydraulicNetwork; updatedPipeCount: number } {
  const isHw = baseNetwork.options.headlossFormula === 'H-W';
  const minRough = isHw ? 40 : baseNetwork.options.headlossFormula === 'D-W' ? 0.001 : 0.008;
  const maxRough = isHw ? 160 : baseNetwork.options.headlossFormula === 'D-W' ? 50 : 0.05;

  const links: HydraulicNetwork['links'] = { ...baseNetwork.links };
  let updatedPipeCount = 0;

  if (Math.abs(roughnessScale - 1) > 1e-4) {
    for (const [id, link] of Object.entries(baseNetwork.links)) {
      if (link.type !== 'pipe') continue;
      const nextRaw = link.roughness * roughnessScale;
      const clamped = Math.max(minRough, Math.min(maxRough, Number(nextRaw.toFixed(isHw ? 1 : 4))));
      links[id] = { ...link, roughness: clamped };
      updatedPipeCount++;
    }
  }

  return {
    network: {
      ...baseNetwork,
      links,
      options: {
        ...baseNetwork.options,
        demandMultiplier: Number(demandMultiplier.toFixed(3)),
      },
    },
    updatedPipeCount,
  };
}

/**
 * Pure deterministic Auto-Calibration engine using coordinate pattern search
 * with shrinking step sizes against real hydraulic simulations.
 * Works identically in Node unit tests (mocked/real solver) and browser WASM.
 */
export async function runAutoCalibration(
  baseNetwork: HydraulicNetwork,
  initialSim: SimulationResult,
  timestepIndex: number,
  observations: SensorObservation[],
  runSim: (net: HydraulicNetwork) => Promise<SimulationResult>,
  options: AutoCalibrationOptions = {}
): Promise<AutoCalibrationResult> {
  const optimizeDemand = options.optimizeDemand ?? true;
  const optimizeRoughness = options.optimizeRoughness ?? true;
  const minDemandScale = Math.max(0.25, options.minDemandScale ?? 0.6);
  const maxDemandScale = Math.min(3.0, options.maxDemandScale ?? 1.6);
  const minRoughnessScale = Math.max(0.35, options.minRoughnessScale ?? 0.55);
  const maxRoughnessScale = Math.min(2.2, options.maxRoughnessScale ?? 1.5);
  const maxEvaluations = Math.max(4, Math.min(36, options.maxEvaluations ?? 16));

  const baseDemandMult =
    Number.isFinite(baseNetwork.options.demandMultiplier) && baseNetwork.options.demandMultiplier > 0
      ? baseNetwork.options.demandMultiplier
      : 1;

  const evalMetrics = (net: HydraulicNetwork, sim: SimulationResult) =>
    computeCalibrationProposals(net, sim, timestepIndex, observations);

  const initialCal = evalMetrics(baseNetwork, initialSim);
  const history: AutoCalibrationStep[] = [
    {
      evalIndex: 0,
      demandMultiplier: baseDemandMult,
      roughnessScale: 1,
      rmse: initialCal.rmse,
      mae: initialCal.mae,
      r2: initialCal.correlationR2,
    },
  ];

  let bestDemandMult = baseDemandMult;
  let bestRoughScale = 1;
  let bestRmse = initialCal.rmse;
  let bestMae = initialCal.mae;
  let bestR2 = initialCal.correlationR2;
  let bestNet = baseNetwork;
  let bestSim = initialSim;
  let bestUpdatedPipes = 0;

  if (observations.length === 0 || initialCal.comparisons.length === 0) {
    return {
      initialRmse: initialCal.rmse,
      finalRmse: initialCal.rmse,
      initialMae: initialCal.mae,
      finalMae: initialCal.mae,
      initialR2: initialCal.correlationR2,
      finalR2: initialCal.correlationR2,
      improvementPct: 0,
      baseDemandMultiplier: baseDemandMult,
      bestDemandMultiplier: baseDemandMult,
      bestRoughnessScale: 1,
      evaluations: 0,
      history,
      calibratedNetwork: baseNetwork,
      calibratedSim: initialSim,
      updatedPipeCount: 0,
    };
  }

  let evalCount = 0;
  let demandStep = 0.16;
  let roughStep = 0.16;
  const minDemandAbs = Math.max(0.1, baseDemandMult * minDemandScale);
  const maxDemandAbs = Math.max(minDemandAbs + 0.1, baseDemandMult * maxDemandScale);

  const tryCandidate = async (candDemand: number, candRough: number): Promise<boolean> => {
    if (evalCount >= maxEvaluations) return false;
    const clampedDemand = Math.max(minDemandAbs, Math.min(maxDemandAbs, candDemand));
    const clampedRough = Math.max(minRoughnessScale, Math.min(maxRoughnessScale, candRough));
    if (
      Math.abs(clampedDemand - bestDemandMult) < 1e-3 &&
      Math.abs(clampedRough - bestRoughScale) < 1e-3
    ) {
      return false;
    }

    evalCount++;
    const { network: candNet, updatedPipeCount } = applyCalibrationParams(
      baseNetwork,
      clampedDemand,
      clampedRough
    );
    try {
      const candSim = await runSim(candNet);
      const metrics = evalMetrics(candNet, candSim);
      if (!Number.isFinite(metrics.rmse)) return false;

      history.push({
        evalIndex: evalCount,
        demandMultiplier: Number(clampedDemand.toFixed(3)),
        roughnessScale: Number(clampedRough.toFixed(3)),
        rmse: metrics.rmse,
        mae: metrics.mae,
        r2: metrics.correlationR2,
      });

      if (metrics.rmse + 1e-4 < bestRmse) {
        bestRmse = metrics.rmse;
        bestMae = metrics.mae;
        bestR2 = metrics.correlationR2;
        bestDemandMult = clampedDemand;
        bestRoughScale = clampedRough;
        bestNet = candNet;
        bestSim = candSim;
        bestUpdatedPipes = updatedPipeCount;
        return true;
      }
      return false;
    } catch {
      return false;
    }
  };

  // Multi-scale coordinate pattern search (halves step when no improvement)
  while (evalCount < maxEvaluations && (demandStep >= 0.02 || roughStep >= 0.02)) {
    let improved = false;

    if (optimizeRoughness && evalCount < maxEvaluations) {
      if (await tryCandidate(bestDemandMult, bestRoughScale * (1 - roughStep))) {
        improved = true;
      } else if (await tryCandidate(bestDemandMult, bestRoughScale * (1 + roughStep))) {
        improved = true;
      }
    }

    if (optimizeDemand && evalCount < maxEvaluations) {
      if (await tryCandidate(bestDemandMult * (1 + demandStep), bestRoughScale)) {
        improved = true;
      } else if (await tryCandidate(bestDemandMult * (1 - demandStep), bestRoughScale)) {
        improved = true;
      }
    }

    if (!improved) {
      demandStep *= 0.5;
      roughStep *= 0.5;
    }
    if (bestRmse <= 0.05) break;
  }

  const improvementPct =
    initialCal.rmse > 1e-6
      ? Math.max(0, ((initialCal.rmse - bestRmse) / initialCal.rmse) * 100)
      : 0;

  return {
    initialRmse: initialCal.rmse,
    finalRmse: bestRmse,
    initialMae: initialCal.mae,
    finalMae: bestMae,
    initialR2: initialCal.correlationR2,
    finalR2: bestR2,
    improvementPct,
    baseDemandMultiplier: baseDemandMult,
    bestDemandMultiplier: Number(bestDemandMult.toFixed(3)),
    bestRoughnessScale: Number(bestRoughScale.toFixed(3)),
    evaluations: evalCount,
    history,
    calibratedNetwork: bestNet,
    calibratedSim: bestSim,
    updatedPipeCount: bestUpdatedPipes,
  };
}
