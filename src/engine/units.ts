import type { ElevationUnit, FlowUnits, LatLngPoint } from './types.ts';

export const FEET_PER_METER = 3.28084;
export const METERS_PER_FOOT = 1 / FEET_PER_METER;

export function metersToFeet(meters: number): number {
  return meters * FEET_PER_METER;
}

export function feetToMeters(feet: number): number {
  return feet / FEET_PER_METER;
}

export function convertLengthValue(
  value: number,
  fromUnit: ElevationUnit,
  toUnit: ElevationUnit
): number {
  if (!Number.isFinite(value)) return 0;
  if (fromUnit === toUnit) return value;
  return fromUnit === 'm' ? metersToFeet(value) : feetToMeters(value);
}

export function formatLengthWithConversion(
  value: number,
  sourceUnit: ElevationUnit,
  displayUnit: ElevationUnit,
  decimals = 2
): {
  primaryVal: number;
  primaryText: string;
  secondaryVal: number;
  secondaryText: string;
  combinedText: string;
} {
  const primaryVal = convertLengthValue(value, sourceUnit, displayUnit);
  const secondaryUnit: ElevationUnit = displayUnit === 'm' ? 'ft' : 'm';
  const secondaryVal = convertLengthValue(value, sourceUnit, secondaryUnit);
  const primaryText = `${primaryVal.toFixed(decimals)} ${displayUnit}`;
  const secondaryText = `${secondaryVal.toFixed(decimals)} ${secondaryUnit}`;
  return {
    primaryVal,
    primaryText,
    secondaryVal,
    secondaryText,
    combinedText: `${primaryText} (${secondaryText})`,
  };
}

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
  CMD: 1 / 86400,
  CFS: 0.028316846592,
  GPM: 0.0000630901964,
  MGD: 0.0438126364,
  IMGD: 4546.09 / 86400,
  AFD: 1233.48183754752 / 86400,
};

export function isSIUnits(units: FlowUnits): boolean {
  return units === 'LPS' || units === 'LPM' || units === 'MLD' || units === 'CMH' || units === 'CMD';
}

export function getUnitConversion(units: FlowUnits, specificGravity = 1.0): UnitConversion {
  const safeUnits: FlowUnits =
    typeof units === 'string' && units in FLOW_TO_M3S ? units : 'LPS';
  const si = isSIUnits(safeUnits);
  const flowToM3s = FLOW_TO_M3S[safeUnits] ?? 0.001;
  const sg = Number.isFinite(specificGravity) && specificGravity > 0 ? specificGravity : 1.0;
  return {
    isSI: si,
    flowToM3s,
    m3sToFlow: 1 / flowToM3s,
    lengthToM: si ? 1 : 0.3048,
    mToLength: si ? 1 : 1 / 0.3048,
    diamToM: si ? 0.001 : 0.0254,
    mToDiam: si ? 1000 : 1 / 0.0254,
    pressurePerM: si ? sg : 1.42233433 * sg,
    unitHeadlossFactor: 1000,
    flowLabel: safeUnits,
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
    const safeA = Math.min(1, Math.max(0, a));
    const c = 2 * Math.atan2(Math.sqrt(safeA), Math.sqrt(1 - safeA));
    total += R * c;
  }
  return Math.max(1, Math.round(total * 10) / 10);
}

export function formatHourLabel(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0) return '00:00';
  const totalMinutes = Math.round(hours * 60);
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
