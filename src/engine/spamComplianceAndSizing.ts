import type {
  HydraulicNetwork,
  NetworkNode,
  PipeLink,
  ReviewIssue,
  SimulationResult,
} from './types';
import { getUnitConversion } from './units';
import {
  getDefaultPipeUnitPricePerM,
  getEffectivePriceDiameters,
  normalizePipeMaterialFamily,
} from './boqEstimator';

export interface SpamAuditCriteria {
  minPressureM: number;
  maxPressureM: number;
  minVelocityMs: number;
  maxVelocityMs: number;
  maxUnitHeadlossMPerKm: number;
  minPipeDiameterMm: number;
  targetVelocityMs: number;
}

export function createDefaultSpamCriteria(): SpamAuditCriteria {
  return {
    minPressureM: 10,
    maxPressureM: 60,
    minVelocityMs: 0.3,
    maxVelocityMs: 2.5,
    maxUnitHeadlossMPerKm: 10,
    minPipeDiameterMm: 50,
    targetVelocityMs: 1.2,
  };
}

export type SpamViolationKind =
  | 'low-pressure'
  | 'high-pressure'
  | 'high-velocity'
  | 'low-velocity'
  | 'high-headloss'
  | 'small-diameter';

export interface SpamComplianceIssue extends ReviewIssue {
  violationKind: SpamViolationKind;
  measuredValue: number;
  thresholdValue: number;
  unit: string;
}

export interface SpamAuditReport {
  hasSimulation: boolean;
  timestepLabel: string;
  complianceScorePct: number;
  checkedNodes: number;
  checkedPipes: number;
  lowPressureIssues: SpamComplianceIssue[];
  highPressureIssues: SpamComplianceIssue[];
  highVelocityIssues: SpamComplianceIssue[];
  lowVelocityIssues: SpamComplianceIssue[];
  highHeadlossIssues: SpamComplianceIssue[];
  smallDiameterIssues: SpamComplianceIssue[];
  allIssues: SpamComplianceIssue[];
}

export type SizingStatus = 'optimal' | 'upsize' | 'downsize' | 'no-flow';

export interface PipeSizingRecommendation {
  pipeId: string;
  fromNode: string;
  toNode: string;
  lengthM: number;
  currentDiameterModel: number;
  currentDiameterMm: number;
  recommendedDiameterModel: number;
  recommendedDiameterMm: number;
  flowM3s: number;
  currentVelocityMs: number;
  estimatedNewVelocityMs: number;
  currentHeadlossMPerKm: number;
  estimatedNewHeadlossMPerKm: number;
  status: SizingStatus;
  deltaCostIdr: number;
  reasonId: string;
  reasonEn: string;
}

export interface PipeAutoSizingReport {
  hasSimulation: boolean;
  timestepLabel: string;
  diameterOptionsMm: number[];
  recommendations: PipeSizingRecommendation[];
  upsizeCount: number;
  downsizeCount: number;
  optimalCount: number;
  noFlowCount: number;
  actionableCount: number;
  totalDeltaCostIdr: number;
}

const HEADLOSS_FACTOR_TOL = 1e-9;

function estimateHazenWilliamsMPerKm(flowM3s: number, diameterMm: number, roughnessHW: number): number {
  const q = Math.abs(flowM3s);
  if (q <= HEADLOSS_FACTOR_TOL) return 0;
  const dM = Math.max(0.01, diameterMm / 1000);
  const c = Math.max(30, Number.isFinite(roughnessHW) && roughnessHW > 20 ? roughnessHW : 130);
  // S (m/m) = 10.67 * Q^1.852 / (C^1.852 * D^4.87)
  const s = (10.67 * Math.pow(q, 1.852)) / (Math.pow(c, 1.852) * Math.pow(dM, 4.87));
  return s * 1000;
}

function velocityFromFlowAndDiamMs(flowM3s: number, diameterMm: number): number {
  const dM = Math.max(0.01, diameterMm / 1000);
  const area = (Math.PI / 4) * dM * dM;
  return Math.abs(flowM3s) / area;
}

/**
 * Evaluates hydraulic simulation outputs against distribution system technical
 * criteria (minimum pressure, velocity, unit headloss, and minimum diameter).
 */
export function runSpamComplianceAudit(
  network: HydraulicNetwork,
  simResult: SimulationResult | null,
  timestepIndex: number,
  criteriaInput?: Partial<SpamAuditCriteria>,
  lang: 'id' | 'en' = 'id'
): SpamAuditReport {
  const criteria: SpamAuditCriteria = { ...createDefaultSpamCriteria(), ...(criteriaInput || {}) };
  const isEn = lang === 'en';
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const isSI = conv.isSI;
  const pressureToM = conv.pressurePerM > 0 ? 1 / conv.pressurePerM : 1;
  const velocityToMs = isSI ? 1 : 0.3048;
  const diamToMm = isSI ? 1 : 25.4;

  const ts = simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0] ?? null;
  const hasSimulation = Boolean(ts);

  const lowPressureIssues: SpamComplianceIssue[] = [];
  const highPressureIssues: SpamComplianceIssue[] = [];
  const highVelocityIssues: SpamComplianceIssue[] = [];
  const lowVelocityIssues: SpamComplianceIssue[] = [];
  const highHeadlossIssues: SpamComplianceIssue[] = [];
  const smallDiameterIssues: SpamComplianceIssue[] = [];

  let checkedNodes = 0;
  let compliantNodes = 0;

  if (ts) {
    for (const node of Object.values(network.nodes) as NetworkNode[]) {
      if (node.type !== 'junction' || node.enabled === false) continue;
      const nr = ts.nodes[node.id];
      if (!nr) continue;
      checkedNodes += 1;
      const pM = nr.pressure * pressureToM;
      let ok = true;

      if (pM < criteria.minPressureM) {
        ok = false;
        lowPressureIssues.push({
          id: `spam-pmin-${node.id}`,
          category: 'attribute',
          violationKind: 'low-pressure',
          severity: pM < 0 ? 'error' : 'warning',
          title: isEn
            ? `Low pressure at ${node.id} (${pM.toFixed(1)} m)`
            : `Tekanan rendah di ${node.id} (${pM.toFixed(1)} m)`,
          detail: isEn
            ? `Below SPAM minimum ${criteria.minPressureM} m. Check pipe diameter, reservoir head, or pump setting.`
            : `Di bawah minimum SPAM ${criteria.minPressureM} m. Periksa diameter pipa, elevasi sumber, atau pompa.`,
          assetKind: 'node',
          assetId: node.id,
          lat: node.lat,
          lng: node.lng,
          measuredValue: Number(pM.toFixed(2)),
          thresholdValue: criteria.minPressureM,
          unit: 'm',
        });
      } else if (pM > criteria.maxPressureM) {
        ok = false;
        highPressureIssues.push({
          id: `spam-pmax-${node.id}`,
          category: 'attribute',
          violationKind: 'high-pressure',
          severity: 'warning',
          title: isEn
            ? `High pressure at ${node.id} (${pM.toFixed(1)} m)`
            : `Tekanan berlebih di ${node.id} (${pM.toFixed(1)} m)`,
          detail: isEn
            ? `Exceeds safe max ${criteria.maxPressureM} m. Consider adding a PRV or zoning DMA.`
            : `Melebihi batas aman ${criteria.maxPressureM} m. Pertimbangkan PRV atau pembagian zona DMA.`,
          assetKind: 'node',
          assetId: node.id,
          lat: node.lat,
          lng: node.lng,
          measuredValue: Number(pM.toFixed(2)),
          thresholdValue: criteria.maxPressureM,
          unit: 'm',
        });
      }

      if (ok) compliantNodes += 1;
    }
  }

  let checkedPipes = 0;
  let compliantPipes = 0;

  for (const link of Object.values(network.links)) {
    if (link.type !== 'pipe' || link.enabled === false) continue;
    const pipe = link as PipeLink;
    checkedPipes += 1;
    const diamMm =
      (Number.isFinite(pipe.diameter) && pipe.diameter > 0 ? pipe.diameter : isSI ? 100 : 100 / 25.4) *
      diamToMm;
    const n1 = network.nodes[pipe.fromNode];
    const n2 = network.nodes[pipe.toNode];
    const midLat = n1 && n2 ? (n1.lat + n2.lat) / 2 : undefined;
    const midLng = n1 && n2 ? (n1.lng + n2.lng) / 2 : undefined;

    let ok = true;

    if (diamMm + 0.1 < criteria.minPipeDiameterMm) {
      ok = false;
      smallDiameterIssues.push({
        id: `spam-dmin-${pipe.id}`,
        category: 'attribute',
        violationKind: 'small-diameter',
        severity: 'warning',
        title: isEn
          ? `Undersized pipe ${pipe.id} (Ø${diamMm.toFixed(0)} mm)`
          : `Diameter pipa ${pipe.id} terlalu kecil (Ø${diamMm.toFixed(0)} mm)`,
        detail: isEn
          ? `Below minimum distribution diameter Ø${criteria.minPipeDiameterMm} mm.`
          : `Di bawah standar minimum diameter distribusi Ø${criteria.minPipeDiameterMm} mm.`,
        assetKind: 'link',
        assetId: pipe.id,
        lat: midLat,
        lng: midLng,
        measuredValue: Number(diamMm.toFixed(1)),
        thresholdValue: criteria.minPipeDiameterMm,
        unit: 'mm',
      });
    }

    if (ts && pipe.status !== 'Closed') {
      const lr = ts.links[pipe.id];
      if (lr && lr.status !== 'Closed' && lr.status !== 'CV-Closed') {
        const velMs = Math.abs(lr.velocity) * velocityToMs;
        // Both m/km (SI) and ft/kft (US) have identical dimensionless ratio x 1000
        const hfMPerKm = Math.abs(lr.unitHeadloss);

        if (velMs > criteria.maxVelocityMs) {
          ok = false;
          highVelocityIssues.push({
            id: `spam-vmax-${pipe.id}`,
            category: 'attribute',
            violationKind: 'high-velocity',
            severity: velMs > criteria.maxVelocityMs * 1.4 ? 'error' : 'warning',
            title: isEn
              ? `High velocity in ${pipe.id} (${velMs.toFixed(2)} m/s)`
              : `Kecepatan tinggi di ${pipe.id} (${velMs.toFixed(2)} m/s)`,
            detail: isEn
              ? `Exceeds ${criteria.maxVelocityMs} m/s limit. Risk of scour/headloss; consider upsizing.`
              : `Melebihi batas ${criteria.maxVelocityMs} m/s. Risiko gerusan & headloss; disarankan perbesar Ø.`,
            assetKind: 'link',
            assetId: pipe.id,
            lat: midLat,
            lng: midLng,
            measuredValue: Number(velMs.toFixed(2)),
            thresholdValue: criteria.maxVelocityMs,
            unit: 'm/s',
          });
        } else if (velMs > 0.005 && velMs < criteria.minVelocityMs) {
          ok = false;
          lowVelocityIssues.push({
            id: `spam-vmin-${pipe.id}`,
            category: 'attribute',
            violationKind: 'low-velocity',
            severity: 'warning',
            title: isEn
              ? `Low velocity in ${pipe.id} (${velMs.toFixed(2)} m/s)`
              : `Kecepatan rendah di ${pipe.id} (${velMs.toFixed(2)} m/s)`,
            detail: isEn
              ? `Below ${criteria.minVelocityMs} m/s self-cleansing target. Risk of sedimentation.`
              : `Di bawah target self-cleansing ${criteria.minVelocityMs} m/s. Risiko pengendapan sedimen.`,
            assetKind: 'link',
            assetId: pipe.id,
            lat: midLat,
            lng: midLng,
            measuredValue: Number(velMs.toFixed(2)),
            thresholdValue: criteria.minVelocityMs,
            unit: 'm/s',
          });
        }

        if (hfMPerKm > criteria.maxUnitHeadlossMPerKm) {
          ok = false;
          highHeadlossIssues.push({
            id: `spam-hf-${pipe.id}`,
            category: 'attribute',
            violationKind: 'high-headloss',
            severity: 'warning',
            title: isEn
              ? `High headloss in ${pipe.id} (${hfMPerKm.toFixed(1)} m/km)`
              : `Headloss tinggi di ${pipe.id} (${hfMPerKm.toFixed(1)} m/km)`,
            detail: isEn
              ? `Exceeds economical slope ${criteria.maxUnitHeadlossMPerKm} m/km.`
              : `Melebihi gradien ekonomis ${criteria.maxUnitHeadlossMPerKm} m/km.`,
            assetKind: 'link',
            assetId: pipe.id,
            lat: midLat,
            lng: midLng,
            measuredValue: Number(hfMPerKm.toFixed(2)),
            thresholdValue: criteria.maxUnitHeadlossMPerKm,
            unit: 'm/km',
          });
        }
      }
    }

    if (ok) compliantPipes += 1;
  }

  const totalChecked = checkedNodes + checkedPipes;
  const totalCompliant = compliantNodes + compliantPipes;
  const complianceScorePct =
    totalChecked > 0 ? Math.round((totalCompliant / totalChecked) * 100) : 100;

  const allIssues = [
    ...lowPressureIssues,
    ...highPressureIssues,
    ...highVelocityIssues,
    ...highHeadlossIssues,
    ...lowVelocityIssues,
    ...smallDiameterIssues,
  ];

  return {
    hasSimulation,
    timestepLabel: ts?.timeLabel ?? '—',
    complianceScorePct,
    checkedNodes,
    checkedPipes,
    lowPressureIssues,
    highPressureIssues,
    highVelocityIssues,
    lowVelocityIssues,
    highHeadlossIssues,
    smallDiameterIssues,
    allIssues,
  };
}

/**
 * Recommends standard SNI nominal pipe diameters (plus any user custom diameters)
 * to meet target velocity, max velocity, and max unit headloss gradient.
 */
export function computePipeAutoSizing(
  network: HydraulicNetwork,
  simResult: SimulationResult | null,
  timestepIndex: number,
  criteriaInput?: Partial<SpamAuditCriteria>,
  customDiametersMm: number[] = [],
  pipePriceOverrides: Record<string, number> = {}
): PipeAutoSizingReport {
  const criteria: SpamAuditCriteria = { ...createDefaultSpamCriteria(), ...(criteriaInput || {}) };
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const isSI = conv.isSI;
  const diamToMm = isSI ? 1 : 25.4;
  const lengthToM = isSI ? 1 : 0.3048;
  const flowToM3s = conv.flowToM3s;
  const velocityToMs = isSI ? 1 : 0.3048;

  const diameterOptionsMm = getEffectivePriceDiameters(
    { customDiametersMm },
    []
  ).filter((d) => d >= Math.min(20, criteria.minPipeDiameterMm));

  const ts = simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0] ?? null;
  const recommendations: PipeSizingRecommendation[] = [];

  let upsizeCount = 0;
  let downsizeCount = 0;
  let optimalCount = 0;
  let noFlowCount = 0;
  let totalDeltaCostIdr = 0;

  for (const link of Object.values(network.links)) {
    if (link.type !== 'pipe' || link.enabled === false) continue;
    const pipe = link as PipeLink;
    const currentDiameterModel = pipe.diameter;
    const currentDiameterMm =
      (Number.isFinite(pipe.diameter) && pipe.diameter > 0 ? pipe.diameter : isSI ? 100 : 100 / 25.4) *
      diamToMm;
    const lengthM = Math.max(0, Number.isFinite(pipe.length) ? pipe.length : 0) * lengthToM;
    const matFamily = normalizePipeMaterialFamily(pipe.material);

    const lr = ts?.links[pipe.id];
    const flowM3s = lr ? Math.abs(lr.flow) * flowToM3s : 0;
    const currentVelocityMs = lr ? Math.abs(lr.velocity) * velocityToMs : 0;
    const currentHeadlossMPerKm = lr ? Math.abs(lr.unitHeadloss) : 0;
    const hwC = network.options.headlossFormula === 'H-W' ? pipe.roughness : 135;

    if (!ts || pipe.status === 'Closed' || !lr || lr.status === 'Closed' || flowM3s < 1e-6) {
      noFlowCount += 1;
      recommendations.push({
        pipeId: pipe.id,
        fromNode: pipe.fromNode,
        toNode: pipe.toNode,
        lengthM,
        currentDiameterModel,
        currentDiameterMm,
        recommendedDiameterModel: currentDiameterModel,
        recommendedDiameterMm: Math.round(currentDiameterMm),
        flowM3s: 0,
        currentVelocityMs: 0,
        estimatedNewVelocityMs: 0,
        currentHeadlossMPerKm: 0,
        estimatedNewHeadlossMPerKm: 0,
        status: 'no-flow',
        deltaCostIdr: 0,
        reasonId: ts ? 'Aliran nol / tertutup' : 'Jalankan simulasi dulu',
        reasonEn: ts ? 'Zero flow / closed' : 'Run simulation first',
      });
      continue;
    }

    // Ideal diameter from target design velocity
    const candidates = diameterOptionsMm.filter((d) => d >= criteria.minPipeDiameterMm);
    const pool = candidates.length > 0 ? candidates : diameterOptionsMm;
    let chosenMm = pool[pool.length - 1];

    for (const d of pool) {
      const v = velocityFromFlowAndDiamMs(flowM3s, d);
      const hf = estimateHazenWilliamsMPerKm(flowM3s, d, hwC);
      if (v <= criteria.maxVelocityMs && hf <= criteria.maxUnitHeadlossMPerKm) {
        chosenMm = d;
        break;
      }
    }

    const estV = velocityFromFlowAndDiamMs(flowM3s, chosenMm);
    const estHf = estimateHazenWilliamsMPerKm(flowM3s, chosenMm, hwC);

    // Keep current diameter if it's already safe & within 12% of chosen nominal size
    const currentIsSafe =
      currentDiameterMm + 0.5 >= criteria.minPipeDiameterMm &&
      currentVelocityMs <= criteria.maxVelocityMs &&
      currentHeadlossMPerKm <= criteria.maxUnitHeadlossMPerKm;

    let status: SizingStatus = 'optimal';
    let reasonId = 'Sudah sesuai kriteria teknis';
    let reasonEn = 'Meets technical criteria';

    if (!currentIsSafe && chosenMm > currentDiameterMm * 1.04) {
      status = 'upsize';
      upsizeCount += 1;
      reasonId =
        currentDiameterMm + 0.5 < criteria.minPipeDiameterMm
          ? `Di bawah Ø min ${criteria.minPipeDiameterMm} mm`
          : currentVelocityMs > criteria.maxVelocityMs
            ? `V tinggi (${currentVelocityMs.toFixed(2)} m/s)`
            : `Headloss tinggi (${currentHeadlossMPerKm.toFixed(1)} m/km)`;
      reasonEn =
        currentDiameterMm + 0.5 < criteria.minPipeDiameterMm
          ? `Below min Ø${criteria.minPipeDiameterMm} mm`
          : currentVelocityMs > criteria.maxVelocityMs
            ? `High velocity (${currentVelocityMs.toFixed(2)} m/s)`
            : `High headloss (${currentHeadlossMPerKm.toFixed(1)} m/km)`;
    } else if (chosenMm < currentDiameterMm * 0.82 && estV <= Math.max(criteria.targetVelocityMs, criteria.maxVelocityMs * 0.75)) {
      status = 'downsize';
      downsizeCount += 1;
      reasonId = `Bisa diperkecil (V ${currentVelocityMs.toFixed(2)} → ${estV.toFixed(2)} m/s)`;
      reasonEn = `Can downsize (V ${currentVelocityMs.toFixed(2)} → ${estV.toFixed(2)} m/s)`;
    } else {
      chosenMm = Math.round(currentDiameterMm);
      optimalCount += 1;
    }

    const oldUnit =
      pipePriceOverrides[`${matFamily}|${Math.round(currentDiameterMm)}`] ??
      getDefaultPipeUnitPricePerM(matFamily, currentDiameterMm);
    const newUnit =
      pipePriceOverrides[`${matFamily}|${chosenMm}`] ??
      getDefaultPipeUnitPricePerM(matFamily, chosenMm);
    const deltaCostIdr = status === 'optimal' ? 0 : Math.round((newUnit - oldUnit) * lengthM);
    totalDeltaCostIdr += deltaCostIdr;

    const recommendedDiameterModel =
      status === 'optimal'
        ? currentDiameterModel
        : isSI
          ? chosenMm
          : Number((chosenMm / 25.4).toFixed(3));

    recommendations.push({
      pipeId: pipe.id,
      fromNode: pipe.fromNode,
      toNode: pipe.toNode,
      lengthM,
      currentDiameterModel,
      currentDiameterMm,
      recommendedDiameterModel,
      recommendedDiameterMm: chosenMm,
      flowM3s,
      currentVelocityMs,
      estimatedNewVelocityMs: status === 'optimal' ? currentVelocityMs : estV,
      currentHeadlossMPerKm,
      estimatedNewHeadlossMPerKm: status === 'optimal' ? currentHeadlossMPerKm : estHf,
      status,
      deltaCostIdr,
      reasonId,
      reasonEn,
    });
  }

  return {
    hasSimulation: Boolean(ts),
    timestepLabel: ts?.timeLabel ?? '—',
    diameterOptionsMm,
    recommendations,
    upsizeCount,
    downsizeCount,
    optimalCount,
    noFlowCount,
    actionableCount: upsizeCount + downsizeCount,
    totalDeltaCostIdr,
  };
}
