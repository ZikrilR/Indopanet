import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPumpScheduleToNetwork,
  buildPlnTariffPattern,
  createDefaultPlnTariffConfig,
  isHourInWbp,
  PLN_TARIFF_PATTERN_ID,
  runPumpScheduleOptimization,
} from './pumpScheduler';
import { createDefaultOptions } from './inpParser';
import { runEpanetWasmCore } from './epanetRunnerCore';
import { HydraulicNetwork } from './types';

function makePumpedTankNetwork(): HydraulicNetwork {
  return {
    id: 'pump-sched-net',
    name: 'PDAM Pompa Tangki Uji',
    description: '24h pumped storage tank supplying gravity distribution',
    options: {
      ...createDefaultOptions(),
      flowUnits: 'LPS',
      durationHours: 24,
      hydraulicTimestepHours: 1,
      reportTimestepHours: 1,
      patternTimestepHours: 1,
    },
    patterns: {
      'PAT-DEM': {
        id: 'PAT-DEM',
        description: 'Pola beban 24 jam',
        multipliers: [
          0.6, 0.5, 0.5, 0.6, 0.8, 1.1,
          1.3, 1.2, 1.0, 0.9, 0.9, 1.0,
          1.0, 0.9, 0.9, 1.0, 1.2, 1.3,
          1.2, 1.0, 0.9, 0.8, 0.7, 0.6,
        ],
      },
    },
    curves: {
      'PUMP-C1': {
        id: 'PUMP-C1',
        curveType: 'PUMP',
        description: 'Kurva pompa uji',
        points: [
          { x: 0, y: 55 },
          { x: 18, y: 42 },
          { x: 30, y: 25 },
        ],
      },
    },
    controls: [],
    nodes: {
      'R-1': { id: 'R-1', type: 'reservoir', lat: -6.91, lng: 107.61, elevation: 10, head: 10 },
      'J-P': { id: 'J-P', type: 'junction', lat: -6.911, lng: 107.611, elevation: 10, baseDemand: 0 },
      'T-1': {
        id: 'T-1',
        type: 'tank',
        lat: -6.912,
        lng: 107.612,
        elevation: 40,
        initLevel: 5.0,
        minLevel: 0.5,
        maxLevel: 6.0,
        diameter: 14,
        minVolume: 0,
      },
      'J-1': {
        id: 'J-1',
        type: 'junction',
        lat: -6.914,
        lng: 107.614,
        elevation: 15,
        baseDemand: 6,
        patternId: 'PAT-DEM',
      },
    },
    links: {
      'PM-1': {
        id: 'PM-1',
        type: 'pump',
        fromNode: 'R-1',
        toNode: 'J-P',
        vertices: [],
        pumpType: '3-point',
        curveId: 'PUMP-C1',
        speed: 1,
        efficiency: 75,
        status: 'Open',
      },
      'P-1': {
        id: 'P-1',
        type: 'pipe',
        fromNode: 'J-P',
        toNode: 'T-1',
        vertices: [],
        length: 250,
        diameter: 200,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
      },
      'P-2': {
        id: 'P-2',
        type: 'pipe',
        fromNode: 'T-1',
        toNode: 'J-1',
        vertices: [],
        length: 300,
        diameter: 200,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
      },
    },
  };
}

describe('Tahap 11 — PLN WBP/LWBP Pump Schedule Optimizer', () => {
  it('handles same-day and overnight WBP window boundaries correctly', () => {
    assert.equal(isHourInWbp(16.9, 17, 22), false);
    assert.equal(isHourInWbp(17, 17, 22), true);
    assert.equal(isHourInWbp(21.5, 17, 22), true);
    assert.equal(isHourInWbp(22, 17, 22), false);

    // Overnight wrap
    assert.equal(isHourInWbp(23, 22, 5), true);
    assert.equal(isHourInWbp(3, 22, 5), true);
    assert.equal(isHourInWbp(6, 22, 5), false);
  });

  it('builds 24-hour PLN tariff pattern relative to LWBP base rate', () => {
    const tariff = createDefaultPlnTariffConfig();
    const pat = buildPlnTariffPattern(tariff);
    assert.equal(pat.id, PLN_TARIFF_PATTERN_ID);
    assert.equal(pat.multipliers.length, 24);
    assert.equal(pat.multipliers[10], 1);
    assert.ok(pat.multipliers[18] > 1.49 && pat.multipliers[18] < 1.51);
  });

  it('evaluates WBP peak-shaving candidates in real EPANET 2.2 WASM and reduces PLN cost safely', async () => {
    const net = makePumpedTankNetwork();
    const tariff = {
      ...createDefaultPlnTariffConfig(),
      minPressureM: 10,
      minTankPercent: 15,
    };
    const report = await runPumpScheduleOptimization(net, {
      tariff,
      evaluateSimulation: (candidate) => runEpanetWasmCore(candidate),
    });

    assert.ok(report.candidates.length >= 3);
    assert.equal(report.pumpIds.length, 1);
    assert.ok(report.baseline.metrics.wbpEnergyKwh > 0);
    assert.equal(report.recommended.metrics.feasible, true);
    assert.ok(report.recommended.savingsDailyIdr >= 0);

    // Apply preserves user rules and attaches tariff pattern immutably
    const userRule = { id: 'user_keep_1', enabled: true, text: 'LINK P-2 OPEN AT TIME 0' };
    const netWithRule = { ...net, controls: [userRule] };
    const applied = applyPumpScheduleToNetwork(netWithRule, report.recommended, tariff);
    assert.ok(applied.patterns[PLN_TARIFF_PATTERN_ID]);
    assert.equal(applied.options.energyPricePatternId, PLN_TARIFF_PATTERN_ID);
    assert.ok(applied.controls.some((c) => c.id === 'user_keep_1'));
    // Original untouched
    assert.equal(netWithRule.patterns[PLN_TARIFF_PATTERN_ID], undefined);
  });
});
