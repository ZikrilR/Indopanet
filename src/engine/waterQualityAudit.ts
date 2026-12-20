import {
  ChemicalSourceConfig,
  ChemicalSourceType,
  HydraulicNetwork,
  NetworkNode,
  PipeLink,
  SimulationOptions,
  SimulationResult,
  TankNode,
} from './types';

export type ChlorineStatus = 'aman' | 'kurang' | 'lebih' | 'nonaktif';

export type WaterAgeRisk = 'segar' | 'perhatian' | 'stagnan';

export interface WaterQualityAuditSettings {
  /** Minimum allowable free chlorine residual (default: 0.2 mg/L). */
  minResidualMgL: number;
  /** Maximum allowable free chlorine residual (default: 0.5 mg/L). */
  maxResidualMgL: number;
  /** Water age warning threshold in hours (for AGE mode). */
  ageWarningHours: number;
  /** Water age stagnation risk threshold in hours (for AGE mode). */
  ageHighHours: number;
}

export function createDefaultWaterQualityAuditSettings(): WaterQualityAuditSettings {
  return {
    minResidualMgL: 0.2,
    maxResidualMgL: 0.5,
    ageWarningHours: 24,
    ageHighHours: 48,
  };
}

export interface BoosterSourceItem {
  nodeId: string;
  nodeType: NetworkNode['type'];
  sourceType: ChemicalSourceType;
  strength: number;
  patternId?: string;
  initQuality: number | null;
  zone: string;
  description: string;
}

export interface JunctionQualityAuditRow {
  nodeId: string;
  zone: string;
  description: string;
  hasBooster: boolean;
  boosterType?: ChemicalSourceType;
  boosterStrength?: number;
  /** Minimum residual chlorine in mg/L across EPS timesteps (CHEMICAL mode). */
  minMgL: number;
  /** Average residual chlorine in mg/L across EPS timesteps (CHEMICAL mode). */
  avgMgL: number;
  /** Maximum residual chlorine in mg/L across EPS timesteps (CHEMICAL mode). */
  maxMgL: number;
  /** Final timestep value (mg/L for CHEMICAL, hours for AGE, % for TRACE). */
  finalValue: number;
  /** Hours (timesteps) where residual < minResidualMgL. */
  lowSteps: number;
  /** Hours (timesteps) where residual > maxResidualMgL. */
  highSteps: number;
  /** Total timesteps evaluated. */
  totalSteps: number;
  /** Minimum/average/maximum raw water quality value (hours in AGE, % in TRACE). */
  minRaw: number;
  avgRaw: number;
  maxRaw: number;
  /** Compliance status against configured residual chlorine range (CHEMICAL mode). */
  status: ChlorineStatus;
  /** Stagnation risk classification (AGE mode). */
  ageRisk: WaterAgeRisk;
}

export interface TankQualityAuditRow {
  nodeId: string;
  zone: string;
  mixingModel: NonNullable<TankNode['mixingModel']>;
  mixingFraction: number | null;
  tankKBulk: number | null;
  minMgL: number;
  avgMgL: number;
  maxMgL: number;
  minRaw: number;
  avgRaw: number;
  maxRaw: number;
  status: ChlorineStatus;
}

export interface ZoneQualityBreakdown {
  zone: string;
  junctionCount: number;
  compliantCount: number;
  lowCount: number;
  highCount: number;
  compliancePct: number;
  minResidualMgL: number;
  avgResidualMgL: number;
  maxResidualMgL: number;
  worstNodeId: string | null;
}

export interface BoosterRecommendation {
  nodeId: string;
  zone: string;
  suggestedType: ChemicalSourceType;
  suggestedDoseMgL: number;
  currentMinMgL: number;
  reasonId: string;
  reasonEn: string;
  priority: 'tinggi' | 'sedang';
}

export interface ReactionCoeffSummary {
  defaultBulkCoeff: number;
  defaultWallCoeff: number;
  bulkOrder: number;
  wallOrder: number;
  tankOrder: number;
  limitingPotential: number;
  roughnessCorrelation: number;
  pipesWithCustomKb: number;
  pipesWithCustomKw: number;
  totalPipes: number;
  tanksWithCustomKb: number;
  tanksWithCustomMixing: number;
  totalTanks: number;
}

export interface WaterQualityAuditReport {
  qualityType: SimulationOptions['qualityType'];
  chemicalName: string;
  massUnits: 'mg/L' | 'ug/L';
  timestepCount: number;
  durationHours: number;
  settings: WaterQualityAuditSettings;
  reactions: ReactionCoeffSummary;
  boosters: BoosterSourceItem[];
  junctions: JunctionQualityAuditRow[];
  tanks: TankQualityAuditRow[];
  zoneBreakdown: ZoneQualityBreakdown[];
  recommendations: BoosterRecommendation[];
  /** KPI aggregates */
  junctionCount: number;
  compliantCount: number;
  lowCount: number;
  highCount: number;
  nodeCompliancePct: number;
  timestepCompliancePct: number;
  globalMinMgL: number;
  globalAvgMgL: number;
  globalMaxMgL: number;
  globalMaxRaw: number;
  globalAvgRaw: number;
  maxAgeRiskCount: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function safeZone(node: NetworkNode): string {
  const tag = (node.tag || '').trim();
  return tag.length > 0 ? tag : 'Umum';
}

function toMgL(rawValue: number, massUnits: 'mg/L' | 'ug/L'): number {
  if (!Number.isFinite(rawValue)) return 0;
  return massUnits === 'ug/L' ? rawValue / 1000 : rawValue;
}

function classifyChlorine(
  minMgL: number,
  maxMgL: number,
  settings: WaterQualityAuditSettings
): ChlorineStatus {
  if (minMgL < settings.minResidualMgL) return 'kurang';
  if (maxMgL > settings.maxResidualMgL) return 'lebih';
  return 'aman';
}

function classifyAgeRisk(
  maxAgeHours: number,
  settings: WaterQualityAuditSettings
): WaterAgeRisk {
  if (maxAgeHours >= settings.ageHighHours) return 'stagnan';
  if (maxAgeHours >= settings.ageWarningHours) return 'perhatian';
  return 'segar';
}

export function computeWaterQualityAudit(
  network: HydraulicNetwork,
  simResult: SimulationResult,
  customSettings?: Partial<WaterQualityAuditSettings>
): WaterQualityAuditReport {
  const defaults = createDefaultWaterQualityAuditSettings();
  const settings: WaterQualityAuditSettings = {
    minResidualMgL:
      typeof customSettings?.minResidualMgL === 'number' && Number.isFinite(customSettings.minResidualMgL)
        ? Math.max(0, customSettings.minResidualMgL)
        : defaults.minResidualMgL,
    maxResidualMgL:
      typeof customSettings?.maxResidualMgL === 'number' && Number.isFinite(customSettings.maxResidualMgL)
        ? Math.max(0.05, customSettings.maxResidualMgL)
        : defaults.maxResidualMgL,
    ageWarningHours:
      typeof customSettings?.ageWarningHours === 'number' && Number.isFinite(customSettings.ageWarningHours)
        ? Math.max(1, customSettings.ageWarningHours)
        : defaults.ageWarningHours,
    ageHighHours:
      typeof customSettings?.ageHighHours === 'number' && Number.isFinite(customSettings.ageHighHours)
        ? Math.max(1, customSettings.ageHighHours)
        : defaults.ageHighHours,
  };
  if (settings.maxResidualMgL < settings.minResidualMgL) {
    settings.maxResidualMgL = settings.minResidualMgL;
  }

  const qualityType = network.options.qualityType || 'NONE';
  const chemicalName = network.options.chemicalName || 'Chlorine';
  const massUnits: 'mg/L' | 'ug/L' = network.options.massUnits === 'ug/L' ? 'ug/L' : 'mg/L';
  const isChemical = qualityType === 'CHEMICAL';
  const isAge = qualityType === 'AGE';

  const activeNodes = Object.values(network.nodes).filter((n) => n.enabled !== false);
  const activePipes = Object.values(network.links).filter(
    (l): l is PipeLink => l.enabled !== false && l.type === 'pipe'
  );
  const activeTanks = activeNodes.filter((n): n is TankNode => n.type === 'tank');

  const reactions: ReactionCoeffSummary = {
    defaultBulkCoeff: Number.isFinite(network.options.defaultBulkCoeff)
      ? network.options.defaultBulkCoeff
      : -0.5,
    defaultWallCoeff: Number.isFinite(network.options.defaultWallCoeff)
      ? network.options.defaultWallCoeff
      : -0.1,
    bulkOrder: Number.isFinite(network.options.bulkOrder) ? Number(network.options.bulkOrder) : 1,
    wallOrder: Number.isFinite(network.options.wallOrder) ? Number(network.options.wallOrder) : 1,
    tankOrder: Number.isFinite(network.options.tankOrder) ? Number(network.options.tankOrder) : 1,
    limitingPotential: Number.isFinite(network.options.limitingPotential)
      ? Number(network.options.limitingPotential)
      : 0,
    roughnessCorrelation: Number.isFinite(network.options.roughnessCorrelation)
      ? Number(network.options.roughnessCorrelation)
      : 0,
    pipesWithCustomKb: activePipes.filter((p) => typeof p.bulkCoeff === 'number').length,
    pipesWithCustomKw: activePipes.filter((p) => typeof p.wallCoeff === 'number').length,
    totalPipes: activePipes.length,
    tanksWithCustomKb: activeTanks.filter((t) => typeof t.tankKBulk === 'number').length,
    tanksWithCustomMixing: activeTanks.filter((t) => t.mixingModel && t.mixingModel !== 'MIXED').length,
    totalTanks: activeTanks.length,
  };

  const boosters: BoosterSourceItem[] = activeNodes
    .filter((n) => n.chemicalSource && n.chemicalSource.strength > 0)
    .map((n) => ({
      nodeId: n.id,
      nodeType: n.type,
      sourceType: n.chemicalSource!.type,
      strength: n.chemicalSource!.strength,
      patternId: n.chemicalSource!.patternId,
      initQuality: typeof n.initQuality === 'number' ? n.initQuality : null,
      zone: safeZone(n),
      description: n.description || '',
    }))
    .sort((a, b) => a.nodeId.localeCompare(b.nodeId));

  const timesteps = simResult.timesteps || [];
  const timestepCount = timesteps.length;
  const durationHours =
    timestepCount >= 2
      ? Math.max(0, timesteps[timestepCount - 1].timeHours - timesteps[0].timeHours)
      : network.options.durationHours || 0;

  let totalCompliantSteps = 0;
  let totalEvalSteps = 0;
  let globalMinMgL = Number.POSITIVE_INFINITY;
  let globalMaxMgL = 0;
  let globalSumMgL = 0;
  let globalMaxRaw = 0;
  let globalSumRaw = 0;
  let globalRawSamples = 0;

  const junctions: JunctionQualityAuditRow[] = activeNodes
    .filter((n) => n.type === 'junction')
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((node) => {
      let minRaw = Number.POSITIVE_INFINITY;
      let maxRaw = Number.NEGATIVE_INFINITY;
      let sumRaw = 0;
      let count = 0;
      let lowSteps = 0;
      let highSteps = 0;
      let finalRaw = 0;

      for (const ts of timesteps) {
        const nr = ts.nodes[node.id];
        if (!nr) continue;
        const raw = isAge ? nr.waterAge : nr.quality;
        if (!Number.isFinite(raw)) continue;
        count++;
        sumRaw += raw;
        finalRaw = raw;
        if (raw < minRaw) minRaw = raw;
        if (raw > maxRaw) maxRaw = raw;
        if (isChemical) {
          const mgL = toMgL(raw, massUnits);
          totalEvalSteps++;
          if (mgL < settings.minResidualMgL) {
            lowSteps++;
          } else if (mgL > settings.maxResidualMgL) {
            highSteps++;
          } else {
            totalCompliantSteps++;
          }
        }
      }

      if (count === 0) {
        minRaw = 0;
        maxRaw = 0;
      }
      const avgRaw = count > 0 ? sumRaw / count : 0;
      const minMgL = isChemical ? toMgL(minRaw, massUnits) : 0;
      const avgMgL = isChemical ? toMgL(avgRaw, massUnits) : 0;
      const maxMgL = isChemical ? toMgL(maxRaw, massUnits) : 0;

      if (count > 0) {
        globalRawSamples += count;
        globalSumRaw += sumRaw;
        if (maxRaw > globalMaxRaw) globalMaxRaw = maxRaw;
        if (isChemical) {
          if (minMgL < globalMinMgL) globalMinMgL = minMgL;
          if (maxMgL > globalMaxMgL) globalMaxMgL = maxMgL;
          globalSumMgL += avgMgL;
        }
      }

      const status: ChlorineStatus = isChemical
        ? count > 0
          ? classifyChlorine(minMgL, maxMgL, settings)
          : 'nonaktif'
        : 'nonaktif';

      const ageRisk: WaterAgeRisk = isAge
        ? classifyAgeRisk(maxRaw, settings)
        : 'segar';

      return {
        nodeId: node.id,
        zone: safeZone(node),
        description: node.description || '',
        hasBooster: Boolean(node.chemicalSource && node.chemicalSource.strength > 0),
        boosterType: node.chemicalSource?.type,
        boosterStrength: node.chemicalSource?.strength,
        minMgL,
        avgMgL,
        maxMgL,
        finalValue: isChemical ? toMgL(finalRaw, massUnits) : finalRaw,
        lowSteps,
        highSteps,
        totalSteps: count,
        minRaw,
        avgRaw,
        maxRaw,
        status,
        ageRisk,
      };
    });

  const tanks: TankQualityAuditRow[] = activeTanks
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((tank) => {
      let minRaw = Number.POSITIVE_INFINITY;
      let maxRaw = Number.NEGATIVE_INFINITY;
      let sumRaw = 0;
      let count = 0;
      for (const ts of timesteps) {
        const nr = ts.nodes[tank.id];
        if (!nr) continue;
        const raw = isAge ? nr.waterAge : nr.quality;
        if (!Number.isFinite(raw)) continue;
        count++;
        sumRaw += raw;
        if (raw < minRaw) minRaw = raw;
        if (raw > maxRaw) maxRaw = raw;
      }
      if (count === 0) {
        minRaw = 0;
        maxRaw = 0;
      }
      const avgRaw = count > 0 ? sumRaw / count : 0;
      const minMgL = isChemical ? toMgL(minRaw, massUnits) : 0;
      const avgMgL = isChemical ? toMgL(avgRaw, massUnits) : 0;
      const maxMgL = isChemical ? toMgL(maxRaw, massUnits) : 0;
      return {
        nodeId: tank.id,
        zone: safeZone(tank),
        mixingModel: tank.mixingModel || 'MIXED',
        mixingFraction: typeof tank.mixingFraction === 'number' ? tank.mixingFraction : null,
        tankKBulk: typeof tank.tankKBulk === 'number' ? tank.tankKBulk : null,
        minMgL,
        avgMgL,
        maxMgL,
        minRaw,
        avgRaw,
        maxRaw,
        status: isChemical && count > 0 ? classifyChlorine(minMgL, maxMgL, settings) : 'nonaktif',
      };
    });

  const compliantCount = isChemical
    ? junctions.filter((j) => j.status === 'aman').length
    : 0;
  const lowCount = isChemical
    ? junctions.filter((j) => j.status === 'kurang').length
    : 0;
  const highCount = isChemical
    ? junctions.filter((j) => j.status === 'lebih').length
    : 0;
  const junctionCount = junctions.length;
  const nodeCompliancePct =
    isChemical && junctionCount > 0 ? (compliantCount / junctionCount) * 100 : 0;
  const timestepCompliancePct =
    isChemical && totalEvalSteps > 0 ? (totalCompliantSteps / totalEvalSteps) * 100 : 0;
  const maxAgeRiskCount = isAge
    ? junctions.filter((j) => j.ageRisk === 'stagnan').length
    : 0;

  if (!Number.isFinite(globalMinMgL)) globalMinMgL = 0;
  const globalAvgMgL =
    isChemical && junctionCount > 0 ? globalSumMgL / junctionCount : 0;
  const globalAvgRaw = globalRawSamples > 0 ? globalSumRaw / globalRawSamples : 0;

  // Zone breakdown
  const zoneMap = new Map<string, JunctionQualityAuditRow[]>();
  for (const row of junctions) {
    const bucket = zoneMap.get(row.zone) || [];
    bucket.push(row);
    zoneMap.set(row.zone, bucket);
  }
  const zoneBreakdown: ZoneQualityBreakdown[] = Array.from(zoneMap.entries())
    .map(([zone, rows]) => {
      const zCompliant = rows.filter((r) => r.status === 'aman').length;
      const zLow = rows.filter((r) => r.status === 'kurang').length;
      const zHigh = rows.filter((r) => r.status === 'lebih').length;
      let worst: JunctionQualityAuditRow | null = null;
      let zMin = Number.POSITIVE_INFINITY;
      let zMax = 0;
      let zSum = 0;
      for (const r of rows) {
        zSum += r.avgMgL;
        if (r.minMgL < zMin) {
          zMin = r.minMgL;
          worst = r;
        }
        if (r.maxMgL > zMax) zMax = r.maxMgL;
      }
      if (!Number.isFinite(zMin)) zMin = 0;
      return {
        zone,
        junctionCount: rows.length,
        compliantCount: zCompliant,
        lowCount: zLow,
        highCount: zHigh,
        compliancePct: isChemical && rows.length > 0 ? (zCompliant / rows.length) * 100 : 0,
        minResidualMgL: zMin,
        avgResidualMgL: rows.length > 0 ? zSum / rows.length : 0,
        maxResidualMgL: zMax,
        worstNodeId: worst?.nodeId || null,
      };
    })
    .sort((a, b) => a.compliancePct - b.compliancePct || a.zone.localeCompare(b.zone));

  // Actionable booster recommendations (CHEMICAL mode only)
  const recommendations: BoosterRecommendation[] = [];
  if (isChemical) {
    const usedIds = new Set<string>();
    const reservoirs = activeNodes.filter((n) => n.type === 'reservoir');

    // 1. Check if primary reservoir source is missing or under-dosed
    if (lowCount > 0) {
      for (const r of reservoirs) {
        const src = r.chemicalSource;
        const currStrength = src ? toMgL(src.strength, massUnits) : 0;
        if (!src || currStrength < 0.6) {
          const suggested = clamp(
            Number((settings.maxResidualMgL + 0.35).toFixed(2)),
            0.6,
            1.0
          );
          recommendations.push({
            nodeId: r.id,
            zone: safeZone(r),
            suggestedType: 'CONCEN',
            suggestedDoseMgL: suggested,
            currentMinMgL: currStrength,
            priority: 'tinggi',
            reasonId: !src
              ? `Reservoir ${r.id} belum memiliki sumber klorin [SOURCES]. Disarankan injeksi awal ${suggested.toFixed(2)} mg/L.`
              : `Dosis awal di ${r.id} (${currStrength.toFixed(2)} mg/L) rendah. Pertimbangkan naikkan ke ${suggested.toFixed(2)} mg/L.`,
            reasonEn: !src
              ? `Reservoir ${r.id} has no chlorine [SOURCES]. Set initial dose to ${suggested.toFixed(2)} mg/L.`
              : `Initial dose at ${r.id} (${currStrength.toFixed(2)} mg/L) is low. Consider raising to ${suggested.toFixed(2)} mg/L.`,
          });
          usedIds.add(r.id);
        }
      }
    }

    // 2. Suggest boosterchlorination at worst low-residual nodes per zone (up to 5 total)
    const lowNodesSorted = junctions
      .filter((j) => j.status === 'kurang' && !usedIds.has(j.nodeId))
      .sort((a, b) => a.minMgL - b.minMgL || b.lowSteps - a.lowSteps);

    const seenZones = new Set<string>();
    for (const row of lowNodesSorted) {
      if (recommendations.length >= 5) break;
      if (seenZones.has(row.zone) && lowNodesSorted.length > 3) continue;
      seenZones.add(row.zone);
      usedIds.add(row.nodeId);
      const suggested = clamp(
        Number((settings.maxResidualMgL + 0.0).toFixed(2)),
        0.4,
        0.8
      );
      const deficit = Math.max(0, settings.minResidualMgL - row.minMgL);
      const priority: 'tinggi' | 'sedang' = row.minMgL < settings.minResidualMgL * 0.5 || deficit >= 0.12 ? 'tinggi' : 'sedang';
      recommendations.push({
        nodeId: row.nodeId,
        zone: row.zone,
        suggestedType: 'SETPOINT',
        suggestedDoseMgL: suggested,
        currentMinMgL: row.minMgL,
        priority,
        reasonId: `Sisa klorin turun ke ${row.minMgL.toFixed(3)} mg/L (${row.lowSteps}/${row.totalSteps} jam di bawah ${settings.minResidualMgL.toFixed(2)} mg/L). Pasang booster SETPOINT ${suggested.toFixed(2)} mg/L.`,
        reasonEn: `Chlorine drops to ${row.minMgL.toFixed(3)} mg/L (${row.lowSteps}/${row.totalSteps} steps below ${settings.minResidualMgL.toFixed(2)} mg/L). Place SETPOINT booster at ${suggested.toFixed(2)} mg/L.`,
      });
    }
  }

  return {
    qualityType,
    chemicalName,
    massUnits,
    timestepCount,
    durationHours,
    settings,
    reactions,
    boosters,
    junctions,
    tanks,
    zoneBreakdown,
    recommendations,
    junctionCount,
    compliantCount,
    lowCount,
    highCount,
    nodeCompliancePct,
    timestepCompliancePct,
    globalMinMgL,
    globalAvgMgL,
    globalMaxMgL,
    globalMaxRaw,
    globalAvgRaw,
    maxAgeRiskCount,
  };
}

/** Pure immutable updater: enable chlorine chemical mode and seed reservoir source if missing. */
export function enableChlorineQualityMode(
  network: HydraulicNetwork,
  defaultDoseMgL = 0.85
): HydraulicNetwork {
  const dose = clamp(Number.isFinite(defaultDoseMgL) ? defaultDoseMgL : 0.85, 0.1, 5.0);
  const nextNodes: Record<string, NetworkNode> = { ...network.nodes };
  const hasAnySource = Object.values(nextNodes).some(
    (n) => n.enabled !== false && n.chemicalSource && n.chemicalSource.strength > 0
  );
  if (!hasAnySource) {
    const firstRes = Object.values(nextNodes).find(
      (n) => n.enabled !== false && n.type === 'reservoir'
    );
    if (firstRes) {
      nextNodes[firstRes.id] = {
        ...firstRes,
        initQuality: typeof firstRes.initQuality === 'number' && firstRes.initQuality > 0
          ? firstRes.initQuality
          : dose,
        chemicalSource: {
          type: 'CONCEN',
          strength: dose,
        },
      };
    }
  }
  return {
    ...network,
    nodes: nextNodes,
    options: {
      ...network.options,
      qualityType: 'CHEMICAL',
      chemicalName: network.options.chemicalName || 'Chlorine',
      massUnits: network.options.massUnits || 'mg/L',
      defaultBulkCoeff: Number.isFinite(network.options.defaultBulkCoeff)
        ? network.options.defaultBulkCoeff
        : -0.5,
      defaultWallCoeff: Number.isFinite(network.options.defaultWallCoeff)
        ? network.options.defaultWallCoeff
        : -0.1,
      durationHours: network.options.durationHours > 0 ? network.options.durationHours : 24,
    },
  };
}

/** Pure immutable updater: add or update a booster chlorine source on a node ([SOURCES]). */
export function upsertChemicalBooster(
  network: HydraulicNetwork,
  nodeId: string,
  source: ChemicalSourceConfig
): HydraulicNetwork {
  const target = network.nodes[nodeId];
  if (!target) return network;
  const strength = Math.max(0, Number.isFinite(source.strength) ? source.strength : 0);
  const nextNode: NetworkNode = {
    ...target,
    chemicalSource:
      strength > 0
        ? {
            type: source.type,
            strength,
            ...(source.patternId ? { patternId: source.patternId } : {}),
          }
        : undefined,
    initQuality:
      strength > 0 && (source.type === 'CONCEN' || source.type === 'SETPOINT') && !(typeof target.initQuality === 'number' && target.initQuality > 0)
        ? strength
        : target.initQuality,
  };
  return {
    ...network,
    nodes: {
      ...network.nodes,
      [nodeId]: nextNode,
    },
  };
}

/** Pure immutable updater: remove chemical booster [SOURCES] from a node. */
export function removeChemicalBooster(
  network: HydraulicNetwork,
  nodeId: string
): HydraulicNetwork {
  const target = network.nodes[nodeId];
  if (!target || !target.chemicalSource) return network;
  const nextNode: NetworkNode = { ...target };
  delete nextNode.chemicalSource;
  return {
    ...network,
    nodes: {
      ...network.nodes,
      [nodeId]: nextNode,
    },
  };
}

/** Pure immutable updater: update global Kb/Kw & reaction orders in [REACTIONS]. */
export function updateReactionCoefficients(
  network: HydraulicNetwork,
  patch: Partial<
    Pick<
      SimulationOptions,
      | 'defaultBulkCoeff'
      | 'defaultWallCoeff'
      | 'bulkOrder'
      | 'wallOrder'
      | 'tankOrder'
      | 'limitingPotential'
      | 'roughnessCorrelation'
    >
  >
): HydraulicNetwork {
  return {
    ...network,
    options: {
      ...network.options,
      ...patch,
    },
  };
}

/** Escape a CSV cell value safely. */
function csvCell(v: string | number | null | undefined): string {
  const s = String(v ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function exportWaterQualityAuditCsv(
  report: WaterQualityAuditReport,
  networkName: string,
  lang: 'id' | 'en' = 'id'
): string {
  const isEn = lang === 'en';
  const lines: string[] = [];

  lines.push(
    isEn
      ? `Indopanet Water Quality & Residual Chlorine Audit`
      : `Audit Kualitas Air & Sisa Klorin Indopanet`
  );
  lines.push(`${isEn ? 'Network' : 'Jaringan'},${csvCell(networkName)}`);
  lines.push(`${isEn ? 'Quality Mode' : 'Mode Kualitas'},${csvCell(report.qualityType)}`);
  lines.push(
    `${isEn ? 'Standard Range (mg/L)' : 'Batas Sisa Klorin (mg/L)'},${report.settings.minResidualMgL.toFixed(2)} - ${report.settings.maxResidualMgL.toFixed(2)}`
  );
  lines.push(
    `${isEn ? 'Global Bulk Kb (1/day)' : 'Koefisien Bulk Kb (1/hari)'},${report.reactions.defaultBulkCoeff}`
  );
  lines.push(
    `${isEn ? 'Global Wall Kw' : 'Koefisien Dinding Kw'},${report.reactions.defaultWallCoeff}`
  );
  if (report.qualityType === 'CHEMICAL') {
    lines.push(
      `${isEn ? 'Node Compliance (%)' : 'Kepatuhan Node (%)'},${report.nodeCompliancePct.toFixed(1)}`
    );
    lines.push(
      `${isEn ? 'Timestep Compliance (%)' : 'Kepatuhan Jam-Node (%)'},${report.timestepCompliancePct.toFixed(1)}`
    );
  }
  lines.push('');

  // Boosters section
  lines.push(isEn ? 'ACTIVE BOOSTERS [SOURCES]' : 'BOOSTER KLORIN AKTIF [SOURCES]');
  lines.push(
    isEn
      ? 'Node ID,Node Type,Source Type,Strength,Pattern,Zone'
      : 'ID Node,Tipe Node,Tipe Sumber,Dosis,Pola,Zona'
  );
  for (const b of report.boosters) {
    lines.push(
      [b.nodeId, b.nodeType, b.sourceType, b.strength, b.patternId || '', b.zone]
        .map(csvCell)
        .join(',')
    );
  }
  lines.push('');

  // Junction audit table
  lines.push(isEn ? 'JUNCTION QUALITY AUDIT' : 'AUDIT KUALITAS PER SIMPUL');
  if (report.qualityType === 'CHEMICAL') {
    lines.push(
      isEn
        ? 'Node ID,Zone,Status,Min (mg/L),Avg (mg/L),Max (mg/L),Final (mg/L),Low Steps,High Steps,Booster'
        : 'ID Node,Zona,Status,Min (mg/L),Rata-rata (mg/L),Maks (mg/L),Akhir (mg/L),Jam Kurang,Jam Lebih,Booster'
    );
    for (const j of report.junctions) {
      const label =
        j.status === 'aman'
          ? isEn ? 'Compliant' : 'Aman'
          : j.status === 'kurang'
            ? isEn ? 'Low' : 'Kurang'
            : j.status === 'lebih'
              ? isEn ? 'High' : 'Lebih'
              : '-';
      lines.push(
        [
          j.nodeId,
          j.zone,
          label,
          j.minMgL.toFixed(3),
          j.avgMgL.toFixed(3),
          j.maxMgL.toFixed(3),
          j.finalValue.toFixed(3),
          j.lowSteps,
          j.highSteps,
          j.hasBooster ? `${j.boosterType}:${j.boosterStrength}` : '',
        ]
          .map(csvCell)
          .join(',')
      );
    }
  } else {
    lines.push(
      isEn
        ? 'Node ID,Zone,Min,Avg,Max,Final,Risk'
        : 'ID Node,Zona,Min,Rata-rata,Maks,Akhir,Risiko'
    );
    for (const j of report.junctions) {
      lines.push(
        [
          j.nodeId,
          j.zone,
          j.minRaw.toFixed(2),
          j.avgRaw.toFixed(2),
          j.maxRaw.toFixed(2),
          j.finalValue.toFixed(2),
          report.qualityType === 'AGE' ? j.ageRisk : '-',
        ]
          .map(csvCell)
          .join(',')
      );
    }
  }
  lines.push('');

  // Zone breakdown
  if (report.qualityType === 'CHEMICAL' && report.zoneBreakdown.length > 0) {
    lines.push(isEn ? 'ZONE BREAKDOWN' : 'REKAP PER ZONA');
    lines.push(
      isEn
        ? 'Zone,Junctions,Compliant,Low,High,Compliance (%),Min (mg/L),Avg (mg/L),Max (mg/L),Worst Node'
        : 'Zona,Jumlah Node,Aman,Kurang,Lebih,Kepatuhan (%),Min (mg/L),Rata-rata (mg/L),Maks (mg/L),Node Terendah'
    );
    for (const z of report.zoneBreakdown) {
      lines.push(
        [
          z.zone,
          z.junctionCount,
          z.compliantCount,
          z.lowCount,
          z.highCount,
          z.compliancePct.toFixed(1),
          z.minResidualMgL.toFixed(3),
          z.avgResidualMgL.toFixed(3),
          z.maxResidualMgL.toFixed(3),
          z.worstNodeId || '',
        ]
          .map(csvCell)
          .join(',')
      );
    }
  }

  return '\uFEFF' + lines.join('\r\n');
}

export interface ReactionBreakdownReport {
  /** Average bulk-phase decay rate across pipes (g/day). */
  bulkGDay: number;
  /** Average pipe-wall decay rate across pipes (g/day). */
  wallGDay: number;
  /** Average storage-tank bulk decay rate (g/day). */
  tankGDay: number;
  /** Total average reaction mass loss rate (g/day). */
  totalGDay: number;
  /** Share of total reaction loss attributed to pipe bulk (0–100%). */
  bulkPct: number;
  /** Share of total reaction loss attributed to pipe wall (0–100%). */
  wallPct: number;
  /** Share of total reaction loss attributed to tanks (0–100%). */
  tankPct: number;
  /** Average residual concentration across evaluated junctions/tanks (mg/L). */
  avgChlorineMgL: number;
}

/**
 * Computes an EPANET-style Reaction Report estimating first-order mass loss (g/day)
 * split into Pipe Bulk, Pipe Wall (4/D surface-area factor), and Storage Tank reactions.
 */
export function computeReactionBreakdown(
  network: HydraulicNetwork,
  simResult: SimulationResult
): ReactionBreakdownReport {
  const empty: ReactionBreakdownReport = {
    bulkGDay: 0,
    wallGDay: 0,
    tankGDay: 0,
    totalGDay: 0,
    bulkPct: 0,
    wallPct: 0,
    tankPct: 0,
    avgChlorineMgL: 0,
  };

  if (network.options.qualityType !== 'CHEMICAL') return empty;
  const timesteps = simResult.timesteps || [];
  if (timesteps.length === 0) return empty;

  const isUS = ['CFS', 'GPM', 'MGD', 'IMGD', 'AFD'].includes(network.options.flowUnits);
  const massUnits: 'mg/L' | 'ug/L' = network.options.massUnits === 'ug/L' ? 'ug/L' : 'mg/L';
  const defaultKb = Math.abs(
    Number.isFinite(network.options.defaultBulkCoeff) ? network.options.defaultBulkCoeff : -0.5
  );
  const defaultKw = Math.abs(
    Number.isFinite(network.options.defaultWallCoeff) ? network.options.defaultWallCoeff : -0.1
  );

  const activePipes = Object.values(network.links).filter(
    (l): l is PipeLink => l.enabled !== false && l.type === 'pipe' && l.status !== 'Closed'
  );
  const activeTanks = Object.values(network.nodes).filter(
    (n): n is TankNode => n.enabled !== false && n.type === 'tank'
  );

  let sumBulk = 0;
  let sumWall = 0;
  let sumTank = 0;
  let sumConc = 0;
  let concCount = 0;

  for (const ts of timesteps) {
    // Pipes: bulk = |Kb| * V * C, wall = |Kw| * (4/D) * V * C (1 mg/L = 1 g/m^3)
    for (const p of activePipes) {
      const n1 = ts.nodes[p.fromNode];
      const n2 = ts.nodes[p.toNode];
      if (!n1 && !n2) continue;
      const c1 = n1 && Number.isFinite(n1.quality) ? Math.max(0, toMgL(n1.quality, massUnits)) : 0;
      const c2 = n2 && Number.isFinite(n2.quality) ? Math.max(0, toMgL(n2.quality, massUnits)) : 0;
      const cAvg = n1 && n2 ? (c1 + c2) * 0.5 : n1 ? c1 : c2;
      if (cAvg <= 0) continue;

      const lenM = Math.max(0.1, isUS ? p.length * 0.3048 : p.length);
      const diaM = Math.max(0.01, isUS ? p.diameter * 0.0254 : p.diameter / 1000);
      const volM3 = (Math.PI / 4) * diaM * diaM * lenM;
      const kb = Math.abs(
        typeof p.bulkCoeff === 'number' && Number.isFinite(p.bulkCoeff) ? p.bulkCoeff : defaultKb
      );
      const kw = Math.abs(
        typeof p.wallCoeff === 'number' && Number.isFinite(p.wallCoeff) ? p.wallCoeff : defaultKw
      );

      sumBulk += kb * volM3 * cAvg;
      sumWall += kw * (4 / diaM) * volM3 * cAvg;
    }

    // Tanks: tank = |Kb_tank| * V_tank * C_tank
    for (const t of activeTanks) {
      const nt = ts.nodes[t.id];
      if (!nt || !Number.isFinite(nt.quality)) continue;
      const cT = Math.max(0, toMgL(nt.quality, massUnits));
      if (cT <= 0) continue;
      const dM = Math.max(0.1, isUS ? t.diameter * 0.3048 : t.diameter);
      const rawLevel = typeof nt.tankLevel === 'number' && Number.isFinite(nt.tankLevel)
        ? nt.tankLevel
        : t.initLevel;
      const levelM = Math.max(0.05, isUS ? rawLevel * 0.3048 : rawLevel);
      const volM3 = (Math.PI / 4) * dM * dM * levelM;
      const kbT = Math.abs(
        typeof t.tankKBulk === 'number' && Number.isFinite(t.tankKBulk) ? t.tankKBulk : defaultKb
      );
      sumTank += kbT * volM3 * cT;
    }

    for (const [id, nr] of Object.entries(ts.nodes)) {
      const node = network.nodes[id];
      if (!node || node.enabled === false || node.type === 'reservoir') continue;
      if (Number.isFinite(nr.quality)) {
        sumConc += Math.max(0, toMgL(nr.quality, massUnits));
        concCount++;
      }
    }
  }

  const n = timesteps.length;
  const bulkGDay = sumBulk / n;
  const wallGDay = sumWall / n;
  const tankGDay = sumTank / n;
  const totalGDay = bulkGDay + wallGDay + tankGDay;

  return {
    bulkGDay,
    wallGDay,
    tankGDay,
    totalGDay,
    bulkPct: totalGDay > 0 ? (bulkGDay / totalGDay) * 100 : 0,
    wallPct: totalGDay > 0 ? (wallGDay / totalGDay) * 100 : 0,
    tankPct: totalGDay > 0 ? (tankGDay / totalGDay) * 100 : 0,
    avgChlorineMgL: concCount > 0 ? sumConc / concCount : 0,
  };
}

