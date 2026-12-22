import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNormalizedBoxFromRect,
  detectBadgeCollisions,
  pickSafeBadgePosition,
  toHelpCalloutSpec,
  toLegacySlideAnnotation,
  validateImageNaturalDimensions,
  validateScreenshotSpec,
} from './helpAnnotationValidation';

test('computeNormalizedBoxFromRect accurately converts DOM rect with controlled padding and clamps within 0..100', () => {
  const box = computeNormalizedBoxFromRect(
    { x: 128, y: 80, width: 256, height: 80 },
    { originX: 0, originY: 0, captureWidth: 1280, captureHeight: 800 },
    0.4
  );

  // Raw: left=10, top=10, width=20, height=10 -> padded by 0.4 on each edge => left=9.6, top=9.6, w=20.8, h=10.8
  assert.equal(box.left, 9.6);
  assert.equal(box.top, 9.6);
  assert.equal(box.width, 20.8);
  assert.equal(box.height, 10.8);

  // Edge clamping near top-right corner
  const edgeBox = computeNormalizedBoxFromRect(
    { x: 1200, y: 0, width: 90, height: 40 },
    { originX: 0, originY: 0, captureWidth: 1280, captureHeight: 800 },
    0.5
  );
  assert.ok(edgeBox.left >= 0 && edgeBox.top >= 0);
  assert.ok(edgeBox.left + edgeBox.width <= 100);
  assert.ok(edgeBox.top + edgeBox.height <= 100);
});

test('validateScreenshotSpec flags out-of-bounds boxes, duplicate IDs, and badge collisions', () => {
  const invalidSpec = validateScreenshotSpec({
    slideId: 'test-invalid',
    naturalWidth: 1280,
    naturalHeight: 800,
    callouts: [
      {
        id: 1,
        label: 'A',
        description: 'Desc A',
        box: { top: 10, left: 10, width: 20, height: 10 },
        badgePosition: 'top-left',
        verified: true,
      },
      {
        id: 1,
        label: 'B',
        description: 'Desc B',
        box: { top: 92, left: 85, width: 20, height: 12 }, // 85+20=105 > 100, 92+12=104 > 100
        badgePosition: 'top-left',
        verified: false,
      },
    ],
  });

  assert.equal(invalidSpec.valid, false);
  assert.equal(invalidSpec.boundsValid, false);
  assert.ok(invalidSpec.issues.some((i) => i.code === 'DUPLICATE_CALLOUT_ID'));
  assert.ok(invalidSpec.issues.some((i) => i.code === 'BOX_OUT_OF_BOUNDS'));
  assert.ok(invalidSpec.issues.some((i) => i.code === 'UNVERIFIED_COORDINATES'));

  const collisionIssues = detectBadgeCollisions([
    {
      id: 1,
      label: 'One',
      description: 'D1',
      box: { top: 5, left: 5, width: 10, height: 4 },
      badgePosition: 'top-left',
      verified: true,
    },
    {
      id: 2,
      label: 'Two',
      description: 'D2',
      box: { top: 5.5, left: 5.6, width: 10, height: 4 },
      badgePosition: 'top-left',
      verified: true,
    },
  ]);
  assert.equal(collisionIssues.length, 1);
  assert.equal(collisionIssues[0].code, 'BADGE_COLLISION');
});

test('validateImageNaturalDimensions detects mismatched dimensions cleanly', () => {
  assert.equal(validateImageNaturalDimensions(1280, 800, 1280, 800), null);
  const mismatch = validateImageNaturalDimensions(1440, 900, 1280, 800);
  assert.ok(mismatch !== null);
  assert.equal(mismatch?.code, 'DIMENSION_MISMATCH');
});

test('legacy annotation conversion round-trips cleanly with safe badge corner selection', () => {
  const callout = toHelpCalloutSpec({
    stepNum: 2,
    xPct: 90,
    yPct: 1.5,
    wPct: 8,
    hPct: 4,
    label: 'Tombol Pojok Kanan Atas',
  });
  assert.equal(callout.id, 2);
  assert.equal(callout.badgePosition, 'bottom-left');
  assert.equal(pickSafeBadgePosition({ top: 1, left: 2, width: 10, height: 5 }), 'bottom-right');

  const legacy = toLegacySlideAnnotation(callout);
  assert.equal(legacy.stepNum, 2);
  assert.equal(legacy.xPct, 90);
  assert.equal(legacy.badgePosition, 'bottom-left');
});
