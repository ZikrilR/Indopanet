import { FlowUnits, LatLngPoint } from './types';

export interface UnitConversion {
  isSI: boolean;
  flowToM3s: number; // multiply user flow by this to get m³/s
  m3sToFlow: number; // multiply m³/s by this to get user flow
  lengthToM: number;
  mToLength: number;
  diamToM: number;
  mToDiam: number;
  pressurePerM: number; // multiply meters of head by this to get user pressure (m or psi)
  unitHeadlossFactor: number; // m/m -> m/km (1000) or ft/kft (1000)
  flowLabel: string;
  lengthLabel: string;
  diamLabel: string;
  pressureLabel: string;
  velocityLabel: string;
  headlossLabel: string;
}

const FLOW_TO_M3S: Record<FlowUnits, number> = {
  LPS: 0.001,
  LPM: 0.001 / 60,
  MLD: 1000 / 86400,
  CMH: 1 / 3600,
  CFS: 0.028316846592,
  GPM: 0.0000630901964,
  MGD: 0.0438126364,
};

export function isSIUnits(units: FlowUnits): boolean {
  return units === 'LPS' || units === 'LPM' || units === 'MLD' || units === 'CMH';
}

export function getUnitConversion(units: FlowUnits, specificGravity = 1.0): UnitConversion {
  const si = isSIUnits(units);
  const flowToM3s = FLOW_TO_M3S[units] ?? 0.001;
  return {
    isSI: si,
    flowToM3s,
    m3sToFlow: 1 / flowToM3s,
    lengthToM: si ? 1 : 0.3048,
    mToLength: si ? 1 : 1 / 0.3048,
    diamToM: si ? 0.001 : 0.0254,
    mToDiam: si ? 1000 : 1 / 0.0254,
    pressurePerM: si ? specificGravity : 1.42233433 * specificGravity,
    unitHeadlossFactor: 1000,
    flowLabel: units,
    lengthLabel: si ? 'm' : 'ft',
    diamLabel: si ? 'mm' : 'in',
    pressureLabel: si ? 'm' : 'psi',
    velocityLabel: si ? 'm/s' : 'ft/s',
    headlossLabel: si ? 'm/km' : 'ft/kft',
  };
}

/**
 * Haversine geodesic distance in meters across an ordered list of WGS84 points.
 */
export function calculatePolylineLengthMeters(points: LatLngPoint[]): number {
  if (points.length < 2) return 0;
  const R = 6371000;
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const p1 = points[i];
    const p2 = points[i + 1];
    const lat1 = (p1.lat * Math.PI) / 180;
    const lat2 = (p2.lat * Math.PI) / 180;
    const dLat = ((p2.lat - p1.lat) * Math.PI) / 180;
    const dLng = ((p2.lng - p1.lng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    total += R * c;
  }
  return Math.max(1, Math.round(total * 10) / 10);
}

export function formatHourLabel(hours: number): string {
  const totalMinutes = Math.round(hours * 60);
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
