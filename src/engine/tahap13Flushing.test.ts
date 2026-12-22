import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyFlushingAttributesToNetwork,
  computeAutoFlushingPlan,
  exportFlushingPlanCsv,
} from './autoFlushingPlanner';
import { createDefaultOptions } from './inpParser';
import { HydraulicNetwork, SimulationResult } from './types';

function makeFlushingTestNetwork(qualityType: 'NONE' | 'AGE' | 'CHEMICAL' = 'AGE'): HydraulicNetwork {
  return {
    id: 'flush-test-net',
    name: 'Uji Jaringan Flushing',
    description: 'Branch with stagnant dead-end',
    options: {
      ...createDefaultOptions(),
      flowUnits: 'LPS',
      durationHours: 24,
      qualityType,
      chemicalName: 'Chlorine',
      massUnits: 'mg/L',
    },
    patterns: {},
    curves: {},
    controls: [],
    nodes: {
      'R-1': { id: 'R-1', type: 'reservoir', lat: -6.91, lng: 107.60, elevation: 60, head: 60 },
      'J-1': { id: 'J-1', type: 'junction', lat: -6.91, lng: 107.602, elevation: 30, baseDemand: 5, tag: 'DMA-01' },
      'J-2': { id: 'J-2', type: 'junction', lat: -6.91, lng: 107.604, elevation: 28, baseDemand: 0.2, tag: 'DMA-01' },
      'J-LOW': { id: 'J-LOW', type: 'junction', lat: -6.912, lng: 107.604, elevation: 52, baseDemand: 0.1, tag: 'DMA-02' },
    },
    links: {
      'P-1': { id: 'P-1', type: 'pipe', fromNode: 'R-1', toNode: 'J-1', vertices: [], length: 200, diameter: 200, roughness: 130, minorLoss: 0, status: 'Open' },
      'P-2': { id: 'P-2', type: 'pipe', fromNode: 'J-1', toNode: 'J-2', vertices: [], length: 300, diameter: 100, roughness: 130, minorLoss: 0, status: 'Open' },
      'P-3': { id: 'P-3', type: 'pipe', fromNode: 'J-1', toNode: 'J-LOW', vertices: [], length: 250, diameter: 150, roughness: 130, minorLoss: 0, status: 'Open' },
    },
    zones: [],
  };
}

function makeSimForFlushing(mode: 'AGE' | 'CHEMICAL'): SimulationResult {
  return {
    timesteps: [
      {
        timeHours: 24,
        timeLabel: '24:00',
        nodes: {
          'R-1': { head: 60, pressure: 0, demand: -5.3, waterAge: 0, quality: mode === 'CHEMICAL' ? 0.8 : 0 },
          'J-1': { head: 58, pressure: 28, demand: 5, waterAge: 4, quality: mode === 'CHEMICAL' ? 0.55 : 4 },
          'J-2': { head: 57, pressure: 29, demand: 0.2, waterAge: 38, quality: mode === 'CHEMICAL' ? 0.08 : 38 },
          'J-LOW': { head: 58, pressure: 6, demand: 0.1, waterAge: 18, quality: mode === 'CHEMICAL' ? 0.35 : 18 },
        },
        links: {
          'P-1': { flow: 5.3, velocity: 0.72, unitHeadloss: 2, headloss: 0.4, frictionFactor: 0.02, status: 'Open' },
          'P-2': { flow: 0.2, velocity: 0.05, unitHeadloss: 0.1, headloss: 0.03, frictionFactor: 0.03, status: 'Open' },
          'P-3': { flow: 0.1, velocity: 0.12, unitHeadloss: 0.1, headloss: 0.02, frictionFactor: 0.03, status: 'Open' },
        },
        totalDemand: 5.3,
        totalSupply: 5.3,
        minPressure: 6,
        maxPressure: 29,
        avgPressure: 21,
        maxVelocity: 0.72,
        totalPumpKw: 0,
        converged: true,
        iterations: 4,
        maxHeadError: 0.001,
      },
    ],
    summary: {
      minPressure: 6,
      minPressureNodeId: 'J-LOW',
      maxPressure: 29,
      maxPressureNodeId: 'J-2',
      maxVelocity: 0.72,
      maxVelocityLinkId: 'P-1',
      totalDemandPeak: 5.3,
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

describe('Tahap 13: Auto-Flushing Planner', () => {
  it('prioritizes stagnant dead-end with high water age as kritis and sizes pipe turnover volume', () => {
    const net = makeFlushingTestNetwork('AGE');
    const sim = makeSimForFlushing('AGE');
    const plan = computeAutoFlushingPlan(net, sim, {
      turnoverCycles: 3,
      targetFlushVelocityMs: 1.2,
      waterCostPerM3Idr: 4000,
    });

    assert.equal(plan.deadEndCount, 2);
    assert.ok(plan.points.length >= 2);
    const top = plan.points[0];
    assert.equal(top.nodeId, 'J-2');
    assert.equal(top.priority, 'kritis');
    assert.equal(top.recommendedInterval, 'Mingguan');
    assert.ok(top.reasons.includes('dead-end'));
    assert.ok(top.reasons.includes('low-velocity'));
    assert.ok(top.reasons.includes('high-age'));

    // Pipe P-2: D=0.1m, L=300m -> V = pi/4 * 0.01 * 300 ≈ 2.356 m³; ×3 cycles ≈ 7.069 m³
    const expectedPipeVol = (Math.PI / 4) * 0.1 * 0.1 * 300;
    assert.ok(Math.abs(top.pipeVolumeM3 - expectedPipeVol) < 0.01);
    assert.ok(Math.abs(top.estimatedVolumeM3 - expectedPipeVol * 3) < 0.02);
    assert.equal(top.estimatedCostIdr, Math.round(top.estimatedVolumeM3 * 4000));

    // J-LOW must carry low-pressure warning (< 10 m)
    const jLow = plan.points.find((p) => p.nodeId === 'J-LOW');
    assert.ok(jLow);
    assert.equal(jLow.lowPressureRisk, true);
    assert.ok(jLow.reasons.includes('low-pressure-warning'));
  });

  it('detects low residual chlorine in CHEMICAL mode', () => {
    const net = makeFlushingTestNetwork('CHEMICAL');
    const sim = makeSimForFlushing('CHEMICAL');
    const plan = computeAutoFlushingPlan(net, sim, { minChlorineMgL: 0.2 });

    const top = plan.points[0];
    assert.equal(top.nodeId, 'J-2');
    assert.ok(top.reasons.includes('low-chlorine'));
    assert.equal(top.minChlorineMgL, 0.08);
  });

  it('applyFlushingAttributesToNetwork is immutable and preserves DMA tag, plus CSV export works', () => {
    const net = makeFlushingTestNetwork('AGE');
    const sim = makeSimForFlushing('AGE');
    const plan = computeAutoFlushingPlan(net, sim);

    const updated = applyFlushingAttributesToNetwork(net, plan);
    assert.equal(net.nodes['J-2'].customAttributes, undefined, 'must not mutate input network');
    assert.equal(updated.nodes['J-2'].tag, 'DMA-01', 'must preserve existing DMA tag');
    assert.equal(updated.nodes['J-2'].customAttributes?.flushPriority, 'kritis');

    const csv = exportFlushingPlanCsv(plan, net.name, 'id');
    assert.ok(csv.includes('J-2'));
    assert.ok(csv.includes('kritis'));
  });

  it('handles empty network safely', () => {
    const empty: HydraulicNetwork = {
      id: 'empty',
      name: 'Kosong',
      description: '',
      options: createDefaultOptions(),
      patterns: {},
      curves: {},
      controls: [],
      nodes: {},
      links: {},
      zones: [],
    };
    const plan = computeAutoFlushingPlan(empty, null);
    assert.equal(plan.points.length, 0);
    assert.equal(plan.totalFlushVolumeM3, 0);
  });
});
