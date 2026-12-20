import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePipeAutoSizing,
  createDefaultSpamCriteria,
  runSpamComplianceAudit,
} from './spamComplianceAndSizing';
import { buildEmptyNetwork } from './pipeLibraryPresets';
import type { HydraulicNetwork, SimulationResult } from './types';

function makeAuditFixture(units: 'LPS' | 'GPM' = 'LPS'): {
  network: HydraulicNetwork;
  sim: SimulationResult;
} {
  const network = buildEmptyNetwork('Audit SPAM Fixture');
  network.options.flowUnits = units;
  network.nodes = {
    R1: { id: 'R1', type: 'reservoir', lat: 5.55, lng: 95.32, elevation: 50, head: 50 },
    J1: { id: 'J1', type: 'junction', lat: 5.551, lng: 95.321, elevation: 20, baseDemand: 5 },
    J2: { id: 'J2', type: 'junction', lat: 5.552, lng: 95.322, elevation: 5, baseDemand: 5 },
    J3: { id: 'J3', type: 'junction', lat: 5.553, lng: 95.323, elevation: 18, baseDemand: 2 },
  };
  network.links = {
    P_FAST: {
      id: 'P_FAST',
      type: 'pipe',
      fromNode: 'R1',
      toNode: 'J1',
      vertices: [],
      length: units === 'LPS' ? 300 : 984.252,
      diameter: units === 'LPS' ? 63 : 2.48,
      roughness: 140,
      minorLoss: 0,
      status: 'Open',
      material: 'PVC SNI',
    },
    P_OVER: {
      id: 'P_OVER',
      type: 'pipe',
      fromNode: 'J1',
      toNode: 'J2',
      vertices: [],
      length: units === 'LPS' ? 400 : 1312.336,
      diameter: units === 'LPS' ? 400 : 15.748,
      roughness: 145,
      minorLoss: 0,
      status: 'Open',
      material: 'HDPE PN10',
    },
    P_TINY: {
      id: 'P_TINY',
      type: 'pipe',
      fromNode: 'J2',
      toNode: 'J3',
      vertices: [],
      length: units === 'LPS' ? 150 : 492.126,
      diameter: units === 'LPS' ? 32 : 1.26,
      roughness: 140,
      minorLoss: 0,
      status: 'Open',
      material: 'PVC SNI',
    },
  };

  const sim: SimulationResult = {
    computeTimeMs: 5,
    engineUsed: 'epanet-wasm',
    warnings: [],
    reportText: '',
    summary: {
      minPressure: 6.5,
      minPressureNodeId: 'J1',
      maxPressure: 68.0,
      maxPressureNodeId: 'J2',
      maxVelocity: 3.4,
      maxVelocityLinkId: 'P_FAST',
      totalDemandPeak: units === 'LPS' ? 12 : 190.2,
      totalPumpEnergyKwh: 0,
      dailyEnergyCost: 0,
      negativePressureNodes: [],
      convergedAllSteps: true,
    },
    timesteps: [
      {
        timeHours: 0,
        timeLabel: '0:00',
        totalDemand: units === 'LPS' ? 12 : 190.2,
        totalSupply: units === 'LPS' ? 12 : 190.2,
        minPressure: 6.5,
        maxPressure: 68.0,
        avgPressure: 30,
        maxVelocity: 3.4,
        totalPumpKw: 0,
        converged: true,
        iterations: 3,
        maxHeadError: 0.0001,
        nodes: {
          R1: { head: 50, pressure: 0, demand: -12, waterAge: 0, quality: 0 },
          J1: {
            head: 26.5,
            pressure: units === 'LPS' ? 6.5 : 6.5 * 1.42233433, // < 10 m
            demand: 5,
            waterAge: 1,
            quality: 0,
          },
          J2: {
            head: 73,
            pressure: units === 'LPS' ? 68 : 68 * 1.42233433, // > 60 m
            demand: 5,
            waterAge: 2,
            quality: 0,
          },
          J3: {
            head: 40,
            pressure: units === 'LPS' ? 22 : 22 * 1.42233433, // OK
            demand: 2,
            waterAge: 2,
            quality: 0,
          },
        },
        links: {
          P_FAST: {
            flow: units === 'LPS' ? 10.6 : 168.01,
            velocity: units === 'LPS' ? 3.4 : 3.4 / 0.3048,
            unitHeadloss: 48,
            headloss: 14.4,
            frictionFactor: 0.02,
            status: 'Open',
          },
          P_OVER: {
            flow: units === 'LPS' ? 2.5 : 39.626,
            velocity: units === 'LPS' ? 0.02 : 0.02 / 0.3048, // < 0.3 m/s
            unitHeadloss: 0.05,
            headloss: 0.02,
            frictionFactor: 0.02,
            status: 'Open',
          },
          P_TINY: {
            flow: units === 'LPS' ? 0.8 : 12.68,
            velocity: units === 'LPS' ? 1.0 : 1.0 / 0.3048,
            unitHeadloss: 8,
            headloss: 1.2,
            frictionFactor: 0.02,
            status: 'Open',
          },
        },
      },
    ],
  };

  return { network, sim };
}

test('flags Permen PUPR / SNI violations accurately and excludes reservoirs', () => {
  const { network, sim } = makeAuditFixture('LPS');
  const audit = runSpamComplianceAudit(network, sim, 0, createDefaultSpamCriteria(), 'id');

  assert.equal(audit.hasSimulation, true);
  assert.equal(audit.checkedNodes, 3); // R1 excluded
  assert.equal(audit.checkedPipes, 3);
  assert.equal(audit.lowPressureIssues.length, 1);
  assert.equal(audit.lowPressureIssues[0].assetId, 'J1');
  assert.equal(audit.highPressureIssues.length, 1);
  assert.equal(audit.highPressureIssues[0].assetId, 'J2');
  assert.equal(audit.highVelocityIssues.length, 1);
  assert.equal(audit.highVelocityIssues[0].assetId, 'P_FAST');
  assert.equal(audit.highHeadlossIssues.length, 1);
  assert.equal(audit.highHeadlossIssues[0].assetId, 'P_FAST');
  assert.equal(audit.lowVelocityIssues.length, 1);
  assert.equal(audit.lowVelocityIssues[0].assetId, 'P_OVER');
  assert.equal(audit.smallDiameterIssues.length, 1);
  assert.equal(audit.smallDiameterIssues[0].assetId, 'P_TINY');
  assert.ok(audit.complianceScorePct < 50);
});

test('auto-sizing upsizes fast/small pipes, downsizes oversized pipes, and computes BoQ delta cost', () => {
  const { network, sim } = makeAuditFixture('LPS');
  const sizing = computePipeAutoSizing(network, sim, 0, createDefaultSpamCriteria());

  const fast = sizing.recommendations.find((r) => r.pipeId === 'P_FAST');
  const over = sizing.recommendations.find((r) => r.pipeId === 'P_OVER');
  const tiny = sizing.recommendations.find((r) => r.pipeId === 'P_TINY');

  assert.ok(fast && fast.status === 'upsize');
  assert.ok(fast.recommendedDiameterMm >= 100, `Expected P_FAST >= 100 mm, got ${fast.recommendedDiameterMm}`);
  assert.ok(fast.estimatedNewVelocityMs <= 2.5);
  assert.ok(fast.estimatedNewHeadlossMPerKm <= 10);
  assert.ok(fast.deltaCostIdr > 0);

  assert.ok(over && over.status === 'downsize');
  assert.ok(over.recommendedDiameterMm < 400);
  assert.ok(over.deltaCostIdr < 0);

  assert.ok(tiny && tiny.status === 'upsize');
  assert.ok(tiny.recommendedDiameterMm >= 50);
});

test('handles non-SI (GPM/ft/in/psi) models cleanly for both audit and auto-sizing', () => {
  const { network, sim } = makeAuditFixture('GPM');
  const audit = runSpamComplianceAudit(network, sim, 0);
  const sizing = computePipeAutoSizing(network, sim, 0);

  assert.equal(audit.lowPressureIssues.length, 1);
  assert.equal(audit.highPressureIssues.length, 1);
  assert.equal(audit.highVelocityIssues.length, 1);
  assert.equal(audit.smallDiameterIssues.length, 1);

  const fast = sizing.recommendations.find((r) => r.pipeId === 'P_FAST');
  assert.ok(fast && fast.status === 'upsize');
  // Recommended diameter in model units must be inches (~3.937 - 5.906 in), not mm!
  assert.ok(fast.recommendedDiameterModel < 20, `Expected inches, got ${fast.recommendedDiameterModel}`);
});
