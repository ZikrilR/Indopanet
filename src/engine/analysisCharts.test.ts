import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMultiElementSeries,
  computeFrequencyDistribution,
  computeSystemFlowBalance,
  exportFlowBalanceCsv,
  exportFrequencyCsv,
  exportMultiSeriesCsv,
} from './analysisCharts';
import type { HydraulicNetwork, SimulationResult } from './types';

function makeNet(): HydraulicNetwork {
  return {
    id: 'charts-test',
    name: 'Charts Test',
    description: '',
    nodes: {
      'R-1': { id: 'R-1', type: 'reservoir', lat: -6.2, lng: 106.8, elevation: 50, head: 50 },
      'T-1': {
        id: 'T-1',
        type: 'tank',
        lat: -6.2,
        lng: 106.805,
        elevation: 30,
        initLevel: 3,
        minLevel: 0,
        maxLevel: 5,
        diameter: 10,
        minVolume: 0,
      },
      'J-1': { id: 'J-1', type: 'junction', lat: -6.2, lng: 106.81, elevation: 20, baseDemand: 5 },
      'J-2': { id: 'J-2', type: 'junction', lat: -6.2, lng: 106.82, elevation: 25, baseDemand: 5 },
    },
    links: {
      'P-1': {
        id: 'P-1',
        type: 'pipe',
        fromNode: 'R-1',
        toNode: 'J-1',
        length: 500,
        diameter: 200,
        roughness: 130,
        minorLoss: 0,
        vertices: [],
        status: 'Open',
      },
      'P-2': {
        id: 'P-2',
        type: 'pipe',
        fromNode: 'J-1',
        toNode: 'J-2',
        length: 500,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        vertices: [],
        status: 'Open',
      },
    },
    patterns: {},
    curves: {},
    customerPoints: {},
    zones: [],
    options: {
      flowUnits: 'LPS',
      headlossFormula: 'H-W',
      demandMultiplier: 1.0,
      durationHours: 2,
      hydraulicTimestepHours: 1,
      patternTimestepHours: 1,
      reportTimestepHours: 1,
      qualityType: 'NONE',
      chemicalName: 'Chlorine',
      defaultBulkCoeff: -0.5,
      defaultWallCoeff: -0.5,
      energyCostPerKwh: 1444,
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

function makeSim(): SimulationResult {
  return {
    engineUsed: 'epanet-wasm',
    timesteps: [
      {
        timeHours: 0,
        timeLabel: '00:00',
        nodes: {
          'R-1': { head: 50, pressure: 0, demand: -15, waterAge: 0, quality: 0 },
          'T-1': { head: 33, pressure: 3, demand: 5, waterAge: 1, quality: 0 },
          'J-1': { head: 40, pressure: 20, demand: 5, waterAge: 1, quality: 0 },
          'J-2': { head: 33, pressure: 8, demand: 5, waterAge: 2, quality: 0 },
        },
        links: {
          'P-1': { flow: 15, velocity: 1.2, unitHeadloss: 4, headloss: 2, frictionFactor: 0.02, status: 'Open' },
          'P-2': { flow: 5, velocity: 0.4, unitHeadloss: 1.5, headloss: 0.75, frictionFactor: 0.02, status: 'Open' },
        },
        totalDemand: 10,
        totalSupply: 15,
        minPressure: 8,
        maxPressure: 20,
        avgPressure: 14,
        maxVelocity: 1.2,
        totalPumpKw: 0,
        converged: true,
        iterations: 3,
        maxHeadError: 0.0001,
      },
      {
        timeHours: 1,
        timeLabel: '01:00',
        nodes: {
          'R-1': { head: 50, pressure: 0, demand: -12, waterAge: 0, quality: 0 },
          'T-1': { head: 32, pressure: 2, demand: -4, waterAge: 1, quality: 0 },
          'J-1': { head: 38, pressure: 18, demand: 8, waterAge: 1, quality: 0 },
          'J-2': { head: 35, pressure: 10, demand: 8, waterAge: 2, quality: 0 },
        },
        links: {
          'P-1': { flow: 12, velocity: 0.9, unitHeadloss: 3, headloss: 1.5, frictionFactor: 0.02, status: 'Open' },
          'P-2': { flow: 8, velocity: 0.6, unitHeadloss: 2, headloss: 1, frictionFactor: 0.02, status: 'Open' },
        },
        totalDemand: 16,
        totalSupply: 16,
        minPressure: 10,
        maxPressure: 18,
        avgPressure: 14,
        maxVelocity: 0.9,
        totalPumpKw: 0,
        converged: true,
        iterations: 3,
        maxHeadError: 0.0001,
      },
    ],
    summary: {
      minPressure: 8,
      minPressureNodeId: 'J-2',
      maxPressure: 20,
      maxPressureNodeId: 'J-1',
      maxVelocity: 1.2,
      maxVelocityLinkId: 'P-1',
      totalDemandPeak: 16,
      totalPumpEnergyKwh: 0,
      dailyEnergyCost: 0,
      negativePressureNodes: [],
      convergedAllSteps: true,
    },
    warnings: [],
    computeTimeMs: 1,
    reportText: '',
  };
}

test('computeFrequencyDistribution sorts values, computes percentiles, and calculates SNI compliance', () => {
  const report = computeFrequencyDistribution(makeNet(), makeSim(), 0, 'pressure');
  assert.equal(report.totalCount, 2);
  assert.equal(report.min, 8);
  assert.equal(report.max, 20);
  assert.equal(report.p50, 14);
  assert.equal(report.compliancePct, 50); // Only J-1 >= 10 m
  assert.ok(exportFrequencyCsv(report).includes('J-2'));

  const vReport = computeFrequencyDistribution(makeNet(), makeSim(), 0, 'velocity');
  assert.equal(vReport.compliancePct, 100); // Both 0.4 and 1.2 in [0.3, 3.0]
});

test('computeSystemFlowBalance tracks supply, demand, and signed tank net flow', () => {
  const report = computeSystemFlowBalance(makeNet(), makeSim());
  assert.equal(report.points.length, 2);
  assert.equal(report.points[0].produced, 15);
  assert.equal(report.points[0].consumed, 10);
  assert.equal(report.points[0].tankNet, 5); // filling
  assert.equal(report.points[1].produced, 12); // reservoir only, excludes tank outflow
  assert.equal(report.points[1].tankNet, -4); // draining
  assert.ok(exportFlowBalanceCsv(report).includes('Tank Net'));
});

test('buildMultiElementSeries overlays multiple elements with distinct colors', () => {
  const report = buildMultiElementSeries(makeNet(), makeSim(), 'node', ['J-1', 'J-2'], 'pressure');
  assert.equal(report.lines.length, 2);
  assert.notEqual(report.lines[0].color, report.lines[1].color);
  assert.equal(report.minVal, 8);
  assert.equal(report.maxVal, 20);
  assert.ok(exportMultiSeriesCsv(report).includes('J-1'));
});
