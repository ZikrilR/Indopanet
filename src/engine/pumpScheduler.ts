/**
 * PLN WBP / LWBP Tariff-Aware Pump Schedule Optimizer.
 * Evaluates candidate peak-shaving EPANET ControlRule schedules in real EPANET 2.2 WASM,
 * honoring SPAM minimum pressure and minimum tank reserve constraints.
 * Strictly non-mutating until applied via `applyPumpScheduleToNetwork`.
 */

import { cloneNetworkForSandbox } from './epanetRunnerCore';
import {
  ControlRule,
  HydraulicNetwork,
  Pattern,
  PumpLink,
  SimulationResult,
} from './types';
import { getUnitConversion } from './units';

export const PLN_TARIFF_PATTERN_ID = 'PAT_TARIF_PLN';
export const PLN_MANAGED_RULE_PREFIX = 'pln_opt_';

export interface PlnTariffConfig {
  wbpRateIdrPerKwh: number; // Waktu Beban Puncak (peak), e.g. Rp 1.672/kWh
  lwbpRateIdrPerKwh: number; // Luar Waktu Beban Puncak (off-peak), e.g. Rp 1.115/kWh
  wbpStartHour: number; // 0..23 (default 17:00)
  wbpEndHour: number; // 0..23 (default 22:00)
  minPressureM: number; // Minimum allowable demand junction pressure (m)
  minTankPercent: number; // Minimum allowable tank reserve (%)
}

export interface HourlyTariffPoint {
  timeHours: number;
  hourOfDay: number;
  isWbp: boolean;
  rateIdrPerKwh: number;
  totalKw: number;
  stepEnergyKwh: number;
  stepCostIdr: number;
}

export interface ScheduleEvaluationMetrics {
  totalEnergyKwh: number;
  wbpEnergyKwh: number;
  lwbpEnergyKwh: number;
  totalCostIdr: number;
  projectedDailyCostIdr: number;
  projectedMonthlyCostIdr: number;
  peakKw: number;
  minPressureM: number;
  minTankPercent: number | null;
  feasible: boolean;
  hourlyPoints: HourlyTariffPoint[];
}

export interface PumpScheduleCandidate {
  id: string;
  labelId: string;
  labelEn: string;
  descriptionId: string;
  descriptionEn: string;
  rules: ControlRule[];
  metrics: ScheduleEvaluationMetrics;
  savingsDailyIdr: number;
  savingsMonthlyIdr: number;
  savingsPct: number;
}

export interface PumpScheduleOptimizationReport {
  tariff: PlnTariffConfig;
  durationHours: number;
  baseline: PumpScheduleCandidate;
  recommended: PumpScheduleCandidate;
  candidates: PumpScheduleCandidate[];
  evaluations: number;
  pumpIds: string[];
  notesId: string[];
  notesEn: string[];
}

export function createDefaultPlnTariffConfig(): PlnTariffConfig {
  return {
    wbpRateIdrPerKwh: 1672,
    lwbpRateIdrPerKwh: 1115,
    wbpStartHour: 17,
    wbpEndHour: 22,
    minPressureM: 10,
    minTankPercent: 20,
  };
}

/**
 * Checks if a given hour of day (0..23.99) falls inside the PLN WBP peak window.
 * Supports both same-day windows (17 -> 22) and overnight wrap-around (22 -> 05).
 */
export function isHourInWbp(
  hourOfDay: number,
  wbpStartHour: number,
  wbpEndHour: number
): boolean {
  const h = ((hourOfDay % 24) + 24) % 24;
  const start = ((wbpStartHour % 24) + 24) % 24;
  const end = ((wbpEndHour % 24) + 24) % 24;
  if (start === end) return false;
  if (start < end) return h >= start && h < end;
  return h >= start || h < end;
}

/**
 * Computes list of integer hours contained inside [wbpStartHour, wbpEndHour).
 */
function getWbpHoursList(startHour: number, endHour: number): number[] {
  const out: number[] = [];
  const s = ((Math.floor(startHour) % 24) + 24) % 24;
  const e = ((Math.floor(endHour) % 24) + 24) % 24;
  if (s === e) return out;
  let cur = s;
  for (let guard = 0; guard < 24 && cur !== e; guard += 1) {
    out.push(cur);
    cur = (cur + 1) % 24;
  }
  return out;
}

/**
 * Builds an EPANET 24-hour energy price pattern relative to LWBP base tariff.
 */
export function buildPlnTariffPattern(tariff: PlnTariffConfig): Pattern {
  const base = Math.max(1, tariff.lwbpRateIdrPerKwh);
  const wbpMult = Number((Math.max(0, tariff.wbpRateIdrPerKwh) / base).toFixed(4));
  const multipliers: number[] = [];
  for (let h = 0; h < 24; h += 1) {
    multipliers.push(isHourInWbp(h, tariff.wbpStartHour, tariff.wbpEndHour) ? wbpMult : 1);
  }
  return {
    id: PLN_TARIFF_PATTERN_ID,
    description: `Tarif PLN WBP (${tariff.wbpStartHour}:00–${tariff.wbpEndHour}:00) / LWBP`,
    multipliers,
  };
}

/**
 * Evaluates PLN WBP/LWBP electricity cost and hydraulic safety margins from a simulation result.
 */
export function evaluateSchedulePlnCost(
  network: HydraulicNetwork,
  sim: SimulationResult,
  tariff: PlnTariffConfig
): ScheduleEvaluationMetrics {
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const pressureToM = conv.isSI ? 1 : 0.70307;
  const headToM = conv.isSI ? 1 : 0.3048;
  const sg = Number.isFinite(network.options.specificGravity) && network.options.specificGravity > 0
    ? network.options.specificGravity
    : 1;
  const defaultEff =
    Number.isFinite(network.options.pumpEfficiencyDefault) &&
    network.options.pumpEfficiencyDefault > 0
      ? network.options.pumpEfficiencyDefault / 100
      : 0.75;

  const pumps = Object.values(network.links).filter(
    (l): l is PumpLink => l.type === 'pump' && l.enabled !== false
  );
  const junctions = Object.values(network.nodes).filter(
    (n) => n.type === 'junction' && n.enabled !== false
  );
  const demandJunctions = junctions.filter((j) => j.type === 'junction' && j.baseDemand > 0);
  const targetJunctions = demandJunctions.length > 0 ? demandJunctions : junctions;
  const tanks = Object.values(network.nodes).filter(
    (n) => n.type === 'tank' && n.enabled !== false
  );

  const steps = sim.timesteps;
  if (steps.length === 0) {
    return {
      totalEnergyKwh: 0,
      wbpEnergyKwh: 0,
      lwbpEnergyKwh: 0,
      totalCostIdr: 0,
      projectedDailyCostIdr: 0,
      projectedMonthlyCostIdr: 0,
      peakKw: 0,
      minPressureM: 0,
      minTankPercent: null,
      feasible: false,
      hourlyPoints: [],
    };
  }

  let totalEnergyKwh = 0;
  let wbpEnergyKwh = 0;
  let lwbpEnergyKwh = 0;
  let totalCostIdr = 0;
  let peakKw = 0;
  let minPressureM = Infinity;
  let minTankPercent: number | null = tanks.length > 0 ? Infinity : null;
  const hourlyPoints: HourlyTariffPoint[] = [];

  for (let i = 0; i < steps.length; i += 1) {
    const ts = steps[i];
    const dtHours =
      i < steps.length - 1
        ? Math.max(0, steps[i + 1].timeHours - ts.timeHours)
        : i > 0
          ? Math.max(0, ts.timeHours - steps[i - 1].timeHours)
          : 1;
    // Do not integrate zero-duration end-point double-counting when > 1 step
    const integrateDt = i === steps.length - 1 && steps.length > 1 ? 0 : dtHours;

    let stepKw = 0;
    for (const p of pumps) {
      const lr = ts.links[p.id];
      if (!lr || lr.status === 'Closed' || Math.abs(lr.flow) < 1e-6) continue;
      if (Number.isFinite(lr.pumpPowerKw) && (lr.pumpPowerKw ?? 0) >= 0) {
        stepKw += lr.pumpPowerKw ?? 0;
      } else {
        const flowM3s = Math.abs(lr.flow) * conv.flowToM3s;
        const headM = Math.max(0, Math.abs(lr.headloss) * headToM);
        const eff = Math.max(0.15, (lr.pumpEfficiency ?? defaultEff * 100) / 100);
        stepKw += (998.2 * 9.80665 * sg * flowM3s * headM) / (1000 * eff);
      }
    }

    if (stepKw > peakKw) peakKw = stepKw;
    const hourOfDay = ((ts.timeHours % 24) + 24) % 24;
    const inWbp = isHourInWbp(hourOfDay, tariff.wbpStartHour, tariff.wbpEndHour);
    const rate = inWbp ? tariff.wbpRateIdrPerKwh : tariff.lwbpRateIdrPerKwh;
    const stepEnergyKwh = stepKw * integrateDt;
    const stepCostIdr = stepEnergyKwh * rate;

    totalEnergyKwh += stepEnergyKwh;
    if (inWbp) wbpEnergyKwh += stepEnergyKwh;
    else lwbpEnergyKwh += stepEnergyKwh;
    totalCostIdr += stepCostIdr;

    hourlyPoints.push({
      timeHours: ts.timeHours,
      hourOfDay,
      isWbp: inWbp,
      rateIdrPerKwh: rate,
      totalKw: Number(stepKw.toFixed(2)),
      stepEnergyKwh: Number(stepEnergyKwh.toFixed(2)),
      stepCostIdr: Math.round(stepCostIdr),
    });

    for (const j of targetJunctions) {
      const nr = ts.nodes[j.id];
      if (nr && Number.isFinite(nr.pressure)) {
        const pM = nr.pressure * pressureToM;
        if (pM < minPressureM) minPressureM = pM;
      }
    }

    if (tanks.length > 0 && minTankPercent !== null) {
      for (const tk of tanks) {
        const nr = ts.nodes[tk.id];
        if (!nr || tk.type !== 'tank') continue;
        const pct =
          nr.tankPercent !== undefined && Number.isFinite(nr.tankPercent)
            ? nr.tankPercent
            : nr.tankLevel !== undefined && tk.maxLevel > tk.minLevel
              ? ((nr.tankLevel - tk.minLevel) / (tk.maxLevel - tk.minLevel)) * 100
              : 100;
        if (pct < minTankPercent) minTankPercent = pct;
      }
    }
  }

  const totalSpanHours =
    steps.length > 1
      ? Math.max(1, steps[steps.length - 1].timeHours - steps[0].timeHours)
      : Math.max(1, network.options.durationHours || 24);
  const dailyScale = 24 / totalSpanHours;
  const projectedDailyCostIdr = Math.round(totalCostIdr * dailyScale);
  const projectedMonthlyCostIdr = projectedDailyCostIdr * 30;
  const safeMinP = Number.isFinite(minPressureM) ? Number(minPressureM.toFixed(2)) : 0;
  const safeMinTank =
    minTankPercent !== null && Number.isFinite(minTankPercent)
      ? Number(minTankPercent.toFixed(1))
      : null;

  const pressureOk = safeMinP >= tariff.minPressureM - 0.05;
  const tankOk = safeMinTank === null || safeMinTank >= tariff.minTankPercent - 0.5;

  return {
    totalEnergyKwh: Number(totalEnergyKwh.toFixed(2)),
    wbpEnergyKwh: Number(wbpEnergyKwh.toFixed(2)),
    lwbpEnergyKwh: Number(lwbpEnergyKwh.toFixed(2)),
    totalCostIdr: Math.round(totalCostIdr),
    projectedDailyCostIdr,
    projectedMonthlyCostIdr,
    peakKw: Number(peakKw.toFixed(2)),
    minPressureM: safeMinP,
    minTankPercent: safeMinTank,
    feasible: pressureOk && tankOk,
    hourlyPoints,
  };
}

function buildOffWindowRules(
  pumpIds: string[],
  offStartHour: number,
  offEndHour: number,
  tag: string
): ControlRule[] {
  const rules: ControlRule[] = [];
  for (const pid of pumpIds) {
    rules.push({
      id: `${PLN_MANAGED_RULE_PREFIX}${tag}_${pid}_off`,
      enabled: true,
      text: `LINK ${pid} CLOSED AT CLOCKTIME ${String(offStartHour).padStart(2, '0')}:00`,
    });
    rules.push({
      id: `${PLN_MANAGED_RULE_PREFIX}${tag}_${pid}_on`,
      enabled: true,
      text: `LINK ${pid} OPEN AT CLOCKTIME ${String(offEndHour).padStart(2, '0')}:00`,
    });
  }
  return rules;
}

function stripPlnManagedRules(controls: ControlRule[]): ControlRule[] {
  return controls.filter((c) => !c.id.startsWith(PLN_MANAGED_RULE_PREFIX));
}

export async function runPumpScheduleOptimization(
  network: HydraulicNetwork,
  opts: {
    tariff?: Partial<PlnTariffConfig>;
    evaluateSimulation: (net: HydraulicNetwork) => Promise<SimulationResult>;
    onProgress?: (pct: number, label: string) => void;
    shouldAbort?: () => boolean;
  }
): Promise<PumpScheduleOptimizationReport> {
  const tariff: PlnTariffConfig = {
    ...createDefaultPlnTariffConfig(),
    ...(opts.tariff ?? {}),
  };

  const pumps = Object.values(network.links).filter(
    (l): l is PumpLink => l.type === 'pump' && l.enabled !== false
  );
  const pumpIds = pumps.map((p) => p.id);
  const durationHours = Math.max(24, network.options.durationHours || 24);
  const wbpHours = getWbpHoursList(tariff.wbpStartHour, tariff.wbpEndHour);

  const notesId: string[] = [];
  const notesEn: string[] = [];

  if (pumpIds.length === 0) {
    const emptyMetrics: ScheduleEvaluationMetrics = {
      totalEnergyKwh: 0,
      wbpEnergyKwh: 0,
      lwbpEnergyKwh: 0,
      totalCostIdr: 0,
      projectedDailyCostIdr: 0,
      projectedMonthlyCostIdr: 0,
      peakKw: 0,
      minPressureM: 0,
      minTankPercent: null,
      feasible: true,
      hourlyPoints: [],
    };
    const base: PumpScheduleCandidate = {
      id: 'baseline',
      labelId: 'Jadwal Saat Ini',
      labelEn: 'Current Schedule',
      descriptionId: 'Tidak ada pompa aktif.',
      descriptionEn: 'No active pumps.',
      rules: [],
      metrics: emptyMetrics,
      savingsDailyIdr: 0,
      savingsMonthlyIdr: 0,
      savingsPct: 0,
    };
    return {
      tariff,
      durationHours,
      baseline: base,
      recommended: base,
      candidates: [base],
      evaluations: 0,
      pumpIds: [],
      notesId: ['Jaringan tidak memiliki pompa aktif.'],
      notesEn: ['Network has no active pumps.'],
    };
  }

  // Always evaluate on cloned 24h+ EPS horizon without mutating caller's network
  const makeEvalNet = (extraRules: ControlRule[]): HydraulicNetwork => {
    const clone = cloneNetworkForSandbox(network);
    clone.options = {
      ...clone.options,
      durationHours,
      hydraulicTimestepHours: Math.min(1, clone.options.hydraulicTimestepHours || 1),
      reportTimestepHours: Math.min(1, clone.options.reportTimestepHours || 1),
    };
    clone.controls = [...stripPlnManagedRules(clone.controls), ...extraRules];
    return clone;
  };

  // Build candidate schedule definitions
  const specs: Array<{
    id: string;
    labelId: string;
    labelEn: string;
    descriptionId: string;
    descriptionEn: string;
    rules: ControlRule[];
  }> = [
    {
      id: 'baseline',
      labelId: 'Operasi Saat Ini (Baseline)',
      labelEn: 'Current Operation (Baseline)',
      descriptionId: 'Pola nyala pompa eksisting tanpa pemangkasan WBP.',
      descriptionEn: 'Existing pump schedule with no WBP peak shaving.',
      rules: [],
    },
  ];

  if (wbpHours.length > 0) {
    const fullStart = wbpHours[0];
    const fullEnd = (wbpHours[wbpHours.length - 1] + 1) % 24;
    specs.push({
      id: 'full_wbp_off',
      labelId: `Padam Penuh WBP (${fullStart}:00–${fullEnd}:00)`,
      labelEn: `Full WBP Off (${fullStart}:00–${fullEnd}:00)`,
      descriptionId: `Mematikan seluruh pompa selama ${wbpHours.length} jam tarif puncak WBP.`,
      descriptionEn: `Turns all pumps off for all ${wbpHours.length} peak WBP hours.`,
      rules: buildOffWindowRules(pumpIds, fullStart, fullEnd, 'full'),
    });

    // Staggered shorter shutdowns inside WBP for tight tank reserve
    for (const dur of [3, 2, 1]) {
      if (dur >= wbpHours.length) continue;
      const start = wbpHours[wbpHours.length - dur];
      specs.push({
        id: `trim_wbp_${dur}h`,
        labelId: `Pangkas ${dur} Jam Puncak (${start}:00–${fullEnd}:00)`,
        labelEn: `Trim ${dur} Peak Hours (${start}:00–${fullEnd}:00)`,
        descriptionId: `Mematikan pompa selama ${dur} jam terakhir WBP agar cadangan tangki aman.`,
        descriptionEn: `Sheds pumps during the last ${dur} WBP hour(s) to preserve tank reserve.`,
        rules: buildOffWindowRules(pumpIds, start, fullEnd, `t${dur}`),
      });
    }

    // If multi-pump network, test keeping 1 lead pump active during full WBP
    if (pumpIds.length >= 2) {
      const shedPumps = pumpIds.slice(1);
      specs.push({
        id: 'stagger_lead_on',
        labelId: `Stagger WBP (${shedPumps.length} pompa istirahat)`,
        labelEn: `Stagger WBP (${shedPumps.length} pump(s) off)`,
        descriptionId: `Menjaga pompa utama ${pumpIds[0]} tetap menyala dan mematikan pompa pendamping saat WBP.`,
        descriptionEn: `Keeps lead pump ${pumpIds[0]} running while shedding auxiliary pumps during WBP.`,
        rules: buildOffWindowRules(shedPumps, fullStart, fullEnd, 'stg'),
      });
    }
  }

  let evaluations = 0;
  const candidates: PumpScheduleCandidate[] = [];
  let baselineMetrics: ScheduleEvaluationMetrics | null = null;

  for (let i = 0; i < specs.length; i += 1) {
    if (opts.shouldAbort?.()) break;
    const sp = specs[i];
    opts.onProgress?.(
      Math.round(((i + 1) / specs.length) * 95),
      `Evaluasi skenario ${sp.labelId}...`
    );
    const evalNet = makeEvalNet(sp.rules);
    const sim = await opts.evaluateSimulation(evalNet);
    evaluations += 1;
    const metrics = evaluateSchedulePlnCost(evalNet, sim, tariff);
    if (sp.id === 'baseline') baselineMetrics = metrics;

    const baseCost = baselineMetrics?.projectedDailyCostIdr ?? metrics.projectedDailyCostIdr;
    const savingsDailyIdr = baseCost - metrics.projectedDailyCostIdr;
    const savingsPct =
      baseCost > 0 ? Number(((savingsDailyIdr / baseCost) * 100).toFixed(1)) : 0;

    candidates.push({
      id: sp.id,
      labelId: sp.labelId,
      labelEn: sp.labelEn,
      descriptionId: sp.descriptionId,
      descriptionEn: sp.descriptionEn,
      rules: sp.rules,
      metrics,
      savingsDailyIdr,
      savingsMonthlyIdr: savingsDailyIdr * 30,
      savingsPct,
    });
  }

  const baseline = candidates[0];
  const feasibleCandidates = candidates.filter((c) => c.metrics.feasible);
  const pool = feasibleCandidates.length > 0 ? feasibleCandidates : [baseline];
  const recommended = [...pool].sort((a, b) => {
    const costDiff = a.metrics.projectedDailyCostIdr - b.metrics.projectedDailyCostIdr;
    if (Math.abs(costDiff) > 500) return costDiff;
    return b.metrics.minPressureM - a.metrics.minPressureM;
  })[0];

  if (recommended.id === 'baseline') {
    notesId.push(
      feasibleCandidates.length <= 1
        ? 'Pemangkasan pompa pada jam WBP berisiko menurunkan tekanan atau level tangki di bawah batas aman — jadwal saat ini dipertahankan.'
        : 'Jadwal saat ini sudah memberikan biaya listrik PLN terendah yang aman.'
    );
    notesEn.push(
      feasibleCandidates.length <= 1
        ? 'Shedding pumps during WBP would violate minimum pressure or tank reserve — keeping current schedule.'
        : 'Current schedule already achieves the lowest safe PLN electricity cost.'
    );
  } else {
    notesId.push(
      `Skenario "${recommended.labelId}" menghemat ${recommended.savingsPct}% (≈ Rp ${Math.round(recommended.savingsMonthlyIdr).toLocaleString('id-ID')}/bulan) dengan tekanan min ${recommended.metrics.minPressureM} m.`
    );
    notesEn.push(
      `"${recommended.labelEn}" saves ${recommended.savingsPct}% (≈ Rp ${Math.round(recommended.savingsMonthlyIdr).toLocaleString('en-US')}/month) while keeping min pressure ${recommended.metrics.minPressureM} m.`
    );
  }

  opts.onProgress?.(100, 'Penjadwalan selesai.');

  return {
    tariff,
    durationHours,
    baseline,
    recommended,
    candidates,
    evaluations,
    pumpIds,
    notesId,
    notesEn,
  };
}

/**
 * Applies the selected PLN WBP/LWBP tariff pattern & pump control rules onto a network (immutable for Undo/Redo).
 */
export function applyPumpScheduleToNetwork(
  network: HydraulicNetwork,
  candidate: PumpScheduleCandidate,
  tariff: PlnTariffConfig
): HydraulicNetwork {
  const tariffPattern = buildPlnTariffPattern(tariff);
  const nextControls = [
    ...stripPlnManagedRules(network.controls ?? []),
    ...candidate.rules.map((r) => ({ ...r })),
  ];
  return {
    ...network,
    patterns: {
      ...network.patterns,
      [tariffPattern.id]: tariffPattern,
    },
    controls: nextControls,
    options: {
      ...network.options,
      energyCostPerKwh: Math.max(0, Math.round(tariff.lwbpRateIdrPerKwh)),
      energyPricePatternId: tariffPattern.id,
      durationHours: Math.max(24, network.options.durationHours || 24),
    },
  };
}
