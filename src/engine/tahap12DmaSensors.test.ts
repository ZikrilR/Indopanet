import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeDmaAndSensorPlacement,
  applyDmaTagsToNetwork,
  exportDmaAndSensorCsv,
} from './dmaAndSensorPlacement';
import { createDefaultOptions } from './inpParser';
import { HydraulicNetwork, SimulationResult } from './types';

function makeLoopedMultiZoneNetwork(): HydraulicNetwork {
  return {
    id: 'dma-test-net',
    name: 'Uji Jaringan DMA Multi-Sektor',
    description: '2-row looped distribution grid for DMA & sensor tests',
    options: { ...createDefaultOptions(), flowUnits: 'LPS', durationHours: 24 },
    patterns: {},
    curves: {},
    controls: [],
    nodes: {
      'R-1': { id: 'R-1', type: 'reservoir', lat: -6.91, lng: 107.60, elevation: 80, head: 80 },
      'J-1': { id: 'J-1', type: 'junction', lat: -6.91, lng: 107.603, elevation: 45, baseDemand: 3, tag: 'Zona-Barat' },
      'J-2': { id: 'J-2', type: 'junction', lat: -6.91, lng: 107.606, elevation: 42, baseDemand: 4, tag: 'Zona-Barat' },
      'J-3': { id: 'J-3', type: 'junction', lat: -6.91, lng: 107.612, elevation: 32, baseDemand: 5, tag: 'Zona-Timur' },
      'J-4': { id: 'J-4', type: 'junction', lat: -6.91, lng: 107.615, elevation: 25, baseDemand: 4, tag: 'Zona-Timur' },
      'J-5': { id: 'J-5', type: 'junction', lat: -6.914, lng: 107.603, elevation: 40, baseDemand: 3, tag: 'Zona-Barat' },
      'J-6': { id: 'J-6', type: 'junction', lat: -6.914, lng: 107.606, elevation: 38, baseDemand: 3, tag: 'Zona-Barat' },
      'J-7': { id: 'J-7', type: 'junction', lat: -6.914, lng: 107.612, elevation: 28, baseDemand: 6, tag: 'Zona-Timur' },
      'J-8': { id: 'J-8', type: 'junction', lat: -6.914, lng: 107.615, elevation: 22, baseDemand: 5, tag: 'Zona-Timur' },
    },
    links: {
      'P-0': { id: 'P-0', type: 'pipe', fromNode: 'R-1', toNode: 'J-1', vertices: [], length: 320, diameter: 250, roughness: 130, minorLoss: 0, status: 'Open' },
      'P-1': { id: 'P-1', type: 'pipe', fromNode: 'J-1', toNode: 'J-2', vertices: [], length: 320, diameter: 200, roughness: 130, minorLoss: 0, status: 'Open' },
      'P-2': { id: 'P-2', type: 'pipe', fromNode: 'J-2', toNode: 'J-3', vertices: [], length: 650, diameter: 200, roughness: 130, minorLoss: 0, status: 'Open' },
      'P-3': { id: 'P-3', type: 'pipe', fromNode: 'J-3', toNode: 'J-4', vertices: [], length: 320, diameter: 150, roughness: 130, minorLoss: 0, status: 'Open' },
      'P-4': { id: 'P-4', type: 'pipe', fromNode: 'J-1', toNode: 'J-5', vertices: [], length: 440, diameter: 150, roughness: 130, minorLoss: 0, status: 'Open' },
      'P-5': { id: 'P-5', type: 'pipe', fromNode: 'J-2', toNode: 'J-6', vertices: [], length: 440, diameter: 150, roughness: 130, minorLoss: 0, status: 'Open' },
      'P-6': { id: 'P-6', type: 'pipe', fromNode: 'J-5', toNode: 'J-6', vertices: [], length: 320, diameter: 150, roughness: 130, minorLoss: 0, status: 'Open' },
      'P-7': { id: 'P-7', type: 'pipe', fromNode: 'J-6', toNode: 'J-7', vertices: [], length: 650, diameter: 110, roughness: 130, minorLoss: 0, status: 'Open' },
      'P-8': { id: 'P-8', type: 'pipe', fromNode: 'J-3', toNode: 'J-7', vertices: [], length: 440, diameter: 150, roughness: 130, minorLoss: 0, status: 'Open' },
      'P-9': { id: 'P-9', type: 'pipe', fromNode: 'J-7', toNode: 'J-8', vertices: [], length: 320, diameter: 110, roughness: 130, minorLoss: 0, status: 'Open' },
      'P-10': { id: 'P-10', type: 'pipe', fromNode: 'J-4', toNode: 'J-8', vertices: [], length: 440, diameter: 110, roughness: 130, minorLoss: 0, status: 'Open' },
    },
    customerPoints: {
      'SR-1': { id: 'SR-1', label: 'Pelanggan 1', lat: -6.91, lng: 107.603, baseDemand: 0.2, allocatedNodeId: 'J-1' },
      'SR-2': { id: 'SR-2', label: 'Pelanggan 2', lat: -6.914, lng: 107.615, baseDemand: 0.3, allocatedNodeId: 'J-8' },
    },
    zones: [],
  };
}

function makeFakeSimResult(): SimulationResult {
  const pressures: Record<string, [number, number]> = {
    'J-1': [33, 29],
    'J-2': [31, 25],
    'J-3': [28, 19],
    'J-4': [25, 14],
    'J-5': [30, 24],
    'J-6': [29, 22],
    'J-7': [26, 17],
    'J-8': [23, 12],
  };
  const flows: Record<string, [number, number]> = {
    'P-0': [20, 33],
    'P-1': [14, 22],
    'P-2': [9, 16],
    'P-3': [4, 7],
    'P-7': [3, 6],
  };
  const mkStep = (timeHours: number, idx: 0 | 1) => ({
    timeHours,
    timeLabel: `${String(timeHours).padStart(2, '0')}:00`,
    nodes: Object.fromEntries(
      Object.entries(pressures).map(([id, pair]) => [
        id,
        { head: pair[idx] + 30, pressure: pair[idx], demand: 3, waterAge: 2, quality: 0 },
      ])
    ),
    links: Object.fromEntries(
      Object.entries(flows).map(([id, pair]) => [
        id,
        { flow: pair[idx], velocity: 0.9, unitHeadloss: 2, headloss: 1, frictionFactor: 0.02, status: 'Open' as const },
      ])
    ),
    totalDemand: 33,
    totalSupply: 33,
    minPressure: idx === 0 ? 23 : 12,
    maxPressure: idx === 0 ? 33 : 29,
    avgPressure: idx === 0 ? 28 : 20,
    maxVelocity: 1.1,
    totalPumpKw: 0,
    converged: true,
    iterations: 5,
    maxHeadError: 0.001,
  });

  return {
    timesteps: [mkStep(0, 0), mkStep(12, 1)],
    summary: {
      minPressure: 12,
      minPressureNodeId: 'J-8',
      maxPressure: 33,
      maxPressureNodeId: 'J-1',
      maxVelocity: 1.1,
      maxVelocityLinkId: 'P-0',
      totalDemandPeak: 33,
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

describe('Tahap 12: DMA Management & Optimal Sensor Placement', () => {
  it('auto-partitions network into balanced DMAs and classifies inlet meter + boundary valves', () => {
    const net = makeLoopedMultiZoneNetwork();
    const sim = makeFakeSimResult();
    const report = analyzeDmaAndSensorPlacement(net, sim, {
      mode: 'auto-sector',
      targetDmaCount: 2,
      sensorCount: 3,
    });

    assert.equal(report.effectiveDmaCount, 2);
    assert.equal(report.usedExistingTags, false);
    assert.equal(report.totalJunctions, 8);
    assert.ok(report.boundaryLinks.length >= 1, 'must find cross-DMA boundary links');

    // Every DMA without direct reservoir source must have at least one inlet meter
    for (const z of report.zones) {
      if (!z.hasDirectSource) {
        assert.ok(
          z.inletMeterLinks.length >= 1,
          `DMA ${z.dmaId} without direct source must retain an inlet meter`
        );
      }
      assert.equal(z.isIsolationRisk, false);
    }
  });

  it('respects existing-tags mode and promotes the highest-flow crossing pipe to inlet-meter', () => {
    const net = makeLoopedMultiZoneNetwork();
    const sim = makeFakeSimResult();
    const report = analyzeDmaAndSensorPlacement(net, sim, {
      mode: 'existing-tags',
      targetDmaCount: 4,
      sensorCount: 4,
    });

    assert.equal(report.usedExistingTags, true);
    assert.equal(report.effectiveDmaCount, 2);
    assert.equal(report.inletMeters.length, 1);
    assert.equal(report.inletMeters[0].linkId, 'P-2');
    assert.equal(report.boundaryValves.length, 1);
    assert.equal(report.boundaryValves[0].linkId, 'P-7');
  });

  it('places sensors greedily with monotonic cumulative coverage and DMA diversity', () => {
    const net = makeLoopedMultiZoneNetwork();
    const sim = makeFakeSimResult();
    const report = analyzeDmaAndSensorPlacement(net, sim, {
      mode: 'existing-tags',
      targetDmaCount: 2,
      sensorCount: 3,
      coverageRadiusM: 450,
    });

    assert.equal(report.sensors.length, 3);
    const firstTwoDmas = new Set(report.sensors.slice(0, 2).map((s) => s.dmaId));
    assert.equal(firstTwoDmas.size, 2, 'first 2 sensors should cover both DMAs');

    let prev = 0;
    for (const s of report.sensors) {
      assert.ok(
        s.cumulativeCoveragePct >= prev,
        'cumulative coverage must be monotonically non-decreasing'
      );
      prev = s.cumulativeCoveragePct;
    }
    assert.ok(report.coveragePct > 0);
  });

  it('applyDmaTagsToNetwork is immutable, generates zone polygons, and exports valid CSV', () => {
    const net = makeLoopedMultiZoneNetwork();
    const sim = makeFakeSimResult();
    const report = analyzeDmaAndSensorPlacement(net, sim, {
      mode: 'auto-sector',
      targetDmaCount: 2,
      sensorCount: 2,
    });

    const originalJ1Tag = net.nodes['J-1'].tag;
    const updated = applyDmaTagsToNetwork(net, report, true);

    assert.equal(net.nodes['J-1'].tag, originalJ1Tag, 'must not mutate input network');
    assert.equal(updated.nodes['J-1'].tag, report.nodeToDma['J-1']);
    assert.equal(updated.customerPoints?.['SR-1']?.zone, report.nodeToDma['J-1']);
    assert.equal(updated.zones?.length, 2);

    const csv = exportDmaAndSensorCsv(report, net.name, 'id');
    assert.ok(csv.includes('DMA-01'));
    assert.ok(csv.includes('BOUNDARY'));
    assert.ok(csv.includes('SENSOR'));
  });

  it('handles empty network safely without throwing', () => {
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
    const report = analyzeDmaAndSensorPlacement(empty, null, {
      mode: 'auto-sector',
      targetDmaCount: 3,
      sensorCount: 3,
    });
    assert.equal(report.effectiveDmaCount, 0);
    assert.equal(report.sensors.length, 0);
    assert.equal(report.coveragePct, 0);
  });
});
