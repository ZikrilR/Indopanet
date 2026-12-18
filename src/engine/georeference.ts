import { CustomerPoint, HydraulicNetwork, NetworkLink, NetworkNode, ZonePolygon } from './types';
import { calculatePolylineLengthMeters, getUnitConversion } from './units';
import { getUtmZoneInfo, utmToLatLng } from './utmProjection';

export interface PanScaleRotateOptions {
  dLat: number;
  dLng: number;
  scale?: number;
  rotationDeg?: number;
  recomputePipeLengths?: boolean;
}

export interface ControlPointPair {
  nodeId: string;
  targetLat: number;
  targetLng: number;
}

function rotateAndScalePoint(
  lat: number,
  lng: number,
  originLat: number,
  originLng: number,
  scale: number,
  rotationRad: number
): { lat: number; lng: number } {
  // Compensate longitudinal scale by cos(originLat) so shape aspect ratio stays true in meters
  const cosPhi = Math.max(0.15, Math.cos((originLat * Math.PI) / 180));
  const dx = (lng - originLng) * cosPhi;
  const dy = lat - originLat;
  const rx = (dx * Math.cos(rotationRad) - dy * Math.sin(rotationRad)) * scale;
  const ry = (dx * Math.sin(rotationRad) + dy * Math.cos(rotationRad)) * scale;
  return {
    lat: Number((originLat + ry).toFixed(7)),
    lng: Number((originLng + rx / cosPhi).toFixed(7)),
  };
}

function computeNodeCentroid(nodes: Record<string, NetworkNode>): { lat: number; lng: number } {
  const list = Object.values(nodes);
  if (list.length === 0) return { lat: -2.5, lng: 118.0 };
  let sumLat = 0;
  let sumLng = 0;
  for (const n of list) {
    sumLat += n.lat;
    sumLng += n.lng;
  }
  return { lat: sumLat / list.length, lng: sumLng / list.length };
}

function finalizeTransformedNetwork(
  network: HydraulicNetwork,
  nextNodes: Record<string, NetworkNode>,
  nextLinks: Record<string, NetworkLink>,
  nextCustomers: Record<string, CustomerPoint> | undefined,
  nextZones: ZonePolygon[] | undefined,
  recomputePipeLengths: boolean,
  note: string
): HydraulicNetwork {
  if (recomputePipeLengths) {
    const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
    for (const [id, link] of Object.entries(nextLinks)) {
      if (link.type !== 'pipe') continue;
      const from = nextNodes[link.fromNode];
      const to = nextNodes[link.toNode];
      if (!from || !to) continue;
      const pts = [
        { lat: from.lat, lng: from.lng },
        ...link.vertices,
        { lat: to.lat, lng: to.lng },
      ];
      const lenM = Math.max(1, calculatePolylineLengthMeters(pts));
      nextLinks[id] = {
        ...link,
        length: Number((lenM / conv.lengthToM).toFixed(2)),
      };
    }
  }

  return {
    ...network,
    nodes: nextNodes,
    links: nextLinks,
    customerPoints: nextCustomers,
    zones: nextZones,
    coordinateBounds: {
      isSchematic: false,
      projectionStatus: 'wgs84',
      projectionNote: note,
      preferredUtmZone: network.coordinateBounds?.preferredUtmZone,
      displayCrs: network.coordinateBounds?.displayCrs,
    },
  };
}

/**
 * Applies translation (dLat/dLng), isotropic scaling, and rotation around the network centroid.
 */
export function applyPanScaleRotate(
  network: HydraulicNetwork,
  opts: PanScaleRotateOptions
): HydraulicNetwork {
  const origin = computeNodeCentroid(network.nodes);
  const scale = Number.isFinite(opts.scale) && (opts.scale ?? 1) > 0 ? (opts.scale ?? 1) : 1;
  const rad = ((opts.rotationDeg ?? 0) * Math.PI) / 180;

  const xf = (lat: number, lng: number) => {
    const rs = rotateAndScalePoint(lat, lng, origin.lat, origin.lng, scale, rad);
    return {
      lat: Number((rs.lat + opts.dLat).toFixed(7)),
      lng: Number((rs.lng + opts.dLng).toFixed(7)),
    };
  };

  const nextNodes: Record<string, NetworkNode> = {};
  for (const [id, n] of Object.entries(network.nodes)) {
    const p = xf(n.lat, n.lng);
    nextNodes[id] = { ...n, lat: p.lat, lng: p.lng };
  }

  const nextLinks: Record<string, NetworkLink> = {};
  for (const [id, l] of Object.entries(network.links)) {
    nextLinks[id] = {
      ...l,
      vertices: l.vertices.map((v) => xf(v.lat, v.lng)),
    };
  }

  let nextCustomers: Record<string, CustomerPoint> | undefined = network.customerPoints
    ? {}
    : undefined;
  if (network.customerPoints && nextCustomers) {
    for (const [id, cp] of Object.entries(network.customerPoints)) {
      const p = xf(cp.lat, cp.lng);
      nextCustomers[id] = { ...cp, lat: p.lat, lng: p.lng };
    }
  }

  const nextZones = network.zones?.map((z) => ({
    ...z,
    coordinates: z.coordinates.map((c) => xf(c.lat, c.lng)),
    ...(z.rings ? { rings: z.rings.map((ring) => ring.map((c) => xf(c.lat, c.lng))) } : {}),
  }));

  return finalizeTransformedNetwork(
    network,
    nextNodes,
    nextLinks,
    nextCustomers,
    nextZones,
    Boolean(opts.recomputePipeLengths),
    `Georeferensi manual (Δlat ${opts.dLat.toFixed(5)}, Δlng ${opts.dLng.toFixed(5)}, skala ${scale}, rotasi ${opts.rotationDeg ?? 0}°).`
  );
}

/**
 * Translates the entire network so `anchorNodeId` lands exactly on `(targetLat, targetLng)`.
 */
export function applySinglePointAnchor(
  network: HydraulicNetwork,
  anchorNodeId: string,
  targetLat: number,
  targetLng: number,
  recomputePipeLengths = false
): HydraulicNetwork {
  const anchor = network.nodes[anchorNodeId];
  if (!anchor) return network;
  const dLat = targetLat - anchor.lat;
  const dLng = targetLng - anchor.lng;
  return applyPanScaleRotate(network, {
    dLat,
    dLng,
    scale: 1,
    rotationDeg: 0,
    recomputePipeLengths,
  });
}

/**
 * Computes a 2-point conformal similarity transform (translation + scale + rotation)
 * so control node pair1 maps to pair1 target and pair2 maps to pair2 target in WGS84.
 */
export function applyTwoPointAffineFit(
  network: HydraulicNetwork,
  p1: ControlPointPair,
  p2: ControlPointPair,
  recomputePipeLengths = false
): HydraulicNetwork {
  const n1 = network.nodes[p1.nodeId];
  const n2 = network.nodes[p2.nodeId];
  if (!n1 || !n2 || p1.nodeId === p2.nodeId) {
    return applySinglePointAnchor(network, p1.nodeId, p1.targetLat, p1.targetLng, recomputePipeLengths);
  }

  const cosSrc = Math.max(0.15, Math.cos((n1.lat * Math.PI) / 180));
  const cosDst = Math.max(0.15, Math.cos((p1.targetLat * Math.PI) / 180));

  const sx = (n2.lng - n1.lng) * cosSrc;
  const sy = n2.lat - n1.lat;
  const sLen = Math.hypot(sx, sy);

  const dx = (p2.targetLng - p1.targetLng) * cosDst;
  const dy = p2.targetLat - p1.targetLat;
  const dLen = Math.hypot(dx, dy);

  if (sLen < 1e-12 || dLen < 1e-12) {
    return applySinglePointAnchor(network, p1.nodeId, p1.targetLat, p1.targetLng, recomputePipeLengths);
  }

  const scale = dLen / sLen;
  const angleSrc = Math.atan2(sy, sx);
  const angleDst = Math.atan2(dy, dx);
  const rotRad = angleDst - angleSrc;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);

  const xf = (lat: number, lng: number) => {
    const vx = (lng - n1.lng) * cosSrc;
    const vy = lat - n1.lat;
    const rx = (vx * cosR - vy * sinR) * scale;
    const ry = (vx * sinR + vy * cosR) * scale;
    return {
      lat: Number((p1.targetLat + ry).toFixed(7)),
      lng: Number((p1.targetLng + rx / cosDst).toFixed(7)),
    };
  };

  const nextNodes: Record<string, NetworkNode> = {};
  for (const [id, n] of Object.entries(network.nodes)) {
    const pt = xf(n.lat, n.lng);
    nextNodes[id] = { ...n, lat: pt.lat, lng: pt.lng };
  }

  const nextLinks: Record<string, NetworkLink> = {};
  for (const [id, l] of Object.entries(network.links)) {
    nextLinks[id] = {
      ...l,
      vertices: l.vertices.map((v) => xf(v.lat, v.lng)),
    };
  }

  let nextCustomers: Record<string, CustomerPoint> | undefined = network.customerPoints
    ? {}
    : undefined;
  if (network.customerPoints && nextCustomers) {
    for (const [id, cp] of Object.entries(network.customerPoints)) {
      const pt = xf(cp.lat, cp.lng);
      nextCustomers[id] = { ...cp, lat: pt.lat, lng: pt.lng };
    }
  }

  const nextZones = network.zones?.map((z) => ({
    ...z,
    coordinates: z.coordinates.map((c) => xf(c.lat, c.lng)),
    ...(z.rings ? { rings: z.rings.map((ring) => ring.map((c) => xf(c.lat, c.lng))) } : {}),
  }));

  return finalizeTransformedNetwork(
    network,
    nextNodes,
    nextLinks,
    nextCustomers,
    nextZones,
    recomputePipeLengths,
    `Georeferensi 2-titik (${p1.nodeId} & ${p2.nodeId}) ke WGS84.`
  );
}

/**
 * Converts preserved raw projected coordinates (UTM Easting/Northing meters)
 * directly to WGS84 (lat/lng) using the specified Indonesian regional UTM zone.
 */
export function applyUtmZoneConversion(
  network: HydraulicNetwork,
  utmZoneId: string,
  recomputePipeLengths = false
): HydraulicNetwork {
  const zoneMeta = getUtmZoneInfo(utmZoneId);
  if (!zoneMeta) return network;

  const raw = network.coordinateBounds?.rawProjectedCoords;
  const nextNodes: Record<string, NetworkNode> = {};
  for (const [id, n] of Object.entries(network.nodes)) {
    const src = raw?.nodes[id];
    const pt = src
      ? utmToLatLng(src.x, src.y, zoneMeta.id)
      : Math.abs(n.lng) > 180 || Math.abs(n.lat) > 90
        ? utmToLatLng(n.lng, n.lat, zoneMeta.id)
        : { lat: n.lat, lng: n.lng };
    nextNodes[id] = { ...n, lat: pt.lat, lng: pt.lng };
  }

  const nextLinks: Record<string, NetworkLink> = {};
  for (const [id, l] of Object.entries(network.links)) {
    const rawVerts = raw?.vertices[id];
    nextLinks[id] = {
      ...l,
      vertices: rawVerts
        ? rawVerts.map((v) => utmToLatLng(v.x, v.y, zoneMeta.id))
        : l.vertices.map((v) =>
            Math.abs(v.lng) > 180 || Math.abs(v.lat) > 90
              ? utmToLatLng(v.lng, v.lat, zoneMeta.id)
              : v
          ),
    };
  }

  let nextCustomers: Record<string, CustomerPoint> | undefined = network.customerPoints
    ? {}
    : undefined;
  if (network.customerPoints && nextCustomers) {
    for (const [id, cp] of Object.entries(network.customerPoints)) {
      const pt =
        Math.abs(cp.lng) > 180 || Math.abs(cp.lat) > 90
          ? utmToLatLng(cp.lng, cp.lat, zoneMeta.id)
          : { lat: cp.lat, lng: cp.lng };
      nextCustomers[id] = { ...cp, lat: pt.lat, lng: pt.lng };
    }
  }

  const transformed = finalizeTransformedNetwork(
    network,
    nextNodes,
    nextLinks,
    nextCustomers,
    network.zones,
    recomputePipeLengths,
    `Dikonversi dari UTM ${zoneMeta.id} (EPSG:${zoneMeta.epsg}) ke WGS84 (${zoneMeta.regionShort}).`
  );

  return {
    ...transformed,
    coordinateBounds: {
      ...transformed.coordinateBounds!,
      preferredUtmZone: zoneMeta.id,
      displayCrs: 'UTM',
    },
  };
}
