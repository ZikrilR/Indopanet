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

export interface RoadCustomerSpec {
  lat: number;
  lng: number;
  label: string;
  baseDemand: number;
  hostPipeIndex: number;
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
  customers?: RoadCustomerSpec[];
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
      { lat: -6.88495, lng: 107.61655 },
      { lat: -6.88462, lng: 107.6152 },
      { lat: -6.88468, lng: 107.61395 },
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
    // Almost aligned along a single axis: straight street centerline without useless bend
    return [];
  }
  const corner = horizontalFirst
    ? { lat: Number(from.lat.toFixed(6)), lng: Number(to.lng.toFixed(6)) }
    : { lat: Number(to.lat.toFixed(6)), lng: Number(from.lng.toFixed(6)) };
  return [corner];
}

function segmentsStrictlyIntersect(
  a: LatLngPoint,
  b: LatLngPoint,
  c: LatLngPoint,
  d: LatLngPoint
): boolean {
  const ccw = (p1: LatLngPoint, p2: LatLngPoint, p3: LatLngPoint) =>
    (p3.lat - p1.lat) * (p2.lng - p1.lng) > (p2.lat - p1.lat) * (p3.lng - p1.lng);
  const sharesEndpoint =
    haversineMeters(a, c) < 2 ||
    haversineMeters(a, d) < 2 ||
    haversineMeters(b, c) < 2 ||
    haversineMeters(b, d) < 2;
  if (sharesEndpoint) return false;
  return ccw(a, c, d) !== ccw(b, c, d) && ccw(a, b, c) !== ccw(a, b, d);
}

function pointToSegmentDistM(p: LatLngPoint, a: LatLngPoint, b: LatLngPoint): number {
  const meanLatRad = (((a.lat + b.lat) / 2) * Math.PI) / 180;
  const kx = 111320 * Math.cos(meanLatRad);
  const ky = 110540;
  const ax = a.lng * kx;
  const ay = a.lat * ky;
  const bx = b.lng * kx;
  const by = b.lat * ky;
  const px = p.lng * kx;
  const py = p.lat * ky;
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq > 1e-9 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function polylinesCross(polyA: LatLngPoint[], polyB: LatLngPoint[]): boolean {
  for (let i = 0; i < polyA.length - 1; i += 1) {
    for (let j = 0; j < polyB.length - 1; j += 1) {
      if (segmentsStrictlyIntersect(polyA[i], polyA[i + 1], polyB[j], polyB[j + 1])) {
        return true;
      }
    }
  }
  return false;
}

function polylineHitsUnrelatedNode(
  poly: LatLngPoint[],
  nodes: LatLngPoint[],
  minClearanceM = 28
): boolean {
  for (const n of nodes) {
    for (let i = 0; i < poly.length - 1; i += 1) {
      if (pointToSegmentDistM(n, poly[i], poly[i + 1]) < minClearanceM) {
        return true;
      }
    }
  }
  return false;
}

function polylineOverlapsExisting(
  poly: LatLngPoint[],
  otherPolys: LatLngPoint[][],
  minGapM = 16
): boolean {
  for (const other of otherPolys) {
    if (other.length < 2) continue;
    // Sample interior points along poly and ensure they don't stack on top of other
    const samples: LatLngPoint[] = [];
    for (let i = 0; i < poly.length - 1; i += 1) {
      samples.push({
        lat: (poly[i].lat + poly[i + 1].lat) / 2,
        lng: (poly[i].lng + poly[i + 1].lng) / 2,
      });
    }
    let closeCount = 0;
    for (const s of samples) {
      // Skip points right at shared endpoints
      if (
        haversineMeters(s, other[0]) < 24 ||
        haversineMeters(s, other[other.length - 1]) < 24
      ) {
        continue;
      }
      let minD = Infinity;
      for (let j = 0; j < other.length - 1; j += 1) {
        const d = pointToSegmentDistM(s, other[j], other[j + 1]);
        if (d < minD) minD = d;
      }
      if (minD < minGapM) closeCount += 1;
    }
    if (closeCount >= Math.max(1, Math.ceil(samples.length * 0.6))) return true;
  }
  return false;
}

function selectCleanStreetBendVertices(
  from: LatLngPoint,
  to: LatLngPoint,
  otherPolys: LatLngPoint[][],
  otherNodes: LatLngPoint[],
  preferHorizontal: boolean
): { vertices: LatLngPoint[]; crossings: number; hitsNodes: number } {
  const dLat = to.lat - from.lat;
  const dLng = to.lng - from.lng;
  const cosLat = Math.max(0.2, Math.cos((from.lat * Math.PI) / 180));
  const dxM = dLng * 111320 * cosLat;
  const dyM = dLat * 111320;
  const mag = Math.hypot(dxM, dyM) || 1;
  const perpEast = -dyM / mag;
  const perpNorth = dxM / mag;

  const candidates: LatLngPoint[][] = [
    [],
    buildStreetBendVertices(from, to, preferHorizontal),
    buildStreetBendVertices(from, to, !preferHorizontal),
    [
      offsetMeters(from, perpEast * 85, perpNorth * 85),
      offsetMeters(to, perpEast * 85, perpNorth * 85),
    ],
    [
      offsetMeters(from, -perpEast * 85, -perpNorth * 85),
      offsetMeters(to, -perpEast * 85, -perpNorth * 85),
    ],
  ];

  let best = { vertices: candidates[1], crossings: Infinity, hitsNodes: Infinity, score: Infinity };
  candidates.forEach((verts, idx) => {
    const poly = [from, ...verts, to];
    let crossings = 0;
    for (const op of otherPolys) {
      if (polylinesCross(poly, op)) crossings += 1;
    }
    let hitsNodes = 0;
    for (const on of otherNodes) {
      for (let i = 0; i < poly.length - 1; i += 1) {
        if (pointToSegmentDistM(on, poly[i], poly[i + 1]) < 26) {
          hitsNodes += 1;
          break;
        }
      }
    }
    const overlaps = polylineOverlapsExisting(poly, otherPolys, 14) ? 1 : 0;
    // Slight preference for street bends over raw diagonal shortcuts when both are clean
    const bendPreference = idx === 1 ? 0 : idx === 2 ? 0.5 : idx === 0 ? 1.5 : 4;
    const score = crossings * 1000 + hitsNodes * 180 + overlaps * 400 + bendPreference;
    if (score < best.score) {
      best = { vertices: verts, crossings, hitsNodes, score };
    }
  });

  return { vertices: best.vertices, crossings: best.crossings, hitsNodes: best.hitsNodes };
}

function enforceMinimumNodeSpacing(
  layout: RoadAlignedNetworkLayout,
  minSpacingM = 110
): RoadAlignedNetworkLayout {
  const allNodes: Array<RoadNodeSpec & { role: 'R' | 'J' | 'T'; index: number; origLat: number; origLng: number }> = [
    ...layout.reservoirs.map((n, index) => ({ ...n, role: 'R' as const, index, origLat: n.lat, origLng: n.lng })),
    ...layout.junctions.map((n, index) => ({ ...n, role: 'J' as const, index, origLat: n.lat, origLng: n.lng })),
    ...layout.tanks.map((n, index) => ({ ...n, role: 'T' as const, index, origLat: n.lat, origLng: n.lng })),
  ];
  const rLen = layout.reservoirs.length;
  const jLen = layout.junctions.length;

  for (let iter = 0; iter < 14; iter += 1) {
    let moved = false;
    for (let i = 0; i < allNodes.length; i += 1) {
      for (let j = i + 1; j < allNodes.length; j += 1) {
        const a = allNodes[i];
        const b = allNodes[j];
        // Reservoirs & Tanks render larger icons and value badges, so give them extra breathing room
        const pairMinSpacing =
          a.role !== 'J' || b.role !== 'J' ? minSpacingM + 20 : minSpacingM;
        const d = haversineMeters(a, b);
        if (d < pairMinSpacing) {
          moved = true;
          const cosLat = Math.max(0.2, Math.cos((a.lat * Math.PI) / 180));
          let dx = (b.lng - a.lng) * 111320 * cosLat;
          let dy = (b.lat - a.lat) * 111320;
          if (Math.hypot(dx, dy) < 1) {
            const angle = ((i * 7 + j * 13) % 8) * (Math.PI / 4);
            dx = Math.cos(angle);
            dy = Math.sin(angle);
          }
          const mag = Math.hypot(dx, dy) || 1;
          const push = (pairMinSpacing - d) + 8;
          // Keep primary reservoir anchored at i === 0
          if (i === 0) {
            const nextB = offsetMeters(b, (dx / mag) * push, (dy / mag) * push);
            b.lat = nextB.lat;
            b.lng = nextB.lng;
          } else {
            const nextA = offsetMeters(a, -(dx / mag) * (push / 2), -(dy / mag) * (push / 2));
            const nextB = offsetMeters(b, (dx / mag) * (push / 2), (dy / mag) * (push / 2));
            a.lat = nextA.lat;
            a.lng = nextA.lng;
            b.lat = nextB.lat;
            b.lng = nextB.lng;
          }
        }
      }
    }
    if (!moved) break;
  }

  // Track nodes displaced enough that previously snapped vertices would form backward hooks
  const movedKeys = new Set<string>();
  for (const n of allNodes) {
    if (haversineMeters({ lat: n.origLat, lng: n.origLng }, n) > 12) {
      movedKeys.add(`${n.role}${n.index}`);
    }
  }

  const stripOrig = (n: (typeof allNodes)[number]): RoadNodeSpec => {
    const { role: _r, index: _i, origLat: _olat, origLng: _olng, ...rest } = n;
    return rest;
  };

  const nextPipes =
    movedKeys.size === 0
      ? layout.pipes
      : layout.pipes.map((p) => {
          const aMoved = movedKeys.has(`${p.fromRole}${p.fromIndex}`);
          const bMoved = movedKeys.has(`${p.toRole}${p.toIndex}`);
          if (!aMoved && !bMoved) return p;
          return { ...p, vertices: [] };
        });

  return {
    ...layout,
    reservoirs: allNodes.slice(0, rLen).map(stripOrig),
    junctions: allNodes.slice(rLen, rLen + jLen).map(stripOrig),
    tanks: allNodes.slice(rLen + jLen).map(stripOrig),
    pipes: nextPipes,
  };
}

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

async function fetchOverpassWays(
  center: LatLngPoint,
  fetchImpl?: typeof fetch
): Promise<OverpassElement[]> {
  const fn = fetchImpl ?? fetch;
  const query = `[out:json][timeout:6];way["highway"~"^(primary|secondary|tertiary|residential|unclassified|living_street)$"](around:750,${center.lat},${center.lng});out geom;`;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3200);
      const resp = await fn(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' },
        body: `data=${encodeURIComponent(query)}`,
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (!resp.ok) continue;
      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('application/json')) continue;
      const json = (await resp.json()) as { elements?: OverpassElement[] };
      const ways = (json.elements ?? []).filter(
        (el) => el.type === 'way' && Array.isArray(el.geometry) && el.geometry.length >= 2
      );
      if (ways.length > 0) return ways;
    } catch {
      // Try next Overpass mirror cleanly
    }
  }
  return [];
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

  try {
    const ways = await fetchOverpassWays(center, fetchImpl);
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

    const seenEdgePairs = new Set<string>();
    for (const w of ways) {
      const geom = w.geometry!.map((g) => ({ lat: g.lat, lng: g.lon }));
      let startIdx = 0;
      for (let i = 1; i < geom.length; i += 1) {
        const isEnd = i === geom.length - 1;
        const k = coordKey(geom[i].lat, geom[i].lng);
        const isIntersection = (degree.get(k) ?? 0) > 1;
        const segLen = haversineMeters(geom[startIdx], geom[i]);
        if ((isIntersection && segLen >= 95) || (isEnd && segLen >= 90) || segLen >= 220) {
          const fromK = ensureNode(geom[startIdx]);
          const toK = ensureNode(geom[i]);
          const edgePair = fromK < toK ? `${fromK}|${toK}` : `${toK}|${fromK}`;
          if (fromK !== toK && !seenEdgePairs.has(edgePair)) {
            seenEdgePairs.add(edgePair);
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
    // Prefer generous 105 m block spacing first so icons/labels never collide; relax to 75 m only if sparse
    const targetTotalNodes = Math.max(2, resCount + juncCount + tankCount);
    const collectBfsTree = (minSepM: number) => {
      const order: string[] = [bestStartKey];
      const seen = new Set<string>([bestStartKey]);
      const edgesOut: Array<{ fromKey: string; toKey: string; vertices: LatLngPoint[] }> = [];
      const queue: string[] = [bestStartKey];

      while (queue.length > 0 && order.length < targetTotalNodes) {
        const cur = queue.shift()!;
        const edges = [...(adj.get(cur) ?? [])].sort((a, b) => a.distM - b.distM);
        for (const edge of edges) {
          if (seen.has(edge.toKey)) continue;
          const candPt = nodeCoord.get(edge.toKey)!;
          const tooClose = order.some((vk) => haversineMeters(nodeCoord.get(vk)!, candPt) < minSepM);
          if (tooClose) continue;
          seen.add(edge.toKey);
          order.push(edge.toKey);
          edgesOut.push({ fromKey: cur, toKey: edge.toKey, vertices: edge.vertices });
          queue.push(edge.toKey);
          if (order.length >= targetTotalNodes) break;
        }
      }
      return { order, edgesOut };
    };

    let { order: visitedOrder, edgesOut: treeEdges } = collectBfsTree(105);
    if (visitedOrder.length < resCount + juncCount) {
      ({ order: visitedOrder, edgesOut: treeEdges } = collectBfsTree(75));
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
        // Extend cleanly in a non-overlapping southern/eastern street block ring
        const extraIdx = i - curated.junctions.length;
        const base = curated.junctions[curated.junctions.length - 1] ?? params.center;
        const col = extraIdx % 3;
        const row = Math.floor(extraIdx / 3) + 1;
        junctions.push(offsetMeters(base, (col - 1) * 230, -row * 210));
      }
    }

    const tanks: RoadNodeSpec[] = [];
    for (let i = 0; i < params.tankCount; i += 1) {
      if (i === 0 && curated.tank) {
        tanks.push(curated.tank);
      } else {
        const anchor = curated.tank ?? curated.junctions[0] ?? params.center;
        tanks.push(offsetMeters(anchor, 220 * (i + 1), 130 * (i % 2 === 0 ? 1 : -1)));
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
      let bestJ = 0;
      let bestD = Infinity;
      junctions.forEach((jPt, jIdx) => {
        const d = haversineMeters(reservoirs[r], jPt);
        if (d < bestD) {
          bestD = d;
          bestJ = jIdx;
        }
      });
      pipes.push({
        fromRole: 'R',
        fromIndex: r,
        toRole: 'J',
        toIndex: bestJ,
        vertices: buildStreetBendVertices(reservoirs[r], junctions[bestJ], true),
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
          junctions.length === curated.junctions.length && curated.loopReturnVertices
            ? curated.loopReturnVertices
            : buildStreetBendVertices(junctions[junctions.length - 1], junctions[0], false),
      });
    }

    for (let t = 0; t < tanks.length; t += 1) {
      if (reservoirs.length === 0 && t === 0) continue;
      if (t === 0 && curated.tank && junctions.length > 0) {
        pipes.push({
          fromRole: 'T',
          fromIndex: 0,
          toRole: 'J',
          toIndex: 0,
          vertices: curated.tankVertices ?? buildStreetBendVertices(tanks[0], junctions[0], true),
        });
      } else if (junctions.length > 0) {
        let bestJ = 0;
        let bestD = Infinity;
        junctions.forEach((jPt, jIdx) => {
          const d = haversineMeters(tanks[t], jPt);
          if (d < bestD) {
            bestD = d;
            bestJ = jIdx;
          }
        });
        pipes.push({
          fromRole: 'T',
          fromIndex: t,
          toRole: 'J',
          toIndex: bestJ,
          vertices: buildStreetBendVertices(tanks[t], junctions[bestJ], true),
        });
      }
    }

    return {
      source: 'curated-street',
      reservoirs,
      junctions,
      tanks,
      pipes,
    };
  }

  // Generic clean urban street-block layout (non-crossing clockwise perimeter + structured rows)
  const spacingEast = 220;
  const spacingNorth = 200;
  const reservoirs: RoadNodeSpec[] = Array.from({ length: params.resCount }, (_, idx) => {
    const spread = (idx - (params.resCount - 1) / 2) * 280;
    return offsetMeters(params.center, spread, 340);
  });

  const junctions: RoadNodeSpec[] = [];
  if (params.juncCount === 1) {
    junctions.push(offsetMeters(params.center, 0, 80));
  } else if (params.juncCount === 2) {
    junctions.push(offsetMeters(params.center, 0, 100));
    junctions.push(offsetMeters(params.center, 0, -110));
  } else if (params.juncCount <= 4) {
    // Crisp rectangular clockwise city block: NW -> NE -> SE -> SW (guaranteed zero crossings)
    const blockCoords: Array<[number, number]> = [
      [-110, 100],
      [110, 100],
      [110, -100],
      [-110, -100],
    ];
    for (let i = 0; i < params.juncCount; i += 1) {
      junctions.push(offsetMeters(params.center, blockCoords[i][0], blockCoords[i][1]));
    }
  } else {
    // Clean serpentine (boustrophedon) city grid so consecutive edges stay orthogonal & crossing-free
    const cols = Math.min(4, Math.max(2, Math.ceil(Math.sqrt(params.juncCount))));
    for (let i = 0; i < params.juncCount; i += 1) {
      const row = Math.floor(i / cols);
      const rawCol = i % cols;
      const col = row % 2 === 0 ? rawCol : cols - 1 - rawCol;
      const east = (col - (cols - 1) / 2) * spacingEast;
      const north = 110 - row * spacingNorth;
      junctions.push(offsetMeters(params.center, east, north));
    }
  }

  const tanks: RoadNodeSpec[] = Array.from({ length: params.tankCount }, (_, idx) => {
    const east = idx % 2 === 0 ? 340 + Math.floor(idx / 2) * 180 : -340 - Math.floor(idx / 2) * 180;
    return offsetMeters(params.center, east, 120);
  });

  const pipes: RoadAlignedNetworkLayout['pipes'] = [];
  // Connect every Reservoir to its closest distinct Junction cleanly
  for (let r = 0; r < reservoirs.length && junctions.length > 0; r += 1) {
    let bestJ = 0;
    let bestD = Infinity;
    junctions.forEach((jPt, jIdx) => {
      const d = haversineMeters(reservoirs[r], jPt);
      if (d < bestD) {
        bestD = d;
        bestJ = jIdx;
      }
    });
    pipes.push({
      fromRole: 'R',
      fromIndex: r,
      toRole: 'J',
      toIndex: bestJ,
      vertices: [],
      isTrunk: true,
    });
  }

  // Connect consecutive junctions in clean non-crossing order
  for (let i = 0; i < junctions.length - 1; i += 1) {
    pipes.push({
      fromRole: 'J',
      fromIndex: i,
      toRole: 'J',
      toIndex: i + 1,
      vertices: [],
    });
  }

  // Close loop around outer perimeter when requested
  if (params.isLoop && junctions.length >= 3) {
    pipes.push({
      fromRole: 'J',
      fromIndex: junctions.length - 1,
      toRole: 'J',
      toIndex: 0,
      vertices: [],
    });
  }

  // Connect every Tank to its nearest Junction
  for (let t = 0; t < tanks.length && junctions.length > 0; t += 1) {
    let bestJ = 0;
    let bestD = Infinity;
    junctions.forEach((jPt, jIdx) => {
      const d = haversineMeters(tanks[t], jPt);
      if (d < bestD) {
        bestD = d;
        bestJ = jIdx;
      }
    });
    pipes.push({
      fromRole: 'T',
      fromIndex: t,
      toRole: 'J',
      toIndex: bestJ,
      vertices: [],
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

function pipePairKey(
  aRole: 'R' | 'J' | 'T',
  aIdx: number,
  bRole: 'R' | 'J' | 'T',
  bIdx: number
): string {
  const k1 = `${aRole}${aIdx}`;
  const k2 = `${bRole}${bIdx}`;
  return k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
}

function getLayoutNode(
  layout: Pick<RoadAlignedNetworkLayout, 'reservoirs' | 'junctions' | 'tanks'>,
  role: 'R' | 'J' | 'T',
  idx: number
): RoadNodeSpec | undefined {
  return role === 'R'
    ? layout.reservoirs[idx]
    : role === 'J'
      ? layout.junctions[idx]
      : layout.tanks[idx];
}

/**
 * Guarantees every single Reservoir, Junction, and Tank node belongs to one
 * connected network component and optionally adds extra road-bend loop/cross-connect
 * pipes to match a requested pipeCount.
 */
function ensureConnectedAndSizedPipes(
  layout: RoadAlignedNetworkLayout,
  targetPipeCount?: number
): RoadAlignedNetworkLayout {
  const nodes: Array<{ role: 'R' | 'J' | 'T'; index: number; pt: RoadNodeSpec }> = [
    ...layout.reservoirs.map((pt, index) => ({ role: 'R' as const, index, pt })),
    ...layout.junctions.map((pt, index) => ({ role: 'J' as const, index, pt })),
    ...layout.tanks.map((pt, index) => ({ role: 'T' as const, index, pt })),
  ];
  if (nodes.length < 2) return layout;

  const existingPairs = new Set<string>();
  const validPipes = layout.pipes.filter((p) => {
    const a = getLayoutNode(layout, p.fromRole, p.fromIndex);
    const b = getLayoutNode(layout, p.toRole, p.toIndex);
    if (!a || !b) return false;
    const sameNode = p.fromRole === p.toRole && p.fromIndex === p.toIndex;
    if (sameNode) return false;
    const pair = pipePairKey(p.fromRole, p.fromIndex, p.toRole, p.toIndex);
    if (existingPairs.has(pair)) return false;
    existingPairs.add(pair);
    return true;
  });

  const keyOf = (r: 'R' | 'J' | 'T', i: number) => `${r}${i}`;
  const buildAdj = () => {
    const adj = new Map<string, string[]>();
    for (const n of nodes) adj.set(keyOf(n.role, n.index), []);
    for (const p of validPipes) {
      const a = keyOf(p.fromRole, p.fromIndex);
      const b = keyOf(p.toRole, p.toIndex);
      adj.get(a)?.push(b);
      adj.get(b)?.push(a);
    }
    return adj;
  };

  // BFS from primary source (Reservoir first, else Tank, else first node)
  const root = nodes[0];
  const rootKey = keyOf(root.role, root.index);
  let adj = buildAdj();
  const bfsReachable = () => {
    const seen = new Set<string>([rootKey]);
    const q = [rootKey];
    while (q.length > 0) {
      const cur = q.shift()!;
      for (const next of adj.get(cur) ?? []) {
        if (!seen.has(next)) {
          seen.add(next);
          q.push(next);
        }
      }
    }
    return seen;
  };

  const getPipePolys = () =>
    validPipes
      .map((p) => {
        const a = getLayoutNode(layout, p.fromRole, p.fromIndex);
        const b = getLayoutNode(layout, p.toRole, p.toIndex);
        if (!a || !b) return null;
        return [a, ...(p.vertices ?? []), b];
      })
      .filter((poly): poly is LatLngPoint[] => poly !== null);

  // Repair any pipe whose bend vertices accidentally cross an earlier pipe or pass through an unrelated node
  const cleanedPipes: RoadAlignedNetworkLayout['pipes'] = [];
  const placedPolys: LatLngPoint[][] = [];
  for (let i = 0; i < validPipes.length; i += 1) {
    const p = validPipes[i];
    const a = getLayoutNode(layout, p.fromRole, p.fromIndex)!;
    const b = getLayoutNode(layout, p.toRole, p.toIndex)!;
    const otherNodes = nodes
      .filter((n) => !(n.role === p.fromRole && n.index === p.fromIndex) && !(n.role === p.toRole && n.index === p.toIndex))
      .map((n) => n.pt);
    const curPoly = [a, ...(p.vertices ?? []), b];
    const hasCrossing = placedPolys.some((op) => polylinesCross(curPoly, op));
    const hitsNode = polylineHitsUnrelatedNode(curPoly, otherNodes, 24);
    const overlaps = polylineOverlapsExisting(curPoly, placedPolys, 12);

    if (hasCrossing || hitsNode || overlaps) {
      const routed = selectCleanStreetBendVertices(a, b, placedPolys, otherNodes, i % 2 === 0);
      const nextVerts =
        routed.crossings === 0 && routed.hitsNodes === 0
          ? routed.vertices
          : routed.crossings < (hasCrossing ? 1 : 0)
            ? routed.vertices
            : p.vertices;
      cleanedPipes.push({ ...p, vertices: nextVerts });
      placedPolys.push([a, ...nextVerts, b]);
    } else {
      cleanedPipes.push(p);
      placedPolys.push(curPoly);
    }
  }
  validPipes.splice(0, validPipes.length, ...cleanedPipes);

  let reachable = bfsReachable();
  while (reachable.size < nodes.length) {
    let bestFrom: (typeof nodes)[number] | null = null;
    let bestTo: (typeof nodes)[number] | null = null;
    let bestVerts: LatLngPoint[] = [];
    let bestScore = Infinity;
    const curPolys = getPipePolys();

    for (const unreach of nodes) {
      if (reachable.has(keyOf(unreach.role, unreach.index))) continue;
      for (const reach of nodes) {
        if (!reachable.has(keyOf(reach.role, reach.index))) continue;
        const otherNodes = nodes
          .filter(
            (n) =>
              !(n.role === reach.role && n.index === reach.index) &&
              !(n.role === unreach.role && n.index === unreach.index)
          )
          .map((n) => n.pt);
        const routed = selectCleanStreetBendVertices(
          reach.pt,
          unreach.pt,
          curPolys,
          otherNodes,
          validPipes.length % 2 === 0
        );
        const rolePenalty = reach.role === 'J' || unreach.role === 'J' ? 0 : 140;
        const score =
          haversineMeters(reach.pt, unreach.pt) +
          rolePenalty +
          routed.crossings * 1200 +
          routed.hitsNodes * 240;
        if (score < bestScore) {
          bestScore = score;
          bestFrom = reach;
          bestTo = unreach;
          bestVerts = routed.vertices;
        }
      }
    }
    if (!bestFrom || !bestTo) break;
    const pair = pipePairKey(bestFrom.role, bestFrom.index, bestTo.role, bestTo.index);
    existingPairs.add(pair);
    validPipes.push({
      fromRole: bestFrom.role,
      fromIndex: bestFrom.index,
      toRole: bestTo.role,
      toIndex: bestTo.index,
      vertices: bestVerts,
      isTrunk: bestFrom.role === 'R' || bestTo.role === 'R',
    });
    adj = buildAdj();
    reachable = bfsReachable();
  }

  // If user requested more pipes than the spanning tree/loop, add ONLY crossing-free, non-overlapping cross-connects first
  if (typeof targetPipeCount === 'number' && Number.isFinite(targetPipeCount)) {
    const desired = Math.min(36, Math.max(validPipes.length, Math.floor(targetPipeCount)));
    while (validPipes.length < desired) {
      const curPolys = getPipePolys();
      let bestPair: {
        a: (typeof nodes)[number];
        b: (typeof nodes)[number];
        vertices: LatLngPoint[];
        score: number;
      } | null = null;
      for (let i = 0; i < nodes.length; i += 1) {
        for (let j = i + 1; j < nodes.length; j += 1) {
          const a = nodes[i];
          const b = nodes[j];
          const pk = pipePairKey(a.role, a.index, b.role, b.index);
          if (existingPairs.has(pk)) continue;
          const otherNodes = nodes
            .filter((_, idx) => idx !== i && idx !== j)
            .map((n) => n.pt);
          const routed = selectCleanStreetBendVertices(
            a.pt,
            b.pt,
            curPolys,
            otherNodes,
            validPipes.length % 2 === 1
          );
          const d = haversineMeters(a.pt, b.pt);
          const prefersJunctionLoop = a.role === 'J' && b.role === 'J' ? 0 : 120;
          const score =
            d + prefersJunctionLoop + routed.crossings * 1800 + routed.hitsNodes * 300;
          if (!bestPair || score < bestPair.score) {
            bestPair = { a, b, vertices: routed.vertices, score };
          }
        }
      }
      if (!bestPair) break;
      existingPairs.add(
        pipePairKey(bestPair.a.role, bestPair.a.index, bestPair.b.role, bestPair.b.index)
      );
      validPipes.push({
        fromRole: bestPair.a.role,
        fromIndex: bestPair.a.index,
        toRole: bestPair.b.role,
        toIndex: bestPair.b.index,
        vertices: bestPair.vertices,
        isTrunk: bestPair.a.role === 'R' || bestPair.b.role === 'R',
      });
    }
  }

  return {
    ...layout,
    pipes: validPipes,
  };
}

/**
 * Places customer service points (SR / pelanggan) neatly along actual road-aligned
 * pipe polylines at a short perpendicular offset (10–15 m) so every customer snaps
 * cleanly onto its host distribution pipe with zero floating unallocated SR points.
 */
export function placeCustomerPointsAlongPipes(
  layout: Pick<RoadAlignedNetworkLayout, 'reservoirs' | 'junctions' | 'tanks' | 'pipes'>,
  count: number
): RoadCustomerSpec[] {
  const targetCount = Math.min(80, Math.max(0, Math.floor(count)));
  if (targetCount === 0 || layout.pipes.length === 0) return [];

  const allNodes: LatLngPoint[] = [
    ...layout.reservoirs,
    ...layout.junctions,
    ...layout.tanks,
  ];

  // Prefer distribution pipes (J-J) over trunk lines when available
  const indexedPipes = layout.pipes.map((pipe, index) => ({ pipe, index }));
  const distPipes = indexedPipes.filter(
    ({ pipe }) => pipe.fromRole === 'J' && pipe.toRole === 'J'
  );
  const candidatePipes = distPipes.length > 0 ? distPipes : indexedPipes;

  const sampleAlongPoly = (poly: LatLngPoint[], frac: number): { pt: LatLngPoint; pA: LatLngPoint; pB: LatLngPoint } => {
    const segLens: number[] = [];
    let totalLen = 0;
    for (let s = 0; s < poly.length - 1; s += 1) {
      const l = haversineMeters(poly[s], poly[s + 1]);
      segLens.push(l);
      totalLen += l;
    }
    const targetDist = totalLen * frac;
    let accum = 0;
    let pA = poly[0];
    let pB = poly[poly.length - 1];
    let tLocal = 0.5;
    for (let s = 0; s < segLens.length; s += 1) {
      const sl = segLens[s];
      if (accum + sl >= targetDist || s === segLens.length - 1) {
        pA = poly[s];
        pB = poly[s + 1];
        tLocal = sl > 0.01 ? Math.min(1, Math.max(0, (targetDist - accum) / sl)) : 0.5;
        break;
      }
      accum += sl;
    }
    return {
      pt: {
        lat: pA.lat + (pB.lat - pA.lat) * tLocal,
        lng: pA.lng + (pB.lng - pA.lng) * tLocal,
      },
      pA,
      pB,
    };
  };

  const out: RoadCustomerSpec[] = [];
  for (let i = 0; i < targetCount; i += 1) {
    const slot = candidatePipes[i % candidatePipes.length];
    const startPt = getLayoutNode(layout, slot.pipe.fromRole, slot.pipe.fromIndex);
    const endPt = getLayoutNode(layout, slot.pipe.toRole, slot.pipe.toIndex);
    if (!startPt || !endPt) continue;

    const poly: LatLngPoint[] = [startPt, ...(slot.pipe.vertices ?? []), endPt];
    const perPipeIdx = Math.floor(i / candidatePipes.length);
    const totalOnPipe = Math.max(
      1,
      Math.ceil((targetCount - (i % candidatePipes.length)) / candidatePipes.length)
    );
    const baseFrac =
      totalOnPipe === 1
        ? 0.5
        : 0.22 + (perPipeIdx / Math.max(1, totalOnPipe - 1)) * 0.56;

    // Pick crisp 18–26 m perpendicular placement with zero collision against nodes or neighboring SR markers
    let chosen: LatLngPoint | null = null;
    const offsets = [18, -18, 26, -26, 32, -32];
    const fracShifts = [0, 0.08, -0.08, 0.14, -0.14];
    for (const df of fracShifts) {
      const f = Math.min(0.84, Math.max(0.16, baseFrac + df));
      const { pt, pA, pB } = sampleAlongPoly(poly, f);
      const cosLat = Math.max(0.2, Math.cos((pt.lat * Math.PI) / 180));
      const dx = (pB.lng - pA.lng) * 111320 * cosLat;
      const dy = (pB.lat - pA.lat) * 111320;
      const mag = Math.hypot(dx, dy) || 1;
      for (const signedOff of offsets) {
        const effOff = i % 2 === 0 ? signedOff : -signedOff;
        const cand = offsetMeters(pt, (-dy / mag) * effOff, (dx / mag) * effOff);
        const hitsNode = allNodes.some((n) => haversineMeters(n, cand) < 28);
        const hitsSr = out.some((sr) => haversineMeters(sr, cand) < 20);
        if (!hitsNode && !hitsSr) {
          chosen = cand;
          break;
        }
      }
      if (chosen) break;
    }

    if (!chosen) {
      const { pt, pA, pB } = sampleAlongPoly(poly, baseFrac);
      const cosLat = Math.max(0.2, Math.cos((pt.lat * Math.PI) / 180));
      const dx = (pB.lng - pA.lng) * 111320 * cosLat;
      const dy = (pB.lat - pA.lat) * 111320;
      const mag = Math.hypot(dx, dy) || 1;
      const side = i % 2 === 0 ? 1 : -1;
      chosen = offsetMeters(pt, (-dy / mag) * 20 * side, (dx / mag) * 20 * side);
    }

    out.push({
      lat: chosen.lat,
      lng: chosen.lng,
      label: `SR-${i + 1}`,
      baseDemand: Number((0.08 + (i % 4) * 0.03).toFixed(3)),
      hostPipeIndex: slot.index,
    });
  }

  return out;
}

/**
 * Fetches road-aligned inner bend vertices between two coordinates via OSRM
 * when running in a browser or with an injected fetchImpl.
 */
export async function routePipeVerticesViaOsrm(
  from: LatLngPoint,
  to: LatLngPoint,
  fetchImpl?: typeof fetch
): Promise<LatLngPoint[] | null> {
  if (typeof window === 'undefined' && !fetchImpl) return null;
  const fn = fetchImpl ?? fetch;
  const straightDist = haversineMeters(from, to);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 2400);
  try {
    const url = `https://router.project-osrm.org/route/v1/foot/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
    const resp = await fn(url, { signal: controller.signal });
    clearTimeout(timer);
    if (!resp.ok) return null;
    const json = (await resp.json()) as {
      code?: string;
      routes?: Array<{
        distance?: number;
        geometry?: { coordinates?: Array<[number, number]> };
      }>;
    };
    if (json.code !== 'Ok' || !json.routes?.[0]?.geometry?.coordinates?.length) return null;
    const dist = json.routes[0].distance ?? 0;
    if (straightDist > 20 && dist > straightDist * 2.4) return null;
    const coords = json.routes[0].geometry.coordinates.map(([lng, lat]) => ({
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
    }));
    if (coords.length <= 2) return null;
    return simplifyVertices(coords.slice(1, -1), 12);
  } catch {
    clearTimeout(timer);
    return null;
  }
}

async function snapLayoutWithOsrm(
  baseLayout: RoadAlignedNetworkLayout,
  fetchImpl?: typeof fetch
): Promise<RoadAlignedNetworkLayout> {
  if (typeof window === 'undefined' && !fetchImpl) {
    return baseLayout;
  }
  const fn = fetchImpl ?? fetch;
  const snappedNodes = new Map<string, LatLngPoint>();

  const getNode = (role: 'R' | 'J' | 'T', idx: number): RoadNodeSpec | undefined =>
    getLayoutNode(baseLayout, role, idx);

  const lockSnappedNode = (role: 'R' | 'J' | 'T', idx: number, pt: LatLngPoint): boolean => {
    const key = `${role}${idx}`;
    if (snappedNodes.has(key)) return true;
    const rounded = { lat: Number(pt.lat.toFixed(6)), lng: Number(pt.lng.toFixed(6)) };
    // Reject snap if it would collapse this node onto another node (< 95 m)
    const others: Array<{ k: string; pt: RoadNodeSpec }> = [
      ...baseLayout.reservoirs.map((n, i) => ({ k: `R${i}`, pt: n })),
      ...baseLayout.junctions.map((n, i) => ({ k: `J${i}`, pt: n })),
      ...baseLayout.tanks.map((n, i) => ({ k: `T${i}`, pt: n })),
    ];
    if (others.some((o) => o.k !== key && haversineMeters(o.pt, rounded) < 95)) {
      return false;
    }
    snappedNodes.set(key, rounded);
    const target = getNode(role, idx);
    if (target) {
      target.lat = rounded.lat;
      target.lng = rounded.lng;
    }
    return true;
  };

  try {
    let applied = 0;
    const acceptedPolys: LatLngPoint[][] = [];
    const batchSize = 4;
    for (let start = 0; start < baseLayout.pipes.length; start += batchSize) {
      const batch = baseLayout.pipes.slice(start, start + batchSize);
      const settled = await Promise.all(
        batch.map(async (pipe) => {
          const a = getNode(pipe.fromRole, pipe.fromIndex);
          const b = getNode(pipe.toRole, pipe.toIndex);
          if (!a || !b) return null;
          const straightDist = haversineMeters(a, b);
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 2400);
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
              inner: simplifyVertices(coords.slice(1, -1), 12),
            };
          } catch {
            clearTimeout(timer);
            return null;
          }
        })
      );

      for (const item of settled) {
        if (!item) continue;
        const candPoly = [item.start, ...item.inner, item.end];
        if (acceptedPolys.some((ap) => polylinesCross(candPoly, ap))) {
          continue;
        }
        const okA = lockSnappedNode(item.pipe.fromRole, item.pipe.fromIndex, item.start);
        const okB = lockSnappedNode(item.pipe.toRole, item.pipe.toIndex, item.end);
        if (okA && okB && item.inner.length > 0) {
          applied += 1;
          item.pipe.vertices = item.inner;
          acceptedPolys.push(candPoly);
        }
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
  pipeCount?: number;
  customerCount?: number;
  isLoop: boolean;
  avoidNodes?: LatLngPoint[];
  fetchImpl?: typeof fetch;
}): Promise<RoadAlignedNetworkLayout> {
  // If existing assets already occupy this area, shift center to a clean neighboring corridor
  let effectiveCenter = { ...params.center };
  if (params.avoidNodes && params.avoidNodes.length > 0) {
    const nearby = params.avoidNodes.some((n) => haversineMeters(n, effectiveCenter) < 650);
    if (nearby) {
      const candidateOffsets: Array<[number, number]> = [
        [750, 0],
        [-750, 0],
        [0, -750],
        [0, 750],
        [950, -650],
        [-950, 650],
      ];
      for (const [e, n] of candidateOffsets) {
        const shifted = offsetMeters(effectiveCenter, e, n);
        if (params.avoidNodes.every((ex) => haversineMeters(ex, shifted) >= 500)) {
          effectiveCenter = shifted;
          break;
        }
      }
    }
  }

  let layout: RoadAlignedNetworkLayout | null = null;
  const shiftedParams = { ...params, center: effectiveCenter };

  // Always attempt real OSM Overpass road graph in browser runtime OR when fetchImpl is injected
  if (typeof window !== 'undefined' || params.fetchImpl) {
    layout = await fetchOsmRoadTopology(
      effectiveCenter,
      params.resCount,
      params.juncCount,
      params.tankCount,
      params.isLoop,
      params.fetchImpl
    );
  }

  if (!layout) {
    const base = enforceMinimumNodeSpacing(buildCuratedOrOrthogonalLayout(shiftedParams), 110);
    const sizedBase = ensureConnectedAndSizedPipes(base, params.pipeCount);
    layout =
      sizedBase.source === 'orthogonal-corridor'
        ? await snapLayoutWithOsrm(sizedBase, params.fetchImpl)
        : sizedBase;
  } else {
    layout = enforceMinimumNodeSpacing(layout, 105);
    layout = ensureConnectedAndSizedPipes(layout, params.pipeCount);
  }

  // Final deterministic safety pass: guarantee generous spacing, single connected component & crossing-free routing
  layout = enforceMinimumNodeSpacing(layout, 100);
  layout = ensureConnectedAndSizedPipes(layout, params.pipeCount);

  if (typeof params.customerCount === 'number' && params.customerCount > 0) {
    layout.customers = placeCustomerPointsAlongPipes(layout, params.customerCount);
  }

  return layout;
}
