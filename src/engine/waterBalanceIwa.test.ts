import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeIwaWaterBalance,
  createDefaultIwaSettings,
  exportIwaBalanceCsv,
} from './waterBalanceIwa';
import type { HydraulicNetwork, SimulationResult } from './types';

function makeDmaNetwork(withMeters = false): HydraulicNetwork {
  return {
    id: 'iwa-test',
    name: 'SPAM Kota Test',
    description: '',
    nodes: {
      'R-1': { id: 'R-1', type: 'reservoir', lat: -6.2, lng: 106.8, elevation: 60, head: 65 },
      'J-1': { id: 'J-1', type: 'junction', lat: -6.2, lng: 106.81, elevation: 20, baseDemand: 10, tag: 'DMA-Utara' },
      'J-2': { id: 'J-2', type: 'junction', lat: -6.21, lng: 106.81, elevation: 22, baseDemand: 15, tag: 'DMA-Selatan' },
    },
    links: {
      'P-1': {
        id: 'P-1',
        type: 'pipe',
        fromNode: 'R-1',
        toNode: 'J-1',
        length: 1200,
        diameter: 200,
        roughness: 130,
        minorLoss: 0,
        vertices: [],
        status: 'Open',
        tag: 'DMA-Utara',
      },
      'P-2': {
        id: 'P-2',
        type: 'pipe',
        fromNode: 'J-1',
        toNode: 'J-2',
        length: 800,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        vertices: [],
        status: 'Open',
        tag: 'DMA-Selatan',
      },
    },
    patterns: {},
    curves: {},
    customerPoints: withMeters
      ? {
          'CP-1': {
            id: 'CP-1',
            label: 'SR-01',
            lat: -6.2,
            lng: 106.81,
            baseDemand: 0.2,
            monthlyUsageM3: 18000, // 600 m³/day
            allocatedNodeId: 'J-1',
            zone: 'DMA-Utara',
          },
          'CP-2': {
            id: 'CP-2',
            label: 'SR-02',
            lat: -6.21,
            lng: 106.81,
            baseDemand: 0.3,
            monthlyUsageM3: 27000, // 900 m³/day
            allocatedNodeId: 'J-2',
            zone: 'DMA-Selatan',
          },
        }
      : {},
    zones: [],
    options: {
      flowUnits: 'LPS',
      headlossFormula: 'H-W',
      demandMultiplier: 1,
      durationHours: 0,
      hydraulicTimestepHours: 1,
      patternTimestepHours: 1,
      reportTimestepHours: 1,
      qualityType: 'NONE',
      chemicalName: 'Chlorine',
      defaultBulkCoeff: -0.5,
      defaultWallCoeff: -0.5,
      energyCostPerKwh: 1500,
      pumpEfficiencyDefault: 75,
      specificGravity: 1,
      viscosity: 1,
      trials: 40,
      accuracy: 0.001,
      emitterExponent: 0.5,
      startClockTime: '12:00 AM',
    },
    controls: [],
    rules: [],
  };
}

function makeSim(supplyLps = 25): SimulationResult {
  return {
    engineUsed: 'epanet-wasm',
    timesteps: [
      {
        timeHours: 0,
        timeLabel: '00:00',
        nodes: {
          'R-1': { head: 65, pressure: 0, demand: -supplyLps, waterAge: 0, quality: 0 },
          'J-1': { head: 55, pressure: 35, demand: 10, waterAge: 1, quality: 0 },
          'J-2': { head: 50, pressure: 28, demand: 15, waterAge: 2, quality: 0 },
        },
        links: {},
        totalDemand: supplyLps,
        totalSupply: supplyLps,
        minPressure: 28,
        maxPressure: 35,
        avgPressure: 31.5,
        maxVelocity: 1.1,
        totalPumpKw: 0,
        converged: true,
        iterations: 5,
        maxHeadError: 0.0001,
      },
    ],
    summary: {
      minPressure: 28,
      minPressureNodeId: 'J-2',
      maxPressure: 35,
      maxPressureNodeId: 'J-1',
      maxVelocity: 1.1,
      maxVelocityLinkId: 'P-1',
      totalDemandPeak: supplyLps,
      totalPumpEnergyKwh: 0,
      dailyEnergyCost: 0,
      negativePressureNodes: [],
      convergedAllSteps: true,
    },
    warnings: [],
    computeTimeMs: 2,
    reportText: '',
  };
}

test('computeIwaWaterBalance satisfies exact SIV conservation identity and ILI computation', () => {
  const net = makeDmaNetwork(false);
  const sim = makeSim(25); // 25 LPS = 2160 m³/day
  const report = computeIwaWaterBalance(net, sim, createDefaultIwaSettings());

  assert.ok(Math.abs(report.systemInputVolumeM3Day - 2160) < 0.01);
  assert.ok(
    Math.abs(
      report.authorizedConsumptionM3Day + report.waterLossesM3Day - report.systemInputVolumeM3Day
    ) < 0.01
  );
  assert.ok(
    Math.abs(
      report.revenueWaterM3Day + report.nonRevenueWaterM3Day - report.systemInputVolumeM3Day
    ) < 0.01
  );
  // Default NRW = 1.5 + 5.5 + 3.5 + 14.5 = 25%
  assert.ok(Math.abs(report.nrwPct - 25) < 0.01);
  assert.equal(report.nrwStatus, 'waspada');
  assert.equal(report.dmaBreakdown.length, 2);
  assert.ok(report.uarlLitersPerConnDay > 0);
  assert.ok(report.ili > 0);
  assert.equal(report.estimatedRevenueLossIdr, report.nonRevenueWaterM3Day * 30 * 5500);
});

test('computeIwaWaterBalance uses real customer monthlyUsageM3 when available and handles capping safely', () => {
  const net = makeDmaNetwork(true);
  const sim = makeSim(25); // 2160 m³/day supply vs 1500 m³/day billed customer meters
  const report = computeIwaWaterBalance(net, sim, {
    useCustomerMetersAsBilled: true,
    tariffIdrPerM3: 6000,
  });
  assert.equal(report.usedCustomerMeters, true);
  assert.equal(report.billedExceedsSupply, false);
  assert.ok(Math.abs(report.billedAuthorizedM3Day - 1500) < 0.01);
  assert.ok(Math.abs(report.nonRevenueWaterM3Day - 660) < 0.01);

  // If supply drops below customer billing, cap billed at SIV instead of negative NRW
  const tinySim = makeSim(10); // 864 m³/day
  const capped = computeIwaWaterBalance(net, tinySim, { useCustomerMetersAsBilled: true });
  assert.equal(capped.billedExceedsSupply, true);
  assert.equal(capped.nonRevenueWaterM3Day, 0);
});

test('exportIwaBalanceCsv emits Indonesian and English headers cleanly', () => {
  const net = makeDmaNetwork(false);
  const sim = makeSim(25);
  const report = computeIwaWaterBalance(net, sim);
  const csvId = exportIwaBalanceCsv(report, net.name, 'id');
  const csvEn = exportIwaBalanceCsv(report, net.name, 'en');
  assert.ok(csvId.includes('Air Tak Berekening (NRW)'));
  assert.ok(csvId.includes('DMA-Utara'));
  assert.ok(csvEn.includes('Non-Revenue Water (NRW)'));
  assert.ok(csvEn.includes('DMA-Selatan'));

  // Untagged pipe should inherit endpoint node zone tag instead of 0.00 km
  if (net.links['P-2'].type === 'pipe') net.links['P-2'].tag = '';
  const inherited = computeIwaWaterBalance(net, sim);
  const selatan = inherited.dmaBreakdown.find((z) => z.zone === 'DMA-Selatan');
  assert.ok(selatan && Math.abs(selatan.pipeLengthKm - 0.8) < 0.001);
});
