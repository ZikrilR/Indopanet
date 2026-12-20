import {
  HydraulicNetwork,
  ScenarioRecord,
  SimulationResult,
  SimulationSummary,
} from './types';
import { getUnitConversion } from './units';

export type CriticalScenarioStatus = 'aman' | 'waspada' | 'kritis';

export interface CriticalScenarioPreset {
  id: string;
  nameId: string;
  nameEn: string;
  descriptionId: string;
  descriptionEn: string;
  demandMultiplier: number;
  variantNetwork: HydraulicNetwork;
}

export interface CriticalBatchResult {
  id: string;
  nameId: string;
  nameEn: string;
  descriptionId: string;
  descriptionEn: string;
  demandMultiplier: number;
  converged: boolean;
  summary: SimulationSummary | null;
  deltaMinPressure: number | null;
  negativeNodeCount: number;
  status: CriticalScenarioStatus;
  error?: string;
  variantNetwork: HydraulicNetwork;
}

function cloneNet(net: HydraulicNetwork): HydraulicNetwork {
  const nodes: HydraulicNetwork['nodes'] = {};
  for (const [id, n] of Object.entries(net.nodes)) {
    nodes[id] = { ...n };
  }
  const links: HydraulicNetwork['links'] = {};
  for (const [id, l] of Object.entries(net.links)) {
    links[id] = { ...l };
  }
  return {
    ...net,
    nodes,
    links,
    options: { ...net.options },
  };
}

/**
 * Builds practical critical stress-test scenarios derived strictly from the active network.
 */
export function buildCriticalScenarioPresets(
  baseNetwork: HydraulicNetwork,
  baseSim: SimulationResult | null,
  timestepIndex = 0
): CriticalScenarioPreset[] {
  const conv = getUnitConversion(baseNetwork.options.flowUnits, baseNetwork.options.specificGravity);
  const ts = baseSim?.timesteps[timestepIndex] ?? baseSim?.timesteps[0];
  const baseMult =
    Number.isFinite(baseNetwork.options.demandMultiplier) && baseNetwork.options.demandMultiplier > 0
      ? baseNetwork.options.demandMultiplier
      : 1;

  const presets: CriticalScenarioPreset[] = [];

  // 1. Peak Hour Demand ×1.35
  const peakNet = cloneNet(baseNetwork);
  const peakMult = Number((baseMult * 1.35).toFixed(2));
  peakNet.options.demandMultiplier = peakMult;
  presets.push({
    id: 'crit-peak-135',
    nameId: 'Jam Puncak (×1,35)',
    nameEn: 'Peak Hour (×1.35)',
    descriptionId: `Faktor demand dinaikkan ke ×${peakMult}.`,
    descriptionEn: `Demand multiplier raised to ×${peakMult}.`,
    demandMultiplier: peakMult,
    variantNetwork: peakNet,
  });

  // 2. High Stress Demand ×1.50
  const stressNet = cloneNet(baseNetwork);
  const stressMult = Number((baseMult * 1.5).toFixed(2));
  stressNet.options.demandMultiplier = stressMult;
  presets.push({
    id: 'crit-demand-150',
    nameId: 'Beban Tinggi (×1,50)',
    nameEn: 'High Demand (×1.50)',
    descriptionId: `Simulasi pertumbuhan / lonjakan demand ×${stressMult}.`,
    descriptionEn: `Stress demand surge at ×${stressMult}.`,
    demandMultiplier: stressMult,
    variantNetwork: stressNet,
  });

  // 3. Drought / Low Source Head (-3 m)
  const droughtNet = cloneNet(baseNetwork);
  const headDrop = conv.isSI ? 3.0 : 9.84;
  let adjustedSources = 0;
  for (const node of Object.values(droughtNet.nodes)) {
    if (node.enabled === false) continue;
    if (node.type === 'reservoir') {
      node.head = Number((node.head - headDrop).toFixed(2));
      adjustedSources++;
    } else if (node.type === 'tank') {
      node.initLevel = Number(Math.max(node.minLevel + 0.1, node.initLevel - headDrop * 0.5).toFixed(2));
      adjustedSources++;
    }
  }
  if (adjustedSources > 0) {
    presets.push({
      id: 'crit-drought-head',
      nameId: 'Kemarau (Head −3 m)',
      nameEn: 'Drought (Head −3 m)',
      descriptionId: `Head reservoir / level awal tangki turun ${conv.isSI ? '3 m' : '9,8 ft'}.`,
      descriptionEn: `Reservoir head / initial tank level drops ${conv.isSI ? '3 m' : '9.8 ft'}.`,
      demandMultiplier: baseMult,
      variantNetwork: droughtNet,
    });
  }

  // 4. Main Pipe Break (highest-flow open pipe or largest-diameter pipe)
  let topPipeId = '';
  let topPipeScore = -1;
  for (const link of Object.values(baseNetwork.links)) {
    if (link.type !== 'pipe' || link.enabled === false || link.status === 'Closed') continue;
    const flow = ts?.links[link.id] ? Math.abs(ts.links[link.id].flow) : 0;
    const score = flow > 0 ? flow * 1000 : link.diameter;
    if (score > topPipeScore) {
      topPipeScore = score;
      topPipeId = link.id;
    }
  }
  if (topPipeId) {
    const breakNet = cloneNet(baseNetwork);
    const p = breakNet.links[topPipeId];
    if (p && p.type === 'pipe') {
      p.status = 'Closed';
    }
    presets.push({
      id: `crit-break-${topPipeId}`,
      nameId: `Pipa Utama Putus (${topPipeId})`,
      nameEn: `Main Pipe Break (${topPipeId})`,
      descriptionId: `Penutupan darurat pipa aliran terbesar ${topPipeId}.`,
      descriptionEn: `Emergency closure of highest-flow pipe ${topPipeId}.`,
      demandMultiplier: baseMult,
      variantNetwork: breakNet,
    });
  }

  // 5. Fire Flow at Critical Junction (+25 LPS)
  let critJuncId = '';
  let lowestP = Infinity;
  for (const node of Object.values(baseNetwork.nodes)) {
    if (node.type !== 'junction' || node.enabled === false) continue;
    const p = ts?.nodes[node.id]?.pressure;
    if (typeof p === 'number' && Number.isFinite(p)) {
      if (p < lowestP) {
        lowestP = p;
        critJuncId = node.id;
      }
    } else if (!critJuncId) {
      critJuncId = node.id;
    }
  }
  if (critJuncId) {
    const fireNet = cloneNet(baseNetwork);
    const j = fireNet.nodes[critJuncId];
    if (j && j.type === 'junction') {
      // 25 LPS = 0.025 m³/s; flowPerLps = conv.flowToM3s ? 0.001 / conv.flowToM3s : 1
      const addFlow = conv.flowToM3s > 0 ? 0.025 / conv.flowToM3s : 25;
      j.baseDemand = Number((j.baseDemand + addFlow).toFixed(3));
    }
    presets.push({
      id: `crit-fire-${critJuncId}`,
      nameId: `Kebakaran ${critJuncId} (+25 l/s)`,
      nameEn: `Fire Flow ${critJuncId} (+25 LPS)`,
      descriptionId: `Beban hidran darurat +25 LPS di junction kritis ${critJuncId}.`,
      descriptionEn: `Emergency hydrant demand +25 LPS at critical junction ${critJuncId}.`,
      demandMultiplier: baseMult,
      variantNetwork: fireNet,
    });
  }

  return presets;
}

/**
 * Evaluates critical stress-test scenarios against a hydraulic solver runner.
 */
export async function runCriticalScenariosBatch(
  baseNetwork: HydraulicNetwork,
  baseSim: SimulationResult | null,
  timestepIndex: number,
  runSim: (net: HydraulicNetwork) => Promise<SimulationResult>
): Promise<CriticalBatchResult[]> {
  const presets = buildCriticalScenarioPresets(baseNetwork, baseSim, timestepIndex);
  const conv = getUnitConversion(baseNetwork.options.flowUnits, baseNetwork.options.specificGravity);
  const pressureToM = conv.pressurePerM > 0 ? 1 / conv.pressurePerM : 1;
  const baseMinP = baseSim?.summary.minPressure ?? null;

  const results: CriticalBatchResult[] = [];
  for (const preset of presets) {
    try {
      const res = await runSim(preset.variantNetwork);
      const minPM = res.summary.minPressure * pressureToM;
      const negCount = res.summary.negativePressureNodes.length;
      const status: CriticalScenarioStatus =
        !res.summary.convergedAllSteps || negCount > 0 || minPM < 5
          ? 'kritis'
          : minPM < 10
            ? 'waspada'
            : 'aman';

      results.push({
        id: preset.id,
        nameId: preset.nameId,
        nameEn: preset.nameEn,
        descriptionId: preset.descriptionId,
        descriptionEn: preset.descriptionEn,
        demandMultiplier: preset.demandMultiplier,
        converged: res.summary.convergedAllSteps,
        summary: res.summary,
        deltaMinPressure:
          baseMinP !== null ? res.summary.minPressure - baseMinP : null,
        negativeNodeCount: negCount,
        status,
        variantNetwork: preset.variantNetwork,
      });
    } catch (err) {
      results.push({
        id: preset.id,
        nameId: preset.nameId,
        nameEn: preset.nameEn,
        descriptionId: preset.descriptionId,
        descriptionEn: preset.descriptionEn,
        demandMultiplier: preset.demandMultiplier,
        converged: false,
        summary: null,
        deltaMinPressure: null,
        negativeNodeCount: 0,
        status: 'kritis',
        error: err instanceof Error ? err.message : 'Simulation failed',
        variantNetwork: preset.variantNetwork,
      });
    }
  }

  return results;
}

export function buildScenarioRecordFromBatch(
  item: CriticalBatchResult,
  inpContent: string,
  lang: 'id' | 'en'
): ScenarioRecord {
  return {
    id: `scn_${Date.now()}_${item.id}`,
    name: lang === 'en' ? item.nameEn : item.nameId,
    notes: lang === 'en' ? item.descriptionEn : item.descriptionId,
    demandMultiplier: item.demandMultiplier,
    inpContent,
    createdAt: new Date().toISOString(),
    summary: item.summary ?? undefined,
  };
}
