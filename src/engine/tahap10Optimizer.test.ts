import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPipeOptimizationToNetwork,
  estimateSinglePipeCostIdr,
  runPipeOptimization,
} from './pipeOptimizer';
import { createDefaultBoqSettings } from './boqEstimator';
import { createDefaultOptions } from './inpParser';
import { runEpanetWasmCore } from './epanetRunnerCore';
import { HydraulicNetwork, PipeLink } from './types';

function makeOptTestNetwork(diameters: { p1: number; p2: number; p3: number }): HydraulicNetwork {
  return {
    id: 'opt-net-1',
    name: 'Jaringan Optimasi Uji',
    description: 'Linear gravity network for multi-objective sizing',
    options: { ...createDefaultOptions(), flowUnits: 'LPS', durationHours: 0 },
    patterns: {},
    curves: {},
    controls: [],
    nodes: {
      'R-1': { id: 'R-1', type: 'reservoir', lat: -6.91, lng: 107.61, elevation: 60, head: 60 },
      'J-1': { id: 'J-1', type: 'junction', lat: -6.911, lng: 107.612, elevation: 30, baseDemand: 4 },
      'J-2': { id: 'J-2', type: 'junction', lat: -6.912, lng: 107.614, elevation: 25, baseDemand: 5 },
      'J-3': { id: 'J-3', type: 'junction', lat: -6.913, lng: 107.616, elevation: 20, baseDemand: 3 },
    },
    links: {
      'P-1': {
        id: 'P-1',
        type: 'pipe',
        fromNode: 'R-1',
        toNode: 'J-1',
        vertices: [],
        length: 400,
        diameter: diameters.p1,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        material: 'PVC',
      },
      'P-2': {
        id: 'P-2',
        type: 'pipe',
        fromNode: 'J-1',
        toNode: 'J-2',
        vertices: [],
        length: 400,
        diameter: diameters.p2,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        material: 'PVC',
      },
      'P-3': {
        id: 'P-3',
        type: 'pipe',
        fromNode: 'J-2',
        toNode: 'J-3',
        vertices: [],
        length: 400,
        diameter: diameters.p3,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        material: 'PVC',
      },
    },
  };
}

describe('Tahap 10 — Multi-Objective Pipe Diameter Optimizer (Cost vs SPAM Pressure)', () => {
  it('computes single pipe cost honoring custom overrides and excavation settings', () => {
    const net = makeOptTestNetwork({ p1: 150, p2: 150, p3: 150 });
    const pipe = net.links['P-1'] as PipeLink;
    const settings = {
      ...createDefaultBoqSettings(),
      includeExcavation: false,
      pipePriceOverrides: { 'PVC|150': 250_000 },
    };
    assert.equal(estimateSinglePipeCostIdr(pipe, 150, 400, settings), 100_000_000);
  });

  it('downsizes oversized pipes to save RAB cost while keeping SPAM pressure >= 10 m via real EPANET 2.2 WASM', async () => {
    const net = makeOptTestNetwork({ p1: 400, p2: 400, p3: 400 });
    const report = await runPipeOptimization(net, {
      config: {
        targetMinPressureM: 10,
        targetMaxVelocityMs: 2.5,
        minDiameterMm: 50,
        maxDiameterMm: 400,
        maxIterations: 24,
      },
      evaluateSimulation: (candidate) => runEpanetWasmCore(candidate),
    });

    assert.equal(report.converged, true);
    assert.ok(report.optimized.minPressureM >= 10, `Expected >= 10m, got ${report.optimized.minPressureM}`);
    assert.ok(report.savingsIdr > 0, `Expected positive cost savings, got ${report.savingsIdr}`);
    assert.ok(report.changes.every((c) => c.status === 'downsize'));
    assert.ok(report.paretoPoints.length >= 2);

    // Input network must remain untouched
    assert.equal((net.links['P-1'] as PipeLink).diameter, 400);

    // Applying changes returns updated copy cleanly
    const applied = applyPipeOptimizationToNetwork(net, report.changes);
    assert.ok((applied.links['P-3'] as PipeLink).diameter < 400);
    assert.equal((net.links['P-3'] as PipeLink).diameter, 400);
  });

  it('repairs undersized network by upsizing bottleneck pipes to satisfy pressure >= 10 m', async () => {
    const net = makeOptTestNetwork({ p1: 50, p2: 50, p3: 50 });
    const report = await runPipeOptimization(net, {
      config: {
        targetMinPressureM: 10,
        targetMaxVelocityMs: 2.5,
        minDiameterMm: 50,
        maxDiameterMm: 300,
        maxIterations: 28,
      },
      evaluateSimulation: (candidate) => runEpanetWasmCore(candidate),
    });

    assert.equal(report.baseline.feasible, false);
    assert.equal(report.converged, true);
    assert.ok(report.optimized.minPressureM >= 10);
    assert.ok(report.changes.some((c) => c.status === 'upsize'));
  });

  it('respects allowedPipeIds selection scope cleanly', async () => {
    const net = makeOptTestNetwork({ p1: 400, p2: 400, p3: 400 });
    const report = await runPipeOptimization(net, {
      config: {
        targetMinPressureM: 10,
        targetMaxVelocityMs: 2.5,
        minDiameterMm: 50,
        maxDiameterMm: 400,
        allowedPipeIds: ['P-3'],
        maxIterations: 12,
      },
      evaluateSimulation: (candidate) => runEpanetWasmCore(candidate),
    });
    assert.ok(report.changes.length > 0);
    assert.ok(report.changes.every((c) => c.pipeId === 'P-3'));
  });
});
