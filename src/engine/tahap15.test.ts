import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { exportToInp } from './inpExporter';
import { parseInpFile } from './inpParser';
import { computeReactionBreakdown } from './waterQualityAudit';
import { evaluateMapQuery } from './mapQuery';
import { HydraulicNetwork, SimulationResult, TimestepResult } from './types';

function makeFixtureNetwork(): HydraulicNetwork {
  return {
    id: 'net_t15',
    name: 'Uji Tahap 15',
    description: 'Jaringan uji paritas EPANET 2.2',
    nodes: {
      R1: {
        id: 'R1',
        type: 'reservoir',
        lat: -6.91,
        lng: 107.61,
        elevation: 100,
        head: 120,
        tag: 'Sumber Utama',
      },
      J1: {
        id: 'J1',
        type: 'junction',
        lat: -6.915,
        lng: 107.615,
        elevation: 80,
        baseDemand: 10,
        tag: 'DMA Utara',
      },
      J2: {
        id: 'J2',
        type: 'junction',
        lat: -6.92,
        lng: 107.62,
        elevation: 78,
        baseDemand: 5,
      },
      T1: {
        id: 'T1',
        type: 'tank',
        lat: -6.912,
        lng: 107.622,
        elevation: 90,
        initLevel: 4,
        minLevel: 1,
        maxLevel: 6,
        diameter: 12,
        minVolume: 10,
        tankKBulk: -0.6,
      },
    },
    links: {
      P1: {
        id: 'P1',
        type: 'pipe',
        fromNode: 'R1',
        toNode: 'J1',
        vertices: [],
        length: 500,
        diameter: 200,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        tag: 'Pipa Transmisi',
      },
      P2: {
        id: 'P2',
        type: 'pipe',
        fromNode: 'J1',
        toNode: 'J2',
        vertices: [],
        length: 400,
        diameter: 150,
        roughness: 120,
        minorLoss: 0,
        status: 'Open',
      },
      P3: {
        id: 'P3',
        type: 'pipe',
        fromNode: 'J1',
        toNode: 'T1',
        vertices: [],
        length: 300,
        diameter: 150,
        roughness: 125,
        minorLoss: 0,
        status: 'Open',
      },
    },
    patterns: {},
    curves: {},
    controls: [],
    mapLabels: [
      {
        id: 'LBL_1',
        lat: -6.914,
        lng: 107.616,
        text: 'Zona Pelayanan Utara',
        anchorNodeId: 'J1',
      },
      {
        id: 'LBL_2',
        lat: -6.919,
        lng: 107.621,
        text: 'Reservoir Timur',
      },
    ],
    options: {
      flowUnits: 'LPS',
      headlossFormula: 'H-W',
      durationHours: 2,
      hydraulicTimestepHours: 1,
      patternTimestepHours: 1,
      demandMultiplier: 1,
      specificGravity: 1,
      viscosity: 1,
      trials: 40,
      accuracy: 0.001,
      qualityType: 'CHEMICAL',
      chemicalName: 'Chlorine',
      massUnits: 'mg/L',
      defaultBulkCoeff: -0.5,
      defaultWallCoeff: -0.1,
      energyCostPerKwh: 1500,
      pumpEfficiencyDefault: 75,
    },
  };
}

function makeFixtureSimResult(): SimulationResult {
  const ts0: TimestepResult = {
    timeHours: 0,
    timeLabel: '00:00',
    nodes: {
      R1: { head: 120, pressure: 20, demand: -15, waterAge: 0, quality: 0.9 },
      J1: { head: 105, pressure: 25, demand: 10, waterAge: 4, quality: 0.6 },
      J2: { head: 96, pressure: 18, demand: 5, waterAge: 12, quality: 0.35 },
      T1: { head: 94, pressure: 4, demand: 0, waterAge: 8, quality: 0.5, tankLevel: 4, tankPercent: 60 },
    },
    links: {
      P1: { flow: 15, velocity: 0.48, unitHeadloss: 1.5, headloss: 0.75, frictionFactor: 0.02, status: 'Open' },
      P2: { flow: -5, velocity: 0.28, unitHeadloss: 0.8, headloss: 0.32, frictionFactor: 0.02, status: 'Open' },
      P3: { flow: 20, velocity: 1.13, unitHeadloss: 8.2, headloss: 2.46, frictionFactor: 0.02, status: 'Open' },
    },
    totalDemand: 15,
    totalSupply: 15,
    minPressure: 18,
    maxPressure: 25,
    avgPressure: 21.5,
    maxVelocity: 1.13,
    totalPumpKw: 0,
    converged: true,
    iterations: 3,
    maxHeadError: 0.0001,
  };
  return {
    timesteps: [ts0],
    summary: {
      minPressure: 18,
      minPressureNodeId: 'J2',
      maxPressure: 25,
      maxPressureNodeId: 'J1',
      maxVelocity: 1.13,
      maxVelocityLinkId: 'P3',
      totalDemandPeak: 15,
      totalPumpEnergyKwh: 0,
      dailyEnergyCost: 0,
      negativePressureNodes: [],
      convergedAllSteps: true,
    },
    warnings: [],
    computeTimeMs: 10,
    engineUsed: 'epanet-wasm',
    reportText: '',
  };
}

describe('Tahap 15: EPANET 2.2 Parity', () => {
  it('round-trips [TAGS] and [LABELS] cleanly in .inp export/import', () => {
    const net = makeFixtureNetwork();
    const inp = exportToInp(net);

    assert.match(inp, /\[TAGS\]/);
    assert.match(inp, /NODE\tR1\tSumber Utama/);
    assert.match(inp, /NODE\tJ1\tDMA Utara/);
    assert.match(inp, /LINK\tP1\tPipa Transmisi/);
    assert.match(inp, /\[LABELS\]/);
    assert.match(inp, /"Zona Pelayanan Utara"\tJ1/);
    assert.match(inp, /"Reservoir Timur"/);

    const parsed = parseInpFile(inp);
    assert.equal(parsed.nodes.R1.tag, 'Sumber Utama');
    assert.equal(parsed.nodes.J1.tag, 'DMA Utara');
    assert.equal(parsed.links.P1.tag, 'Pipa Transmisi');
    assert.equal(parsed.mapLabels?.length, 2);
    assert.equal(parsed.mapLabels?.[0].text, 'Zona Pelayanan Utara');
    assert.equal(parsed.mapLabels?.[0].anchorNodeId, 'J1');
    assert.equal(parsed.mapLabels?.[1].text, 'Reservoir Timur');
    assert.equal(parsed.mapLabels?.[1].anchorNodeId, undefined);
  });

  it('computes Reaction Report mass-loss breakdown summing to 100% in CHEMICAL mode', () => {
    const net = makeFixtureNetwork();
    const sim = makeFixtureSimResult();
    const r = computeReactionBreakdown(net, sim);

    assert.ok(r.totalGDay > 0, 'Total reaction rate should be positive');
    assert.ok(r.bulkGDay > 0);
    assert.ok(r.wallGDay > 0);
    assert.ok(r.tankGDay > 0);
    const pctSum = r.bulkPct + r.wallPct + r.tankPct;
    assert.ok(Math.abs(pctSum - 100) < 0.01, `Expected pct sum ~100, got ${pctSum}`);

    const noneNet: HydraulicNetwork = {
      ...net,
      options: { ...net.options, qualityType: 'NONE' },
    };
    const empty = computeReactionBreakdown(noneNet, sim);
    assert.equal(empty.totalGDay, 0);
    assert.equal(empty.bulkPct, 0);
  });

  it('evaluates Map Query filters across nodes, links, static, and dynamic metrics', () => {
    const net = makeFixtureNetwork();
    const sim = makeFixtureSimResult();
    const ts = sim.timesteps[0];

    const lowPressure = evaluateMapQuery(net, ts, {
      target: 'nodes',
      metric: 'pressure',
      operator: 'lt',
      threshold: 20,
    });
    assert.deepEqual(lowPressure.matchedIds, ['J2', 'T1']);
    assert.equal(lowPressure.missingSimulation, false);

    const highVel = evaluateMapQuery(net, ts, {
      target: 'links',
      metric: 'velocity',
      operator: 'gt',
      threshold: 1.0,
    });
    assert.deepEqual(highVel.matchedIds, ['P3']);

    // Reverse flow (-5) should match |Q| >= 5
    const flowCheck = evaluateMapQuery(net, ts, {
      target: 'links',
      metric: 'flow',
      operator: 'gte',
      threshold: 5,
    });
    assert.deepEqual(flowCheck.matchedIds, ['P1', 'P2', 'P3']);

    const eqDia = evaluateMapQuery(net, undefined, {
      target: 'links',
      metric: 'diameter',
      operator: 'eq',
      threshold: 150,
    });
    assert.deepEqual(eqDia.matchedIds, ['P2', 'P3']);
    assert.equal(eqDia.missingSimulation, false);

    const missingSim = evaluateMapQuery(net, undefined, {
      target: 'nodes',
      metric: 'pressure',
      operator: 'lt',
      threshold: 20,
    });
    assert.equal(missingSim.missingSimulation, true);
    assert.deepEqual(missingSim.matchedIds, []);
  });
});
