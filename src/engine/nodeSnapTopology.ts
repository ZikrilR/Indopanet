import {
  HydraulicNetwork,
  LatLngPoint,
  NetworkLink,
  NetworkNode,
  PipeLink,
} from './types';
import { calculatePolylineLengthMeters, getUnitConversion } from './units';
import { getLinkPolyline, pointToSegmentMeters } from './reviewAndTools';

export interface ConnectivitySubnetwork {
  id: string;
  index: number;
  nodeIds: string[];
  linkIds: string[];
  pipeCount: number;
  linkCount: number;
  nodeCount: number;
  hasSupplySource: boolean;
  bounds: {
    minLat: number;
    maxLat: number;
    minLng: number;
    maxLng: number;
  };
}

export interface SnapNodeOntoPipeResult {
  network: HydraulicNetwork;
  movedNodeId: string;
  originalPipeId: string;
  newPipeIds: [string, string];
  lat: number;
  lng: number;
}

export interface MergeNodesResult {
  network: HydraulicNetwork;
  keptNodeId: string;
  removedNodeId: string;
  rewiredLinkIds: string[];
  removedSelfLoopIds: string[];
}

/**
 * Computes all connected sub-networks (graph components) in the hydraulic network
 * across active, non-closed links. Mirrors the "Jejak konektivitas / Connectivity trace"
 * explorer where each sub-network shows its link/pipe count and whether it reaches a
 * water supply source (Reservoir or Tank).
 */
export function computeConnectivitySubnetworks(
  network: HydraulicNetwork
): ConnectivitySubnetwork[] {
  const nodes = Object.values(network.nodes).filter((n) => n.enabled !== false);
  const links = Object.values(network.links).filter((l) => l.enabled !== false);

  const nodeMap = new Map<string, NetworkNode>();
  const adj = new Map<string, Array<{ neighborId: string; linkId: string }>>();
  for (const n of nodes) {
    nodeMap.set(n.id, n);
    adj.set(n.id, []);
  }

  for (const l of links) {
    if (l.status === 'Closed') continue;
    if (!nodeMap.has(l.fromNode) || !nodeMap.has(l.toNode)) continue;
    adj.get(l.fromNode)!.push({ neighborId: l.toNode, linkId: l.id });
    adj.get(l.toNode)!.push({ neighborId: l.fromNode, linkId: l.id });
  }

  const visited = new Set<string>();
  const rawComponents: Array<{
    nodeIds: string[];
    linkIds: string[];
    pipeCount: number;
    hasSupplySource: boolean;
    bounds: ConnectivitySubnetwork['bounds'];
  }> = [];

  for (const startNode of nodes) {
    if (visited.has(startNode.id)) continue;
    const queue = [startNode.id];
    visited.add(startNode.id);
    const compNodes: string[] = [];
    const compLinksSet = new Set<string>();
    let hasSupplySource = false;
    let minLat = Infinity;
    let maxLat = -Infinity;
    let minLng = Infinity;
    let maxLng = -Infinity;

    let head = 0;
    while (head < queue.length) {
      const currId = queue[head++];
      const currNode = nodeMap.get(currId);
      if (!currNode) continue;
      compNodes.push(currId);
      if (currNode.type === 'reservoir' || currNode.type === 'tank') {
        hasSupplySource = true;
      }
      if (currNode.lat < minLat) minLat = currNode.lat;
      if (currNode.lat > maxLat) maxLat = currNode.lat;
      if (currNode.lng < minLng) minLng = currNode.lng;
      if (currNode.lng > maxLng) maxLng = currNode.lng;

      for (const edge of adj.get(currId) ?? []) {
        compLinksSet.add(edge.linkId);
        if (!visited.has(edge.neighborId)) {
          visited.add(edge.neighborId);
          queue.push(edge.neighborId);
        }
      }
    }

    // Skip single isolated orphan nodes if there are actual connected link sub-networks,
    // because orphan nodes are reported separately under Orphan Assets.
    if (compLinksSet.size === 0) continue;

    let pipeCount = 0;
    for (const lid of compLinksSet) {
      const link = network.links[lid];
      if (!link) continue;
      if (link.type === 'pipe') pipeCount += 1;
      for (const v of link.vertices ?? []) {
        if (v.lat < minLat) minLat = v.lat;
        if (v.lat > maxLat) maxLat = v.lat;
        if (v.lng < minLng) minLng = v.lng;
        if (v.lng > maxLng) maxLng = v.lng;
      }
    }

    rawComponents.push({
      nodeIds: compNodes,
      linkIds: Array.from(compLinksSet),
      pipeCount,
      hasSupplySource,
      bounds: { minLat, maxLat, minLng, maxLng },
    });
  }

  // Sort: supplied networks first (largest first), then unsupplied islands (largest first)
  rawComponents.sort((a, b) => {
    if (a.hasSupplySource !== b.hasSupplySource) {
      return a.hasSupplySource ? -1 : 1;
    }
    if (b.linkIds.length !== a.linkIds.length) {
      return b.linkIds.length - a.linkIds.length;
    }
    if (b.nodeIds.length !== a.nodeIds.length) {
      return b.nodeIds.length - a.nodeIds.length;
    }
    return (a.linkIds[0] ?? '').localeCompare(b.linkIds[0] ?? '');
  });

  return rawComponents.map((comp, idx) => ({
    id: `subnet-${idx + 1}-${comp.linkIds[0] ?? comp.nodeIds[0] ?? idx}`,
    index: idx + 1,
    nodeIds: comp.nodeIds,
    linkIds: comp.linkIds,
    pipeCount: comp.pipeCount,
    linkCount: comp.linkIds.length,
    nodeCount: comp.nodeIds.length,
    hasSupplySource: comp.hasSupplySource,
    bounds: comp.bounds,
  }));
}

/**
 * Snaps an existing dragged node onto an existing pipe, moving the node to the exact
 * projected point on the pipe, automatically splitting the target pipe into two connected
 * segments, updating geodesic lengths for both split halves and all links incident to
 * the dragged node, and re-allocating any customer points on the split pipe.
 */
export function snapNodeOntoPipe(
  network: HydraulicNetwork,
  nodeId: string,
  targetPipeId: string,
  snapPoint: LatLngPoint,
  options?: {
    elevationOverride?: number;
  }
): SnapNodeOntoPipeResult | null {
  const draggedNode = network.nodes[nodeId];
  const targetLink = network.links[targetPipeId];
  if (!draggedNode || !targetLink || targetLink.type !== 'pipe') return null;

  // Cannot snap a node onto a pipe that is already connected to it
  if (targetLink.fromNode === nodeId || targetLink.toNode === nodeId) {
    return null;
  }

  const nFrom = network.nodes[targetLink.fromNode];
  const nTo = network.nodes[targetLink.toNode];
  if (!nFrom || !nTo) return null;

  const poly = getLinkPolyline(network, targetLink);
  if (poly.length < 2) return null;

  let bestDist = Infinity;
  let splitSegIdx = 0;
  let projLatLng: LatLngPoint = { lat: snapPoint.lat, lng: snapPoint.lng };

  for (let i = 0; i < poly.length - 1; i++) {
    const res = pointToSegmentMeters(
      snapPoint.lat,
      snapPoint.lng,
      poly[i].lat,
      poly[i].lng,
      poly[i + 1].lat,
      poly[i + 1].lng
    );
    if (res.distM < bestDist) {
      bestDist = res.distM;
      splitSegIdx = i;
      projLatLng = { lat: res.projLat, lng: res.projLng };
    }
  }

  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);

  // Split vertices at the projected segment index
  const vertsA = targetLink.vertices.slice(0, splitSegIdx);
  const vertsB = targetLink.vertices.slice(splitSegIdx);

  const lenAMeters = calculatePolylineLengthMeters([nFrom, ...vertsA, projLatLng]);
  const lenBMeters = calculatePolylineLengthMeters([projLatLng, ...vertsB, nTo]);

  // Determine updated elevation for the moved node
  let nextElev = draggedNode.elevation;
  if (options?.elevationOverride !== undefined && Number.isFinite(options.elevationOverride)) {
    nextElev = Math.round(options.elevationOverride * 10) / 10;
  }

  const movedNode: NetworkNode =
    draggedNode.type === 'reservoir'
      ? {
          ...draggedNode,
          lat: projLatLng.lat,
          lng: projLatLng.lng,
          elevation: nextElev,
          head:
            options?.elevationOverride !== undefined && Number.isFinite(options.elevationOverride)
              ? Math.round(
                  (nextElev +
                    Math.max(conv.isSI ? 5 : 16, draggedNode.head - draggedNode.elevation)) *
                    10
                ) / 10
              : draggedNode.head,
        }
      : {
          ...draggedNode,
          lat: projLatLng.lat,
          lng: projLatLng.lng,
          elevation: nextElev,
        };

  const nextNodes: Record<string, NetworkNode> = {
    ...network.nodes,
    [nodeId]: movedNode,
  };

  // Generate unique IDs for the two split pipes
  let pIdx = Object.keys(network.links).length + 1;
  const candidateA = `${targetPipeId}_1`;
  while (network.links[`P-${pIdx}`]) pIdx++;
  const pipeAId = !network.links[candidateA] ? candidateA : `P-${pIdx++}`;
  while (network.links[`P-${pIdx}`] || `P-${pIdx}` === pipeAId) pIdx++;
  const candidateB = `${targetPipeId}_2`;
  const pipeBId =
    !network.links[candidateB] && candidateB !== pipeAId ? candidateB : `P-${pIdx}`;

  const pipeA: PipeLink = {
    ...targetLink,
    id: pipeAId,
    fromNode: targetLink.fromNode,
    toNode: nodeId,
    vertices: vertsA,
    length: Math.max(1, Number((lenAMeters * conv.mToLength).toFixed(1))),
  };

  const pipeB: PipeLink = {
    ...targetLink,
    id: pipeBId,
    fromNode: nodeId,
    toNode: targetLink.toNode,
    vertices: vertsB,
    length: Math.max(1, Number((lenBMeters * conv.mToLength).toFixed(1))),
  };

  const nextLinks: Record<string, NetworkLink> = { ...network.links };
  delete nextLinks[targetPipeId];
  nextLinks[pipeAId] = pipeA;
  nextLinks[pipeBId] = pipeB;

  // Update geodesic lengths of all existing pipes incident to the moved node
  for (const link of Object.values(nextLinks)) {
    if (link.id === pipeAId || link.id === pipeBId) continue;
    if (link.type === 'pipe' && (link.fromNode === nodeId || link.toNode === nodeId)) {
      const a = nextNodes[link.fromNode];
      const b = nextNodes[link.toNode];
      if (a && b) {
        const distM = calculatePolylineLengthMeters([
          { lat: a.lat, lng: a.lng },
          ...link.vertices,
          { lat: b.lat, lng: b.lng },
        ]);
        nextLinks[link.id] = {
          ...link,
          length: Math.max(1, Math.round(distM * conv.mToLength * 10) / 10),
        };
      }
    }
  }

  // Re-allocate customer points attached to the split pipe onto the closer half
  const nextCustomers = { ...(network.customerPoints ?? {}) };
  for (const cp of Object.values(nextCustomers)) {
    if (cp.allocatedPipeId === targetPipeId) {
      const dA = pointToSegmentMeters(
        cp.lat,
        cp.lng,
        nFrom.lat,
        nFrom.lng,
        projLatLng.lat,
        projLatLng.lng
      ).distM;
      const dB = pointToSegmentMeters(
        cp.lat,
        cp.lng,
        projLatLng.lat,
        projLatLng.lng,
        nTo.lat,
        nTo.lng
      ).distM;
      nextCustomers[cp.id] = {
        ...cp,
        allocatedPipeId: dA <= dB ? pipeAId : pipeBId,
        allocatedNodeId:
          dA <= dB
            ? cp.allocatedNodeId === targetLink.fromNode
              ? targetLink.fromNode
              : nodeId
            : cp.allocatedNodeId === targetLink.toNode
              ? targetLink.toNode
              : nodeId,
      };
    }
  }

  return {
    network: {
      ...network,
      nodes: nextNodes,
      links: nextLinks,
      customerPoints: nextCustomers,
    },
    movedNodeId: nodeId,
    originalPipeId: targetPipeId,
    newPipeIds: [pipeAId, pipeBId],
    lat: projLatLng.lat,
    lng: projLatLng.lng,
  };
}

/**
 * Merges a dragged node (sourceNodeId) into an existing target node (targetNodeId).
 * Re-wires all links attached to sourceNodeId onto targetNodeId, strips any resulting
 * zero-length self-loops, updates geodesic pipe lengths, transfers customer points,
 * sums junction base demands so no demand is lost, and removes sourceNodeId.
 */
export function mergeNodeIntoTarget(
  network: HydraulicNetwork,
  sourceNodeId: string,
  targetNodeId: string
): MergeNodesResult | null {
  if (sourceNodeId === targetNodeId) return null;
  const sourceNode = network.nodes[sourceNodeId];
  const targetNode = network.nodes[targetNodeId];
  if (!sourceNode || !targetNode) return null;

  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const nextNodes: Record<string, NetworkNode> = { ...network.nodes };

  // Preserve demand when merging two junctions
  if (sourceNode.type === 'junction' && targetNode.type === 'junction') {
    const combinedDemand = Number((targetNode.baseDemand + sourceNode.baseDemand).toFixed(4));
    const combinedCategories = [
      ...(targetNode.demandCategories ?? []),
      ...(sourceNode.demandCategories ?? []),
    ];
    nextNodes[targetNodeId] = {
      ...targetNode,
      baseDemand: combinedDemand,
      ...(combinedCategories.length > 0 ? { demandCategories: combinedCategories } : {}),
    };
  }
  delete nextNodes[sourceNodeId];

  const nextLinks: Record<string, NetworkLink> = {};
  const rewiredLinkIds: string[] = [];
  const removedSelfLoopIds: string[] = [];

  for (const link of Object.values(network.links)) {
    const touchesSource = link.fromNode === sourceNodeId || link.toNode === sourceNodeId;
    if (!touchesSource) {
      nextLinks[link.id] = link;
      continue;
    }

    const nextFrom = link.fromNode === sourceNodeId ? targetNodeId : link.fromNode;
    const nextTo = link.toNode === sourceNodeId ? targetNodeId : link.toNode;

    // Drop degenerate self-loops so EPANET never fails with Error 233
    if (nextFrom === nextTo) {
      removedSelfLoopIds.push(link.id);
      continue;
    }

    rewiredLinkIds.push(link.id);
    if (link.type === 'pipe') {
      const n1 = nextNodes[nextFrom];
      const n2 = nextNodes[nextTo];
      const distM =
        n1 && n2
          ? calculatePolylineLengthMeters([
              { lat: n1.lat, lng: n1.lng },
              ...link.vertices,
              { lat: n2.lat, lng: n2.lng },
            ])
          : link.length;
      nextLinks[link.id] = {
        ...link,
        fromNode: nextFrom,
        toNode: nextTo,
        length: Math.max(1, Math.round(distM * conv.mToLength * 10) / 10),
      };
    } else {
      nextLinks[link.id] = {
        ...link,
        fromNode: nextFrom,
        toNode: nextTo,
      };
    }
  }

  // Transfer customer points allocated to sourceNodeId over to targetNodeId
  const nextCustomers = { ...(network.customerPoints ?? {}) };
  for (const cp of Object.values(nextCustomers)) {
    let updated = cp;
    if (cp.allocatedNodeId === sourceNodeId) {
      updated = { ...updated, allocatedNodeId: targetNodeId };
    }
    if (cp.allocatedPipeId && removedSelfLoopIds.includes(cp.allocatedPipeId)) {
      updated = { ...updated, allocatedPipeId: undefined };
    }
    if (updated !== cp) {
      nextCustomers[cp.id] = updated;
    }
  }

  return {
    network: {
      ...network,
      nodes: nextNodes,
      links: nextLinks,
      customerPoints: nextCustomers,
    },
    keptNodeId: targetNodeId,
    removedNodeId: sourceNodeId,
    rewiredLinkIds,
    removedSelfLoopIds,
  };
}

export type CustomerConnectTarget =
  | { kind: 'pipe'; pipeId: string; snapLatLng?: LatLngPoint }
  | { kind: 'node'; nodeId: string };

export interface CustomerConnectResult {
  network: HydraulicNetwork;
  customerId: string;
  allocatedPipeId?: string;
  allocatedNodeId: string;
}

/**
 * Connects a Customer Point to either a clicked pipe (selecting its nearest valid junction
 * relative to the snap point or customer location) or explicitly to a chosen node (Shift+click).
 */
export function connectCustomerPointToTarget(
  network: HydraulicNetwork,
  cpId: string,
  target: CustomerConnectTarget
): CustomerConnectResult | null {
  const cp = network.customerPoints?.[cpId];
  if (!cp) return null;

  let allocatedPipeId: string | undefined;
  let allocatedNodeId: string | undefined;

  if (target.kind === 'pipe') {
    const link = network.links[target.pipeId];
    if (!link) return null;
    const nA = network.nodes[link.fromNode];
    const nB = network.nodes[link.toNode];
    if (!nA && !nB) return null;

    const refPt: LatLngPoint = target.snapLatLng ?? { lat: cp.lat, lng: cp.lng };
    if (nA && nB) {
      if (nA.type === 'junction' && nB.type !== 'junction') {
        allocatedNodeId = nA.id;
      } else if (nB.type === 'junction' && nA.type !== 'junction') {
        allocatedNodeId = nB.id;
      } else {
        const dA = calculatePolylineLengthMeters([refPt, { lat: nA.lat, lng: nA.lng }]);
        const dB = calculatePolylineLengthMeters([refPt, { lat: nB.lat, lng: nB.lng }]);
        allocatedNodeId = dA <= dB ? nA.id : nB.id;
      }
    } else {
      allocatedNodeId = nA ? nA.id : nB!.id;
    }
    allocatedPipeId = link.id;
  } else {
    const node = network.nodes[target.nodeId];
    if (!node) return null;
    allocatedNodeId = node.id;

    // Pick closest incident pipe (if any) so inspection metadata stays informative
    let bestPipeDist = Infinity;
    for (const link of Object.values(network.links)) {
      if (link.type !== 'pipe') continue;
      if (link.fromNode !== node.id && link.toNode !== node.id) continue;
      const poly = getLinkPolyline(network, link);
      for (let i = 0; i < poly.length - 1; i++) {
        const d = pointToSegmentMeters(
          cp.lat,
          cp.lng,
          poly[i].lat,
          poly[i].lng,
          poly[i + 1].lat,
          poly[i + 1].lng
        ).distM;
        if (d < bestPipeDist) {
          bestPipeDist = d;
          allocatedPipeId = link.id;
        }
      }
    }
  }

  if (!allocatedNodeId) return null;

  return {
    network: {
      ...network,
      customerPoints: {
        ...(network.customerPoints ?? {}),
        [cpId]: {
          ...cp,
          allocatedPipeId,
          allocatedNodeId,
        },
      },
    },
    customerId: cpId,
    allocatedPipeId,
    allocatedNodeId,
  };
}

