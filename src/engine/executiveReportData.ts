import {
  BoqReport,
  BoqSettings,
  computeBoqReport,
} from './boqEstimator';
import {
  computePumpEnergyReport,
  PumpEnergyReport,
} from './pumpEnergyReport';
import {
  HydraulicNetwork,
  SimulationDiagnosticItem,
  SimulationResult,
} from './types';
import { detectNaturalUtmZone } from './utmProjection';
import {
  computeIwaWaterBalance,
  IwaBalanceSettings,
  IwaWaterBalanceReport,
} from './waterBalanceIwa';
import {
  computeWaterQualityAudit,
  WaterQualityAuditReport,
} from './waterQualityAudit';

export interface ExecutiveReportOptions {
  lang?: 'id' | 'en';
  boqSettings?: Partial<BoqSettings>;
  iwaSettings?: Partial<IwaBalanceSettings>;
  timestepIndex?: number;
}

export interface ExecutiveExtremeRow {
  id: string;
  label: string;
  value: number;
  unit: string;
}

export interface ExecutiveReportData {
  lang: 'id' | 'en';
  generatedAtIso: string;
  projectName: string;
  description: string;
  utmZoneId: string;
  flowUnits: string;
  headlossFormula: string;
  demandModel: string;
  durationHours: number;
  timestepCount: number;
  activeTimestepLabel: string;
  convergedAllSteps: boolean;
  computeTimeMs: number;
  counts: {
    junctions: number;
    reservoirs: number;
    tanks: number;
    pipes: number;
    pumps: number;
    valves: number;
    customers: number;
    totalPipeLengthM: number;
  };
  hydraulics: {
    minPressure: number;
    minPressureNodeId: string;
    maxPressure: number;
    maxPressureNodeId: string;
    maxVelocity: number;
    maxVelocityLinkId: string;
    totalDemandPeak: number;
    negativePressureCount: number;
  };
  lowestPressureNodes: ExecutiveExtremeRow[];
  highestVelocityLinks: ExecutiveExtremeRow[];
  diagnostics: SimulationDiagnosticItem[];
  warningsCount: number;
  quality: WaterQualityAuditReport;
  iwa: IwaWaterBalanceReport;
  energy: PumpEnergyReport;
  boq: BoqReport;
}

/**
 * Pure data assembler unifying hydraulics, water quality residual audit,
 * IWA/NRW water balance, pump energy, and RAB/BoQ for the integrated Executive PDF report.
 */
export function buildExecutiveReportData(
  network: HydraulicNetwork,
  simResult: SimulationResult,
  options: ExecutiveReportOptions = {}
): ExecutiveReportData {
  const lang: 'id' | 'en' = options.lang === 'en' ? 'en' : 'id';
  const activeNodes = Object.values(network.nodes).filter((n) => n.enabled !== false);
  const activeLinks = Object.values(network.links).filter((l) => l.enabled !== false);

  const junctions = activeNodes.filter((n) => n.type === 'junction');
  const reservoirs = activeNodes.filter((n) => n.type === 'reservoir');
  const tanks = activeNodes.filter((n) => n.type === 'tank');
  const pipes = activeLinks.filter((l) => l.type === 'pipe');
  const pumps = activeLinks.filter((l) => l.type === 'pump');
  const valves = activeLinks.filter((l) => l.type === 'valve');

  let utmZoneId = network.coordinateBounds?.preferredUtmZone || '';
  if (!utmZoneId || utmZoneId === 'auto') {
    if (activeNodes.length > 0) {
      const avgLat = activeNodes.reduce((s, n) => s + n.lat, 0) / activeNodes.length;
      const avgLng = activeNodes.reduce((s, n) => s + n.lng, 0) / activeNodes.length;
      utmZoneId = detectNaturalUtmZone(avgLat, avgLng).id;
    } else {
      utmZoneId = '48S';
    }
  }

  const tsCount = simResult.timesteps.length;
  const clampedIdx =
    tsCount > 0
      ? Math.max(0, Math.min(tsCount - 1, options.timestepIndex ?? 0))
      : 0;
  const activeTs = tsCount > 0 ? simResult.timesteps[clampedIdx] : null;
  const isSI = !['CFS', 'GPM', 'MGD', 'IMGD', 'AFD'].includes(network.options.flowUnits);
  const pUnit = isSI ? 'm' : 'psi';
  const vUnit = isSI ? 'm/s' : 'ft/s';

  const lowestPressureNodes: ExecutiveExtremeRow[] = activeTs
    ? junctions
        .map((j) => ({
          id: j.id,
          label: j.tag || j.description || '-',
          value: activeTs.nodes[j.id]?.pressure ?? 0,
          unit: pUnit,
        }))
        .sort((a, b) => a.value - b.value)
        .slice(0, 5)
    : [];

  const highestVelocityLinks: ExecutiveExtremeRow[] = activeTs
    ? pipes
        .map((p) => ({
          id: p.id,
          label: `DN${Math.round(p.diameter)} · ${Math.round(p.length)}m`,
          value: Math.abs(activeTs.links[p.id]?.velocity ?? 0),
          unit: vUnit,
        }))
        .sort((a, b) => b.value - a.value)
        .slice(0, 5)
    : [];

  const boq = computeBoqReport(network, { settings: options.boqSettings });
  const iwa = computeIwaWaterBalance(network, simResult, options.iwaSettings);
  const energy = computePumpEnergyReport(network, simResult);
  const quality = computeWaterQualityAudit(network, simResult);

  return {
    lang,
    generatedAtIso: new Date().toISOString(),
    projectName: network.name || 'Indopanet Project',
    description: network.description || '',
    utmZoneId,
    flowUnits: network.options.flowUnits || 'LPS',
    headlossFormula: network.options.headlossFormula || 'H-W',
    demandModel: network.options.demandModel || 'DDA',
    durationHours: network.options.durationHours || 0,
    timestepCount: tsCount,
    activeTimestepLabel: activeTs?.timeLabel || '00:00',
    convergedAllSteps: simResult.summary.convergedAllSteps,
    computeTimeMs: simResult.computeTimeMs,
    counts: {
      junctions: junctions.length,
      reservoirs: reservoirs.length,
      tanks: tanks.length,
      pipes: pipes.length,
      pumps: pumps.length,
      valves: valves.length,
      customers: Object.keys(network.customerPoints || {}).length,
      totalPipeLengthM: boq.totalPipeLengthM,
    },
    hydraulics: {
      minPressure: simResult.summary.minPressure,
      minPressureNodeId: simResult.summary.minPressureNodeId,
      maxPressure: simResult.summary.maxPressure,
      maxPressureNodeId: simResult.summary.maxPressureNodeId,
      maxVelocity: simResult.summary.maxVelocity,
      maxVelocityLinkId: simResult.summary.maxVelocityLinkId,
      totalDemandPeak: simResult.summary.totalDemandPeak,
      negativePressureCount: simResult.summary.negativePressureNodes.length,
    },
    lowestPressureNodes,
    highestVelocityLinks,
    diagnostics: (simResult.diagnostics || []).slice(0, 6),
    warningsCount: simResult.warnings.length,
    quality,
    iwa,
    energy,
    boq,
  };
}
