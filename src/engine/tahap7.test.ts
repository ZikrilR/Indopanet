import test from 'node:test';
import assert from 'node:assert/strict';
import { detectAppurtenanceRecommendations } from './appurtenanceRecommendations';
import { buildCriticalScenarioPresets, runCriticalScenariosBatch } from './criticalScenariosBatch';
import type { ProfileSamplePoint } from './elevationProfile';
import type { HydraulicNetwork, SimulationResult } from './types';

function makeSamples(elevs: number[]): ProfileSamplePoint[] {
  return elevs.map((elevM, idx) => ({
    distM: idx * 50,
    latLng: { lat: -6.2 + idx * 0.0005, lng: 106.8 + idx * 0.0005 },
    elevM,
    slopePct: 0,
    linkId: `P-${Math.floor(idx / 3) + 1}`,
  }));
}

function makeNet(): HydraulicNetwork {
  return {
    id: 't7-net',
    name: 'T7 Test',
    description: '',
    nodes: {
      'R-1': { id: 'R-1', type: 'reservoir', lat: -6.2, lng: 106.8, elevation: 50, head: 60 },
      'J-1': { id: 'J-1', type: 'junction', lat: -6.2, lng: 106.81, elevation: 20, baseDemand: 10 },
      'J-2': { id: 'J-2', type: 'junction', lat: -6.2, lng: 106.82, elevation: 30, baseDemand: 5 },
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
        material: 'PVC',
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
        material: 'PVC',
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

function makeSim(minP: number, p1Flow = 20): SimulationResult {
  return {
    engineUsed: 'epanet-wasm',
    timesteps: [
      {
        timeHours: 0,
        timeLabel: '00:00',
        nodes: {
          'R-1': { head: 60, pressure: 0, demand: -15, waterAge: 0, quality: 0 },
          'J-1': { head: 20 + minP + 8, pressure: minP + 8, demand: 10, waterAge: 1, quality: 0 },
          'J-2': { head: 30 + minP, pressure: minP, demand: 5, waterAge: 2, quality: 0 },
        },
        links: {
          'P-1': { flow: p1Flow, velocity: 1.2, unitHeadloss: 3, headloss: 1.5, frictionFactor: 0.02, status: 'Open' },
          'P-2': { flow: 5, velocity: 0.5, unitHeadloss: 1, headloss: 0.5, frictionFactor: 0.02, status: 'Open' },
        },
        totalDemand: 15,
        totalSupply: 15,
        minPressure: minP,
        maxPressure: minP + 8,
        avgPressure: minP + 4,
        maxVelocity: 1.2,
        totalPumpKw: 0,
        converged: true,
        iterations: 4,
        maxHeadError: 0.0001,
      },
    ],
    summary: {
      minPressure: minP,
      minPressureNodeId: 'J-2',
      maxPressure: minP + 8,
      maxPressureNodeId: 'J-1',
      maxVelocity: 1.2,
      maxVelocityLinkId: 'P-1',
      totalDemandPeak: 15,
      totalPumpEnergyKwh: 0,
      dailyEnergyCost: 0,
      negativePressureNodes: minP < 0 ? ['J-2'] : [],
      convergedAllSteps: true,
    },
    warnings: [],
    computeTimeMs: 1,
    reportText: '',
  };
}

test('detectAppurtenanceRecommendations finds air-valve peak, washout valley, and steep drop PRV', () => {
  const samples = makeSamples([30, 34, 42, 35, 22, 10, 14, 18]);
  const report = detectAppurtenanceRecommendations(samples);
  assert.ok(report.airValveCount >= 1, 'Expected at least 1 air valve at peak');
  assert.ok(report.washoutCount >= 1, 'Expected at least 1 washout at valley');
  assert.ok(report.prvCount >= 1, 'Expected PRV candidate on steep drop');
  const av = report.items.find((i) => i.kind === 'air-valve');
  const wo = report.items.find((i) => i.kind === 'washout');
  assert.equal(av?.elevM, 42);
  assert.equal(wo?.elevM, 10);
});

test('buildCriticalScenarioPresets builds 5 real stress tests from active network', () => {
  const net = makeNet();
  const sim = makeSim(20, 22);
  const presets = buildCriticalScenarioPresets(net, sim, 0);
  assert.equal(presets.length, 5);
  const pipeBreak = presets.find((p) => p.id.startsWith('crit-break-'));
  assert.ok(pipeBreak, 'Expected main pipe break preset');
  assert.equal(pipeBreak?.id, 'crit-break-P-1');
  const fire = presets.find((p) => p.id.startsWith('crit-fire-'));
  assert.equal(fire?.id, 'crit-fire-J-2');
});

test('runCriticalScenariosBatch classifies aman, waspada, and kritis statuses accurately', async () => {
  const net = makeNet();
  const baseSim = makeSim(20);
  const results = await runCriticalScenariosBatch(net, baseSim, 0, async (variant) => {
    if (variant.options.demandMultiplier >= 1.49) return makeSim(-2);
    if (variant.links['P-1']?.type === 'pipe' && variant.links['P-1'].status === 'Closed') {
      return makeSim(7);
    }
    return makeSim(16);
  });
  assert.equal(results.length, 5);
  const stress = results.find((r) => r.id === 'crit-demand-150');
  const brk = results.find((r) => r.id === 'crit-break-P-1');
  const peak = results.find((r) => r.id === 'crit-peak-135');
  assert.equal(stress?.status, 'kritis');
  assert.equal(brk?.status, 'waspada');
  assert.equal(peak?.status, 'aman');
});
