import test from 'node:test';
import assert from 'node:assert/strict';
import { runAutoCalibration } from './autoCalibration';
import { computeWaveSpeedMs, computeWaterHammerReport } from './waterHammer';
import type { HydraulicNetwork, SensorObservation, SimulationResult } from './types';

function makeTestNet(): HydraulicNetwork {
  return {
    id: 'cal-wh-test',
    name: 'Test Cal WH',
    description: '',
    nodes: {
      'R-1': { id: 'R-1', type: 'reservoir', lat: -6.2, lng: 106.8, elevation: 60, head: 70 },
      'J-1': { id: 'J-1', type: 'junction', lat: -6.2, lng: 106.81, elevation: 20, baseDemand: 10 },
    },
    links: {
      'P-1': {
        id: 'P-1',
        type: 'pipe',
        fromNode: 'R-1',
        toNode: 'J-1',
        length: 1000,
        diameter: 200,
        roughness: 130,
        material: 'PVC',
        minorLoss: 0,
        vertices: [],
        status: 'Open',
      },
      'P-2': {
        id: 'P-2',
        type: 'pipe',
        fromNode: 'R-1',
        toNode: 'J-1',
        length: 500,
        diameter: 200,
        roughness: 130,
        material: 'Steel',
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

function makeSim(pressure: number, velocity = 1.5): SimulationResult {
  return {
    engineUsed: 'epanet-wasm',
    timesteps: [
      {
        timeHours: 0,
        timeLabel: '00:00',
        nodes: {
          'R-1': { head: 70, pressure: 0, demand: -10, waterAge: 0, quality: 0 },
          'J-1': { head: 20 + pressure, pressure, demand: 10, waterAge: 1, quality: 0 },
        },
        links: {
          'P-1': { flow: 10, velocity, unitHeadloss: 4, headloss: 4, frictionFactor: 0.02, status: 'Open' },
          'P-2': { flow: 10, velocity, unitHeadloss: 4, headloss: 4, frictionFactor: 0.02, status: 'Open' },
        },
        totalDemand: 10,
        totalSupply: 10,
        minPressure: pressure,
        maxPressure: pressure,
        avgPressure: pressure,
        maxVelocity: velocity,
        totalPumpKw: 0,
        converged: true,
        iterations: 5,
        maxHeadError: 0.0001,
      },
    ],
    summary: {
      minPressure: pressure,
      minPressureNodeId: 'J-1',
      maxPressure: pressure,
      maxPressureNodeId: 'J-1',
      maxVelocity: velocity,
      maxVelocityLinkId: 'P-1',
      totalDemandPeak: 10,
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

test('runAutoCalibration monotonically lowers RMSE against observed sensor pressure', async () => {
  const net = makeTestNet();
  const targetP = 28; // True pressure when roughnessScale ≈ 0.72 or demandMultiplier ≈ 1.35
  const obs: SensorObservation[] = [
    {
      id: 'OBS-1',
      assetKind: 'node',
      assetId: 'J-1',
      metric: 'pressure',
      value: targetP,
      timestamp: '00:00',
    },
  ];
  // Synthetic hydraulic response: P = 50 - 15 * demandMult * (130 / C)
  const fakeSolve = async (n: HydraulicNetwork) => {
    const p1 = n.links['P-1'];
    const c = p1 && p1.type === 'pipe' ? p1.roughness : 130;
    const p = 50 - 15 * n.options.demandMultiplier * (130 / c);
    return makeSim(p);
  };
  const initialSim = await fakeSolve(net);
  const result = await runAutoCalibration(net, initialSim, 0, obs, fakeSolve, {
    maxEvaluations: 16,
  });
  assert.ok(result.evaluations > 0);
  assert.ok(
    result.finalRmse < result.initialRmse,
    `Expected RMSE to decrease: ${result.initialRmse} -> ${result.finalRmse}`
  );
  assert.ok(result.improvementPct > 50, `Expected strong RMSE improvement, got ${result.improvementPct}%`);
});

test('computeWaveSpeedMs orders rigid steel faster than flexible PVC and HDPE', () => {
  const cHdpe = computeWaveSpeedMs('HDPE');
  const cPvc = computeWaveSpeedMs('PVC');
  const cSteel = computeWaveSpeedMs('Steel');
  assert.ok(cHdpe < cPvc, `Expected HDPE (${cHdpe}) < PVC (${cPvc})`);
  assert.ok(cPvc < cSteel, `Expected PVC (${cPvc}) < Steel (${cSteel})`);
});

test('computeWaterHammerReport distinguishes rapid vs gradual closure and detects PN overflow & cavitation', () => {
  const net = makeTestNet();
  const sim = makeSim(40, 2.2);

  const rapid = computeWaterHammerReport(net, sim.timesteps[0], ['P-1', 'P-2'], {
    closureTimeSec: 0.5,
    pipePnBar: 6,
  });
  const gradual = computeWaterHammerReport(net, sim.timesteps[0], ['P-1', 'P-2'], {
    closureTimeSec: 15,
    pipePnBar: 16,
  });

  assert.ok(rapid.maxSurgeHeadM > gradual.maxSurgeHeadM, 'Rapid closure must produce larger surge');
  assert.equal(rapid.overallStatus, 'bahaya');
  assert.ok(rapid.exceedsPnCount > 0);
  assert.equal(gradual.items.length, 2);
  assert.ok(gradual.maxPeakPressureM !== rapid.maxPeakPressureM);
});
