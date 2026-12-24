import type { LatLngPoint } from './types.ts';

export interface LocalMeterOrigin {
  lat: number;
  lng: number;
  metersPerDegLat: number;
  metersPerDegLng: number;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface SegmentProjection2D {
  dist: number;
  t: number;
  projX: number;
  projY: number;
}

export interface SegmentIntersection2D {
  x: number;
  y: number;
  tA: number;
  tB: number;
}

const EARTH_METERS_PER_DEG_LAT = 110_574;
const EARTH_METERS_PER_DEG_LNG_EQ = 111_320;

export function createLocalMeterOrigin(refLat: number, refLng: number): LocalMeterOrigin {
  const safeLat = Number.isFinite(refLat) ? Math.max(-85, Math.min(85, refLat)) : 0;
  const safeLng = Number.isFinite(refLng) ? refLng : 0;
  const cosLat = Math.max(0.15, Math.cos((safeLat * Math.PI) / 180));
  return {
    lat: safeLat,
    lng: safeLng,
    metersPerDegLat: EARTH_METERS_PER_DEG_LAT,
    metersPerDegLng: EARTH_METERS_PER_DEG_LNG_EQ * cosLat,
  };
}

export function projectLatLngToLocalMeters(pt: LatLngPoint, origin: LocalMeterOrigin): Point2D {
  return {
    x: (pt.lng - origin.lng) * origin.metersPerDegLng,
    y: (pt.lat - origin.lat) * origin.metersPerDegLat,
  };
}

export function localMetersToLatLng(xy: Point2D, origin: LocalMeterOrigin): LatLngPoint {
  return {
    lat: origin.lat + xy.y / origin.metersPerDegLat,
    lng: origin.lng + xy.x / origin.metersPerDegLng,
  };
}

export function distancePointToSegment2D(
  px: number,
  py: number,
  ax: number,
  ay: number,
  bx: number,
  by: number
): SegmentProjection2D {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = 0;
  if (lenSq > 1e-12) {
    t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  }
  const projX = ax + t * dx;
  const projY = ay + t * dy;
  return {
    dist: Math.hypot(px - projX, py - projY),
    t,
    projX,
    projY,
  };
}

/**
 * Computes exact intersection between two 2D line segments AB and CD.
 * Returns null if segments are parallel/collinear or do not intersect.
 */
export function segmentIntersection2D(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
  eps = 1e-9
): SegmentIntersection2D | null {
  const rX = bx - ax;
  const rY = by - ay;
  const sX = dx - cx;
  const sY = dy - cy;

  const denom = rX * sY - rY * sX;
  if (Math.abs(denom) <= eps) {
    return null;
  }

  const qpx = cx - ax;
  const qpy = cy - ay;
  const tA = (qpx * sY - qpy * sX) / denom;
  const tB = (qpx * rY - qpy * rX) / denom;

  if (tA >= -eps && tA <= 1 + eps && tB >= -eps && tB <= 1 + eps) {
    const clampedA = Math.max(0, Math.min(1, tA));
    const clampedB = Math.max(0, Math.min(1, tB));
    return {
      x: ax + clampedA * rX,
      y: ay + clampedA * rY,
      tA: clampedA,
      tB: clampedB,
    };
  }
  return null;
}

/**
 * Douglas-Peucker polyline simplification in local metric coordinates.
 * Always preserves first and last endpoint.
 */
export function simplifyPolylineDouglasPeucker(
  points: LatLngPoint[],
  toleranceMeters: number
): LatLngPoint[] {
  if (points.length <= 2 || !Number.isFinite(toleranceMeters) || toleranceMeters <= 0) {
    return points.slice();
  }
  const origin = createLocalMeterOrigin(points[0].lat, points[0].lng);
  const projected = points.map((p) => projectLatLngToLocalMeters(p, origin));
  const keep = new Uint8Array(points.length);
  keep[0] = 1;
  keep[points.length - 1] = 1;

  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    if (end - start <= 1) continue;
    const a = projected[start];
    const b = projected[end];
    let maxDist = -1;
    let maxIdx = -1;
    for (let i = start + 1; i < end; i++) {
      const p = projected[i];
      const { dist } = distancePointToSegment2D(p.x, p.y, a.x, a.y, b.x, b.y);
      if (dist > maxDist) {
        maxDist = dist;
        maxIdx = i;
      }
    }
    if (maxIdx !== -1 && maxDist > toleranceMeters) {
      keep[maxIdx] = 1;
      stack.push([start, maxIdx], [maxIdx, end]);
    }
  }

  const out: LatLngPoint[] = [];
  for (let i = 0; i < points.length; i++) {
    if (keep[i]) out.push(points[i]);
  }
  return out;
}

/**
 * Lightweight zero-dependency Uniform Spatial Grid 2D for fast radius & BBox queries
 * across thousands of nodes, pipes, and customer points in browser or Web Worker.
 */
export class SpatialGrid2D<T> {
  private readonly cellSize: number;
  private readonly cells = new Map<string, number[]>();
  private readonly items: T[] = [];

  constructor(cellSize = 50) {
    this.cellSize = Number.isFinite(cellSize) && cellSize > 0 ? cellSize : 50;
  }

  private cellCoord(v: number): number {
    return Math.floor(v / this.cellSize);
  }

  private key(cx: number, cy: number): string {
    return `${cx}_${cy}`;
  }

  get size(): number {
    return this.items.length;
  }

  clear(): void {
    this.cells.clear();
    this.items.length = 0;
  }

  insertPoint(x: number, y: number, item: T): number {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return -1;
    const idx = this.items.length;
    this.items.push(item);
    const k = this.key(this.cellCoord(x), this.cellCoord(y));
    const bucket = this.cells.get(k);
    if (bucket) bucket.push(idx);
    else this.cells.set(k, [idx]);
    return idx;
  }

  insertBBox(minX: number, minY: number, maxX: number, maxY: number, item: T): number {
    if (
      !Number.isFinite(minX) ||
      !Number.isFinite(minY) ||
      !Number.isFinite(maxX) ||
      !Number.isFinite(maxY)
    ) {
      return -1;
    }
    const loX = Math.min(minX, maxX);
    const hiX = Math.max(minX, maxX);
    const loY = Math.min(minY, maxY);
    const hiY = Math.max(minY, maxY);

    const cx0 = this.cellCoord(loX);
    const cx1 = this.cellCoord(hiX);
    const cy0 = this.cellCoord(loY);
    const cy1 = this.cellCoord(hiY);

    // Guard against degenerate giant bounding boxes spanning too many cells
    const span = (cx1 - cx0 + 1) * (cy1 - cy0 + 1);
    const idx = this.items.length;
    this.items.push(item);

    if (span > 2500) {
      // Clamp oversized bbox registration to centroid cell + direct bounds fallback
      const midK = this.key(this.cellCoord((loX + hiX) / 2), this.cellCoord((loY + hiY) / 2));
      const bucket = this.cells.get(midK);
      if (bucket) bucket.push(idx);
      else this.cells.set(midK, [idx]);
      return idx;
    }

    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const k = this.key(cx, cy);
        const bucket = this.cells.get(k);
        if (bucket) bucket.push(idx);
        else this.cells.set(k, [idx]);
      }
    }
    return idx;
  }

  queryBBox(minX: number, minY: number, maxX: number, maxY: number): T[] {
    if (
      !Number.isFinite(minX) ||
      !Number.isFinite(minY) ||
      !Number.isFinite(maxX) ||
      !Number.isFinite(maxY)
    ) {
      return [];
    }
    const cx0 = this.cellCoord(Math.min(minX, maxX));
    const cx1 = this.cellCoord(Math.max(minX, maxX));
    const cy0 = this.cellCoord(Math.min(minY, maxY));
    const cy1 = this.cellCoord(Math.max(minY, maxY));

    const seen = new Set<number>();
    const out: T[] = [];

    for (let cx = cx0; cx <= cx1; cx++) {
      for (let cy = cy0; cy <= cy1; cy++) {
        const bucket = this.cells.get(this.key(cx, cy));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const idx = bucket[i];
          if (!seen.has(idx)) {
            seen.add(idx);
            out.push(this.items[idx]);
          }
        }
      }
    }
    return out;
  }

  queryRadius(x: number, y: number, radius: number): T[] {
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(radius) || radius < 0) {
      return [];
    }
    return this.queryBBox(x - radius, y - radius, x + radius, y + radius);
  }
}
