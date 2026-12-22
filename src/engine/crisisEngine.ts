import {
  HydraulicNetwork,
  NetworkLink,
  NetworkNode,
  PipeStatus,
  ScenarioRecord,
  SimulationResult,
} from './types';
import { getUnitConversion } from './units';
import { exportToInp } from './inpExporter';

export type CrisisScenarioKind = 'main_break' | 'pump_outage' | 'fire_flow' | 'combined';
export type CrisisSeverity = 'aman' | 'waspada' | 'kritis';
export type MainBreakMode = 'closed' | 'emitter';

export interface CrisisScenarioSpec {
  id: string;
  kind: CrisisScenarioKind;
  rawPrompt?: string;
  titleId: string;
  titleEn: string;
  targetLinkId?: string;
  targetNodeId?: string;
  mainBreakMode?: MainBreakMode;
  emitterCoeff?: number;
  fireFlowLps?: number;
  peakMultiplier?: number;
  lowPressureThresholdM?: number;
}

export interface CrisisTankAlert {
  tankId: string;
  minSimLevel: number;
  minAllowedLevel: number;
  timeLabel: string;
}

export interface CrisisVelocitySpike {
  linkId: string;
  baselineVelocity: number;
  crisisVelocity: number;
  deltaVelocity: number;
}

export interface CrisisImpactMetrics {
  severity: CrisisSeverity;
  converged: boolean;
  error?: string;
  baselineMinPressure: number | null;
  crisisMinPressure: number | null;
  pressureDropM: number | null;
  limitingNodeId: string | null;
  negativePressureNodes: string[];
  lowPressureNodes: string[];
  isolatedNodeIds: string[];
  isolatedLinkIds: string[];
  affectedCustomerIds: string[];
  unservedDemand: number;
  maxVelocity: number;
  maxVelocityLinkId: string;
  velocitySpikes: CrisisVelocitySpike[];
  tankAlerts: CrisisTankAlert[];
  worstTimestepIndex: number;
  worstTimestepLabel: string;
  lowPressureThresholdM: number;
}

export interface CrisisMitigationAction {
  id: string;
  kind: 'open_bypass' | 'open_valve' | 'boost_pump';
  linkId: string;
  labelId: string;
  labelEn: string;
  detailId: string;
  detailEn: string;
}

export interface CrisisMitigationStep {
  order: number;
  phase: 'isolation' | 'reroute' | 'stabilize' | 'verify';
  titleId: string;
  titleEn: string;
  detailId: string;
  detailEn: string;
  assetIds: string[];
}

export interface CrisisMitigationPlan {
  isolationValveIds: string[];
  isolationLinkIds: string[];
  bypassActions: CrisisMitigationAction[];
  operatorSteps: CrisisMitigationStep[];
}

export interface CrisisMitigationTestResult {
  action: CrisisMitigationAction;
  converged: boolean;
  beforeMinPressure: number | null;
  afterMinPressure: number | null;
  recoveryDeltaM: number | null;
  remainingNegativeCount: number;
  remainingLowCount: number;
  remainingIsolatedCount: number;
  error?: string;
}

export interface CrisisSimulationReport {
  spec: CrisisScenarioSpec;
  variantNetwork: HydraulicNetwork;
  baselineSim: SimulationResult | null;
  crisisSim: SimulationResult | null;
  impact: CrisisImpactMetrics;
  mitigation: CrisisMitigationPlan;
  computedAt: string;
}

function cloneNetworkSafe(net: HydraulicNetwork): HydraulicNetwork {
  const nodes: Record<string, NetworkNode> = {};
  for (const [id, n] of Object.entries(net.nodes)) {
    nodes[id] = {
      ...n,
      ...(n.type === 'junction' && n.demandCategories
        ? { demandCategories: n.demandCategories.map((c) => ({ ...c })) }
        : {}),
    };
  }
  const links: Record<string, NetworkLink> = {};
  for (const [id, l] of Object.entries(net.links)) {
    links[id] = {
      ...l,
      vertices: Array.isArray(l.vertices) ? l.vertices.map((v) => ({ ...v })) : [],
    };
  }
  return {
    ...net,
    nodes,
    links,
    options: { ...net.options },
    patterns: Object.fromEntries(
      Object.entries(net.patterns ?? {}).map(([k, p]) => [k, { ...p, multipliers: [...p.multipliers] }])
    ),
    curves: Object.fromEntries(
      Object.entries(net.curves ?? {}).map(([k, c]) => [k, { ...c, points: c.points.map((pt) => ({ ...pt })) }])
    ),
    controls: (net.controls ?? []).map((c) => ({ ...c })),
    customerPoints: net.customerPoints
      ? Object.fromEntries(Object.entries(net.customerPoints).map(([k, cp]) => [k, { ...cp }]))
      : undefined,
  };
}

function findMatchingAssetId(
  text: string,
  candidates: string[]
): string | undefined {
  if (!candidates.length) return undefined;
  const upper = text.toUpperCase();
  // Prefer longest IDs first so P-12 matches before P-1
  const sorted = [...candidates].sort((a, b) => b.length - a.length);
  for (const id of sorted) {
    const idUp = id.toUpperCase();
    const escaped = idUp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(?:^|[^A-Z0-9_-])${escaped}(?:$|[^A-Z0-9_-])`);
    if (re.test(upper)) return id;
  }
  return undefined;
}

function pickDefaultMainPipeId(net: HydraulicNetwork, sim: SimulationResult | null, tsIdx = 0): string | undefined {
  const ts = sim?.timesteps[tsIdx] ?? sim?.timesteps[0];
  let bestId: string | undefined;
  let bestScore = -1;
  for (const link of Object.values(net.links)) {
    if (link.type !== 'pipe' || link.enabled === false || link.status === 'Closed') continue;
    const flow = ts?.links[link.id] ? Math.abs(ts.links[link.id].flow) : 0;
    const score = flow > 0 ? flow * 1000 : link.diameter;
    if (score > bestScore) {
      bestScore = score;
      bestId = link.id;
    }
  }
  return bestId;
}

function pickDefaultPumpId(net: HydraulicNetwork, sim: SimulationResult | null, tsIdx = 0): string | undefined {
  const ts = sim?.timesteps[tsIdx] ?? sim?.timesteps[0];
  let bestId: string | undefined;
  let bestFlow = -1;
  for (const link of Object.values(net.links)) {
    if (link.type !== 'pump' || link.enabled === false || link.status === 'Closed') continue;
    const flow = ts?.links[link.id] ? Math.abs(ts.links[link.id].flow) : 0;
    if (flow > bestFlow) {
      bestFlow = flow;
      bestId = link.id;
    }
  }
  return bestId;
}

function pickDefaultCriticalJunctionId(
  net: HydraulicNetwork,
  sim: SimulationResult | null,
  tsIdx = 0
): string | undefined {
  const ts = sim?.timesteps[tsIdx] ?? sim?.timesteps[0];
  let bestId: string | undefined;
  let lowestP = Infinity;
  for (const node of Object.values(net.nodes)) {
    if (node.type !== 'junction' || node.enabled === false) continue;
    const p = ts?.nodes[node.id]?.pressure;
    if (typeof p === 'number' && Number.isFinite(p)) {
      if (p < lowestP) {
        lowestP = p;
        bestId = node.id;
      }
    } else if (!bestId) {
      bestId = node.id;
    }
  }
  return bestId;
}

/**
 * Deterministic natural-language parser turning Indonesian/English emergency requests
 * into validated CrisisScenarioSpec objects grounded strictly in real network asset IDs.
 */
export function parseCrisisIntent(
  prompt: string,
  network: HydraulicNetwork,
  baseSim: SimulationResult | null = null,
  timestepIndex = 0
): CrisisScenarioSpec {
  const q = prompt.trim();
  const pipeIds = Object.values(network.links)
    .filter((l) => l.type === 'pipe' && l.enabled !== false)
    .map((l) => l.id);
  const pumpIds = Object.values(network.links)
    .filter((l) => l.type === 'pump' && l.enabled !== false)
    .map((l) => l.id);
  const junctionIds = Object.values(network.nodes)
    .filter((n) => n.type === 'junction' && n.enabled !== false)
    .map((n) => n.id);

  const isPeak = /\b(jam\s*puncak|peak\s*hour|peak\s*demand|beban\s*puncak)\b/i.test(q);
  const multMatch = q.match(/(?:×|x|kali)\s*(\d+(?:[.,]\d+)?)/i);
  const peakMultiplier = multMatch
    ? Math.max(1.0, Math.min(3.0, Number(multMatch[1].replace(',', '.'))))
    : isPeak
      ? 1.35
      : 1.0;

  const isFire = /\b(fire\s*flow|kebakaran|hidran|hydrant|pemadam)\b/i.test(q);
  const isPump = /\b(pompa|pump)\b.*\b(mati|padam|gagal|rusak|off|outage|shutdown|trip|fail)\b|\b(pump\s*outage|pemadaman\s*pompa)\b/i.test(q);
  const isBreak = /\b(pecah|putus|burst|break|rupture|bocor|leak|emitt?er)\b/i.test(q);
  const useEmitter = /\b(bocor|leak|emitt?er|lubang|orifice)\b/i.test(q) && !/\b(putus|tutup|closed|isolasi)\b/i.test(q);

  const flowMatch = q.match(/(\d+(?:[.,]\d+)?)\s*(?:l\/s|lps|liter\/detik|liter\/dtk)/i);
  const fireFlowLps = flowMatch ? Math.max(1, Math.min(200, Number(flowMatch[1].replace(',', '.')))) : 20;

  const matchedPipe = findMatchingAssetId(q, pipeIds);
  const matchedPump = findMatchingAssetId(q, pumpIds);
  const matchedJunction = findMatchingAssetId(q, junctionIds);

  if (isFire && !isBreak && !isPump) {
    const targetNodeId = matchedJunction ?? pickDefaultCriticalJunctionId(network, baseSim, timestepIndex);
    return {
      id: `crisis-fire-${targetNodeId ?? 'node'}-${Date.now()}`,
      kind: 'fire_flow',
      rawPrompt: q,
      targetNodeId,
      fireFlowLps,
      peakMultiplier,
      lowPressureThresholdM: 10,
      titleId: `Uji Kebakaran ${targetNodeId ?? '-'} (+${fireFlowLps} l/s${peakMultiplier > 1 ? `, ×${peakMultiplier}` : ''})`,
      titleEn: `Fire Flow ${targetNodeId ?? '-'} (+${fireFlowLps} LPS${peakMultiplier > 1 ? `, ×${peakMultiplier}` : ''})`,
    };
  }

  if (isPump && !isBreak && !isFire) {
    const targetLinkId = matchedPump ?? pickDefaultPumpId(network, baseSim, timestepIndex);
    return {
      id: `crisis-pump-${targetLinkId ?? 'pump'}-${Date.now()}`,
      kind: 'pump_outage',
      rawPrompt: q,
      targetLinkId,
      peakMultiplier,
      lowPressureThresholdM: 10,
      titleId: `Pemadaman Pompa ${targetLinkId ?? '-'}${peakMultiplier > 1 ? ` (×${peakMultiplier})` : ''}`,
      titleEn: `Pump Outage ${targetLinkId ?? '-'}${peakMultiplier > 1 ? ` (×${peakMultiplier})` : ''}`,
    };
  }

  const targetLinkId = matchedPipe ?? pickDefaultMainPipeId(network, baseSim, timestepIndex);
  if (isBreak || matchedPipe) {
    return {
      id: `crisis-break-${targetLinkId ?? 'pipe'}-${Date.now()}`,
      kind: 'main_break',
      rawPrompt: q,
      targetLinkId,
      mainBreakMode: useEmitter ? 'emitter' : 'closed',
      emitterCoeff: useEmitter ? 1.5 : undefined,
      peakMultiplier,
      lowPressureThresholdM: 10,
      titleId: `${useEmitter ? 'Kebocoran Besar' : 'Pipa Pecah'} ${targetLinkId ?? '-'}${peakMultiplier > 1 ? ` (Puncak ×${peakMultiplier})` : ''}`,
      titleEn: `${useEmitter ? 'Major Leak' : 'Main Break'} ${targetLinkId ?? '-'}${peakMultiplier > 1 ? ` (Peak ×${peakMultiplier})` : ''}`,
    };
  }

  // Fallback combined stress: main break at highest-flow pipe + peak hour multiplier
  return {
    id: `crisis-combined-${targetLinkId ?? 'net'}-${Date.now()}`,
    kind: 'main_break',
    rawPrompt: q,
    targetLinkId,
    mainBreakMode: 'closed',
    peakMultiplier: Math.max(1.35, peakMultiplier),
    lowPressureThresholdM: 10,
    titleId: `Pipa Utama Pecah ${targetLinkId ?? '-'} (Puncak ×${Math.max(1.35, peakMultiplier)})`,
    titleEn: `Main Break ${targetLinkId ?? '-'} (Peak ×${Math.max(1.35, peakMultiplier)})`,
  };
}

/**
 * Applies a CrisisScenarioSpec onto an isolated clone of the HydraulicNetwork.
 * Never mutates the source network.
 */
export function buildCrisisVariantNetwork(
  baseNetwork: HydraulicNetwork,
  spec: CrisisScenarioSpec
): HydraulicNetwork {
  const variant = cloneNetworkSafe(baseNetwork);
  const conv = getUnitConversion(variant.options.flowUnits, variant.options.specificGravity);

  if (spec.peakMultiplier && Number.isFinite(spec.peakMultiplier) && spec.peakMultiplier > 1) {
    const baseMult =
      Number.isFinite(variant.options.demandMultiplier) && variant.options.demandMultiplier > 0
        ? variant.options.demandMultiplier
        : 1;
    variant.options.demandMultiplier = Number((baseMult * spec.peakMultiplier).toFixed(3));
  }

  if (spec.kind === 'main_break' || spec.kind === 'combined') {
    const pipe = spec.targetLinkId ? variant.links[spec.targetLinkId] : undefined;
    if (pipe && pipe.type === 'pipe') {
      if (spec.mainBreakMode === 'emitter') {
        // Model major rupture as an orifice emitter on the downstream node without breaking connectivity
        const targetNode = variant.nodes[pipe.toNode];
        if (targetNode && targetNode.type === 'junction') {
          const coeff = spec.emitterCoeff ?? 1.5;
          targetNode.emitterCoeff = Math.max(targetNode.emitterCoeff ?? 0, coeff);
        }
      } else {
        pipe.status = 'Closed' as PipeStatus;
      }
    }
  }

  if (spec.kind === 'pump_outage' || spec.kind === 'combined') {
    const pump = spec.targetLinkId ? variant.links[spec.targetLinkId] : undefined;
    if (pump && pump.type === 'pump') {
      pump.status = 'Closed';
      pump.speed = 0;
    }
  }

  if (spec.kind === 'fire_flow' || spec.kind === 'combined') {
    const node = spec.targetNodeId ? variant.nodes[spec.targetNodeId] : undefined;
    if (node && node.type === 'junction') {
      const lps = spec.fireFlowLps ?? 20;
      const addDemand = conv.flowToM3s > 0 ? (lps * 0.001) / conv.flowToM3s : lps;
      node.baseDemand = Number((node.baseDemand + addDemand).toFixed(3));
    }
  }

  return variant;
}

/**
 * Finds nodes and links disconnected from all active reservoirs/tanks given currently open links.
 */
export function findIsolatedSubgraph(network: HydraulicNetwork): {
  isolatedNodeIds: string[];
  isolatedLinkIds: string[];
} {
  const adjacency = new Map<string, Array<{ neighbor: string; linkId: string }>>();
  for (const id of Object.keys(network.nodes)) {
    adjacency.set(id, []);
  }
  for (const link of Object.values(network.links)) {
    if (link.enabled === false || link.status === 'Closed') continue;
    if (!network.nodes[link.fromNode] || !network.nodes[link.toNode]) continue;
    adjacency.get(link.fromNode)?.push({ neighbor: link.toNode, linkId: link.id });
    adjacency.get(link.toNode)?.push({ neighbor: link.fromNode, linkId: link.id });
  }

  const visited = new Set<string>();
  const queue: string[] = [];
  for (const node of Object.values(network.nodes)) {
    if (node.enabled === false) continue;
    if (node.type === 'reservoir' || node.type === 'tank') {
      visited.add(node.id);
      queue.push(node.id);
    }
  }

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const edges = adjacency.get(curr) ?? [];
    for (const edge of edges) {
      if (network.nodes[edge.neighbor]?.enabled === false) continue;
      if (!visited.has(edge.neighbor)) {
        visited.add(edge.neighbor);
        queue.push(edge.neighbor);
      }
    }
  }

  const isolatedNodeIds: string[] = [];
  for (const node of Object.values(network.nodes)) {
    if (node.enabled === false) continue;
    if (node.type === 'junction' && !visited.has(node.id)) {
      isolatedNodeIds.push(node.id);
    }
  }

  const isoSet = new Set(isolatedNodeIds);
  const isolatedLinkIds: string[] = [];
  for (const link of Object.values(network.links)) {
    if (link.enabled === false) continue;
    if (isoSet.has(link.fromNode) && isoSet.has(link.toNode)) {
      isolatedLinkIds.push(link.id);
    }
  }

  return { isolatedNodeIds, isolatedLinkIds };
}

/**
 * Extracts quantitative crisis impact metrics comparing crisisSim vs baselineSim.
 */
export function analyzeCrisisImpact(
  baseNetwork: HydraulicNetwork,
  variantNetwork: HydraulicNetwork,
  spec: CrisisScenarioSpec,
  baselineSim: SimulationResult | null,
  crisisSim: SimulationResult | null,
  error?: string
): CrisisImpactMetrics {
  const conv = getUnitConversion(baseNetwork.options.flowUnits, baseNetwork.options.specificGravity);
  const pressureToM = conv.pressurePerM > 0 ? 1 / conv.pressurePerM : 1;
  const thresholdM = spec.lowPressureThresholdM ?? 10;

  const { isolatedNodeIds, isolatedLinkIds } = findIsolatedSubgraph(variantNetwork);
  const isoNodeSet = new Set(isolatedNodeIds);
  const isoLinkSet = new Set(isolatedLinkIds);

  const baselineMinPressure = baselineSim ? baselineSim.summary.minPressure * pressureToM : null;

  if (!crisisSim || crisisSim.timesteps.length === 0) {
    const affectedCustomerIds = Object.values(baseNetwork.customerPoints ?? {})
      .filter((cp) => (cp.allocatedNodeId && isoNodeSet.has(cp.allocatedNodeId)) || (cp.allocatedPipeId && isoLinkSet.has(cp.allocatedPipeId)))
      .map((cp) => cp.id);
    const unservedDemand = isolatedNodeIds.reduce((sum, id) => {
      const n = baseNetwork.nodes[id];
      return sum + (n && n.type === 'junction' ? n.baseDemand : 0);
    }, 0);
    return {
      severity: 'kritis',
      converged: false,
      error: error ?? 'Simulasi krisis gagal konvergen.',
      baselineMinPressure,
      crisisMinPressure: null,
      pressureDropM: null,
      limitingNodeId: isolatedNodeIds[0] ?? null,
      negativePressureNodes: [],
      lowPressureNodes: [],
      isolatedNodeIds,
      isolatedLinkIds,
      affectedCustomerIds,
      unservedDemand: Number(unservedDemand.toFixed(3)),
      maxVelocity: 0,
      maxVelocityLinkId: '',
      velocitySpikes: [],
      tankAlerts: [],
      worstTimestepIndex: 0,
      worstTimestepLabel: '00:00',
      lowPressureThresholdM: thresholdM,
    };
  }

  let worstIdx = 0;
  let worstMinPM = Infinity;
  let limitingNodeId: string | null = null;
  const negSet = new Set<string>();
  const lowSet = new Set<string>();
  const tankAlerts: CrisisTankAlert[] = [];
  const tankMinSeen = new Map<string, { level: number; timeLabel: string }>();

  crisisSim.timesteps.forEach((ts, idx) => {
    for (const [id, nr] of Object.entries(ts.nodes)) {
      const node = variantNetwork.nodes[id];
      if (!node || node.enabled === false) continue;
      if (node.type === 'junction') {
        const pM = nr.pressure * pressureToM;
        const isIsolated = isoNodeSet.has(id);
        const isSingularity = !Number.isFinite(pM) || pM <= -1000;
        if (!isIsolated && !isSingularity && pM < worstMinPM) {
          worstMinPM = pM;
          worstIdx = idx;
          limitingNodeId = id;
        }
        if (isIsolated || isSingularity || pM < 0) negSet.add(id);
        else if (pM < thresholdM) lowSet.add(id);
      } else if (node.type === 'tank') {
        const level = nr.head - node.elevation;
        const prev = tankMinSeen.get(id);
        if (!prev || level < prev.level) {
          tankMinSeen.set(id, { level, timeLabel: ts.timeLabel });
        }
      }
    }
  });

  for (const [tankId, info] of tankMinSeen.entries()) {
    const tank = variantNetwork.nodes[tankId];
    if (tank && tank.type === 'tank' && info.level <= tank.minLevel + 0.35) {
      tankAlerts.push({
        tankId,
        minSimLevel: Number(info.level.toFixed(2)),
        minAllowedLevel: tank.minLevel,
        timeLabel: info.timeLabel,
      });
    }
  }

  const worstTs = crisisSim.timesteps[worstIdx] ?? crisisSim.timesteps[0];
  const baseTs =
    baselineSim?.timesteps[Math.min(worstIdx, Math.max(0, (baselineSim?.timesteps.length ?? 1) - 1))] ??
    baselineSim?.timesteps[0];

  const velocitySpikes: CrisisVelocitySpike[] = [];
  for (const [linkId, lr] of Object.entries(worstTs.links)) {
    const bVel = baseTs?.links[linkId]?.velocity ?? 0;
    const cVel = lr.velocity;
    const delta = cVel - bVel;
    if (cVel >= 1.5 && delta >= 0.4) {
      velocitySpikes.push({
        linkId,
        baselineVelocity: Number(bVel.toFixed(2)),
        crisisVelocity: Number(cVel.toFixed(2)),
        deltaVelocity: Number(delta.toFixed(2)),
      });
    }
  }
  velocitySpikes.sort((a, b) => b.deltaVelocity - a.deltaVelocity);

  const negativePressureNodes = [...negSet];
  const lowPressureNodes = [...lowSet].filter((id) => !negSet.has(id));
  const stressedNodes = new Set([...isolatedNodeIds, ...negativePressureNodes, ...lowPressureNodes]);

  const affectedCustomerIds = Object.values(baseNetwork.customerPoints ?? {})
    .filter((cp) => {
      if (cp.allocatedNodeId && stressedNodes.has(cp.allocatedNodeId)) return true;
      if (cp.allocatedPipeId && isoLinkSet.has(cp.allocatedPipeId)) return true;
      return false;
    })
    .map((cp) => cp.id);

  let unservedDemand = 0;
  for (const id of new Set([...isolatedNodeIds, ...negativePressureNodes])) {
    const n = baseNetwork.nodes[id];
    if (n && n.type === 'junction') {
      unservedDemand += n.baseDemand;
    }
  }

  const crisisMinPressure = Number.isFinite(worstMinPM) ? Number(worstMinPM.toFixed(2)) : null;
  const pressureDropM =
    baselineMinPressure !== null && crisisMinPressure !== null
      ? Number((baselineMinPressure - crisisMinPressure).toFixed(2))
      : null;

  const severity: CrisisSeverity =
    !crisisSim.summary.convergedAllSteps ||
    negativePressureNodes.length > 0 ||
    isolatedNodeIds.length > 0 ||
    (crisisMinPressure !== null && crisisMinPressure < 5)
      ? 'kritis'
      : lowPressureNodes.length > 0 || tankAlerts.length > 0 || (crisisMinPressure !== null && crisisMinPressure < thresholdM)
        ? 'waspada'
        : 'aman';

  return {
    severity,
    converged: crisisSim.summary.convergedAllSteps,
    baselineMinPressure: baselineMinPressure !== null ? Number(baselineMinPressure.toFixed(2)) : null,
    crisisMinPressure,
    pressureDropM,
    limitingNodeId,
    negativePressureNodes,
    lowPressureNodes,
    isolatedNodeIds,
    isolatedLinkIds,
    affectedCustomerIds,
    unservedDemand: Number(unservedDemand.toFixed(3)),
    maxVelocity: Number(crisisSim.summary.maxVelocity.toFixed(2)),
    maxVelocityLinkId: crisisSim.summary.maxVelocityLinkId,
    velocitySpikes: velocitySpikes.slice(0, 5),
    tankAlerts,
    worstTimestepIndex: worstIdx,
    worstTimestepLabel: worstTs.timeLabel,
    lowPressureThresholdM: thresholdM,
  };
}

/**
 * Produces deterministic, topology-grounded operational mitigation steps and
 * testable sandbox bypass/valve actions with zero hallucinated asset IDs.
 */
export function generateMitigationPlan(
  baseNetwork: HydraulicNetwork,
  spec: CrisisScenarioSpec,
  impact: CrisisImpactMetrics
): CrisisMitigationPlan {
  const isolationValveIds: string[] = [];
  const isolationLinkIds: string[] = [];
  const bypassActions: CrisisMitigationAction[] = [];
  const operatorSteps: CrisisMitigationStep[] = [];
  let stepOrder = 1;

  const stressedNodeSet = new Set([
    ...impact.isolatedNodeIds,
    ...impact.negativePressureNodes,
    ...impact.lowPressureNodes,
  ]);

  if (spec.kind === 'main_break' && spec.targetLinkId) {
    const burst = baseNetwork.links[spec.targetLinkId];
    if (burst) {
      const endpoints = new Set([burst.fromNode, burst.toNode]);
      for (const link of Object.values(baseNetwork.links)) {
        if (link.id === burst.id || link.enabled === false) continue;
        if (endpoints.has(link.fromNode) || endpoints.has(link.toNode)) {
          if (link.type === 'valve') {
            isolationValveIds.push(link.id);
          } else if (link.type === 'pipe' && isolationLinkIds.length < 4) {
            isolationLinkIds.push(link.id);
          }
        }
      }
      const isoAssets = isolationValveIds.length > 0 ? isolationValveIds : [burst.id, ...isolationLinkIds.slice(0, 2)];
      operatorSteps.push({
        order: stepOrder++,
        phase: 'isolation',
        titleId: `Isolasi segmen pecah ${burst.id}`,
        titleEn: `Isolate burst segment ${burst.id}`,
        detailId:
          isolationValveIds.length > 0
            ? `Tutup katup isolasi terdekat (${isolationValveIds.join(', ')}) untuk menghentikan kehilangan air pada ${burst.id}.`
            : `Tutup sambungan di sekitar node ${burst.fromNode} dan ${burst.toNode} untuk mengisolasi pipa ${burst.id}.`,
        detailEn:
          isolationValveIds.length > 0
            ? `Close nearest isolation valves (${isolationValveIds.join(', ')}) to stop water loss on ${burst.id}.`
            : `Shut boundary connections near ${burst.fromNode} and ${burst.toNode} to isolate pipe ${burst.id}.`,
        assetIds: isoAssets,
      });
    }
  } else if (spec.kind === 'pump_outage' && spec.targetLinkId) {
    operatorSteps.push({
      order: stepOrder++,
      phase: 'isolation',
      titleId: `Konfirmasi trip pompa ${spec.targetLinkId}`,
      titleEn: `Confirm pump trip on ${spec.targetLinkId}`,
      detailId: `Periksa suplai daya/panel pompa ${spec.targetLinkId} dan pastikan check-valve mencegah aliran balik.`,
      detailEn: `Inspect power/panel for pump ${spec.targetLinkId} and verify check-valve prevents backflow.`,
      assetIds: [spec.targetLinkId],
    });
  } else if (spec.kind === 'fire_flow' && spec.targetNodeId) {
    operatorSteps.push({
      order: stepOrder++,
      phase: 'stabilize',
      titleId: `Prioritaskan suplai hidran di ${spec.targetNodeId}`,
      titleEn: `Prioritize hydrant supply at ${spec.targetNodeId}`,
      detailId: `Pertahankan bukaan penuh jalur utama menuju ${spec.targetNodeId} selama debit pemadaman +${spec.fireFlowLps ?? 20} l/s berlangsung.`,
      detailEn: `Keep primary feeders to ${spec.targetNodeId} fully open during the +${spec.fireFlowLps ?? 20} LPS fire demand.`,
      assetIds: [spec.targetNodeId],
    });
  }

  // Detect real closed links (bypass pipes, closed valves, standby pumps) that can restore pressure/supply
  for (const link of Object.values(baseNetwork.links)) {
    if (link.enabled === false || link.id === spec.targetLinkId) continue;
    if (link.status !== 'Closed') continue;
    const touchesStress =
      stressedNodeSet.has(link.fromNode) || stressedNodeSet.has(link.toNode);
    const isBackupPump = link.type === 'pump';
    if (!touchesStress && !isBackupPump && impact.severity === 'aman') continue;

    const kind =
      link.type === 'pump'
        ? 'boost_pump'
        : link.type === 'valve'
          ? 'open_valve'
          : 'open_bypass';
    bypassActions.push({
      id: `mit_${kind}_${link.id}`,
      kind,
      linkId: link.id,
      labelId:
        kind === 'boost_pump'
          ? `Aktifkan pompa cadangan ${link.id}`
          : kind === 'open_valve'
            ? `Buka katup bypass ${link.id}`
            : `Buka pipa bypass ${link.id}`,
      labelEn:
        kind === 'boost_pump'
          ? `Start backup pump ${link.id}`
          : kind === 'open_valve'
            ? `Open bypass valve ${link.id}`
            : `Open bypass pipe ${link.id}`,
      detailId: `Mengubah status ${link.id} (${link.fromNode} → ${link.toNode}) menjadi Open di sandbox.`,
      detailEn: `Sets ${link.id} (${link.fromNode} → ${link.toNode}) status to Open in sandbox.`,
    });
  }

  if (bypassActions.length > 0) {
    const top = bypassActions[0];
    operatorSteps.push({
      order: stepOrder++,
      phase: 'reroute',
      titleId: top.labelId,
      titleEn: top.labelEn,
      detailId: `Alihkan aliran melalui ${top.linkId} untuk memulihkan tekanan di zona terdampak (${impact.isolatedNodeIds.length} node terisolasi, ${impact.negativePressureNodes.length} negatif).`,
      detailEn: `Reroute supply through ${top.linkId} to restore pressure across affected zones (${impact.isolatedNodeIds.length} isolated, ${impact.negativePressureNodes.length} negative).`,
      assetIds: [top.linkId],
    });
  } else if (impact.isolatedNodeIds.length > 0) {
    operatorSteps.push({
      order: stepOrder++,
      phase: 'reroute',
      titleId: 'Suplai darurat tangki / koneksi silang',
      titleEn: 'Temporary tanker / cross-connection supply',
      detailId: `Tidak ada pipa/katup bypass tertutup yang tersedia untuk ${impact.isolatedNodeIds.slice(0, 5).join(', ')}. Siapkan mobil tangki atau evaluasi penambahan jalur looping baru.`,
      detailEn: `No closed bypass pipe or valve found for ${impact.isolatedNodeIds.slice(0, 5).join(', ')}. Dispatch mobile tankers or evaluate a new looped feeder.`,
      assetIds: impact.isolatedNodeIds.slice(0, 5),
    });
  }

  if (impact.tankAlerts.length > 0) {
    const tList = impact.tankAlerts.map((t) => `${t.tankId} (${t.minSimLevel} m)`).join(', ');
    operatorSteps.push({
      order: stepOrder++,
      phase: 'stabilize',
      titleId: 'Waspada pengosongan tangki',
      titleEn: 'Tank drawdown alert',
      detailId: `Level tangki mendekati batas minimum pada jam krisis: ${tList}. Jadwalkan pengisian ulang segera setelah suplai pulih.`,
      detailEn: `Tank level nears minimum during crisis window: ${tList}. Schedule refill immediately once supply recovers.`,
      assetIds: impact.tankAlerts.map((t) => t.tankId),
    });
  }

  if (impact.lowPressureNodes.length > 0 || impact.negativePressureNodes.length > 0) {
    const lowTargets = [...impact.negativePressureNodes, ...impact.lowPressureNodes].slice(0, 4);
    operatorSteps.push({
      order: stepOrder++,
      phase: 'verify',
      titleId: 'Pemantauan tekanan & pembilasan pasca-perbaikan',
      titleEn: 'Pressure monitoring & post-repair flushing',
      detailId: `Pantau tekanan aktual di titik kritis (${lowTargets.join(', ')}) dan lakukan pengurasan/klorinasi sebelum distribusi penuh untuk mencegah kontaminasi balik.`,
      detailEn: `Monitor field pressure at critical nodes (${lowTargets.join(', ')}) and flush/chlorinate before restoring full service to prevent backflow contamination.`,
      assetIds: lowTargets,
    });
  } else {
    operatorSteps.push({
      order: stepOrder++,
      phase: 'verify',
      titleId: 'Verifikasi lapangan & pengawasan normal',
      titleEn: 'Field verification & routine monitoring',
      detailId: `Seluruh junction tetap di atas ambang tekanan ${impact.lowPressureThresholdM} m selama skenario ini. Lanjutkan pemantauan tekanan titik kritis.`,
      detailEn: `All junctions remain above the ${impact.lowPressureThresholdM} m pressure threshold. Continue routine monitoring at critical nodes.`,
      assetIds: impact.limitingNodeId ? [impact.limitingNodeId] : [],
    });
  }

  return {
    isolationValveIds,
    isolationLinkIds,
    bypassActions: bypassActions.slice(0, 4),
    operatorSteps,
  };
}

/**
 * Runs a crisis simulation strictly inside a cloned sandbox network using the provided runner
 * (typically EPANET 2.2 WASM worker sandbox). Never mutates the base network.
 */
export async function runCrisisScenarioAsync(
  baseNetwork: HydraulicNetwork,
  spec: CrisisScenarioSpec,
  baselineSim: SimulationResult | null,
  runSim: (net: HydraulicNetwork) => Promise<SimulationResult>
): Promise<CrisisSimulationReport> {
  const variantNetwork = buildCrisisVariantNetwork(baseNetwork, spec);
  let resolvedBaseline = baselineSim;
  if (!resolvedBaseline) {
    try {
      resolvedBaseline = await runSim(cloneNetworkSafe(baseNetwork));
    } catch {
      resolvedBaseline = null;
    }
  }

  let crisisSim: SimulationResult | null = null;
  let errorMsg: string | undefined;
  try {
    crisisSim = await runSim(variantNetwork);
  } catch (err) {
    errorMsg = err instanceof Error ? err.message : 'Gagal menjalankan simulasi sandbox.';
  }

  const impact = analyzeCrisisImpact(
    baseNetwork,
    variantNetwork,
    spec,
    resolvedBaseline,
    crisisSim,
    errorMsg
  );
  const mitigation = generateMitigationPlan(baseNetwork, spec, impact);

  return {
    spec,
    variantNetwork,
    baselineSim: resolvedBaseline,
    crisisSim,
    impact,
    mitigation,
    computedAt: new Date().toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
  };
}

/**
 * Tests a mitigation action (open bypass pipe/valve or start standby pump) on top of
 * the crisis variant inside the sandbox and computes exact before/after recovery delta.
 */
export async function testCrisisMitigationAsync(
  report: CrisisSimulationReport,
  action: CrisisMitigationAction,
  runSim: (net: HydraulicNetwork) => Promise<SimulationResult>
): Promise<CrisisMitigationTestResult> {
  const mitigated = cloneNetworkSafe(report.variantNetwork);
  const target = mitigated.links[action.linkId];
  if (target) {
    target.status = 'Open' as PipeStatus;
    if (target.type === 'pump') {
      target.speed = 1;
    }
  }
  try {
    const sim = await runSim(mitigated);
    const impactAfter = analyzeCrisisImpact(
      report.variantNetwork,
      mitigated,
      report.spec,
      report.baselineSim,
      sim
    );
    const beforeMin = report.impact.crisisMinPressure;
    const afterMin = impactAfter.crisisMinPressure;
    return {
      action,
      converged: sim.summary.convergedAllSteps,
      beforeMinPressure: beforeMin,
      afterMinPressure: afterMin,
      recoveryDeltaM:
        beforeMin !== null && afterMin !== null
          ? Number((afterMin - beforeMin).toFixed(2))
          : null,
      remainingNegativeCount: impactAfter.negativePressureNodes.length,
      remainingLowCount: impactAfter.lowPressureNodes.length,
      remainingIsolatedCount: impactAfter.isolatedNodeIds.length,
    };
  } catch (err) {
    return {
      action,
      converged: false,
      beforeMinPressure: report.impact.crisisMinPressure,
      afterMinPressure: null,
      recoveryDeltaM: null,
      remainingNegativeCount: report.impact.negativePressureNodes.length,
      remainingLowCount: report.impact.lowPressureNodes.length,
      remainingIsolatedCount: report.impact.isolatedNodeIds.length,
      error: err instanceof Error ? err.message : 'Mitigation sandbox failed',
    };
  }
}

export function buildScenarioRecordFromCrisis(
  report: CrisisSimulationReport,
  lang: 'id' | 'en'
): ScenarioRecord {
  const title = lang === 'en' ? report.spec.titleEn : report.spec.titleId;
  const note =
    lang === 'en'
      ? `AI Crisis sandbox (${report.impact.severity.toUpperCase()}): minP=${report.impact.crisisMinPressure ?? 'N/A'} m, isolated=${report.impact.isolatedNodeIds.length}, affectedSR=${report.impact.affectedCustomerIds.length}.`
      : `Sandbox Darurat AI (${report.impact.severity.toUpperCase()}): Pmin=${report.impact.crisisMinPressure ?? 'N/A'} m, terisolasi=${report.impact.isolatedNodeIds.length}, SR terdampak=${report.impact.affectedCustomerIds.length}.`;
  return {
    id: `scn_crisis_${Date.now()}`,
    name: title,
    notes: note,
    demandMultiplier: report.variantNetwork.options.demandMultiplier,
    inpContent: exportToInp(report.variantNetwork),
    createdAt: new Date().toISOString(),
    summary: report.crisisSim?.summary,
  };
}
