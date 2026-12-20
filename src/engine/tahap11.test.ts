import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildRuleControlText,
  buildSimpleControlText,
  getControlTemplates,
  getRuleTemplates,
} from './ruleControlBuilder';
import {
  computeEmitterLeakageReport,
  estimateRecommendedEmitterCoeff,
  exportEmitterLeakageCsv,
} from './emitterLeakage';
import type { HydraulicNetwork, SimulationResult } from './types';

function makeNet(): HydraulicNetwork {
  return {
    id: 'tahap11-test',
    name: 'Tahap 11 Test',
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
      'J-1': {
        id: 'J-1',
        type: 'junction',
        lat: -6.2,
        lng: 106.81,
        elevation: 20,
        baseDemand: 10,
        tag: 'DMA-A',
        emitterCoeff: 0.5,
      },
      'J-2': {
        id: 'J-2',
        type: 'junction',
        lat: -6.2,
        lng: 106.82,
        elevation: 20,
        baseDemand: 10,
        tag: 'DMA-B',
        emitterCoeff: 0,
      },
    },
    links: {
      'PMP-1': {
        id: 'PMP-1',
        type: 'pump',
        fromNode: 'R-1',
        toNode: 'T-1',
        pumpType: 'constant-power',
        power: 15,
        speed: 1,
        status: 'Open',
        efficiency: 75,
        vertices: [],
      },
      'P-1': {
        id: 'P-1',
        type: 'pipe',
        fromNode: 'T-1',
        toNode: 'J-1',
        length: 500,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
      },
    },
    patterns: {},
    curves: {},
    customerPoints: {},
    zones: [],
    options: {
      flowUnits: 'LPS',
      headlossFormula: 'H-W',
      demandMultiplier: 1,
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
          'R-1': { head: 50, pressure: 0, demand: -20, waterAge: 0, quality: 0 },
          'T-1': { head: 33, pressure: 3, demand: 0, waterAge: 1, quality: 0 },
          'J-1': { head: 45, pressure: 25, demand: 10, waterAge: 1, quality: 0 },
          'J-2': { head: 36, pressure: 16, demand: 10, waterAge: 2, quality: 0 },
        },
        links: {},
        totalDemand: 20,
        totalSupply: 20,
        minPressure: 16,
        maxPressure: 25,
        avgPressure: 20.5,
        maxVelocity: 1.0,
        totalPumpKw: 0,
        converged: true,
        iterations: 3,
        maxHeadError: 0.0001,
      },
    ],
    summary: {
      minPressure: 16,
      minPressureNodeId: 'J-2',
      maxPressure: 25,
      maxPressureNodeId: 'J-1',
      maxVelocity: 1.0,
      maxVelocityLinkId: 'P-1',
      totalDemandPeak: 20,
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

test('buildSimpleControlText formats node, time, clocktime, and setting rules accurately', () => {
  assert.equal(
    buildSimpleControlText({
      linkId: 'PMP-1',
      action: 'OPEN',
      settingValue: '1',
      trigger: 'nodeBelow',
      nodeId: 'T-1',
      threshold: '1.5',
    }),
    'LINK PMP-1 OPEN IF NODE T-1 BELOW 1.5'
  );
  assert.equal(
    buildSimpleControlText({
      linkId: 'P-1',
      action: 'SETTING',
      settingValue: '25',
      trigger: 'atClocktime',
      nodeId: '',
      threshold: '22:00',
    }),
    'LINK P-1 25 AT CLOCKTIME 22:00'
  );
});

test('buildRuleControlText compiles multi-premise EPANET rules with ELSE and PRIORITY', () => {
  const txt = buildRuleControlText({
    name: 'Pompa Malam',
    priority: 2,
    premises: [
      {
        id: 'a',
        connector: 'AND',
        subjectType: 'SYSTEM',
        subjectId: '',
        attribute: 'CLOCKTIME',
        operator: '>=',
        value: '22:00',
      },
      {
        id: 'b',
        connector: 'AND',
        subjectType: 'TANK',
        subjectId: 'T-1',
        attribute: 'LEVEL',
        operator: '<',
        value: '2.0',
      },
    ],
    thenAction: { linkType: 'PUMP', linkId: 'PMP-1', field: 'STATUS', value: 'OPEN' },
    includeElse: true,
    elseAction: { linkType: 'PUMP', linkId: 'PMP-1', field: 'STATUS', value: 'CLOSED' },
  });
  assert.ok(txt.startsWith('RULE Pompa_Malam'));
  assert.ok(txt.includes('IF SYSTEM CLOCKTIME >= 22:00'));
  assert.ok(txt.includes('AND TANK T-1 LEVEL < 2.0'));
  assert.ok(txt.includes('THEN PUMP PMP-1 STATUS IS OPEN'));
  assert.ok(txt.includes('ELSE PUMP PMP-1 STATUS IS CLOSED'));
  assert.ok(txt.includes('PRIORITY 2'));

  const net = makeNet();
  assert.ok(getControlTemplates(net).length >= 3);
  assert.ok(getRuleTemplates(net).length >= 2);
});

test('computeEmitterLeakageReport computes Q = K*P^0.5, zone split, and inverse K round-trip', () => {
  const net = makeNet();
  const sim = makeSim();
  const rep = computeEmitterLeakageReport(net, sim);
  assert.equal(rep.activeNodeCount, 1);
  // Q = 0.5 * sqrt(25) = 2.5 LPS = 216 m3/day; SIV = 20 LPS = 1728 m3/day => 12.5%
  assert.equal(Math.round(rep.hotspots[0].avgLeakFlowUnit * 100) / 100, 2.5);
  assert.equal(Math.round(rep.totalAvgLeakM3Day * 10) / 10, 216.0);
  assert.equal(Math.round(rep.leakagePctOfSiv * 10) / 10, 12.5);
  assert.equal(Math.round(rep.zoneLeakM3Day['DMA-A']), 216);
  assert.ok(exportEmitterLeakageCsv(rep, 'id').includes('J-1'));

  const invK = estimateRecommendedEmitterCoeff(216, 25, 0.5, 0.001);
  assert.ok(Math.abs(invK - 0.5) < 0.001);
});
