import {
  AssetSelectionItem,
  HydraulicNetwork,
  TimestepResult,
} from './types';

export type MapQueryTarget = 'nodes' | 'links';
export type MapQueryOperator = 'lt' | 'lte' | 'gt' | 'gte' | 'eq';
export type MapQueryNodeMetric =
  | 'pressure'
  | 'head'
  | 'demand'
  | 'elevation'
  | 'quality'
  | 'waterAge';
export type MapQueryLinkMetric =
  | 'flow'
  | 'velocity'
  | 'unitHeadloss'
  | 'diameter'
  | 'length'
  | 'roughness';

export interface MapQuerySpec {
  target: MapQueryTarget;
  metric: MapQueryNodeMetric | MapQueryLinkMetric;
  operator: MapQueryOperator;
  threshold: number;
}

export interface MapQueryMatch {
  id: string;
  kind: 'node' | 'link';
  value: number;
}

export interface MapQueryResult {
  matchedIds: string[];
  matchedItems: AssetSelectionItem[];
  matches: MapQueryMatch[];
  totalEvaluated: number;
  missingSimulation: boolean;
}

export const MAP_QUERY_NODE_METRICS: Array<{
  id: MapQueryNodeMetric;
  labelId: string;
  labelEn: string;
  isDynamic: boolean;
  unit: string;
}> = [
  { id: 'pressure', labelId: 'Tekanan', labelEn: 'Pressure', isDynamic: true, unit: 'm' },
  { id: 'head', labelId: 'Head Hidrolis', labelEn: 'Total Head', isDynamic: true, unit: 'm' },
  { id: 'demand', labelId: 'Kebutuhan (Demand)', labelEn: 'Demand', isDynamic: true, unit: '' },
  { id: 'elevation', labelId: 'Elevasi', labelEn: 'Elevation', isDynamic: false, unit: 'm' },
  { id: 'quality', labelId: 'Kualitas Air', labelEn: 'Quality', isDynamic: true, unit: 'mg/L' },
  { id: 'waterAge', labelId: 'Umur Air', labelEn: 'Water Age', isDynamic: true, unit: 'jam' },
];

export const MAP_QUERY_LINK_METRICS: Array<{
  id: MapQueryLinkMetric;
  labelId: string;
  labelEn: string;
  isDynamic: boolean;
  unit: string;
}> = [
  { id: 'velocity', labelId: 'Kecepatan (|v|)', labelEn: 'Velocity (|v|)', isDynamic: true, unit: 'm/s' },
  { id: 'flow', labelId: 'Debit (|Q|)', labelEn: 'Flow (|Q|)', isDynamic: true, unit: '' },
  { id: 'unitHeadloss', labelId: 'Headloss Unit', labelEn: 'Unit Headloss', isDynamic: true, unit: 'm/km' },
  { id: 'diameter', labelId: 'Diameter', labelEn: 'Diameter', isDynamic: false, unit: 'mm' },
  { id: 'length', labelId: 'Panjang', labelEn: 'Length', isDynamic: false, unit: 'm' },
  { id: 'roughness', labelId: 'Kekasaran (C/e/n)', labelEn: 'Roughness', isDynamic: false, unit: '' },
];

function compareValue(value: number, op: MapQueryOperator, threshold: number): boolean {
  switch (op) {
    case 'lt':
      return value < threshold;
    case 'lte':
      return value <= threshold;
    case 'gt':
      return value > threshold;
    case 'gte':
      return value >= threshold;
    case 'eq':
      return Math.abs(value - threshold) <= 1e-3;
  }
}

export function evaluateMapQuery(
  network: HydraulicNetwork,
  timestep: TimestepResult | undefined,
  spec: MapQuerySpec
): MapQueryResult {
  const threshold = Number.isFinite(spec.threshold) ? spec.threshold : 0;
  const matches: MapQueryMatch[] = [];
  let totalEvaluated = 0;
  let missingSimulation = false;

  if (spec.target === 'nodes') {
    const isDynamic =
      spec.metric === 'pressure' ||
      spec.metric === 'head' ||
      spec.metric === 'demand' ||
      spec.metric === 'quality' ||
      spec.metric === 'waterAge';

    if (isDynamic && !timestep) {
      return {
        matchedIds: [],
        matchedItems: [],
        matches: [],
        totalEvaluated: 0,
        missingSimulation: true,
      };
    }

    for (const node of Object.values(network.nodes)) {
      if (node.enabled === false) continue;
      let val: number | undefined;
      if (spec.metric === 'elevation') {
        val = node.elevation;
      } else if (timestep) {
        const nr = timestep.nodes[node.id];
        if (!nr) continue;
        if (spec.metric === 'pressure') val = nr.pressure;
        else if (spec.metric === 'head') val = nr.head;
        else if (spec.metric === 'demand') val = nr.demand;
        else if (spec.metric === 'quality') val = nr.quality;
        else if (spec.metric === 'waterAge') val = nr.waterAge;
      }

      if (typeof val !== 'number' || !Number.isFinite(val)) continue;
      totalEvaluated++;
      if (compareValue(val, spec.operator, threshold)) {
        matches.push({ id: node.id, kind: 'node', value: val });
      }
    }
  } else {
    const isDynamic =
      spec.metric === 'flow' ||
      spec.metric === 'velocity' ||
      spec.metric === 'unitHeadloss';

    if (isDynamic && !timestep) {
      missingSimulation = true;
      return {
        matchedIds: [],
        matchedItems: [],
        matches: [],
        totalEvaluated: 0,
        missingSimulation,
      };
    }

    for (const link of Object.values(network.links)) {
      if (link.enabled === false) continue;
      let val: number | undefined;
      if (spec.metric === 'diameter') {
        if (link.type === 'pipe' || link.type === 'valve') val = link.diameter;
      } else if (spec.metric === 'length') {
        if (link.type === 'pipe') val = link.length;
      } else if (spec.metric === 'roughness') {
        if (link.type === 'pipe') val = link.roughness;
      } else if (timestep) {
        const lr = timestep.links[link.id];
        if (!lr) continue;
        if (spec.metric === 'flow') val = Math.abs(lr.flow);
        else if (spec.metric === 'velocity') val = Math.abs(lr.velocity);
        else if (spec.metric === 'unitHeadloss') val = Math.abs(lr.unitHeadloss);
      }

      if (typeof val !== 'number' || !Number.isFinite(val)) continue;
      totalEvaluated++;
      if (compareValue(val, spec.operator, threshold)) {
        matches.push({ id: link.id, kind: 'link', value: val });
      }
    }
  }

  matches.sort((a, b) => a.id.localeCompare(b.id));

  return {
    matchedIds: matches.map((m) => m.id),
    matchedItems: matches.map((m) => ({ kind: m.kind, id: m.id })),
    matches,
    totalEvaluated,
    missingSimulation,
  };
}
