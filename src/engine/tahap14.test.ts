import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultOptions } from './inpParser';
import { applyNetworkSkeletonization } from './networkSkeletonization';
import {
  applyAgedRoughnessSuggestions,
  batchSetPipeInstallYear,
  computePipeAgeAudit,
  exportPipeAgeReplacementCsv,
} from './pipeAgeAndReplacement';
import { HydraulicNetwork } from './types';

function makeSkeletonTestNetwork(): HydraulicNetwork {
  return {
    id: 'skel-test',
    name: 'Uji Skeletonisasi',
    description: '',
    nodes: {
      'R-1': {
        id: 'R-1',
        type: 'reservoir',
        lat: -6.2,
        lng: 106.8,
        elevation: 40,
        head: 55,
      },
      'J-1': {
        id: 'J-1',
        type: 'junction',
        lat: -6.201,
        lng: 106.8,
        elevation: 20,
        baseDemand: 2,
      },
      'J-MID': {
        id: 'J-MID',
        type: 'junction',
        lat: -6.202,
        lng: 106.8,
        elevation: 20,
        baseDemand: 0,
      },
      'J-2': {
        id: 'J-2',
        type: 'junction',
        lat: -6.203,
        lng: 106.8,
        elevation: 20,
        baseDemand: 3,
      },
      // Two-segment dead-end branch (DN50) off J-1 -> J-TWIG -> J-LEAF
      'J-TWIG': {
        id: 'J-TWIG',
        type: 'junction',
        lat: -6.201,
        lng: 106.801,
        elevation: 20,
        baseDemand: 0.4,
      },
      'J-LEAF': {
        id: 'J-LEAF',
        type: 'junction',
        lat: -6.201,
        lng: 106.802,
        elevation: 20,
        baseDemand: 0.6,
      },
    },
    links: {
      'P-1': {
        id: 'P-1',
        type: 'pipe',
        fromNode: 'R-1',
        toNode: 'J-1',
        length: 120,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
        material: 'HDPE',
        installYear: 2022,
      },
      'P-2A': {
        id: 'P-2A',
        type: 'pipe',
        fromNode: 'J-1',
        toNode: 'J-MID',
        length: 100,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
        material: 'PVC',
        installYear: 1995,
      },
      'P-2B': {
        id: 'P-2B',
        type: 'pipe',
        fromNode: 'J-MID',
        toNode: 'J-2',
        length: 150,
        diameter: 150,
        roughness: 110,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
        material: 'PVC',
        installYear: 1986,
      },
      'P-BR1': {
        id: 'P-BR1',
        type: 'pipe',
        fromNode: 'J-1',
        toNode: 'J-TWIG',
        length: 60,
        diameter: 50,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
        material: 'PVC',
      },
      'P-BR2': {
        id: 'P-BR2',
        type: 'pipe',
        fromNode: 'J-TWIG',
        toNode: 'J-LEAF',
        length: 40,
        diameter: 50,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
        material: 'PVC',
      },
    },
    patterns: {},
    curves: {},
    controls: [],
    customerPoints: {
      'SR-1': {
        id: 'SR-1',
        label: 'Pelanggan Ujung',
        lat: -6.201,
        lng: 106.802,
        baseDemand: 0.1,
        allocatedNodeId: 'J-LEAF',
        allocatedPipeId: 'P-BR2',
      },
    },
    options: {
      ...createDefaultOptions(),
      headlossFormula: 'H-W',
    },
  };
}

test('network skeletonization trims iterative dead-ends, merges series pipes, and conserves demand + customer points', () => {
  const net = makeSkeletonTestNetwork();
  const { network: skel, stats } = applyNetworkSkeletonization(net, {
    trimDeadEnds: true,
    trimMaxDiameterMm: 75,
    mergeSeriesPipes: true,
    seriesDiameterToleranceMm: 0,
  });

  // J-LEAF & J-TWIG trimmed iteratively, J-MID merged between J-1 and J-2
  assert.deepEqual(stats.trimmedNodeIds.sort(), ['J-LEAF', 'J-TWIG']);
  assert.deepEqual(stats.mergedNodeIds, ['J-MID']);
  assert.equal(stats.beforeNodes, 6);
  assert.equal(stats.afterNodes, 3); // R-1, J-1, J-2
  assert.equal(stats.beforePipes, 5);
  assert.equal(stats.afterPipes, 2); // P-1 and merged P-2A

  // Exact demand conservation: 2 + 0 + 3 + 0.4 + 0.6 = 6.0 LPS
  assert.ok(Math.abs(stats.totalDemandBefore - 6.0) < 1e-6);
  assert.ok(Math.abs(stats.totalDemandAfter - 6.0) < 1e-6);
  assert.equal(skel.nodes['J-1'].type === 'junction' ? skel.nodes['J-1'].baseDemand : 0, 3.0);

  // Customer point rolled safely upstream to J-1 (not left orphaned!)
  assert.equal(skel.customerPoints?.['SR-1']?.allocatedNodeId, 'J-1');

  // Merged pipe combines lengths and calculates hydraulic equivalent C between 110 and 130
  const merged = skel.links['P-2A'];
  assert.equal(merged.type, 'pipe');
  if (merged.type === 'pipe') {
    assert.equal(merged.length, 250);
    assert.ok(merged.roughness > 110 && merged.roughness < 130, `Expected 110 < Ceq < 130, got ${merged.roughness}`);
    assert.equal(merged.vertices.length, 1); // preserved J-MID vertex
  }
});

test('pipe age audit classifies condition tiers, estimates replacement BoQ, and updates aged roughness C', () => {
  const net = makeSkeletonTestNetwork();
  const report = computePipeAgeAudit(net, undefined, 2026, 'id');

  assert.equal(report.totalPipes, 5);
  assert.equal(report.recordedYearCount, 3);
  assert.equal(report.unrecordedYearCount, 2);
  // P-2B installed 1986 => 40 yr old PVC (design 40 yr => 100% => kritis)
  // P-2A installed 1995 => 31 yr old PVC (design 40 yr => 77.5% => tua)
  // P-1 installed 2022 => 4 yr old HDPE (baru)
  assert.equal(report.kritisCount, 1);
  assert.equal(report.tuaCount, 1);
  assert.equal(report.baruCount, 1);
  assert.ok(report.priorityReplacementTotalIdr > 0);
  assert.ok(report.needsRoughnessUpdateCount >= 1);

  const p2bRow = report.rows.find((r) => r.pipeId === 'P-2B');
  assert.ok(p2bRow);
  assert.equal(p2bRow!.condition, 'kritis');
  assert.equal(p2bRow!.ageYears, 40);

  // Apply suggested C to pipes with installYear
  const { network: calibrated, updatedCount } = applyAgedRoughnessSuggestions(net, undefined, 2026);
  assert.ok(updatedCount >= 1);
  const p2aAfter = calibrated.links['P-2A'];
  if (p2aAfter.type === 'pipe') {
    assert.ok(p2aAfter.roughness !== 130 && p2aAfter.roughness <= 140, `Expected aged C <= 140 for 1995 PVC pipe, got ${p2aAfter.roughness}`);
  }

  // Batch assign installYear + CSV export
  const { network: withYears, updatedCount: yrCount } = batchSetPipeInstallYear(
    calibrated,
    ['P-BR1', 'P-BR2'],
    1990,
    true,
    2026
  );
  assert.equal(yrCount, 2);
  const repAfter = computePipeAgeAudit(withYears, undefined, 2026, 'id');
  assert.equal(repAfter.recordedYearCount, 5);
  const csv = exportPipeAgeReplacementCsv(repAfter, withYears.name, 'id');
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv, /P-2B,Umum,PVC,150/);
});
