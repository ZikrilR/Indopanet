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

function getLinkPolyline(network: HydraulicNetwork, link: NetworkLink) {
  const from = network.nodes[link.fromNode];
  const to = network.nodes[link.toNode];
  if (!from || !to) return [];
  return [
    { lat: from.lat, lng: from.lng },
    ...link.vertices,
    { lat: to.lat, lng: to.lng },
  ];
}

function pointToSegmentMeters(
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
 * Automated EPANET-js Network Review engine:
 * checks Orphan Assets, Proximity Checks, Crossing Pipes, Connectivity Trace, and Model Attributes.
 */
export function runNetworkReview(
  network: HydraulicNetwork,
  proximityToleranceMeters = 12
): NetworkReviewReport {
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
        title: `Node terisolasi: ${n.id}`,
        detail: `${n.type} ini tidak terhubung ke pipa, pompa, atau katup mana pun.`,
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
        title: `Customer point belum dialokasikan: ${cp.label || cp.id}`,
        detail: `Titik pelanggan (${cp.baseDemand} ${network.options.flowUnits}) belum tersambung ke junction.`,
        assetKind: 'customer',
        assetId: cp.id,
        lat: cp.lat,
        lng: cp.lng,
      });
    }
  });

  // 2. Proximity checks (nearby nodes not directly connected or very close nodes)
  const nodesArr = Object.values(network.nodes);
  const directPairs = new Set<string>();
  links.forEach((l) => {
    directPairs.add(`${l.fromNode}::${l.toNode}`);
    directPairs.add(`${l.toNode}::${l.fromNode}`);
  });

  for (let i = 0; i < nodesArr.length; i++) {
    for (let j = i + 1; j < nodesArr.length; j++) {
      const a = nodesArr[i];
      const b = nodesArr[j];
      const dist = calculatePolylineLengthMeters([a, b]);
      if (dist < proximityToleranceMeters && !directPairs.has(`${a.id}::${b.id}`)) {
        proximity.push({
          id: `prox-${a.id}-${b.id}`,
          category: 'proximity',
          severity: 'warning',
          title: `Node terlalu berdekatan: ${a.id} & ${b.id}`,
          detail: `Jarak hanya ${dist.toFixed(1)} m tanpa sambungan langsung.`,
          assetKind: 'node',
          assetId: a.id,
          secondaryAssetId: b.id,
          lat: a.lat,
          lng: a.lng,
        });
      }
    }
  }

  // 3. Crossing pipes without intersection node
  for (let i = 0; i < links.length; i++) {
    const la = links[i];
    const polyA = getLinkPolyline(network, la);
    if (polyA.length < 2) continue;

    for (let j = i + 1; j < links.length; j++) {
      const lb = links[j];
      if (
        la.fromNode === lb.fromNode ||
        la.fromNode === lb.toNode ||
        la.toNode === lb.fromNode ||
        la.toNode === lb.toNode
      ) {
        continue;
      }
      const polyB = getLinkPolyline(network, lb);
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
          title: `Persilangan link: ${la.id} × ${lb.id}`,
          detail: 'Kedua jalur bersilangan tanpa node simpul (intersection).',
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
      title: 'Tidak ada sumber air (Reservoir / Tangki)',
      detail: 'Jaringan membutuhkan minimal 1 Reservoir atau Tangki agar simulasi dapat diselesaikan.',
    });
  } else {
    nodesArr.forEach((n) => {
      if (!supplied.has(n.id) && (degree[n.id] || 0) > 0) {
        disconnectedSubnets.push({
          id: `conn-unsupplied-${n.id}`,
          category: 'connectivity',
          severity: 'error',
          title: `Sub-jaringan tidak terhubung sumber: ${n.id}`,
          detail: 'Node terputus dari Reservoir/Tangki (periksa pipa/katup tertutup).',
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
          title: `Diameter tidak valid pada pipa ${l.id}`,
          detail: `Diameter saat ini ${l.diameter}; harus lebih dari 0.`,
          assetKind: 'link',
          assetId: l.id,
        });
      }
      if (l.length <= 0) {
        attributeIssues.push({
          id: `attr-len-${l.id}`,
          category: 'attribute',
          severity: 'error',
          title: `Panjang tidak valid pada pipa ${l.id}`,
          detail: `Panjang pipa harus lebih besar dari 0.`,
          assetKind: 'link',
          assetId: l.id,
        });
      }
      if (l.roughness <= 0) {
        attributeIssues.push({
          id: `attr-rough-neg-${l.id}`,
          category: 'attribute',
          severity: 'error',
          title: `Kekasaran tidak valid pada pipa ${l.id}`,
          detail: `Nilai kekasaran (${l.roughness}) harus bernilai positif.`,
          assetKind: 'link',
          assetId: l.id,
        });
      } else if (formula === 'H-W' && (l.roughness < 40 || l.roughness > 160)) {
        attributeIssues.push({
          id: `attr-rough-hw-${l.id}`,
          category: 'attribute',
          severity: 'warning',
          title: `Kekasaran Hazen-Williams tidak lazim: ${l.id}`,
          detail: `Nilai C = ${l.roughness} berada di luar rentang umum pipa distribusi air (40–160).`,
          assetKind: 'link',
          assetId: l.id,
        });
      } else if (formula === 'D-W' && l.roughness > 25) {
        attributeIssues.push({
          id: `attr-rough-dw-${l.id}`,
          category: 'attribute',
          severity: 'warning',
          title: `Kekasaran Darcy-Weisbach terlalu tinggi: ${l.id}`,
          detail: `Nilai ε = ${l.roughness} mm kemungkinan keliru (tertinggal skala Hazen-Williams?).`,
          assetKind: 'link',
          assetId: l.id,
        });
      } else if (formula === 'C-M' && l.roughness > 0.1) {
        attributeIssues.push({
          id: `attr-rough-cm-${l.id}`,
          category: 'attribute',
          severity: 'warning',
          title: `Kekasaran Chezy-Manning tidak lazim: ${l.id}`,
          detail: `Nilai n = ${l.roughness} melebihi rentang umum pipa tertutup (0.008–0.05).`,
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
          title: `Kurva/Daya pompa belum diatur: ${l.id}`,
          detail: 'Pilih Pump Curve atau isi nilai Power (kW/HP).',
          assetKind: 'link',
          assetId: l.id,
        });
      }
    } else if (l.type === 'valve' && l.diameter <= 0) {
      attributeIssues.push({
        id: `attr-valve-diam-${l.id}`,
        category: 'attribute',
        severity: 'error',
        title: `Diameter katup tidak valid: ${l.id}`,
        detail: `Diameter katup (${l.diameter}) harus lebih dari 0.`,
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
          title: `Level min/max tangki salah: ${n.id}`,
          detail: `Min Level (${n.minLevel}) harus lebih kecil dari Max Level (${n.maxLevel}).`,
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
          title: `Level awal tangki di luar rentang: ${n.id}`,
          detail: `Init Level (${n.initLevel}) harus berada di antara Min (${n.minLevel}) dan Max (${n.maxLevel}).`,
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
          title: `Diameter tangki tidak valid: ${n.id}`,
          detail: `Diameter tangki (${n.diameter}) harus lebih dari 0.`,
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
  timestep?: TimestepResult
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
  const existing = network.customerPoints ?? {};
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);

  const opts: CustomerAllocationOptions =
    typeof optionsOrMaxDist === 'number'
      ? {
          scope: 'all',
          rules: [{ id: 'rule-dist', maxDiameterMm: Number.POSITIVE_INFINITY, maxDistanceM: optionsOrMaxDist, enabled: true }],
        }
      : optionsOrMaxDist;

  const activeRules = (opts.rules ?? []).filter((r) => r.enabled !== false);
  const allPipes = Object.values(network.links).filter((l): l is PipeLink => {
    if (l.type !== 'pipe' || l.enabled === false) return false;
    if (opts.selectedPipeIds && opts.selectedPipeIds.size > 0 && !opts.selectedPipeIds.has(l.id)) {
      return false;
    }
    return true;
  });

  const updated: Record<string, CustomerPoint> = {};
  let allocatedCount = 0;
  let unallocatedCount = 0;
  let evaluatedCount = 0;

  for (const cp of Object.values(existing)) {
    const shouldEvaluate =
      opts.scope === 'unallocated'
        ? !cp.allocatedNodeId
        : opts.scope === 'selected'
          ? Boolean(opts.selectedCustomerIds?.has(cp.id))
          : true;

    if (!shouldEvaluate) {
      updated[cp.id] = cp;
      if (cp.allocatedNodeId) allocatedCount++;
      else unallocatedCount++;
      continue;
    }

    evaluatedCount++;
    let bestPipeId: string | undefined;
    let bestNodeId: string | undefined;

    for (const rule of activeRules) {
      let ruleBestDist = Infinity;
      let rulePipeId: string | undefined;
      let ruleNodeId: string | undefined;

      for (const pipe of allPipes) {
        const diamMm = pipe.diameter * conv.diamToM * 1000;
        if (diamMm > rule.maxDiameterMm) continue;

        const nA = network.nodes[pipe.fromNode];
        const nB = network.nodes[pipe.toNode];
        if (!nA || !nB || nA.enabled === false || nB.enabled === false) continue;

        const poly = getLinkPolyline(network, pipe);
        for (let i = 0; i < poly.length - 1; i++) {
          const res = pointToSegmentMeters(
            cp.lat,
            cp.lng,
            poly[i].lat,
            poly[i].lng,
            poly[i + 1].lat,
            poly[i + 1].lng
          );
          if (res.distM <= rule.maxDistanceM && res.distM < ruleBestDist) {
            ruleBestDist = res.distM;
            rulePipeId = pipe.id;
            const dFrom = calculatePolylineLengthMeters([cp, nA]);
            const dTo = calculatePolylineLengthMeters([cp, nB]);
            if (nA.type === 'junction' && nB.type !== 'junction') ruleNodeId = nA.id;
            else if (nB.type === 'junction' && nA.type !== 'junction') ruleNodeId = nB.id;
            else ruleNodeId = dFrom <= dTo ? nA.id : nB.id;
          }
        }
      }

      if (rulePipeId && ruleNodeId) {
        bestPipeId = rulePipeId;
        bestNodeId = ruleNodeId;
        break;
      }
    }

    if (bestNodeId) allocatedCount++;
    else unallocatedCount++;

    updated[cp.id] = {
      ...cp,
      allocatedPipeId: bestPipeId,
      allocatedNodeId: bestNodeId,
    };
  }

  return { updated, allocatedCount, unallocatedCount, evaluatedCount };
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
  splitPoint?: { lat: number; lng: number }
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

  let jIdx = Object.keys(network.nodes).length + 1;
  while (network.nodes[`J-${jIdx}`]) jIdx++;
  const newJunctionId = `J-${jIdx}`;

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

  const newJunction: NetworkNode = {
    id: newJunctionId,
    type: 'junction',
    lat: targetLatLng.lat,
    lng: targetLatLng.lng,
    elevation: Number(((nFrom.elevation + nTo.elevation) / 2).toFixed(2)),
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
    nextCustomers[cid] = {
      ...cp,
      allocatedPipeId: allocPipe,
      allocatedNodeId: cp.allocatedNodeId === junctionBId ? junctionAId : cp.allocatedNodeId,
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
 * CRITICAL epanet-js behavior: deleting a pipe (or an endpoint node removing incident pipes)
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
    const lostNode = Boolean(cp.allocatedNodeId && nodeIdsToDel.has(cp.allocatedNodeId));
    if (lostPipe || lostNode) {
      disconnectedCustomerCount++;
      nextCustomers[cid] = {
        ...cp,
        allocatedPipeId: undefined,
        allocatedNodeId: undefined,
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
    if (cp.allocatedNodeId) {
      map[cp.allocatedNodeId] = (map[cp.allocatedNodeId] || 0) + (cp.baseDemand || 0);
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

  return Array.from(zones.entries()).map(([name, info], idx) => ({
    name,
    nodeCount: info.nodes.length,
    linkCount: info.links,
    customerCount: info.customers,
    totalDemand: info.demand,
    hull: convexHullLatLng(info.nodes.map((n) => ({ lat: n.lat, lng: n.lng }))),
    color: ZONE_PALETTE[idx % ZONE_PALETTE.length],
  }));
}

export interface ExampleScriptItem {
  id: string;
  title: string;
  description: string;
  code: string;
}

export const EPANETJS_EXAMPLE_SCRIPTS: ExampleScriptItem[] = [
  {
    id: 'select-small-pipes',
    title: 'Select small pipes',
    description: 'Pilih seluruh pipa dengan diameter <= 100 mm.',
    code: `const small = pipes().filter(p => p.diameter <= 100);
select(small.map(p => ({ kind: 'link', id: p.id })));
log(\`Dipilih \${small.length} pipa dengan diameter <= 100.\`);
table(small.map(p => ({ ID: p.id, Diameter: p.diameter, Length: p.length, Status: p.status })));`,
  },
  {
    id: 'length-by-diameter',
    title: 'Pipe length by diameter',
    description: 'Rekap total panjang pipa berdasarkan diameter.',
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
    description: 'Skalakan base demand junction yang terpilih (atau semua) sebesar +15%.',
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
    description: 'Buat output CSV dari seluruh pipa lengkap dengan hasil simulasi.',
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
    description: 'Hitung jumlah aset berdasarkan atribut material atau zona.',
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
    description: 'Perluas pilihan saat ini satu langkah ke node/link tetangga.',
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
    description: 'Telusuri sub-jaringan DMA (berhenti pada katup batas atau pipa tertutup).',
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
    description: 'Ringkasan node, pipa, pelanggan, dan total demand tiap zona/DMA.',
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
    description: 'Berikan label zona DMA otomatis ke node berdasarkan keterhubungan sumber.',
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
    description: 'Jalankan audit topologi lengkap (orphan, persilangan, konektivitas, atribut).',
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
    description: 'Naikkan diameter 1 ukuran ke atas bagi pipa berkecepatan > 1.5 m/s.',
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
    description: 'Cek jumlah node yang berisiko terputus jika pipa terpilih ditutup.',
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
    description: 'Temukan jalur suplai hidrolik terdekat dari reservoir menuju node terpilih.',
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
    description: 'Identifikasi dan perbarui kekasaran pipa lama (installYear < 1995).',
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
    description: 'Isi material default dan tahun pasang untuk pipa yang belum lengkap.',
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
    description: 'Audit pemakaian Pattern dan Curve di seluruh node & pompa.',
    code: `const patUse = {};
junctions().forEach(j => {
  const k = j.patternId || '(Tanpa Pola)';
  patUse[k] = (patUse[k] || 0) + 1;
});
table(Object.entries(patUse).map(([Pattern, Junction_Count]) => ({ Pattern, Junction_Count })));`,
  },
];

export interface ScriptExecutionResult {
  logs: string[];
  tableRows: Array<Record<string, string | number>> | null;
  error?: string;
  modifiedNetwork?: HydraulicNetwork;
  newSelection?: Array<{ kind: 'node' | 'link'; id: string }>;
}

export function runEpanetScript(
  code: string,
  network: HydraulicNetwork,
  simResult: SimulationResult | null,
  timestepIndex: number,
  currentSelection: Array<{ kind: 'node' | 'link'; id: string }>,
  findPathFn: (fromId: string, toId: string) => { nodeIds: string[]; linkIds: string[] } | null
): ScriptExecutionResult {
  // Deep clone network so scripts can safely mutate copies and call commit()
  const draft: HydraulicNetwork = JSON.parse(JSON.stringify(network));
  const logs: string[] = [];
  let tableRows: Array<Record<string, string | number>> | null = null;
  let committed = false;
  let newSelection: Array<{ kind: 'node' | 'link'; id: string }> | undefined;

  const api = {
    nodes: () => Object.values(draft.nodes),
    junctions: () => Object.values(draft.nodes).filter((n) => n.type === 'junction'),
    links: () => Object.values(draft.links),
    pipes: () => Object.values(draft.links).filter((l) => l.type === 'pipe'),
    pumps: () => Object.values(draft.links).filter((l) => l.type === 'pump'),
    valves: () => Object.values(draft.links).filter((l) => l.type === 'valve'),
    customerPoints: () => Object.values(draft.customerPoints ?? {}),
    latestTimestep: () => simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0] ?? null,
    results: simResult,
    review: () => runNetworkReview(draft),
    zones: () => computeZoneSummaries(draft),
    trace: (kind: 'node' | 'link', id: string, mode: 'connected' | TraceMode = 'boundary') =>
      traceNetwork(draft, kind, id, mode, simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0]),
    findPath: findPathFn,
    getSelection: () => currentSelection,
    select: (items: Array<{ kind: 'node' | 'link'; id: string }>) => {
      newSelection = items;
    },
    commit: () => {
      committed = true;
    },
    log: (...args: unknown[]) => {
      logs.push(
        args
          .map((a) => (typeof a === 'object' ? JSON.stringify(a) : String(a)))
          .join(' ')
      );
    },
    table: (rows: Array<Record<string, string | number>>) => {
      if (Array.isArray(rows)) tableRows = rows;
    },
  };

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
      code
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
      api.table
    );

    return {
      logs,
      tableRows,
      modifiedNetwork: committed ? draft : undefined,
      newSelection,
    };
  } catch (err) {
    return {
      logs,
      tableRows,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Deterministic Natural-Language-to-Script Assistant for epanet-js Scripting API.
 * Converts Indonesian/English hydraulic engineering prompts into runnable JavaScript.
 */
export function generateScriptFromPrompt(
  prompt: string,
  network: HydraulicNetwork
): { code: string; summary: string } {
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
        summary: `Naikkan diameter +50 mm untuk pipa dengan kecepatan > ${threshold} m/s`,
        code: `const ts = latestTimestep();
if (!ts) {
  log('Jalankan Simulasi terlebih dahulu agar kecepatan pipa tersedia.');
} else {
  let updated = 0;
  const rows = [];
  pipes().forEach(p => {
    const v = ts.links[p.id]?.velocity || 0;
    if (v > ${threshold}) {
      const oldD = p.diameter;
      p.diameter += 50;
      updated++;
      rows.push({ Pipa: p.id, V_ms: Number(v.toFixed(2)), Diameter_Lama: oldD, Diameter_Baru: p.diameter });
    }
  });
  commit();
  if (rows.length > 0) table(rows);
  log(\`\${updated} pipa diperbesar +50 mm (batas v > ${threshold} m/s).\`);
}`,
      };
    }
    return {
      summary: `Cari pipa dengan kecepatan di atas ${threshold} m/s`,
      code: `const ts = latestTimestep();
if (!ts) {
  log('Jalankan Simulasi terlebih dahulu.');
} else {
  const fast = pipes().filter(p => (ts.links[p.id]?.velocity || 0) > ${threshold});
  select(fast.map(p => ({ kind: 'link', id: p.id })));
  table(fast.map(p => ({
    Pipa: p.id,
    Diameter_mm: p.diameter,
    Debit: Number((ts.links[p.id]?.flow || 0).toFixed(2)),
    Kecepatan_ms: Number((ts.links[p.id]?.velocity || 0).toFixed(2)),
  })));
  log(\`Ditemukan \${fast.length} pipa dengan kecepatan > ${threshold} m/s.\`);
}`,
    };
  }

  // 2. Low / critical pressure junctions
  if (q.includes('tekanan') || q.includes('pressure') || q.includes('kritis') || q.includes('rendah')) {
    const pMatch = q.match(/(\d+(?:[.,]\d+)?)\s*(?:m|bar|psi)?/);
    const limit = pMatch ? Number(pMatch[1].replace(',', '.')) : 15;
    return {
      summary: `Identifikasi junction bertekanan di bawah ${limit}`,
      code: `const ts = latestTimestep();
if (!ts) {
  log('Jalankan Simulasi terlebih dahulu.');
} else {
  const low = junctions().filter(j => (ts.nodes[j.id]?.pressure ?? 999) < ${limit});
  select(low.map(j => ({ kind: 'node', id: j.id })));
  table(low.map(j => ({
    Junction: j.id,
    Zona: j.tag || '-',
    Elevasi: j.elevation,
    Tekanan: Number((ts.nodes[j.id]?.pressure ?? 0).toFixed(2)),
  })));
  log(\`Ditemukan \${low.length} junction dengan tekanan < ${limit}.\`);
}`,
    };
  }

  // 3. Scale demand
  if (q.includes('demand') || q.includes('kebutuhan') || q.includes('beban') || q.includes('naikkan') || q.includes('skala')) {
    const pctMatch = q.match(/(\d+(?:[.,]\d+)?)\s*%/);
    const pct = pctMatch ? Number(pctMatch[1].replace(',', '.')) : 15;
    const factor = q.includes('turun') || q.includes('kurang') ? 1 - pct / 100 : 1 + pct / 100;
    return {
      summary: `Skalakan demand seluruh junction dengan faktor ×${factor.toFixed(2)}`,
      code: `const factor = ${factor.toFixed(3)};
let count = 0;
junctions().forEach(j => {
  j.baseDemand = Number((j.baseDemand * factor).toFixed(3));
  count++;
});
commit();
log(\`Base demand pada \${count} junction disesuaikan ×\${factor}.\`);`,
    };
  }

  // 4. Diameter replacement / small pipes
  if (q.includes('diameter') || q.includes('pipa kecil') || q.includes('100')) {
    const nums = q.match(/\d+/g)?.map(Number) ?? [100, 150];
    const fromD = nums[0] ?? 100;
    const toD = nums[1] ?? fromD + 50;
    return {
      summary: `Upgrade pipa berdiameter <= ${fromD} mm menjadi ${toD} mm`,
      code: `let changed = 0;
const rows = [];
pipes().forEach(p => {
  if (p.diameter <= ${fromD}) {
    const prev = p.diameter;
    p.diameter = ${toD};
    changed++;
    rows.push({ Pipa: p.id, Sebelum_mm: prev, Sesudah_mm: p.diameter, Panjang_m: p.length });
  }
});
commit();
table(rows);
log(\`\${changed} pipa <= ${fromD} mm diperbarui menjadi ${toD} mm.\`);`,
    };
  }

  // 5. Roughness / pipe aging / C value
  if (q.includes('kekasaran') || q.includes('roughness') || q.includes('tua') || q.includes('hdpe') || q.includes('pvc')) {
    const cVal = q.includes('hdpe') ? 145 : q.includes('pvc') ? 140 : 130;
    return {
      summary: `Standarisasi kekasaran pipa (C=${cVal}) & lengkapi material`,
      code: `let count = 0;
pipes().forEach(p => {
  p.roughness = ${cVal};
  if (!p.material) p.material = '${q.includes('hdpe') ? 'HDPE PN10' : 'PVC SNI'}';
  count++;
});
commit();
log(\`Kekasaran \${count} pipa disetel ke C=${cVal}.\`);`,
    };
  }

  // 6. Zone summary / review / topology fallback
  if (q.includes('review') || q.includes('cek') || q.includes('audit') || q.includes('error')) {
    return {
      summary: 'Audit topologi jaringan lengkap (Orphan, Crossing, Connectivity)',
      code: `const r = review();
table([
  { Pemeriksaan: 'Orphan Assets', Temuan: r.orphans.length },
  { Pemeriksaan: 'Proximity Check', Temuan: r.proximity.length },
  { Pemeriksaan: 'Crossing Pipes', Temuan: r.crossingPipes.length },
  { Pemeriksaan: 'Connectivity Trace', Temuan: r.disconnectedSubnets.length },
  { Pemeriksaan: 'Model Attributes', Temuan: r.attributeIssues.length },
]);
log('Audit topologi jaringan selesai.');`,
    };
  }

  // Default: comprehensive DMA summary matching active network
  const zoneCount = computeZoneSummaries(network).length;
  return {
    summary: `Ringkasan jaringan (${Object.keys(network.links).length} link, ${zoneCount} zona DMA)`,
    code: `const ts = latestTimestep();
const zs = zones();
table(zs.map(z => ({
  Zona: z.name,
  Node: z.nodeCount,
  Link: z.linkCount,
  Pelanggan: z.customerCount,
  Total_Demand: Number(z.totalDemand.toFixed(2)),
})));
log(\`Ringkasan \${zs.length} zona selesai. \${ts ? 'Tekanan min: ' + ts.minPressure.toFixed(2) : 'Belum disimulasikan.'}\`);`,
  };
}

