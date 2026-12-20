import { HydraulicNetwork, PumpLink, SimulationResult } from './types';
import { getUnitConversion } from './units';

const GRAVITY = 9.80665; // m/s²
const WATER_DENSITY_KG_M3 = 998.2; // kg/m³

export interface PumpEnergyRow {
  pumpId: string;
  label: string;
  utilizationPct: number;
  activeHours: number;
  avgEfficiencyPct: number;
  totalVolumeM3: number;
  totalEnergyKwh: number;
  kwhPerM3: number;
  avgKw: number;
  peakKw: number;
  tariffPerKwh: number;
  energyCost: number;
  demandChargeCost: number;
  totalCost: number;
  projectedDailyKwh: number;
  projectedMonthlyCost: number;
  statusNote: 'ok' | 'low-eff' | 'high-peak' | 'idle';
}

export interface HourlyPowerPoint {
  timeHours: number;
  timeLabel: string;
  totalKw: number;
  totalFlowM3h: number;
}

export interface PumpEnergyReport {
  durationHours: number;
  tariffPerKwh: number;
  demandChargePerKw: number;
  pumpCount: number;
  activePumpCount: number;
  totalEnergyKwh: number;
  totalVolumeM3: number;
  avgKwhPerM3: number;
  peakTotalKw: number;
  totalEnergyCost: number;
  totalDemandCharge: number;
  totalCombinedCost: number;
  projectedDailyKwh: number;
  projectedMonthlyEnergyCost: number;
  projectedMonthlyTotalCost: number;
  rows: PumpEnergyRow[];
  hourlySeries: HourlyPowerPoint[];
}

function getPatternMultiplier(
  network: HydraulicNetwork,
  patternId: string | undefined,
  timeHours: number
): number {
  if (!patternId) return 1;
  const pat = network.patterns[patternId];
  if (!pat || !Array.isArray(pat.multipliers) || pat.multipliers.length === 0) return 1;
  const stepH = Math.max(0.25, network.options.patternTimestepHours || 1);
  const idx = Math.floor(timeHours / stepH) % pat.multipliers.length;
  const val = pat.multipliers[idx];
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 ? val : 1;
}

/**
 * Pure EPANET 2.2 Desktop–parity Pump Energy Report generator.
 * Computes per-pump utilization %, average efficiency %, specific energy (kWh/m³),
 * average & peak kW, energy cost, demand charge, and hourly kW load curve.
 */
export function computePumpEnergyReport(
  network: HydraulicNetwork,
  simResult: SimulationResult | null
): PumpEnergyReport {
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const headToM = conv.isSI ? 1 : 0.3048;
  const sg = Number.isFinite(network.options.specificGravity) && network.options.specificGravity > 0
    ? network.options.specificGravity
    : 1;
  const defaultTariff =
    Number.isFinite(network.options.energyCostPerKwh) && network.options.energyCostPerKwh >= 0
      ? network.options.energyCostPerKwh
      : 1444;
  const demandChargePerKw =
    Number.isFinite(network.options.demandCharge) && (network.options.demandCharge ?? 0) >= 0
      ? network.options.demandCharge ?? 0
      : 0;
  const defaultEffPct =
    Number.isFinite(network.options.pumpEfficiencyDefault) &&
    network.options.pumpEfficiencyDefault > 0
      ? network.options.pumpEfficiencyDefault
      : 75;

  const pumps = Object.values(network.links).filter(
    (l): l is PumpLink => l.type === 'pump' && l.enabled !== false
  );
  const timesteps = simResult?.timesteps ?? [];

  if (timesteps.length === 0 || pumps.length === 0) {
    return {
      durationHours: 0,
      tariffPerKwh: defaultTariff,
      demandChargePerKw,
      pumpCount: pumps.length,
      activePumpCount: 0,
      totalEnergyKwh: 0,
      totalVolumeM3: 0,
      avgKwhPerM3: 0,
      peakTotalKw: 0,
      totalEnergyCost: 0,
      totalDemandCharge: 0,
      totalCombinedCost: 0,
      projectedDailyKwh: 0,
      projectedMonthlyEnergyCost: 0,
      projectedMonthlyTotalCost: 0,
      rows: pumps.map((p) => ({
        pumpId: p.id,
        label: p.description || p.id,
        utilizationPct: 0,
        activeHours: 0,
        avgEfficiencyPct: p.efficiency > 0 ? p.efficiency : defaultEffPct,
        totalVolumeM3: 0,
        totalEnergyKwh: 0,
        kwhPerM3: 0,
        avgKw: 0,
        peakKw: 0,
        tariffPerKwh:
          typeof p.energyPrice === 'number' && p.energyPrice >= 0 ? p.energyPrice : defaultTariff,
        energyCost: 0,
        demandChargeCost: 0,
        totalCost: 0,
        projectedDailyKwh: 0,
        projectedMonthlyCost: 0,
        statusNote: 'idle',
      })),
      hourlySeries: [],
    };
  }

  // Compute timestep durations (handles single steady-state snapshot as 24h equivalent or 1h step)
  const stepDurations: number[] = timesteps.map((ts, i) => {
    if (timesteps.length === 1) {
      return network.options.durationHours > 0 ? network.options.durationHours : 1;
    }
    if (i < timesteps.length - 1) {
      const dt = timesteps[i + 1].timeHours - ts.timeHours;
      return dt > 0 ? dt : Math.max(0.25, network.options.hydraulicTimestepHours || 1);
    }
    const prevDt = ts.timeHours - timesteps[i - 1].timeHours;
    return prevDt > 0 ? prevDt : Math.max(0.25, network.options.hydraulicTimestepHours || 1);
  });

  // For EPS where the last timestep is the ending snapshot (e.g., 0..24h = 25 steps),
  // integrate over [0, T] using intervals up to last snapshot to avoid double-counting T+1.
  const integratedCount = timesteps.length > 1 ? timesteps.length - 1 : 1;
  const totalDurationHours = stepDurations
    .slice(0, integratedCount)
    .reduce((acc, d) => acc + d, 0);
  const safeDuration = Math.max(1e-6, totalDurationHours);
  const dailyScale = 24 / safeDuration;

  const hourlySeries: HourlyPowerPoint[] = [];
  let peakTotalKw = 0;

  const accByPump = new Map<
    string,
    {
      activeHours: number;
      effWeightedSum: number;
      effWeightTotal: number;
      volumeM3: number;
      energyKwh: number;
      peakKw: number;
      energyCost: number;
      kwActiveSum: number;
    }
  >();
  for (const p of pumps) {
    accByPump.set(p.id, {
      activeHours: 0,
      effWeightedSum: 0,
      effWeightTotal: 0,
      volumeM3: 0,
      energyKwh: 0,
      peakKw: 0,
      energyCost: 0,
      kwActiveSum: 0,
    });
  }

  for (let i = 0; i < timesteps.length; i++) {
    const ts = timesteps[i];
    const shouldIntegrate = i < integratedCount;
    const dt = shouldIntegrate ? stepDurations[i] : 0;

    let stepKw = 0;
    let stepFlowM3h = 0;

    for (const pump of pumps) {
      const lr = ts.links[pump.id];
      const isRunning =
        Boolean(lr) &&
        (lr.status === 'Open' || lr.status === 'Active') &&
        Math.abs(lr.flow) > 1e-6;
      if (!lr || !isRunning) continue;

      const flowM3s = Math.abs(lr.flow) * conv.flowToM3s;
      const flowM3h = flowM3s * 3600;
      const effPct =
        typeof lr.pumpEfficiency === 'number' && lr.pumpEfficiency > 1
          ? lr.pumpEfficiency
          : pump.efficiency > 1
            ? pump.efficiency
            : defaultEffPct;

      let kw =
        typeof lr.pumpPowerKw === 'number' && Number.isFinite(lr.pumpPowerKw) && lr.pumpPowerKw > 0
          ? lr.pumpPowerKw
          : 0;
      if (kw <= 0) {
        const fromHead = ts.nodes[pump.fromNode]?.head ?? 0;
        const toHead = ts.nodes[pump.toNode]?.head ?? 0;
        const headGainM = Math.max(0, (toHead - fromHead) * headToM);
        const effFrac = Math.max(0.05, effPct / 100);
        if (headGainM > 0) {
          kw = (WATER_DENSITY_KG_M3 * sg * GRAVITY * flowM3s * headGainM) / (effFrac * 1000);
        } else if (pump.power && pump.power > 0) {
          kw = conv.isSI ? pump.power : pump.power * 0.7457; // hp -> kW
        }
      }

      stepKw += kw;
      stepFlowM3h += flowM3h;

      const acc = accByPump.get(pump.id)!;
      if (kw > acc.peakKw) acc.peakKw = kw;

      if (shouldIntegrate && dt > 0) {
        const basePrice =
          typeof pump.energyPrice === 'number' && pump.energyPrice >= 0
            ? pump.energyPrice
            : defaultTariff;
        const priceMult = getPatternMultiplier(network, pump.energyPatternId, ts.timeHours);
        const kwh = kw * dt;

        acc.activeHours += dt;
        acc.volumeM3 += flowM3h * dt;
        acc.energyKwh += kwh;
        acc.kwActiveSum += kwh;
        acc.effWeightedSum += effPct * Math.max(kwh, dt);
        acc.effWeightTotal += Math.max(kwh, dt);
        acc.energyCost += kwh * basePrice * priceMult;
      }
    }

    if (stepKw > peakTotalKw) peakTotalKw = stepKw;
    hourlySeries.push({
      timeHours: ts.timeHours,
      timeLabel: ts.timeLabel,
      totalKw: Number(stepKw.toFixed(2)),
      totalFlowM3h: Number(stepFlowM3h.toFixed(2)),
    });
  }

  let totalEnergyKwh = 0;
  let totalVolumeM3 = 0;
  let totalEnergyCost = 0;
  let totalDemandCharge = 0;
  let activePumpCount = 0;

  const rows: PumpEnergyRow[] = pumps.map((p) => {
    const acc = accByPump.get(p.id)!;
    const utilizationPct = Math.min(100, (acc.activeHours / safeDuration) * 100);
    const avgEfficiencyPct =
      acc.effWeightTotal > 0
        ? acc.effWeightedSum / acc.effWeightTotal
        : p.efficiency > 0
          ? p.efficiency
          : defaultEffPct;
    const avgKw = acc.activeHours > 0 ? acc.kwActiveSum / acc.activeHours : 0;
    const kwhPerM3 = acc.volumeM3 > 0 ? acc.energyKwh / acc.volumeM3 : 0;
    const tariffPerKwh =
      typeof p.energyPrice === 'number' && p.energyPrice >= 0 ? p.energyPrice : defaultTariff;
    const demandChargeCost = acc.peakKw * demandChargePerKw;
    const totalCost = acc.energyCost + demandChargeCost;
    const projectedDailyKwh = acc.energyKwh * dailyScale;
    const projectedMonthlyCost = acc.energyCost * dailyScale * 30 + demandChargeCost;

    let statusNote: PumpEnergyRow['statusNote'] = 'ok';
    if (acc.activeHours <= 0 || acc.energyKwh <= 0) statusNote = 'idle';
    else if (avgEfficiencyPct < 55) statusNote = 'low-eff';
    else if (avgKw > 0 && acc.peakKw > avgKw * 1.45) statusNote = 'high-peak';

    if (acc.activeHours > 0) activePumpCount++;
    totalEnergyKwh += acc.energyKwh;
    totalVolumeM3 += acc.volumeM3;
    totalEnergyCost += acc.energyCost;
    totalDemandCharge += demandChargeCost;

    return {
      pumpId: p.id,
      label: p.description || p.id,
      utilizationPct,
      activeHours: acc.activeHours,
      avgEfficiencyPct,
      totalVolumeM3: acc.volumeM3,
      totalEnergyKwh: acc.energyKwh,
      kwhPerM3,
      avgKw,
      peakKw: acc.peakKw,
      tariffPerKwh,
      energyCost: acc.energyCost,
      demandChargeCost,
      totalCost,
      projectedDailyKwh,
      projectedMonthlyCost,
      statusNote,
    };
  });

  const avgKwhPerM3 = totalVolumeM3 > 0 ? totalEnergyKwh / totalVolumeM3 : 0;
  const projectedDailyKwh = totalEnergyKwh * dailyScale;
  const projectedMonthlyEnergyCost = totalEnergyCost * dailyScale * 30;
  const projectedMonthlyTotalCost = projectedMonthlyEnergyCost + totalDemandCharge;

  return {
    durationHours: totalDurationHours,
    tariffPerKwh: defaultTariff,
    demandChargePerKw,
    pumpCount: pumps.length,
    activePumpCount,
    totalEnergyKwh,
    totalVolumeM3,
    avgKwhPerM3,
    peakTotalKw,
    totalEnergyCost,
    totalDemandCharge,
    totalCombinedCost: totalEnergyCost + totalDemandCharge,
    projectedDailyKwh,
    projectedMonthlyEnergyCost,
    projectedMonthlyTotalCost,
    rows: rows.sort((a, b) => b.totalEnergyKwh - a.totalEnergyKwh),
    hourlySeries,
  };
}

export function exportPumpEnergyCsv(report: PumpEnergyReport, lang: 'id' | 'en'): string {
  const header =
    lang === 'en'
      ? [
          'Pump ID',
          'Label',
          'Utilization (%)',
          'Active Hours',
          'Avg Efficiency (%)',
          'Volume (m3)',
          'Energy (kWh)',
          'kWh/m3',
          'Avg kW',
          'Peak kW',
          'Energy Cost',
          'Demand Charge',
          'Projected Monthly Cost',
        ]
      : [
          'ID Pompa',
          'Label',
          'Utilisasi (%)',
          'Jam Operasi',
          'Efisiensi Rata2 (%)',
          'Volume (m3)',
          'Energi (kWh)',
          'kWh/m3',
          'kW Rata2',
          'kW Puncak',
          'Biaya Energi',
          'Demand Charge',
          'Proyeksi Biaya/Bln',
        ];
  const lines = [header.join(',')];
  for (const r of report.rows) {
    lines.push(
      [
        r.pumpId,
        `"${r.label.replace(/"/g, '""')}"`,
        r.utilizationPct.toFixed(1),
        r.activeHours.toFixed(1),
        r.avgEfficiencyPct.toFixed(1),
        r.totalVolumeM3.toFixed(1),
        r.totalEnergyKwh.toFixed(2),
        r.kwhPerM3.toFixed(4),
        r.avgKw.toFixed(2),
        r.peakKw.toFixed(2),
        Math.round(r.energyCost),
        Math.round(r.demandChargeCost),
        Math.round(r.projectedMonthlyCost),
      ].join(',')
    );
  }
  return lines.join('\n');
}
