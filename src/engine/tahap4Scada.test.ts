import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyTagMappingsAndConvert,
  detectScadaAnomalies,
  generateSimulatedScadaReadings,
  ScadaTagMapping,
  validateScadaWebSocketUrl,
} from './scadaStreamAdapter';
import {
  MAX_SENSOR_SERIES_POINTS,
  mergeScadaObservations,
} from './scadaPolling';
import { computeCalibrationProposals } from './solver';
import {
  CalibrationComparisonRow,
  HydraulicNetwork,
  SensorObservation,
  SimulationResult,
} from './types';

function makeFixtureNetwork(): HydraulicNetwork {
  return {
    id: 'net_scada_test',
    name: 'SCADA Test Network',
    description: 'Fixture network for Tahap 4 SCADA unit tests',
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
    curves: {},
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
        baseDemand: 5,
        enabled: true,
      },
      T1: {
        id: 'T1',
        type: 'tank',
        lat: -6.902,
        lng: 107.602,
        elevation: 80,
        initLevel: 3,
        minLevel: 0.5,
        maxLevel: 6,
        diameter: 10,
        minVolume: 0,
        enabled: true,
      },
    },
    links: {
      P1: {
        id: 'P1',
        type: 'pipe',
        fromNode: 'R1',
        toNode: 'J1',
        length: 500,
        diameter: 150,
        roughness: 120,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
        enabled: true,
      },
      P2: {
        id: 'P2',
        type: 'pipe',
        fromNode: 'J1',
        toNode: 'T1',
        length: 400,
        diameter: 150,
        roughness: 120,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
        enabled: true,
      },
    },
  };
}

function makeFixtureSimResult(): SimulationResult {
  return {
    timesteps: [
      {
        timeHours: 0,
        timeLabel: '00:00',
        totalDemand: 10,
        totalSupply: 10,
        minPressure: 4.2,
        maxPressure: 25,
        avgPressure: 14.6,
        maxVelocity: 0.57,
        totalPumpKw: 0,
        converged: true,
        iterations: 4,
        maxHeadError: 0.0001,
        nodes: {
          R1: { head: 100, pressure: 0, demand: -10, waterAge: 0, quality: 0 },
          J1: { head: 95, pressure: 25, demand: 5, waterAge: 0, quality: 0 },
          T1: { head: 84.2, pressure: 4.2, demand: 5, waterAge: 0, quality: 0 },
        },
        links: {
          P1: { flow: 10, velocity: 0.57, unitHeadloss: 4, headloss: 2, status: 'Open', frictionFactor: 0.02 },
          P2: { flow: 5, velocity: 0.28, unitHeadloss: 2.5, headloss: 1, status: 'Open', frictionFactor: 0.02 },
        },
      },
    ],
    summary: {
      minPressure: 4.2,
      minPressureNodeId: 'T1',
      maxPressure: 25,
      maxPressureNodeId: 'J1',
      maxVelocity: 0.57,
      maxVelocityLinkId: 'P1',
      totalDemandPeak: 10,
      totalPumpEnergyKwh: 0,
      dailyEnergyCost: 0,
      negativePressureNodes: [],
      convergedAllSteps: true,
    },
    warnings: [],
    computeTimeMs: 12,
    engineUsed: 'epanet-wasm',
    reportText: '',
  };
}

test('validateScadaWebSocketUrl accepts ws/wss and rejects insecure/invalid URLs', () => {
  assert.equal(validateScadaWebSocketUrl('wss://scada.pdam.local/stream').ok, true);
  assert.equal(validateScadaWebSocketUrl('ws://localhost:8080/telemetry').ok, true);
  assert.equal(validateScadaWebSocketUrl('http://scada.pdam.local/api').ok, false);
  assert.equal(validateScadaWebSocketUrl('javascript:alert(1)').ok, false);
  assert.equal(validateScadaWebSocketUrl('   ').ok, false);
  assert.equal(validateScadaWebSocketUrl('not-a-url').ok, false);
});

test('applyTagMappingsAndConvert remaps external tags with unit scaling and skips disabled rules', () => {
  const mappings: ScadaTagMapping[] = [
    {
      id: 'm1',
      externalTag: 'PT_DAGO_01',
      assetKind: 'node',
      assetId: 'J1',
      metric: 'pressure',
      unitScale: 10.1972, // bar -> m
      offset: 0.5,
      enabled: true,
    },
    {
      id: 'm2',
      externalTag: 'FT_MAIN_01',
      assetKind: 'link',
      assetId: 'P1',
      metric: 'flow',
      unitScale: 0.27778, // m3/h -> L/s
      offset: 0,
      enabled: true,
    },
    {
      id: 'm3',
      externalTag: 'IGNORED_TAG',
      assetKind: 'node',
      assetId: 'T1',
      metric: 'level',
      unitScale: 99,
      offset: 0,
      enabled: false,
    },
  ];

  const incoming: SensorObservation[] = [
    { id: 'raw1', assetKind: 'node', assetId: 'PT_DAGO_01', metric: 'pressure', value: 2.0, timestamp: '10:00:00' },
    { id: 'raw2', assetKind: 'link', assetId: 'FT_MAIN_01', metric: 'flow', value: 36, timestamp: '10:00:00' },
    { id: 'raw3', assetKind: 'node', assetId: 'IGNORED_TAG', metric: 'pressure', value: 12, timestamp: '10:00:00' },
  ];

  const out = applyTagMappingsAndConvert(incoming, mappings);
  assert.equal(out[0].assetId, 'J1');
  assert.ok(Math.abs(out[0].value - (2.0 * 10.1972 + 0.5)) < 0.001);
  assert.equal(out[1].assetId, 'P1');
  assert.ok(Math.abs(out[1].value - 36 * 0.27778) < 0.001);
  assert.equal(out[2].assetId, 'IGNORED_TAG');
  assert.equal(out[2].value, 12);
});

test('mergeScadaObservations keeps bounded rolling sparkline series capped at MAX_SENSOR_SERIES_POINTS', () => {
  let state: SensorObservation[] = [];
  for (let i = 0; i < MAX_SENSOR_SERIES_POINTS + 15; i++) {
    state = mergeScadaObservations(state, [
      {
        id: 'scada_node_J1_pressure',
        assetKind: 'node',
        assetId: 'J1',
        metric: 'pressure',
        value: 20 + i * 0.1,
        timestamp: `10:00:${String(i % 60).padStart(2, '0')}`,
      },
    ]);
  }
  assert.equal(state.length, 1);
  assert.ok(state[0].series);
  assert.equal(state[0].series.length, MAX_SENSOR_SERIES_POINTS);
  assert.ok(Math.abs(state[0].series[0].value - 21.5) < 0.001);
  assert.ok(Math.abs(state[0].value - (20 + (MAX_SENSOR_SERIES_POINTS + 14) * 0.1)) < 0.001);
});

test('generateSimulatedScadaReadings injects pressure drop and flow surge when simulateAnomaly is true', () => {
  const net = makeFixtureNetwork();
  const sim = makeFixtureSimResult();

  const normal = generateSimulatedScadaReadings(net, sim, 0, { tick: 0, simulateAnomaly: false });
  const fault = generateSimulatedScadaReadings(net, sim, 0, { tick: 0, simulateAnomaly: true });

  const normJ1 = normal.find((o) => o.assetId === 'J1' && o.metric === 'pressure');
  const faultJ1 = fault.find((o) => o.assetId === 'J1' && o.metric === 'pressure');
  const normP1 = normal.find((o) => o.assetId === 'P1' && o.metric === 'flow');
  const faultP1 = fault.find((o) => o.assetId === 'P1' && o.metric === 'flow');
  const normT1 = normal.find((o) => o.assetId === 'T1' && o.metric === 'level');

  assert.ok(normJ1 && faultJ1 && faultJ1.value < normJ1.value - 5);
  assert.ok(normP1 && faultP1 && faultP1.value > normP1.value + 2);
  assert.ok(normT1 && Math.abs(normT1.value - 4.2) < 0.2);
});

test('detectScadaAnomalies detects negative pressure, leak drop, flow surge, tank drift, and sorts critical first', () => {
  const rows: CalibrationComparisonRow[] = [
    {
      observationId: 'o_lvl',
      assetKind: 'node',
      assetId: 'T1',
      metric: 'level',
      observed: 3.1,
      simulated: 3.9,
      residual: 0.8,
    },
    {
      observationId: 'o_drop',
      assetKind: 'node',
      assetId: 'J1',
      metric: 'pressure',
      observed: 19.0,
      simulated: 25.0,
      residual: 6.0,
    },
    {
      observationId: 'o_neg',
      assetKind: 'node',
      assetId: 'J2',
      metric: 'pressure',
      observed: -1.5,
      simulated: 12.0,
      residual: 13.5,
    },
    {
      observationId: 'o_surge',
      assetKind: 'link',
      assetId: 'P1',
      metric: 'flow',
      observed: 16.0,
      simulated: 10.0,
      residual: -6.0,
    },
  ];

  const anomalies = detectScadaAnomalies(rows);
  assert.equal(anomalies.length, 4);
  assert.equal(anomalies[0].kind, 'negative_pressure');
  assert.equal(anomalies[0].severity, 'critical');
  assert.ok(anomalies.some((a) => a.kind === 'leak_or_closed_valve'));
  assert.ok(anomalies.some((a) => a.kind === 'flow_surge'));
  assert.ok(anomalies.some((a) => a.kind === 'tank_level_drift' && a.severity === 'warning'));
});

test('computeCalibrationProposals evaluates head, level, pressure, and flow accurately', () => {
  const net = makeFixtureNetwork();
  const sim = makeFixtureSimResult();
  const obs: SensorObservation[] = [
    { id: 'obs_p', assetKind: 'node', assetId: 'J1', metric: 'pressure', value: 24.5, timestamp: '10:00:00' },
    { id: 'obs_h', assetKind: 'node', assetId: 'J1', metric: 'head', value: 94.0, timestamp: '10:00:00' },
    { id: 'obs_l', assetKind: 'node', assetId: 'T1', metric: 'level', value: 4.0, timestamp: '10:00:00' }, // sim head 84.2 - elev 80 = 4.2
    { id: 'obs_f', assetKind: 'link', assetId: 'P1', metric: 'flow', value: 10.5, timestamp: '10:00:00' },
  ];

  const res = computeCalibrationProposals(net, sim, 0, obs);
  const byId = new Map(res.comparisons.map((r) => [r.observationId, r]));

  assert.ok(Math.abs((byId.get('obs_p')?.simulated ?? 0) - 25.0) < 0.01);
  assert.ok(Math.abs((byId.get('obs_h')?.simulated ?? 0) - 95.0) < 0.01);
  assert.ok(Math.abs((byId.get('obs_l')?.simulated ?? 0) - 4.2) < 0.01);
  assert.ok(Math.abs((byId.get('obs_f')?.simulated ?? 0) - 10.0) < 0.01);
});
