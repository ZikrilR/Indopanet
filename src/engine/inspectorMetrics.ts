import { HydraulicNetwork, PipeLink, TimestepResult } from './types';
import { getUnitConversion } from './units';

export interface NodePressureBounds {
  minPressure: number;
  maxPressure: number;
}

/**
 * Computes minimum and maximum pressures observed at a given node across all
 * simulated timesteps. Falls back to the single active timestep when EPS history
 * is not provided.
 */
export function computeNodePressureBounds(
  nodeId: string,
  activeTimestep?: TimestepResult,
  allTimesteps?: TimestepResult[]
): NodePressureBounds | null {
  const steps = allTimesteps && allTimesteps.length > 0 ? allTimesteps : activeTimestep ? [activeTimestep] : [];
  let minP = Infinity;
  let maxP = -Infinity;

  for (const step of steps) {
    const res = step.nodes[nodeId];
    if (!res || !Number.isFinite(res.pressure)) continue;
    if (res.pressure < minP) minP = res.pressure;
    if (res.pressure > maxP) maxP = res.pressure;
  }

  if (!Number.isFinite(minP) || !Number.isFinite(maxP)) return null;
  return { minPressure: minP, maxPressure: maxP };
}

/**
 * Estimates pipe orifice leakage discharge (in active flowUnits) based on
 * FAVAD leakage parameters (`leakArea` in mm^2/100m) and average endpoint pressure
 * when simulation results exist. Returns 0 when pipe has no leakage model.
 */
export function computePipeLeakageFlow(
  network: HydraulicNetwork,
  pipe: PipeLink,
  timestep?: TimestepResult
): number | null {
  if (!timestep) return null;
  const linkRes = timestep.links[pipe.id];
  if (!linkRes) return null;

  const areaMm2Per100m = pipe.leakArea ?? 0;
  if (!(areaMm2Per100m > 0)) return 0;

  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const pFrom = timestep.nodes[pipe.fromNode]?.pressure ?? 0;
  const pTo = timestep.nodes[pipe.toNode]?.pressure ?? 0;
  const avgPressureUser = Math.max(0, (pFrom + pTo) / 2);
  const avgPressureM = avgPressureUser / conv.pressurePerM;
  if (!(avgPressureM > 0)) return 0;

  const lenM = Math.max(0, pipe.length * conv.lengthToM);
  const areaM2 = areaMm2Per100m * (lenM / 100) * 1e-6;
  const cd = 0.6;
  const flowM3s = cd * areaM2 * Math.sqrt(2 * 9.80665 * avgPressureM);
  return flowM3s * conv.m3sToFlow;
}

/**
 * Estimates nodal leakage discharge (in active flowUnits) from connected pipes'
 * FAVAD leakage halves plus any explicit emitter outflow when simulated.
 */
export function computeNodeLeakageFlow(
  network: HydraulicNetwork,
  nodeId: string,
  timestep?: TimestepResult
): number | null {
  if (!timestep) return null;
  const nodeRes = timestep.nodes[nodeId];
  const node = network.nodes[nodeId];
  if (!nodeRes || !node) return null;

  let totalLeak = 0;
  for (const link of Object.values(network.links)) {
    if (link.enabled === false || link.type !== 'pipe') continue;
    if (link.fromNode !== nodeId && link.toNode !== nodeId) continue;
    const pipeLeak = computePipeLeakageFlow(network, link, timestep);
    if (pipeLeak && pipeLeak > 0) {
      totalLeak += pipeLeak / 2;
    }
  }

  if (node.type === 'junction' && typeof node.emitterCoeff === 'number' && node.emitterCoeff > 0) {
    const exp = network.options.emitterExponent ?? 0.5;
    if (nodeRes.pressure > 0) {
      totalLeak += node.emitterCoeff * Math.pow(nodeRes.pressure, exp);
    }
  }

  return totalLeak;
}
