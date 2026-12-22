import {
  CustomerPoint,
  HydraulicNetwork,
  LatLngPoint,
  NetworkLink,
  NetworkNode,
  PipeLink,
  SimulationOptions,
} from './types';
import { getLinkPolyline, pointToSegmentMeters } from './reviewAndTools';
import { calculatePolylineLengthMeters, getUnitConversion } from './units';

export type NetworkPatchOp =
  | { kind: 'upsert_node'; node: NetworkNode }
  | { kind: 'delete_node'; id: string; cascadeLinks?: boolean }
  | { kind: 'upsert_link'; link: NetworkLink }
  | { kind: 'delete_link'; id: string }
  | {
      kind: 'split_pipe';
      pipeId: string;
      point: LatLngPoint;
      newNodeId?: string;
      elevationOverride?: number;
    }
  | { kind: 'upsert_customer'; customer: CustomerPoint }
  | { kind: 'delete_customer'; id: string }
  | { kind: 'update_options'; patch: Partial<SimulationOptions> };

export interface PatchApplicationOptions {
  /**
   * 'strict': rolls back all ops if any single op violates a topology invariant.
   * 'best-effort': applies valid ops and skips invalid ones, recording rejectedOps.
   */
  mode?: 'strict' | 'best-effort';
}

export interface PatchRejection {
  index: number;
  op: NetworkPatchOp;
  reason: string;
}

export interface PatchApplicationResult {
  ok: boolean;
  network: HydraulicNetwork;
  appliedCount: number;
  rejectedOps: PatchRejection[];
  warnings: string[];
}

export interface TopologyViolation {
  code:
    | 'INVALID_ID'
    | 'INVALID_COORDS'
    | 'INVALID_ELEVATION'
    | 'INVALID_NODE_ATTR'
    | 'SELF_LOOP_LINK'
    | 'DANGLING_LINK'
    | 'INVALID_LINK_ATTR'
    | 'INVALID_VERTICES'
    | 'DANGLING_CUSTOMER_ALLOC';
  severity: 'error' | 'warning';
  assetKind: 'node' | 'link' | 'customer';
  assetId: string;
  message: string;
}

export interface NetworkInvariantRepairResult {
  network: HydraulicNetwork;
  repaired: boolean;
  removedNodeIds: string[];
  removedLinkIds: string[];
  disconnectedCustomerIds: string[];
  repairedDetails: string[];
}

export function isValidEpanetId(id: string): boolean {
  if (typeof id !== 'string') return false;
  const trimmed = id.trim();
  if (!trimmed || trimmed.length > 64) return false;
  // EPANET .inp token parser forbids whitespace, semicolons, and section brackets
  return !/[\s;[\]]/.test(trimmed);
}

export function sanitizeEpanetId(raw: string, fallbackPrefix = 'A'): string {
  const cleaned = String(raw ?? '')
    .trim()
    .replace(/[\s;[\]]+/g, '_');
  if (cleaned && cleaned.length <= 64) return cleaned;
  if (cleaned.length > 64) return cleaned.slice(0, 64);
  return `${fallbackPrefix}_${Date.now()}`;
}

function isValidCoordinatePair(
  lat: number,
  lng: number,
  isSchematic: boolean
): boolean {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (!isSchematic && (lat < -90 || lat > 90 || lng < -180 || lng > 180)) {
    return false;
  }
  return true;
}

function validateNodeCandidate(
  node: NetworkNode,
  isSchematic: boolean
): string | null {
  if (!isValidEpanetId(node.id)) {
    return `Invalid node ID "${node.id}" (empty or contains whitespace/;/[/]).`;
  }
  if (!isValidCoordinatePair(node.lat, node.lng, isSchematic)) {
    return `Invalid coordinates (${node.lat}, ${node.lng}) on node ${node.id}.`;
  }
  if (!Number.isFinite(node.elevation)) {
    return `Non-finite elevation on node ${node.id}.`;
  }
  if (node.type === 'junction') {
    if (!Number.isFinite(node.baseDemand)) {
      return `Non-finite baseDemand on junction ${node.id}.`;
    }
    if (
      node.emitterCoeff !== undefined &&
      node.emitterCoeff !== null &&
      (!Number.isFinite(node.emitterCoeff) || node.emitterCoeff < 0)
    ) {
      return `Invalid emitterCoeff on junction ${node.id}.`;
    }
  } else if (node.type === 'reservoir') {
    if (!Number.isFinite(node.head)) {
      return `Non-finite head on reservoir ${node.id}.`;
    }
  } else if (node.type === 'tank') {
    if (
      !Number.isFinite(node.diameter) ||
      node.diameter <= 0 ||
      !Number.isFinite(node.minLevel) ||
      !Number.isFinite(node.maxLevel) ||
      !Number.isFinite(node.initLevel) ||
      node.minLevel < 0 ||
      node.maxLevel <= node.minLevel ||
      node.initLevel < node.minLevel ||
      node.initLevel > node.maxLevel
    ) {
      return `Invalid tank dimensions/levels on tank ${node.id}.`;
    }
  }
  return null;
}

function validateLinkCandidate(
  link: NetworkLink,
  nodes: Record<string, NetworkNode>,
  isSchematic: boolean
): string | null {
  if (!isValidEpanetId(link.id)) {
    return `Invalid link ID "${link.id}" (empty or contains whitespace/;/[/]).`;
  }
  if (!link.fromNode || !link.toNode) {
    return `Link ${link.id} is missing fromNode or toNode.`;
  }
  if (link.fromNode === link.toNode) {
    return `Self-loop rejected on link ${link.id} (${link.fromNode} -> ${link.toNode}).`;
  }
  if (!nodes[link.fromNode] || !nodes[link.toNode]) {
    return `Dangling link ${link.id}: endpoint(s) "${link.fromNode}" / "${link.toNode}" do not exist.`;
  }
  if (!Array.isArray(link.vertices)) {
    return `Link ${link.id} vertices must be an array.`;
  }
  for (let i = 0; i < link.vertices.length; i++) {
    const v = link.vertices[i];
    if (!v || !isValidCoordinatePair(v.lat, v.lng, isSchematic)) {
      return `Invalid vertex[${i}] on link ${link.id}.`;
    }
  }

  if (link.type === 'pipe') {
    if (!Number.isFinite(link.diameter) || link.diameter <= 0) {
      return `Pipe ${link.id} diameter must be > 0.`;
    }
    if (!Number.isFinite(link.length) || link.length <= 0) {
      return `Pipe ${link.id} length must be > 0.`;
    }
    if (!Number.isFinite(link.roughness) || link.roughness <= 0) {
      return `Pipe ${link.id} roughness must be > 0.`;
    }
    if (!Number.isFinite(link.minorLoss) || link.minorLoss < 0) {
      return `Pipe ${link.id} minorLoss must be >= 0.`;
    }
  } else if (link.type === 'valve') {
    if (!Number.isFinite(link.diameter) || link.diameter <= 0) {
      return `Valve ${link.id} diameter must be > 0.`;
    }
    if (!Number.isFinite(link.setting) || !Number.isFinite(link.minorLoss)) {
      return `Valve ${link.id} setting/minorLoss must be finite.`;
    }
  } else if (link.type === 'pump') {
    if (!Number.isFinite(link.speed) || link.speed < 0) {
      return `Pump ${link.id} speed must be >= 0.`;
    }
  }
  return null;
}

function validateCustomerCandidate(
  cp: CustomerPoint,
  isSchematic: boolean
): string | null {
  if (!isValidEpanetId(cp.id)) {
    return `Invalid customer ID "${cp.id}".`;
  }
  if (!isValidCoordinatePair(cp.lat, cp.lng, isSchematic)) {
    return `Invalid coordinates on customer ${cp.id}.`;
  }
  if (!Number.isFinite(cp.baseDemand) || cp.baseDemand < 0) {
    return `Invalid baseDemand on customer ${cp.id}.`;
  }
  return null;
}

/**
 * Validates and atomically applies a list of structural network mutations while enforcing
 * EPANET 2.2 topology invariants (zero NaN coords, zero self-loops, zero dangling links,
 * and non-destructive customer point unlinking).
 */
export function applyValidatedNetworkPatch(
  network: HydraulicNetwork,
  ops: NetworkPatchOp[],
  options: PatchApplicationOptions = {}
): PatchApplicationResult {
  const mode = options.mode ?? 'strict';
  const isSchematic = Boolean(network.coordinateBounds?.isSchematic);

  const nextNodes: Record<string, NetworkNode> = { ...network.nodes };
  const nextLinks: Record<string, NetworkLink> = { ...network.links };
  const nextCustomers: Record<string, CustomerPoint> = { ...(network.customerPoints ?? {}) };
  let nextOptions: SimulationOptions = { ...network.options };

  const rejectedOps: PatchRejection[] = [];
  const warnings: string[] = [];
  let appliedCount = 0;

  for (let i = 0; i < ops.length; i++) {
    const op = ops[i];
    let errorReason: string | null = null;

    if (op.kind === 'upsert_node') {
      errorReason = validateNodeCandidate(op.node, isSchematic);
      if (!errorReason) {
        nextNodes[op.node.id] = { ...op.node };
        appliedCount++;
      }
    } else if (op.kind === 'delete_node') {
      const target = nextNodes[op.id];
      if (!target) {
        errorReason = `Node "${op.id}" does not exist.`;
      } else {
        const incidentLinks = Object.values(nextLinks).filter(
          (l) => l.fromNode === op.id || l.toNode === op.id
        );
        if (op.cascadeLinks === false && incidentLinks.length > 0) {
          errorReason = `Cannot delete node "${op.id}" while ${incidentLinks.length} link(s) remain attached.`;
        } else {
          delete nextNodes[op.id];
          const removedLinkIds = new Set<string>();
          for (const inc of incidentLinks) {
            delete nextLinks[inc.id];
            removedLinkIds.add(inc.id);
          }
          // Preserve customer points, only clear broken pipe/node bindings
          for (const [cid, cp] of Object.entries(nextCustomers)) {
            const lostNode = cp.allocatedNodeId === op.id;
            const lostPipe = Boolean(cp.allocatedPipeId && removedLinkIds.has(cp.allocatedPipeId));
            if (lostNode || lostPipe) {
              nextCustomers[cid] = {
                ...cp,
                allocatedNodeId: lostNode ? undefined : cp.allocatedNodeId,
                allocatedPipeId: lostPipe ? undefined : cp.allocatedPipeId,
              };
            }
          }
          if (incidentLinks.length > 0) {
            warnings.push(
              `Deleting node "${op.id}" cascaded to ${incidentLinks.length} incident link(s).`
            );
          }
          appliedCount++;
        }
      }
    } else if (op.kind === 'upsert_link') {
      errorReason = validateLinkCandidate(op.link, nextNodes, isSchematic);
      if (!errorReason) {
        nextLinks[op.link.id] = {
          ...op.link,
          vertices: op.link.vertices.map((v) => ({ lat: v.lat, lng: v.lng })),
        };
        appliedCount++;
      }
    } else if (op.kind === 'delete_link') {
      if (!nextLinks[op.id]) {
        errorReason = `Link "${op.id}" does not exist.`;
      } else {
        delete nextLinks[op.id];
        for (const [cid, cp] of Object.entries(nextCustomers)) {
          if (cp.allocatedPipeId === op.id) {
            nextCustomers[cid] = { ...cp, allocatedPipeId: undefined };
          }
        }
        appliedCount++;
      }
    } else if (op.kind === 'split_pipe') {
      const targetPipe = nextLinks[op.pipeId];
      if (!targetPipe || targetPipe.type !== 'pipe') {
        errorReason = `Pipe "${op.pipeId}" not found or not a pipe.`;
      } else if (!isValidCoordinatePair(op.point.lat, op.point.lng, isSchematic)) {
        errorReason = `Invalid split point coordinates on pipe "${op.pipeId}".`;
      } else {
        const nFrom = nextNodes[targetPipe.fromNode];
        const nTo = nextNodes[targetPipe.toNode];
        if (!nFrom || !nTo) {
          errorReason = `Pipe "${op.pipeId}" has missing endpoint nodes.`;
        } else {
          const tempNet: HydraulicNetwork = {
            ...network,
            nodes: nextNodes,
            links: nextLinks,
            customerPoints: nextCustomers,
            options: nextOptions,
          };
          const poly = getLinkPolyline(tempNet, targetPipe);
          let splitSegIdx = 0;
          let projPt: LatLngPoint = { lat: op.point.lat, lng: op.point.lng };
          let bestDist = Infinity;
          for (let s = 0; s < poly.length - 1; s++) {
            const res = pointToSegmentMeters(
              op.point.lat,
              op.point.lng,
              poly[s].lat,
              poly[s].lng,
              poly[s + 1].lat,
              poly[s + 1].lng
            );
            if (res.distM < bestDist) {
              bestDist = res.distM;
              splitSegIdx = s;
              projPt = { lat: res.projLat, lng: res.projLng };
            }
          }

          let newNodeId = op.newNodeId ? sanitizeEpanetId(op.newNodeId, 'J') : '';
          if (!newNodeId || nextNodes[newNodeId]) {
            let jIdx = Object.keys(nextNodes).length + 1;
            while (nextNodes[`J-${jIdx}`]) jIdx++;
            newNodeId = `J-${jIdx}`;
          }

          const vertsA = targetPipe.vertices.slice(0, splitSegIdx);
          const vertsB = targetPipe.vertices.slice(splitSegIdx);
          const conv = getUnitConversion(nextOptions.flowUnits, nextOptions.specificGravity);
          const lenAMeters = calculatePolylineLengthMeters([nFrom, ...vertsA, projPt]);
          const lenBMeters = calculatePolylineLengthMeters([projPt, ...vertsB, nTo]);
          const totalMeters = Math.max(1e-6, lenAMeters + lenBMeters);
          const ratioA = lenAMeters / totalMeters;

          const elev =
            op.elevationOverride !== undefined && Number.isFinite(op.elevationOverride)
              ? Number(op.elevationOverride.toFixed(2))
              : Number((nFrom.elevation + (nTo.elevation - nFrom.elevation) * ratioA).toFixed(2));

          const newNode: NetworkNode = {
            id: newNodeId,
            type: 'junction',
            lat: projPt.lat,
            lng: projPt.lng,
            elevation: elev,
            baseDemand: 0,
            enabled: true,
            tag: targetPipe.tag || nFrom.tag,
          };

          let pIdx = Object.keys(nextLinks).length + 1;
          const candA = `${op.pipeId}_1`;
          while (nextLinks[`P-${pIdx}`]) pIdx++;
          const pipeAId = !nextLinks[candA] ? candA : `P-${pIdx++}`;
          while (nextLinks[`P-${pIdx}`] || `P-${pIdx}` === pipeAId) pIdx++;
          const candB = `${op.pipeId}_2`;
          const pipeBId = !nextLinks[candB] && candB !== pipeAId ? candB : `P-${pIdx}`;

          const pipeA: PipeLink = {
            ...targetPipe,
            id: pipeAId,
            fromNode: targetPipe.fromNode,
            toNode: newNodeId,
            vertices: vertsA,
            length: Math.max(0.5, Number((targetPipe.length * ratioA || lenAMeters * conv.mToLength).toFixed(1))),
          };
          const pipeB: PipeLink = {
            ...targetPipe,
            id: pipeBId,
            fromNode: newNodeId,
            toNode: targetPipe.toNode,
            vertices: vertsB,
            length: Math.max(
              0.5,
              Number((targetPipe.length * (1 - ratioA) || lenBMeters * conv.mToLength).toFixed(1))
            ),
          };

          nextNodes[newNodeId] = newNode;
          delete nextLinks[op.pipeId];
          nextLinks[pipeAId] = pipeA;
          nextLinks[pipeBId] = pipeB;

          for (const [cid, cp] of Object.entries(nextCustomers)) {
            if (cp.allocatedPipeId === op.pipeId) {
              const dA = pointToSegmentMeters(
                cp.lat,
                cp.lng,
                nFrom.lat,
                nFrom.lng,
                projPt.lat,
                projPt.lng
              ).distM;
              const dB = pointToSegmentMeters(
                cp.lat,
                cp.lng,
                projPt.lat,
                projPt.lng,
                nTo.lat,
                nTo.lng
              ).distM;
              const chosen = dA <= dB ? pipeA : pipeB;
              const endA = nextNodes[chosen.fromNode];
              const endB = nextNodes[chosen.toNode];
              const d1 = endA ? calculatePolylineLengthMeters([cp, endA]) : Infinity;
              const d2 = endB ? calculatePolylineLengthMeters([cp, endB]) : Infinity;
              nextCustomers[cid] = {
                ...cp,
                allocatedPipeId: chosen.id,
                allocatedNodeId: d1 <= d2 ? chosen.fromNode : chosen.toNode,
              };
            }
          }
          appliedCount++;
        }
      }
    } else if (op.kind === 'upsert_customer') {
      errorReason = validateCustomerCandidate(op.customer, isSchematic);
      if (!errorReason) {
        let nextCp = { ...op.customer };
        if (nextCp.allocatedNodeId && !nextNodes[nextCp.allocatedNodeId]) {
          if (mode === 'strict') {
            errorReason = `Customer "${nextCp.id}" references missing node "${nextCp.allocatedNodeId}".`;
          } else {
            warnings.push(
              `Customer "${nextCp.id}" allocatedNodeId "${nextCp.allocatedNodeId}" not found; cleared allocation.`
            );
            nextCp = { ...nextCp, allocatedNodeId: undefined, allocatedPipeId: undefined };
          }
        }
        if (!errorReason && nextCp.allocatedPipeId && !nextLinks[nextCp.allocatedPipeId]) {
          if (mode === 'strict') {
            errorReason = `Customer "${nextCp.id}" references missing pipe "${nextCp.allocatedPipeId}".`;
          } else {
            warnings.push(
              `Customer "${nextCp.id}" allocatedPipeId "${nextCp.allocatedPipeId}" not found; cleared pipe ref.`
            );
            nextCp = { ...nextCp, allocatedPipeId: undefined };
          }
        }
        if (!errorReason) {
          nextCustomers[nextCp.id] = nextCp;
          appliedCount++;
        }
      }
    } else if (op.kind === 'delete_customer') {
      if (!nextCustomers[op.id]) {
        errorReason = `Customer "${op.id}" does not exist.`;
      } else {
        delete nextCustomers[op.id];
        appliedCount++;
      }
    } else if (op.kind === 'update_options') {
      const merged = { ...nextOptions, ...op.patch };
      if (
        !Number.isFinite(merged.demandMultiplier) ||
        merged.demandMultiplier < 0 ||
        !Number.isFinite(merged.durationHours) ||
        merged.durationHours < 0 ||
        !Number.isFinite(merged.hydraulicTimestepHours) ||
        merged.hydraulicTimestepHours <= 0
      ) {
        errorReason = 'Invalid simulation options (negative or non-finite duration/timestep/demandMultiplier).';
      } else {
        nextOptions = merged;
        appliedCount++;
      }
    }

    if (errorReason) {
      rejectedOps.push({ index: i, op, reason: errorReason });
      if (mode === 'strict') {
        return {
          ok: false,
          network,
          appliedCount: 0,
          rejectedOps,
          warnings,
        };
      }
    }
  }

  return {
    ok: rejectedOps.length === 0,
    network: {
      ...network,
      nodes: nextNodes,
      links: nextLinks,
      customerPoints: nextCustomers,
      options: nextOptions,
    },
    appliedCount,
    rejectedOps,
    warnings,
  };
}

/**
 * Audits an entire HydraulicNetwork against all EPANET 2.2 structural & numerical invariants.
 */
export function validateNetworkInvariants(network: HydraulicNetwork): TopologyViolation[] {
  const violations: TopologyViolation[] = [];
  const isSchematic = Boolean(network.coordinateBounds?.isSchematic);

  for (const node of Object.values(network.nodes)) {
    const err = validateNodeCandidate(node, isSchematic);
    if (err) {
      violations.push({
        code: !isValidEpanetId(node.id)
          ? 'INVALID_ID'
          : !isValidCoordinatePair(node.lat, node.lng, isSchematic)
            ? 'INVALID_COORDS'
            : !Number.isFinite(node.elevation)
              ? 'INVALID_ELEVATION'
              : 'INVALID_NODE_ATTR',
        severity: 'error',
        assetKind: 'node',
        assetId: node.id,
        message: err,
      });
    }
  }

  for (const link of Object.values(network.links)) {
    const err = validateLinkCandidate(link, network.nodes, isSchematic);
    if (err) {
      violations.push({
        code: !isValidEpanetId(link.id)
          ? 'INVALID_ID'
          : link.fromNode === link.toNode
            ? 'SELF_LOOP_LINK'
            : !network.nodes[link.fromNode] || !network.nodes[link.toNode]
              ? 'DANGLING_LINK'
              : err.includes('vertex')
                ? 'INVALID_VERTICES'
                : 'INVALID_LINK_ATTR',
        severity: 'error',
        assetKind: 'link',
        assetId: link.id,
        message: err,
      });
    }
  }

  for (const cp of Object.values(network.customerPoints ?? {})) {
    const cpErr = validateCustomerCandidate(cp, isSchematic);
    if (cpErr) {
      violations.push({
        code: 'INVALID_COORDS',
        severity: 'error',
        assetKind: 'customer',
        assetId: cp.id,
        message: cpErr,
      });
      continue;
    }
    if (
      (cp.allocatedNodeId && !network.nodes[cp.allocatedNodeId]) ||
      (cp.allocatedPipeId && !network.links[cp.allocatedPipeId])
    ) {
      violations.push({
        code: 'DANGLING_CUSTOMER_ALLOC',
        severity: 'warning',
        assetKind: 'customer',
        assetId: cp.id,
        message: `Customer ${cp.id} references missing allocated node/pipe.`,
      });
    }
  }

  return violations;
}

/**
 * Repairs broken topology invariants in-place into a clean immutable copy:
 * - drops nodes with NaN/invalid coordinates
 * - drops dangling links and self-loops
 * - strips non-finite intermediate vertices
 * - clamps non-positive pipe diameter/length/roughness & tank levels
 * - disconnects (never deletes) customer points referencing removed links/nodes
 */
export function repairNetworkInvariants(
  network: HydraulicNetwork
): NetworkInvariantRepairResult {
  const isSchematic = Boolean(network.coordinateBounds?.isSchematic);
  const removedNodeIds: string[] = [];
  const removedLinkIds: string[] = [];
  const disconnectedCustomerIds: string[] = [];
  const repairedDetails: string[] = [];

  const cleanNodes: Record<string, NetworkNode> = {};
  for (const [key, rawNode] of Object.entries(network.nodes)) {
    const id = isValidEpanetId(rawNode.id) ? rawNode.id : sanitizeEpanetId(key, 'N');
    if (!isValidCoordinatePair(rawNode.lat, rawNode.lng, isSchematic)) {
      removedNodeIds.push(rawNode.id || key);
      repairedDetails.push(`Removed node ${rawNode.id || key} due to invalid coordinates.`);
      continue;
    }
    const safeElevation = Number.isFinite(rawNode.elevation) ? rawNode.elevation : 0;
    if (safeElevation !== rawNode.elevation) {
      repairedDetails.push(`Reset non-finite elevation on node ${id} to 0.`);
    }

    if (rawNode.type === 'junction') {
      const safeDemand = Number.isFinite(rawNode.baseDemand) ? rawNode.baseDemand : 0;
      cleanNodes[id] = { ...rawNode, id, elevation: safeElevation, baseDemand: safeDemand };
    } else if (rawNode.type === 'reservoir') {
      const safeHead = Number.isFinite(rawNode.head) ? rawNode.head : safeElevation + 20;
      cleanNodes[id] = { ...rawNode, id, elevation: safeElevation, head: safeHead };
    } else {
      const minL = Number.isFinite(rawNode.minLevel) && rawNode.minLevel >= 0 ? rawNode.minLevel : 0;
      const maxL =
        Number.isFinite(rawNode.maxLevel) && rawNode.maxLevel > minL ? rawNode.maxLevel : minL + 5;
      const initL = Number.isFinite(rawNode.initLevel)
        ? Math.max(minL, Math.min(maxL, rawNode.initLevel))
        : (minL + maxL) / 2;
      const dia = Number.isFinite(rawNode.diameter) && rawNode.diameter > 0 ? rawNode.diameter : 10;
      cleanNodes[id] = {
        ...rawNode,
        id,
        elevation: safeElevation,
        minLevel: minL,
        maxLevel: maxL,
        initLevel: initL,
        diameter: dia,
      };
    }
  }

  const cleanLinks: Record<string, NetworkLink> = {};
  for (const [key, rawLink] of Object.entries(network.links)) {
    const id = isValidEpanetId(rawLink.id) ? rawLink.id : sanitizeEpanetId(key, 'L');
    if (
      !rawLink.fromNode ||
      !rawLink.toNode ||
      rawLink.fromNode === rawLink.toNode ||
      !cleanNodes[rawLink.fromNode] ||
      !cleanNodes[rawLink.toNode]
    ) {
      removedLinkIds.push(rawLink.id || key);
      repairedDetails.push(
        `Removed invalid/dangling/self-loop link ${rawLink.id || key} (${rawLink.fromNode}->${rawLink.toNode}).`
      );
      continue;
    }

    const safeVertices = (Array.isArray(rawLink.vertices) ? rawLink.vertices : []).filter((v) =>
      Boolean(v && isValidCoordinatePair(v.lat, v.lng, isSchematic))
    );
    if (Array.isArray(rawLink.vertices) && safeVertices.length !== rawLink.vertices.length) {
      repairedDetails.push(`Stripped invalid vertices from link ${id}.`);
    }

    if (rawLink.type === 'pipe') {
      const diameter = Number.isFinite(rawLink.diameter) && rawLink.diameter > 0 ? rawLink.diameter : 150;
      const length = Number.isFinite(rawLink.length) && rawLink.length > 0 ? rawLink.length : 10;
      const roughness = Number.isFinite(rawLink.roughness) && rawLink.roughness > 0 ? rawLink.roughness : 130;
      const minorLoss = Number.isFinite(rawLink.minorLoss) && rawLink.minorLoss >= 0 ? rawLink.minorLoss : 0;
      cleanLinks[id] = {
        ...rawLink,
        id,
        vertices: safeVertices,
        diameter,
        length,
        roughness,
        minorLoss,
      };
    } else if (rawLink.type === 'valve') {
      const diameter = Number.isFinite(rawLink.diameter) && rawLink.diameter > 0 ? rawLink.diameter : 150;
      const setting = Number.isFinite(rawLink.setting) ? rawLink.setting : 0;
      const minorLoss = Number.isFinite(rawLink.minorLoss) && rawLink.minorLoss >= 0 ? rawLink.minorLoss : 0;
      cleanLinks[id] = { ...rawLink, id, vertices: safeVertices, diameter, setting, minorLoss };
    } else {
      const speed = Number.isFinite(rawLink.speed) && rawLink.speed >= 0 ? rawLink.speed : 1;
      cleanLinks[id] = { ...rawLink, id, vertices: safeVertices, speed };
    }
  }

  const cleanCustomers: Record<string, CustomerPoint> = {};
  for (const [key, cp] of Object.entries(network.customerPoints ?? {})) {
    const id = isValidEpanetId(cp.id) ? cp.id : sanitizeEpanetId(key, 'SR');
    if (!isValidCoordinatePair(cp.lat, cp.lng, isSchematic)) continue;
    const validNode = cp.allocatedNodeId && cleanNodes[cp.allocatedNodeId] ? cp.allocatedNodeId : undefined;
    const validPipe = cp.allocatedPipeId && cleanLinks[cp.allocatedPipeId] ? cp.allocatedPipeId : undefined;
    if (
      (cp.allocatedNodeId && !validNode) ||
      (cp.allocatedPipeId && !validPipe)
    ) {
      disconnectedCustomerIds.push(id);
      repairedDetails.push(`Unlinked customer ${id} from missing node/pipe.`);
    }
    cleanCustomers[id] = {
      ...cp,
      id,
      baseDemand: Number.isFinite(cp.baseDemand) && cp.baseDemand >= 0 ? cp.baseDemand : 0,
      allocatedNodeId: validNode,
      allocatedPipeId: validPipe,
    };
  }

  const repaired =
    removedNodeIds.length > 0 ||
    removedLinkIds.length > 0 ||
    disconnectedCustomerIds.length > 0 ||
    repairedDetails.length > 0;

  return {
    network: {
      ...network,
      nodes: cleanNodes,
      links: cleanLinks,
      customerPoints: cleanCustomers,
    },
    repaired,
    removedNodeIds,
    removedLinkIds,
    disconnectedCustomerIds,
    repairedDetails,
  };
}
