import type {
  DemandScenarioItem,
  DemandScenarioMode,
  HydraulicNetwork,
  JunctionNode,
  SimulationOptions,
} from './types.ts';
import { resolveCustomerAllocationSplits } from './spatialDemandAllocator.ts';

export interface EffectiveDemandConfig {
  activeScenarioId: string;
  mode: DemandScenarioMode;
  globalMultiplier: number;
  includeExtraCategories: boolean;
  includeCustomerPoints: boolean;
  categoryMultipliers: Record<string, number>;
}

export interface DemandCategoryBreakdownRow {
  categoryKey: string;
  labelId: string;
  labelEn: string;
  sourceType: 'primary' | 'category' | 'customer';
  itemCount: number;
  rawDemand: number;
  multiplier: number;
  included: boolean;
  effectiveDemand: number;
}

export interface NetworkDemandBreakdown {
  config: EffectiveDemandConfig;
  primaryBaseDemandTotal: number;
  extraCategoriesDemandTotal: number;
  customerPointsDemandTotal: number;
  effectiveBeforeGlobal: number;
  effectiveTotalDemand: number;
  rows: DemandCategoryBreakdownRow[];
}

export const BUILTIN_BASE_DEMANDS_SCENARIO: DemandScenarioItem = {
  id: 'base',
  name: 'Kebutuhan dasar',
  mode: 'base',
  globalMultiplier: 1,
  includeExtraCategories: false,
  includeCustomerPoints: false,
  notes: 'Primary junction base demands only (×1.0)',
};

export const BUILTIN_ALL_DEMANDS_SCENARIO: DemandScenarioItem = {
  id: 'all',
  name: 'Semua kebutuhan',
  mode: 'all',
  globalMultiplier: 1,
  includeExtraCategories: true,
  includeCustomerPoints: true,
  notes: 'Primary + extra categories + allocated customer points',
};

export function resolveEffectiveDemandConfig(
  options: SimulationOptions,
  customScenarios?: DemandScenarioItem[]
): EffectiveDemandConfig {
  const explicitId = options.activeDemandScenarioId;
  const matchedCustom =
    explicitId && explicitId !== 'base' && explicitId !== 'all'
      ? customScenarios?.find((s) => s.id === explicitId)
      : undefined;

  const mode: DemandScenarioMode =
    options.demandScenarioMode ??
    (explicitId === 'base' ? 'base' : matchedCustom ? 'custom' : 'all');

  const activeScenarioId =
    explicitId ?? (mode === 'base' ? 'base' : 'all');

  const globalMultiplier =
    Number.isFinite(options.demandMultiplier) && options.demandMultiplier >= 0
      ? options.demandMultiplier
      : 1;

  if (mode === 'base') {
    return {
      activeScenarioId: 'base',
      mode: 'base',
      globalMultiplier,
      includeExtraCategories: false,
      includeCustomerPoints: false,
      categoryMultipliers: {},
    };
  }

  return {
    activeScenarioId,
    mode,
    globalMultiplier,
    includeExtraCategories:
      options.demandIncludeExtraCategories ?? matchedCustom?.includeExtraCategories ?? true,
    includeCustomerPoints:
      options.demandIncludeCustomerPoints ?? matchedCustom?.includeCustomerPoints ?? true,
    categoryMultipliers:
      options.demandCategoryMultipliers ?? matchedCustom?.categoryMultipliers ?? {},
  };
}

export function getActiveDemandScenarioLabel(
  network: Pick<HydraulicNetwork, 'options' | 'demandScenarios'>,
  lang: 'id' | 'en'
): string {
  const cfg = resolveEffectiveDemandConfig(network.options, network.demandScenarios);
  if (cfg.mode === 'base') {
    return lang === 'en' ? 'Base demands' : 'Kebutuhan dasar';
  }
  if (cfg.activeScenarioId === 'all' || cfg.mode === 'all') {
    return lang === 'en' ? 'All demands' : 'Semua kebutuhan';
  }
  const found = (network.demandScenarios ?? []).find(
    (s) => s.id === cfg.activeScenarioId
  );
  if (found) return found.name;
  return lang === 'en' ? 'All demands' : 'Semua kebutuhan';
}

export function applyDemandScenarioToNetwork(
  network: HydraulicNetwork,
  scenario: DemandScenarioItem
): HydraulicNetwork {
  return {
    ...network,
    options: {
      ...network.options,
      activeDemandScenarioId: scenario.id,
      demandScenarioMode: scenario.mode,
      demandMultiplier: scenario.globalMultiplier,
      demandIncludeExtraCategories: scenario.includeExtraCategories,
      demandIncludeCustomerPoints: scenario.includeCustomerPoints,
      demandCategoryMultipliers: scenario.categoryMultipliers
        ? { ...scenario.categoryMultipliers }
        : undefined,
    },
  };
}

export function computeNetworkDemandBreakdown(
  network: HydraulicNetwork
): NetworkDemandBreakdown {
  const config = resolveEffectiveDemandConfig(network.options, network.demandScenarios);

  let primaryCount = 0;
  let primaryRaw = 0;
  const extraCatMap = new Map<string, { count: number; raw: number }>();

  Object.values(network.nodes).forEach((node) => {
    if (node.enabled === false || node.type !== 'junction') return;
    const j = node as JunctionNode;
    if (j.baseDemand !== 0) {
      primaryCount += 1;
      primaryRaw += j.baseDemand;
    }
    (j.demandCategories ?? []).forEach((cat, idx) => {
      const catName = (cat.categoryName || '').trim() || `Cat_${idx + 1}`;
      const entry = extraCatMap.get(catName) ?? { count: 0, raw: 0 };
      entry.count += 1;
      entry.raw += cat.baseDemand;
      extraCatMap.set(catName, entry);
    });
  });

  let cpCount = 0;
  let cpRaw = 0;
  Object.values(network.customerPoints ?? {}).forEach((cp) => {
    if (cp.enabled === false) return;
    const splits = resolveCustomerAllocationSplits(cp, network.nodes);
    if (splits.length === 0) return;
    const cpTotal =
      cp.demandCategories && cp.demandCategories.length > 0
        ? cp.demandCategories.reduce((sum, dc) => sum + dc.baseDemand, 0)
        : cp.baseDemand;
    cpCount += 1;
    cpRaw += cpTotal;
  });

  const rows: DemandCategoryBreakdownRow[] = [];

  const primaryMult = config.categoryMultipliers['Primary'] ?? 1;
  rows.push({
    categoryKey: 'Primary',
    labelId: 'Kebutuhan Dasar (Junction)',
    labelEn: 'Primary Junction Base',
    sourceType: 'primary',
    itemCount: primaryCount,
    rawDemand: primaryRaw,
    multiplier: primaryMult,
    included: true,
    effectiveDemand: primaryRaw * primaryMult,
  });

  let extraRawTotal = 0;
  let extraEffTotal = 0;
  extraCatMap.forEach((info, catName) => {
    extraRawTotal += info.raw;
    const mult = config.includeExtraCategories
      ? config.categoryMultipliers[catName] ?? 1
      : 0;
    const eff = config.includeExtraCategories ? info.raw * mult : 0;
    extraEffTotal += eff;
    rows.push({
      categoryKey: catName,
      labelId: catName,
      labelEn: catName,
      sourceType: 'category',
      itemCount: info.count,
      rawDemand: info.raw,
      multiplier: config.categoryMultipliers[catName] ?? 1,
      included: config.includeExtraCategories,
      effectiveDemand: eff,
    });
  });

  const cpMult = config.categoryMultipliers['Customer Points'] ?? 1;
  const cpEff = config.includeCustomerPoints ? cpRaw * cpMult : 0;
  if (cpCount > 0 || !config.includeCustomerPoints) {
    rows.push({
      categoryKey: 'Customer Points',
      labelId: 'Titik Pelanggan Teralokasi',
      labelEn: 'Allocated Customer Points',
      sourceType: 'customer',
      itemCount: cpCount,
      rawDemand: cpRaw,
      multiplier: cpMult,
      included: config.includeCustomerPoints,
      effectiveDemand: cpEff,
    });
  }

  const effectiveBeforeGlobal = primaryRaw * primaryMult + extraEffTotal + cpEff;
  const effectiveTotalDemand = effectiveBeforeGlobal * config.globalMultiplier;

  return {
    config,
    primaryBaseDemandTotal: primaryRaw,
    extraCategoriesDemandTotal: extraRawTotal,
    customerPointsDemandTotal: cpRaw,
    effectiveBeforeGlobal,
    effectiveTotalDemand,
    rows,
  };
}
