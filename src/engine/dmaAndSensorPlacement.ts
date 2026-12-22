import {
  HydraulicNetwork,
  LatLngPoint,
  NetworkLink,
  NetworkNode,
  SimulationResult,
  ZonePolygon,
} from './types';
import { getUnitConversion } from './units';
import { ZONE_PALETTES } from './zoneImporters';

export type DmaPartitionMode = 'auto-sector' | 'existing-tags';

export interface DmaAnalysisOptions {
  mode: DmaPartitionMode;
  targetDmaCount: number;
  sensorCount: number;
  coverageRadiusM?: number;
}

export interface DmaZoneSummary {
  dmaId: string;
  color: string;
  nodeIds: string[];
  junctionCount: number;
  sourceCount: number;
  pipeCount: number;
  totalLengthKm: number;
  totalDemandLps: number;
  avgPressureM: number;
  minPressureM: number;
  maxPressureM: number;
  elevationSpanM: number;
  inletMeterLinks: string[];
  boundaryValveLinks: string[];
  centroid: LatLngPoint | null;
  hasDirectSource: boolean;
  isIsolationRisk: boolean;
}

export type BoundaryLinkRole = 'inlet-meter' | 'boundary-valve' | 'existing-valve';

export interface BoundaryLinkCandidate {
  linkId: string;
  linkType: NetworkLink['type'];
  fromNode: string;
  toNode: string;
  fromDma: string;
  toDma: string;
  diameterMm: number;
  avgAbsFlowLps: number;
  maxAbsFlowLps: number;
  role: BoundaryLinkRole;
  reason: string;
}

export interface SensorPlacementRecommendation {
  rank: number;
  nodeId: string;
  dmaId: string;
  lat: number;
  lng: number;
  elevationM: number;
  minPressureM: number;
  maxPressureM: number;
  pressureSwingM: number;
  degree: number;
  score: number;
  marginalCoveragePct: number;
  cumulativeCoveragePct: number;
  coveredNodeCount: number;
  rationale: 'critical-pressure' | 'dma-coverage' | 'network-hub' | 'high-swing' | 'spatial-fill';
}

export interface DmaAndSensorReport {
  mode: DmaPartitionMode;
  effectiveDmaCount: number;
  coverageRadiusM: number;
  nodeToDma: Record<string, string>;
  zones: DmaZoneSummary[];
  boundaryLinks: BoundaryLinkCandidate[];
  inletMeters: BoundaryLinkCandidate[];
  boundaryValves: BoundaryLinkCandidate[];
  sensors: SensorPlacementRecommendation[];
  totalJunctions: number;
  coveredJunctions: number;
  coveragePct: number;
  networkSpanM: number;
  usedExistingTags: boolean;
}

const DEFAULT_COLORS = ZONE_PALETTES['ocean-emerald'].colors;

function haversineDistanceM(a: LatLngPoint, b: LatLngPoint): number {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function estimateLinkLengthM(link: NetworkLink, nodes: Record<string, NetworkNode>): number {
  if (link.type === 'pipe' && Number.isFinite(link.length) && link.length > 0) {
    return link.length;
  }
  const n1 = nodes[link.fromNode];
  const n2 = nodes[link.toNode];
  if (!n1 || !n2) return 0;
  return haversineDistanceM(n1, n2);
}

function nodeDistanceM(a: NetworkNode, b: NetworkNode): number {
  const d = haversineDistanceM(a, b);
  if (Number.isFinite(d) && d > 0) return d;
  return Math.hypot(a.lng - b.lng, a.lat - b.lat);
}

function computeNetworkSpanM(nodes: NetworkNode[]): number {
  if (nodes.length < 2) return 0;
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;
  for (const n of nodes) {
    if (!Number.isFinite(n.lat) || !Number.isFinite(n.lng)) continue;
    if (n.lat < minLat) minLat = n.lat;
    if (n.lat > maxLat) maxLat = n.lat;
    if (n.lng < minLng) minLng = n.lng;
    if (n.lng > maxLng) maxLng = n.lng;
  }
  if (!Number.isFinite(minLat)) return 0;
  return haversineDistanceM({ lat: minLat, lng: minLng }, { lat: maxLat, lng: maxLng });
}

function buildAdjacency(
  nodes: Record<string, NetworkNode>,
  links: Record<string, NetworkLink>
): Map<string, Array<{ neighborId: string; link: NetworkLink; weight: number }>> {
  const adj = new Map<string, Array<{ neighborId: string; link: NetworkLink; weight: number }>>();
  for (const id of Object.keys(nodes)) {
    if (nodes[id].enabled === false) continue;
    adj.set(id, []);
  }
  for (const link of Object.values(links)) {
    if (link.enabled === false) continue;
    const fromNode = nodes[link.fromNode];
    const toNode = nodes[link.toNode];
    if (!fromNode || !toNode || fromNode.enabled === false || toNode.enabled === false) continue;
    const len = Math.max(1, estimateLinkLengthM(link, nodes));
    adj.get(link.fromNode)?.push({ neighborId: link.toNode, link, weight: len });
    adj.get(link.toNode)?.push({ neighborId: link.fromNode, link, weight: len });
  }
  return adj;
}

function getJunctionDemandLps(node: NetworkNode, flowToLps: number): number {
  if (node.type !== 'junction') return 0;
  const categories = node.demandCategories;
  if (categories && categories.length > 0) {
    const sum = categories.reduce((acc, c) => acc + (Number.isFinite(c.baseDemand) ? c.baseDemand : 0), 0);
    return Math.max(0, sum * flowToLps);
  }
  return Math.max(0, (Number.isFinite(node.baseDemand) ? node.baseDemand : 0) * flowToLps);
}

/**
 * Deterministic k-sector balanced graph partitioning using farthest-point seeding
 * on active junctions followed by demand-weighted multi-source expansion.
 */
function partitionNodesIntoDmas(
  network: HydraulicNetwork,
  targetCount: number,
  flowToLps: number
): { nodeToDma: Record<string, string>; dmaIds: string[] } {
  const activeNodes = Object.values(network.nodes)
    .filter((n) => n.enabled !== false)
    .sort((a, b) => a.id.localeCompare(b.id));
  const junctions = activeNodes.filter((n) => n.type === 'junction');
  const pool = junctions.length > 0 ? junctions : activeNodes;

  if (pool.length === 0) {
    return { nodeToDma: {}, dmaIds: [] };
  }

  const k = Math.max(1, Math.min(8, Math.floor(targetCount), pool.length));
  if (k === 1) {
    const nodeToDma: Record<string, string> = {};
    for (const n of activeNodes) nodeToDma[n.id] = 'DMA-01';
    return { nodeToDma, dmaIds: ['DMA-01'] };
  }

  const adj = buildAdjacency(network.nodes, network.links);

  // Choose first seed as the junction farthest from centroid (or lexicographically first tie-break)
  const meanLat = pool.reduce((s, n) => s + n.lat, 0) / pool.length;
  const meanLng = pool.reduce((s, n) => s + n.lng, 0) / pool.length;
  let firstSeed = pool[0];
  let bestCentroidDist = -1;
  for (const n of pool) {
    const d = haversineDistanceM(n, { lat: meanLat, lng: meanLng });
    if (d > bestCentroidDist) {
      bestCentroidDist = d;
      firstSeed = n;
    }
  }

  // Farthest-point seeding to spread DMA centers cleanly across the network
  const seeds: NetworkNode[] = [firstSeed];
  while (seeds.length < k) {
    let bestNode: NetworkNode | null = null;
    let bestMinDist = -1;
    for (const n of pool) {
      if (seeds.some((s) => s.id === n.id)) continue;
      let minDist = Infinity;
      for (const s of seeds) {
        const d = nodeDistanceM(n, s);
        if (d < minDist) minDist = d;
      }
      if (minDist > bestMinDist) {
        bestMinDist = minDist;
        bestNode = n;
      }
    }
    if (!bestNode) break;
    seeds.push(bestNode);
  }

  const dmaIds = seeds.map((_, idx) => `DMA-${String(idx + 1).padStart(2, '0')}`);
  const nodeToDma: Record<string, string> = {};
  const dmaDemand = new Map<string, number>();
  const dmaCount = new Map<string, number>();

  seeds.forEach((s, idx) => {
    const dmaId = dmaIds[idx];
    nodeToDma[s.id] = dmaId;
    dmaDemand.set(dmaId, getJunctionDemandLps(s, flowToLps));
    dmaCount.set(dmaId, 1);
  });

  // Balanced multi-source expansion over network graph
  const totalDemand = pool.reduce((s, n) => s + getJunctionDemandLps(n, flowToLps), 0);
  const targetDemandPerDma = totalDemand > 0 ? totalDemand / dmaIds.length : 1;
  const targetNodesPerDma = pool.length / dmaIds.length;

  const assigned = new Set<string>(seeds.map((s) => s.id));
  while (assigned.size < pool.length) {
    let chosenNodeId: string | null = null;
    let chosenDmaId: string | null = null;
    let bestScore = Infinity;

    for (const candidate of pool) {
      if (assigned.has(candidate.id)) continue;
      const neighbors = adj.get(candidate.id) ?? [];
      for (const edge of neighbors) {
        const neighborDma = nodeToDma[edge.neighborId];
        if (!neighborDma) continue;
        // Skip closed links during expansion if open alternative exists
        const isClosedPipe =
          edge.link.type === 'pipe' && edge.link.status === 'Closed';
        const closedPenalty = isClosedPipe ? 5000 : 0;
        const sizeRatio = (dmaCount.get(neighborDma) ?? 0) / Math.max(1, targetNodesPerDma);
        const demRatio = (dmaDemand.get(neighborDma) ?? 0) / Math.max(0.01, targetDemandPerDma);
        const seedIdx = dmaIds.indexOf(neighborDma);
        const spatialDist = nodeDistanceM(candidate, seeds[seedIdx]);
        const balancePenalty = 1 + 0.55 * sizeRatio + 0.25 * demRatio;
        const score = (edge.weight * 0.4 + spatialDist * 0.6) * balancePenalty + closedPenalty;
        if (score < bestScore) {
          bestScore = score;
          chosenNodeId = candidate.id;
          chosenDmaId = neighborDma;
        }
      }
    }

    // Disconnected component fallback: assign to nearest seed spatially
    if (!chosenNodeId || !chosenDmaId) {
      const next = pool.find((n) => !assigned.has(n.id));
      if (!next) break;
      let nearestDma = dmaIds[0];
      let nearestDist = Infinity;
      seeds.forEach((s, idx) => {
        const d = nodeDistanceM(next, s);
        if (d < nearestDist) {
          nearestDist = d;
          nearestDma = dmaIds[idx];
        }
      });
      chosenNodeId = next.id;
      chosenDmaId = nearestDma;
    }

    nodeToDma[chosenNodeId] = chosenDmaId;
    assigned.add(chosenNodeId);
    const nodeObj = network.nodes[chosenNodeId];
    dmaDemand.set(chosenDmaId, (dmaDemand.get(chosenDmaId) ?? 0) + getJunctionDemandLps(nodeObj, flowToLps));
    dmaCount.set(chosenDmaId, (dmaCount.get(chosenDmaId) ?? 0) + 1);
  }

  // Assign non-junction source nodes (reservoirs/tanks) to their most connected/nearest DMA
  for (const n of activeNodes) {
    if (nodeToDma[n.id]) continue;
    const neighbors = adj.get(n.id) ?? [];
    const votes = new Map<string, number>();
    for (const e of neighbors) {
      const d = nodeToDma[e.neighborId];
      if (d) votes.set(d, (votes.get(d) ?? 0) + 1);
    }
    let bestDma: string | null = null;
    let bestVotes = -1;
    for (const [d, v] of votes.entries()) {
      if (v > bestVotes) {
        bestVotes = v;
        bestDma = d;
      }
    }
    if (!bestDma) {
      let nearestDist = Infinity;
      seeds.forEach((s, idx) => {
        const dist = nodeDistanceM(n, s);
        if (dist < nearestDist) {
          nearestDist = dist;
          bestDma = dmaIds[idx];
        }
      });
    }
    nodeToDma[n.id] = bestDma ?? dmaIds[0];
  }

  return { nodeToDma, dmaIds };
}

function resolveExistingTagPartition(
  network: HydraulicNetwork
): { nodeToDma: Record<string, string>; dmaIds: string[]; hasMultipleTags: boolean } {
  const activeNodes = Object.values(network.nodes)
    .filter((n) => n.enabled !== false)
    .sort((a, b) => a.id.localeCompare(b.id));
  const nodeToDma: Record<string, string> = {};
  const tagSet = new Set<string>();
  const untaggedNodes: NetworkNode[] = [];

  for (const n of activeNodes) {
    const raw = (n.tag || '').trim();
    if (raw.length > 0) {
      nodeToDma[n.id] = raw;
      tagSet.add(raw);
    } else {
      untaggedNodes.push(n);
    }
  }

  // Let untagged source nodes (reservoirs/tanks) inherit the majority tag of connected neighbors
  const adj = buildAdjacency(network.nodes, network.links);
  for (const n of untaggedNodes) {
    if (n.type === 'reservoir' || n.type === 'tank') {
      const votes = new Map<string, number>();
      for (const edge of adj.get(n.id) ?? []) {
        const neighborTag = nodeToDma[edge.neighborId];
        if (neighborTag) votes.set(neighborTag, (votes.get(neighborTag) ?? 0) + 1);
      }
      let bestTag: string | null = null;
      let bestVotes = -1;
      for (const [tag, v] of votes.entries()) {
        if (v > bestVotes) {
          bestVotes = v;
          bestTag = tag;
        }
      }
      if (bestTag) {
        nodeToDma[n.id] = bestTag;
        tagSet.add(bestTag);
        continue;
      }
    }
    nodeToDma[n.id] = 'DMA-Umum';
    tagSet.add('DMA-Umum');
  }

  const dmaIds = Array.from(tagSet).sort((a, b) => a.localeCompare(b));
  const namedNonDefault = dmaIds.filter((id) => id !== 'DMA-Umum');
  return {
    nodeToDma,
    dmaIds,
    hasMultipleTags: dmaIds.length >= 2 || namedNonDefault.length >= 1,
  };
}

function buildConvexHull(points: LatLngPoint[]): LatLngPoint[] {
  if (points.length <= 2) return points;
  const pts = [...points].sort((a, b) => (a.lng !== b.lng ? a.lng - b.lng : a.lat - b.lat));
  const cross = (o: LatLngPoint, a: LatLngPoint, b: LatLngPoint) =>
    (a.lng - o.lng) * (b.lat - o.lat) - (a.lat - o.lat) * (b.lng - o.lng);

  const lower: LatLngPoint[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: LatLngPoint[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  lower.pop();
  upper.pop();
  return [...lower, ...upper];
}

function padPolygon(points: LatLngPoint[], padM = 35): LatLngPoint[] {
  if (points.length === 0) return [];
  const cLat = points.reduce((s, p) => s + p.lat, 0) / points.length;
  const cLng = points.reduce((s, p) => s + p.lng, 0) / points.length;
  if (points.length < 3) {
    const dLat = padM / 111320;
    const dLng = padM / (111320 * Math.max(0.2, Math.cos((cLat * Math.PI) / 180)));
    return [
      { lat: cLat - dLat, lng: cLng - dLng },
      { lat: cLat - dLat, lng: cLng + dLng },
      { lat: cLat + dLat, lng: cLng + dLng },
      { lat: cLat + dLat, lng: cLng - dLng },
    ];
  }
  const hull = buildConvexHull(points);
  return hull.map((p) => {
    const dist = Math.max(1, haversineDistanceM({ lat: cLat, lng: cLng }, p));
    const factor = (dist + padM) / dist;
    return {
      lat: cLat + (p.lat - cLat) * factor,
      lng: cLng + (p.lng - cLng) * factor,
    };
  });
}

function computeNodePressureStats(
  nodeId: string,
  simResult: SimulationResult | null
): { min: number; max: number; avg: number; swing: number } {
  if (!simResult || simResult.timesteps.length === 0) {
    return { min: 0, max: 0, avg: 0, swing: 0 };
  }
  let min = Infinity;
  let max = -Infinity;
  let sum = 0;
  let count = 0;
  for (const ts of simResult.timesteps) {
    const nr = ts.nodes[nodeId];
    if (!nr || !Number.isFinite(nr.pressure)) continue;
    if (nr.pressure < min) min = nr.pressure;
    if (nr.pressure > max) max = nr.pressure;
    sum += nr.pressure;
    count++;
  }
  if (count === 0) return { min: 0, max: 0, avg: 0, swing: 0 };
  return { min, max, avg: sum / count, swing: Math.max(0, max - min) };
}

function computeLinkFlowStats(
  linkId: string,
  simResult: SimulationResult | null,
  flowToLps: number
): { avgAbsLps: number; maxAbsLps: number } {
  if (!simResult || simResult.timesteps.length === 0) {
    return { avgAbsLps: 0, maxAbsLps: 0 };
  }
  let sum = 0;
  let max = 0;
  let count = 0;
  for (const ts of simResult.timesteps) {
    const lr = ts.links[linkId];
    if (!lr || !Number.isFinite(lr.flow)) continue;
    const absFlow = Math.abs(lr.flow) * flowToLps;
    sum += absFlow;
    if (absFlow > max) max = absFlow;
    count++;
  }
  if (count === 0) return { avgAbsLps: 0, maxAbsLps: 0 };
  return { avgAbsLps: sum / count, maxAbsLps: max };
}

/**
 * Full deterministic analysis for DMA partitioning, boundary valve/inlet meter identification,
 * and greedy optimal pressure sensor placement.
 */
export function analyzeDmaAndSensorPlacement(
  network: HydraulicNetwork,
  simResult: SimulationResult | null,
  options: DmaAnalysisOptions
): DmaAndSensorReport {
  const conv = getUnitConversion(network.options.flowUnits);
  const flowToLps = conv.flowToM3s * 1000;

  const existingCheck = resolveExistingTagPartition(network);
  const usedExistingTags = options.mode === 'existing-tags' && existingCheck.hasMultipleTags;

  const partition = usedExistingTags
    ? { nodeToDma: existingCheck.nodeToDma, dmaIds: existingCheck.dmaIds }
    : partitionNodesIntoDmas(network, options.targetDmaCount, flowToLps);

  const { nodeToDma, dmaIds } = partition;
  const activeNodes = Object.values(network.nodes).filter((n) => n.enabled !== false);
  const activeJunctions = activeNodes
    .filter((n) => n.type === 'junction')
    .sort((a, b) => a.id.localeCompare(b.id));
  const activeLinks = Object.values(network.links)
    .filter((l) => l.enabled !== false && network.nodes[l.fromNode] && network.nodes[l.toNode])
    .sort((a, b) => a.id.localeCompare(b.id));

  const networkSpanM = computeNetworkSpanM(activeNodes);
  const defaultRadiusM = Math.max(80, networkSpanM * 0.28);
  const coverageRadiusM =
    options.coverageRadiusM && Number.isFinite(options.coverageRadiusM) && options.coverageRadiusM > 0
      ? options.coverageRadiusM
      : defaultRadiusM;

  // Degree map for hub centrality
  const degreeMap = new Map<string, number>();
  for (const n of activeNodes) degreeMap.set(n.id, 0);
  for (const l of activeLinks) {
    degreeMap.set(l.fromNode, (degreeMap.get(l.fromNode) ?? 0) + 1);
    degreeMap.set(l.toNode, (degreeMap.get(l.toNode) ?? 0) + 1);
  }

  // Raw boundary link detection
  const rawBoundary: BoundaryLinkCandidate[] = [];
  for (const link of activeLinks) {
    const fromDma = nodeToDma[link.fromNode];
    const toDma = nodeToDma[link.toNode];
    if (!fromDma || !toDma || fromDma === toDma) continue;
    const flowStats = computeLinkFlowStats(link.id, simResult, flowToLps);
    const diam = link.type === 'pipe' || link.type === 'valve' ? link.diameter : 0;
    rawBoundary.push({
      linkId: link.id,
      linkType: link.type,
      fromNode: link.fromNode,
      toNode: link.toNode,
      fromDma,
      toDma,
      diameterMm: diam,
      avgAbsFlowLps: flowStats.avgAbsLps,
      maxAbsFlowLps: flowStats.maxAbsLps,
      role: link.type === 'valve' ? 'existing-valve' : 'boundary-valve',
      reason:
        link.type === 'valve'
          ? 'Katup eksisting di perbatasan DMA'
          : 'Pipa lintas DMA — disarankan tutup katup batas',
    });
  }

  // Identify DMAs with direct reservoir/tank source
  const dmaHasSource = new Map<string, boolean>();
  for (const dmaId of dmaIds) dmaHasSource.set(dmaId, false);
  for (const n of activeNodes) {
    if (n.type === 'reservoir' || n.type === 'tank') {
      const d = nodeToDma[n.id];
      if (d) dmaHasSource.set(d, true);
    }
  }

  // Promote primary inlet feed for every DMA that has no direct source (highest flow/diameter link)
  const chosenInletIds = new Set<string>();
  const sortedBoundary = [...rawBoundary].sort(
    (a, b) =>
      b.maxAbsFlowLps - a.maxAbsFlowLps ||
      b.diameterMm - a.diameterMm ||
      a.linkId.localeCompare(b.linkId)
  );

  for (const dmaId of dmaIds) {
    if (dmaHasSource.get(dmaId)) continue;
    const touching = sortedBoundary.filter((b) => b.fromDma === dmaId || b.toDma === dmaId);
    if (touching.length > 0) {
      const primary = touching[0];
      chosenInletIds.add(primary.linkId);
    }
  }

  const boundaryLinks: BoundaryLinkCandidate[] = sortedBoundary.map((item) => {
    if (chosenInletIds.has(item.linkId)) {
      return {
        ...item,
        role: 'inlet-meter',
        reason: 'Jalur suplai utama DMA — pasang meter induk (bulk flow meter)',
      };
    }
    return item;
  });

  const inletMeters = boundaryLinks.filter((b) => b.role === 'inlet-meter');
  const boundaryValves = boundaryLinks.filter((b) => b.role !== 'inlet-meter');

  // Build per-DMA summary
  const zones: DmaZoneSummary[] = dmaIds.map((dmaId, idx) => {
    const memberNodes = activeNodes.filter((n) => nodeToDma[n.id] === dmaId);
    const memberJunctions = memberNodes.filter((n) => n.type === 'junction');
    const sourceCount = memberNodes.filter((n) => n.type === 'reservoir' || n.type === 'tank').length;
    const internalLinks = activeLinks.filter(
      (l) => nodeToDma[l.fromNode] === dmaId && nodeToDma[l.toNode] === dmaId
    );
    const totalLengthKm =
      internalLinks.reduce((s, l) => s + estimateLinkLengthM(l, network.nodes), 0) / 1000;
    const totalDemandLps = memberJunctions.reduce(
      (s, n) => s + getJunctionDemandLps(n, flowToLps),
      0
    );

    let minP = Infinity;
    let maxP = -Infinity;
    let sumP = 0;
    let countP = 0;
    let minElev = Infinity;
    let maxElev = -Infinity;

    for (const j of memberJunctions) {
      const st = computeNodePressureStats(j.id, simResult);
      if (simResult && simResult.timesteps.length > 0) {
        if (st.min < minP) minP = st.min;
        if (st.max > maxP) maxP = st.max;
        sumP += st.avg;
        countP++;
      }
      if (Number.isFinite(j.elevation)) {
        if (j.elevation < minElev) minElev = j.elevation;
        if (j.elevation > maxElev) maxElev = j.elevation;
      }
    }

    const centroid =
      memberNodes.length > 0
        ? {
            lat: memberNodes.reduce((s, n) => s + n.lat, 0) / memberNodes.length,
            lng: memberNodes.reduce((s, n) => s + n.lng, 0) / memberNodes.length,
          }
        : null;

    const myInlets = inletMeters
      .filter((b) => b.fromDma === dmaId || b.toDma === dmaId)
      .map((b) => b.linkId);
    const myValves = boundaryValves
      .filter((b) => b.fromDma === dmaId || b.toDma === dmaId)
      .map((b) => b.linkId);

    const hasDirectSource = sourceCount > 0;
    const isIsolationRisk = !hasDirectSource && myInlets.length === 0;

    return {
      dmaId,
      color: DEFAULT_COLORS[idx % DEFAULT_COLORS.length],
      nodeIds: memberNodes.map((n) => n.id),
      junctionCount: memberJunctions.length,
      sourceCount,
      pipeCount: internalLinks.length,
      totalLengthKm,
      totalDemandLps,
      avgPressureM: countP > 0 ? sumP / countP : 0,
      minPressureM: countP > 0 ? minP : 0,
      maxPressureM: countP > 0 ? maxP : 0,
      elevationSpanM: Number.isFinite(minElev) && Number.isFinite(maxElev) ? maxElev - minElev : 0,
      inletMeterLinks: myInlets,
      boundaryValveLinks: myValves,
      centroid,
      hasDirectSource,
      isIsolationRisk,
    };
  });

  // Greedy Optimal Pressure Sensor Placement
  const kSensors = Math.max(0, Math.min(12, Math.floor(options.sensorCount), activeJunctions.length));
  const pressureStatsMap = new Map<string, { min: number; max: number; avg: number; swing: number }>();
  let globalMinP = Infinity;
  let globalMaxP = -Infinity;
  let maxSwing = 0;
  let maxDegree = 1;

  for (const j of activeJunctions) {
    const st = computeNodePressureStats(j.id, simResult);
    pressureStatsMap.set(j.id, st);
    if (simResult && simResult.timesteps.length > 0) {
      if (st.min < globalMinP) globalMinP = st.min;
      if (st.max > globalMaxP) globalMaxP = st.max;
      if (st.swing > maxSwing) maxSwing = st.swing;
    }
    const deg = degreeMap.get(j.id) ?? 0;
    if (deg > maxDegree) maxDegree = deg;
  }

  const pRange = Number.isFinite(globalMinP) && Number.isFinite(globalMaxP)
    ? Math.max(1, globalMaxP - globalMinP)
    : 1;

  const selectedIds = new Set<string>();
  const coveredIds = new Set<string>();
  const monitoredDmas = new Set<string>();
  const sensors: SensorPlacementRecommendation[] = [];

  for (let rank = 1; rank <= kSensors; rank++) {
    let bestNode: NetworkNode | null = null;
    let bestScore = -Infinity;
    let bestNewCovered: string[] = [];
    let bestRationale: SensorPlacementRecommendation['rationale'] = 'spatial-fill';

    for (const j of activeJunctions) {
      if (selectedIds.has(j.id)) continue;
      const st = pressureStatsMap.get(j.id) ?? { min: 0, max: 0, avg: 0, swing: 0 };
      const deg = degreeMap.get(j.id) ?? 0;
      const dmaId = nodeToDma[j.id] ?? 'DMA-01';

      // Newly covered junctions within influence radius
      const newCovered: string[] = [];
      for (const other of activeJunctions) {
        if (coveredIds.has(other.id)) continue;
        if (nodeDistanceM(j, other) <= coverageRadiusM) {
          newCovered.push(other.id);
        }
      }

      const coverageGainRatio = newCovered.length / Math.max(1, activeJunctions.length);
      const dmaBonus = !monitoredDmas.has(dmaId) ? 0.35 : 0;
      const criticality =
        simResult && simResult.timesteps.length > 0
          ? Math.max(0, Math.min(1, (globalMaxP - st.min) / pRange))
          : 0.3;
      const swingScore = maxSwing > 0.1 ? st.swing / maxSwing : 0;
      const hubScore = deg / Math.max(1, maxDegree);

      const score =
        coverageGainRatio * 0.45 +
        dmaBonus +
        criticality * 0.25 +
        swingScore * 0.12 +
        hubScore * 0.18;

      if (score > bestScore) {
        bestScore = score;
        bestNode = j;
        bestNewCovered = newCovered;
        if (!monitoredDmas.has(dmaId) && dmaIds.length > 1) {
          bestRationale = 'dma-coverage';
        } else if (simResult && st.min <= globalMinP + pRange * 0.15) {
          bestRationale = 'critical-pressure';
        } else if (swingScore >= 0.7) {
          bestRationale = 'high-swing';
        } else if (hubScore >= 0.75) {
          bestRationale = 'network-hub';
        } else {
          bestRationale = 'spatial-fill';
        }
      }
    }

    if (!bestNode) break;
    selectedIds.add(bestNode.id);
    for (const id of bestNewCovered) coveredIds.add(id);
    const dmaId = nodeToDma[bestNode.id] ?? 'DMA-01';
    monitoredDmas.add(dmaId);
    const st = pressureStatsMap.get(bestNode.id) ?? { min: 0, max: 0, avg: 0, swing: 0 };
    const cumulativePct =
      activeJunctions.length > 0 ? (coveredIds.size / activeJunctions.length) * 100 : 0;
    const prevPct =
      sensors.length > 0 ? sensors[sensors.length - 1].cumulativeCoveragePct : 0;

    sensors.push({
      rank,
      nodeId: bestNode.id,
      dmaId,
      lat: bestNode.lat,
      lng: bestNode.lng,
      elevationM: bestNode.elevation,
      minPressureM: st.min,
      maxPressureM: st.max,
      pressureSwingM: st.swing,
      degree: degreeMap.get(bestNode.id) ?? 0,
      score: Math.round(bestScore * 1000) / 10,
      marginalCoveragePct: Math.max(0, cumulativePct - prevPct),
      cumulativeCoveragePct: cumulativePct,
      coveredNodeCount: coveredIds.size,
      rationale: bestRationale,
    });
  }

  return {
    mode: options.mode,
    effectiveDmaCount: zones.length,
    coverageRadiusM,
    nodeToDma,
    zones,
    boundaryLinks,
    inletMeters,
    boundaryValves,
    sensors,
    totalJunctions: activeJunctions.length,
    coveredJunctions: coveredIds.size,
    coveragePct:
      activeJunctions.length > 0 ? (coveredIds.size / activeJunctions.length) * 100 : 0,
    networkSpanM,
    usedExistingTags,
  };
}

/**
 * Pure, immutable updater applying DMA tags to nodes, links, linked customer points,
 * and optionally creating buffered ZonePolygon overlays for the GIS map.
 */
export function applyDmaTagsToNetwork(
  network: HydraulicNetwork,
  report: DmaAndSensorReport,
  includeZonePolygons = true
): HydraulicNetwork {
  const nextNodes = { ...network.nodes };
  for (const [nodeId, dmaId] of Object.entries(report.nodeToDma)) {
    const node = nextNodes[nodeId];
    if (node) {
      nextNodes[nodeId] = { ...node, tag: dmaId };
    }
  }

  const nextLinks = { ...network.links };
  for (const [linkId, link] of Object.entries(nextLinks)) {
    const fromDma = report.nodeToDma[link.fromNode];
    const toDma = report.nodeToDma[link.toNode];
    if (fromDma && toDma && fromDma === toDma) {
      nextLinks[linkId] = { ...link, tag: fromDma };
    } else if (fromDma || toDma) {
      nextLinks[linkId] = { ...link, tag: `BATAS-${fromDma ?? toDma}` };
    }
  }

  let nextCustomers = network.customerPoints ? { ...network.customerPoints } : undefined;
  if (nextCustomers) {
    for (const [id, cp] of Object.entries(nextCustomers)) {
      if (cp.allocatedNodeId && report.nodeToDma[cp.allocatedNodeId]) {
        nextCustomers[id] = { ...cp, zone: report.nodeToDma[cp.allocatedNodeId] };
      }
    }
  }

  let nextZones = network.zones;
  if (includeZonePolygons && report.zones.length > 0) {
    const generated: ZonePolygon[] = [];
    for (const z of report.zones) {
      const pts: LatLngPoint[] = [];
      for (const nid of z.nodeIds) {
        const node = nextNodes[nid];
        if (node && Number.isFinite(node.lat) && Number.isFinite(node.lng)) {
          pts.push({ lat: node.lat, lng: node.lng });
        }
      }
      if (pts.length === 0) continue;
      const ring = padPolygon(pts, Math.max(25, Math.min(120, report.networkSpanM * 0.04)));
      generated.push({
        id: `dma-poly-${z.dmaId.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
        name: z.dmaId,
        color: z.color,
        coordinates: ring,
        rings: [ring],
        attributes: {
          junctions: z.junctionCount,
          demandLps: Number(z.totalDemandLps.toFixed(2)),
          lengthKm: Number(z.totalLengthKm.toFixed(3)),
          source: 'indopanet-dma-optimizer',
        },
      });
    }
    if (generated.length > 0) {
      nextZones = generated;
    }
  }

  return {
    ...network,
    nodes: nextNodes,
    links: nextLinks,
    ...(nextCustomers ? { customerPoints: nextCustomers } : {}),
    zones: nextZones,
  };
}

export function exportDmaAndSensorCsv(
  report: DmaAndSensorReport,
  networkName: string,
  lang: 'id' | 'en'
): string {
  const isEn = lang === 'en';
  const rows: string[] = [];
  rows.push(`# ${isEn ? 'DMA & Sensor Placement Report' : 'Laporan DMA & Penempatan Sensor'} - ${networkName}`);
  rows.push('');

  rows.push(
    isEn
      ? 'Section,DMA ID,Junctions,Sources,Length (km),Demand (L/s),Avg P (m),Min P (m),Inlet Meters,Boundary Valves,Status'
      : 'Bagian,ID DMA,Junction,Sumber,Panjang (km),Kebutuhan (L/d),P Rata2 (m),P Min (m),Meter Induk,Katup Batas,Status'
  );
  for (const z of report.zones) {
    rows.push(
      [
        'DMA',
        z.dmaId,
        z.junctionCount,
        z.sourceCount,
        z.totalLengthKm.toFixed(3),
        z.totalDemandLps.toFixed(2),
        z.avgPressureM.toFixed(2),
        z.minPressureM.toFixed(2),
        z.inletMeterLinks.join('|') || '-',
        z.boundaryValveLinks.join('|') || '-',
        z.isIsolationRisk ? (isEn ? 'Isolation Risk' : 'Risiko Terisolasi') : 'OK',
      ].join(',')
    );
  }

  rows.push('');
  rows.push(
    isEn
      ? 'Section,Link ID,Type,From Node,To Node,From DMA,To DMA,DN (mm),Max Flow (L/s),Recommendation'
      : 'Bagian,ID Pipa/Katup,Tipe,Dari Node,Ke Node,DMA Asal,DMA Tujuan,DN (mm),Q Maks (L/d),Rekomendasi'
  );
  for (const b of report.boundaryLinks) {
    rows.push(
      [
        'BOUNDARY',
        b.linkId,
        b.linkType,
        b.fromNode,
        b.toNode,
        b.fromDma,
        b.toDma,
        b.diameterMm,
        b.maxAbsFlowLps.toFixed(2),
        b.role,
      ].join(',')
    );
  }

  rows.push('');
  rows.push(
    isEn
      ? 'Section,Rank,Node ID,DMA,Elevation (m),Min P (m),Max P (m),Swing (m),Degree,Score,Cum Coverage (%)'
      : 'Bagian,Peringkat,ID Node,DMA,Elevasi (m),P Min (m),P Maks (m),Rentang (m),Derajat,Skor,Cakupan Kumulatif (%)'
  );
  for (const s of report.sensors) {
    rows.push(
      [
        'SENSOR',
        s.rank,
        s.nodeId,
        s.dmaId,
        s.elevationM.toFixed(2),
        s.minPressureM.toFixed(2),
        s.maxPressureM.toFixed(2),
        s.pressureSwingM.toFixed(2),
        s.degree,
        s.score.toFixed(1),
        s.cumulativeCoveragePct.toFixed(1),
      ].join(',')
    );
  }

  return rows.join('\n');
}
