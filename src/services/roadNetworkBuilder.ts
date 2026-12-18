import { LatLngPoint } from '../engine/types';
import { sampleActiveDemElevationMeters } from './elevationService';

export interface RoadNodeSpec {
  lat: number;
  lng: number;
  elevation?: number;
  streetName?: string;
}

export interface RoadPipeSpec {
  fromIdx: number;
  toIdx: number;
  vertices: LatLngPoint[];
  streetName?: string;
}

export interface RoadAlignedNetworkLayout {
  source: 'osm-overpass' | 'curated-street' | 'orthogonal-corridor';
  reservoirs: RoadNodeSpec[];
  junctions: RoadNodeSpec[];
  tanks: RoadNodeSpec[];
  pipes: Array<{
    fromRole: 'R' | 'J' | 'T';
    fromIndex: number;
    toRole: 'R' | 'J' | 'T';
    toIndex: number;
    vertices: LatLngPoint[];
    isTrunk?: boolean;
  }>;
}

interface OverpassElement {
  type?: string;
  id?: number;
  tags?: { name?: string; highway?: string };
  geometry?: Array<{ lat: number; lon: number }>;
}

interface CuratedCityCorridor {
  key: string;
  lat: number;
  lng: number;
  // Ordered main path from upstream source (reservoir) along real streets through intersections
  reservoir: RoadNodeSpec;
  junctions: RoadNodeSpec[];
  // Intermediate road bend vertices along segment [0]=R->J0, [1]=J0->J1, [2]=J1->J2, ...
  segmentVertices: LatLngPoint[][];
  loopReturnVertices?: LatLngPoint[];
  tank?: RoadNodeSpec;
  tankVertices?: LatLngPoint[];
}

// Curated OSM-aligned Indonesian street geometries (node positions on intersections + bend vertices along streets)
const CURATED_CITY_CORRIDORS: CuratedCityCorridor[] = [
  {
    key: 'bandung',
    lat: -6.8852,
    lng: 107.6152,
    // Exact OSM street centerlines: Jl. Ir. H. Juanda -> Simpang Dago -> Jl. Dipati Ukur -> Jl. Raden Patah -> Jl. Teuku Umar / Taman Sari
    reservoir: { lat: -6.8816, lng: 107.61372, streetName: 'Jl. Ir. H. Juanda (Dago Atas)' },
    junctions: [
      { lat: -6.885055, lng: 107.613225, streetName: 'Simpang Dago (Jl. Ir. H. Juanda - Jl. Siliwangi)' },
      { lat: -6.887118, lng: 107.615263, streetName: 'Jl. Dipati Ukur (Tikungan Utara)' },
      { lat: -6.890205, lng: 107.614667, streetName: 'Simpang Jl. Raden Patah - Jl. Teuku Umar' },
      { lat: -6.89032, lng: 107.61135, streetName: 'Jl. Taman Sari - Jl. Ganesa' },
      { lat: -6.88665, lng: 107.61295, streetName: 'Jl. Ir. H. Juanda (Dago Tengah)' },
    ],
    segmentVertices: [
      // R-1 -> J-1 straight along Jl. Ir. H. Juanda centerline
      [
        { lat: -6.8828, lng: 107.61356 },
        { lat: -6.88395, lng: 107.6134 },
      ],
      // J-1 -> J-2 exact OSM curve from Simpang Dago onto Jl. Dipati Ukur
      [
        { lat: -6.88517, lng: 107.613488 },
        { lat: -6.885243, lng: 107.613925 },
        { lat: -6.885461, lng: 107.61441 },
        { lat: -6.885715, lng: 107.614661 },
        { lat: -6.88634, lng: 107.614871 },
        { lat: -6.887011, lng: 107.615092 },
      ],
      // J-2 -> J-3 exact OSM path south along Jl. Dipati Ukur & Jl. Raden Patah
      [
        { lat: -6.887472, lng: 107.615338 },
        { lat: -6.887576, lng: 107.615122 },
        { lat: -6.887865, lng: 107.614872 },
        { lat: -6.888636, lng: 107.614796 },
        { lat: -6.889207, lng: 107.61474 },
      ],
      // J-3 -> J-4 west along Jl. Teuku Umar -> Jl. Taman Sari
      [
        { lat: -6.89022, lng: 107.61385 },
        { lat: -6.89024, lng: 107.61298 },
        { lat: -6.89028, lng: 107.61205 },
      ],
      // J-4 -> J-5 north-east along Jl. Taman Sari -> Jl. Ir. H. Juanda
      [
        { lat: -6.88895, lng: 107.61165 },
        { lat: -6.8876, lng: 107.6122 },
      ],
    ],
    loopReturnVertices: [
      { lat: -6.88905, lng: 107.61295 },
      { lat: -6.8876, lng: 107.6129 },
      { lat: -6.8861, lng: 107.61306 },
    ],
    tank: { lat: -6.88524, lng: 107.61685, streetName: 'Jl. Tubagus Ismail' },
    tankVertices: [
      { lat: -6.88514, lng: 107.61465 },
      { lat: -6.88519, lng: 107.61575 },
    ],
  },
  {
    key: 'jakarta',
    lat: -6.1944,
    lng: 106.8322,
    reservoir: { lat: -6.1904, lng: 106.8315, streetName: 'Jl. Cut Meutia (Menteng)' },
    junctions: [
      { lat: -6.1938, lng: 106.8318, streetName: 'Simpang Jl. Teuku Umar - Jl. Sam Ratulangi' },
      { lat: -6.1959, lng: 106.8347, streetName: 'Jl. Teuku Cik Ditiro - Jl. Yusuf Adiwinata' },
      { lat: -6.1986, lng: 106.8325, streetName: 'Jl. Cokroaminoto - Jl. Diponegoro' },
      { lat: -6.1963, lng: 106.8295, streetName: 'Jl. Agus Salim - Jl. Sunda' },
    ],
    segmentVertices: [
      [{ lat: -6.1921, lng: 106.8316 }],
      [
        { lat: -6.1949, lng: 106.8321 },
        { lat: -6.1954, lng: 106.8336 },
      ],
      [
        { lat: -6.1973, lng: 106.8343 },
        { lat: -6.1981, lng: 106.8336 },
      ],
      [
        { lat: -6.1982, lng: 106.8309 },
        { lat: -6.1974, lng: 106.8299 },
      ],
    ],
    loopReturnVertices: [
      { lat: -6.1964, lng: 106.8315 },
      { lat: -6.1949, lng: 106.8318 },
    ],
    tank: { lat: -6.1926, lng: 106.8351, streetName: 'Jl. Gondangdia Lama' },
    tankVertices: [{ lat: -6.1932, lng: 106.8338 }],
  },
  {
    key: 'surabaya',
    lat: -7.2654,
    lng: 112.7521,
    reservoir: { lat: -7.2618, lng: 112.7512, streetName: 'Jl. Kusuma Bangsa' },
    junctions: [
      { lat: -7.2649, lng: 112.7515, streetName: 'Simpang Jl. Gubeng Pojok' },
      { lat: -7.2672, lng: 112.7544, streetName: 'Jl. Sumatra - Jl. Raya Gubeng' },
      { lat: -7.2701, lng: 112.7528, streetName: 'Jl. Sulawesi - Jl. Ngagel' },
      { lat: -7.2683, lng: 112.7495, streetName: 'Jl. Pemuda - Jl. Panglima Sudirman' },
    ],
    segmentVertices: [
      [{ lat: -7.2634, lng: 112.7513 }],
      [
        { lat: -7.2661, lng: 112.7519 },
        { lat: -7.2667, lng: 112.7533 },
      ],
      [
        { lat: -7.2686, lng: 112.7542 },
        { lat: -7.2695, lng: 112.7535 },
      ],
      [
        { lat: -7.2699, lng: 112.7511 },
        { lat: -7.2692, lng: 112.7499 },
      ],
    ],
    loopReturnVertices: [{ lat: -7.2665, lng: 112.7503 }],
    tank: { lat: -7.2642, lng: 112.7546, streetName: 'Jl. Biliton' },
    tankVertices: [{ lat: -7.2645, lng: 112.7532 }],
  },
  {
    key: 'yogyakarta',
    lat: -7.7956,
    lng: 110.3695,
    reservoir: { lat: -7.7918, lng: 110.3672, streetName: 'Jl. Malioboro Utara' },
    junctions: [
      { lat: -7.7948, lng: 110.3676, streetName: 'Simpang Jl. Malioboro - Jl. Mataram' },
      { lat: -7.7966, lng: 110.3709, streetName: 'Jl. Suryotomo - Jl. Mayor Suryotomo' },
      { lat: -7.7996, lng: 110.3694, streetName: 'Jl. Sultan Agung - Jl. Panembahan Senopati' },
      { lat: -7.7982, lng: 110.3661, streetName: 'Titik Nol - Jl. K.H. Ahmad Dahlan' },
    ],
    segmentVertices: [
      [{ lat: -7.7934, lng: 110.3674 }],
      [
        { lat: -7.7952, lng: 110.3692 },
        { lat: -7.7959, lng: 110.3704 },
      ],
      [
        { lat: -7.7982, lng: 110.3706 },
        { lat: -7.7991, lng: 110.3701 },
      ],
      [
        { lat: -7.7995, lng: 110.3677 },
        { lat: -7.7989, lng: 110.3666 },
      ],
    ],
    loopReturnVertices: [{ lat: -7.7963, lng: 110.3669 }],
    tank: { lat: -7.7939, lng: 110.3708, streetName: 'Jl. Bausasran' },
    tankVertices: [{ lat: -7.7944, lng: 110.3694 }],
  },
];

function coordKey(lat: number, lng: number): string {
  return `${lat.toFixed(5)},${lng.toFixed(5)}`;
}

function haversineMeters(a: LatLngPoint, b: LatLngPoint): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const h =
    s1 * s1 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * s2 * s2;
  return 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function simplifyVertices(pts: LatLngPoint[], maxCount = 10): LatLngPoint[] {
  if (pts.length <= maxCount) return pts;
  const out: LatLngPoint[] = [];
  const step = (pts.length - 1) / (maxCount + 1);
  for (let i = 1; i <= maxCount; i += 1) {
    const idx = Math.min(pts.length - 1, Math.round(i * step));
    out.push(pts[idx]);
  }
  return out;
}

function offsetMeters(base: LatLngPoint, eastM: number, northM: number): LatLngPoint {
  const dLat = northM / 111320;
  const cosLat = Math.max(0.2, Math.cos((base.lat * Math.PI) / 180));
  const dLng = eastM / (111320 * cosLat);
  return {
    lat: Number((base.lat + dLat).toFixed(6)),
    lng: Number((base.lng + dLng).toFixed(6)),
  };
}

/**
 * Generates an orthogonal street-bend vertex path between two points so pipes
 * never cut straight diagonally across urban blocks when OSM Overpass is offline.
 */
export function buildStreetBendVertices(
  from: LatLngPoint,
  to: LatLngPoint,
  horizontalFirst = true
): LatLngPoint[] {
  const dLat = Math.abs(to.lat - from.lat);
  const dLng = Math.abs(to.lng - from.lng);
  if (dLat < 0.00018 || dLng < 0.00018) {
    // Almost aligned along a single axis: add slight realistic street curve midpoint
    return [
      {
        lat: Number(((from.lat + to.lat) / 2).toFixed(6)),
        lng: Number(((from.lng + to.lng) / 2).toFixed(6)),
      },
    ];
  }
  const corner = horizontalFirst
    ? { lat: Number(from.lat.toFixed(6)), lng: Number(to.lng.toFixed(6)) }
    : { lat: Number(to.lat.toFixed(6)), lng: Number(from.lng.toFixed(6)) };
  return [corner];
}

async function fetchOsmRoadTopology(
  center: LatLngPoint,
  resCount: number,
  juncCount: number,
  tankCount: number,
  isLoop: boolean,
  fetchImpl?: typeof fetch
): Promise<RoadAlignedNetworkLayout | null> {
  // Only query Overpass in browser runtime or when explicit fetchImpl is provided
  if (typeof window === 'undefined' && !fetchImpl) {
    return null;
  }

  const fn = fetchImpl ?? fetch;
  const query = `[out:json][timeout:4];way["highway"~"^(primary|secondary|tertiary|residential|unclassified)$"](around:650,${center.lat},${center.lng});out geom;`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2600);
    const resp = await fn('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
      body: `data=${encodeURIComponent(query)}`,
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!resp.ok) return null;
    const contentType = (resp.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('application/json')) return null;

    const json = (await resp.json()) as { elements?: OverpassElement[] };
    const ways = (json.elements ?? []).filter(
      (el) => el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 2
    );
    if (ways.length === 0) return null;

    // Count shared intersections across ways so nodes sit at real street corners/intersections
    const degree = new Map<string, number>();
    for (const w of ways) {
      const geom = w.geometry!;
      for (const pt of geom) {
        const k = coordKey(pt.lat, pt.lon);
        degree.set(k, (degree.get(k) ?? 0) + 1);
      }
    }

    interface GraphEdge {
      toKey: string;
      vertices: LatLngPoint[];
      distM: number;
    }

    const nodeCoord = new Map<string, LatLngPoint>();
    const adj = new Map<string, GraphEdge[]>();

    const ensureNode = (pt: LatLngPoint): string => {
      const k = coordKey(pt.lat, pt.lng);
      if (!nodeCoord.has(k)) {
        nodeCoord.set(k, { lat: Number(pt.lat.toFixed(6)), lng: Number(pt.lng.toFixed(6)) });
        adj.set(k, []);
      }
      return k;
    };

    for (const w of ways) {
      const geom = w.geometry!.map((g) => ({ lat: g.lat, lng: g.lon }));
      let startIdx = 0;
      for (let i = 1; i < geom.length; i += 1) {
        const isEnd = i === geom.length - 1;
        const k = coordKey(geom[i].lat, geom[i].lng);
        const isIntersection = (degree.get(k) ?? 0) > 1;
        const segLen = haversineMeters(geom[startIdx], geom[i]);
        if ((isIntersection && segLen >= 55) || (isEnd && segLen >= 40) || segLen >= 220) {
          const fromK = ensureNode(geom[startIdx]);
          const toK = ensureNode(geom[i]);
          if (fromK !== toK) {
            const rawInner = geom
              .slice(startIdx + 1, i)
              .map((p) => ({ lat: Number(p.lat.toFixed(6)), lng: Number(p.lng.toFixed(6)) }));
            const inner = simplifyVertices(rawInner, 8);
            const fwdEdge: GraphEdge = { toKey: toK, vertices: inner, distM: segLen };
            const revEdge: GraphEdge = {
              toKey: fromK,
              vertices: [...inner].reverse(),
              distM: segLen,
            };
            adj.get(fromK)!.push(fwdEdge);
            adj.get(toK)!.push(revEdge);
            startIdx = i;
          }
        }
      }
    }

    const allKeys = Array.from(nodeCoord.keys()).filter((k) => (adj.get(k)?.length ?? 0) > 0);
    if (allKeys.length < Math.max(2, resCount + juncCount)) return null;

    // Pick root node closest to center with highest elevation (or northern uphill point)
    let bestStartKey = allKeys[0];
    let bestScore = -Infinity;
    for (const k of allKeys) {
      const pt = nodeCoord.get(k)!;
      const dCenter = haversineMeters(pt, center);
      if (dCenter > 420) continue;
      const dem = sampleActiveDemElevationMeters(pt, 'srtm-regional', 0, null).elevationM ?? 0;
      const score = dem + (pt.lat - center.lat) * 800 - dCenter * 0.03;
      if (score > bestScore) {
        bestScore = score;
        bestStartKey = k;
      }
    }

    // BFS along connected road graph to collect spanning tree + road bend vertices
    const targetTotalNodes = Math.max(2, resCount + juncCount + tankCount);
    const visitedOrder: string[] = [bestStartKey];
    const visited = new Set<string>([bestStartKey]);
    const treeEdges: Array<{ fromKey: string; toKey: string; vertices: LatLngPoint[] }> = [];
    const queue: string[] = [bestStartKey];

    while (queue.length > 0 && visitedOrder.length < targetTotalNodes) {
      const cur = queue.shift()!;
      const edges = [...(adj.get(cur) ?? [])].sort((a, b) => a.distM - b.distM);
      for (const edge of edges) {
        if (visited.has(edge.toKey)) continue;
        visited.add(edge.toKey);
        visitedOrder.push(edge.toKey);
        treeEdges.push({ fromKey: cur, toKey: edge.toKey, vertices: edge.vertices });
        queue.push(edge.toKey);
        if (visitedOrder.length >= targetTotalNodes) break;
      }
    }

    if (visitedOrder.length < resCount + juncCount) {
      return null;
    }

    const roleIndexMap = new Map<string, { role: 'R' | 'J' | 'T'; index: number }>();
    const reservoirs: RoadNodeSpec[] = [];
    const junctions: RoadNodeSpec[] = [];
    const tanks: RoadNodeSpec[] = [];

    let cursor = 0;
    for (let i = 0; i < resCount && cursor < visitedOrder.length; i += 1, cursor += 1) {
      const k = visitedOrder[cursor];
      roleIndexMap.set(k, { role: 'R', index: i });
      reservoirs.push(nodeCoord.get(k)!);
    }
    for (let i = 0; i < juncCount && cursor < visitedOrder.length; i += 1, cursor += 1) {
      const k = visitedOrder[cursor];
      roleIndexMap.set(k, { role: 'J', index: i });
      junctions.push(nodeCoord.get(k)!);
    }
    for (let i = 0; i < tankCount && cursor < visitedOrder.length; i += 1, cursor += 1) {
      const k = visitedOrder[cursor];
      roleIndexMap.set(k, { role: 'T', index: i });
      tanks.push(nodeCoord.get(k)!);
    }

    const pipes: RoadAlignedNetworkLayout['pipes'] = treeEdges
      .map((e) => {
        const fromInfo = roleIndexMap.get(e.fromKey);
        const toInfo = roleIndexMap.get(e.toKey);
        if (!fromInfo || !toInfo) return null;
        const fromPt = nodeCoord.get(e.fromKey)!;
        const toPt = nodeCoord.get(e.toKey)!;
        const vertices =
          e.vertices.length > 0 ? e.vertices : buildStreetBendVertices(fromPt, toPt, true);
        return {
          fromRole: fromInfo.role,
          fromIndex: fromInfo.index,
          toRole: toInfo.role,
          toIndex: toInfo.index,
          vertices,
          isTrunk: fromInfo.role === 'R',
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (isLoop && junctions.length >= 3) {
      const firstJKey = visitedOrder[resCount];
      const lastJKey = visitedOrder[resCount + junctions.length - 1];
      const directLoopEdge = (adj.get(lastJKey) ?? []).find((e) => e.toKey === firstJKey);
      pipes.push({
        fromRole: 'J',
        fromIndex: junctions.length - 1,
        toRole: 'J',
        toIndex: 0,
        vertices:
          directLoopEdge && directLoopEdge.vertices.length > 0
            ? directLoopEdge.vertices
            : buildStreetBendVertices(
                nodeCoord.get(lastJKey)!,
                nodeCoord.get(firstJKey)!,
                false
              ),
      });
    }

    return {
      source: 'osm-overpass',
      reservoirs,
      junctions,
      tanks,
      pipes,
    };
  } catch {
    return null;
  }
}

function findMatchingCuratedCorridor(
  center: LatLngPoint,
  cityQuery?: string | null
): CuratedCityCorridor | null {
  const q = (cityQuery || '').toLowerCase();
  for (const corr of CURATED_CITY_CORRIDORS) {
    if (q && q.includes(corr.key)) return corr;
    if (haversineMeters(center, { lat: corr.lat, lng: corr.lng }) < 4500) {
      return corr;
    }
  }
  return null;
}

function buildCuratedOrOrthogonalLayout(params: {
  center: LatLngPoint;
  cityQuery?: string | null;
  resCount: number;
  juncCount: number;
  tankCount: number;
  isLoop: boolean;
}): RoadAlignedNetworkLayout {
  const curated = findMatchingCuratedCorridor(params.center, params.cityQuery);

  if (curated && params.resCount <= 2 && params.juncCount <= 8) {
    const reservoirs: RoadNodeSpec[] = [];
    for (let i = 0; i < params.resCount; i += 1) {
      if (i === 0) {
        reservoirs.push(curated.reservoir);
      } else {
        reservoirs.push(offsetMeters(curated.reservoir, i * 240, 60));
      }
    }

    const junctions: RoadNodeSpec[] = [];
    for (let i = 0; i < params.juncCount; i += 1) {
      if (i < curated.junctions.length) {
        junctions.push(curated.junctions[i]);
      } else {
        const prev = junctions[i - 1] ?? curated.reservoir;
        const stepEast = i % 2 === 0 ? 180 : -140;
        const stepNorth = -210;
        junctions.push(offsetMeters(prev, stepEast, stepNorth));
      }
    }

    const tanks: RoadNodeSpec[] = [];
    for (let i = 0; i < params.tankCount; i += 1) {
      if (i === 0 && curated.tank) {
        tanks.push(curated.tank);
      } else {
        tanks.push(offsetMeters(curated.junctions[0] ?? params.center, 220 + i * 160, 120));
      }
    }

    const pipes: RoadAlignedNetworkLayout['pipes'] = [];
    if (reservoirs.length > 0 && junctions.length > 0) {
      pipes.push({
        fromRole: 'R',
        fromIndex: 0,
        toRole: 'J',
        toIndex: 0,
        vertices:
          curated.segmentVertices[0] ??
          buildStreetBendVertices(reservoirs[0], junctions[0], false),
        isTrunk: true,
      });
    } else if (tanks.length > 0 && junctions.length > 0) {
      pipes.push({
        fromRole: 'T',
        fromIndex: 0,
        toRole: 'J',
        toIndex: 0,
        vertices: buildStreetBendVertices(tanks[0], junctions[0], false),
        isTrunk: true,
      });
    }

    for (let i = 0; i < junctions.length - 1; i += 1) {
      const curatedVerts = curated.segmentVertices[i + 1];
      pipes.push({
        fromRole: 'J',
        fromIndex: i,
        toRole: 'J',
        toIndex: i + 1,
        vertices:
          curatedVerts && curatedVerts.length > 0
            ? curatedVerts
            : buildStreetBendVertices(junctions[i], junctions[i + 1], i % 2 === 0),
      });
    }

    for (let r = 1; r < reservoirs.length && junctions.length > 0; r += 1) {
      const targetIdx = Math.min(junctions.length - 1, r);
      pipes.push({
        fromRole: 'R',
        fromIndex: r,
        toRole: 'J',
        toIndex: targetIdx,
        vertices: buildStreetBendVertices(reservoirs[r], junctions[targetIdx], true),
        isTrunk: true,
      });
    }

    if (params.isLoop && junctions.length >= 3) {
      pipes.push({
        fromRole: 'J',
        fromIndex: junctions.length - 1,
        toRole: 'J',
        toIndex: 0,
        vertices:
          curated.loopReturnVertices ??
          buildStreetBendVertices(junctions[junctions.length - 1], junctions[0], false),
      });
    }

    if (tanks.length > 0 && reservoirs.length > 0) {
      pipes.push({
        fromRole: 'T',
        fromIndex: 0,
        toRole: 'J',
        toIndex: 0,
        vertices:
          curated.tankVertices ??
          buildStreetBendVertices(tanks[0], junctions[0] ?? reservoirs[0], true),
      });
    }

    return {
      source: 'curated-street',
      reservoirs,
      junctions,
      tanks,
      pipes,
    };
  }

  // Generic orthogonal road-corridor layout around arbitrary Indonesian center
  const reservoirs: RoadNodeSpec[] = Array.from({ length: params.resCount }, (_, idx) =>
    offsetMeters(params.center, idx * 240, 320)
  );
  const junctions: RoadNodeSpec[] = Array.from({ length: params.juncCount }, (_, idx) => {
    const east = idx === 0 ? 40 : idx % 2 === 1 ? 220 : -160;
    const north = 80 - idx * 200;
    return offsetMeters(params.center, east, north);
  });
  const tanks: RoadNodeSpec[] = Array.from({ length: params.tankCount }, (_, idx) =>
    offsetMeters(params.center, 260 + idx * 180, 180)
  );

  const pipes: RoadAlignedNetworkLayout['pipes'] = [];
  if (reservoirs.length > 0 && junctions.length > 0) {
    pipes.push({
      fromRole: 'R',
      fromIndex: 0,
      toRole: 'J',
      toIndex: 0,
      vertices: buildStreetBendVertices(reservoirs[0], junctions[0], false),
      isTrunk: true,
    });
  } else if (tanks.length > 0 && junctions.length > 0) {
    pipes.push({
      fromRole: 'T',
      fromIndex: 0,
      toRole: 'J',
      toIndex: 0,
      vertices: buildStreetBendVertices(tanks[0], junctions[0], false),
      isTrunk: true,
    });
  }

  for (let i = 0; i < junctions.length - 1; i += 1) {
    pipes.push({
      fromRole: 'J',
      fromIndex: i,
      toRole: 'J',
      toIndex: i + 1,
      vertices: buildStreetBendVertices(junctions[i], junctions[i + 1], i % 2 === 0),
    });
  }

  for (let r = 1; r < reservoirs.length && junctions.length > 0; r += 1) {
    const targetIdx = Math.min(junctions.length - 1, r);
    pipes.push({
      fromRole: 'R',
      fromIndex: r,
      toRole: 'J',
      toIndex: targetIdx,
      vertices: buildStreetBendVertices(reservoirs[r], junctions[targetIdx], true),
      isTrunk: true,
    });
  }

  if (params.isLoop && junctions.length >= 3) {
    pipes.push({
      fromRole: 'J',
      fromIndex: junctions.length - 1,
      toRole: 'J',
      toIndex: 0,
      vertices: buildStreetBendVertices(junctions[junctions.length - 1], junctions[0], false),
    });
  }

  if (tanks.length > 0 && reservoirs.length > 0) {
    pipes.push({
      fromRole: 'T',
      fromIndex: 0,
      toRole: 'J',
      toIndex: 0,
      vertices: buildStreetBendVertices(tanks[0], junctions[0] ?? reservoirs[0], true),
    });
  }

  return {
    source: 'orthogonal-corridor',
    reservoirs,
    junctions,
    tanks,
    pipes,
  };
}

async function snapLayoutWithOsrm(
  baseLayout: RoadAlignedNetworkLayout,
  fetchImpl?: typeof fetch
): Promise<RoadAlignedNetworkLayout> {
  if (typeof window === 'undefined' && !fetchImpl) {
    return baseLayout;
  }
  const fn = fetchImpl ?? fetch;

  const getNode = (role: 'R' | 'J' | 'T', idx: number): RoadNodeSpec | undefined =>
    role === 'R'
      ? baseLayout.reservoirs[idx]
      : role === 'J'
        ? baseLayout.junctions[idx]
        : baseLayout.tanks[idx];

  const setNode = (role: 'R' | 'J' | 'T', idx: number, pt: LatLngPoint) => {
    const target = getNode(role, idx);
    if (!target) return;
    target.lat = Number(pt.lat.toFixed(6));
    target.lng = Number(pt.lng.toFixed(6));
  };

  try {
    const routePromises = baseLayout.pipes.slice(0, 8).map(async (pipe) => {
      const a = getNode(pipe.fromRole, pipe.fromIndex);
      const b = getNode(pipe.toRole, pipe.toIndex);
      if (!a || !b) return null;
      const straightDist = haversineMeters(a, b);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2200);
      try {
        const url = `https://router.project-osrm.org/route/v1/foot/${a.lng},${a.lat};${b.lng},${b.lat}?overview=full&geometries=geojson`;
        const resp = await fn(url, { signal: controller.signal });
        clearTimeout(timer);
        if (!resp.ok) return null;
        const json = (await resp.json()) as {
          code?: string;
          waypoints?: Array<{ location?: [number, number] }>;
          routes?: Array<{
            distance?: number;
            geometry?: { coordinates?: Array<[number, number]> };
          }>;
        };
        if (json.code !== 'Ok' || !json.routes?.[0]?.geometry?.coordinates?.length) return null;
        const dist = json.routes[0].distance ?? 0;
        if (straightDist > 20 && dist > straightDist * 2.1) return null;
        const coords = json.routes[0].geometry.coordinates.map(([lng, lat]) => ({
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
        }));
        if (coords.length < 2) return null;
        const wp0 = json.waypoints?.[0]?.location;
        const wp1 = json.waypoints?.[1]?.location;
        return {
          pipe,
          start: wp0 ? { lat: wp0[1], lng: wp0[0] } : coords[0],
          end: wp1 ? { lat: wp1[1], lng: wp1[0] } : coords[coords.length - 1],
          inner: simplifyVertices(coords.slice(1, -1), 8),
        };
      } catch {
        clearTimeout(timer);
        return null;
      }
    });

    const settled = await Promise.all(routePromises);
    let applied = 0;
    for (const item of settled) {
      if (!item) continue;
      applied += 1;
      setNode(item.pipe.fromRole, item.pipe.fromIndex, item.start);
      setNode(item.pipe.toRole, item.pipe.toIndex, item.end);
      if (item.inner.length > 0) {
        item.pipe.vertices = item.inner;
      }
    }

    if (applied > 0) {
      return {
        ...baseLayout,
        source: baseLayout.source === 'curated-street' ? 'curated-street' : 'osm-overpass',
      };
    }
  } catch {
    // Keep base layout cleanly on timeout/offline
  }
  return baseLayout;
}

export async function buildRoadAlignedTopology(params: {
  center: LatLngPoint;
  cityQuery?: string | null;
  resCount: number;
  juncCount: number;
  tankCount: number;
  isLoop: boolean;
  fetchImpl?: typeof fetch;
}): Promise<RoadAlignedNetworkLayout> {
  if (params.fetchImpl) {
    const osmLayout = await fetchOsmRoadTopology(
      params.center,
      params.resCount,
      params.juncCount,
      params.tankCount,
      params.isLoop,
      params.fetchImpl
    );
    if (osmLayout) {
      return osmLayout;
    }
  }
  const fallback = buildCuratedOrOrthogonalLayout(params);
  if (fallback.source === 'orthogonal-corridor') {
    return snapLayoutWithOsrm(fallback, params.fetchImpl);
  }
  return fallback;
}
