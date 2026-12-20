import type { HydraulicNetwork, PipeLink, TankNode, ValveLink, ValveType } from './types';
import { getUnitConversion } from './units';

export type BoqCategory =
  | 'pipe'
  | 'excavation'
  | 'fittings'
  | 'pump'
  | 'valve'
  | 'tank'
  | 'customer'
  | 'contingency'
  | 'tax';

export type PipeMaterialFamily =
  | 'HDPE'
  | 'PVC'
  | 'Ductile Iron'
  | 'Steel'
  | 'Cast Iron'
  | 'Asbestos Cement';

export interface BoqSettings {
  includeExcavation: boolean;
  includeFittings: boolean;
  fittingsPercent: number;
  includeContingency: boolean;
  contingencyPercent: number;
  includeTax: boolean;
  taxPercent: number;
  customerConnectionUnitPrice: number;
  excavationBaseRatePerM: number;
  tankConcreteCostPerM3: number;
  pumpBasePrice: number;
  pumpCostPerKw: number;
  defaultPumpPowerKw: number;
  pipePriceOverrides: Record<string, number>;
  valvePriceOverrides: Record<string, number>;
  itemPriceOverrides: Record<string, number>;
  customDiametersMm: number[];
  regionLabel: string;
}

export interface BoqLineItem {
  id: string;
  code: string;
  category: BoqCategory;
  descriptionId: string;
  descriptionEn: string;
  specification: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  assetCount: number;
  editableKey?: {
    kind: 'pipe' | 'valve' | 'customer' | 'excavation' | 'tank' | 'item';
    key: string;
  };
}

export interface BoqPipeSummaryRow {
  key: string;
  materialFamily: PipeMaterialFamily;
  nominalDiameterMm: number;
  pipeCount: number;
  totalLengthM: number;
  unitPricePerM: number;
  excavationRatePerM: number;
  pipeSubtotal: number;
  excavationSubtotal: number;
  combinedSubtotal: number;
}

export interface BoqZoneSummaryRow {
  zone: string;
  pipeCount: number;
  pipeLengthM: number;
  pumpCount: number;
  valveCount: number;
  tankCount: number;
  customerCount: number;
  estimatedDirectCost: number;
}

export interface BoqReport {
  items: BoqLineItem[];
  pipeBreakdown: BoqPipeSummaryRow[];
  zoneBreakdown: BoqZoneSummaryRow[];
  categoryTotals: Record<BoqCategory, number>;
  subtotalDirect: number;
  contingencyAmount: number;
  subtotalBeforeTax: number;
  taxAmount: number;
  grandTotal: number;
  totalPipeLengthM: number;
  totalTankVolumeM3: number;
  pipeCount: number;
  pumpCount: number;
  valveCount: number;
  tankCount: number;
  customerCount: number;
  costPerMeterPipe: number;
  costPerConnection: number;
  availableZones: string[];
  warningsId: string[];
  warningsEn: string[];
}

export interface BoqComputeOptions {
  settings?: Partial<BoqSettings>;
  zoneFilter?: string;
  selectedLinkIds?: Set<string>;
  selectedNodeIds?: Set<string>;
  selectedCustomerIds?: Set<string>;
}

export const BOQ_SETTINGS_STORAGE_KEY = 'indopanet_boq_settings_v1';

/**
 * Standard Indonesian nominal pipe diameters (mm) used for pricing brackets.
 */
export const STANDARD_PRICE_DIAMETERS_MM = [
  50, 63, 75, 90, 100, 150, 200, 250, 300, 400, 500, 600, 700, 800, 900, 1000, 1200,
];

/**
 * Indicative baseline supply + installation prices (IDR / meter) based on typical
 * municipal water distribution references. Editable by user.
 */
export const BASE_PIPE_UNIT_PRICES_IDR: Record<PipeMaterialFamily, Record<number, number>> = {
  PVC: {
    50: 85_000,
    63: 115_000,
    75: 145_000,
    90: 185_000,
    100: 215_000,
    150: 365_000,
    200: 560_000,
    250: 785_000,
    300: 1_050_000,
    400: 1_650_000,
    500: 2_350_000,
    600: 3_150_000,
    700: 4_050_000,
    800: 5_050_000,
    900: 6_150_000,
    1000: 7_350_000,
    1200: 9_950_000,
  },
  HDPE: {
    50: 98_000,
    63: 132_000,
    75: 168_000,
    90: 215_000,
    100: 255_000,
    150: 445_000,
    200: 695_000,
    250: 980_000,
    300: 1_320_000,
    400: 2_120_000,
    500: 3_050_000,
    600: 4_150_000,
    700: 5_400_000,
    800: 6_800_000,
    900: 8_350_000,
    1000: 10_050_000,
    1200: 13_800_000,
  },
  'Ductile Iron': {
    50: 360_000,
    63: 410_000,
    75: 470_000,
    90: 530_000,
    100: 590_000,
    150: 880_000,
    200: 1_240_000,
    250: 1_650_000,
    300: 2_150_000,
    400: 3_250_000,
    500: 4_550_000,
    600: 6_100_000,
    700: 7_750_000,
    800: 9_600_000,
    900: 11_600_000,
    1000: 13_800_000,
    1200: 18_700_000,
  },
  Steel: {
    50: 320_000,
    63: 370_000,
    75: 430_000,
    90: 495_000,
    100: 560_000,
    150: 820_000,
    200: 1_150_000,
    250: 1_520_000,
    300: 1_960_000,
    400: 2_980_000,
    500: 4_180_000,
    600: 5_550_000,
    700: 7_050_000,
    800: 8_700_000,
    900: 10_500_000,
    1000: 12_450_000,
    1200: 16_800_000,
  },
  'Cast Iron': {
    50: 340_000,
    63: 390_000,
    75: 450_000,
    90: 510_000,
    100: 575_000,
    150: 850_000,
    200: 1_200_000,
    250: 1_580_000,
    300: 2_050_000,
    400: 3_100_000,
    500: 4_350_000,
    600: 5_850_000,
    700: 7_450_000,
    800: 9_200_000,
    900: 11_100_000,
    1000: 13_200_000,
    1200: 17_900_000,
  },
  'Asbestos Cement': {
    50: 120_000,
    63: 150_000,
    75: 185_000,
    90: 225_000,
    100: 265_000,
    150: 430_000,
    200: 650_000,
    250: 910_000,
    300: 1_220_000,
    400: 1_900_000,
    500: 2_720_000,
    600: 3_650_000,
    700: 4_700_000,
    800: 5_850_000,
    900: 7_100_000,
    1000: 8_450_000,
    1200: 11_400_000,
  },
};

const VALVE_TYPE_BASE_MULTIPLIER: Record<ValveType, number> = {
  PRV: 1.55,
  PSV: 1.5,
  FCV: 1.45,
  PBV: 1.35,
  TCV: 1.0,
  GPV: 1.25,
};

export function createDefaultBoqSettings(): BoqSettings {
  return {
    includeExcavation: true,
    includeFittings: true,
    fittingsPercent: 15,
    includeContingency: true,
    contingencyPercent: 5,
    includeTax: true,
    taxPercent: 11,
    customerConnectionUnitPrice: 1_850_000,
    excavationBaseRatePerM: 145_000,
    tankConcreteCostPerM3: 4_800_000,
    pumpBasePrice: 45_000_000,
    pumpCostPerKw: 4_200_000,
    defaultPumpPowerKw: 15,
    pipePriceOverrides: {},
    valvePriceOverrides: {},
    itemPriceOverrides: {},
    customDiametersMm: [],
    regionLabel: 'Standar Indikatif SPAM Indonesia',
  };
}

export function loadBoqSettings(): BoqSettings {
  const defaults = createDefaultBoqSettings();
  try {
    if (typeof window === 'undefined' || !window.localStorage) return defaults;
    const raw = window.localStorage.getItem(BOQ_SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<BoqSettings>;
    if (!parsed || typeof parsed !== 'object') return defaults;
    return {
      ...defaults,
      ...parsed,
      pipePriceOverrides:
        parsed.pipePriceOverrides && typeof parsed.pipePriceOverrides === 'object'
          ? parsed.pipePriceOverrides
          : {},
      valvePriceOverrides:
        parsed.valvePriceOverrides && typeof parsed.valvePriceOverrides === 'object'
          ? parsed.valvePriceOverrides
          : {},
      itemPriceOverrides:
        parsed.itemPriceOverrides && typeof parsed.itemPriceOverrides === 'object'
          ? parsed.itemPriceOverrides
          : {},
      customDiametersMm: Array.isArray(parsed.customDiametersMm)
        ? Array.from(
            new Set(
              parsed.customDiametersMm
                .map((d) => Math.round(Number(d)))
                .filter((d) => Number.isFinite(d) && d >= 10 && d <= 5000)
            )
          ).sort((a, b) => a - b)
        : [],
    };
  } catch {
    return defaults;
  }
}

export function saveBoqSettings(settings: BoqSettings): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(BOQ_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore quota or storage restriction errors
  }
}

export function normalizePipeMaterialFamily(material: string | undefined): PipeMaterialFamily {
  const m = (material || '').trim().toLowerCase();
  if (m.includes('hdpe') || m.includes('pe')) return 'HDPE';
  if (m.includes('ductile') || m === 'di') return 'Ductile Iron';
  if (m.includes('steel') || m.includes('baja') || m.includes('galv')) return 'Steel';
  if (m.includes('cast') || m === 'ci' || m.includes('besi tuang')) return 'Cast Iron';
  if (m.includes('asbestos') || m.includes('acp')) return 'Asbestos Cement';
  return 'PVC';
}

export function getEffectivePriceDiameters(
  settings?: Partial<BoqSettings>,
  extraDiametersMm: number[] = []
): number[] {
  const set = new Set<number>(STANDARD_PRICE_DIAMETERS_MM);
  for (const d of settings?.customDiametersMm ?? []) {
    const n = Math.round(Number(d));
    if (Number.isFinite(n) && n >= 10 && n <= 5000) set.add(n);
  }
  for (const d of extraDiametersMm) {
    const n = Math.round(Number(d));
    if (Number.isFinite(n) && n >= 10 && n <= 5000) set.add(n);
  }
  return Array.from(set).sort((a, b) => a - b);
}

export function snapNominalDiameterMm(
  diameterMm: number,
  availableDiameters: number[] = STANDARD_PRICE_DIAMETERS_MM
): number {
  const safe = Math.max(10, Number.isFinite(diameterMm) ? diameterMm : 100);
  const brackets =
    availableDiameters.length > 0 ? availableDiameters : STANDARD_PRICE_DIAMETERS_MM;
  let best = brackets[0];
  let bestDiff = Math.abs(safe - best);
  for (const d of brackets) {
    const diff = Math.abs(safe - d);
    if (diff < bestDiff) {
      bestDiff = diff;
      best = d;
    }
  }
  // Preserve exact nominal diameter if far from any standard/custom bracket
  // (e.g., transmission mains >1200 mm, small tertiary lines <50 mm, or custom sizes like 750 mm)
  if (bestDiff / Math.max(1, best) > 0.08) {
    return safe >= 100 ? Math.round(safe / 10) * 10 : Math.round(safe);
  }
  return best;
}

export function makePipePriceKey(family: PipeMaterialFamily, nominalDiameterMm: number): string {
  return `${family}|${nominalDiameterMm}`;
}

export function makeValvePriceKey(valveType: ValveType, nominalDiameterMm: number): string {
  return `${valveType}|${nominalDiameterMm}`;
}

export function getDefaultPipeUnitPricePerM(
  family: PipeMaterialFamily,
  diameterMm: number
): number {
  const table = BASE_PIPE_UNIT_PRICES_IDR[family];
  const d = Math.max(20, Number.isFinite(diameterMm) ? diameterMm : 100);
  if (table[d] !== undefined) return table[d];

  const keys = STANDARD_PRICE_DIAMETERS_MM;
  if (d <= keys[0]) {
    return Math.round((table[keys[0]] * Math.max(0.55, d / keys[0])) / 1000) * 1000;
  }
  if (d >= keys[keys.length - 1]) {
    const last = keys[keys.length - 1];
    return Math.round((table[last] * Math.pow(d / last, 1.35)) / 1000) * 1000;
  }
  for (let i = 0; i < keys.length - 1; i++) {
    const lo = keys[i];
    const hi = keys[i + 1];
    if (d >= lo && d <= hi) {
      const t = (d - lo) / (hi - lo);
      return Math.round((table[lo] + (table[hi] - table[lo]) * t) / 1000) * 1000;
    }
  }
  return table[100];
}

export function getExcavationRatePerM(diameterMm: number, baseRatePerM: number): number {
  const d = Math.max(50, Number.isFinite(diameterMm) ? diameterMm : 100);
  // Scales gently with trench width/depth as nominal diameter increases
  const factor = 1 + Math.max(0, (d - 100) / 350);
  return Math.round((baseRatePerM * factor) / 1000) * 1000;
}

export function getDefaultValveUnitPrice(valveType: ValveType, diameterMm: number): number {
  const d = Math.max(50, Number.isFinite(diameterMm) ? diameterMm : 100);
  const mult = VALVE_TYPE_BASE_MULTIPLIER[valveType] ?? 1.1;
  // Base gate/control valve + concrete valve chamber estimate
  const baseForDn = 4_800_000 * Math.pow(d / 100, 1.28);
  return Math.round((baseForDn * mult) / 10_000) * 10_000;
}

export function computeTankVolumeM3(tank: TankNode, isSI: boolean): number {
  const lenFactor = isSI ? 1 : 0.3048;
  const diamM = Math.max(0, tank.diameter) * lenFactor;
  const depthM = Math.max(0.5, tank.maxLevel - tank.minLevel) * lenFactor;
  return (Math.PI / 4) * diamM * diamM * depthM;
}

function getZoneName(rawTag: string | undefined): string {
  const clean = (rawTag || '').trim();
  return clean || 'Tanpa Zona';
}

export function formatIdr(value: number, compact = false): string {
  const safe = Number.isFinite(value) ? value : 0;
  if (compact) {
    const abs = Math.abs(safe);
    if (abs >= 1_000_000_000_000) {
      return `Rp ${(safe / 1_000_000_000_000).toLocaleString('id-ID', {
        maximumFractionDigits: 2,
      })} T`;
    }
    if (abs >= 1_000_000_000) {
      return `Rp ${(safe / 1_000_000_000).toLocaleString('id-ID', {
        maximumFractionDigits: 2,
      })} M`;
    }
    if (abs >= 1_000_000) {
      return `Rp ${(safe / 1_000_000).toLocaleString('id-ID', {
        maximumFractionDigits: 1,
      })} jt`;
    }
  }
  return `Rp ${Math.round(safe).toLocaleString('id-ID')}`;
}

export function computeBoqReport(
  network: HydraulicNetwork,
  options: BoqComputeOptions = {}
): BoqReport {
  const defaults = createDefaultBoqSettings();
  const settings: BoqSettings = {
    ...defaults,
    ...(options.settings || {}),
    pipePriceOverrides: {
      ...defaults.pipePriceOverrides,
      ...(options.settings?.pipePriceOverrides || {}),
    },
    valvePriceOverrides: {
      ...defaults.valvePriceOverrides,
      ...(options.settings?.valvePriceOverrides || {}),
    },
    itemPriceOverrides: {
      ...defaults.itemPriceOverrides,
      ...(options.settings?.itemPriceOverrides || {}),
    },
    customDiametersMm: Array.isArray(options.settings?.customDiametersMm)
      ? options.settings.customDiametersMm
      : defaults.customDiametersMm,
  };

  const effectiveDiameters = getEffectivePriceDiameters(settings);
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const isSI = conv.isSI;
  const lengthToMeters = isSI ? 1 : 0.3048;
  const diamToMm = isSI ? 1 : 25.4;

  const zoneFilter = options.zoneFilter?.trim() || '';
  const hasSelectionFilter = Boolean(
    (options.selectedLinkIds && options.selectedLinkIds.size > 0) ||
      (options.selectedNodeIds && options.selectedNodeIds.size > 0) ||
      (options.selectedCustomerIds && options.selectedCustomerIds.size > 0)
  );

  const availableZonesSet = new Set<string>();
  const zoneBuckets = new Map<string, BoqZoneSummaryRow>();
  const ensureZoneBucket = (z: string): BoqZoneSummaryRow => {
    let b = zoneBuckets.get(z);
    if (!b) {
      b = {
        zone: z,
        pipeCount: 0,
        pipeLengthM: 0,
        pumpCount: 0,
        valveCount: 0,
        tankCount: 0,
        customerCount: 0,
        estimatedDirectCost: 0,
      };
      zoneBuckets.set(z, b);
    }
    return b;
  };

  // Track zones across whole network first for filter dropdown
  for (const l of Object.values(network.links)) {
    availableZonesSet.add(getZoneName(l.tag));
  }
  for (const n of Object.values(network.nodes)) {
    if (n.type === 'tank') availableZonesSet.add(getZoneName(n.tag));
  }
  for (const cp of Object.values(network.customerPoints ?? {})) {
    availableZonesSet.add(getZoneName(cp.zone));
  }

  const pipeGroupMap = new Map<
    string,
    {
      materialFamily: PipeMaterialFamily;
      nominalDiameterMm: number;
      pipeCount: number;
      totalLengthM: number;
    }
  >();

  const valveGroupMap = new Map<
    string,
    {
      valveType: ValveType;
      nominalDiameterMm: number;
      count: number;
    }
  >();

  let pumpCount = 0;
  let totalPumpKw = 0;
  let tankCount = 0;
  let totalTankVolumeM3 = 0;
  let customerCount = 0;
  let pipeCount = 0;
  let totalPipeLengthM = 0;
  let missingMaterialCount = 0;
  let missingPumpPowerCount = 0;

  // Iterate links (pipes, pumps, valves)
  for (const link of Object.values(network.links)) {
    if (link.enabled === false) continue;
    if (hasSelectionFilter && !options.selectedLinkIds?.has(link.id)) continue;
    const zone = getZoneName(link.tag);
    if (zoneFilter && zone !== zoneFilter) continue;

    if (link.type === 'pipe') {
      const pipe = link as PipeLink;
      const lenM = Math.max(0, Number.isFinite(pipe.length) ? pipe.length : 0) * lengthToMeters;
      const rawDiamMm =
        (Number.isFinite(pipe.diameter) && pipe.diameter > 0 ? pipe.diameter : isSI ? 100 : 100 / 25.4) *
        diamToMm;
      const diamMm = Math.max(10, rawDiamMm);
      if (!pipe.material?.trim()) missingMaterialCount += 1;
      const family = normalizePipeMaterialFamily(pipe.material);
      const nominalMm = snapNominalDiameterMm(diamMm, effectiveDiameters);
      const key = makePipePriceKey(family, nominalMm);

      const prev = pipeGroupMap.get(key) ?? {
        materialFamily: family,
        nominalDiameterMm: nominalMm,
        pipeCount: 0,
        totalLengthM: 0,
      };
      prev.pipeCount += 1;
      prev.totalLengthM += lenM;
      pipeGroupMap.set(key, prev);

      pipeCount += 1;
      totalPipeLengthM += lenM;

      const unitPipe =
        settings.pipePriceOverrides[key] ?? getDefaultPipeUnitPricePerM(family, nominalMm);
      const unitExc = settings.includeExcavation
        ? getExcavationRatePerM(nominalMm, settings.excavationBaseRatePerM)
        : 0;
      const fitMult = settings.includeFittings ? 1 + Math.max(0, settings.fittingsPercent) / 100 : 1;

      const zb = ensureZoneBucket(zone);
      zb.pipeCount += 1;
      zb.pipeLengthM += lenM;
      zb.estimatedDirectCost += lenM * (unitPipe * fitMult + unitExc);
    } else if (link.type === 'pump') {
      const kw =
        typeof link.power === 'number' && Number.isFinite(link.power) && link.power > 0
          ? link.power
          : settings.defaultPumpPowerKw;
      if (!link.power || link.power <= 0) missingPumpPowerCount += 1;
      pumpCount += 1;
      totalPumpKw += kw;

      const estPumpPrice =
        settings.itemPriceOverrides['pump-avg'] ??
        settings.pumpBasePrice + kw * settings.pumpCostPerKw;
      const zb = ensureZoneBucket(zone);
      zb.pumpCount += 1;
      zb.estimatedDirectCost += estPumpPrice;
    } else if (link.type === 'valve') {
      const valve = link as ValveLink;
      const rawDiamMm =
        (Number.isFinite(valve.diameter) && valve.diameter > 0 ? valve.diameter : isSI ? 100 : 100 / 25.4) *
        diamToMm;
      const diamMm = Math.max(25, rawDiamMm);
      const nominalMm = snapNominalDiameterMm(diamMm, effectiveDiameters);
      const key = makeValvePriceKey(valve.valveType, nominalMm);
      const prev = valveGroupMap.get(key) ?? {
        valveType: valve.valveType,
        nominalDiameterMm: nominalMm,
        count: 0,
      };
      prev.count += 1;
      valveGroupMap.set(key, prev);

      const unitValve =
        settings.valvePriceOverrides[key] ?? getDefaultValveUnitPrice(valve.valveType, nominalMm);
      const zb = ensureZoneBucket(zone);
      zb.valveCount += 1;
      zb.estimatedDirectCost += unitValve;
    }
  }

  // Iterate storage tanks
  for (const node of Object.values(network.nodes)) {
    if (node.type !== 'tank' || node.enabled === false) continue;
    if (hasSelectionFilter && !options.selectedNodeIds?.has(node.id)) continue;
    const zone = getZoneName(node.tag);
    if (zoneFilter && zone !== zoneFilter) continue;

    const volM3 = computeTankVolumeM3(node, isSI);
    tankCount += 1;
    totalTankVolumeM3 += volM3;

    const zb = ensureZoneBucket(zone);
    zb.tankCount += 1;
    zb.estimatedDirectCost += volM3 * settings.tankConcreteCostPerM3;
  }

  // Iterate customer points (Sambungan Rumah / SR)
  for (const cp of Object.values(network.customerPoints ?? {})) {
    if (cp.enabled === false) continue;
    if (hasSelectionFilter && !options.selectedCustomerIds?.has(cp.id)) continue;
    const zone = getZoneName(cp.zone);
    if (zoneFilter && zone !== zoneFilter) continue;

    customerCount += 1;
    const zb = ensureZoneBucket(zone);
    zb.customerCount += 1;
    zb.estimatedDirectCost += settings.customerConnectionUnitPrice;
  }

  const pipeBreakdown: BoqPipeSummaryRow[] = Array.from(pipeGroupMap.entries())
    .map(([key, g]) => {
      const unitPricePerM =
        settings.pipePriceOverrides[key] ??
        getDefaultPipeUnitPricePerM(g.materialFamily, g.nominalDiameterMm);
      const excavationRatePerM = settings.includeExcavation
        ? getExcavationRatePerM(g.nominalDiameterMm, settings.excavationBaseRatePerM)
        : 0;
      const pipeSubtotal = Math.round(g.totalLengthM * unitPricePerM);
      const excavationSubtotal = Math.round(g.totalLengthM * excavationRatePerM);
      return {
        key,
        materialFamily: g.materialFamily,
        nominalDiameterMm: g.nominalDiameterMm,
        pipeCount: g.pipeCount,
        totalLengthM: g.totalLengthM,
        unitPricePerM,
        excavationRatePerM,
        pipeSubtotal,
        excavationSubtotal,
        combinedSubtotal: pipeSubtotal + excavationSubtotal,
      };
    })
    .sort((a, b) => {
      if (a.materialFamily !== b.materialFamily) {
        return a.materialFamily.localeCompare(b.materialFamily);
      }
      return a.nominalDiameterMm - b.nominalDiameterMm;
    });

  const items: BoqLineItem[] = [];
  const categoryTotals: Record<BoqCategory, number> = {
    pipe: 0,
    excavation: 0,
    fittings: 0,
    pump: 0,
    valve: 0,
    tank: 0,
    customer: 0,
    contingency: 0,
    tax: 0,
  };

  // A. Pipes
  pipeBreakdown.forEach((row, idx) => {
    const code = `A.${String(idx + 1).padStart(2, '0')}`;
    categoryTotals.pipe += row.pipeSubtotal;
    items.push({
      id: `pipe:${row.key}`,
      code,
      category: 'pipe',
      descriptionId: `Pengadaan & Pemasangan Pipa ${row.materialFamily} Ø${row.nominalDiameterMm} mm`,
      descriptionEn: `Supply & Install ${row.materialFamily} Pipe Ø${row.nominalDiameterMm} mm`,
      specification: `${row.pipeCount} segmen`,
      quantity: Number(row.totalLengthM.toFixed(2)),
      unit: 'm',
      unitPrice: row.unitPricePerM,
      totalPrice: row.pipeSubtotal,
      assetCount: row.pipeCount,
      editableKey: { kind: 'pipe', key: row.key },
    });
  });

  // B. Excavation & Bedding
  if (settings.includeExcavation && totalPipeLengthM > 0) {
    const totalExc = pipeBreakdown.reduce((sum, r) => sum + r.excavationSubtotal, 0);
    const avgExcRate = totalPipeLengthM > 0 ? Math.round(totalExc / totalPipeLengthM) : 0;
    categoryTotals.excavation = totalExc;
    items.push({
      id: 'excavation:all',
      code: 'B.01',
      category: 'excavation',
      descriptionId: 'Galian Tanah, Pasir Urug & Pemadatan Kembali',
      descriptionEn: 'Trench Excavation, Bedding Sand & Backfill',
      specification: 'Skala lebar galian sesuai Ø pipa',
      quantity: Number(totalPipeLengthM.toFixed(2)),
      unit: 'm',
      unitPrice: avgExcRate,
      totalPrice: totalExc,
      assetCount: pipeCount,
      editableKey: { kind: 'excavation', key: 'base' },
    });
  }

  // C. Fittings & Accessories
  if (settings.includeFittings && categoryTotals.pipe > 0 && settings.fittingsPercent > 0) {
    const fitTotal = Math.round(categoryTotals.pipe * (settings.fittingsPercent / 100));
    categoryTotals.fittings = fitTotal;
    items.push({
      id: 'fittings:pct',
      code: 'C.01',
      category: 'fittings',
      descriptionId: `Perlengkapan & Aksesoris Pipa (${settings.fittingsPercent}% nilai pipa)`,
      descriptionEn: `Pipe Fittings & Accessories (${settings.fittingsPercent}% of pipe cost)`,
      specification: 'Elbow, Tee, Reducer, Thrust Block',
      quantity: 1,
      unit: 'ls',
      unitPrice: fitTotal,
      totalPrice: fitTotal,
      assetCount: pipeCount,
    });
  }

  // D. Valves
  const sortedValves = Array.from(valveGroupMap.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  sortedValves.forEach(([key, v], idx) => {
    const unitPrice =
      settings.valvePriceOverrides[key] ?? getDefaultValveUnitPrice(v.valveType, v.nominalDiameterMm);
    const total = Math.round(v.count * unitPrice);
    categoryTotals.valve += total;
    items.push({
      id: `valve:${key}`,
      code: `D.${String(idx + 1).padStart(2, '0')}`,
      category: 'valve',
      descriptionId: `Katup ${v.valveType} Ø${v.nominalDiameterMm} mm + Bak Katup`,
      descriptionEn: `${v.valveType} Valve Ø${v.nominalDiameterMm} mm + Chamber`,
      specification: 'Termasuk flange & aksesoris',
      quantity: v.count,
      unit: 'unit',
      unitPrice,
      totalPrice: total,
      assetCount: v.count,
      editableKey: { kind: 'valve', key },
    });
  });

  // E. Pumps
  if (pumpCount > 0) {
    const avgKw = totalPumpKw / pumpCount;
    const defaultPumpPrice = Math.round(
      settings.pumpBasePrice + avgKw * settings.pumpCostPerKw
    );
    const unitPump = settings.itemPriceOverrides['pump-avg'] ?? defaultPumpPrice;
    const total = Math.round(pumpCount * unitPump);
    categoryTotals.pump = total;
    items.push({
      id: 'pump:all',
      code: 'E.01',
      category: 'pump',
      descriptionId: 'Unit Pompa Distribusi / Booster + Panel Listrik',
      descriptionEn: 'Distribution / Booster Pump Unit + Control Panel',
      specification: `Rata-rata ${avgKw.toFixed(1)} kW/unit`,
      quantity: pumpCount,
      unit: 'unit',
      unitPrice: unitPump,
      totalPrice: total,
      assetCount: pumpCount,
      editableKey: { kind: 'item', key: 'pump-avg' },
    });
  }

  // F. Tanks / Reservoir
  if (tankCount > 0 && totalTankVolumeM3 > 0) {
    const unitTank = settings.tankConcreteCostPerM3;
    const total = Math.round(totalTankVolumeM3 * unitTank);
    categoryTotals.tank = total;
    items.push({
      id: 'tank:all',
      code: 'F.01',
      category: 'tank',
      descriptionId: 'Konstruksi Reservoir / Tangki Air Beton',
      descriptionEn: 'Water Storage Tank / Reservoir Construction',
      specification: `${tankCount} unit tangki`,
      quantity: Number(totalTankVolumeM3.toFixed(1)),
      unit: 'm³',
      unitPrice: unitTank,
      totalPrice: total,
      assetCount: tankCount,
      editableKey: { kind: 'tank', key: 'concrete' },
    });
  }

  // G. Customer Connections (SR)
  if (customerCount > 0) {
    const unitSr = settings.customerConnectionUnitPrice;
    const total = Math.round(customerCount * unitSr);
    categoryTotals.customer = total;
    items.push({
      id: 'customer:sr',
      code: 'G.01',
      category: 'customer',
      descriptionId: 'Sambungan Rumah (SR) & Meter Air Pelanggan',
      descriptionEn: 'Customer Service Connections & Water Meters',
      specification: 'Clamp saddle, pipa dinas, meter ½"',
      quantity: customerCount,
      unit: 'SR',
      unitPrice: unitSr,
      totalPrice: total,
      assetCount: customerCount,
      editableKey: { kind: 'customer', key: 'sr' },
    });
  }

  const subtotalDirect =
    categoryTotals.pipe +
    categoryTotals.excavation +
    categoryTotals.fittings +
    categoryTotals.valve +
    categoryTotals.pump +
    categoryTotals.tank +
    categoryTotals.customer;

  const contingencyAmount =
    settings.includeContingency && settings.contingencyPercent > 0
      ? Math.round(subtotalDirect * (settings.contingencyPercent / 100))
      : 0;
  categoryTotals.contingency = contingencyAmount;

  const subtotalBeforeTax = subtotalDirect + contingencyAmount;

  const taxAmount =
    settings.includeTax && settings.taxPercent > 0
      ? Math.round(subtotalBeforeTax * (settings.taxPercent / 100))
      : 0;
  categoryTotals.tax = taxAmount;

  const grandTotal = subtotalBeforeTax + taxAmount;

  const zoneBreakdown = Array.from(zoneBuckets.values())
    .map((z) => ({
      ...z,
      pipeLengthM: Number(z.pipeLengthM.toFixed(2)),
      estimatedDirectCost: Math.round(z.estimatedDirectCost),
    }))
    .sort((a, b) => b.estimatedDirectCost - a.estimatedDirectCost);

  const warningsId: string[] = [];
  const warningsEn: string[] = [];
  if (missingMaterialCount > 0) {
    warningsId.push(
      `${missingMaterialCount} pipa belum memiliki atribut material; diasumsikan PVC SNI.`
    );
    warningsEn.push(
      `${missingMaterialCount} pipe(s) have no material attribute; defaulted to PVC.`
    );
  }
  if (missingPumpPowerCount > 0) {
    warningsId.push(
      `${missingPumpPowerCount} pompa belum memiliki nilai daya (kW); menggunakan asumsi ${settings.defaultPumpPowerKw} kW.`
    );
    warningsEn.push(
      `${missingPumpPowerCount} pump(s) have no power rating (kW); using default ${settings.defaultPumpPowerKw} kW.`
    );
  }
  if (!isSI) {
    warningsId.push(
      `Model memakai satuan ${network.options.flowUnits}; panjang dikonversi ke meter dan diameter ke mm untuk perhitungan harga Rp.`
    );
    warningsEn.push(
      `Model uses ${network.options.flowUnits}; lengths converted to meters and diameters to mm for IDR costing.`
    );
  }

  return {
    items,
    pipeBreakdown,
    zoneBreakdown,
    categoryTotals,
    subtotalDirect,
    contingencyAmount,
    subtotalBeforeTax,
    taxAmount,
    grandTotal,
    totalPipeLengthM: Number(totalPipeLengthM.toFixed(2)),
    totalTankVolumeM3: Number(totalTankVolumeM3.toFixed(2)),
    pipeCount,
    pumpCount,
    valveCount: sortedValves.reduce((s, [, v]) => s + v.count, 0),
    tankCount,
    customerCount,
    costPerMeterPipe: totalPipeLengthM > 0 ? Math.round(grandTotal / totalPipeLengthM) : 0,
    costPerConnection: customerCount > 0 ? Math.round(grandTotal / customerCount) : 0,
    availableZones: Array.from(availableZonesSet).sort((a, b) => a.localeCompare(b)),
    warningsId,
    warningsEn,
  };
}

export function exportBoqCsv(
  report: BoqReport,
  projectName: string,
  lang: 'id' | 'en' = 'id',
  settings?: BoqSettings
): string {
  const isEn = lang === 'en';
  const esc = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };

  const lines: string[] = [];
  lines.push([isEn ? 'Project' : 'Proyek', esc(projectName)].join(','));
  lines.push([isEn ? 'Price Reference' : 'Acuan Harga', esc(settings?.regionLabel || 'SPAM Indonesia')].join(','));
  lines.push('');
  lines.push(
    [
      isEn ? 'Code' : 'Kode',
      isEn ? 'Work Item' : 'Uraian Pekerjaan',
      isEn ? 'Specification' : 'Spesifikasi',
      isEn ? 'Quantity' : 'Volume',
      isEn ? 'Unit' : 'Satuan',
      isEn ? 'Unit Price (IDR)' : 'Harga Satuan (Rp)',
      isEn ? 'Total Price (IDR)' : 'Jumlah Harga (Rp)',
    ].join(',')
  );

  for (const item of report.items) {
    lines.push(
      [
        esc(item.code),
        esc(isEn ? item.descriptionEn : item.descriptionId),
        esc(item.specification),
        item.quantity,
        esc(item.unit),
        item.unitPrice,
        item.totalPrice,
      ].join(',')
    );
  }

  lines.push('');
  lines.push([isEn ? 'Direct Cost Subtotal' : 'Subtotal Pekerjaan Fisik', '', '', '', '', '', report.subtotalDirect].join(','));
  if (report.contingencyAmount > 0) {
    lines.push([isEn ? `Contingency (${settings?.contingencyPercent ?? 5}%)` : `Biaya Tak Terduga (${settings?.contingencyPercent ?? 5}%)`, '', '', '', '', '', report.contingencyAmount].join(','));
  }
  lines.push([isEn ? 'Subtotal Before Tax' : 'Subtotal Sebelum PPN', '', '', '', '', '', report.subtotalBeforeTax].join(','));
  if (report.taxAmount > 0) {
    lines.push([`PPN (${settings?.taxPercent ?? 11}%)`, '', '', '', '', '', report.taxAmount].join(','));
  }
  lines.push([isEn ? 'GRAND TOTAL (IDR)' : 'TOTAL RAB (Rp)', '', '', '', '', '', report.grandTotal].join(','));

  return lines.join('\n');
}
