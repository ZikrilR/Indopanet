import { LatLngPoint } from './types';
import {
  createLocalMeterOrigin,
  distancePointToSegment2D,
  localMetersToLatLng,
  Point2D,
  projectLatLngToLocalMeters,
  segmentIntersection2D,
  SpatialGrid2D,
} from './spatialIndex';

export interface TopologyCleanOptions {
  snapToleranceMeters?: number;
  splitIntersections?: boolean;
  snapToSegments?: boolean;
  deduplicateSegments?: boolean;
  minSegmentLengthMeters?: number;
}

export interface RawTopologyNode {
  id: string;
  lat: number;
  lng: number;
}

export interface RawTopologyLine {
  sourceKey: string;
  points: LatLngPoint[];
}

export interface CleanedTopologyLine {
  sourceKey: string;
  points: LatLngPoint[];
  lengthMeters: number;
}

export interface TopologyCleanReport {
  inputSegments: number;
  outputSegments: number;
  zeroLengthRemoved: number;
  duplicatesRemoved: number;
  endpointsSnapped: number;
  tJunctionsSnapped: number;
  intersectionsSplit: number;
  warnings: string[];
}

export interface TopologyCleanResult {
  lines: CleanedTopologyLine[];
  report: TopologyCleanReport;
}

function polylineLengthMeters(pts: Point2D[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
  }
  return total;
}

function dedupeConsecutivePoints(pts: Point2D[], eps = 1e-3): Point2D[] {
  if (pts.length <= 1) return pts.slice();
  const out: Point2D[] = [pts[0]];
  for (let i = 1; i < pts.length; i++) {
    const prev = out[out.length - 1];
    if (Math.hypot(pts[i].x - prev.x, pts[i].y - prev.y) > eps) {
      out.push(pts[i]);
    }
  }
  return out;
}

function buildGeometrySignature(pts: Point2D[], cellSizeMeters: number): string {
  const q = Math.max(0.05, cellSizeMeters);
  const fmt = (p: Point2D) => `${Math.round(p.x / q)}:${Math.round(p.y / q)}`;
  const fwd = pts.map(fmt).join('|');
  const rev = pts.slice().reverse().map(fmt).join('|');
  return fwd < rev ? fwd : rev;
}

/**
 * Splits a single polyline at parametric positions along individual sub-segments.
 * Each split entry specifies sub-segment index `segIdx` and interpolation `t` in [0, 1],
 * plus exact snapped XY coordinate to eliminate drift.
 */
function splitPolylineByEvents(
  pts: Point2D[],
  events: Array<{ segIdx: number; t: number; x: number; y: number }>,
  minSegLen: number
): Point2D[][] {
  if (events.length === 0) return [pts];

  // Filter out events too close to polyline start/end and deduplicate close splits
  const segCount = pts.length - 1;
  const sorted = events
    .filter((e) => e.segIdx >= 0 && e.segIdx < segCount)
    .sort((a, b) => a.segIdx - b.segIdx || a.t - b.t);

  const uniqueEvents: Array<{ segIdx: number; t: number; x: number; y: number }> = [];
  for (const ev of sorted) {
    // Skip splits essentially at the polyline's own first or last vertex
    if (ev.segIdx === 0 && Math.hypot(ev.x - pts[0].x, ev.y - pts[0].y) <= minSegLen * 0.5) continue;
    if (
      ev.segIdx === segCount - 1 &&
      Math.hypot(ev.x - pts[pts.length - 1].x, ev.y - pts[pts.length - 1].y) <= minSegLen * 0.5
    ) {
      continue;
    }
    const last = uniqueEvents[uniqueEvents.length - 1];
    if (last && Math.hypot(ev.x - last.x, ev.y - last.y) <= minSegLen * 0.5) continue;
    uniqueEvents.push(ev);
  }

  if (uniqueEvents.length === 0) return [pts];

  const pieces: Point2D[][] = [];
  let current: Point2D[] = [pts[0]];
  let evPtr = 0;

  for (let i = 0; i < segCount; i++) {
    while (evPtr < uniqueEvents.length && uniqueEvents[evPtr].segIdx === i) {
      const ev = uniqueEvents[evPtr];
      const splitPt: Point2D = { x: ev.x, y: ev.y };
      current.push(splitPt);
      const cleaned = dedupeConsecutivePoints(current, 1e-3);
      if (cleaned.length >= 2 && polylineLengthMeters(cleaned) >= minSegLen) {
        pieces.push(cleaned);
      }
      current = [splitPt];
      evPtr++;
    }
    current.push(pts[i + 1]);
  }

  const tail = dedupeConsecutivePoints(current, 1e-3);
  if (tail.length >= 2 && polylineLengthMeters(tail) >= minSegLen) {
    pieces.push(tail);
  }
  return pieces.length > 0 ? pieces : [pts];
}

/**
 * Spatial-grid-accelerated GIS topology cleaning pipeline for hydraulic network building.
 * Performs:
 *   1. Zero-length / invalid coordinate removal
 *   2. Endpoint snapping (existing nodes first, then mutual endpoint clustering)
 *   3. T-junction snapping of dangling endpoints onto nearby interior pipe segments
 *   4. Crossing (X/T) line-line intersection splitting preserving original vertices
 *   5. Duplicate segment removal (forward & reverse orientation)
 */
export function cleanGisTopology(
  rawLines: RawTopologyLine[],
  existingNodes: RawTopologyNode[] = [],
  options: TopologyCleanOptions = {}
): TopologyCleanResult {
  const snapTol = Math.max(0.05, Math.min(25, Number(options.snapToleranceMeters ?? 1.5) || 1.5));
  const splitIntersections = options.splitIntersections ?? true;
  const snapToSegments = options.snapToSegments ?? true;
  const deduplicateSegments = options.deduplicateSegments ?? true;
  const minLen = Math.max(0.05, Number(options.minSegmentLengthMeters ?? 0.25) || 0.25);

  const report: TopologyCleanReport = {
    inputSegments: rawLines.length,
    outputSegments: 0,
    zeroLengthRemoved: 0,
    duplicatesRemoved: 0,
    endpointsSnapped: 0,
    tJunctionsSnapped: 0,
    intersectionsSplit: 0,
    warnings: [],
  };

  if (rawLines.length === 0) {
    return { lines: [], report };
  }

  // Pick local metric origin from first valid coordinate
  let refPt: LatLngPoint | null = null;
  for (const l of rawLines) {
    const p = l.points.find((pt) => Number.isFinite(pt.lat) && Number.isFinite(pt.lng));
    if (p) {
      refPt = p;
      break;
    }
  }
  if (!refPt) {
    report.zeroLengthRemoved = rawLines.length;
    return { lines: [], report };
  }

  const origin = createLocalMeterOrigin(refPt.lat, refPt.lng);
  const gridCell = Math.max(10, snapTol * 10);

  interface WorkLine {
    sourceKey: string;
    pts: Point2D[];
  }

  // Pass 1: Project to local meters & remove invalid / zero-length lines
  let lines: WorkLine[] = [];
  for (const rl of rawLines) {
    const finite = rl.points
      .filter((pt) => Number.isFinite(pt.lat) && Number.isFinite(pt.lng))
      .map((pt) => projectLatLngToLocalMeters(pt, origin));
    const cleaned = dedupeConsecutivePoints(finite, 1e-3);
    if (cleaned.length < 2 || polylineLengthMeters(cleaned) < minLen) {
      report.zeroLengthRemoved++;
      continue;
    }
    lines.push({ sourceKey: rl.sourceKey, pts: cleaned });
  }

  // Pass 2: Endpoint snapping (prioritize explicit point nodes, then cluster free endpoints)
  const anchorGrid = new SpatialGrid2D<{ x: number; y: number; isFixed: boolean }>(gridCell);
  for (const node of existingNodes) {
    if (!Number.isFinite(node.lat) || !Number.isFinite(node.lng)) continue;
    const p = projectLatLngToLocalMeters(node, origin);
    anchorGrid.insertPoint(p.x, p.y, { x: p.x, y: p.y, isFixed: true });
  }

  const snapEndpoint = (pt: Point2D): Point2D => {
    const near = anchorGrid.queryRadius(pt.x, pt.y, snapTol);
    let best: { x: number; y: number; isFixed: boolean } | null = null;
    let bestDist = snapTol;
    for (const cand of near) {
      const d = Math.hypot(pt.x - cand.x, pt.y - cand.y);
      if (d <= bestDist) {
        bestDist = d;
        best = cand;
      }
    }
    if (best) {
      if (bestDist > 0.01) {
        report.endpointsSnapped++;
      }
      return { x: best.x, y: best.y };
    }
    anchorGrid.insertPoint(pt.x, pt.y, { x: pt.x, y: pt.y, isFixed: false });
    return pt;
  };

  for (const line of lines) {
    line.pts[0] = snapEndpoint(line.pts[0]);
    line.pts[line.pts.length - 1] = snapEndpoint(line.pts[line.pts.length - 1]);
  }

  // Pass 2B: Pre-deduplicate identical forward/reverse segments before intersection splitting
  if (deduplicateSegments) {
    const preSigTol = Math.max(0.1, Math.min(snapTol * 0.5, 0.5));
    const seenPre = new Set<string>();
    const deduped: WorkLine[] = [];
    for (const line of lines) {
      const sig = buildGeometrySignature(line.pts, preSigTol);
      if (seenPre.has(sig)) {
        report.duplicatesRemoved++;
        continue;
      }
      seenPre.add(sig);
      deduped.push(line);
    }
    lines = deduped;
  }

  // Pass 3: T-junction snapping + X/T line-line intersection splitting
  if (snapToSegments || splitIntersections) {
    interface IndexedSubSeg {
      lineIdx: number;
      segIdx: number;
      ax: number;
      ay: number;
      bx: number;
      by: number;
    }

    const segGrid = new SpatialGrid2D<IndexedSubSeg>(gridCell);
    const splitEventsByLine = new Map<number, Array<{ segIdx: number; t: number; x: number; y: number }>>();
    const addSplit = (lineIdx: number, segIdx: number, t: number, x: number, y: number) => {
      let arr = splitEventsByLine.get(lineIdx);
      if (!arr) {
        arr = [];
        splitEventsByLine.set(lineIdx, arr);
      }
      arr.push({ segIdx, t, x, y });
    };

    for (let li = 0; li < lines.length; li++) {
      const pts = lines[li].pts;
      for (let si = 0; si < pts.length - 1; si++) {
        const a = pts[si];
        const b = pts[si + 1];
        const minX = Math.min(a.x, b.x) - snapTol;
        const minY = Math.min(a.y, b.y) - snapTol;
        const maxX = Math.max(a.x, b.x) + snapTol;
        const maxY = Math.max(a.y, b.y) + snapTol;
        segGrid.insertBBox(minX, minY, maxX, maxY, {
          lineIdx: li,
          segIdx: si,
          ax: a.x,
          ay: a.y,
          bx: b.x,
          by: b.y,
        });
      }
    }

    // 3A. T-junction snapping: snap dangling endpoints onto nearby interior segment
    if (snapToSegments) {
      const endCount = new Map<string, number>();
      const keyOf = (p: Point2D) => `${Math.round(p.x / 0.05)}_${Math.round(p.y / 0.05)}`;
      for (const l of lines) {
        const ks = keyOf(l.pts[0]);
        const ke = keyOf(l.pts[l.pts.length - 1]);
        endCount.set(ks, (endCount.get(ks) ?? 0) + 1);
        endCount.set(ke, (endCount.get(ke) ?? 0) + 1);
      }

      for (let li = 0; li < lines.length; li++) {
        const pts = lines[li].pts;
        const endpoints: Array<{ idx: number; pt: Point2D }> = [
          { idx: 0, pt: pts[0] },
          { idx: pts.length - 1, pt: pts[pts.length - 1] },
        ];
        for (const ep of endpoints) {
          // Only snap endpoints with degree 1 (free/dangling ends) so clean junctions stay put
          if ((endCount.get(keyOf(ep.pt)) ?? 0) > 1) continue;
          const cands = segGrid.queryRadius(ep.pt.x, ep.pt.y, snapTol);
          let bestProj: {
            lineIdx: number;
            segIdx: number;
            dist: number;
            t: number;
            x: number;
            y: number;
          } | null = null;
          for (const seg of cands) {
            if (seg.lineIdx === li) continue;
            const hostPts = lines[seg.lineIdx].pts;
            const proj = distancePointToSegment2D(ep.pt.x, ep.pt.y, seg.ax, seg.ay, seg.bx, seg.by);
            if (proj.dist > snapTol) continue;
            // Avoid snapping onto host line's own endpoint (already handled in Pass 2)
            const dHostStart = Math.hypot(proj.projX - hostPts[0].x, proj.projY - hostPts[0].y);
            const dHostEnd = Math.hypot(
              proj.projX - hostPts[hostPts.length - 1].x,
              proj.projY - hostPts[hostPts.length - 1].y
            );
            if (dHostStart <= snapTol || dHostEnd <= snapTol) continue;
            if (!bestProj || proj.dist < bestProj.dist) {
              bestProj = {
                lineIdx: seg.lineIdx,
                segIdx: seg.segIdx,
                dist: proj.dist,
                t: proj.t,
                x: proj.projX,
                y: proj.projY,
              };
            }
          }
          if (bestProj) {
            lines[li].pts[ep.idx] = { x: bestProj.x, y: bestProj.y };
            addSplit(bestProj.lineIdx, bestProj.segIdx, bestProj.t, bestProj.x, bestProj.y);
            report.tJunctionsSnapped++;
          }
        }
      }
    }

    // 3B. Line-line intersection splitting (avoid duplicate checks via li < otherLi)
    if (splitIntersections) {
      // Guard against quadratic blowup on huge dense imports
      const maxIntersectionPairs = 200_000;
      let checkedPairs = 0;
      const seenPair = new Set<string>();

      for (let li = 0; li < lines.length; li++) {
        if (checkedPairs >= maxIntersectionPairs) {
          report.warnings.push(
            'Batas pengecekan persimpangan tercapai untuk berkas sangat besar; sebagian perpotongan mungkin dilewati.'
          );
          break;
        }
        const ptsA = lines[li].pts;
        for (let si = 0; si < ptsA.length - 1; si++) {
          const a = ptsA[si];
          const b = ptsA[si + 1];
          const cands = segGrid.queryBBox(
            Math.min(a.x, b.x),
            Math.min(a.y, b.y),
            Math.max(a.x, b.x),
            Math.max(a.y, b.y)
          );
          for (const segB of cands) {
            if (segB.lineIdx <= li) continue;
            const pairKey = `${li}_${si}_${segB.lineIdx}_${segB.segIdx}`;
            if (seenPair.has(pairKey)) continue;
            seenPair.add(pairKey);
            checkedPairs++;

            const hit = segmentIntersection2D(a.x, a.y, b.x, b.y, segB.ax, segB.ay, segB.bx, segB.by);
            if (!hit) continue;

            const ptsB = lines[segB.lineIdx].pts;
            const nearEndA =
              Math.hypot(hit.x - ptsA[0].x, hit.y - ptsA[0].y) <= minLen * 0.5 ||
              Math.hypot(hit.x - ptsA[ptsA.length - 1].x, hit.y - ptsA[ptsA.length - 1].y) <= minLen * 0.5;
            const nearEndB =
              Math.hypot(hit.x - ptsB[0].x, hit.y - ptsB[0].y) <= minLen * 0.5 ||
              Math.hypot(hit.x - ptsB[ptsB.length - 1].x, hit.y - ptsB[ptsB.length - 1].y) <= minLen * 0.5;

            if (nearEndA && nearEndB) continue; // Already meets cleanly at shared endpoint

            if (!nearEndA) addSplit(li, si, hit.tA, hit.x, hit.y);
            if (!nearEndB) addSplit(segB.lineIdx, segB.segIdx, hit.tB, hit.x, hit.y);
            report.intersectionsSplit++;
          }
        }
      }
    }

    if (splitEventsByLine.size > 0) {
      const splitOut: WorkLine[] = [];
      for (let li = 0; li < lines.length; li++) {
        const events = splitEventsByLine.get(li);
        if (!events || events.length === 0) {
          splitOut.push(lines[li]);
          continue;
        }
        const pieces = splitPolylineByEvents(lines[li].pts, events, minLen);
        for (const p of pieces) {
          splitOut.push({ sourceKey: lines[li].sourceKey, pts: p });
        }
      }
      lines = splitOut;
    }
  }

  // Pass 4: Deduplicate identical / overlapping segments (forward & reverse)
  const finalLines: CleanedTopologyLine[] = [];
  const seenSig = new Set<string>();
  const sigTol = Math.max(0.1, Math.min(snapTol * 0.5, 0.5));

  for (const line of lines) {
    const cleanPts = dedupeConsecutivePoints(line.pts, 1e-3);
    const len = polylineLengthMeters(cleanPts);
    if (cleanPts.length < 2 || len < minLen) {
      report.zeroLengthRemoved++;
      continue;
    }
    if (deduplicateSegments) {
      const sig = buildGeometrySignature(cleanPts, sigTol);
      if (seenSig.has(sig)) {
        report.duplicatesRemoved++;
        continue;
      }
      seenSig.add(sig);
    }
    finalLines.push({
      sourceKey: line.sourceKey,
      points: cleanPts.map((p) => localMetersToLatLng(p, origin)),
      lengthMeters: len,
    });
  }

  report.outputSegments = finalLines.length;
  return { lines: finalLines, report };
}
