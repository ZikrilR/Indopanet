import {
  CalibrationAnalysis,
  CalibrationComparisonRow,
  CalibrationSuggestion,
  FireFlowNodeResult,
  HydraulicNetwork,
  PipeLink,
  SensorObservation,
  SimulationResult,
  ValveCriticalityResult,
} from './types';
import { Language } from '../i18n/translations';
import {
  getSolverPoolDiagnostics,
  runSandboxBatchAsync,
  runSandboxSimulationAsync,
} from './wasmSolver';
import {
  runSimulationWithComputePolicyAsync,
  SimulationComputeMode,
} from './remoteSolver';
import { cloneNetworkForSandbox, runFireFlowViaEpanetWasm } from './epanetRunnerCore';

/**
 * Official OWA EPANET 2.2+ WebAssembly simulation entry point.
 * Supports local Web Worker (default/offline) and optional server-side `/api/simulate` offloading.
 * Zero manual JS hydraulic solver equations are used anywhere in Indopanet.
 */
export async function runHydraulicSimulationAsync(
  network: HydraulicNetwork,
  opts?: {
    signal?: AbortSignal;
    onProgress?: (pct: number, label: string) => void;
    lang?: Language;
    computeMode?: SimulationComputeMode;
  }
): Promise<SimulationResult> {
  return runSimulationWithComputePolicyAsync(network, opts);
}

export {
  cloneNetworkForSandbox,
  getSolverPoolDiagnostics,
  runSandboxBatchAsync,
  runSandboxSimulationAsync,
};

/**
 * Automated Fire-Flow Hydrant Analysis using official EPANET 2.2 WASM.
 */
export async function runFireFlowAnalysisAsync(
  network: HydraulicNetwork,
  requiredFireFlowUser: number,
  minResidualPressureUser: number
): Promise<FireFlowNodeResult[]> {
  return runFireFlowViaEpanetWasm(network, requiredFireFlowUser, minResidualPressureUser);
}

/**
 * Shortest hydraulic path (Dijkstra by pipe length) between two nodes for HGL & Elevation profile charts.
 */
export function findHydraulicPath(
  network: HydraulicNetwork,
  startNodeId: string,
  endNodeId: string
): { nodeIds: string[]; linkIds: string[]; cumulativeDistances: number[] } | null {
  if (!network.nodes[startNodeId] || !network.nodes[endNodeId]) return null;
  if (startNodeId === endNodeId) {
    return { nodeIds: [startNodeId], linkIds: [], cumulativeDistances: [0] };
  }

  const adj = new Map<string, Array<{ next: string; linkId: string; weight: number }>>();
  for (const id of Object.keys(network.nodes)) {
    adj.set(id, []);
  }
  for (const link of Object.values(network.links)) {
    if (link.enabled === false) continue;
    const w = link.type === 'pipe' ? Math.max(link.length, 1) : 10;
    adj.get(link.fromNode)?.push({ next: link.toNode, linkId: link.id, weight: w });
    adj.get(link.toNode)?.push({ next: link.fromNode, linkId: link.id, weight: w });
  }

  const dist = new Map<string, number>();
  const prev = new Map<string, { nodeId: string; linkId: string; stepDist: number }>();
  const visited = new Set<string>();
  const queue: string[] = [startNodeId];
  dist.set(startNodeId, 0);

  while (queue.length > 0) {
    queue.sort((a, b) => (dist.get(a) ?? Infinity) - (dist.get(b) ?? Infinity));
    const u = queue.shift()!;
    if (u === endNodeId) break;
    if (visited.has(u)) continue;
    visited.add(u);

    const dU = dist.get(u) ?? Infinity;
    for (const edge of adj.get(u) ?? []) {
      const alt = dU + edge.weight;
      if (alt < (dist.get(edge.next) ?? Infinity)) {
        dist.set(edge.next, alt);
        prev.set(edge.next, { nodeId: u, linkId: edge.linkId, stepDist: edge.weight });
        queue.push(edge.next);
      }
    }
  }

  if (!prev.has(endNodeId)) return null;

  const nodeIds: string[] = [];
  const linkIds: string[] = [];
  let curr: string | undefined = endNodeId;
  while (curr) {
    nodeIds.unshift(curr);
    const p = prev.get(curr);
    if (!p) break;
    linkIds.unshift(p.linkId);
    curr = p.nodeId;
  }

  const cumulativeDistances: number[] = [0];
  let acc = 0;
  for (const lid of linkIds) {
    const link = network.links[lid];
    acc += link?.type === 'pipe' ? link.length : 10;
    cumulativeDistances.push(Math.round(acc * 10) / 10);
  }

  return { nodeIds, linkIds, cumulativeDistances };
}

/**
 * Valve Criticality / Segment Isolation Analysis.
 * Traces which junctions, links, and customer points lose connection to every source
 * when closing a specific valve or pipe segment.
 */
export function runValveCriticalityAnalysis(
  network: HydraulicNetwork,
  targetLinkId?: string
): ValveCriticalityResult[] {
  const allLinks = Object.values(network.links).filter((l) => l.enabled !== false);
  const candidates = targetLinkId
    ? allLinks.filter((l) => l.id === targetLinkId)
    : allLinks;

  const allNodes = Object.values(network.nodes).filter((n) => n.enabled !== false);
  const sources = allNodes
    .filter((n) => n.type === 'reservoir' || n.type === 'tank')
    .map((n) => n.id);

  const cpList = Object.values(network.customerPoints ?? {});
  const cpByNode: Record<string, number> = {};
  cpList.forEach((cp) => {
    if (cp.allocatedNodeId) {
      cpByNode[cp.allocatedNodeId] = (cpByNode[cp.allocatedNodeId] || 0) + (cp.baseDemand || 0);
    }
  });

  const totalSystemDemand = allNodes.reduce(
    (sum, n) =>
      sum + (n.type === 'junction' ? n.baseDemand + (cpByNode[n.id] || 0) : 0),
    0
  );

  const results: ValveCriticalityResult[] = [];

  for (const target of candidates) {
    const adj: Record<string, Array<{ to: string; linkId: string }>> = {};
    allNodes.forEach((n) => {
      adj[n.id] = [];
    });
    allLinks.forEach((l) => {
      if (l.id === target.id || l.status === 'Closed') return;
      adj[l.fromNode]?.push({ to: l.toNode, linkId: l.id });
      adj[l.toNode]?.push({ to: l.fromNode, linkId: l.id });
    });

    const reachable = new Set<string>(sources);
    const queue = [...sources];
    let head = 0;
    while (head < queue.length) {
      const curr = queue[head++];
      for (const edge of adj[curr] || []) {
        if (!reachable.has(edge.to)) {
          reachable.add(edge.to);
          queue.push(edge.to);
        }
      }
    }

    const isolatedNodeIds = allNodes
      .filter((n) => n.type === 'junction' && !reachable.has(n.id))
      .map((n) => n.id);

    const isolatedNodeSet = new Set(isolatedNodeIds);
    const isolatedLinkIds = allLinks
      .filter(
        (l) =>
          l.id === target.id ||
          isolatedNodeSet.has(l.fromNode) ||
          isolatedNodeSet.has(l.toNode)
      )
      .map((l) => l.id);

    const affectedCustomerIds = cpList
      .filter((cp) => cp.allocatedNodeId && isolatedNodeSet.has(cp.allocatedNodeId))
      .map((cp) => cp.id);

    const unservedDemand = isolatedNodeIds.reduce((sum, nid) => {
      const node = network.nodes[nid];
      return sum + (node?.type === 'junction' ? node.baseDemand + (cpByNode[nid] || 0) : 0);
    }, 0);

    const percentDemandLost =
      totalSystemDemand > 1e-6 ? Math.min(100, (unservedDemand / totalSystemDemand) * 100) : 0;

    const severity: ValveCriticalityResult['severity'] =
      percentDemandLost >= 25 || isolatedNodeIds.length >= 4
        ? 'Tinggi'
        : percentDemandLost >= 8 || isolatedNodeIds.length >= 2
          ? 'Sedang'
          : 'Rendah';

    results.push({
      targetLinkId: target.id,
      targetLabel: `${target.id} (${target.type.toUpperCase()} · ${target.fromNode}→${target.toNode})`,
      isolatedNodeIds,
      isolatedLinkIds,
      affectedCustomerIds,
      unservedDemand: Math.round(unservedDemand * 100) / 100,
      percentDemandLost: Math.round(percentDemandLost * 10) / 10,
      severity,
    });
  }

  return results.sort((a, b) => b.percentDemandLost - a.percentDemandLost);
}

/**
 * Interactive Calibration Assistant.
 * Compares observed field measurements against simulated values and proposes
 * pipe roughness (C) and demand multiplier adjustments.
 */
export function computeCalibrationProposals(
  network: HydraulicNetwork,
  simResult: SimulationResult | null,
  timestepIndex: number,
  observations: SensorObservation[]
): CalibrationAnalysis {
  const ts = simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0];
  const comparisons: CalibrationComparisonRow[] = [];

  if (!ts || observations.length === 0) {
    return { comparisons: [], mae: 0, rmse: 0, correlationR2: 1, suggestions: [] };
  }

  let absErrSum = 0;
  let sqErrSum = 0;

  for (const obs of observations) {
    if (obs.assetKind === 'node' && ts.nodes[obs.assetId]) {
      const node = network.nodes[obs.assetId];
      const nr = ts.nodes[obs.assetId];
      const metric: CalibrationComparisonRow['metric'] =
        obs.metric === 'head' || obs.metric === 'level' ? obs.metric : 'pressure';
      const simVal =
        metric === 'head'
          ? nr.head
          : metric === 'level'
            ? node
              ? Math.max(0, nr.head - node.elevation)
              : nr.pressure
            : nr.pressure;
      const residual = simVal - obs.value;
      absErrSum += Math.abs(residual);
      sqErrSum += residual * residual;
      comparisons.push({
        observationId: obs.id,
        assetKind: 'node',
        assetId: obs.assetId,
        metric,
        observed: obs.value,
        simulated: Math.round(simVal * 100) / 100,
        residual: Math.round(residual * 100) / 100,
      });
    } else if (obs.assetKind === 'link' && ts.links[obs.assetId]) {
      const simVal = Math.abs(ts.links[obs.assetId].flow);
      const residual = simVal - Math.abs(obs.value);
      absErrSum += Math.abs(residual);
      sqErrSum += residual * residual;
      comparisons.push({
        observationId: obs.id,
        assetKind: 'link',
        assetId: obs.assetId,
        metric: 'flow',
        observed: obs.value,
        simulated: Math.round(simVal * 100) / 100,
        residual: Math.round(residual * 100) / 100,
      });
    }
  }

  const n = Math.max(comparisons.length, 1);
  const mae = Math.round((absErrSum / n) * 100) / 100;
  const rmse = Math.round(Math.sqrt(sqErrSum / n) * 100) / 100;

  let correlationR2 = 1;
  if (comparisons.length >= 2) {
    const obsValues = comparisons.map((c) => (c.metric === 'flow' ? Math.abs(c.observed) : c.observed));
    const meanObs = obsValues.reduce((s, v) => s + v, 0) / obsValues.length;
    const ssTot = obsValues.reduce((s, v) => s + Math.pow(v - meanObs, 2), 0);
    const ssRes = comparisons.reduce((s, c) => s + Math.pow(c.residual, 2), 0);
    correlationR2 = ssTot > 1e-6 ? Math.max(0, Math.round((1 - ssRes / ssTot) * 1000) / 1000) : 1;
  }

  const suggestions: CalibrationSuggestion[] = [];
  const seenPipes = new Set<string>();

  const pressureRows = comparisons.filter((c) => c.metric === 'pressure');
  const avgPressureResidual =
    pressureRows.length > 0
      ? pressureRows.reduce((s, r) => s + r.residual, 0) / pressureRows.length
      : 0;

  if (Math.abs(avgPressureResidual) > 1.2) {
    const curMult = network.options.demandMultiplier || 1;
    const factorDelta = avgPressureResidual > 0 ? 1.08 : 0.92;
    const nextMult = Math.max(0.5, Math.min(2.0, Math.round(curMult * factorDelta * 100) / 100));
    suggestions.push({
      id: 'cal_demand_global',
      assetKind: 'network',
      assetId: 'SYSTEM',
      parameter: 'demandMultiplier',
      label: 'Demand Multiplier Global',
      currentValue: curMult,
      suggestedValue: nextMult,
      reason:
        avgPressureResidual > 0
          ? `Tekanan simulasi rata-rata ${avgPressureResidual.toFixed(1)} m lebih tinggi dari sensor → naikkan faktor demand.`
          : `Tekanan simulasi rata-rata ${Math.abs(avgPressureResidual).toFixed(1)} m lebih rendah dari sensor → turunkan faktor demand.`,
      status: 'pending',
    });
  }

  for (const row of comparisons) {
    if (Math.abs(row.residual) < 0.8) continue;

    if (row.assetKind === 'link') {
      const link = network.links[row.assetId];
      if (link?.type === 'pipe' && !seenPipes.has(link.id)) {
        seenPipes.add(link.id);
        const stepC = row.residual > 0 ? -10 : 10;
        const nextC = Math.max(70, Math.min(155, Math.round(link.roughness + stepC)));
        if (nextC !== link.roughness) {
          suggestions.push({
            id: `cal_pipe_${link.id}`,
            assetKind: 'pipe',
            assetId: link.id,
            parameter: 'roughness',
            label: `Pipa ${link.id} (Kekasaran C)`,
            currentValue: link.roughness,
            suggestedValue: nextC,
            reason: `Selisih debit ${row.residual > 0 ? '+' : ''}${row.residual.toFixed(2)} pada ${link.id}.`,
            status: 'pending',
          });
        }
      }
    } else {
      const incidentPipes = Object.values(network.links)
        .filter(
          (l): l is PipeLink =>
            l.type === 'pipe' && (l.fromNode === row.assetId || l.toNode === row.assetId)
        )
        .sort((a, b) => b.diameter - a.diameter);

      const targetPipe = incidentPipes[0];
      if (targetPipe && !seenPipes.has(targetPipe.id)) {
        seenPipes.add(targetPipe.id);
        const deltaC =
          row.residual > 0
            ? -Math.min(20, Math.max(5, Math.round(row.residual * 2)))
            : Math.min(20, Math.max(5, Math.round(Math.abs(row.residual) * 2)));
        const nextC = Math.max(70, Math.min(155, Math.round(targetPipe.roughness + deltaC)));
        if (nextC !== targetPipe.roughness) {
          suggestions.push({
            id: `cal_node_pipe_${targetPipe.id}`,
            assetKind: 'pipe',
            assetId: targetPipe.id,
            parameter: 'roughness',
            label: `Pipa ${targetPipe.id} (dekat ${row.assetId})`,
            currentValue: targetPipe.roughness,
            suggestedValue: nextC,
            reason: `Selisih tekanan ${row.residual > 0 ? '+' : ''}${row.residual.toFixed(2)} m pada ${row.assetId}.`,
            status: 'pending',
          });
        }
      }
    }
  }

  return {
    comparisons,
    mae,
    rmse,
    correlationR2,
    suggestions,
  };
}
