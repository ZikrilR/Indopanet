import RBush from 'rbush';
import { CustomerPoint, HydraulicNetwork, NetworkLink, NetworkNode } from './types';

export interface RBushEntry<T> {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  item: T;
}

export interface NetworkSpatialIndex {
  readonly nodeCount: number;
  readonly linkCount: number;
  readonly customerCount: number;
  readonly nodes: RBush<RBushEntry<NetworkNode>>;
  readonly links: RBush<RBushEntry<NetworkLink>>;
  readonly customers: RBush<RBushEntry<CustomerPoint>>;
  queryNodes(minLat: number, minLng: number, maxLat: number, maxLng: number): NetworkNode[];
  queryLinks(minLat: number, minLng: number, maxLat: number, maxLng: number): NetworkLink[];
  queryCustomers(minLat: number, minLng: number, maxLat: number, maxLng: number): CustomerPoint[];
}

const emptyTree = <T>(): RBush<RBushEntry<T>> => new RBush<RBushEntry<T>>();

function isValidLatLng(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng);
}

/**
 * Computes the geographic bounding box of a link including all intermediate vertices.
 * Returns null if either endpoint node is missing or has non-finite coordinates.
 */
export function computeLinkGeoBBox(
  network: HydraulicNetwork,
  link: NetworkLink
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  const n1 = network.nodes[link.fromNode];
  const n2 = network.nodes[link.toNode];
  if (!n1 || !n2 || !isValidLatLng(n1.lat, n1.lng) || !isValidLatLng(n2.lat, n2.lng)) {
    return null;
  }

  let minX = n1.lng < n2.lng ? n1.lng : n2.lng;
  let maxX = n1.lng > n2.lng ? n1.lng : n2.lng;
  let minY = n1.lat < n2.lat ? n1.lat : n2.lat;
  let maxY = n1.lat > n2.lat ? n1.lat : n2.lat;

  const verts = link.vertices;
  if (Array.isArray(verts)) {
    for (let i = 0; i < verts.length; i++) {
      const v = verts[i];
      if (!isValidLatLng(v.lat, v.lng)) continue;
      if (v.lng < minX) minX = v.lng;
      if (v.lng > maxX) maxX = v.lng;
      if (v.lat < minY) minY = v.lat;
      if (v.lat > maxY) maxY = v.lat;
    }
  }

  return { minX, minY, maxX, maxY };
}

/**
 * Builds an STR-packed RBush R-Tree index for nodes, links, and customer points.
 * Bulk-loading with `.load()` runs in O(N log N) and enables O(log N + K) viewport
 * culling, hit-testing, proximity detection, and crossing-pipe checks.
 */
export function buildNetworkSpatialIndex(network: HydraulicNetwork): NetworkSpatialIndex {
  const nodeEntries: RBushEntry<NetworkNode>[] = [];
  for (const node of Object.values(network.nodes)) {
    if (!isValidLatLng(node.lat, node.lng)) continue;
    nodeEntries.push({
      minX: node.lng,
      minY: node.lat,
      maxX: node.lng,
      maxY: node.lat,
      item: node,
    });
  }

  const linkEntries: RBushEntry<NetworkLink>[] = [];
  for (const link of Object.values(network.links)) {
    const bbox = computeLinkGeoBBox(network, link);
    if (!bbox) continue;
    linkEntries.push({
      minX: bbox.minX,
      minY: bbox.minY,
      maxX: bbox.maxX,
      maxY: bbox.maxY,
      item: link,
    });
  }

  const customerEntries: RBushEntry<CustomerPoint>[] = [];
  for (const cp of Object.values(network.customerPoints ?? {})) {
    if (!isValidLatLng(cp.lat, cp.lng)) continue;
    customerEntries.push({
      minX: cp.lng,
      minY: cp.lat,
      maxX: cp.lng,
      maxY: cp.lat,
      item: cp,
    });
  }

  const nodesTree = emptyTree<NetworkNode>();
  if (nodeEntries.length > 0) nodesTree.load(nodeEntries);

  const linksTree = emptyTree<NetworkLink>();
  if (linkEntries.length > 0) linksTree.load(linkEntries);

  const customersTree = emptyTree<CustomerPoint>();
  if (customerEntries.length > 0) customersTree.load(customerEntries);

  return {
    nodeCount: nodeEntries.length,
    linkCount: linkEntries.length,
    customerCount: customerEntries.length,
    nodes: nodesTree,
    links: linksTree,
    customers: customersTree,
    queryNodes(minLat, minLng, maxLat, maxLng) {
      if (!isValidLatLng(minLat, minLng) || !isValidLatLng(maxLat, maxLng)) return [];
      const hits = nodesTree.search({
        minX: Math.min(minLng, maxLng),
        minY: Math.min(minLat, maxLat),
        maxX: Math.max(minLng, maxLng),
        maxY: Math.max(minLat, maxLat),
      });
      return hits.map((h) => h.item);
    },
    queryLinks(minLat, minLng, maxLat, maxLng) {
      if (!isValidLatLng(minLat, minLng) || !isValidLatLng(maxLat, maxLng)) return [];
      const hits = linksTree.search({
        minX: Math.min(minLng, maxLng),
        minY: Math.min(minLat, maxLat),
        maxX: Math.max(minLng, maxLng),
        maxY: Math.max(minLat, maxLat),
      });
      return hits.map((h) => h.item);
    },
    queryCustomers(minLat, minLng, maxLat, maxLng) {
      if (!isValidLatLng(minLat, minLng) || !isValidLatLng(maxLat, maxLng)) return [];
      const hits = customersTree.search({
        minX: Math.min(minLng, maxLng),
        minY: Math.min(minLat, maxLat),
        maxX: Math.max(minLng, maxLng),
        maxY: Math.max(minLat, maxLat),
      });
      return hits.map((h) => h.item);
    },
  };
}
