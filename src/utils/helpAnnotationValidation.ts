import type {
  HelpAnnotatedScreenshotSpec,
  HelpBadgePosition,
  HelpCalloutSpec,
  HelpNormalizedBox,
  HelpSlideAnnotation,
} from '../data/helpIndopanetTypes';

export interface DomRectLike {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CaptureOriginBounds {
  originX: number;
  originY: number;
  captureWidth: number;
  captureHeight: number;
}

export interface CalloutValidationIssue {
  code:
    | 'INVALID_DIMENSIONS'
    | 'DIMENSION_MISMATCH'
    | 'DUPLICATE_CALLOUT_ID'
    | 'INVALID_CALLOUT_ID'
    | 'BOX_OUT_OF_BOUNDS'
    | 'BOX_TOO_SMALL'
    | 'BADGE_COLLISION'
    | 'UNVERIFIED_COORDINATES';
  severity: 'error' | 'warning';
  calloutId?: number;
  message: string;
}

export interface ScreenshotValidationResult {
  valid: boolean;
  boundsValid: boolean;
  issues: CalloutValidationIssue[];
}

export function clampPct(value: number, min = 0, max = 100): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

export function roundPct(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Mengonversi getBoundingClientRect() elemen target DOM menjadi kotak persentase
 * ternormalisasi (0–100) terhadap captureWidth × captureHeight dengan padding tipis terkontrol.
 */
export function computeNormalizedBoxFromRect(
  targetRect: DomRectLike,
  capture: CaptureOriginBounds,
  padPct = 0.4
): HelpNormalizedBox {
  const safeW = Math.max(1, capture.captureWidth);
  const safeH = Math.max(1, capture.captureHeight);
  const clampedPad = clampPct(padPct, 0, 1.5);

  const rawLeft = ((targetRect.x - capture.originX) / safeW) * 100 - clampedPad;
  const rawTop = ((targetRect.y - capture.originY) / safeH) * 100 - clampedPad;
  const rawRight = ((targetRect.x - capture.originX + targetRect.width) / safeW) * 100 + clampedPad;
  const rawBottom = ((targetRect.y - capture.originY + targetRect.height) / safeH) * 100 + clampedPad;

  const left = roundPct(clampPct(rawLeft, 0, 99.5));
  const top = roundPct(clampPct(rawTop, 0, 99.5));
  const right = roundPct(clampPct(rawRight, left + 0.5, 100));
  const bottom = roundPct(clampPct(rawBottom, top + 0.5, 100));

  return {
    top,
    left,
    width: roundPct(Math.max(0.5, Math.min(100 - left, right - left))),
    height: roundPct(Math.max(0.5, Math.min(100 - top, bottom - top))),
  };
}

export function pickSafeBadgePosition(
  box: HelpNormalizedBox,
  preferred?: HelpBadgePosition
): HelpBadgePosition {
  if (preferred) return preferred;
  const nearTop = box.top < 5;
  const nearRight = box.left + box.width > 94;
  if (nearTop) {
    return nearRight ? 'bottom-left' : 'bottom-right';
  }
  return nearRight ? 'top-left' : 'top-left';
}

export function toHelpCalloutSpec(
  ann: HelpSlideAnnotation,
  fallbackVerified = false
): HelpCalloutSpec {
  const box: HelpNormalizedBox = ann.box ?? {
    top: ann.yPct,
    left: ann.xPct,
    width: ann.wPct,
    height: ann.hPct,
  };
  const id = ann.id ?? ann.stepNum;
  return {
    id,
    label: ann.label,
    description: ann.description ?? ann.label,
    box,
    badgePosition: pickSafeBadgePosition(box, ann.badgePosition),
    arrowFrom: ann.arrowFrom,
    verified: ann.verified ?? fallbackVerified,
  };
}

export function toLegacySlideAnnotation(callout: HelpCalloutSpec): HelpSlideAnnotation {
  return {
    id: callout.id,
    stepNum: callout.id,
    xPct: callout.box.left,
    yPct: callout.box.top,
    wPct: callout.box.width,
    hPct: callout.box.height,
    box: { ...callout.box },
    label: callout.label,
    description: callout.description,
    badgePosition: callout.badgePosition,
    arrowFrom: callout.arrowFrom,
    verified: callout.verified,
  };
}

export function getBadgeAnchorPointPct(
  box: HelpNormalizedBox,
  position: HelpBadgePosition
): { xPct: number; yPct: number } {
  const xPct = position.endsWith('right') ? box.left + box.width : box.left;
  const yPct = position.startsWith('bottom') ? box.top + box.height : box.top;
  return {
    xPct: clampPct(xPct, 0, 100),
    yPct: clampPct(yPct, 0, 100),
  };
}

export function validateCalloutBounds(callout: HelpCalloutSpec): CalloutValidationIssue[] {
  const issues: CalloutValidationIssue[] = [];
  const { box } = callout;

  if (!Number.isInteger(callout.id) || callout.id < 1) {
    issues.push({
      code: 'INVALID_CALLOUT_ID',
      severity: 'error',
      calloutId: callout.id,
      message: `Callout id harus bilangan bulat >= 1 (diterima: ${callout.id}).`,
    });
  }

  const hasInvalidNumber =
    !Number.isFinite(box.left) ||
    !Number.isFinite(box.top) ||
    !Number.isFinite(box.width) ||
    !Number.isFinite(box.height);

  if (
    hasInvalidNumber ||
    box.left < 0 ||
    box.top < 0 ||
    box.width <= 0 ||
    box.height <= 0 ||
    box.left + box.width > 100.01 ||
    box.top + box.height > 100.01
  ) {
    issues.push({
      code: 'BOX_OUT_OF_BOUNDS',
      severity: 'error',
      calloutId: callout.id,
      message: `Callout #${callout.id} (${callout.label}) keluar batas 0–100%: top=${box.top}, left=${box.left}, w=${box.width}, h=${box.height}.`,
    });
  } else if (box.width < 0.5 || box.height < 0.5) {
    issues.push({
      code: 'BOX_TOO_SMALL',
      severity: 'warning',
      calloutId: callout.id,
      message: `Callout #${callout.id} sangat kecil (<0.5%): w=${box.width}%, h=${box.height}%.`,
    });
  }

  if (!callout.verified) {
    issues.push({
      code: 'UNVERIFIED_COORDINATES',
      severity: 'warning',
      calloutId: callout.id,
      message: `Callout #${callout.id} belum terverifikasi DOM langsung (verified: false).`,
    });
  }

  return issues;
}

export function detectBadgeCollisions(
  callouts: HelpCalloutSpec[],
  minCenterDistancePct = 2.0
): CalloutValidationIssue[] {
  const issues: CalloutValidationIssue[] = [];
  for (let i = 0; i < callouts.length; i++) {
    const a = callouts[i];
    const pa = getBadgeAnchorPointPct(a.box, a.badgePosition);
    for (let j = i + 1; j < callouts.length; j++) {
      const b = callouts[j];
      const pb = getBadgeAnchorPointPct(b.box, b.badgePosition);
      const dist = Math.hypot(pa.xPct - pb.xPct, pa.yPct - pb.yPct);
      if (dist < minCenterDistancePct) {
        issues.push({
          code: 'BADGE_COLLISION',
          severity: 'warning',
          calloutId: b.id,
          message: `Badge #${a.id} (${a.badgePosition}) dan #${b.id} (${b.badgePosition}) terlalu berdekatan (${dist.toFixed(2)}%).`,
        });
      }
    }
  }
  return issues;
}

export function validateImageNaturalDimensions(
  loadedWidth: number,
  loadedHeight: number,
  expectedWidth: number,
  expectedHeight: number
): CalloutValidationIssue | null {
  if (
    !Number.isFinite(loadedWidth) ||
    !Number.isFinite(loadedHeight) ||
    loadedWidth <= 0 ||
    loadedHeight <= 0
  ) {
    return {
      code: 'INVALID_DIMENSIONS',
      severity: 'error',
      message: `Dimensi gambar termuat tidak valid (${loadedWidth}x${loadedHeight}).`,
    };
  }
  if (
    Math.abs(loadedWidth - expectedWidth) > 2 ||
    Math.abs(loadedHeight - expectedHeight) > 2
  ) {
    return {
      code: 'DIMENSION_MISMATCH',
      severity: 'warning',
      message: `Dimensi natural gambar (${loadedWidth}×${loadedHeight}) berbeda dengan metadata (${expectedWidth}×${expectedHeight}).`,
    };
  }
  return null;
}

export function validateScreenshotSpec(
  spec: Pick<
    HelpAnnotatedScreenshotSpec,
    'slideId' | 'naturalWidth' | 'naturalHeight' | 'callouts'
  >
): ScreenshotValidationResult {
  const issues: CalloutValidationIssue[] = [];

  if (
    !Number.isFinite(spec.naturalWidth) ||
    !Number.isFinite(spec.naturalHeight) ||
    spec.naturalWidth <= 0 ||
    spec.naturalHeight <= 0
  ) {
    issues.push({
      code: 'INVALID_DIMENSIONS',
      severity: 'error',
      message: `Slide ${spec.slideId} memiliki dimensi metadata tidak valid: ${spec.naturalWidth}×${spec.naturalHeight}.`,
    });
  }

  const seenIds = new Set<number>();
  for (const callout of spec.callouts) {
    if (seenIds.has(callout.id)) {
      issues.push({
        code: 'DUPLICATE_CALLOUT_ID',
        severity: 'error',
        calloutId: callout.id,
        message: `Slide ${spec.slideId} memiliki nomor callout duplikat #${callout.id}.`,
      });
    }
    seenIds.add(callout.id);
    issues.push(...validateCalloutBounds(callout));
  }

  issues.push(...detectBadgeCollisions(spec.callouts));

  const hasError = issues.some((i) => i.severity === 'error');
  const boundsError = issues.some(
    (i) => i.code === 'BOX_OUT_OF_BOUNDS' || i.code === 'DUPLICATE_CALLOUT_ID' || i.code === 'INVALID_DIMENSIONS'
  );

  return {
    valid: !hasError,
    boundsValid: !boundsError,
    issues,
  };
}
