import test from 'node:test';
import assert from 'node:assert/strict';
import { computePumpEnergyReport, exportPumpEnergyCsv } from './pumpEnergyReport';
import type { HydraulicNetwork, SimulationResult } from './types';

function makePumpNet(): HydraulicNetwork {
  return {
    id: 'energy-test',
    name: 'Energy Test',
    description: '',
    nodes: {
      'R-1': { id: 'R-1', type: 'reservoir', lat: -6.2, lng: 106.8, elevation: 0, head: 0 },
      'J-1': { id: 'J-1', type: 'junction', lat: -6.2, lng: 106.81, elevation: 10, baseDemand: 20 },
    },
    links: {
      'PM-1': {
        id: 'PM-1',
        type: 'pump',
        fromNode: 'R-1',
        toNode: 'J-1',
        vertices: [],
        speed: 1,
        status: 'Open',
        efficiency: 75,
        energyPrice: 1500,
      },
      'PM-2': {
        id: 'PM-2',
        type: 'pump',
        fromNode: 'R-1',
        toNode: 'J-1',
        vertices: [],
        speed: 1,
        status: 'Closed',
        efficiency: 45,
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
      energyCostPerKwh: 1400,
      demandCharge: 35000,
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

function makeEpsSim(): SimulationResult {
  return {
    engineUsed: 'epanet-wasm',
    timesteps: [
      {
        timeHours: 0,
        timeLabel: '00:00',
        nodes: {
          'R-1': { head: 0, pressure: 0, demand: -20, waterAge: 0, quality: 0 },
          'J-1': { head: 40, pressure: 30, demand: 20, waterAge: 0, quality: 0 },
        },
        links: {
          'PM-1': {
            flow: 20,
            velocity: 1,
            unitHeadloss: -40,
            headloss: -40,
            frictionFactor: 0,
            status: 'Open',
            pumpPowerKw: 10,
            pumpEfficiency: 78,
          },
          'PM-2': {
            flow: 0,
            velocity: 0,
            unitHeadloss: 0,
            headloss: 0,
            frictionFactor: 0,
            status: 'Closed',
            pumpPowerKw: 0,
            pumpEfficiency: 45,
          },
        },
        totalDemand: 20,
        totalSupply: 20,
        minPressure: 30,
        maxPressure: 30,
        avgPressure: 30,
        maxVelocity: 1,
        totalPumpKw: 10,
        converged: true,
        iterations: 3,
        maxHeadError: 0.0001,
      },
      {
        timeHours: 1,
        timeLabel: '01:00',
        nodes: {
          'R-1': { head: 0, pressure: 0, demand: -20, waterAge: 0, quality: 0 },
          'J-1': { head: 40, pressure: 30, demand: 20, waterAge: 0, quality: 0 },
        },
        links: {
          'PM-1': {
            flow: 20,
            velocity: 1,
            unitHeadloss: -40,
            headloss: -40,
            frictionFactor: 0,
            status: 'Open',
            pumpPowerKw: 20,
            pumpEfficiency: 72,
          },
          'PM-2': {
            flow: 10,
            velocity: 0.5,
            unitHeadloss: -40,
            headloss: -40,
            frictionFactor: 0,
            status: 'Open',
            pumpPowerKw: 8,
            pumpEfficiency: 48,
          },
        },
        totalDemand: 30,
        totalSupply: 30,
        minPressure: 30,
        maxPressure: 30,
        avgPressure: 30,
        maxVelocity: 1,
        totalPumpKw: 28,
        converged: true,
        iterations: 3,
        maxHeadError: 0.0001,
      },
      {
        timeHours: 2,
        timeLabel: '02:00',
        nodes: {
          'R-1': { head: 0, pressure: 0, demand: -20, waterAge: 0, quality: 0 },
          'J-1': { head: 40, pressure: 30, demand: 20, waterAge: 0, quality: 0 },
        },
        links: {
          'PM-1': {
            flow: 20,
            velocity: 1,
            unitHeadloss: -40,
            headloss: -40,
            frictionFactor: 0,
            status: 'Open',
            pumpPowerKw: 20,
            pumpEfficiency: 72,
          },
          'PM-2': {
            flow: 0,
            velocity: 0,
            unitHeadloss: 0,
            headloss: 0,
            frictionFactor: 0,
            status: 'Closed',
          },
        },
        totalDemand: 20,
        totalSupply: 20,
        minPressure: 30,
        maxPressure: 30,
        avgPressure: 30,
        maxVelocity: 1,
        totalPumpKw: 20,
        converged: true,
        iterations: 3,
        maxHeadError: 0.0001,
      },
    ],
    summary: {
      minPressure: 30,
      minPressureNodeId: 'J-1',
      maxPressure: 30,
      maxPressureNodeId: 'J-1',
      maxVelocity: 1,
      maxVelocityLinkId: 'PM-1',
      totalDemandPeak: 30,
      totalPumpEnergyKwh: 38,
      dailyEnergyCost: 0,
      negativePressureNodes: [],
      convergedAllSteps: true,
    },
    warnings: [],
    computeTimeMs: 1,
    reportText: '',
  };
}

test('computePumpEnergyReport integrates kWh, m3, kWh/m3, utilization %, demand charge, and flags low efficiency', () => {
  const report = computePumpEnergyReport(makePumpNet(), makeEpsSim());
  assert.equal(report.pumpCount, 2);
  assert.equal(report.activePumpCount, 2);
  assert.equal(report.durationHours, 2);
  assert.equal(report.totalEnergyKwh, 38); // (10 + 20) + 8
  assert.equal(report.peakTotalKw, 28);

  const pm1 = report.rows.find((r) => r.pumpId === 'PM-1')!;
  const pm2 = report.rows.find((r) => r.pumpId === 'PM-2')!;
  assert.equal(pm1.utilizationPct, 100);
  assert.equal(pm1.totalEnergyKwh, 30);
  assert.equal(pm1.peakKw, 20);
  assert.equal(pm1.demandChargeCost, 20 * 35000);
  assert.equal(pm1.energyCost, 30 * 1500);
  assert.ok(pm1.kwhPerM3 > 0);
  assert.equal(pm2.utilizationPct, 50);
  assert.equal(pm2.statusNote, 'low-eff');

  const csv = exportPumpEnergyCsv(report, 'id');
  assert.ok(csv.includes('PM-1'));
  assert.ok(csv.includes('ID Pompa'));
});
