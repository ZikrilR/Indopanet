import {
  ControlRule,
  CustomerPoint,
  HeadlossFormula,
  HydraulicNetwork,
  JunctionNode,
  LatLngPoint,
  NetworkLink,
  NetworkNode,
  PipeLink,
} from './types';

export interface SkeletonizationOptions {
  /** Remove degree-1 dead-end junctions whose connecting pipe diameter <= trimMaxDiameterMm. Default: true. */
  trimDeadEnds: boolean;
  /** Maximum pipe diameter (mm) eligible for dead-end trimming. Use 0 or Infinity for no limit. Default: 100. */
  trimMaxDiameterMm: number;
  /** Merge degree-2 intermediate junctions connecting two pipes into one equivalent pipe. Default: true. */
  mergeSeriesPipes: boolean;
  /** Maximum diameter difference (mm) allowed when merging two pipes in series. Default: 0 (exact match). */
  seriesDiameterToleranceMm: number;
  /** Allow merging degree-2 junctions that carry non-zero demand by splitting demand 50/50 to adjacent nodes. Default: false. */
  splitSeriesNodeDemand: boolean;
  /** Maximum iterative passes (helps trim multi-segment dead-end twigs). Default: 8. */
  maxPasses: number;
}

export function createDefaultSkeletonizationOptions(): SkeletonizationOptions {
  return {
    trimDeadEnds: true,
    trimMaxDiameterMm: 100,
    mergeSeriesPipes: true,
    seriesDiameterToleranceMm: 0,
    splitSeriesNodeDemand: false,
    maxPasses: 8,
  };
}

export interface SkeletonizationPreviewStats {
  beforeNodes: number;
  afterNodes: number;
  beforeJunctions: number;
  afterJunctions: number;
  beforeLinks: number;
  afterLinks: number;
  beforePipes: number;
  afterPipes: number;
  nodeReductionCount: number;
  nodeReductionPct: number;
  pipeReductionCount: number;
  pipeReductionPct: number;
  trimmedDeadEndCount: number;
  mergedSeriesCount: number;
  trimmedNodeIds: string[];
  mergedNodeIds: string[];
  totalDemandBefore: number;
  totalDemandAfter: number;
  totalPipeLengthBeforeM: number;
  totalPipeLengthAfterM: number;
  customerPointsReassigned: number;
}

function getReferencedAssetIds(rules: ControlRule[] | undefined): Set<string> {
  const out = new Set<string>();
  if (!rules) return out;
  for (const r of rules) {
    if (r.enabled === false || !r.text) continue;
    const tokens = r.text.split(/[\s,;()]+/);
    for (const tok of tokens) {
      if (tok) out.add(tok);
    }
  }
  return out;
}

function computeTotalJunctionDemand(nodes: Record<string, NetworkNode>): number {
  let total = 0;
  for (const n of Object.values(nodes)) {
    if (n.enabled !== false && n.type === 'junction') {
      total += n.baseDemand || 0;
      if (Array.isArray(n.demandCategories)) {
        for (const c of n.demandCategories) {
          total += c.baseDemand || 0;
        }
      }
    }
  }
  return total;
}

function computeTotalPipeLength(links: Record<string, NetworkLink>): number {
  let total = 0;
  for (const l of Object.values(links)) {
    if (l.enabled !== false && l.type === 'pipe') {
      total += l.length || 0;
    }
  }
  return total;
}

function addDemandToJunction(target: NetworkNode, addBase: number, addCategories?: JunctionNode['demandCategories']) {
  if (target.type !== 'junction') return;
  target.baseDemand = (target.baseDemand || 0) + (addBase || 0);
  if (Array.isArray(addCategories) && addCategories.length > 0) {
    target.demandCategories = [
      ...(target.demandCategories || []),
      ...addCategories.map((c) => ({ ...c })),
    ];
  }
}

/**
 * Computes hydraulic equivalent roughness so two series pipes produce identical
 * friction headloss at the same flow rate under H-W, D-W, or C-M.
 */
export function computeEquivalentSeriesRoughness(
  p1: PipeLink,
  p2: PipeLink,
  eqDiameterMm: number,
  formula: HeadlossFormula
): number {
  const L1 = Math.max(0.1, p1.length || 1);
  const L2 = Math.max(0.1, p2.length || 1);
  const Ltot = L1 + L2;
  const d1 = Math.max(1, p1.diameter || 100);
  const d2 = Math.max(1, p2.diameter || 100);
  const deq = Math.max(1, eqDiameterMm || d1);

  if (formula === 'H-W') {
    const c1 = Math.max(10, p1.roughness || 100);
    const c2 = Math.max(10, p2.roughness || 100);
    const rSum =
      L1 / (Math.pow(c1, 1.852) * Math.pow(d1, 4.87)) +
      L2 / (Math.pow(c2, 1.852) * Math.pow(d2, 4.87));
    const denom = rSum * Math.pow(deq, 4.87);
    if (denom <= 0) return c1;
    const ceq = Math.pow(Ltot / denom, 1 / 1.852);
    return Math.round(ceq * 100) / 100;
  }

  // For D-W (mm) or C-M (n): length-weighted equivalent if diameters match
  const r1 = p1.roughness || 0.1;
  const r2 = p2.roughness || 0.1;
  if (formula === 'C-M') {
    const nSqEq =
      (L1 * Math.pow(r1, 2) / Math.pow(d1 / 1000, 5.333) +
        L2 * Math.pow(r2, 2) / Math.pow(d2 / 1000, 5.333)) *
      (Math.pow(deq / 1000, 5.333) / Ltot);
    return Math.round(Math.sqrt(Math.max(1e-8, nSqEq)) * 10000) / 10000;
  }

  // D-W fallback: length-weighted roughness
  return Math.round(((L1 * r1 + L2 * r2) / Ltot) * 1000) / 1000;
}

function orientPipePoints(
  pipe: PipeLink,
  startNodeId: string,
  nodes: Record<string, NetworkNode>
): LatLngPoint[] {
  const fromNode = nodes[pipe.fromNode];
  const toNode = nodes[pipe.toNode];
  if (!fromNode || !toNode) return [];
  const raw: LatLngPoint[] = [
    { lat: fromNode.lat, lng: fromNode.lng },
    ...(pipe.vertices || []).map((v) => ({ lat: v.lat, lng: v.lng })),
    { lat: toNode.lat, lng: toNode.lng },
  ];
  return pipe.fromNode === startNodeId ? raw : [...raw].reverse();
}

export function applyNetworkSkeletonization(
  network: HydraulicNetwork,
  partialOpts: Partial<SkeletonizationOptions> = {}
): { network: HydraulicNetwork; stats: SkeletonizationPreviewStats } {
  const opts: SkeletonizationOptions = {
    ...createDefaultSkeletonizationOptions(),
    ...partialOpts,
  };

  const beforeNodesList = Object.values(network.nodes).filter((n) => n.enabled !== false);
  const beforeLinksList = Object.values(network.links).filter((l) => l.enabled !== false);
  const beforeNodes = beforeNodesList.length;
  const beforeJunctions = beforeNodesList.filter((n) => n.type === 'junction').length;
  const beforeLinks = beforeLinksList.length;
  const beforePipes = beforeLinksList.filter((l) => l.type === 'pipe').length;
  const totalDemandBefore = computeTotalJunctionDemand(network.nodes);
  const totalPipeLengthBeforeM = computeTotalPipeLength(network.links);

  // Clone mutable working maps
  const nodes: Record<string, NetworkNode> = {};
  for (const [id, n] of Object.entries(network.nodes)) {
    nodes[id] = {
      ...n,
      ...(n.type === 'junction' && n.demandCategories
        ? { demandCategories: n.demandCategories.map((c) => ({ ...c })) }
        : {}),
    };
  }
  const links: Record<string, NetworkLink> = {};
  for (const [id, l] of Object.entries(network.links)) {
    links[id] = {
      ...l,
      vertices: (l.vertices || []).map((v) => ({ ...v })),
    };
  }
  const customers: Record<string, CustomerPoint> = {};
  for (const [id, cp] of Object.entries(network.customerPoints || {})) {
    customers[id] = { ...cp };
  }

  // Protected IDs from controls, rules, and options.traceNodeId
  const protectedIds = new Set<string>([
    ...getReferencedAssetIds(network.controls),
    ...getReferencedAssetIds(network.rules),
  ]);
  if (network.options.traceNodeId) protectedIds.add(network.options.traceNodeId);

  const buildAdjacency = () => {
    const adj = new Map<string, NetworkLink[]>();
    for (const id of Object.keys(nodes)) {
      if (nodes[id].enabled !== false) adj.set(id, []);
    }
    for (const l of Object.values(links)) {
      if (l.enabled === false) continue;
      if (adj.has(l.fromNode)) adj.get(l.fromNode)!.push(l);
      if (adj.has(l.toNode)) adj.get(l.toNode)!.push(l);
    }
    return adj;
  };

  const trimmedNodeIds: string[] = [];
  const mergedNodeIds: string[] = [];
  let customerPointsReassigned = 0;

  const maxPasses = Math.max(1, Math.min(30, opts.maxPasses || 8));
  for (let pass = 0; pass < maxPasses; pass++) {
    let changedThisPass = false;

    // 1. Dead-End Trimming
    if (opts.trimDeadEnds) {
      const adj = buildAdjacency();
      const maxD = opts.trimMaxDiameterMm > 0 ? opts.trimMaxDiameterMm : Number.POSITIVE_INFINITY;

      for (const nodeId of Object.keys(nodes)) {
        const node = nodes[nodeId];
        if (!node || node.enabled === false || node.type !== 'junction') continue;
        if (protectedIds.has(nodeId)) continue;
        if (node.chemicalSource && node.chemicalSource.strength > 0) continue;
        if (typeof node.emitterCoeff === 'number' && node.emitterCoeff > 0) continue;

        const incident = adj.get(nodeId) || [];
        if (incident.length !== 1) continue;
        const link = incident[0];
        if (link.type !== 'pipe') continue;
        if (protectedIds.has(link.id)) continue;
        if ((link.diameter || 0) > maxD) continue;

        const neighborId = link.fromNode === nodeId ? link.toNode : link.fromNode;
        const neighbor = nodes[neighborId];
        if (!neighbor || neighborId === nodeId) continue;

        // Roll demand to neighbor (if neighbor is junction; if reservoir/tank we only trim if junction demand is 0)
        const nodeTotalDemand =
          (node.baseDemand || 0) +
          (node.demandCategories || []).reduce((s, c) => s + (c.baseDemand || 0), 0);
        if (neighbor.type !== 'junction' && nodeTotalDemand > 1e-9) {
          // Do not discard demand into reservoir/tank
          continue;
        }
        addDemandToJunction(neighbor, node.baseDemand || 0, node.demandCategories);

        // Reassign any customer points allocated to the trimmed junction/pipe
        for (const cp of Object.values(customers)) {
          if (cp.allocatedNodeId === nodeId) {
            cp.allocatedNodeId = neighborId;
            if (cp.allocatedPipeId === link.id) {
              cp.allocatedPipeId = undefined;
            }
            customerPointsReassigned++;
          } else if (cp.allocatedPipeId === link.id) {
            cp.allocatedPipeId = undefined;
          }
        }

        delete links[link.id];
        delete nodes[nodeId];
        trimmedNodeIds.push(nodeId);
        changedThisPass = true;
        break; // Rebuild adjacency cleanly on next step/pass if needed, or continue safely
      }
      if (changedThisPass) continue;
    }

    // 2. Series Pipe Merging (degree-2 junctions)
    if (opts.mergeSeriesPipes) {
      const adj = buildAdjacency();
      const diamTol = Math.max(0, opts.seriesDiameterToleranceMm || 0);

      for (const midId of Object.keys(nodes)) {
        const mid = nodes[midId];
        if (!mid || mid.enabled === false || mid.type !== 'junction') continue;
        if (protectedIds.has(midId)) continue;
        if (mid.chemicalSource && mid.chemicalSource.strength > 0) continue;
        if (typeof mid.emitterCoeff === 'number' && mid.emitterCoeff > 0) continue;

        const incident = adj.get(midId) || [];
        if (incident.length !== 2) continue;
        const [l1, l2] = incident;
        if (l1.id === l2.id || l1.type !== 'pipe' || l2.type !== 'pipe') continue;
        if (protectedIds.has(l1.id) || protectedIds.has(l2.id)) continue;
        if (l1.status !== l2.status) continue;
        if (Math.abs((l1.diameter || 0) - (l2.diameter || 0)) > diamTol) continue;

        const other1 = l1.fromNode === midId ? l1.toNode : l1.fromNode;
        const other2 = l2.fromNode === midId ? l2.toNode : l2.fromNode;
        if (other1 === midId || other2 === midId || other1 === other2) continue;

        const n1 = nodes[other1];
        const n2 = nodes[other2];
        if (!n1 || !n2) continue;

        const midDemand =
          (mid.baseDemand || 0) +
          (mid.demandCategories || []).reduce((s, c) => s + (c.baseDemand || 0), 0);
        if (midDemand > 1e-9 && !opts.splitSeriesNodeDemand) continue;

        // Handle demand transfer when splitSeriesNodeDemand is enabled
        if (midDemand > 1e-9) {
          if (n1.type === 'junction' && n2.type === 'junction') {
            n1.baseDemand = (n1.baseDemand || 0) + (mid.baseDemand || 0) * 0.5;
            n2.baseDemand = (n2.baseDemand || 0) + (mid.baseDemand || 0) * 0.5;
            if (mid.demandCategories?.length) {
              for (const cat of mid.demandCategories) {
                n1.demandCategories = [
                  ...(n1.demandCategories || []),
                  { ...cat, baseDemand: cat.baseDemand * 0.5 },
                ];
                n2.demandCategories = [
                  ...(n2.demandCategories || []),
                  { ...cat, baseDemand: cat.baseDemand * 0.5 },
                ];
              }
            }
          } else if (n1.type === 'junction') {
            addDemandToJunction(n1, mid.baseDemand || 0, mid.demandCategories);
          } else if (n2.type === 'junction') {
            addDemandToJunction(n2, mid.baseDemand || 0, mid.demandCategories);
          } else {
            // Neither neighbor is a junction -> preserve mid
            continue;
          }
        }

        // Preserve geographic polyline through mid
        const pts1 = orientPipePoints(l1, other1, nodes);
        const pts2 = orientPipePoints(l2, midId, nodes);
        // Internal vertices only (exclude endpoint other1 and other2)
        const internalVerts: LatLngPoint[] = [
          ...pts1.slice(1, Math.max(1, pts1.length - 1)),
          { lat: mid.lat, lng: mid.lng },
          ...pts2.slice(1, Math.max(1, pts2.length - 1)),
        ];

        const len1 = Math.max(0.1, l1.length || 0);
        const len2 = Math.max(0.1, l2.length || 0);
        const totalLen = Math.round((len1 + len2) * 100) / 100;
        const eqDiameter =
          l1.diameter === l2.diameter
            ? l1.diameter
            : Math.round(((l1.diameter * len1 + l2.diameter * len2) / (len1 + len2)) * 10) / 10;
        const eqRoughness = computeEquivalentSeriesRoughness(
          l1,
          l2,
          eqDiameter,
          network.options.headlossFormula || 'H-W'
        );

        const mergedPipe: PipeLink = {
          ...l1,
          id: l1.id,
          fromNode: other1,
          toNode: other2,
          vertices: internalVerts,
          length: totalLen,
          diameter: eqDiameter,
          roughness: eqRoughness,
          minorLoss: (l1.minorLoss || 0) + (l2.minorLoss || 0),
          installYear:
            typeof l1.installYear === 'number' && typeof l2.installYear === 'number'
              ? Math.min(l1.installYear, l2.installYear)
              : l1.installYear ?? l2.installYear ?? null,
          description:
            l1.description || `Gabungan seri ${l1.id} + ${l2.id} (via ${midId})`,
        };

        // Reassign any customer points pointing to midId or l2.id
        const fallbackTarget = n1.type === 'junction' ? other1 : other2;
        for (const cp of Object.values(customers)) {
          if (cp.allocatedNodeId === midId) {
            cp.allocatedNodeId = fallbackTarget;
            customerPointsReassigned++;
          }
          if (cp.allocatedPipeId === l2.id) {
            cp.allocatedPipeId = mergedPipe.id;
          }
        }

        delete links[l2.id];
        links[mergedPipe.id] = mergedPipe;
        delete nodes[midId];
        mergedNodeIds.push(midId);
        changedThisPass = true;
        break;
      }
    }

    if (!changedThisPass) break;
  }

  const afterNodesList = Object.values(nodes).filter((n) => n.enabled !== false);
  const afterLinksList = Object.values(links).filter((l) => l.enabled !== false);
  const afterNodes = afterNodesList.length;
  const afterJunctions = afterNodesList.filter((n) => n.type === 'junction').length;
  const afterLinks = afterLinksList.length;
  const afterPipes = afterLinksList.filter((l) => l.type === 'pipe').length;

  const nextNetwork: HydraulicNetwork = {
    ...network,
    nodes,
    links,
    ...(network.customerPoints ? { customerPoints: customers } : {}),
  };

  return {
    network: nextNetwork,
    stats: {
      beforeNodes,
      afterNodes,
      beforeJunctions,
      afterJunctions,
      beforeLinks,
      afterLinks,
      beforePipes,
      afterPipes,
      nodeReductionCount: beforeNodes - afterNodes,
      nodeReductionPct: beforeNodes > 0 ? ((beforeNodes - afterNodes) / beforeNodes) * 100 : 0,
      pipeReductionCount: beforePipes - afterPipes,
      pipeReductionPct: beforePipes > 0 ? ((beforePipes - afterPipes) / beforePipes) * 100 : 0,
      trimmedDeadEndCount: trimmedNodeIds.length,
      mergedSeriesCount: mergedNodeIds.length,
      trimmedNodeIds,
      mergedNodeIds,
      totalDemandBefore,
      totalDemandAfter: computeTotalJunctionDemand(nodes),
      totalPipeLengthBeforeM,
      totalPipeLengthAfterM: computeTotalPipeLength(links),
      customerPointsReassigned,
    },
  };
}

export function previewSkeletonization(
  network: HydraulicNetwork,
  opts: Partial<SkeletonizationOptions> = {}
): SkeletonizationPreviewStats {
  return applyNetworkSkeletonization(network, opts).stats;
}
