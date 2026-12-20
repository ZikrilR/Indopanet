import { LatLngPoint } from './types';
import { ProfileSamplePoint } from './elevationProfile';

export type AppurtenanceKind = 'air-valve' | 'washout' | 'prv';

export interface AppurtenanceRecommendation {
  id: string;
  kind: AppurtenanceKind;
  linkId: string;
  distM: number;
  elevM: number;
  latLng: LatLngPoint;
  prominenceM: number;
  reasonId: string;
  reasonEn: string;
}

export interface AppurtenanceReport {
  items: AppurtenanceRecommendation[];
  airValveCount: number;
  washoutCount: number;
  prvCount: number;
}

export interface AppurtenanceOptions {
  /** Minimum local prominence (m) for interior peak/valley detection. Default 0.4 m. */
  minProminenceM?: number;
  /** Minimum horizontal separation (m) between same-kind markers. Default 30 m. */
  minSpacingM?: number;
  /** Steep drop threshold (negative slope ratio, e.g. 0.06 = 6% grade). */
  minPrvDropM?: number;
  minPrvGrade?: number;
}

/**
 * Pure elevation-profile appurtenance recommender for water transmission/distribution mains:
 * - Local peaks (high points) -> Air Release & Vacuum Valve
 * - Local valleys (low points) -> Washout / Blow-Off Valve
 * - Sustained steep elevation drops -> PRV (Pressure Reducing Valve) candidate
 */
export function detectAppurtenanceRecommendations(
  samples: ProfileSamplePoint[],
  options: AppurtenanceOptions = {}
): AppurtenanceReport {
  if (samples.length < 3) {
    return { items: [], airValveCount: 0, washoutCount: 0, prvCount: 0 };
  }

  const totalDist = Math.max(0.1, samples[samples.length - 1].distM - samples[0].distM);
  const minProm = Math.max(0.15, options.minProminenceM ?? 0.4);
  const minSpacing = Math.max(5, options.minSpacingM ?? Math.min(80, totalDist * 0.12));
  const minPrvDropM = Math.max(4, options.minPrvDropM ?? 8);
  const minPrvGrade = Math.max(0.03, options.minPrvGrade ?? 0.06);

  const windowRadius = Math.max(1, Math.min(4, Math.floor(samples.length / 10)));
  const raw: AppurtenanceRecommendation[] = [];

  const isFarEnough = (distM: number, kind: AppurtenanceKind) =>
    !raw.some((r) => r.kind === kind && Math.abs(r.distM - distM) < minSpacing);

  // Detect interior local maxima (Air Valve) & local minima (Washout)
  for (let i = 1; i < samples.length - 1; i++) {
    const s = samples[i];
    const leftStart = Math.max(0, i - windowRadius);
    const rightEnd = Math.min(samples.length - 1, i + windowRadius);

    let leftMin = s.elevM;
    let rightMin = s.elevM;
    let leftMax = s.elevM;
    let rightMax = s.elevM;
    let isStrictOrLeadMax = true;
    let isStrictOrLeadMin = true;

    for (let j = leftStart; j < i; j++) {
      leftMin = Math.min(leftMin, samples[j].elevM);
      leftMax = Math.max(leftMax, samples[j].elevM);
      if (samples[j].elevM >= s.elevM) isStrictOrLeadMax = false;
      if (samples[j].elevM <= s.elevM) isStrictOrLeadMin = false;
    }
    for (let j = i + 1; j <= rightEnd; j++) {
      rightMin = Math.min(rightMin, samples[j].elevM);
      rightMax = Math.max(rightMax, samples[j].elevM);
      if (samples[j].elevM > s.elevM) isStrictOrLeadMax = false;
      if (samples[j].elevM < s.elevM) isStrictOrLeadMin = false;
    }

    if (isStrictOrLeadMax) {
      const prom = Math.min(s.elevM - leftMin, s.elevM - rightMin);
      if (prom >= minProm && isFarEnough(s.distM, 'air-valve')) {
        raw.push({
          id: `av-${i}`,
          kind: 'air-valve',
          linkId: s.linkId,
          distM: s.distM,
          elevM: s.elevM,
          latLng: s.latLng,
          prominenceM: prom,
          reasonId: `Puncak lokal (+${prom.toFixed(1)} m) — lokasi ideal Air Release & Vacuum Valve.`,
          reasonEn: `Local high point (+${prom.toFixed(1)} m) — ideal location for Air Release & Vacuum Valve.`,
        });
      }
    }

    if (isStrictOrLeadMin) {
      const prom = Math.min(leftMax - s.elevM, rightMax - s.elevM);
      if (prom >= minProm && isFarEnough(s.distM, 'washout')) {
        raw.push({
          id: `wo-${i}`,
          kind: 'washout',
          linkId: s.linkId,
          distM: s.distM,
          elevM: s.elevM,
          latLng: s.latLng,
          prominenceM: prom,
          reasonId: `Lembah lokal (−${prom.toFixed(1)} m) — lokasi ideal Washout / penguras endapan.`,
          reasonEn: `Local low point (−${prom.toFixed(1)} m) — ideal location for Washout / sediment blow-off.`,
        });
      }
    }
  }

  // Fallback for monotonic/gentle slopes with meaningful relief so engineer still gets guidance
  let minIdx = 0;
  let maxIdx = 0;
  for (let i = 1; i < samples.length; i++) {
    if (samples[i].elevM < samples[minIdx].elevM) minIdx = i;
    if (samples[i].elevM > samples[maxIdx].elevM) maxIdx = i;
  }
  const relief = samples[maxIdx].elevM - samples[minIdx].elevM;

  if (!raw.some((r) => r.kind === 'air-valve') && relief >= Math.max(0.8, minProm)) {
    const p = samples[maxIdx];
    raw.push({
      id: `av-max`,
      kind: 'air-valve',
      linkId: p.linkId,
      distM: p.distM,
      elevM: p.elevM,
      latLng: p.latLng,
      prominenceM: relief,
      reasonId: `Titik tertinggi segmen (beda tinggi ${relief.toFixed(1)} m) — rekomendasi Air Valve.`,
      reasonEn: `Highest segment point (${relief.toFixed(1)} m relief) — Air Valve recommended.`,
    });
  }

  if (!raw.some((r) => r.kind === 'washout') && relief >= Math.max(1.0, minProm * 1.5)) {
    const v = samples[minIdx];
    raw.push({
      id: `wo-min`,
      kind: 'washout',
      linkId: v.linkId,
      distM: v.distM,
      elevM: v.elevM,
      latLng: v.latLng,
      prominenceM: relief,
      reasonId: `Titik terendah segmen (beda tinggi ${relief.toFixed(1)} m) — rekomendasi Washout.`,
      reasonEn: `Lowest segment point (${relief.toFixed(1)} m relief) — Washout recommended.`,
    });
  }

  // Detect sustained steep downward elevation drop -> PRV candidate
  let steepestDrop = 0;
  let prvCandidate: { idx: number; dropM: number; grade: number } | null = null;
  for (let i = 0; i < samples.length - 1; i++) {
    const a = samples[i];
    const b = samples[i + 1];
    const dx = Math.max(0.5, b.distM - a.distM);
    const dropM = a.elevM - b.elevM;
    const grade = dropM / dx;
    if (dropM >= minPrvDropM && grade >= minPrvGrade && dropM > steepestDrop) {
      steepestDrop = dropM;
      prvCandidate = { idx: i + 1, dropM, grade };
    }
  }
  if (!prvCandidate && samples[0].elevM - samples[samples.length - 1].elevM >= minPrvDropM * 1.5) {
    const overallDrop = samples[0].elevM - samples[samples.length - 1].elevM;
    const overallGrade = overallDrop / totalDist;
    if (overallGrade >= minPrvGrade) {
      prvCandidate = {
        idx: Math.floor(samples.length * 0.7),
        dropM: overallDrop,
        grade: overallGrade,
      };
    }
  }
  if (prvCandidate) {
    const s = samples[prvCandidate.idx];
    raw.push({
      id: `prv-${prvCandidate.idx}`,
      kind: 'prv',
      linkId: s.linkId,
      distM: s.distM,
      elevM: s.elevM,
      latLng: s.latLng,
      prominenceM: prvCandidate.dropM,
      reasonId: `Turunan tajam (${prvCandidate.dropM.toFixed(1)} m, ${(prvCandidate.grade * 100).toFixed(1)}%) — pertimbangkan PRV.`,
      reasonEn: `Steep drop (${prvCandidate.dropM.toFixed(1)} m, ${(prvCandidate.grade * 100).toFixed(1)}%) — consider PRV.`,
    });
  }

  const items = raw.sort((a, b) => a.distM - b.distM);
  return {
    items,
    airValveCount: items.filter((i) => i.kind === 'air-valve').length,
    washoutCount: items.filter((i) => i.kind === 'washout').length,
    prvCount: items.filter((i) => i.kind === 'prv').length,
  };
}
