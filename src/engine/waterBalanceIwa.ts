import { HydraulicNetwork, SimulationResult } from './types';
import { getUnitConversion } from './units';

export interface IwaBalanceSettings {
  /** % of SIV for unbilled authorized consumption (hydrants, flushing, firefighting). */
  unbilledAuthorizedPct: number;
  /** % of SIV for apparent losses from meter inaccuracy & data handling. */
  apparentLossMeterPct: number;
  /** % of SIV for apparent losses from unauthorized/illegal connections. */
  apparentLossIllegalPct: number;
  /** % of SIV for physical/real losses (background leakage, bursts, overflow). */
  realLossPct: number;
  /** Use customerPoints.monthlyUsageM3 as Billed Authorized Consumption when available. */
  useCustomerMetersAsBilled: boolean;
  /** Average water tariff (IDR / m³) for NRW financial loss estimate. */
  tariffIdrPerM3: number;
  /** Reporting period in days (default 30 for monthly PDAM report). */
  periodDays: number;
  /** Average private service pipe length (m) for IWA UARL calculation. */
  avgServicePipeM: number;
}

export const IWA_SETTINGS_STORAGE_KEY = 'indopanet_iwa_settings_v1';

export function createDefaultIwaSettings(): IwaBalanceSettings {
  return {
    unbilledAuthorizedPct: 1.5,
    apparentLossMeterPct: 5.5,
    apparentLossIllegalPct: 3.5,
    realLossPct: 14.5,
    useCustomerMetersAsBilled: true,
    tariffIdrPerM3: 5500,
    periodDays: 30,
    avgServicePipeM: 10,
  };
}

export function loadIwaSettings(): IwaBalanceSettings {
  const defaults = createDefaultIwaSettings();
  if (typeof window === 'undefined' || !window.localStorage) return defaults;
  try {
    const raw = window.localStorage.getItem(IWA_SETTINGS_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<IwaBalanceSettings>;
    return {
      unbilledAuthorizedPct: clampPct(parsed.unbilledAuthorizedPct, defaults.unbilledAuthorizedPct),
      apparentLossMeterPct: clampPct(parsed.apparentLossMeterPct, defaults.apparentLossMeterPct),
      apparentLossIllegalPct: clampPct(parsed.apparentLossIllegalPct, defaults.apparentLossIllegalPct),
      realLossPct: clampPct(parsed.realLossPct, defaults.realLossPct),
      useCustomerMetersAsBilled:
        typeof parsed.useCustomerMetersAsBilled === 'boolean'
          ? parsed.useCustomerMetersAsBilled
          : defaults.useCustomerMetersAsBilled,
      tariffIdrPerM3: Math.max(0, Number(parsed.tariffIdrPerM3) || defaults.tariffIdrPerM3),
      periodDays: Math.max(1, Math.min(365, Math.round(Number(parsed.periodDays) || defaults.periodDays))),
      avgServicePipeM: Math.max(1, Math.min(100, Number(parsed.avgServicePipeM) || defaults.avgServicePipeM)),
    };
  } catch {
    return defaults;
  }
}

export function saveIwaSettings(settings: IwaBalanceSettings): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(IWA_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

function clampPct(val: unknown, fallback: number): number {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(90, n));
}

export interface DmaWaterBalanceRow {
  zone: string;
  junctionCount: number;
  pipeCount: number;
  pipeLengthKm: number;
  customerCount: number;
  avgPressureM: number;
  demandSharePct: number;
  sivM3Day: number;
  billedM3Day: number;
  unbilledAuthM3Day: number;
  apparentLossM3Day: number;
  realLossM3Day: number;
  nrwM3Day: number;
  nrwPct: number;
  monthlyRevenueLossIdr: number;
}

export type IliBand = 'A' | 'B' | 'C' | 'D' | 'N/A';

export interface IwaWaterBalanceReport {
  settings: IwaBalanceSettings;
  hasSimulation: boolean;
  timestepCount: number;
  /** True when billed consumption came from customerPoints.monthlyUsageM3. */
  usedCustomerMeters: boolean;
  /** True when raw customer metered total exceeded modeled SIV and was capped. */
  billedExceedsSupply: boolean;
  // Daily flows (m³/hari)
  systemInputVolumeM3Day: number;
  authorizedConsumptionM3Day: number;
  billedAuthorizedM3Day: number;
  unbilledAuthorizedM3Day: number;
  waterLossesM3Day: number;
  apparentLossesM3Day: number;
  apparentMeterM3Day: number;
  apparentIllegalM3Day: number;
  realLossesM3Day: number;
  revenueWaterM3Day: number;
  nonRevenueWaterM3Day: number;
  // Ratios (% of SIV)
  revenueWaterPct: number;
  nrwPct: number;
  authorizedPct: number;
  waterLossesPct: number;
  apparentLossesPct: number;
  realLossesPct: number;
  // Financial & Period Totals
  nrwM3Period: number;
  revenueWaterM3Period: number;
  estimatedRevenueLossIdr: number;
  // Infrastructure Leakage Index (IWA)
  totalPipeLengthKm: number;
  avgPressureM: number;
  serviceConnections: number;
  isEstimatedConnections: boolean;
  uarlLitersPerConnDay: number;
  carlLitersPerConnDay: number;
  ili: number;
  iliBand: IliBand;
  /** Target benchmark classification (20% NRW threshold). */
  nrwStatus: 'baik' | 'waspada' | 'kritis';
  dmaBreakdown: DmaWaterBalanceRow[];
}

function classifyIli(ili: number): IliBand {
  if (!Number.isFinite(ili) || ili <= 0) return 'N/A';
  if (ili < 2) return 'A';
  if (ili < 4) return 'B';
  if (ili < 8) return 'C';
  return 'D';
}

function classifyNrw(nrwPct: number): 'baik' | 'waspada' | 'kritis' {
  if (nrwPct <= 20) return 'baik';
  if (nrwPct <= 30) return 'waspada';
  return 'kritis';
}

function normalizeZoneName(raw?: string): string {
  const trimmed = (raw || '').trim();
  return trimmed.length > 0 ? trimmed : 'Umum / Tanpa Zona';
}

/**
 * Pure IWA Standard Water Balance & per-DMA NRW engine.
 * Guarantees exact conservation:
 *   SIV === Authorized + WaterLosses === RevenueWater + NonRevenueWater.
 */
export function computeIwaWaterBalance(
  network: HydraulicNetwork,
  simResult: SimulationResult | null,
  overrides: Partial<IwaBalanceSettings> = {}
): IwaWaterBalanceReport {
  const settings: IwaBalanceSettings = {
    ...createDefaultIwaSettings(),
    ...overrides,
  };

  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const flowToM3Day = conv.flowToM3s * 86_400;
  const lengthToKm = conv.lengthToM / 1000;
  const pressureToM = conv.pressurePerM > 0 ? 1 / conv.pressurePerM : 1;

  const hasSimulation = Boolean(simResult && simResult.timesteps.length > 0);
  const timesteps = simResult?.timesteps ?? [];

  // 1. Compute average System Input Volume (m³/hari) and per-junction average demand/pressure
  const junctionIds = Object.values(network.nodes)
    .filter((n) => n.type === 'junction')
    .map((n) => n.id);

  let totalSivM3Day = 0;
  const nodeAvgDemandM3Day: Record<string, number> = {};
  const nodeAvgPressureM: Record<string, number> = {};

  if (hasSimulation && timesteps.length > 0) {
    let sumSupply = 0;
    let sumDemandFallback = 0;
    for (const jId of junctionIds) {
      nodeAvgDemandM3Day[jId] = 0;
      nodeAvgPressureM[jId] = 0;
    }

    for (const ts of timesteps) {
      const supply = Number.isFinite(ts.totalSupply) && ts.totalSupply > 0 ? ts.totalSupply : 0;
      const demand = Number.isFinite(ts.totalDemand) && ts.totalDemand > 0 ? ts.totalDemand : 0;
      sumSupply += supply * flowToM3Day;
      sumDemandFallback += demand * flowToM3Day;

      for (const jId of junctionIds) {
        const nr = ts.nodes[jId];
        if (!nr) continue;
        nodeAvgDemandM3Day[jId] += Math.max(0, nr.demand) * flowToM3Day;
        if (Number.isFinite(nr.pressure)) {
          nodeAvgPressureM[jId] += nr.pressure * pressureToM;
        }
      }
    }

    const count = timesteps.length;
    totalSivM3Day = (sumSupply > 0 ? sumSupply : sumDemandFallback) / count;
    for (const jId of junctionIds) {
      nodeAvgDemandM3Day[jId] /= count;
      nodeAvgPressureM[jId] /= count;
    }
  } else {
    // Fallback before simulation: base demand sum from network nodes
    const mult = Number.isFinite(network.options.demandMultiplier)
      ? network.options.demandMultiplier
      : 1;
    for (const jId of junctionIds) {
      const node = network.nodes[jId];
      if (node && node.type === 'junction') {
        const d = Math.max(0, node.baseDemand * mult) * flowToM3Day;
        nodeAvgDemandM3Day[jId] = d;
        nodeAvgPressureM[jId] = 0;
        totalSivM3Day += d;
      }
    }
  }

  // 2. Customer meter billing data (optional real PDAM consumption)
  const customers = Object.values(network.customerPoints ?? {});
  let totalCustomerM3Day = 0;
  let meteredCustomerCount = 0;
  for (const cp of customers) {
    if (typeof cp.monthlyUsageM3 === 'number' && cp.monthlyUsageM3 > 0) {
      totalCustomerM3Day += cp.monthlyUsageM3 / 30;
      meteredCustomerCount++;
    }
  }

  // 3. Allocate exact IWA Water Balance components (m³/hari)
  const unbilledPct = clampPct(settings.unbilledAuthorizedPct, 1.5);
  const meterLossPct = clampPct(settings.apparentLossMeterPct, 5.5);
  const illegalLossPct = clampPct(settings.apparentLossIllegalPct, 3.5);
  const realLossPct = clampPct(settings.realLossPct, 14.5);

  let billedAuthorizedM3Day = 0;
  let unbilledAuthorizedM3Day = 0;
  let apparentMeterM3Day = 0;
  let apparentIllegalM3Day = 0;
  let realLossesM3Day = 0;
  let usedCustomerMeters = false;
  let billedExceedsSupply = false;

  if (totalSivM3Day > 0) {
    if (settings.useCustomerMetersAsBilled && meteredCustomerCount > 0 && totalCustomerM3Day > 0) {
      usedCustomerMeters = true;
      if (totalCustomerM3Day >= totalSivM3Day) {
        billedAuthorizedM3Day = totalSivM3Day;
        billedExceedsSupply = true;
      } else {
        billedAuthorizedM3Day = totalCustomerM3Day;
        const remainder = totalSivM3Day - billedAuthorizedM3Day;
        const sumLossWeights = Math.max(0.01, unbilledPct + meterLossPct + illegalLossPct + realLossPct);
        unbilledAuthorizedM3Day = remainder * (unbilledPct / sumLossWeights);
        apparentMeterM3Day = remainder * (meterLossPct / sumLossWeights);
        apparentIllegalM3Day = remainder * (illegalLossPct / sumLossWeights);
        realLossesM3Day =
          remainder - unbilledAuthorizedM3Day - apparentMeterM3Day - apparentIllegalM3Day;
      }
    } else {
      // Standard percentage-based breakdown against SIV
      const totalNonBilledPct = Math.min(95, unbilledPct + meterLossPct + illegalLossPct + realLossPct);
      const scale = totalNonBilledPct > 0 ? Math.min(1, totalNonBilledPct / (unbilledPct + meterLossPct + illegalLossPct + realLossPct)) : 1;
      unbilledAuthorizedM3Day = totalSivM3Day * ((unbilledPct * scale) / 100);
      apparentMeterM3Day = totalSivM3Day * ((meterLossPct * scale) / 100);
      apparentIllegalM3Day = totalSivM3Day * ((illegalLossPct * scale) / 100);
      realLossesM3Day = totalSivM3Day * ((realLossPct * scale) / 100);
      billedAuthorizedM3Day = Math.max(
        0,
        totalSivM3Day -
          unbilledAuthorizedM3Day -
          apparentMeterM3Day -
          apparentIllegalM3Day -
          realLossesM3Day
      );
    }
  }

  const authorizedConsumptionM3Day = billedAuthorizedM3Day + unbilledAuthorizedM3Day;
  const apparentLossesM3Day = apparentMeterM3Day + apparentIllegalM3Day;
  const waterLossesM3Day = apparentLossesM3Day + realLossesM3Day;
  const revenueWaterM3Day = billedAuthorizedM3Day;
  const nonRevenueWaterM3Day = unbilledAuthorizedM3Day + waterLossesM3Day;

  const pct = (part: number) => (totalSivM3Day > 0 ? (part / totalSivM3Day) * 100 : 0);
  const revenueWaterPct = pct(revenueWaterM3Day);
  const nrwPct = pct(nonRevenueWaterM3Day);
  const authorizedPct = pct(authorizedConsumptionM3Day);
  const waterLossesPct = pct(waterLossesM3Day);
  const apparentLossesPct = pct(apparentLossesM3Day);
  const realLossesPct = pct(realLossesM3Day);

  // 4. Infrastructure metrics (UARL, CARL, ILI)
  let totalPipeLengthKm = 0;
  for (const l of Object.values(network.links)) {
    if (l.type === 'pipe' && Number.isFinite(l.length)) {
      totalPipeLengthKm += Math.max(0, l.length) * lengthToKm;
    }
  }

  let pressureSum = 0;
  let pressureCount = 0;
  for (const jId of junctionIds) {
    const p = nodeAvgPressureM[jId];
    if (Number.isFinite(p) && p > 0) {
      pressureSum += p;
      pressureCount++;
    }
  }
  const avgPressureM = pressureCount > 0 ? pressureSum / pressureCount : 0;

  const isEstimatedConnections = customers.length === 0;
  const serviceConnections =
    customers.length > 0 ? customers.length : Math.max(1, junctionIds.length * 10);

  const lpKm = Math.max(0.001, settings.avgServicePipeM / 1000);
  // IWA Lambert UARL equation (L / connection / day)
  const uarlLitersPerConnDay =
    avgPressureM > 0
      ? (18 * (totalPipeLengthKm / serviceConnections) + 0.8 + 25 * lpKm) * avgPressureM
      : 0;
  const carlLitersPerConnDay = (realLossesM3Day * 1000) / serviceConnections;
  const ili = uarlLitersPerConnDay > 0 ? carlLitersPerConnDay / uarlLitersPerConnDay : 0;

  // 5. Per-DMA Zone breakdown
  const zoneBuckets = new Map<
    string,
    {
      junctionCount: number;
      pipeCount: number;
      pipeLengthKm: number;
      customerCount: number;
      pressureSum: number;
      pressureCount: number;
      nodeDemandM3Day: number;
      customerBilledM3Day: number;
    }
  >();

  const ensureBucket = (zoneName: string) => {
    let b = zoneBuckets.get(zoneName);
    if (!b) {
      b = {
        junctionCount: 0,
        pipeCount: 0,
        pipeLengthKm: 0,
        customerCount: 0,
        pressureSum: 0,
        pressureCount: 0,
        nodeDemandM3Day: 0,
        customerBilledM3Day: 0,
      };
      zoneBuckets.set(zoneName, b);
    }
    return b;
  };

  for (const jId of junctionIds) {
    const node = network.nodes[jId];
    const b = ensureBucket(normalizeZoneName(node?.tag));
    b.junctionCount++;
    b.nodeDemandM3Day += nodeAvgDemandM3Day[jId] || 0;
    const p = nodeAvgPressureM[jId];
    if (Number.isFinite(p) && p > 0) {
      b.pressureSum += p;
      b.pressureCount++;
    }
  }

  for (const l of Object.values(network.links)) {
    if (l.type !== 'pipe') continue;
    const pipeZone =
      (l.tag || '').trim() ||
      (network.nodes[l.toNode]?.tag || '').trim() ||
      (network.nodes[l.fromNode]?.tag || '').trim();
    const b = ensureBucket(normalizeZoneName(pipeZone));
    b.pipeCount++;
    b.pipeLengthKm += Math.max(0, l.length) * lengthToKm;
  }

  for (const cp of customers) {
    const fallbackZone = cp.allocatedNodeId
      ? network.nodes[cp.allocatedNodeId]?.tag
      : cp.allocatedPipeId
        ? network.links[cp.allocatedPipeId]?.tag
        : undefined;
    const b = ensureBucket(normalizeZoneName(cp.zone || fallbackZone));
    b.customerCount++;
    if (typeof cp.monthlyUsageM3 === 'number' && cp.monthlyUsageM3 > 0) {
      b.customerBilledM3Day += cp.monthlyUsageM3 / 30;
    }
  }

  const totalNodeDemandSum = Array.from(zoneBuckets.values()).reduce(
    (acc, b) => acc + b.nodeDemandM3Day,
    0
  );
  const totalZoneCount = Math.max(1, zoneBuckets.size);

  const dmaBreakdown: DmaWaterBalanceRow[] = Array.from(zoneBuckets.entries())
    .map(([zone, b]) => {
      const share =
        totalNodeDemandSum > 0
          ? b.nodeDemandM3Day / totalNodeDemandSum
          : 1 / totalZoneCount;
      const siv = totalSivM3Day * share;
      const avgP = b.pressureCount > 0 ? b.pressureSum / b.pressureCount : 0;

      let billed = 0;
      let unbilled = 0;
      let apparent = 0;
      let real = 0;

      if (usedCustomerMeters && totalCustomerM3Day > 0) {
        billed = Math.min(siv, b.customerBilledM3Day);
        const rem = Math.max(0, siv - billed);
        const wSum = Math.max(0.01, unbilledPct + meterLossPct + illegalLossPct + realLossPct);
        unbilled = rem * (unbilledPct / wSum);
        apparent = rem * ((meterLossPct + illegalLossPct) / wSum);
        real = rem - unbilled - apparent;
      } else {
        billed = billedAuthorizedM3Day * share;
        unbilled = unbilledAuthorizedM3Day * share;
        apparent = apparentLossesM3Day * share;
        real = realLossesM3Day * share;
      }

      const nrw = Math.max(0, siv - billed);
      return {
        zone,
        junctionCount: b.junctionCount,
        pipeCount: b.pipeCount,
        pipeLengthKm: b.pipeLengthKm,
        customerCount: b.customerCount,
        avgPressureM: avgP,
        demandSharePct: share * 100,
        sivM3Day: siv,
        billedM3Day: billed,
        unbilledAuthM3Day: unbilled,
        apparentLossM3Day: apparent,
        realLossM3Day: real,
        nrwM3Day: nrw,
        nrwPct: siv > 0 ? (nrw / siv) * 100 : 0,
        monthlyRevenueLossIdr: nrw * settings.periodDays * settings.tariffIdrPerM3,
      };
    })
    .sort((a, b) => b.sivM3Day - a.sivM3Day);

  const nrwM3Period = nonRevenueWaterM3Day * settings.periodDays;
  const revenueWaterM3Period = revenueWaterM3Day * settings.periodDays;
  const estimatedRevenueLossIdr = nrwM3Period * settings.tariffIdrPerM3;

  return {
    settings,
    hasSimulation,
    timestepCount: timesteps.length,
    usedCustomerMeters,
    billedExceedsSupply,
    systemInputVolumeM3Day: totalSivM3Day,
    authorizedConsumptionM3Day,
    billedAuthorizedM3Day,
    unbilledAuthorizedM3Day,
    waterLossesM3Day,
    apparentLossesM3Day,
    apparentMeterM3Day,
    apparentIllegalM3Day,
    realLossesM3Day,
    revenueWaterM3Day,
    nonRevenueWaterM3Day,
    revenueWaterPct,
    nrwPct,
    authorizedPct,
    waterLossesPct,
    apparentLossesPct,
    realLossesPct,
    nrwM3Period,
    revenueWaterM3Period,
    estimatedRevenueLossIdr,
    totalPipeLengthKm,
    avgPressureM,
    serviceConnections,
    isEstimatedConnections,
    uarlLitersPerConnDay,
    carlLitersPerConnDay,
    ili,
    iliBand: classifyIli(ili),
    nrwStatus: classifyNrw(nrwPct),
    dmaBreakdown,
  };
}

export function exportIwaBalanceCsv(
  report: IwaWaterBalanceReport,
  networkName: string,
  lang: 'id' | 'en' = 'id'
): string {
  const isEn = lang === 'en';
  const lines: string[] = [
    `${isEn ? 'IWA Water Balance & NRW Report' : 'Laporan Neraca Air IWA & NRW'},"${networkName.replace(/"/g, '""')}"`,
    `${isEn ? 'Component' : 'Komponen'},${isEn ? 'Volume (m3/day)' : 'Volume (m3/hari)'},${isEn ? 'Volume (period m3)' : 'Volume Periode (m3)'},${isEn ? '% of SIV' : '% dari SIV'}`,
    `${isEn ? 'System Input Volume (SIV)' : 'Volume Input Sistem (SIV)'},${report.systemInputVolumeM3Day.toFixed(2)},${(report.systemInputVolumeM3Day * report.settings.periodDays).toFixed(1)},100.0`,
    `${isEn ? 'Billed Authorized (Revenue Water)' : 'Konsumsi Resmi Berekening (Revenue Water)'},${report.billedAuthorizedM3Day.toFixed(2)},${report.revenueWaterM3Period.toFixed(1)},${report.revenueWaterPct.toFixed(1)}`,
    `${isEn ? 'Unbilled Authorized' : 'Konsumsi Resmi Tak Berekening'},${report.unbilledAuthorizedM3Day.toFixed(2)},${(report.unbilledAuthorizedM3Day * report.settings.periodDays).toFixed(1)},${(report.systemInputVolumeM3Day > 0 ? (report.unbilledAuthorizedM3Day / report.systemInputVolumeM3Day) * 100 : 0).toFixed(1)}`,
    `${isEn ? 'Apparent Losses (Commercial)' : 'Kehilangan Non-Fisik (Komersial)'},${report.apparentLossesM3Day.toFixed(2)},${(report.apparentLossesM3Day * report.settings.periodDays).toFixed(1)},${report.apparentLossesPct.toFixed(1)}`,
    `${isEn ? 'Real Losses (Physical)' : 'Kehilangan Fisik (Kebocoran)'},${report.realLossesM3Day.toFixed(2)},${(report.realLossesM3Day * report.settings.periodDays).toFixed(1)},${report.realLossesPct.toFixed(1)}`,
    `${isEn ? 'Non-Revenue Water (NRW)' : 'Air Tak Berekening (NRW)'},${report.nonRevenueWaterM3Day.toFixed(2)},${report.nrwM3Period.toFixed(1)},${report.nrwPct.toFixed(1)}`,
    `${isEn ? 'Estimated Revenue Loss (IDR)' : 'Estimasi Kehilangan Pendapatan (Rp)'},,,${Math.round(report.estimatedRevenueLossIdr)}`,
    `ILI,${report.ili.toFixed(2)},${report.iliBand},`,
    '',
    `${isEn ? 'DMA Zone' : 'Zona DMA'},${isEn ? 'Pipes (km)' : 'Pipa (km)'},${isEn ? 'Customers' : 'Pelanggan'},${isEn ? 'Avg Pressure (m)' : 'Tekanan Rata2 (m)'},SIV (m3/d),${isEn ? 'Billed (m3/d)' : 'Berekening (m3/d)'},NRW (m3/d),NRW (%),${isEn ? 'Est Loss (IDR)' : 'Est. Kerugian (Rp)'}`,
    ...report.dmaBreakdown.map(
      (z) =>
        `"${z.zone.replace(/"/g, '""')}",${z.pipeLengthKm.toFixed(3)},${z.customerCount},${z.avgPressureM.toFixed(2)},${z.sivM3Day.toFixed(2)},${z.billedM3Day.toFixed(2)},${z.nrwM3Day.toFixed(2)},${z.nrwPct.toFixed(1)},${Math.round(z.monthlyRevenueLossIdr)}`
    ),
  ];
  return lines.join('\n');
}
