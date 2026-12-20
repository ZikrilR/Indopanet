import { HydraulicNetwork, PipeLink, TimestepResult } from './types';
import { getUnitConversion } from './units';

const GRAVITY = 9.80665; // m/s²
const WATER_BULK_MODULUS_PA = 2.15e9; // Pa at ~20°C
const WATER_DENSITY_KG_M3 = 998.2; // kg/m³

/** Typical Young's modulus (Pa) and D/e (diameter / wall thickness) ratio by material. */
const MATERIAL_ELASTIC_PROPS: Record<string, { modulusPa: number; defaultDRatio: number }> = {
  pvc: { modulusPa: 3.0e9, defaultDRatio: 21 },
  upvc: { modulusPa: 3.0e9, defaultDRatio: 21 },
  hdpe: { modulusPa: 1.0e9, defaultDRatio: 17 },
  pe: { modulusPa: 1.0e9, defaultDRatio: 17 },
  'ductile iron': { modulusPa: 170e9, defaultDRatio: 45 },
  di: { modulusPa: 170e9, defaultDRatio: 45 },
  steel: { modulusPa: 200e9, defaultDRatio: 55 },
  gip: { modulusPa: 200e9, defaultDRatio: 40 },
  'cast iron': { modulusPa: 100e9, defaultDRatio: 32 },
  ci: { modulusPa: 100e9, defaultDRatio: 32 },
  'asbestos cement': { modulusPa: 24e9, defaultDRatio: 14 },
  ac: { modulusPa: 24e9, defaultDRatio: 14 },
};

export interface WaterHammerOptions {
  /** Valve closure / pump trip effective time (seconds). */
  closureTimeSec?: number;
  /** Nominal pipe pressure rating PN (bar, e.g., 6, 10, 16, 20). 1 bar ≈ 10.2 m head. */
  pipePnBar?: number;
  /** Optional explicit wave speed override (m/s). */
  waveSpeedOverrideMs?: number;
}

export interface PipeWaterHammerItem {
  linkId: string;
  material: string;
  lengthM: number;
  diameterMm: number;
  velocityMs: number;
  waveSpeedMs: number;
  criticalTimeSec: number;
  closureRegime: 'rapid' | 'gradual';
  surgeHeadM: number;
  steadyPressureM: number;
  peakPressureM: number;
  minPressureM: number;
  pnLimitM: number;
  exceedsPn: boolean;
  cavitationRisk: boolean;
}

export interface WaterHammerReport {
  closureTimeSec: number;
  pipePnBar: number;
  pnLimitM: number;
  totalPathLengthM: number;
  avgWaveSpeedMs: number;
  criticalTimeSec: number;
  maxVelocityMs: number;
  maxSurgeHeadM: number;
  maxPeakPressureM: number;
  minTransientPressureM: number;
  criticalPipeId: string;
  exceedsPnCount: number;
  cavitationRiskCount: number;
  overallStatus: 'aman' | 'waspada' | 'bahaya';
  mitigationAdviceId: string;
  mitigationAdviceEn: string;
  items: PipeWaterHammerItem[];
}

export function getPipeMaterialProps(materialRaw?: string): {
  label: string;
  modulusPa: number;
  defaultDRatio: number;
} {
  const key = (materialRaw || '').trim().toLowerCase();
  const exact = MATERIAL_ELASTIC_PROPS[key];
  if (exact) {
    return { label: materialRaw!.trim(), ...exact };
  }
  for (const [k, props] of Object.entries(MATERIAL_ELASTIC_PROPS)) {
    if (key.includes(k)) {
      return { label: materialRaw!.trim(), ...props };
    }
  }
  // Default conservative assumption: PVC/uPVC distribution main
  return { label: (materialRaw || 'PVC').trim() || 'PVC', ...MATERIAL_ELASTIC_PROPS.pvc };
}

/**
 * Korteweg wave celerity formula (m/s) for an elastic circular pipe filled with water.
 */
export function computeWaveSpeedMs(
  material?: string,
  dOverE?: number
): number {
  const props = getPipeMaterialProps(material);
  const ratio = dOverE && Number.isFinite(dOverE) && dOverE > 2 ? dOverE : props.defaultDRatio;
  const cFluid = Math.sqrt(WATER_BULK_MODULUS_PA / WATER_DENSITY_KG_M3);
  const denom = Math.sqrt(1 + (WATER_BULK_MODULUS_PA / props.modulusPa) * ratio);
  const c = cFluid / denom;
  return Math.max(250, Math.min(1450, c));
}

/**
 * Pure Joukowsky Water Hammer transient screening along a hydraulic path (or all
 * pipes if no path is passed). Handles both SI and US units accurately.
 */
export function computeWaterHammerReport(
  network: HydraulicNetwork,
  timestep: TimestepResult | null | undefined,
  linkIds: string[],
  options: WaterHammerOptions = {}
): WaterHammerReport {
  const closureTimeSec = Math.max(0.2, Math.min(180, options.closureTimeSec ?? 2.0));
  const pipePnBar = Math.max(2, Math.min(40, options.pipePnBar ?? 10));
  const pnLimitM = pipePnBar * 10.197; // 1 bar ≈ 10.197 m water column

  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const lenToM = conv.lengthToM;
  const diamToMm = conv.diamToM * 1000;
  const velToMs = conv.isSI ? 1 : 0.3048;
  const pressureToM = conv.pressurePerM > 0 ? 1 / conv.pressurePerM : 1;

  const targetIds =
    linkIds.length > 0
      ? linkIds
      : Object.keys(network.links);

  const items: PipeWaterHammerItem[] = [];
  let totalPathLengthM = 0;
  let weightedWaveSpeedSum = 0;
  let maxVelocityMs = 0;
  let maxSurgeHeadM = 0;
  let maxPeakPressureM = -Infinity;
  let minTransientPressureM = Infinity;
  let criticalPipeId = '';
  let exceedsPnCount = 0;
  let cavitationRiskCount = 0;

  for (const id of targetIds) {
    const link = network.links[id];
    if (!link || link.type !== 'pipe') continue;
    const pipe: PipeLink = link;

    const lengthM = Math.max(1, pipe.length * lenToM);
    const diameterMm = Math.max(10, pipe.diameter * diamToMm);
    const linkRes = timestep?.links[id];
    const velocityMs = linkRes ? Math.abs(linkRes.velocity) * velToMs : 0;

    const waveSpeedMs =
      options.waveSpeedOverrideMs && Number.isFinite(options.waveSpeedOverrideMs)
        ? Math.max(250, Math.min(1450, options.waveSpeedOverrideMs))
        : computeWaveSpeedMs(pipe.material);

    const criticalTimeSec = (2 * lengthM) / waveSpeedMs;
    const closureRegime: 'rapid' | 'gradual' =
      closureTimeSec <= criticalTimeSec ? 'rapid' : 'gradual';

    // Joukowsky equation: ΔH = (a · Δv) / g, attenuated for gradual closure (Tc / t)
    const fullJoukowskyM = (waveSpeedMs * velocityMs) / GRAVITY;
    const attenuation = closureRegime === 'rapid' ? 1 : criticalTimeSec / closureTimeSec;
    const surgeHeadM = fullJoukowskyM * attenuation;

    const pFrom = (timestep?.nodes[pipe.fromNode]?.pressure ?? 0) * pressureToM;
    const pTo = (timestep?.nodes[pipe.toNode]?.pressure ?? 0) * pressureToM;
    const steadyMaxM = Math.max(pFrom, pTo);
    const steadyMinM = Math.min(pFrom, pTo);

    const peakPressureM = steadyMaxM + surgeHeadM;
    const minPressureM = steadyMinM - surgeHeadM;
    const exceedsPn = peakPressureM > pnLimitM;
    const cavitationRisk = minPressureM < -8.0; // approx. vapor pressure margin

    if (exceedsPn) exceedsPnCount++;
    if (cavitationRisk) cavitationRiskCount++;

    totalPathLengthM += lengthM;
    weightedWaveSpeedSum += waveSpeedMs * lengthM;

    if (velocityMs > maxVelocityMs) maxVelocityMs = velocityMs;
    if (surgeHeadM >= maxSurgeHeadM) {
      maxSurgeHeadM = surgeHeadM;
      criticalPipeId = id;
    }
    if (peakPressureM > maxPeakPressureM) maxPeakPressureM = peakPressureM;
    if (minPressureM < minTransientPressureM) minTransientPressureM = minPressureM;

    items.push({
      linkId: id,
      material: getPipeMaterialProps(pipe.material).label,
      lengthM,
      diameterMm,
      velocityMs,
      waveSpeedMs,
      criticalTimeSec,
      closureRegime,
      surgeHeadM,
      steadyPressureM: steadyMaxM,
      peakPressureM,
      minPressureM,
      pnLimitM,
      exceedsPn,
      cavitationRisk,
    });
  }

  if (items.length === 0) {
    maxPeakPressureM = 0;
    minTransientPressureM = 0;
  }

  const avgWaveSpeedMs =
    totalPathLengthM > 0 ? weightedWaveSpeedSum / totalPathLengthM : 400;
  const criticalTimeSec = totalPathLengthM > 0 ? (2 * totalPathLengthM) / avgWaveSpeedMs : 0;

  let overallStatus: WaterHammerReport['overallStatus'] = 'aman';
  let mitigationAdviceId =
    'Lonjakan tekanan masih dalam batas aman rating PN pipa. Pertahankan penutupan katup bertahap.';
  let mitigationAdviceEn =
    'Surge pressure stays within nominal pipe PN rating. Maintain gradual valve closure.';

  if (exceedsPnCount > 0 || cavitationRiskCount > 0) {
    overallStatus = 'bahaya';
    const recTime = Math.max(criticalTimeSec * 2.5, closureTimeSec * 2).toFixed(1);
    if (exceedsPnCount > 0 && cavitationRiskCount > 0) {
      mitigationAdviceId = `Bahaya lonjakan & kavitasi! Perpanjang waktu tutup katup ≥ ${recTime} dtk, pasang Surge Vessel/Air Chamber & Air Valve vakum, atau naikkan rating PN pipa.`;
      mitigationAdviceEn = `Overpressure & cavitation risk! Extend valve closure ≥ ${recTime} s, install surge vessel & vacuum air valve, or upgrade pipe PN rating.`;
    } else if (exceedsPnCount > 0) {
      mitigationAdviceId = `Melebihi batas PN ${pipePnBar}! Perpanjang penutupan katup ≥ ${recTime} dtk, pasang Surge Relief Valve / PRV, atau naikkan kelas PN pipa.`;
      mitigationAdviceEn = `Exceeds PN ${pipePnBar} limit! Extend closure time ≥ ${recTime} s, add surge relief/PRV, or upgrade pipe PN class.`;
    } else {
      mitigationAdviceId = `Risiko kolom air terputus / kavitasi (P min < -8 m). Pasang Air Release & Vacuum Valve di puncak jalur serta flywheel / surge tank pada pompa.`;
      mitigationAdviceEn = `Water column separation / cavitation risk (P min < -8 m). Install vacuum air valve at high points and surge tank/flywheel at pump.`;
    }
  } else if (maxPeakPressureM > pnLimitM * 0.8 || minTransientPressureM < -2) {
    overallStatus = 'waspada';
    mitigationAdviceId =
      'Margin keamanan tipis (>80% batas PN atau mendekati vakum). Disarankan penutupan katup bertahap & pengecekan titik tinggi.';
    mitigationAdviceEn =
      'Tight safety margin (>80% PN limit or near vacuum). Recommend slow valve closure and high-point air valve check.';
  }

  return {
    closureTimeSec,
    pipePnBar,
    pnLimitM,
    totalPathLengthM,
    avgWaveSpeedMs,
    criticalTimeSec,
    maxVelocityMs,
    maxSurgeHeadM,
    maxPeakPressureM,
    minTransientPressureM,
    criticalPipeId,
    exceedsPnCount,
    cavitationRiskCount,
    overallStatus,
    mitigationAdviceId,
    mitigationAdviceEn,
    items: items.sort((a, b) => b.peakPressureM - a.peakPressureM),
  };
}
