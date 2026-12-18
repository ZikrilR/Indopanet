import { HydraulicNetwork, LatLngPoint, NetworkLink } from './types';
import { calculatePolylineLengthMeters, getUnitConversion } from './units';
import { pointToSegmentMeters } from './reviewAndTools';

export interface InsertPipeVertexResult {
  network: HydraulicNetwork;
  linkId: string;
  insertedIndex: number;
  vertex: LatLngPoint;
}

export interface DeletePipeVertexResult {
  network: HydraulicNetwork;
  linkId: string;
  removedVertex: LatLngPoint;
}

function withUpdatedVerticesAndLength(
  network: HydraulicNetwork,
  link: NetworkLink,
  nextVertices: LatLngPoint[]
): NetworkLink {
  if (link.type !== 'pipe') {
    return { ...link, vertices: nextVertices };
  }
  const nFrom = network.nodes[link.fromNode];
  const nTo = network.nodes[link.toNode];
  if (!nFrom || !nTo) {
    return { ...link, vertices: nextVertices };
  }
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const meters = calculatePolylineLengthMeters([
    { lat: nFrom.lat, lng: nFrom.lng },
    ...nextVertices,
    { lat: nTo.lat, lng: nTo.lng },
  ]);
  return {
    ...link,
    vertices: nextVertices,
    length: Math.max(1, Math.round(meters * conv.mToLength * 10) / 10),
  };
}

/**
 * Inserts a new vertex on the closest segment of the target link's polyline.
 * By default projects onto the segment so the added vertex sits cleanly on the pipe
 * ready to be dragged, matching EPANET desktop vertex editing behavior.
 */
export function insertPipeVertexAtPoint(
  network: HydraulicNetwork,
  linkId: string,
  point: LatLngPoint,
  options?: { snapToSegment?: boolean }
): InsertPipeVertexResult | null {
  const link = network.links[linkId];
  if (!link) return null;
  const nFrom = network.nodes[link.fromNode];
  const nTo = network.nodes[link.toNode];
  if (!nFrom || !nTo) return null;

  const poly: LatLngPoint[] = [
    { lat: nFrom.lat, lng: nFrom.lng },
    ...link.vertices,
    { lat: nTo.lat, lng: nTo.lng },
  ];

  let bestSegIdx = 0;
  let bestDistM = Infinity;
  let projPt: LatLngPoint = { lat: point.lat, lng: point.lng };

  for (let i = 0; i < poly.length - 1; i++) {
    const res = pointToSegmentMeters(
      point.lat,
      point.lng,
      poly[i].lat,
      poly[i].lng,
      poly[i + 1].lat,
      poly[i + 1].lng
    );
    if (res.distM < bestDistM) {
      bestDistM = res.distM;
      bestSegIdx = i;
      projPt = { lat: res.projLat, lng: res.projLng };
    }
  }

  const snap = options?.snapToSegment !== false;
  const vertex: LatLngPoint = snap ? projPt : { lat: point.lat, lng: point.lng };
  const nextVertices = [
    ...link.vertices.slice(0, bestSegIdx),
    vertex,
    ...link.vertices.slice(bestSegIdx),
  ];

  const updatedLink = withUpdatedVerticesAndLength(network, link, nextVertices);
  return {
    network: {
      ...network,
      links: {
        ...network.links,
        [linkId]: updatedLink,
      },
    },
    linkId,
    insertedIndex: bestSegIdx,
    vertex,
  };
}

/**
 * Moves an existing vertex of a link to a new geographic coordinate and updates pipe length.
 */
export function movePipeVertex(
  network: HydraulicNetwork,
  linkId: string,
  vertexIndex: number,
  nextPos: LatLngPoint
): HydraulicNetwork | null {
  const link = network.links[linkId];
  if (!link || vertexIndex < 0 || vertexIndex >= link.vertices.length) return null;

  const nextVertices = link.vertices.map((v, idx) =>
    idx === vertexIndex ? { lat: nextPos.lat, lng: nextPos.lng } : v
  );
  const updatedLink = withUpdatedVerticesAndLength(network, link, nextVertices);

  return {
    ...network,
    links: {
      ...network.links,
      [linkId]: updatedLink,
    },
  };
}

/**
 * Deletes an existing vertex at `vertexIndex` from the link and recalculates pipe length.
 */
export function deletePipeVertex(
  network: HydraulicNetwork,
  linkId: string,
  vertexIndex: number
): DeletePipeVertexResult | null {
  const link = network.links[linkId];
  if (!link || vertexIndex < 0 || vertexIndex >= link.vertices.length) return null;

  const removedVertex = link.vertices[vertexIndex];
  const nextVertices = link.vertices.filter((_, idx) => idx !== vertexIndex);
  const updatedLink = withUpdatedVerticesAndLength(network, link, nextVertices);

  return {
    network: {
      ...network,
      links: {
        ...network.links,
        [linkId]: updatedLink,
      },
    },
    linkId,
    removedVertex,
  };
}
