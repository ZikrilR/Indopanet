export interface RectBox {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface ObstacleBox extends RectBox {
  ownerId?: string;
}

export interface Point2D {
  x: number;
  y: number;
}

export interface Segment2D {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface NodeLabelPlacementResult {
  placed: boolean;
  tx: number;
  ty: number;
  align: 'left' | 'center' | 'right';
  box: RectBox;
  usesLeader: boolean;
  leaderFrom?: Point2D;
  leaderTo?: Point2D;
}

export interface LinkLabelPlacementResult {
  placed: boolean;
  tx: number;
  ty: number;
  box: RectBox;
}

export function boxesIntersect(a: RectBox, b: RectBox, margin = 0): boolean {
  return !(
    a.x2 + margin <= b.x1 ||
    a.x1 - margin >= b.x2 ||
    a.y2 + margin <= b.y1 ||
    a.y1 - margin >= b.y2
  );
}

export function boxInsideBounds(box: RectBox, bounds: RectBox, margin = 2): boolean {
  return (
    box.x1 >= bounds.x1 + margin &&
    box.x2 <= bounds.x2 - margin &&
    box.y1 >= bounds.y1 + margin &&
    box.y2 <= bounds.y2 - margin
  );
}

/**
 * Exact Liang-Barsky test for whether a line segment intersects an axis-aligned box.
 */
export function segmentIntersectsBox(seg: Segment2D, box: RectBox, pad = 0): boolean {
  const minX = box.x1 - pad;
  const maxX = box.x2 + pad;
  const minY = box.y1 - pad;
  const maxY = box.y2 + pad;

  const dx = seg.x2 - seg.x1;
  const dy = seg.y2 - seg.y1;

  let t0 = 0;
  let t1 = 1;

  const clip = (p: number, q: number): boolean => {
    if (Math.abs(p) < 1e-9) {
      return q >= 0;
    }
    const r = q / p;
    if (p < 0) {
      if (r > t1) return false;
      if (r > t0) t0 = r;
    } else {
      if (r < t0) return false;
      if (r < t1) t1 = r;
    }
    return true;
  };

  if (
    clip(-dx, seg.x1 - minX) &&
    clip(dx, maxX - seg.x1) &&
    clip(-dy, seg.y1 - minY) &&
    clip(dy, maxY - seg.y1)
  ) {
    return t0 <= t1;
  }
  return false;
}

export function samplePolylineAt(
  pts: readonly Point2D[],
  t: number
): { x: number; y: number; angle: number; nx: number; ny: number; totalLen: number } | null {
  if (pts.length < 2) return null;
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    segLens.push(len);
    totalLen += len;
  }
  if (totalLen <= 1e-6) return null;

  const clampedT = Math.max(0, Math.min(1, t));
  const target = totalLen * clampedT;
  let acc = 0;
  for (let i = 0; i < segLens.length; i++) {
    const segLen = segLens[i];
    if (acc + segLen >= target || i === segLens.length - 1) {
      const localT = segLen > 1e-6 ? Math.max(0, Math.min(1, (target - acc) / segLen)) : 0.5;
      const x = pts[i].x + (pts[i + 1].x - pts[i].x) * localT;
      const y = pts[i].y + (pts[i + 1].y - pts[i].y) * localT;
      const angle = Math.atan2(pts[i + 1].y - pts[i].y, pts[i + 1].x - pts[i].x);
      return {
        x,
        y,
        angle,
        nx: -Math.sin(angle),
        ny: Math.cos(angle),
        totalLen,
      };
    }
    acc += segLen;
  }
  return null;
}

export function computeMapHudExclusionBoxes(
  mapRect: { x: number; y: number; w: number; h: number },
  opts: {
    showNorthArrow: boolean;
    showScaleBar: boolean;
    showUtmBadge: boolean;
    scaleBarMm: number;
    utmLabelWidthPx: number;
  },
  pxPerMm: number
): ObstacleBox[] {
  const boxes: ObstacleBox[] = [];
  if (opts.showNorthArrow) {
    boxes.push({
      x1: (mapRect.x + mapRect.w - 19.5) * pxPerMm,
      y1: (mapRect.y + 1.5) * pxPerMm,
      x2: (mapRect.x + mapRect.w - 3.5) * pxPerMm,
      y2: (mapRect.y + 23.5) * pxPerMm,
    });
  }
  if (opts.showScaleBar) {
    const barW = Math.max(26, opts.scaleBarMm + 14);
    boxes.push({
      x1: (mapRect.x + 2.5) * pxPerMm,
      y1: (mapRect.y + mapRect.h - 20.5) * pxPerMm,
      x2: (mapRect.x + 5 + barW) * pxPerMm,
      y2: (mapRect.y + mapRect.h - 2.0) * pxPerMm,
    });
  }
  if (opts.showUtmBadge) {
    boxes.push({
      x1: (mapRect.x + 3.0) * pxPerMm,
      y1: (mapRect.y + 3.0) * pxPerMm,
      x2: (mapRect.x + 9.0) * pxPerMm + opts.utmLabelWidthPx,
      y2: (mapRect.y + 10.2) * pxPerMm,
    });
  }
  return boxes;
}

function closestPointOnBox(box: RectBox, px: number, py: number): Point2D {
  return {
    x: Math.max(box.x1, Math.min(box.x2, px)),
    y: Math.max(box.y1, Math.min(box.y2, py)),
  };
}

function buildDirectionalNodeCandidate(
  nx: number,
  ny: number,
  angleRad: number,
  distFromCenter: number,
  tw: number,
  boxH: number,
  padX: number
): { tx: number; ty: number; align: 'left' | 'center' | 'right'; box: RectBox } {
  const cos = Math.cos(angleRad);
  const sin = Math.sin(angleRad);
  const hw = tw / 2 + padX;
  const hh = boxH / 2;

  // Exact rectangular anchor distance so the box edge clears the node radius cleanly
  const absCos = Math.abs(cos);
  const absSin = Math.abs(sin);
  const support = absCos * hw + absSin * hh;
  const cx = nx + cos * (distFromCenter + support);
  const cy = ny + sin * (distFromCenter + support);

  const box: RectBox = {
    x1: cx - hw,
    y1: cy - hh,
    x2: cx + hw,
    y2: cy + hh,
  };

  if (absCos > 0.45) {
    if (cos >= 0) {
      return { tx: box.x1 + padX, ty: cy, align: 'left', box };
    }
    return { tx: box.x2 - padX, ty: cy, align: 'right', box };
  }
  return { tx: cx, ty: cy, align: 'center', box };
}

export interface PlaceNodeLabelInput {
  nodeId: string;
  nx: number;
  ny: number;
  radiusPx: number;
  textWidth: number;
  textHeight: number;
  padX: number;
  pxPerMm: number;
  bounds: RectBox;
  hardObstacles: readonly ObstacleBox[];
  softObstacles?: readonly RectBox[];
  pipeSegments?: readonly Segment2D[];
}

export function placeNodeLabel(input: PlaceNodeLabelInput): NodeLabelPlacementResult {
  const {
    nodeId,
    nx,
    ny,
    radiusPx,
    textWidth,
    textHeight,
    padX,
    pxPerMm,
    bounds,
    hardObstacles,
    softObstacles = [],
    pipeSegments = [],
  } = input;

  const collisionMargin = Math.max(1, 0.55 * pxPerMm);
  const ring1Dist = radiusPx + 0.75 * pxPerMm;
  const ring2Dist = radiusPx + Math.max(3.4 * pxPerMm, textHeight * 1.15);
  const ring3Dist = radiusPx + Math.max(6.2 * pxPerMm, textHeight * 2.15);
  const ring4Dist = radiusPx + Math.max(9.4 * pxPerMm, textHeight * 3.15);

  // Cardinal angles ordered by typographic preference: E, N, S, NE, SE, W, NW, SW
  const ring1Angles = [
    { deg: 0, dirPenalty: 0 },
    { deg: -90, dirPenalty: 3 },
    { deg: 90, dirPenalty: 5 },
    { deg: -45, dirPenalty: 8 },
    { deg: 45, dirPenalty: 10 },
    { deg: 180, dirPenalty: 12 },
    { deg: -135, dirPenalty: 15 },
    { deg: 135, dirPenalty: 17 },
  ];

  // Outer rings sample 12 directions (every 30 deg) to squeeze cleanly into tight gaps
  const outerAngles = Array.from({ length: 12 }, (_, idx) => {
    const deg = idx * 30;
    const normDeg = deg > 180 ? deg - 360 : deg;
    return {
      deg: normDeg,
      dirPenalty: Math.abs(normDeg) * 0.04,
    };
  });

  const rings = [
    { dist: ring1Dist, ringPenalty: 0, usesLeader: false, angles: ring1Angles },
    { dist: ring2Dist, ringPenalty: 110, usesLeader: true, angles: outerAngles },
    { dist: ring3Dist, ringPenalty: 240, usesLeader: true, angles: outerAngles },
    { dist: ring4Dist, ringPenalty: 380, usesLeader: true, angles: outerAngles },
  ];

  let best: {
    score: number;
    tx: number;
    ty: number;
    align: 'left' | 'center' | 'right';
    box: RectBox;
    usesLeader: boolean;
  } | null = null;

  for (const ring of rings) {
    for (const a of ring.angles) {
      const rad = (a.deg * Math.PI) / 180;
      const cand = buildDirectionalNodeCandidate(
        nx,
        ny,
        rad,
        ring.dist,
        textWidth,
        textHeight,
        padX
      );

      if (!boxInsideBounds(cand.box, bounds, Math.max(2, 0.8 * pxPerMm))) {
        continue;
      }

      let blocked = false;
      for (let i = 0; i < hardObstacles.length; i++) {
        const obs = hardObstacles[i];
        if (obs.ownerId === nodeId) continue;
        if (boxesIntersect(cand.box, obs, collisionMargin)) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      let score = ring.ringPenalty + a.dirPenalty;

      for (let i = 0; i < pipeSegments.length; i++) {
        if (segmentIntersectsBox(pipeSegments[i], cand.box, 0.35 * pxPerMm)) {
          score += 48;
        }
      }
      for (let i = 0; i < softObstacles.length; i++) {
        if (boxesIntersect(cand.box, softObstacles[i], 0.35 * pxPerMm)) {
          score += 32;
        }
      }

      if (!best || score < best.score) {
        best = { ...cand, score, usesLeader: ring.usesLeader };
      }
    }
    // Early exit if Ring 1 already found a completely unpenalized (no pipe/SR overlap) spot
    if (best && !best.usesLeader && best.score < 20) {
      break;
    }
  }

  if (!best) {
    return {
      placed: false,
      tx: nx,
      ty: ny,
      align: 'left',
      box: { x1: nx, y1: ny, x2: nx, y2: ny },
      usesLeader: false,
    };
  }

  let leaderFrom: Point2D | undefined;
  let leaderTo: Point2D | undefined;
  if (best.usesLeader) {
    const edgePt = closestPointOnBox(best.box, nx, ny);
    const dx = edgePt.x - nx;
    const dy = edgePt.y - ny;
    const dist = Math.hypot(dx, dy);
    if (dist > radiusPx + 1.2 * pxPerMm) {
      const ux = dx / dist;
      const uy = dy / dist;
      leaderFrom = {
        x: nx + ux * (radiusPx + 0.35 * pxPerMm),
        y: ny + uy * (radiusPx + 0.35 * pxPerMm),
      };
      leaderTo = {
        x: edgePt.x - ux * (0.25 * pxPerMm),
        y: edgePt.y - uy * (0.25 * pxPerMm),
      };
    }
  }

  return {
    placed: true,
    tx: best.tx,
    ty: best.ty,
    align: best.align,
    box: best.box,
    usesLeader: Boolean(leaderFrom && leaderTo),
    leaderFrom,
    leaderTo,
  };
}

export interface PlaceLinkLabelInput {
  pts: readonly Point2D[];
  widthPx: number;
  textWidth: number;
  textHeight: number;
  padX: number;
  pxPerMm: number;
  bounds: RectBox;
  hardObstacles: readonly ObstacleBox[];
  softObstacles?: readonly RectBox[];
  pipeSegments?: readonly Segment2D[];
}

export function placeLinkLabel(input: PlaceLinkLabelInput): LinkLabelPlacementResult {
  const {
    pts,
    widthPx,
    textWidth,
    textHeight,
    padX,
    pxPerMm,
    bounds,
    hardObstacles,
    softObstacles = [],
    pipeSegments = [],
  } = input;

  const sampleMid = samplePolylineAt(pts, 0.5);
  if (!sampleMid || sampleMid.totalLen < 5.0 * pxPerMm) {
    return {
      placed: false,
      tx: 0,
      ty: 0,
      box: { x1: 0, y1: 0, x2: 0, y2: 0 },
    };
  }

  const hw = textWidth / 2 + padX;
  const hh = textHeight / 2;
  const collisionMargin = Math.max(1, 0.55 * pxPerMm);
  const tCandidates = [0.5, 0.37, 0.63, 0.27, 0.73];
  const gapRings = [
    { gap: 0.65 * pxPerMm, ringPenalty: 0 },
    { gap: 1.85 * pxPerMm, ringPenalty: 48 },
  ];

  let best: { score: number; tx: number; ty: number; box: RectBox } | null = null;

  for (const ring of gapRings) {
    for (const t of tCandidates) {
      const sample = samplePolylineAt(pts, t);
      if (!sample) continue;

      // Support function guarantees full axis-aligned box clears pipe stroke at any angle
      const support = Math.abs(sample.nx) * hw + Math.abs(sample.ny) * hh;
      const offsetDist = widthPx * 0.5 + ring.gap + support;

      for (const side of [-1, 1] as const) {
        const cx = sample.x + sample.nx * offsetDist * side;
        const cy = sample.y + sample.ny * offsetDist * side;
        const box: RectBox = {
          x1: cx - hw,
          y1: cy - hh,
          x2: cx + hw,
          y2: cy + hh,
        };

        if (!boxInsideBounds(box, bounds, Math.max(2, 0.8 * pxPerMm))) {
          continue;
        }

        let blocked = false;
        for (let i = 0; i < hardObstacles.length; i++) {
          if (boxesIntersect(box, hardObstacles[i], collisionMargin)) {
            blocked = true;
            break;
          }
        }
        if (blocked) continue;

        let score = ring.ringPenalty + Math.abs(t - 0.5) * 40;
        // Prefer above horizontal pipes / left-or-right clean side slightly
        if (cy < sample.y) score -= 1.5;

        for (let i = 0; i < pipeSegments.length; i++) {
          if (segmentIntersectsBox(pipeSegments[i], box, 0.3 * pxPerMm)) {
            score += 52;
          }
        }
        for (let i = 0; i < softObstacles.length; i++) {
          if (boxesIntersect(box, softObstacles[i], 0.3 * pxPerMm)) {
            score += 30;
          }
        }

        if (!best || score < best.score) {
          best = { score, tx: cx, ty: cy, box };
        }
      }
    }
  }

  if (!best) {
    return {
      placed: false,
      tx: 0,
      ty: 0,
      box: { x1: 0, y1: 0, x2: 0, y2: 0 },
    };
  }

  return {
    placed: true,
    tx: best.tx,
    ty: best.ty,
    box: best.box,
  };
}
