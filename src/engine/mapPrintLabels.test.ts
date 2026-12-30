import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  boxesIntersect,
  computeMapHudExclusionBoxes,
  ObstacleBox,
  placeLinkLabel,
  placeNodeLabel,
  RectBox,
  Segment2D,
} from './mapPrintLabels';

const BOUNDS: RectBox = { x1: 0, y1: 0, x2: 1200, y2: 800 };
const PX_PER_MM = 5;

describe('mapPrintLabels collision avoidance', () => {
  it('places clustered horizontal nodes (like J-02 / J-PRV1 / J-PRV2 / J-05) with zero box overlap', () => {
    const nodes = [
      { id: 'J-02', x: 350, y: 300, r: 8 },
      { id: 'J-PRV1', x: 392, y: 300, r: 8 },
      { id: 'J-PRV2', x: 445, y: 300, r: 8 },
      { id: 'J-05', x: 500, y: 300, r: 8 },
    ];
    const pipeSegments: Segment2D[] = [
      { x1: 240, y1: 300, x2: 500, y2: 300 },
      { x1: 500, y1: 120, x2: 500, y2: 520 },
    ];

    const obstacles: ObstacleBox[] = nodes.map((n) => ({
      ownerId: n.id,
      x1: n.x - n.r,
      y1: n.y - n.r,
      x2: n.x + n.r,
      y2: n.y + n.r,
    }));

    const placedBoxes: Array<{ id: string; box: RectBox }> = [];

    for (const n of nodes) {
      const res = placeNodeLabel({
        nodeId: n.id,
        nx: n.x,
        ny: n.y,
        radiusPx: n.r,
        textWidth: 92,
        textHeight: 14,
        padX: 5,
        pxPerMm: PX_PER_MM,
        bounds: BOUNDS,
        hardObstacles: obstacles,
        pipeSegments,
      });
      assert.equal(res.placed, true, `Expected ${n.id} label to be placed`);
      for (const prev of placedBoxes) {
        assert.equal(
          boxesIntersect(res.box, prev.box, 0),
          false,
          `Label ${n.id} overlapped previously placed label ${prev.id}`
        );
      }
      for (const obs of obstacles) {
        if (obs.ownerId === n.id) continue;
        assert.equal(
          boxesIntersect(res.box, obs, 0),
          false,
          `Label ${n.id} overlapped another node marker (${obs.ownerId})`
        );
      }
      obstacles.push(res.box);
      placedBoxes.push({ id: n.id, box: res.box });
    }
  });

  it('keeps link labels perpendicular to vertical pipes and off node labels', () => {
    const verticalPipe = [
      { x: 600, y: 150 },
      { x: 600, y: 450 },
    ];
    const placed = placeLinkLabel({
      pts: verticalPipe,
      widthPx: 4,
      textWidth: 68,
      textHeight: 13,
      padX: 5,
      pxPerMm: PX_PER_MM,
      bounds: BOUNDS,
      hardObstacles: [],
    });
    assert.equal(placed.placed, true);
    // Entire box must lie strictly to the left or right of x=600 (never straddling the vertical pipe)
    const strictlyLeft = placed.box.x2 < 598;
    const strictlyRight = placed.box.x1 > 602;
    assert.equal(
      strictlyLeft || strictlyRight,
      true,
      `Vertical pipe label straddled pipe centerline: [${placed.box.x1}, ${placed.box.x2}]`
    );
  });

  it('shifts link label away from colliding node label or suppresses cleanly when completely boxed in', () => {
    const pipe = [
      { x: 700, y: 300 },
      { x: 860, y: 300 },
    ];
    // Place J-03 label right above the middle of the pipe -> link label must pick below the pipe
    const nodeLabelBlockingAbove: ObstacleBox = {
      x1: 720,
      y1: 270,
      x2: 830,
      y2: 296,
    };
    const res = placeLinkLabel({
      pts: pipe,
      widthPx: 4,
      textWidth: 64,
      textHeight: 13,
      padX: 5,
      pxPerMm: PX_PER_MM,
      bounds: BOUNDS,
      hardObstacles: [nodeLabelBlockingAbove],
    });
    assert.equal(res.placed, true);
    assert.equal(boxesIntersect(res.box, nodeLabelBlockingAbove, 0), false);
    assert.ok(res.box.y1 > 300, 'Expected link label to flip cleanly below the pipe');

    // Now test a tiny pipe totally boxed in on all sides -> suppresses cleanly rather than overlapping
    const tinyBlockedPipe = [
      { x: 350, y: 300 },
      { x: 382, y: 300 },
    ];
    const giantWall: ObstacleBox = { x1: 260, y1: 220, x2: 470, y2: 380 };
    const suppressed = placeLinkLabel({
      pts: tinyBlockedPipe,
      widthPx: 4,
      textWidth: 64,
      textHeight: 13,
      padX: 5,
      pxPerMm: PX_PER_MM,
      bounds: BOUNDS,
      hardObstacles: [giantWall],
    });
    assert.equal(suppressed.placed, false);
  });

  it('avoids North Arrow and Scale Bar HUD exclusion boxes', () => {
    const hud = computeMapHudExclusionBoxes(
      { x: 10, y: 10, w: 200, h: 140 },
      {
        showNorthArrow: true,
        showScaleBar: true,
        showUtmBadge: true,
        scaleBarMm: 35,
        utmLabelWidthPx: 140,
      },
      PX_PER_MM
    );
    assert.equal(hud.length, 3);
    // Node placed near top-right corner right below North Arrow should avoid the North Arrow box
    const nearNorthArrowX = (10 + 200 - 11.5) * PX_PER_MM;
    const nearNorthArrowY = (10 + 26) * PX_PER_MM;
    const res = placeNodeLabel({
      nodeId: 'J-NA',
      nx: nearNorthArrowX,
      ny: nearNorthArrowY,
      radiusPx: 7,
      textWidth: 80,
      textHeight: 14,
      padX: 5,
      pxPerMm: PX_PER_MM,
      bounds: { x1: 10 * PX_PER_MM, y1: 10 * PX_PER_MM, x2: 210 * PX_PER_MM, y2: 150 * PX_PER_MM },
      hardObstacles: hud,
    });
    assert.equal(res.placed, true);
    for (const h of hud) {
      assert.equal(boxesIntersect(res.box, h, 0), false);
    }
  });
});
