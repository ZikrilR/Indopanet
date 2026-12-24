import type {
  CustomerAllocationApplyMode,
  CustomerAllocationMethod,
  CustomerAllocationRule,
  CustomerAllocationSplit,
  CustomerPoint,
  DemandCategory,
  HydraulicNetwork,
  JunctionNode,
  NetworkNode,
  PipeLink,
} from './types.ts';
import { getUnitConversion } from './units.ts';
import { convertDemandToFlowUnits } from './customerImporters.ts';
import {
  createLocalMeterOrigin,
  distancePointToSegment2D,
  type LocalMeterOrigin,
  type Point2D,
  projectLatLngToLocalMeters,
  SpatialGrid2D,
} from './spatialIndex.ts';

export const MANAGED_CUSTOMER_CATEGORY_NAME = 'Customer_Allocated';
export const DEFAULT_ENDPOINT_SNAP_RATIO = 0.02;
export const DEFAULT_BUILDING_LPD_PER_M2 = 15; // Typical Indonesian mixed residential/building estimate (L/m²/day)

export type CustomerDemandSourceMode = 'customer-base' | 'building-area';

export type UnallocatedReason =
  | 'exceeds-max-distance'
  | 'exceeds-max-diameter'
  | 'no-candidate'
  | 'invalid-coords';

export interface SpatialDemandAllocationOptions {
  method?: CustomerAllocationMethod;
  scope?: 'all' | 'unallocated' | 'selected';
  selectedCustomerIds?: Set<string>;
  selectedPipeIds?: Set<string>;
  rules: CustomerAllocationRule[];
  demandSource?: CustomerDemandSourceMode;
  buildingLpdPerM2?: number;
  applyMode?: CustomerAllocationApplyMode;
  /** In 'junction-base-demand' mode, whether to add to existing baseDemand or replace it. Defaults to 'replace'. */
  baseDemandUpdateStrategy?: 'add' | 'replace';
  /** Ratio threshold near pipe endpoints to snap 100% to a single junction instead of creating tiny splits. */
  endpointSnapRatio?: number;
  /** Max number of unallocated sample rows included in preview report. */
  maxUnallocatedSamples?: number;
}

export interface UnallocatedCustomerSample {
  id: string;
  label: string;
  demand: number;
  nearestDistanceM: number | null;
  nearestAssetId?: string;
  reason: UnallocatedReason;
}

export interface JunctionDemandDeltaRow {
  nodeId: string;
  existingBaseDemand: number;
  addedDemand: number;
  resultingTotalDemand: number;
  assignedCustomerCount: number;
  effectiveWeightSum: number;
}

export interface SpatialDemandAllocationReport {
  updated: Record<string, CustomerPoint>;
  updatedNodes: Record<string, NetworkNode>;
  allocatedCount: number;
  unallocatedCount: number;
  evaluatedCount: number;
  splitAllocatedCount: number;
  totalInputDemand: number;
  totalAllocatedDemand: number;
  totalUnallocatedDemand: number;
  totalAllocatedLps: number;
  avgDistanceM: number;
  maxDistanceM: number;
  method: CustomerAllocationMethod;
  applyMode: CustomerAllocationApplyMode;
  demandSource: CustomerDemandSourceMode;
  unallocatedSamples: UnallocatedCustomerSample[];
  junctionDeltas: JunctionDemandDeltaRow[];
  elapsedMs: number;
  topologySafe: boolean;
  demandConserved: boolean;
  /** True when applyMode writes demands onto junctions (caller should disable double-counting CP scenario). */
  writesToJunctions: boolean;
}

interface IndexedPipeSegment {
  pipe: PipeLink;
  diamMm: number;
  fromNode: NetworkNode;
  toNode: NetworkNode;
  segStart: Point2D;
  segEnd: Point2D;
  segStartArcM: number;
  segLenM: number;
  totalArcM: number;
}

interface IndexedJunction {
  node: JunctionNode;
  xy: Point2D;
}

function isValidLatLng(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

/**
 * Resolves normalized allocation splits for a CustomerPoint against active nodes in the network.
 * Single source of truth shared by allocator, demand scenarios, and EPANET INP exporter.
 */
export function resolveCustomerAllocationSplits(
  cp: CustomerPoint,
  nodes: Record<string, NetworkNode>
): CustomerAllocationSplit[] {
  const rawSplits = cp.allocationSplits;
  if (Array.isArray(rawSplits) && rawSplits.length > 0) {
    const valid = rawSplits.filter(
      (s) =>
        s &&
        typeof s.nodeId === 'string' &&
        Number.isFinite(s.weight) &&
        s.weight > 0 &&
        nodes[s.nodeId] &&
        nodes[s.nodeId].enabled !== false
    );
    if (valid.length > 0) {
      // Prefer junction entries if mixed with non-junctions
      const junctionsOnly = valid.filter((s) => nodes[s.nodeId].type === 'junction');
      const pool = junctionsOnly.length > 0 ? junctionsOnly : valid;
      const total = pool.reduce((sum, s) => sum + s.weight, 0);
      if (total > 1e-12) {
        return pool.map((s) => ({
          nodeId: s.nodeId,
          weight: s.weight / total,
        }));
      }
    }
  }
  if (cp.allocatedNodeId && nodes[cp.allocatedNodeId] && nodes[cp.allocatedNodeId].enabled !== false) {
    return [{ nodeId: cp.allocatedNodeId, weight: 1 }];
  }
  return [];
}

/**
 * Reads total customer demand in active network flow units.
 */
export function getCustomerRawDemand(cp: CustomerPoint): number {
  if (cp.demandCategories && cp.demandCategories.length > 0) {
    let sum = 0;
    for (const dc of cp.demandCategories) {
      if (Number.isFinite(dc.baseDemand)) sum += dc.baseDemand;
    }
    return sum;
  }
  return Number.isFinite(cp.baseDemand) ? cp.baseDemand : 0;
}

function readOptionalNumericAttr(
  attrs: Record<string, string | number | null> | undefined,
  keys: string[]
): number | null {
  if (!attrs) return null;
  const entries = Object.entries(attrs);
  for (const key of keys) {
    const target = key.toLowerCase();
    for (const [k, v] of entries) {
      if (k.toLowerCase() === target && v !== null && v !== '') {
        const n = Number(v);
        if (Number.isFinite(n) && n > 0) return n;
      }
    }
  }
  return null;
}

/**
 * Estimates customer demand using either explicit customer base demand or building footprint area (m² × floors × L/m²/d).
 */
export function computeEffectiveCustomerDemand(
  cp: CustomerPoint,
  network: HydraulicNetwork,
  demandSource: CustomerDemandSourceMode,
  buildingLpdPerM2 = DEFAULT_BUILDING_LPD_PER_M2
): number {
  if (demandSource === 'building-area') {
    const areaM2 =
      (Number.isFinite(cp.buildingAreaM2) && (cp.buildingAreaM2 ?? 0) > 0
        ? cp.buildingAreaM2!
        : readOptionalNumericAttr(cp.customAttributes, [
            'area_m2',
            'luas_m2',
            'luas_bangunan',
            'luas',
            'area',
            'shape_area',
            'footprint_m2',
          ])) ?? 0;
    if (areaM2 > 0) {
      const floors =
        (Number.isFinite(cp.buildingFloors) && (cp.buildingFloors ?? 0) > 0
          ? cp.buildingFloors!
          : readOptionalNumericAttr(cp.customAttributes, [
              'floors',
              'lantai',
              'jml_lantai',
              'num_floors',
              'levels',
            ])) ?? 1;
      const safeLpd =
        Number.isFinite(buildingLpdPerM2) && buildingLpdPerM2 >= 0
          ? buildingLpdPerM2
          : DEFAULT_BUILDING_LPD_PER_M2;
      const lpd = areaM2 * Math.max(1, floors) * safeLpd;
      return convertDemandToFlowUnits(lpd, 'l/d', network.options.flowUnits);
    }
  }
  return getCustomerRawDemand(cp);
}

function buildLocalOrigin(
  nodes: NetworkNode[],
  customers: CustomerPoint[]
): LocalMeterOrigin {
  let sumLat = 0;
  let sumLng = 0;
  let count = 0;
  for (const n of nodes) {
    if (isValidLatLng(n.lat, n.lng)) {
      sumLat += n.lat;
      sumLng += n.lng;
      count++;
    }
  }
  if (count === 0) {
    for (const c of customers) {
      if (isValidLatLng(c.lat, c.lng)) {
        sumLat += c.lat;
        sumLng += c.lng;
        count++;
      }
    }
  }
  return createLocalMeterOrigin(count > 0 ? sumLat / count : -6.2, count > 0 ? sumLng / count : 106.8);
}

function computeSplitWeightsForPipe(
  fromNode: NetworkNode,
  toNode: NetworkNode,
  arcRatio: number,
  endpointSnapRatio: number
): { primaryNodeId: string; splits: CustomerAllocationSplit[] } {
  const fromIsJ = fromNode.type === 'junction';
  const toIsJ = toNode.type === 'junction';

  if (fromIsJ && !toIsJ) {
    return {
      primaryNodeId: fromNode.id,
      splits: [{ nodeId: fromNode.id, weight: 1 }],
    };
  }
  if (!fromIsJ && toIsJ) {
    return {
      primaryNodeId: toNode.id,
      splits: [{ nodeId: toNode.id, weight: 1 }],
    };
  }

  const t = Math.max(0, Math.min(1, Number.isFinite(arcRatio) ? arcRatio : 0.5));
  if (t <= endpointSnapRatio || fromNode.id === toNode.id) {
    return {
      primaryNodeId: fromNode.id,
      splits: [{ nodeId: fromNode.id, weight: 1 }],
    };
  }
  if (t >= 1 - endpointSnapRatio) {
    return {
      primaryNodeId: toNode.id,
      splits: [{ nodeId: toNode.id, weight: 1 }],
    };
  }

  const wFrom = Number((1 - t).toFixed(4));
  const wTo = Number((1 - wFrom).toFixed(4));
  return {
    primaryNodeId: wFrom >= wTo ? fromNode.id : toNode.id,
    splits: [
      { nodeId: fromNode.id, weight: wFrom },
      { nodeId: toNode.id, weight: wTo },
    ],
  };
}

/**
 * SpatialGrid2D-accelerated automated demand allocation engine.
 * Supports:
 * - 'nearest-pipe-split': Projects SR onto nearest pipe polyline and proportionally splits demand by arc length.
 * - 'nearest-pipe-endpoint': Projects SR onto nearest pipe polyline and snaps 100% to closer junction endpoint.
 * - 'nearest-junction': Voronoi-equivalent allocation directly to nearest enabled junction node.
 */
export function runSpatialDemandAllocation(
  network: HydraulicNetwork,
  options: SpatialDemandAllocationOptions
): SpatialDemandAllocationReport {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const method: CustomerAllocationMethod = options.method ?? 'nearest-pipe-split';
  const applyMode: CustomerAllocationApplyMode = options.applyMode ?? 'link-customers';
  const demandSource: CustomerDemandSourceMode = options.demandSource ?? 'customer-base';
  const baseStrategy = options.baseDemandUpdateStrategy ?? 'replace';
  const snapRatio =
    typeof options.endpointSnapRatio === 'number' && Number.isFinite(options.endpointSnapRatio)
      ? Math.max(0, Math.min(0.45, options.endpointSnapRatio))
      : DEFAULT_ENDPOINT_SNAP_RATIO;
  const maxSamples = options.maxUnallocatedSamples ?? 25;

  const existing = network.customerPoints ?? {};
  const customers = Object.values(existing);
  const allNodes = Object.values(network.nodes).filter((n) => n.enabled !== false);
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const activeRules = (options.rules ?? []).filter((r) => r.enabled !== false);
  const maxRuleDistance = activeRules.reduce(
    (m, r) => (Number.isFinite(r.maxDistanceM) && r.maxDistanceM > m ? r.maxDistanceM : m),
    0
  );

  const origin = buildLocalOrigin(allNodes, customers);
  const cellSize = Math.max(25, Math.min(500, maxRuleDistance > 0 ? maxRuleDistance / 2 : 100));

  // Build pipe spatial index
  const pipeGrid = new SpatialGrid2D<IndexedPipeSegment>(cellSize);
  const allIndexedPipes: IndexedPipeSegment[] = [];
  let maxPipeCount = 0;

  if (method !== 'nearest-junction') {
    for (const l of Object.values(network.links)) {
      if (l.type !== 'pipe' || l.enabled === false) continue;
      if (
        options.selectedPipeIds &&
        options.selectedPipeIds.size > 0 &&
        !options.selectedPipeIds.has(l.id)
      ) {
        continue;
      }
      const fromNode = network.nodes[l.fromNode];
      const toNode = network.nodes[l.toNode];
      if (!fromNode || !toNode || fromNode.enabled === false || toNode.enabled === false) continue;
      if (!isValidLatLng(fromNode.lat, fromNode.lng) || !isValidLatLng(toNode.lat, toNode.lng)) continue;
      // Never allocate customer demand exclusively onto reservoirs/tanks
      if (fromNode.type !== 'junction' && toNode.type !== 'junction') continue;

      const poly = [
        { lat: fromNode.lat, lng: fromNode.lng },
        ...(Array.isArray(l.vertices) ? l.vertices.filter((v) => isValidLatLng(v.lat, v.lng)) : []),
        { lat: toNode.lat, lng: toNode.lng },
      ];
      const projected = poly.map((p) => projectLatLngToLocalMeters(p, origin));
      const segLens: number[] = [];
      let totalArcM = 0;
      for (let i = 0; i < projected.length - 1; i++) {
        const len = Math.hypot(
          projected[i + 1].x - projected[i].x,
          projected[i + 1].y - projected[i].y
        );
        segLens.push(len);
        totalArcM += len;
      }
      const diamMm = l.diameter * conv.diamToM * 1000;
      let acc = 0;
      for (let i = 0; i < projected.length - 1; i++) {
        const seg: IndexedPipeSegment = {
          pipe: l,
          diamMm,
          fromNode,
          toNode,
          segStart: projected[i],
          segEnd: projected[i + 1],
          segStartArcM: acc,
          segLenM: segLens[i],
          totalArcM,
        };
        acc += segLens[i];
        pipeGrid.insertBBox(
          seg.segStart.x,
          seg.segStart.y,
          seg.segEnd.x,
          seg.segEnd.y,
          seg
        );
        allIndexedPipes.push(seg);
      }
      maxPipeCount++;
    }
  }

  // Build junction spatial index
  const junctionGrid = new SpatialGrid2D<IndexedJunction>(cellSize);
  const allIndexedJunctions: IndexedJunction[] = [];
  if (method === 'nearest-junction') {
    for (const n of allNodes) {
      if (n.type !== 'junction' || !isValidLatLng(n.lat, n.lng)) continue;
      const xy = projectLatLngToLocalMeters(n, origin);
      const item: IndexedJunction = { node: n, xy };
      junctionGrid.insertPoint(xy.x, xy.y, item);
      allIndexedJunctions.push(item);
    }
  }

  const updated: Record<string, CustomerPoint> = {};
  const junctionAgg = new Map<
    string,
    { addedDemand: number; customerIds: Set<string>; weightSum: number }
  >();
  let allocatedCount = 0;
  let unallocatedCount = 0;
  let evaluatedCount = 0;
  let splitAllocatedCount = 0;
  let totalInputDemand = 0;
  let totalAllocatedDemand = 0;
  let totalUnallocatedDemand = 0;
  let distSum = 0;
  let distCount = 0;
  let maxDistUsed = 0;
  const unallocatedSamples: UnallocatedCustomerSample[] = [];

  const recordAllocationStats = (
    cp: CustomerPoint,
    demandVal: number,
    splits: CustomerAllocationSplit[],
    distanceM: number | undefined
  ) => {
    totalAllocatedDemand += demandVal;
    if (splits.length > 1) splitAllocatedCount++;
    if (typeof distanceM === 'number' && Number.isFinite(distanceM)) {
      distSum += distanceM;
      distCount++;
      if (distanceM > maxDistUsed) maxDistUsed = distanceM;
    }
    for (const s of splits) {
      const entry = junctionAgg.get(s.nodeId) ?? {
        addedDemand: 0,
        customerIds: new Set<string>(),
        weightSum: 0,
      };
      entry.addedDemand += demandVal * s.weight;
      entry.customerIds.add(cp.id);
      entry.weightSum += s.weight;
      junctionAgg.set(s.nodeId, entry);
    }
  };

  for (const cp of customers) {
    const effectiveDemand = computeEffectiveCustomerDemand(
      cp,
      network,
      demandSource,
      options.buildingLpdPerM2
    );
    const safeDemand = Number.isFinite(effectiveDemand) ? effectiveDemand : 0;
    totalInputDemand += safeDemand;

    const shouldEvaluate =
      options.scope === 'unallocated'
        ? !cp.allocatedNodeId || !network.nodes[cp.allocatedNodeId]
        : options.scope === 'selected'
          ? Boolean(options.selectedCustomerIds?.has(cp.id))
          : true;

    if (!shouldEvaluate) {
      updated[cp.id] = cp;
      const existingSplits = resolveCustomerAllocationSplits(cp, network.nodes);
      if (existingSplits.length > 0) {
        allocatedCount++;
        recordAllocationStats(cp, safeDemand, existingSplits, cp.allocationDistanceM);
      } else {
        unallocatedCount++;
        totalUnallocatedDemand += safeDemand;
      }
      continue;
    }

    evaluatedCount++;

    if (!isValidLatLng(cp.lat, cp.lng)) {
      unallocatedCount++;
      totalUnallocatedDemand += safeDemand;
      if (unallocatedSamples.length < maxSamples) {
        unallocatedSamples.push({
          id: cp.id,
          label: cp.label || cp.id,
          demand: safeDemand,
          nearestDistanceM: null,
          reason: 'invalid-coords',
        });
      }
      updated[cp.id] = {
        ...cp,
        allocatedPipeId: undefined,
        allocatedNodeId: undefined,
        allocationSplits: undefined,
        allocationDistanceM: undefined,
      };
      continue;
    }

    const ptXY = projectLatLngToLocalMeters(cp, origin);

    let bestPipeId: string | undefined;
    let bestNodeId: string | undefined;
    let bestSplits: CustomerAllocationSplit[] = [];
    let bestDistM = Infinity;

    let closestSeenDist = Infinity;
    let closestSeenAssetId: string | undefined;
    let blockedByDiameter = false;

    if (method === 'nearest-junction') {
      for (const rule of activeRules) {
        const radius = Number.isFinite(rule.maxDistanceM) && rule.maxDistanceM > 0 ? rule.maxDistanceM : 0;
        let candidates = junctionGrid.queryRadius(ptXY.x, ptXY.y, radius);
        if (candidates.length === 0 && allIndexedJunctions.length <= 200) {
          candidates = allIndexedJunctions;
        }
        let ruleBestDist = Infinity;
        let ruleNodeId: string | undefined;
        for (const item of candidates) {
          const d = Math.hypot(ptXY.x - item.xy.x, ptXY.y - item.xy.y);
          if (d < closestSeenDist) {
            closestSeenDist = d;
            closestSeenAssetId = item.node.id;
          }
          if (d <= radius && d < ruleBestDist) {
            ruleBestDist = d;
            ruleNodeId = item.node.id;
          }
        }
        if (ruleNodeId) {
          bestNodeId = ruleNodeId;
          bestSplits = [{ nodeId: ruleNodeId, weight: 1 }];
          bestDistM = ruleBestDist;
          break;
        }
      }
    } else {
      for (const rule of activeRules) {
        const radius = Number.isFinite(rule.maxDistanceM) && rule.maxDistanceM > 0 ? rule.maxDistanceM : 0;
        let candidates = pipeGrid.queryRadius(ptXY.x, ptXY.y, radius);
        // If empty inside search cell, sample a wider check only to explain nearest distance when small
        if (candidates.length === 0 && allIndexedPipes.length <= 500) {
          candidates = allIndexedPipes;
        }
        let ruleBestDist = Infinity;
        let rulePipe: PipeLink | undefined;
        let ruleNodeId: string | undefined;
        let ruleSplits: CustomerAllocationSplit[] = [];

        for (const seg of candidates) {
          const proj = distancePointToSegment2D(
            ptXY.x,
            ptXY.y,
            seg.segStart.x,
            seg.segStart.y,
            seg.segEnd.x,
            seg.segEnd.y
          );
          if (proj.dist < closestSeenDist) {
            closestSeenDist = proj.dist;
            closestSeenAssetId = seg.pipe.id;
          }
          if (seg.diamMm > rule.maxDiameterMm) {
            if (proj.dist <= radius) blockedByDiameter = true;
            continue;
          }
          if (proj.dist <= radius && proj.dist < ruleBestDist) {
            ruleBestDist = proj.dist;
            rulePipe = seg.pipe;

            if (method === 'nearest-pipe-split') {
              const arcAtProj = seg.segStartArcM + proj.t * seg.segLenM;
              const arcRatio = seg.totalArcM > 1e-6 ? arcAtProj / seg.totalArcM : 0.5;
              const splitInfo = computeSplitWeightsForPipe(
                seg.fromNode,
                seg.toNode,
                arcRatio,
                snapRatio
              );
              ruleNodeId = splitInfo.primaryNodeId;
              ruleSplits = splitInfo.splits;
            } else {
              // 'nearest-pipe-endpoint': 100% to closer junction endpoint
              const fromXY = projectLatLngToLocalMeters(seg.fromNode, origin);
              const toXY = projectLatLngToLocalMeters(seg.toNode, origin);
              const dFrom = Math.hypot(ptXY.x - fromXY.x, ptXY.y - fromXY.y);
              const dTo = Math.hypot(ptXY.x - toXY.x, ptXY.y - toXY.y);
              if (seg.fromNode.type === 'junction' && seg.toNode.type !== 'junction') {
                ruleNodeId = seg.fromNode.id;
              } else if (seg.toNode.type === 'junction' && seg.fromNode.type !== 'junction') {
                ruleNodeId = seg.toNode.id;
              } else {
                ruleNodeId = dFrom <= dTo ? seg.fromNode.id : seg.toNode.id;
              }
              ruleSplits = [{ nodeId: ruleNodeId, weight: 1 }];
            }
          }
        }

        if (rulePipe && ruleNodeId) {
          bestPipeId = rulePipe.id;
          bestNodeId = ruleNodeId;
          bestSplits = ruleSplits;
          bestDistM = ruleBestDist;
          break;
        }
      }
    }

    if (bestNodeId && bestSplits.length > 0) {
      allocatedCount++;
      const roundedDist = Number(bestDistM.toFixed(2));
      recordAllocationStats(cp, safeDemand, bestSplits, roundedDist);
      const updatedCp: CustomerPoint = {
        ...cp,
        baseDemand:
          demandSource === 'building-area'
            ? safeDemand
            : cp.baseDemand,
        allocatedPipeId: method === 'nearest-junction' ? undefined : bestPipeId,
        allocatedNodeId: bestNodeId,
        allocationSplits: bestSplits.length > 1 ? bestSplits : undefined,
        allocationMethod: method,
        allocationDistanceM: roundedDist,
      };
      updated[cp.id] = updatedCp;
    } else {
      unallocatedCount++;
      totalUnallocatedDemand += safeDemand;
      if (unallocatedSamples.length < maxSamples) {
        const hasAnyCandidate =
          method === 'nearest-junction' ? allIndexedJunctions.length > 0 : maxPipeCount > 0;
        const reason: UnallocatedReason = !hasAnyCandidate
          ? 'no-candidate'
          : blockedByDiameter && !Number.isFinite(bestDistM)
            ? 'exceeds-max-diameter'
            : 'exceeds-max-distance';
        unallocatedSamples.push({
          id: cp.id,
          label: cp.label || cp.id,
          demand: safeDemand,
          nearestDistanceM: Number.isFinite(closestSeenDist) ? Number(closestSeenDist.toFixed(1)) : null,
          nearestAssetId: closestSeenAssetId,
          reason,
        });
      }
      updated[cp.id] = {
        ...cp,
        allocatedPipeId: undefined,
        allocatedNodeId: undefined,
        allocationSplits: undefined,
        allocationDistanceM: undefined,
      };
    }
  }

  // Build junction delta table & updatedNodes (only mutates nodes when applyMode writes to junctions)
  const junctionDeltas: JunctionDemandDeltaRow[] = [];
  const updatedNodes: Record<string, NetworkNode> = { ...network.nodes };

  for (const [nodeId, node] of Object.entries(network.nodes)) {
    if (node.type !== 'junction') continue;
    const agg = junctionAgg.get(nodeId);
    const existingCats = node.demandCategories ?? [];
    const existingBase = Number.isFinite(node.baseDemand) ? node.baseDemand : 0;

    if (applyMode === 'junction-category') {
      const keptCats = existingCats.filter((dc) => dc.categoryName !== MANAGED_CUSTOMER_CATEGORY_NAME);
      if (agg && agg.addedDemand > 0) {
        const newCat: DemandCategory = {
          id: `cat-sr-${nodeId}`,
          baseDemand: Number(agg.addedDemand.toFixed(6)),
          categoryName: MANAGED_CUSTOMER_CATEGORY_NAME,
        };
        updatedNodes[nodeId] = {
          ...node,
          demandCategories: [...keptCats, newCat],
        };
      } else if (keptCats.length !== existingCats.length) {
        updatedNodes[nodeId] = {
          ...node,
          demandCategories: keptCats.length > 0 ? keptCats : undefined,
        };
      }
    } else if (applyMode === 'junction-base-demand') {
      if (agg) {
        const nextBase =
          baseStrategy === 'add'
            ? existingBase + agg.addedDemand
            : agg.addedDemand;
        updatedNodes[nodeId] = {
          ...node,
          baseDemand: Number(nextBase.toFixed(6)),
        };
      } else if (baseStrategy === 'replace' && existingBase !== 0) {
        // Keep base demand untouched if no customers were assigned to this junction in replace mode
        // unless caller explicitly wanted zeroing — preserving manual demand prevents data loss.
      }
    }

    if (agg && (agg.addedDemand > 0 || agg.customerIds.size > 0)) {
      const added = Number(agg.addedDemand.toFixed(6));
      const resulting =
        applyMode === 'junction-base-demand' && baseStrategy === 'replace'
          ? added
          : Number((existingBase + added).toFixed(6));
      junctionDeltas.push({
        nodeId,
        existingBaseDemand: Number(existingBase.toFixed(6)),
        addedDemand: added,
        resultingTotalDemand: resulting,
        assignedCustomerCount: agg.customerIds.size,
        effectiveWeightSum: Number(agg.weightSum.toFixed(3)),
      });
    }
  }

  junctionDeltas.sort((a, b) => b.addedDemand - a.addedDemand);

  const totalAllocatedLps = Number((totalAllocatedDemand * conv.flowToM3s * 1000).toFixed(4));
  const topologySafe = Object.values(updated).every((cp) => {
    if (!cp.allocatedNodeId) return true;
    if (!network.nodes[cp.allocatedNodeId]) return false;
    if (cp.allocationSplits) {
      return cp.allocationSplits.every(
        (s) => Number.isFinite(s.weight) && s.weight > 0 && Boolean(network.nodes[s.nodeId])
      );
    }
    return true;
  }) && junctionDeltas.every((r) => Number.isFinite(r.addedDemand) && Number.isFinite(r.resultingTotalDemand));

  const demandConserved = Math.abs(totalAllocatedDemand + totalUnallocatedDemand - totalInputDemand) < 1e-4;
  const elapsedMs = Number(
    ((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0).toFixed(2)
  );

  return {
    updated,
    updatedNodes,
    allocatedCount,
    unallocatedCount,
    evaluatedCount,
    splitAllocatedCount,
    totalInputDemand: Number(totalInputDemand.toFixed(6)),
    totalAllocatedDemand: Number(totalAllocatedDemand.toFixed(6)),
    totalUnallocatedDemand: Number(totalUnallocatedDemand.toFixed(6)),
    totalAllocatedLps,
    avgDistanceM: distCount > 0 ? Number((distSum / distCount).toFixed(2)) : 0,
    maxDistanceM: Number(maxDistUsed.toFixed(2)),
    method,
    applyMode,
    demandSource,
    unallocatedSamples,
    junctionDeltas,
    elapsedMs,
    topologySafe,
    demandConserved,
    writesToJunctions: applyMode !== 'link-customers',
  };
}
