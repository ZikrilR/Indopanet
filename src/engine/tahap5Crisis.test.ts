import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCrisisVariantNetwork,
  findIsolatedSubgraph,
  parseCrisisIntent,
  runCrisisScenarioAsync,
  testCrisisMitigationAsync,
} from './crisisEngine';
import { runSandboxSimulationAsync } from './solver';
import { HydraulicNetwork } from './types';
import { routeFreeAiChat } from '../ai/freeAiRouter';

function makeCrisisFixture(): HydraulicNetwork {
  return {
    id: 'net_crisis_test',
    name: 'Crisis Fixture',
    description: 'Two-path test network with valve, pump, bypass pipe, and customer points',
    options: {
      flowUnits: 'LPS',
      headlossFormula: 'H-W',
      durationHours: 1,
      hydraulicTimestepHours: 1,
      patternTimestepHours: 1,
      demandMultiplier: 1,
      specificGravity: 1,
      viscosity: 1,
      trials: 40,
      accuracy: 0.001,
      qualityType: 'NONE',
      chemicalName: 'Chlorine',
      defaultBulkCoeff: 0,
      defaultWallCoeff: 0,
      energyCostPerKwh: 1500,
      pumpEfficiencyDefault: 75,
    },
    patterns: {},
    curves: {
      C_PUMP: {
        id: 'C_PUMP',
        curveType: 'PUMP',
        description: 'Test pump curve',
        points: [
          { x: 0, y: 40 },
          { x: 15, y: 30 },
          { x: 30, y: 12 },
        ],
      },
    },
    controls: [],
    nodes: {
      R1: {
        id: 'R1',
        type: 'reservoir',
        lat: -6.9,
        lng: 107.6,
        elevation: 100,
        head: 100,
        enabled: true,
      },
      J1: {
        id: 'J1',
        type: 'junction',
        lat: -6.901,
        lng: 107.601,
        elevation: 70,
        baseDemand: 2,
        enabled: true,
      },
      J2: {
        id: 'J2',
        type: 'junction',
        lat: -6.902,
        lng: 107.602,
        elevation: 72,
        baseDemand: 6,
        enabled: true,
      },
    },
    links: {
      V1: {
        id: 'V1',
        type: 'valve',
        valveType: 'TCV',
        fromNode: 'R1',
        toNode: 'J1',
        diameter: 150,
        setting: 0,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
        enabled: true,
      },
      'P-1': {
        id: 'P-1',
        type: 'pipe',
        fromNode: 'J1',
        toNode: 'J2',
        length: 300,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
        enabled: true,
      },
      'P-12': {
        id: 'P-12',
        type: 'pipe',
        fromNode: 'J1',
        toNode: 'J2',
        length: 350,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Closed',
        vertices: [],
        enabled: true,
      },
      'PM-1': {
        id: 'PM-1',
        type: 'pump',
        fromNode: 'R1',
        toNode: 'J2',
        pumpType: 'constant-power',
        power: 5,
        efficiency: 75,
        speed: 1,
        status: 'Closed',
        vertices: [],
        enabled: true,
      },
    },
    customerPoints: {
      SR1: {
        id: 'SR1',
        label: 'Rumah Pasar 1',
        lat: -6.9021,
        lng: 107.6021,
        baseDemand: 1.5,
        allocatedNodeId: 'J2',
        allocatedPipeId: 'P-1',
      },
    },
  };
}

test('parseCrisisIntent detects main break (longest ID), emitter leak, pump outage, and fire flow', () => {
  const net = makeCrisisFixture();

  const breakSpec = parseCrisisIntent('Simulasikan pipa transmisi P-12 pecah saat jam puncak', net);
  assert.equal(breakSpec.kind, 'main_break');
  assert.equal(breakSpec.targetLinkId, 'P-12');
  assert.equal(breakSpec.mainBreakMode, 'closed');
  assert.equal(breakSpec.peakMultiplier, 1.35);

  const leakSpec = parseCrisisIntent('Pipa P-1 bocor berat', net);
  assert.equal(leakSpec.kind, 'main_break');
  assert.equal(leakSpec.targetLinkId, 'P-1');
  assert.equal(leakSpec.mainBreakMode, 'emitter');
  assert.ok((leakSpec.emitterCoeff ?? 0) > 0);

  const pumpSpec = parseCrisisIntent('Pemadaman pompa PM-1 mati darurat', net);
  assert.equal(pumpSpec.kind, 'pump_outage');
  assert.equal(pumpSpec.targetLinkId, 'PM-1');

  const fireSpec = parseCrisisIntent('Uji fire flow 25 l/s di J2', net);
  assert.equal(fireSpec.kind, 'fire_flow');
  assert.equal(fireSpec.targetNodeId, 'J2');
  assert.equal(fireSpec.fireFlowLps, 25);
});

test('buildCrisisVariantNetwork is strictly non-mutating and findIsolatedSubgraph catches cut nodes', () => {
  const net = makeCrisisFixture();
  const breakSpec = parseCrisisIntent('Pipa P-1 pecah saat jam puncak', net);
  const variant = buildCrisisVariantNetwork(net, breakSpec);

  assert.equal(net.links['P-1'].status, 'Open');
  assert.equal(net.options.demandMultiplier, 1);
  assert.equal(variant.links['P-1'].status, 'Closed');
  assert.equal(variant.options.demandMultiplier, 1.35);

  const iso = findIsolatedSubgraph(variant);
  assert.deepEqual(iso.isolatedNodeIds, ['J2']);
});

test('runCrisisScenarioAsync + testCrisisMitigationAsync execute real EPANET 2.2 WASM sandbox and recover supply via bypass', async () => {
  const net = makeCrisisFixture();
  const spec = parseCrisisIntent('Simulasikan pipa P-1 pecah', net);

  const report = await runCrisisScenarioAsync(net, spec, null, (variant) =>
    runSandboxSimulationAsync(variant)
  );

  // J2 should be isolated when P-1 closes (P-12 and PM-1 are closed)
  assert.equal(report.impact.severity, 'kritis');
  assert.deepEqual(report.impact.isolatedNodeIds, ['J2']);
  assert.equal(report.impact.affectedCustomerIds.length, 1);
  assert.ok(report.mitigation.isolationValveIds.includes('V1'));

  const bypassAction = report.mitigation.bypassActions.find((a) => a.linkId === 'P-12');
  assert.ok(bypassAction, 'Expected P-12 bypass action to be recommended');

  // Verify base network remains completely untouched
  assert.equal(net.links['P-1'].status, 'Open');
  assert.equal(net.links['P-12'].status, 'Closed');

  // Test bypass mitigation inside sandbox
  const mitResult = await testCrisisMitigationAsync(report, bypassAction, (variant) =>
    runSandboxSimulationAsync(variant)
  );
  assert.equal(mitResult.remainingIsolatedCount, 0);
  assert.equal(mitResult.converged, true);
  assert.ok(mitResult.afterMinPressure !== null && mitResult.afterMinPressure > 15);
});

test('freeAiRouter offline local core routes natural-language crisis prompt to run_crisis_simulation', async () => {
  const res = await routeFreeAiChat({
    contents: [{ role: 'user', parts: [{ text: 'Simulasikan pipa P-12 pecah saat jam puncak' }] }],
    lang: 'id',
    workspaceContext: JSON.stringify({ counts: { nodes: 3, links: 4 } }),
    slotConfig: {},
  });
  assert.equal(res.provider, 'local');
  assert.equal(res.functionCalls.length, 1);
  assert.equal(res.functionCalls[0].name, 'run_crisis_simulation');
});
