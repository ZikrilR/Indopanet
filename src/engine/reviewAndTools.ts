import {
  AssetSelectionItem,
  Curve,
  CustomerAllocationRule,
  CustomerPoint,
  HydraulicNetwork,
  LatLngPoint,
  NetworkLink,
  NetworkNode,
  NetworkReviewReport,
  PipeLink,
  ReviewIssue,
  SimulationResult,
  TimestepResult,
  TraceMode,
} from './types';
import { calculatePolylineLengthMeters, getUnitConversion } from './units';
import {
  resolveCustomerAllocationSplits,
  runSpatialDemandAllocation,
} from './spatialDemandAllocator';
import {
  buildNetworkSpatialIndex,
  computeLinkGeoBBox,
} from './rbushSpatialIndex';

export function getLinkPolyline(network: HydraulicNetwork, link: NetworkLink) {
  const from = network.nodes[link.fromNode];
  const to = network.nodes[link.toNode];
  if (!from || !to) return [];
  return [
    { lat: from.lat, lng: from.lng },
    ...link.vertices,
    { lat: to.lat, lng: to.lng },
  ];
}

export function pointToSegmentMeters(
  pLat: number,
  pLng: number,
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number
): { distM: number; projLat: number; projLng: number; t: number } {
  const meanLatRad = (((aLat + bLat) / 2) * Math.PI) / 180;
  const kx = 111320 * Math.cos(meanLatRad);
  const ky = 110540;
  const ax = aLng * kx;
  const ay = aLat * ky;
  const bx = bLng * kx;
  const by = bLat * ky;
  const px = pLng * kx;
  const py = pLat * ky;

  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 1e-9) {
    t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  }
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  const distM = Math.hypot(px - projX, py - projY);
  return {
    distM,
    projLat: projY / ky,
    projLng: projX / kx,
    t,
  };
}

function segmentsIntersect2D(
  aLat: number,
  aLng: number,
  bLat: number,
  bLng: number,
  cLat: number,
  cLng: number,
  dLat: number,
  dLng: number
): { lat: number; lng: number } | null {
  const ccw = (p1x: number, p1y: number, p2x: number, p2y: number, p3x: number, p3y: number) =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);

  const a1 = ccw(aLng, aLat, cLng, cLat, dLng, dLat);
  const a2 = ccw(bLng, bLat, cLng, cLat, dLng, dLat);
  const b1 = ccw(aLng, aLat, bLng, bLat, cLng, cLat);
  const b2 = ccw(aLng, aLat, bLng, bLat, dLng, dLat);

  if (a1 !== a2 && b1 !== b2) {
    const den = (aLng - bLng) * (cLat - dLat) - (aLat - bLat) * (cLng - dLng);
    if (Math.abs(den) < 1e-12) return null;
    const t = ((aLng - cLng) * (cLat - dLat) - (aLat - cLat) * (cLng - dLng)) / den;
    return {
      lng: aLng + t * (bLng - aLng),
      lat: aLat + t * (bLat - aLat),
    };
  }
  return null;
}

/**
 * Automated Indopanet Network Review engine:
 * checks Orphan Assets, Proximity Checks, Crossing Pipes, Connectivity Trace, and Model Attributes.
 */
export function runNetworkReview(
  network: HydraulicNetwork,
  proximityToleranceMeters = 12,
  lang: 'id' | 'en' = 'id'
): NetworkReviewReport {
  const isEn = lang === 'en';
  const orphans: ReviewIssue[] = [];
  const proximity: ReviewIssue[] = [];
  const crossingPipes: ReviewIssue[] = [];
  const disconnectedSubnets: ReviewIssue[] = [];
  const attributeIssues: ReviewIssue[] = [];

  const degree: Record<string, number> = {};
  Object.keys(network.nodes).forEach((id) => {
    degree[id] = 0;
  });

  const links = Object.values(network.links);
  links.forEach((l) => {
    if (degree[l.fromNode] !== undefined) degree[l.fromNode]++;
    if (degree[l.toNode] !== undefined) degree[l.toNode]++;
  });

  // 1. Orphan assets
  Object.values(network.nodes).forEach((n) => {
    if ((degree[n.id] || 0) === 0) {
      orphans.push({
        id: `orphan-node-${n.id}`,
        category: 'orphan',
        severity: 'error',
        title: isEn ? `Orphan node: ${n.id}` : `Node terisolasi: ${n.id}`,
        detail: isEn
          ? `This ${n.type} is not connected to any pipe, pump, or valve.`
          : `${n.type} ini tidak terhubung ke pipa, pompa, atau katup mana pun.`,
        assetKind: 'node',
        assetId: n.id,
        lat: n.lat,
        lng: n.lng,
      });
    }
  });

  Object.values(network.customerPoints ?? {}).forEach((cp) => {
    if (!cp.allocatedNodeId || !network.nodes[cp.allocatedNodeId]) {
      orphans.push({
        id: `orphan-cp-${cp.id}`,
        category: 'orphan',
        severity: 'warning',
        title: isEn
          ? `Unallocated customer point: ${cp.label || cp.id}`
          : `Customer point belum dialokasikan: ${cp.label || cp.id}`,
        detail: isEn
          ? `Customer point (${cp.baseDemand} ${network.options.flowUnits}) is not connected to a junction.`
          : `Titik pelanggan (${cp.baseDemand} ${network.options.flowUnits}) belum tersambung ke junction.`,
        assetKind: 'customer',
        assetId: cp.id,
        lat: cp.lat,
        lng: cp.lng,
      });
    }
  });

  // 2. Proximity checks (RBush R-Tree accelerated — O(N log N) instead of O(N^2))
  const nodesArr = Object.values(network.nodes);
  const directPairs = new Set<string>();
  links.forEach((l) => {
    directPairs.add(`${l.fromNode}::${l.toNode}`);
    directPairs.add(`${l.toNode}::${l.fromNode}`);
  });

  const spatialIdx = buildNetworkSpatialIndex(network);
  const latPad = proximityToleranceMeters / 110_540;
  const seenProxPairs = new Set<string>();

  for (let i = 0; i < nodesArr.length; i++) {
    const a = nodesArr[i];
    if (!Number.isFinite(a.lat) || !Number.isFinite(a.lng)) continue;
    const cosLat = Math.max(0.15, Math.cos((a.lat * Math.PI) / 180));
    const lngPad = proximityToleranceMeters / (111_320 * cosLat);
    const neighbors = spatialIdx.queryNodes(
      a.lat - latPad,
      a.lng - lngPad,
      a.lat + latPad,
      a.lng + lngPad
    );
    for (let j = 0; j < neighbors.length; j++) {
      const b = neighbors[j];
      if (a.id >= b.id) continue;
      const pairKey = `${a.id}::${b.id}`;
      if (seenProxPairs.has(pairKey) || directPairs.has(pairKey)) continue;
      seenProxPairs.add(pairKey);
      const dist = calculatePolylineLengthMeters([a, b]);
      if (dist < proximityToleranceMeters) {
        proximity.push({
          id: `prox-${a.id}-${b.id}`,
          category: 'proximity',
          severity: 'warning',
          title: isEn
            ? `Nodes too close: ${a.id} & ${b.id}`
            : `Node terlalu berdekatan: ${a.id} & ${b.id}`,
          detail: isEn
            ? `Only ${dist.toFixed(1)} m apart with no direct connection.`
            : `Jarak hanya ${dist.toFixed(1)} m tanpa sambungan langsung.`,
          assetKind: 'node',
          assetId: a.id,
          secondaryAssetId: b.id,
          lat: a.lat,
          lng: a.lng,
        });
      }
    }
  }

  // 3. Crossing pipes without intersection node (RBush R-Tree accelerated)
  const polyCache = new Map<string, LatLngPoint[]>();
  const getCachedPolyline = (link: NetworkLink): LatLngPoint[] => {
    let cached = polyCache.get(link.id);
    if (!cached) {
      cached = getLinkPolyline(network, link);
      polyCache.set(link.id, cached);
    }
    return cached;
  };
  const seenCrossPairs = new Set<string>();

  for (let i = 0; i < links.length; i++) {
    const la = links[i];
    const bboxA = computeLinkGeoBBox(network, la);
    if (!bboxA) continue;
    const polyA = getCachedPolyline(la);
    if (polyA.length < 2) continue;

    const candidates = spatialIdx.queryLinks(bboxA.minY, bboxA.minX, bboxA.maxY, bboxA.maxX);
    for (let j = 0; j < candidates.length; j++) {
      const lb = candidates[j];
      if (la.id >= lb.id) continue;
      if (
        la.fromNode === lb.fromNode ||
        la.fromNode === lb.toNode ||
        la.toNode === lb.fromNode ||
        la.toNode === lb.toNode
      ) {
        continue;
      }
      const pairKey = `${la.id}::${lb.id}`;
      if (seenCrossPairs.has(pairKey)) continue;
      seenCrossPairs.add(pairKey);

      const polyB = getCachedPolyline(lb);
      if (polyB.length < 2) continue;

      let hit: { lat: number; lng: number } | null = null;
      for (let sa = 0; sa < polyA.length - 1 && !hit; sa++) {
        for (let sb = 0; sb < polyB.length - 1 && !hit; sb++) {
          hit = segmentsIntersect2D(
            polyA[sa].lat,
            polyA[sa].lng,
            polyA[sa + 1].lat,
            polyA[sa + 1].lng,
            polyB[sb].lat,
            polyB[sb].lng,
            polyB[sb + 1].lat,
            polyB[sb + 1].lng
          );
        }
      }

      if (hit) {
        crossingPipes.push({
          id: `cross-${la.id}-${lb.id}`,
          category: 'crossing',
          severity: 'warning',
          title: isEn
            ? `Crossing links: ${la.id} × ${lb.id}`
            : `Persilangan link: ${la.id} × ${lb.id}`,
          detail: isEn
            ? 'Both links cross without a shared intersection node.'
            : 'Kedua jalur bersilangan tanpa node simpul (intersection).',
          assetKind: 'link',
          assetId: la.id,
          secondaryAssetId: lb.id,
          lat: hit.lat,
          lng: hit.lng,
        });
      }
    }
  }

  // 4. Connectivity trace (all nodes must reach at least one Reservoir or Tank via non-closed links)
  const supplied = new Set<string>();
  const queue: string[] = [];
  nodesArr.forEach((n) => {
    if (n.type === 'reservoir' || n.type === 'tank') {
      supplied.add(n.id);
      queue.push(n.id);
    }
  });

  const adj: Record<string, string[]> = {};
  nodesArr.forEach((n) => {
    adj[n.id] = [];
  });
  links.forEach((l) => {
    if (l.status !== 'Closed') {
      adj[l.fromNode]?.push(l.toNode);
      adj[l.toNode]?.push(l.fromNode);
    }
  });

  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    for (const next of adj[curr] || []) {
      if (!supplied.has(next)) {
        supplied.add(next);
        queue.push(next);
      }
    }
  }

  if (queue.length === 0 && nodesArr.length > 0) {
    disconnectedSubnets.push({
      id: 'conn-no-source',
      category: 'connectivity',
      severity: 'error',
      title: isEn
        ? 'No supply source (Reservoir / Tank)'
        : 'Tidak ada sumber air (Reservoir / Tangki)',
      detail: isEn
        ? 'The network requires at least 1 Reservoir or Tank so the simulation can converge.'
        : 'Jaringan membutuhkan minimal 1 Reservoir atau Tangki agar simulasi dapat diselesaikan.',
    });
  } else {
    nodesArr.forEach((n) => {
      if (!supplied.has(n.id) && (degree[n.id] || 0) > 0) {
        disconnectedSubnets.push({
          id: `conn-unsupplied-${n.id}`,
          category: 'connectivity',
          severity: 'error',
          title: isEn
            ? `Disconnected sub-network: ${n.id}`
            : `Sub-jaringan tidak terhubung sumber: ${n.id}`,
          detail: isEn
            ? 'Node is disconnected from any Reservoir/Tank (check closed pipes or valves).'
            : 'Node terputus dari Reservoir/Tangki (periksa pipa/katup tertutup).',
          assetKind: 'node',
          assetId: n.id,
          lat: n.lat,
          lng: n.lng,
        });
      }
    });
  }

  // 5. Model attribute checks
  const formula = network.options.headlossFormula;
  links.forEach((l) => {
    if (l.type === 'pipe') {
      if (l.diameter <= 0) {
        attributeIssues.push({
          id: `attr-diam-${l.id}`,
          category: 'attribute',
          severity: 'error',
          title: isEn
            ? `Invalid pipe diameter on ${l.id}`
            : `Diameter tidak valid pada pipa ${l.id}`,
          detail: isEn
            ? `Current diameter is ${l.diameter}; must be greater than 0.`
            : `Diameter saat ini ${l.diameter}; harus lebih dari 0.`,
          assetKind: 'link',
          assetId: l.id,
        });
      }
      if (l.length <= 0) {
        attributeIssues.push({
          id: `attr-len-${l.id}`,
          category: 'attribute',
          severity: 'error',
          title: isEn
            ? `Invalid pipe length on ${l.id}`
            : `Panjang tidak valid pada pipa ${l.id}`,
          detail: isEn
            ? 'Pipe length must be greater than 0.'
            : 'Panjang pipa harus lebih besar dari 0.',
          assetKind: 'link',
          assetId: l.id,
        });
      }
      if (l.roughness <= 0) {
        attributeIssues.push({
          id: `attr-rough-neg-${l.id}`,
          category: 'attribute',
          severity: 'error',
          title: isEn
            ? `Invalid roughness on pipe ${l.id}`
            : `Kekasaran tidak valid pada pipa ${l.id}`,
          detail: isEn
            ? `Roughness value (${l.roughness}) must be positive.`
            : `Nilai kekasaran (${l.roughness}) harus bernilai positif.`,
          assetKind: 'link',
          assetId: l.id,
        });
      } else if (formula === 'H-W' && (l.roughness < 40 || l.roughness > 160)) {
        attributeIssues.push({
          id: `attr-rough-hw-${l.id}`,
          category: 'attribute',
          severity: 'warning',
          title: isEn
            ? `Unusual Hazen-Williams C-factor: ${l.id}`
            : `Kekasaran Hazen-Williams tidak lazim: ${l.id}`,
          detail: isEn
            ? `C = ${l.roughness} is outside the typical distribution pipe range (40–160).`
            : `Nilai C = ${l.roughness} berada di luar rentang umum pipa distribusi air (40–160).`,
          assetKind: 'link',
          assetId: l.id,
        });
      } else if (formula === 'D-W' && l.roughness > 25) {
        attributeIssues.push({
          id: `attr-rough-dw-${l.id}`,
          category: 'attribute',
          severity: 'warning',
          title: isEn
            ? `Darcy-Weisbach roughness too high: ${l.id}`
            : `Kekasaran Darcy-Weisbach terlalu tinggi: ${l.id}`,
          detail: isEn
            ? `ε = ${l.roughness} mm looks unusually high (leftover Hazen-Williams scale?).`
            : `Nilai ε = ${l.roughness} mm kemungkinan keliru (tertinggal skala Hazen-Williams?).`,
          assetKind: 'link',
          assetId: l.id,
        });
      } else if (formula === 'C-M' && l.roughness > 0.1) {
        attributeIssues.push({
          id: `attr-rough-cm-${l.id}`,
          category: 'attribute',
          severity: 'warning',
          title: isEn
            ? `Unusual Chezy-Manning roughness: ${l.id}`
            : `Kekasaran Chezy-Manning tidak lazim: ${l.id}`,
          detail: isEn
            ? `n = ${l.roughness} exceeds typical closed-conduit range (0.008–0.05).`
            : `Nilai n = ${l.roughness} melebihi rentang umum pipa tertutup (0.008–0.05).`,
          assetKind: 'link',
          assetId: l.id,
        });
      }
    } else if (l.type === 'pump') {
      if (!l.curveId && (!l.power || l.power <= 0)) {
        attributeIssues.push({
          id: `attr-pump-${l.id}`,
          category: 'attribute',
          severity: 'error',
          title: isEn
            ? `Pump curve or power not configured: ${l.id}`
            : `Kurva/Daya pompa belum diatur: ${l.id}`,
          detail: isEn
            ? 'Assign a Pump Curve or enter a Power value (kW/HP).'
            : 'Pilih Pump Curve atau isi nilai Power (kW/HP).',
          assetKind: 'link',
          assetId: l.id,
        });
      }
    } else if (l.type === 'valve' && l.diameter <= 0) {
      attributeIssues.push({
        id: `attr-valve-diam-${l.id}`,
        category: 'attribute',
        severity: 'error',
        title: isEn
          ? `Invalid valve diameter: ${l.id}`
          : `Diameter katup tidak valid: ${l.id}`,
        detail: isEn
          ? `Valve diameter (${l.diameter}) must be greater than 0.`
          : `Diameter katup (${l.diameter}) harus lebih dari 0.`,
        assetKind: 'link',
        assetId: l.id,
      });
    }
  });

  nodesArr.forEach((n) => {
    if (n.type === 'tank') {
      if (n.minLevel >= n.maxLevel) {
        attributeIssues.push({
          id: `attr-tank-${n.id}`,
          category: 'attribute',
          severity: 'error',
          title: isEn
            ? `Invalid tank min/max levels: ${n.id}`
            : `Level min/max tangki salah: ${n.id}`,
          detail: isEn
            ? `Min Level (${n.minLevel}) must be lower than Max Level (${n.maxLevel}).`
            : `Min Level (${n.minLevel}) harus lebih kecil dari Max Level (${n.maxLevel}).`,
          assetKind: 'node',
          assetId: n.id,
          lat: n.lat,
          lng: n.lng,
        });
      }
      if (n.initLevel < n.minLevel || n.initLevel > n.maxLevel) {
        attributeIssues.push({
          id: `attr-tank-init-${n.id}`,
          category: 'attribute',
          severity: 'warning',
          title: isEn
            ? `Tank initial level out of range: ${n.id}`
            : `Level awal tangki di luar rentang: ${n.id}`,
          detail: isEn
            ? `Init Level (${n.initLevel}) must be between Min (${n.minLevel}) and Max (${n.maxLevel}).`
            : `Init Level (${n.initLevel}) harus berada di antara Min (${n.minLevel}) dan Max (${n.maxLevel}).`,
          assetKind: 'node',
          assetId: n.id,
          lat: n.lat,
          lng: n.lng,
        });
      }
      if (n.diameter <= 0) {
        attributeIssues.push({
          id: `attr-tank-diam-${n.id}`,
          category: 'attribute',
          severity: 'error',
          title: isEn
            ? `Invalid tank diameter: ${n.id}`
            : `Diameter tangki tidak valid: ${n.id}`,
          detail: isEn
            ? `Tank diameter (${n.diameter}) must be greater than 0.`
            : `Diameter tangki (${n.diameter}) harus lebih dari 0.`,
          assetKind: 'node',
          assetId: n.id,
          lat: n.lat,
          lng: n.lng,
        });
      }
    }
  });

  return {
    orphans,
    proximity,
    crossingPipes,
    disconnectedSubnets,
    attributeIssues,
    checkedAt: new Date().toISOString(),
  };
}

/**
 * Traces connected assets starting from a given node or link.
 * Supports:
 * - 'boundary': DMA isolation trace (stops at closed links & PRV/PSV valves)
 * - 'connected': Topological trace stopping only at closed links
 * - 'upstream': Flow-aware upstream trace toward reservoirs/tanks
 * - 'downstream': Flow-aware downstream trace away from sources
 */
export function traceNetwork(
  network: HydraulicNetwork,
  startKind: 'node' | 'link',
  startId: string,
  mode: 'connected' | TraceMode = 'boundary',
  timestep?: TimestepResult,
  excludedLinkIds?: Set<string>
): { nodeIds: string[]; linkIds: string[] } {
  const visitedNodes = new Set<string>();
  const visitedLinks = new Set<string>();
  const queue: string[] = [];

  const getFlowEndpoints = (link: NetworkLink) => {
    const flow = timestep?.links[link.id]?.flow;
    const reversed = typeof flow === 'number' && flow < -1e-6;
    return {
      upstreamNode: reversed ? link.toNode : link.fromNode,
      downstreamNode: reversed ? link.fromNode : link.toNode,
    };
  };

  if (startKind === 'node' && network.nodes[startId]) {
    visitedNodes.add(startId);
    queue.push(startId);
  } else if (startKind === 'link' && network.links[startId]) {
    const link = network.links[startId];
    visitedLinks.add(startId);
    const { upstreamNode, downstreamNode } = getFlowEndpoints(link);
    if (mode === 'upstream') {
      if (network.nodes[upstreamNode]) {
        visitedNodes.add(upstreamNode);
        queue.push(upstreamNode);
      }
    } else if (mode === 'downstream') {
      if (network.nodes[downstreamNode]) {
        visitedNodes.add(downstreamNode);
        queue.push(downstreamNode);
      }
    } else {
      if (network.nodes[link.fromNode]) {
        visitedNodes.add(link.fromNode);
        queue.push(link.fromNode);
      }
      if (network.nodes[link.toNode]) {
        visitedNodes.add(link.toNode);
        queue.push(link.toNode);
      }
    }
  }

  const incident: Record<string, NetworkLink[]> = {};
  Object.values(network.links).forEach((l) => {
    if (!incident[l.fromNode]) incident[l.fromNode] = [];
    if (!incident[l.toNode]) incident[l.toNode] = [];
    incident[l.fromNode].push(l);
    incident[l.toNode].push(l);
  });

  let idx = 0;
  while (idx < queue.length) {
    const curr = queue[idx++];
    for (const link of incident[curr] || []) {
      if (excludedLinkIds?.has(link.id)) continue;
      const linkResult = timestep?.links[link.id];
      const isClosed =
        link.status === 'Closed' ||
        linkResult?.status === 'Closed' ||
        linkResult?.status === 'CV-Closed';
      const isBoundaryValve =
        mode === 'boundary' &&
        link.type === 'valve' &&
        (link.valveType === 'PRV' || link.valveType === 'PSV');
      if (isClosed || isBoundaryValve) continue;

      const { upstreamNode, downstreamNode } = getFlowEndpoints(link);
      let other: string | null = null;
      if (mode === 'upstream') {
        if (downstreamNode === curr) other = upstreamNode;
      } else if (mode === 'downstream') {
        if (upstreamNode === curr) other = downstreamNode;
      } else {
        other = link.fromNode === curr ? link.toNode : link.fromNode;
      }

      if (!other || !network.nodes[other]) continue;
      visitedLinks.add(link.id);
      if (!visitedNodes.has(other)) {
        visitedNodes.add(other);
        if (!(mode === 'upstream' && network.nodes[other].type === 'reservoir')) {
          queue.push(other);
        }
      }
    }
  }

  return {
    nodeIds: Array.from(visitedNodes),
    linkIds: Array.from(visitedLinks),
  };
}

export const DEFAULT_ALLOCATION_RULES: CustomerAllocationRule[] = [
  { id: 'rule-1', maxDiameterMm: 300, maxDistanceM: 100, enabled: true },
];

export interface CustomerAllocationOptions {
  scope?: 'all' | 'unallocated' | 'selected';
  selectedCustomerIds?: Set<string>;
  selectedPipeIds?: Set<string>;
  rules: CustomerAllocationRule[];
}

export interface CustomerAllocationResult {
  updated: Record<string, CustomerPoint>;
  allocatedCount: number;
  unallocatedCount: number;
  evaluatedCount: number;
}

/**
 * Allocates Customer Points to nearest qualifying pipes and end junctions
 * according to sequential rules (maxDiameterMm & maxDistanceM).
 */
export function allocateCustomerPoints(
  network: HydraulicNetwork,
  optionsOrMaxDist: number | CustomerAllocationOptions = DEFAULT_ALLOCATION_RULES[0].maxDistanceM
): CustomerAllocationResult {
  const opts: CustomerAllocationOptions =
    typeof optionsOrMaxDist === 'number'
      ? {
          scope: 'all',
          rules: [
            {
              id: 'rule-dist',
              maxDiameterMm: Number.POSITIVE_INFINITY,
              maxDistanceM: optionsOrMaxDist,
              enabled: true,
            },
          ],
        }
      : optionsOrMaxDist;

  const report = runSpatialDemandAllocation(network, {
    method: 'nearest-pipe-endpoint',
    scope: opts.scope,
    selectedCustomerIds: opts.selectedCustomerIds,
    selectedPipeIds: opts.selectedPipeIds,
    rules: opts.rules,
    applyMode: 'link-customers',
  });

  return {
    updated: report.updated,
    allocatedCount: report.allocatedCount,
    unallocatedCount: report.unallocatedCount,
    evaluatedCount: report.evaluatedCount,
  };
}

/**
 * Reverses fromNode <-> toNode and reverses intermediate vertices.
 */
export function reverseLinkDirection(
  network: HydraulicNetwork,
  linkId: string
): HydraulicNetwork {
  const link = network.links[linkId];
  if (!link) return network;
  return {
    ...network,
    links: {
      ...network.links,
      [linkId]: {
        ...link,
        fromNode: link.toNode,
        toNode: link.fromNode,
        vertices: [...link.vertices].reverse(),
      },
    },
  };
}

/**
 * Reconnects a link's start/end nodes and recalculates pipe length cleanly.
 */
export function reconnectLinkEndpoints(
  network: HydraulicNetwork,
  linkId: string,
  newFromNodeId: string,
  newToNodeId: string
): HydraulicNetwork {
  const link = network.links[linkId];
  if (!link || newFromNodeId === newToNodeId) return network;
  const nFrom = network.nodes[newFromNodeId];
  const nTo = network.nodes[newToNodeId];
  if (!nFrom || !nTo) return network;

  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const distM = calculatePolylineLengthMeters([nFrom, ...link.vertices, nTo]);
  const updatedLink: NetworkLink =
    link.type === 'pipe'
      ? {
          ...link,
          fromNode: newFromNodeId,
          toNode: newToNodeId,
          length: Math.max(0.5, Number((distM * conv.mToLength).toFixed(1))),
        }
      : {
          ...link,
          fromNode: newFromNodeId,
          toNode: newToNodeId,
        };

  return {
    ...network,
    links: {
      ...network.links,
      [linkId]: updatedLink,
    },
  };
}

/**
 * Replaces a link's vertices (and optional endpoints) when redrawing pipe alignment on the map.
 */
export function redrawLinkGeometry(
  network: HydraulicNetwork,
  linkId: string,
  newFromNodeId: string,
  newToNodeId: string,
  newVertices: LatLngPoint[]
): HydraulicNetwork {
  const link = network.links[linkId];
  if (!link || newFromNodeId === newToNodeId) return network;
  const nFrom = network.nodes[newFromNodeId];
  const nTo = network.nodes[newToNodeId];
  if (!nFrom || !nTo) return network;

  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const distM = calculatePolylineLengthMeters([nFrom, ...newVertices, nTo]);
  const updatedLink: NetworkLink =
    link.type === 'pipe'
      ? {
          ...link,
          fromNode: newFromNodeId,
          toNode: newToNodeId,
          vertices: newVertices,
          length: Math.max(0.5, Number((distM * conv.mToLength).toFixed(1))),
        }
      : {
          ...link,
          fromNode: newFromNodeId,
          toNode: newToNodeId,
          vertices: newVertices,
        };

  return {
    ...network,
    links: {
      ...network.links,
      [linkId]: updatedLink,
    },
  };
}

/**
 * Splits a pipe into two segments with a new Junction inserted at midpoint or specified coordinates.
 * Re-allocates any Customer Points attached to the original pipe onto the closer split segment.
 */
export function splitPipeAtPoint(
  network: HydraulicNetwork,
  pipeId: string,
  splitPoint?: { lat: number; lng: number },
  options?: {
    elevationOverride?: number;
    nodeType?: 'junction' | 'reservoir' | 'tank';
  }
): { network: HydraulicNetwork; newJunctionId: string; newPipeIds: [string, string] } | null {
  const link = network.links[pipeId];
  if (!link || link.type !== 'pipe') return null;
  const nFrom = network.nodes[link.fromNode];
  const nTo = network.nodes[link.toNode];
  if (!nFrom || !nTo) return null;

  const poly = getLinkPolyline(network, link);
  let targetLatLng = splitPoint;
  let splitSegIdx = Math.max(0, Math.floor((poly.length - 1) / 2));
  if (!targetLatLng) {
    const a = poly[splitSegIdx];
    const b = poly[splitSegIdx + 1] ?? a;
    targetLatLng = { lat: (a.lat + b.lat) / 2, lng: (a.lng + b.lng) / 2 };
  } else {
    let bestD = Infinity;
    for (let i = 0; i < poly.length - 1; i++) {
      const res = pointToSegmentMeters(
        targetLatLng.lat,
        targetLatLng.lng,
        poly[i].lat,
        poly[i].lng,
        poly[i + 1].lat,
        poly[i + 1].lng
      );
      if (res.distM < bestD) {
        bestD = res.distM;
        splitSegIdx = i;
        targetLatLng = { lat: res.projLat, lng: res.projLng };
      }
    }
  }

  const nodeType = options?.nodeType ?? 'junction';
  const idPrefix = nodeType === 'reservoir' ? 'R-' : nodeType === 'tank' ? 'T-' : 'J-';
  let jIdx = Object.keys(network.nodes).length + 1;
  while (network.nodes[`${idPrefix}${jIdx}`]) jIdx++;
  const newJunctionId = `${idPrefix}${jIdx}`;

  let pIdx = Object.keys(network.links).length + 1;
  while (network.links[`P-${pIdx}`]) pIdx++;
  const pipeAId = `${pipeId}_1`;
  const finalPipeAId = !network.links[pipeAId] ? pipeAId : `P-${pIdx++}`;
  while (network.links[`P-${pIdx}`]) pIdx++;
  const pipeBId = `${pipeId}_2`;
  const finalPipeBId = !network.links[pipeBId] ? pipeBId : `P-${pIdx}`;

  const vertsA = link.vertices.slice(0, splitSegIdx);
  const vertsB = link.vertices.slice(splitSegIdx);

  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const lenAMeters = calculatePolylineLengthMeters([nFrom, ...vertsA, targetLatLng]);
  const lenBMeters = calculatePolylineLengthMeters([targetLatLng, ...vertsB, nTo]);
  const totalGeoMeters = Math.max(1e-6, lenAMeters + lenBMeters);
  const ratioA = lenAMeters / totalGeoMeters;

  const computedElevation =
    options?.elevationOverride !== undefined && Number.isFinite(options.elevationOverride)
      ? Number(options.elevationOverride.toFixed(2))
      : Number((nFrom.elevation + (nTo.elevation - nFrom.elevation) * ratioA).toFixed(2));

  const newJunction: NetworkNode =
    nodeType === 'reservoir'
      ? {
          id: newJunctionId,
          type: 'reservoir',
          lat: targetLatLng.lat,
          lng: targetLatLng.lng,
          elevation: computedElevation,
          head: Number((computedElevation + (conv.isSI ? 5 : 16)).toFixed(2)),
          enabled: true,
          tag: link.tag || nFrom.tag,
        }
      : nodeType === 'tank'
        ? {
            id: newJunctionId,
            type: 'tank',
            lat: targetLatLng.lat,
            lng: targetLatLng.lng,
            elevation: computedElevation,
            initLevel: conv.isSI ? 3 : 10,
            minLevel: 0,
            maxLevel: conv.isSI ? 6 : 20,
            diameter: conv.isSI ? 10 : 32,
            minVolume: 0,
            enabled: true,
            tag: link.tag || nFrom.tag,
          }
        : {
            id: newJunctionId,
            type: 'junction',
            lat: targetLatLng.lat,
            lng: targetLatLng.lng,
            elevation: computedElevation,
            baseDemand: 0,
            enabled: true,
            tag: link.tag || nFrom.tag,
          };

  const pipeA: PipeLink = {
    ...link,
    id: finalPipeAId,
    fromNode: link.fromNode,
    toNode: newJunctionId,
    vertices: vertsA,
    length: Math.max(0.5, Number((link.length * ratioA || lenAMeters * conv.mToLength).toFixed(1))),
  };

  const pipeB: PipeLink = {
    ...link,
    id: finalPipeBId,
    fromNode: newJunctionId,
    toNode: link.toNode,
    vertices: vertsB,
    length: Math.max(0.5, Number((link.length * (1 - ratioA) || lenBMeters * conv.mToLength).toFixed(1))),
  };

  const nextLinks = { ...network.links };
  delete nextLinks[pipeId];
  nextLinks[finalPipeAId] = pipeA;
  nextLinks[finalPipeBId] = pipeB;

  const nextCustomers: Record<string, CustomerPoint> = { ...(network.customerPoints ?? {}) };
  for (const [cid, cp] of Object.entries(nextCustomers)) {
    if (cp.allocatedPipeId === pipeId) {
      const distA = calculatePolylineLengthMeters([cp, { lat: (nFrom.lat + targetLatLng.lat) / 2, lng: (nFrom.lng + targetLatLng.lng) / 2 }]);
      const distB = calculatePolylineLengthMeters([cp, { lat: (nTo.lat + targetLatLng.lat) / 2, lng: (nTo.lng + targetLatLng.lng) / 2 }]);
      const chosenPipe = distA <= distB ? pipeA : pipeB;
      const candA = network.nodes[chosenPipe.fromNode] || newJunction;
      const candB = network.nodes[chosenPipe.toNode] || newJunction;
      const d1 = calculatePolylineLengthMeters([cp, candA]);
      const d2 = calculatePolylineLengthMeters([cp, candB]);
      nextCustomers[cid] = {
        ...cp,
        allocatedPipeId: chosenPipe.id,
        allocatedNodeId: d1 <= d2 ? candA.id : candB.id,
        allocationSplits: undefined,
      };
    }
  }

  return {
    network: {
      ...network,
      nodes: { ...network.nodes, [newJunctionId]: newJunction },
      links: nextLinks,
      customerPoints: nextCustomers,
    },
    newJunctionId,
    newPipeIds: [finalPipeAId, finalPipeBId],
  };
}

/**
 * Merges junctionBId into junctionAId: sums demands, preserves demand categories,
 * rewires all incident links from B to A, removes any zero-length self-loops,
 * and updates customer points allocated to B -> A.
 */
export function mergeTwoJunctions(
  network: HydraulicNetwork,
  junctionAId: string,
  junctionBId: string
): HydraulicNetwork | null {
  if (junctionAId === junctionBId) return null;
  const nA = network.nodes[junctionAId];
  const nB = network.nodes[junctionBId];
  if (!nA || !nB || nA.type !== 'junction' || nB.type !== 'junction') return null;

  const mergedCategories = [
    ...(nA.demandCategories ?? []),
    ...(nB.demandCategories ?? []),
  ];

  const mergedA: NetworkNode = {
    ...nA,
    baseDemand: Number((nA.baseDemand + nB.baseDemand).toFixed(4)),
    demandCategories: mergedCategories.length > 0 ? mergedCategories : undefined,
  };

  const nextNodes = { ...network.nodes, [junctionAId]: mergedA };
  delete nextNodes[junctionBId];

  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const nextLinks: Record<string, NetworkLink> = {};
  for (const [lid, link] of Object.entries(network.links)) {
    const newFrom = link.fromNode === junctionBId ? junctionAId : link.fromNode;
    const newTo = link.toNode === junctionBId ? junctionAId : link.toNode;
    if (newFrom === newTo) continue; // drop direct link between A and B
    const n1 = nextNodes[newFrom];
    const n2 = nextNodes[newTo];
    if (link.type === 'pipe' && n1 && n2 && (link.fromNode === junctionBId || link.toNode === junctionBId)) {
      const distM = calculatePolylineLengthMeters([n1, ...link.vertices, n2]);
      nextLinks[lid] = {
        ...link,
        fromNode: newFrom,
        toNode: newTo,
        length: Math.max(0.5, Number((distM * conv.mToLength).toFixed(1))),
      };
    } else {
      nextLinks[lid] = { ...link, fromNode: newFrom, toNode: newTo };
    }
  }

  const nextCustomers: Record<string, CustomerPoint> = {};
  for (const [cid, cp] of Object.entries(network.customerPoints ?? {})) {
    const allocPipe = cp.allocatedPipeId && nextLinks[cp.allocatedPipeId] ? cp.allocatedPipeId : undefined;
    let nextSplits = cp.allocationSplits;
    if (nextSplits && nextSplits.length > 0) {
      const mergedMap = new Map<string, number>();
      for (const s of nextSplits) {
        const targetId = s.nodeId === junctionBId ? junctionAId : s.nodeId;
        mergedMap.set(targetId, (mergedMap.get(targetId) ?? 0) + s.weight);
      }
      const combined = Array.from(mergedMap.entries()).map(([nodeId, weight]) => ({
        nodeId,
        weight,
      }));
      nextSplits = combined.length > 1 ? combined : undefined;
    }
    nextCustomers[cid] = {
      ...cp,
      allocatedPipeId: allocPipe,
      allocatedNodeId: cp.allocatedNodeId === junctionBId ? junctionAId : cp.allocatedNodeId,
      allocationSplits: nextSplits,
    };
  }

  return {
    ...network,
    nodes: nextNodes,
    links: nextLinks,
    customerPoints: nextCustomers,
  };
}

/**
 * Deletes selected nodes, links, and customer points cleanly.
 * CRITICAL network topology behavior: deleting a pipe (or an endpoint node removing incident pipes)
 * ONLY disconnects customer points allocated to those removed pipes/nodes — it NEVER deletes them!
 */
export function deleteAssetsFromNetwork(
  network: HydraulicNetwork,
  selection: AssetSelectionItem[]
): { network: HydraulicNetwork; disconnectedCustomerCount: number } {
  const nodeIdsToDel = new Set(selection.filter((s) => s.kind === 'node').map((s) => s.id));
  const linkIdsToDel = new Set(selection.filter((s) => s.kind === 'link').map((s) => s.id));
  const customerIdsToDel = new Set(selection.filter((s) => s.kind === 'customer').map((s) => s.id));

  const nextNodes = { ...network.nodes };
  nodeIdsToDel.forEach((id) => delete nextNodes[id]);

  const removedLinkIds = new Set<string>(linkIdsToDel);
  const nextLinks: Record<string, NetworkLink> = {};
  for (const [lid, link] of Object.entries(network.links)) {
    if (linkIdsToDel.has(lid) || nodeIdsToDel.has(link.fromNode) || nodeIdsToDel.has(link.toNode)) {
      removedLinkIds.add(lid);
    } else {
      nextLinks[lid] = link;
    }
  }

  let disconnectedCustomerCount = 0;
  const nextCustomers: Record<string, CustomerPoint> = {};
  for (const [cid, cp] of Object.entries(network.customerPoints ?? {})) {
    if (customerIdsToDel.has(cid)) continue;
    const lostPipe = Boolean(cp.allocatedPipeId && removedLinkIds.has(cp.allocatedPipeId));
    const lostNode = Boolean(
      (cp.allocatedNodeId && nodeIdsToDel.has(cp.allocatedNodeId)) ||
        cp.allocationSplits?.some((s) => nodeIdsToDel.has(s.nodeId))
    );
    if (lostPipe || lostNode) {
      disconnectedCustomerCount++;
      nextCustomers[cid] = {
        ...cp,
        allocatedPipeId: undefined,
        allocatedNodeId: undefined,
        allocationSplits: undefined,
        allocationDistanceM: undefined,
      };
    } else {
      nextCustomers[cid] = cp;
    }
  }

  return {
    network: {
      ...network,
      nodes: nextNodes,
      links: nextLinks,
      customerPoints: nextCustomers,
    },
    disconnectedCustomerCount,
  };
}

/**
 * Validates curve monotonicity according to EPANET 2.2 constraints.
 */
export function validateCurveData(curve: Curve): {
  valid: boolean;
  reasonId?: string;
  reasonEn?: string;
} {
  if (!curve.points || curve.points.length === 0) {
    return {
      valid: false,
      reasonId: 'Kurva belum memiliki titik koordinat (X, Y).',
      reasonEn: 'Curve has no data points.',
    };
  }
  for (let i = 1; i < curve.points.length; i++) {
    if (curve.points[i].x <= curve.points[i - 1].x) {
      return {
        valid: false,
        reasonId: 'Nilai X (Debit / Level) harus menaik secara ketat pada setiap baris.',
        reasonEn: 'X values must strictly increase across all curve points.',
      };
    }
    if (curve.curveType === 'PUMP' && curve.points[i].y >= curve.points[i - 1].y) {
      return {
        valid: false,
        reasonId: 'Pada kurva Pompa, nilai Head (Y) harus menurun seiring kenaikan Debit (X).',
        reasonEn: 'Pump curve Head (Y) values must strictly decrease as Flow (X) increases.',
      };
    }
  }
  if (curve.curveType === 'PUMP' && curve.points.some((p) => p.x < 0 || p.y < 0)) {
    return {
      valid: false,
      reasonId: 'Debit dan Head pompa tidak boleh bernilai negatif.',
      reasonEn: 'Pump flow and head values cannot be negative.',
    };
  }
  return { valid: true };
}

/**
 * Computes allocated Customer Point total base demand mapped per Node ID.
 */
export function computeCustomerDemandByNode(network: HydraulicNetwork): Record<string, number> {
  const map: Record<string, number> = {};
  Object.values(network.customerPoints ?? {}).forEach((cp) => {
    if (cp.enabled === false) return;
    const splits = resolveCustomerAllocationSplits(cp, network.nodes);
    const total =
      cp.demandCategories && cp.demandCategories.length > 0
        ? cp.demandCategories.reduce((s, d) => s + (d.baseDemand || 0), 0)
        : cp.baseDemand || 0;
    for (const s of splits) {
      map[s.nodeId] = (map[s.nodeId] || 0) + total * s.weight;
    }
  });
  return map;
}

/**
 * Computes bounding polygons/circles per named Zone (tag).
 */
export interface ZoneSummary {
  name: string;
  nodeCount: number;
  linkCount: number;
  customerCount: number;
  totalDemand: number;
  hull: Array<{ lat: number; lng: number }>;
  color: string;
}

const ZONE_PALETTE = [
  '#0284c7',
  '#06b6d4',
  '#059669',
  '#d97706',
  '#e11d48',
  '#0ea5e9',
  '#0d9488',
];

function convexHullLatLng(pts: Array<{ lat: number; lng: number }>) {
  if (pts.length <= 2) return pts;
  const sorted = [...pts].sort((a, b) => (a.lng !== b.lng ? a.lng - b.lng : a.lat - b.lat));
  const cross = (o: { lat: number; lng: number }, a: { lat: number; lng: number }, b: { lat: number; lng: number }) =>
    (a.lng - o.lng) * (b.lat - o.lat) - (a.lat - o.lat) * (b.lng - o.lng);

  const lower: typeof pts = [];
  for (const p of sorted) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0) {
      lower.pop();
    }
    lower.push(p);
  }
  const upper: typeof pts = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    const p = sorted[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0) {
      upper.pop();
    }
    upper.push(p);
  }
  upper.pop();
  lower.pop();
  return [...lower, ...upper];
}

export function computeZoneSummaries(network: HydraulicNetwork): ZoneSummary[] {
  const zones = new Map<
    string,
    {
      nodes: NetworkNode[];
      links: number;
      customers: number;
      demand: number;
    }
  >();

  Object.values(network.nodes).forEach((n) => {
    const z = (n.tag || '').trim() || 'DMA Utama';
    const entry = zones.get(z) ?? { nodes: [], links: 0, customers: 0, demand: 0 };
    entry.nodes.push(n);
    if (n.type === 'junction') entry.demand += n.baseDemand;
    zones.set(z, entry);
  });

  Object.values(network.links).forEach((l) => {
    const fromZone = (network.nodes[l.fromNode]?.tag || '').trim() || 'DMA Utama';
    const z = (l.tag || '').trim() || fromZone;
    const entry = zones.get(z);
    if (entry) entry.links++;
  });

  Object.values(network.customerPoints ?? {}).forEach((cp) => {
    const z =
      (cp.zone || '').trim() ||
      (cp.allocatedNodeId ? (network.nodes[cp.allocatedNodeId]?.tag || '').trim() : '') ||
      'DMA Utama';
    const entry = zones.get(z);
    if (entry) {
      entry.customers++;
      entry.demand += cp.baseDemand;
    }
  });

  const summaries: ZoneSummary[] = Array.from(zones.entries()).map(([name, info], idx) => {
    const polyMatch = network.zones?.find(
      (zp) => zp.name.trim().toLowerCase() === name.trim().toLowerCase()
    );
    return {
      name,
      nodeCount: info.nodes.length,
      linkCount: info.links,
      customerCount: info.customers,
      totalDemand: info.demand,
      hull:
        polyMatch && polyMatch.coordinates.length >= 3
          ? polyMatch.coordinates
          : convexHullLatLng(info.nodes.map((n) => ({ lat: n.lat, lng: n.lng }))),
      color: polyMatch?.color || ZONE_PALETTE[idx % ZONE_PALETTE.length],
    };
  });

  if (network.zones && network.zones.length > 0) {
    const seenNames = new Set(summaries.map((s) => s.name.trim().toLowerCase()));
    network.zones.forEach((zp, idx) => {
      const key = zp.name.trim().toLowerCase();
      if (!seenNames.has(key)) {
        seenNames.add(key);
        summaries.push({
          name: zp.name,
          nodeCount: 0,
          linkCount: 0,
          customerCount: 0,
          totalDemand: 0,
          hull: zp.coordinates,
          color: zp.color || ZONE_PALETTE[(summaries.length + idx) % ZONE_PALETTE.length],
        });
      }
    });
  }

  return summaries;
}

export interface ExampleScriptItem {
  id: string;
  title: string;
  titleId?: string;
  description: string;
  descriptionEn?: string;
  code: string;
}

export const INDOPANET_EXAMPLE_SCRIPTS: ExampleScriptItem[] = [
  {
    id: 'select-small-pipes',
    title: 'Select small pipes',
    titleId: 'Pilih pipa berdiameter kecil',
    description: 'Pilih seluruh pipa dengan diameter <= 100 mm.',
    descriptionEn: 'Select all pipes with diameter <= 100 mm.',
    code: `const small = pipes().filter(p => p.diameter <= 100);
select(small.map(p => ({ kind: 'link', id: p.id })));
log(\`Dipilih \${small.length} pipa dengan diameter <= 100.\`);
table(small.map(p => ({ ID: p.id, Diameter: p.diameter, Length: p.length, Status: p.status })));`,
  },
  {
    id: 'length-by-diameter',
    title: 'Pipe length by diameter',
    titleId: 'Rekap panjang pipa per diameter',
    description: 'Rekap total panjang pipa berdasarkan diameter.',
    descriptionEn: 'Summarize total pipe length grouped by diameter.',
    code: `const byDiam = {};
pipes().forEach(p => {
  byDiam[p.diameter] = (byDiam[p.diameter] || 0) + p.length;
});
const rows = Object.entries(byDiam)
  .map(([diam, len]) => ({ Diameter_mm: Number(diam), Total_Length_m: Number(len.toFixed(1)) }))
  .sort((a, b) => a.Diameter_mm - b.Diameter_mm);
table(rows);
log('Rekap panjang pipa selesai.');`,
  },
  {
    id: 'scale-demands',
    title: 'Scale demands by a percentage',
    titleId: 'Skalakan demand (+15%)',
    description: 'Skalakan base demand junction yang terpilih (atau semua) sebesar +15%.',
    descriptionEn: 'Scale base demand on junctions by +15%.',
    code: `const factor = 1.15;
let count = 0;
junctions().forEach(j => {
  j.baseDemand = Number((j.baseDemand * factor).toFixed(3));
  count++;
});
commit();
log(\`Demand pada \${count} junction diskalakan ×\${factor}.\`);`,
  },
  {
    id: 'export-pipes-csv',
    title: 'Export pipes to CSV',
    titleId: 'Ekspor data pipa ke CSV',
    description: 'Buat output CSV dari seluruh pipa lengkap dengan hasil simulasi.',
    descriptionEn: 'Generate a CSV output of all pipes including simulation results.',
    code: `const ts = latestTimestep();
const header = 'id,fromNode,toNode,length,diameter,roughness,flow,velocity';
const rows = pipes().map(p => {
  const r = ts?.links[p.id];
  return [p.id, p.fromNode, p.toNode, p.length, p.diameter, p.roughness, r ? r.flow.toFixed(2) : '', r ? r.velocity.toFixed(2) : ''].join(',');
});
log([header, ...rows].join('\\n'));`,
  },
  {
    id: 'count-by-custom-attr',
    title: 'Count by custom attribute',
    titleId: 'Hitung berdasarkan atribut kustom',
    description: 'Hitung jumlah aset berdasarkan atribut material atau zona.',
    descriptionEn: 'Count pipes grouped by material, custom attribute, or zone.',
    code: `const counts = {};
pipes().forEach(p => {
  const key = p.material || p.customAttributes?.Material || p.tag || 'Belum Diisi';
  counts[key] = (counts[key] || 0) + 1;
});
table(Object.entries(counts).map(([Atribut, Jumlah]) => ({ Atribut, Jumlah })));`,
  },
  {
    id: 'expand-selection-hop',
    title: 'Expand selection by one hop',
    titleId: 'Perluas seleksi satu langkah',
    description: 'Perluas pilihan saat ini satu langkah ke node/link tetangga.',
    descriptionEn: 'Expand the current map selection by one topological hop.',
    code: `const curr = getSelection();
if (curr.length === 0) {
  log('Pilih 1 node atau link terlebih dahulu di peta.');
} else {
  const next = new Set(curr.map(s => s.kind + ':' + s.id));
  links().forEach(l => {
    if (curr.some(s => s.kind === 'node' && (s.id === l.fromNode || s.id === l.toNode))) {
      next.add('link:' + l.id);
      next.add('node:' + l.fromNode);
      next.add('node:' + l.toNode);
    }
    if (curr.some(s => s.kind === 'link' && s.id === l.id)) {
      next.add('node:' + l.fromNode);
      next.add('node:' + l.toNode);
    }
  });
  const items = Array.from(next).map(k => {
    const [kind, ...rest] = k.split(':');
    return { kind, id: rest.join(':') };
  });
  select(items);
  log(\`Pilihan diperluas menjadi \${items.length} aset.\`);
}`,
  },
  {
    id: 'trace-zone',
    title: 'Trace the zone around the selection',
    titleId: 'Telusuri zona DMA dari pilihan',
    description: 'Telusuri sub-jaringan DMA (berhenti pada katup batas atau pipa tertutup).',
    descriptionEn: 'Trace the DMA sub-network bounded by closed links or PRV/PSV valves.',
    code: `const start = getSelection()[0] || { kind: 'node', id: nodes()[0]?.id };
if (!start?.id) {
  log('Tidak ada node di jaringan.');
} else {
  const traced = trace(start.kind, start.id, 'boundary');
  select([
    ...traced.nodeIds.map(id => ({ kind: 'node', id })),
    ...traced.linkIds.map(id => ({ kind: 'link', id })),
  ]);
  log(\`Zona tertelusur: \${traced.nodeIds.length} node, \${traced.linkIds.length} link.\`);
}`,
  },
  {
    id: 'summarise-zones',
    title: 'Summarise each zone',
    titleId: 'Ringkasan tiap zona DMA',
    description: 'Ringkasan node, pipa, pelanggan, dan total demand tiap zona/DMA.',
    descriptionEn: 'Summarize nodes, links, customer points, and total demand per zone.',
    code: `const zs = zones();
table(zs.map(z => ({
  Zona: z.name,
  Node: z.nodeCount,
  Link: z.linkCount,
  Pelanggan: z.customerCount,
  Total_Demand: Number(z.totalDemand.toFixed(2))
})));`,
  },
  {
    id: 'tag-assets-zone',
    title: 'Tag assets with their zone',
    titleId: 'Beri tag zona pada aset',
    description: 'Berikan label zona DMA otomatis ke node berdasarkan keterhubungan sumber.',
    descriptionEn: 'Automatically assign DMA zone tags to untagged nodes.',
    code: `let updated = 0;
nodes().forEach(n => {
  if (!n.tag) {
    n.tag = n.elevation > 760 ? 'DMA Utara' : 'DMA Selatan';
    updated++;
  }
});
commit();
log(\`Ditambahkan tag zona pada \${updated} node.\`);`,
  },
  {
    id: 'network-review-report',
    title: 'Network review report',
    titleId: 'Laporan tinjauan jaringan',
    description: 'Jalankan audit topologi lengkap (orphan, persilangan, konektivitas, atribut).',
    descriptionEn: 'Run a full topology & attribute audit (orphans, crossings, connectivity, attributes).',
    code: `const r = review();
table([
  { Pemeriksaan: 'Orphan Assets', Temuan: r.orphans.length },
  { Pemeriksaan: 'Proximity Check', Temuan: r.proximity.length },
  { Pemeriksaan: 'Crossing Pipes', Temuan: r.crossingPipes.length },
  { Pemeriksaan: 'Connectivity Trace', Temuan: r.disconnectedSubnets.length },
  { Pemeriksaan: 'Model Attributes', Temuan: r.attributeIssues.length },
]);`,
  },
  {
    id: 'upsize-fastest-pipes',
    title: 'Upsize the fastest pipes',
    titleId: 'Perbesar pipa berkecepatan tinggi',
    description: 'Naikkan diameter 1 ukuran ke atas bagi pipa berkecepatan > 1.5 m/s.',
    descriptionEn: 'Increase diameter by +50 mm for pipes with velocity > 1.5 m/s.',
    code: `const ts = latestTimestep();
if (!ts) {
  log('Jalankan Simulasi terlebih dahulu.');
} else {
  let changed = 0;
  pipes().forEach(p => {
    const v = ts.links[p.id]?.velocity || 0;
    if (v > 1.5) {
      p.diameter += 50;
      changed++;
    }
  });
  commit();
  log(\`\${changed} pipa diperbesar +50 mm.\`);
}`,
  },
  {
    id: 'impact-closing-pipes',
    title: 'Impact of closing the selected pipes',
    titleId: 'Dampak penutupan pipa terpilih',
    description: 'Cek jumlah node yang berisiko terputus jika pipa terpilih ditutup.',
    descriptionEn: 'Check how many sub-networks become isolated if selected pipes are closed.',
    code: `const selLinks = getSelection().filter(s => s.kind === 'link');
if (selLinks.length === 0) {
  log('Pilih minimal 1 pipa di peta.');
} else {
  const r = review();
  log(\`Pipa dipilih: \${selLinks.map(s => s.id).join(', ')}. Sub-jaringan terisolasi saat ini: \${r.disconnectedSubnets.length}\`);
}`,
  },
  {
    id: 'where-water-from',
    title: 'Where does this node get its water?',
    titleId: 'Telusuri sumber air ke node',
    description: 'Temukan jalur suplai hidrolik terdekat dari reservoir menuju node terpilih.',
    descriptionEn: 'Find the shortest active hydraulic supply path from a source to the selected node.',
    code: `const selNode = getSelection().find(s => s.kind === 'node')?.id || junctions()[0]?.id;
const res = nodes().find(n => n.type === 'reservoir' || n.type === 'tank')?.id;
if (selNode && res) {
  const path = findPath(res, selNode);
  if (path) {
    select(path.nodeIds.map(id => ({ kind: 'node', id })));
    log(\`Jalur dari \${res} ke \${selNode}: \${path.nodeIds.join(' → ')}\`);
  } else {
    log('Tidak ada jalur aktif menuju node ini.');
  }
}`,
  },
  {
    id: 'renew-oldest-pipes',
    title: 'Renew the oldest pipes',
    titleId: 'Perbarui kekasaran pipa lama',
    description: 'Identifikasi dan perbarui kekasaran pipa lama (installYear < 1995).',
    descriptionEn: 'Identify older pipes (installYear < 1995) and restore Hazen-Williams C=135.',
    code: `let renewed = 0;
pipes().forEach(p => {
  if ((p.installYear || 2015) < 1995) {
    p.roughness = 135;
    renewed++;
  }
});
commit();
log(\`\${renewed} pipa tua diperbarui kekasarannya menjadi C=135.\`);`,
  },
  {
    id: 'infer-missing-attributes',
    title: 'Infer missing pipe attributes',
    titleId: 'Lengkapi atribut pipa yang kosong',
    description: 'Isi material default dan tahun pasang untuk pipa yang belum lengkap.',
    descriptionEn: 'Fill missing default material and install year values for pipes.',
    code: `let filled = 0;
pipes().forEach(p => {
  if (!p.material) {
    p.material = p.diameter >= 200 ? 'HDPE / Steel' : 'PVC SNI';
    filled++;
  }
  if (!p.installYear) {
    p.installYear = 2018;
  }
});
commit();
log(\`Atribut default diisi untuk \${filled} pipa.\`);`,
  },
  {
    id: 'pattern-curve-usage',
    title: 'Pattern and curve usage',
    titleId: 'Audit pemakaian pola & kurva',
    description: 'Audit pemakaian Pattern dan Curve di seluruh node & pompa.',
    descriptionEn: 'Audit demand pattern usage across all junctions.',
    code: `const patUse = {};
junctions().forEach(j => {
  const k = j.patternId || '(Tanpa Pola)';
  patUse[k] = (patUse[k] || 0) + 1;
});
table(Object.entries(patUse).map(([Pattern, Junction_Count]) => ({ Pattern, Junction_Count })));`,
  },
  {
    id: 'find-critical-pipes',
    title: 'Find critical pipes in network',
    titleId: 'Temukan pipa kritis di jaringan',
    description: 'Analisis pipa kritis (single-point-of-failure) via network.trace, pilih di peta, dan lampirkan CSV.',
    descriptionEn: 'Find critical single-point-of-failure pipes via network.trace, select them on map, and attach CSV.',
    code: `const sources = [...network.reservoirs(), ...network.tanks()];
const allJunctions = network.junctions();
if (sources.length === 0 || allJunctions.length === 0) {
  log('Perlu minimal 1 reservoir/tank dan 1 junction untuk analisis pipa kritis.');
} else {
  const baseline = new Set();
  sources.forEach(s => {
    network.trace('node', s.id, 'connected').nodeIds.forEach(id => baseline.add(id));
  });
  const ts = latestTimestep();
  const critical = [];
  network.pipes().forEach(p => {
    if (p.status === 'Closed') return;
    const reachable = new Set();
    sources.forEach(s => {
      network.trace({ startId: s.id, kind: 'node', mode: 'connected', excludedLinkIds: [p.id] })
        .nodeIds.forEach(id => reachable.add(id));
    });
    const lost = allJunctions.filter(j => baseline.has(j.id) && !reachable.has(j.id));
    if (lost.length > 0) {
      const lostDemand = lost.reduce((acc, j) => acc + Math.max(0, j.baseDemand || 0), 0);
      critical.push({
        Pipe_ID: p.id,
        From_To: \`\${p.fromNode} -> \${p.toNode}\`,
        Diameter_mm: p.diameter,
        Lost_Junctions: lost.length,
        Lost_Demand: Number(lostDemand.toFixed(2)),
        Flow: ts?.links[p.id] ? Number(Math.abs(ts.links[p.id].flow).toFixed(2)) : '-',
        Affected_Nodes: lost.slice(0, 6).map(j => j.id).join(', ') + (lost.length > 6 ? '…' : ''),
      });
    }
  });
  critical.sort((a, b) => b.Lost_Demand - a.Lost_Demand || b.Lost_Junctions - a.Lost_Junctions);
  selection.set(critical.map(c => ({ kind: 'link', id: c.Pipe_ID })));
  table(critical);
  const csvHeader = 'Pipe_ID,From_To,Diameter_mm,Lost_Junctions,Lost_Demand,Flow,Affected_Nodes';
  const csvLines = critical.map(c =>
    [c.Pipe_ID, \`"\${c.From_To}"\`, c.Diameter_mm, c.Lost_Junctions, c.Lost_Demand, c.Flow, \`"\${c.Affected_Nodes}"\`].join(',')
  );
  ui.attachFile('critical_pipes.csv', [csvHeader, ...csvLines].join('\\n'), 'text/csv;charset=utf-8');
  log(\`Ditemukan \${critical.length} pipa kritis (single point of failure) dari \${network.pipes().length} pipa.\`);
}`,
  },
];

export interface ScriptAttachedFile {
  id: string;
  filename: string;
  content: string;
  mimeType: string;
  sizeBytes: number;
}

export interface ScriptExecutionResult {
  logs: string[];
  tableRows: Array<Record<string, string | number>> | null;
  attachedFiles: ScriptAttachedFile[];
  durationMs: number;
  executedAt: string;
  code?: string;
  toastMessage?: string;
  error?: string;
  modifiedNetwork?: HydraulicNetwork;
  newSelection?: Array<{ kind: 'node' | 'link'; id: string }>;
}

function inferScriptMimeType(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.csv')) return 'text/csv;charset=utf-8';
  if (lower.endsWith('.geojson')) return 'application/geo+json;charset=utf-8';
  if (lower.endsWith('.json')) return 'application/json;charset=utf-8';
  if (lower.endsWith('.inp') || lower.endsWith('.rpt') || lower.endsWith('.txt')) {
    return 'text/plain;charset=utf-8';
  }
  return 'text/plain;charset=utf-8';
}

function normalizeScriptSelectionItems(
  input: unknown,
  draft: HydraulicNetwork
): Array<{ kind: 'node' | 'link'; id: string }> {
  const rawList = Array.isArray(input) ? input : input ? [input] : [];
  const seen = new Set<string>();
  const resolved: Array<{ kind: 'node' | 'link'; id: string }> = [];

  for (const item of rawList) {
    if (typeof item === 'string') {
      const id = item.trim();
      if (!id) continue;
      const kind: 'node' | 'link' | null = draft.nodes[id]
        ? 'node'
        : draft.links[id]
          ? 'link'
          : null;
      if (!kind) continue;
      const key = `${kind}:${id}`;
      if (!seen.has(key)) {
        seen.add(key);
        resolved.push({ kind, id });
      }
      continue;
    }
    if (item && typeof item === 'object') {
      const rec = item as { kind?: unknown; id?: unknown };
      const id = typeof rec.id === 'string' ? rec.id.trim() : '';
      if (!id) continue;
      const kind: 'node' | 'link' | null =
        rec.kind === 'node' || rec.kind === 'link'
          ? rec.kind
          : draft.nodes[id]
            ? 'node'
            : draft.links[id]
              ? 'link'
              : null;
      if (!kind) continue;
      const key = `${kind}:${id}`;
      if (!seen.has(key)) {
        seen.add(key);
        resolved.push({ kind, id });
      }
    }
  }
  return resolved;
}

const MAX_SCRIPT_LENGTH = 100_000;

const FORBIDDEN_SCRIPT_IDENTIFIERS =
  /\b(?:eval|Function|AsyncFunction|GeneratorFunction|Proxy|Reflect|WebAssembly|window|document|globalThis|self|top|parent|frames|location|history|navigator|localStorage|sessionStorage|indexedDB|caches|cookieStore|fetch|XMLHttpRequest|WebSocket|EventSource|Worker|SharedWorker|ServiceWorker|importScripts|require|process|module|exports|Buffer|setTimeout|setInterval|queueMicrotask|alert|confirm|prompt|postMessage|atob|btoa|__proto__|prototype|getPrototypeOf|setPrototypeOf|getOwnPropertyDescriptor|getOwnPropertyDescriptors|getOwnPropertyNames|getOwnPropertySymbols|defineProperty|defineProperties|fromCharCode|fromCodePoint|debugger)\b/;

const FORBIDDEN_SCRIPT_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /\\u(?:\{[0-9a-fA-F]+\}|[0-9a-fA-F]{4})|\\x[0-9a-fA-F]{2}/, reason: 'Unicode/hex escape sequences are not permitted' },
  { re: /\bimport\s*\(/, reason: 'Dynamic import() is not permitted' },
  { re: /\.constructor\b/, reason: 'Constructor access is not permitted' },
  { re: /\bwith\s*\(/, reason: 'with() statement is not permitted' },
  {
    re: /(['"`])(?:constructor|__proto__|prototype|fetch|eval|Function|localStorage|sessionStorage|indexedDB|document|window|globalThis)\1/,
    reason: 'String references to restricted runtime properties are not permitted',
  },
];

function stripCommentsAndStringsForGuard(code: string): string {
  // Remove comments and replace string/template literals with empty quotes
  // so legitimate log messages containing words like "document" are allowed.
  return code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n\r]*/g, ' ')
    .replace(/`(?:\\[\s\S]|[^`\\])*`/g, '""')
    .replace(/"(?:\\.|[^"\\\n\r])*"/g, '""')
    .replace(/'(?:\\.|[^'\\\n\r])*'/g, '""');
}

function validateScriptSafety(code: string): string | null {
  if (typeof code !== 'string') return 'Script must be a string';
  if (code.length > MAX_SCRIPT_LENGTH) {
    return `Script exceeds maximum allowed length (${MAX_SCRIPT_LENGTH} chars)`;
  }
  const strippedCommentsOnly = code
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/[^\n\r]*/g, ' ');
  for (const rule of FORBIDDEN_SCRIPT_PATTERNS) {
    if (rule.re.test(strippedCommentsOnly)) {
      return `Blocked script construct: ${rule.reason}`;
    }
  }
  const codeOnly = stripCommentsAndStringsForGuard(code);
  const forbiddenMatch = codeOnly.match(FORBIDDEN_SCRIPT_IDENTIFIERS);
  if (forbiddenMatch) {
    return `Blocked script identifier: "${forbiddenMatch[0]}" is not allowed in the restricted runner`;
  }
  return null;
}

const SAFE_SCRIPT_OBJECT = Object.freeze({
  keys: Object.keys,
  values: Object.values,
  entries: Object.entries,
  assign: Object.assign,
  fromEntries: Object.fromEntries,
  freeze: Object.freeze,
  is: Object.is,
  hasOwn: (obj: object, key: PropertyKey) => Object.prototype.hasOwnProperty.call(obj, key),
});

const SHADOWED_SCRIPT_GLOBALS = [
  'window',
  'document',
  'globalThis',
  'self',
  'top',
  'parent',
  'frames',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'EventSource',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'caches',
  'cookieStore',
  'navigator',
  'location',
  'history',
  'process',
  'require',
  'module',
  'exports',
  'Buffer',
  'Proxy',
  'Reflect',
  'WebAssembly',
  'Worker',
  'SharedWorker',
  'ServiceWorker',
  'importScripts',
  'setTimeout',
  'setInterval',
  'queueMicrotask',
  'alert',
  'confirm',
  'prompt',
  'postMessage',
  'atob',
  'btoa',
  'Function',
] as const;

export function runEpanetScript(
  code: string,
  network: HydraulicNetwork,
  simResult: SimulationResult | null,
  timestepIndex: number,
  currentSelection: Array<{ kind: 'node' | 'link'; id: string }>,
  findPathFn: (fromId: string, toId: string) => { nodeIds: string[]; linkIds: string[] } | null
): ScriptExecutionResult {
  const startTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const executedAt = new Date().toISOString();
  // Deep clone network so scripts can safely mutate copies and call commit()
  const draft: HydraulicNetwork = JSON.parse(JSON.stringify(network));
  const logs: string[] = [];
  const attachedFiles: ScriptAttachedFile[] = [];
  let tableRows: Array<Record<string, string | number>> | null = null;
  let committed = false;
  let newSelection: Array<{ kind: 'node' | 'link'; id: string }> | undefined;
  let toastMessage: string | undefined;

  const activeTs = simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0];

  const appendLog = (prefix: string, args: unknown[]) => {
    const line = args
      .map((a) => {
        if (a instanceof Error) return a.message;
        if (typeof a === 'object' && a !== null) {
          try {
            return JSON.stringify(a);
          } catch {
            return String(a);
          }
        }
        return String(a);
      })
      .join(' ');
    logs.push(prefix ? `${prefix} ${line}` : line);
  };

  const runTrace = (
    arg1:
      | 'node'
      | 'link'
      | string
      | {
          startId: string;
          kind?: 'node' | 'link';
          mode?: 'connected' | TraceMode;
          excludedLinkIds?: string[];
        },
    arg2?: string | 'connected' | TraceMode,
    arg3?: 'connected' | TraceMode
  ) => {
    if (arg1 && typeof arg1 === 'object') {
      const id = String(arg1.startId || '');
      const kind: 'node' | 'link' =
        arg1.kind === 'node' || arg1.kind === 'link'
          ? arg1.kind
          : draft.links[id] && !draft.nodes[id]
            ? 'link'
            : 'node';
      const mode = arg1.mode ?? 'boundary';
      const excluded =
        Array.isArray(arg1.excludedLinkIds) && arg1.excludedLinkIds.length > 0
          ? new Set(arg1.excludedLinkIds.map(String))
          : undefined;
      return traceNetwork(draft, kind, id, mode, activeTs, excluded);
    }

    if ((arg1 === 'node' || arg1 === 'link') && typeof arg2 === 'string' && !draft.nodes[arg1] && !draft.links[arg1]) {
      return traceNetwork(draft, arg1, arg2, (arg3 as 'connected' | TraceMode) || 'boundary', activeTs);
    }

    const startId = String(arg1 || '');
    const inferredKind: 'node' | 'link' = draft.links[startId] && !draft.nodes[startId] ? 'link' : 'node';
    const mode = (typeof arg2 === 'string' ? arg2 : 'boundary') as 'connected' | TraceMode;
    return traceNetwork(draft, inferredKind, startId, mode, activeTs);
  };

  const api = {
    nodes: () => Object.values(draft.nodes),
    junctions: () => Object.values(draft.nodes).filter((n) => n.type === 'junction'),
    links: () => Object.values(draft.links),
    pipes: () => Object.values(draft.links).filter((l) => l.type === 'pipe'),
    pumps: () => Object.values(draft.links).filter((l) => l.type === 'pump'),
    valves: () => Object.values(draft.links).filter((l) => l.type === 'valve'),
    customerPoints: () => Object.values(draft.customerPoints ?? {}),
    latestTimestep: () => activeTs ?? null,
    results: simResult,
    review: () => runNetworkReview(draft),
    zones: () => computeZoneSummaries(draft),
    trace: (kind: 'node' | 'link', id: string, mode: 'connected' | TraceMode = 'boundary') =>
      traceNetwork(draft, kind, id, mode, activeTs),
    findPath: findPathFn,
    getSelection: () => currentSelection,
    select: (items: Array<{ kind: 'node' | 'link'; id: string }>) => {
      newSelection = normalizeScriptSelectionItems(items, draft);
    },
    commit: () => {
      committed = true;
    },
    log: (...args: unknown[]) => appendLog('', args),
    table: (rows: Array<Record<string, string | number>>) => {
      if (Array.isArray(rows)) tableRows = rows;
    },
    network: {
      name: draft.name,
      options: draft.options,
      raw: draft,
      nodes: () => Object.values(draft.nodes),
      junctions: () => Object.values(draft.nodes).filter((n) => n.type === 'junction'),
      reservoirs: () => Object.values(draft.nodes).filter((n) => n.type === 'reservoir'),
      tanks: () => Object.values(draft.nodes).filter((n) => n.type === 'tank'),
      links: () => Object.values(draft.links),
      pipes: () => Object.values(draft.links).filter((l) => l.type === 'pipe'),
      pumps: () => Object.values(draft.links).filter((l) => l.type === 'pump'),
      valves: () => Object.values(draft.links).filter((l) => l.type === 'valve'),
      customerPoints: () => Object.values(draft.customerPoints ?? {}),
      getNode: (id: string) => draft.nodes[id] ?? null,
      getLink: (id: string) => draft.links[id] ?? null,
      zones: () => computeZoneSummaries(draft),
      review: () => runNetworkReview(draft),
      findPath: findPathFn,
      trace: runTrace,
      commit: () => {
        committed = true;
      },
    },
    selection: {
      get: () => currentSelection,
      set: (items: unknown) => {
        newSelection = normalizeScriptSelectionItems(items, draft);
        return newSelection;
      },
      clear: () => {
        newSelection = [];
        return [];
      },
    },
    ui: {
      log: (...args: unknown[]) => appendLog('', args),
      table: (rows: Array<Record<string, string | number>>) => {
        if (Array.isArray(rows)) tableRows = rows;
      },
      toast: (msg: string) => {
        toastMessage = String(msg ?? '');
        if (toastMessage) logs.push(toastMessage);
      },
      attachFile: (filename: string, content: unknown, mimeType?: string) => {
        const cleanName =
          String(filename || 'script_output.txt')
            .trim()
            .replace(/^.*[\\/]/, '') || 'script_output.txt';
        const strContent =
          typeof content === 'string'
            ? content
            : JSON.stringify(content ?? '', null, 2);
        const resolvedMime = mimeType || inferScriptMimeType(cleanName);
        const sizeBytes = new TextEncoder().encode(strContent).length;
        const file: ScriptAttachedFile = {
          id: `file_${attachedFiles.length + 1}_${cleanName}`,
          filename: cleanName,
          content: strContent,
          mimeType: resolvedMime,
          sizeBytes,
        };
        attachedFiles.push(file);
        return file;
      },
    },
    console: {
      log: (...args: unknown[]) => appendLog('', args),
      info: (...args: unknown[]) => appendLog('', args),
      warn: (...args: unknown[]) => appendLog('[WARN]', args),
      error: (...args: unknown[]) => appendLog('[ERROR]', args),
    },
  };

  const safetyError = validateScriptSafety(code);
  if (safetyError) {
    const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      logs,
      tableRows,
      attachedFiles,
      durationMs: Math.max(0, Math.round(endTime - startTime)),
      executedAt,
      code,
      toastMessage,
      error: safetyError,
    };
  }

  try {
    const fn = new Function(
      'nodes',
      'junctions',
      'links',
      'pipes',
      'pumps',
      'valves',
      'customerPoints',
      'latestTimestep',
      'results',
      'review',
      'zones',
      'trace',
      'findPath',
      'getSelection',
      'select',
      'commit',
      'log',
      'table',
      'network',
      'selection',
      'ui',
      'console',
      'Object',
      ...SHADOWED_SCRIPT_GLOBALS,
      `"use strict";\n${code}`
    );
    fn(
      api.nodes,
      api.junctions,
      api.links,
      api.pipes,
      api.pumps,
      api.valves,
      api.customerPoints,
      api.latestTimestep,
      api.results,
      api.review,
      api.zones,
      api.trace,
      api.findPath,
      api.getSelection,
      api.select,
      api.commit,
      api.log,
      api.table,
      api.network,
      api.selection,
      api.ui,
      api.console,
      SAFE_SCRIPT_OBJECT,
      ...SHADOWED_SCRIPT_GLOBALS.map(() => undefined)
    );

    const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      logs,
      tableRows,
      attachedFiles,
      durationMs: Math.max(0, Math.round(endTime - startTime)),
      executedAt,
      code,
      toastMessage,
      modifiedNetwork: committed ? draft : undefined,
      newSelection,
    };
  } catch (err) {
    const endTime = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      logs,
      tableRows,
      attachedFiles,
      durationMs: Math.max(0, Math.round(endTime - startTime)),
      executedAt,
      code,
      toastMessage,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Deterministic Natural-Language-to-Script Assistant for Indopanet Scripting API.
 * Converts Indonesian/English hydraulic engineering prompts into runnable JavaScript.
 */
export function generateScriptFromPrompt(
  prompt: string,
  network: HydraulicNetwork,
  lang: 'id' | 'en' = 'id'
): { code: string; summary: string } {
  const isEn = lang === 'en';
  const q = prompt.trim().toLowerCase();

  // 1. Velocity / fast pipes / upsize
  if (
    q.includes('kecepatan') ||
    q.includes('velocity') ||
    q.includes('cepat') ||
    q.includes('perbesar') ||
    q.includes('upsize')
  ) {
    const thresholdMatch = q.match(/(\d+(?:[.,]\d+)?)\s*(?:m\/s|ms)?/);
    const threshold = thresholdMatch ? Number(thresholdMatch[1].replace(',', '.')) : 1.5;
    if (q.includes('naik') || q.includes('perbesar') || q.includes('upsize') || q.includes('ubah')) {
      return {
        summary: isEn
          ? `Upsize diameter by +50 mm for pipes with velocity > ${threshold} m/s`
          : `Naikkan diameter +50 mm untuk pipa dengan kecepatan > ${threshold} m/s`,
        code: `const ts = latestTimestep();
if (!ts) {
  log('${isEn ? 'Run Simulation first so pipe velocities are available.' : 'Jalankan Simulasi terlebih dahulu agar kecepatan pipa tersedia.'}');
} else {
  let updated = 0;
  const rows = [];
  pipes().forEach(p => {
    const v = ts.links[p.id]?.velocity || 0;
    if (v > ${threshold}) {
      const oldD = p.diameter;
      p.diameter += 50;
      updated++;
      rows.push({ Pipe: p.id, V_ms: Number(v.toFixed(2)), Old_Diam: oldD, New_Diam: p.diameter });
    }
  });
  commit();
  if (rows.length > 0) table(rows);
  log(\`${isEn ? '${updated} pipe(s) upsized by +50 mm' : '${updated} pipa diperbesar +50 mm'} (v > ${threshold} m/s).\`);
}`,
      };
    }
    return {
      summary: isEn
        ? `Find pipes with velocity above ${threshold} m/s`
        : `Cari pipa dengan kecepatan di atas ${threshold} m/s`,
      code: `const ts = latestTimestep();
if (!ts) {
  log('${isEn ? 'Run Simulation first.' : 'Jalankan Simulasi terlebih dahulu.'}');
} else {
  const fast = pipes().filter(p => (ts.links[p.id]?.velocity || 0) > ${threshold});
  select(fast.map(p => ({ kind: 'link', id: p.id })));
  table(fast.map(p => ({
    Pipe: p.id,
    Diameter_mm: p.diameter,
    Flow: Number((ts.links[p.id]?.flow || 0).toFixed(2)),
    Velocity_ms: Number((ts.links[p.id]?.velocity || 0).toFixed(2)),
  })));
  log(\`${isEn ? 'Found ${fast.length} pipe(s) with velocity' : 'Ditemukan ${fast.length} pipa dengan kecepatan'} > ${threshold} m/s.\`);
}`,
    };
  }

  // 2. Low / critical pressure junctions
  if (q.includes('tekanan') || q.includes('pressure') || q.includes('kritis') || q.includes('rendah') || q.includes('low')) {
    const pMatch = q.match(/(\d+(?:[.,]\d+)?)\s*(?:m|bar|psi)?/);
    const limit = pMatch ? Number(pMatch[1].replace(',', '.')) : 15;
    return {
      summary: isEn
        ? `Identify junctions with pressure below ${limit}`
        : `Identifikasi junction bertekanan di bawah ${limit}`,
      code: `const ts = latestTimestep();
if (!ts) {
  log('${isEn ? 'Run Simulation first.' : 'Jalankan Simulasi terlebih dahulu.'}');
} else {
  const low = junctions().filter(j => (ts.nodes[j.id]?.pressure ?? 999) < ${limit});
  select(low.map(j => ({ kind: 'node', id: j.id })));
  table(low.map(j => ({
    Junction: j.id,
    Zone: j.tag || '-',
    Elevation: j.elevation,
    Pressure: Number((ts.nodes[j.id]?.pressure ?? 0).toFixed(2)),
  })));
  log(\`${isEn ? 'Found ${low.length} junction(s) with pressure' : 'Ditemukan ${low.length} junction dengan tekanan'} < ${limit}.\`);
}`,
    };
  }

  // 3. Scale demand
  if (q.includes('demand') || q.includes('kebutuhan') || q.includes('beban') || q.includes('naikkan') || q.includes('skala') || q.includes('scale')) {
    const pctMatch = q.match(/(\d+(?:[.,]\d+)?)\s*%/);
    const pct = pctMatch ? Number(pctMatch[1].replace(',', '.')) : 15;
    const factor = q.includes('turun') || q.includes('kurang') || q.includes('reduce') ? 1 - pct / 100 : 1 + pct / 100;
    return {
      summary: isEn
        ? `Scale demand across all junctions by factor ×${factor.toFixed(2)}`
        : `Skalakan demand seluruh junction dengan faktor ×${factor.toFixed(2)}`,
      code: `const factor = ${factor.toFixed(3)};
let count = 0;
junctions().forEach(j => {
  j.baseDemand = Number((j.baseDemand * factor).toFixed(3));
  count++;
});
commit();
log(\`${isEn ? 'Scaled base demand on ${count} junction(s) by ×${factor}.' : 'Base demand pada ${count} junction disesuaikan ×${factor}.'}\`);`,
    };
  }

  // 4. Diameter replacement / small pipes
  if (q.includes('diameter') || q.includes('pipa kecil') || q.includes('small pipe') || q.includes('100')) {
    const nums = q.match(/\d+/g)?.map(Number) ?? [100, 150];
    const fromD = nums[0] ?? 100;
    const toD = nums[1] ?? fromD + 50;
    return {
      summary: isEn
        ? `Upgrade pipes with diameter <= ${fromD} mm to ${toD} mm`
        : `Upgrade pipa berdiameter <= ${fromD} mm menjadi ${toD} mm`,
      code: `let changed = 0;
const rows = [];
pipes().forEach(p => {
  if (p.diameter <= ${fromD}) {
    const prev = p.diameter;
    p.diameter = ${toD};
    changed++;
    rows.push({ Pipe: p.id, Before_mm: prev, After_mm: p.diameter, Length_m: p.length });
  }
});
commit();
table(rows);
log(\`${isEn ? '${changed} pipe(s) <= ${fromD} mm updated to ${toD} mm.' : '${changed} pipa <= ${fromD} mm diperbarui menjadi ${toD} mm.'}\`);`,
    };
  }

  // 5. Roughness / pipe aging / C value
  if (q.includes('kekasaran') || q.includes('roughness') || q.includes('tua') || q.includes('old') || q.includes('hdpe') || q.includes('pvc')) {
    const cVal = q.includes('hdpe') ? 145 : q.includes('pvc') ? 140 : 130;
    return {
      summary: isEn
        ? `Standardize pipe roughness (C=${cVal}) & fill material`
        : `Standarisasi kekasaran pipa (C=${cVal}) & lengkapi material`,
      code: `let count = 0;
pipes().forEach(p => {
  p.roughness = ${cVal};
  if (!p.material) p.material = '${q.includes('hdpe') ? 'HDPE PN10' : 'PVC SNI'}';
  count++;
});
commit();
log(\`${isEn ? 'Roughness on ${count} pipe(s) set to C=' : 'Kekasaran ${count} pipa disetel ke C='}${cVal}.\`);`,
    };
  }

  // 6. Critical pipes / single point of failure / trace
  if (
    q.includes('pipa kritis') ||
    q.includes('critical pipe') ||
    q.includes('single point') ||
    q.includes('kritis')
  ) {
    const preset = INDOPANET_EXAMPLE_SCRIPTS.find((s) => s.id === 'find-critical-pipes');
    if (preset) {
      return {
        summary: isEn
          ? 'Identify critical single-point-of-failure pipes via network.trace & export CSV'
          : 'Identifikasi pipa kritis (single point of failure) via network.trace & ekspor CSV',
        code: preset.code,
      };
    }
  }

  // 7. Zone summary / review / topology fallback
  if (q.includes('review') || q.includes('cek') || q.includes('audit') || q.includes('error')) {
    return {
      summary: isEn
        ? 'Full network topology audit (Orphans, Crossings, Connectivity)'
        : 'Audit topologi jaringan lengkap (Orphan, Crossing, Connectivity)',
      code: `const r = review();
table([
  { Check: 'Orphan Assets', Issues: r.orphans.length },
  { Check: 'Proximity Check', Issues: r.proximity.length },
  { Check: 'Crossing Pipes', Issues: r.crossingPipes.length },
  { Check: 'Connectivity Trace', Issues: r.disconnectedSubnets.length },
  { Check: 'Model Attributes', Issues: r.attributeIssues.length },
]);
log('${isEn ? 'Network topology audit completed.' : 'Audit topologi jaringan selesai.'}');`,
    };
  }

  // Default: comprehensive DMA summary matching active network
  const zoneCount = computeZoneSummaries(network).length;
  return {
    summary: isEn
      ? `Network summary (${Object.keys(network.links).length} links, ${zoneCount} DMA zones)`
      : `Ringkasan jaringan (${Object.keys(network.links).length} link, ${zoneCount} zona DMA)`,
    code: `const ts = latestTimestep();
const zs = zones();
table(zs.map(z => ({
  Zone: z.name,
  Nodes: z.nodeCount,
  Links: z.linkCount,
  Customers: z.customerCount,
  Total_Demand: Number(z.totalDemand.toFixed(2)),
})));
log(\`${isEn ? 'Summarized ${zs.length} zone(s).' : 'Ringkasan ${zs.length} zona selesai.'} \${ts ? '${isEn ? 'Min pressure: ' : 'Tekanan min: '}' + ts.minPressure.toFixed(2) : '${isEn ? 'Not simulated yet.' : 'Belum disimulasikan.'}'}\`);`,
  };
}

