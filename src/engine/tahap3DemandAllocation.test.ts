import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MANAGED_CUSTOMER_CATEGORY_NAME,
  resolveCustomerAllocationSplits,
  runSpatialDemandAllocation,
} from './spatialDemandAllocator';
import {
  allocateCustomerPoints,
  computeCustomerDemandByNode,
  deleteAssetsFromNetwork,
  mergeTwoJunctions,
} from './reviewAndTools';
import { computeNetworkDemandBreakdown } from './demandScenarios';
import { exportToInp } from './inpExporter';
import { HydraulicNetwork, JunctionNode } from './types';

function makeBaseNetwork(): HydraulicNetwork {
  return {
    id: 'test-t3',
    name: 'Test Tahap 3',
    description: 'Unit test network for automated spatial demand allocation',
    nodes: {
      R1: {
        id: 'R1',
        type: 'reservoir',
        lat: -6.2,
        lng: 106.8,
        elevation: 50,
        head: 80,
        enabled: true,
      },
      J1: {
        id: 'J1',
        type: 'junction',
        lat: -6.2,
        lng: 106.801,
        elevation: 20,
        baseDemand: 1.5,
        enabled: true,
      },
      J2: {
        id: 'J2',
        type: 'junction',
        lat: -6.2,
        lng: 106.803,
        elevation: 18,
        baseDemand: 0.5,
        enabled: true,
      },
      J3: {
        id: 'J3',
        type: 'junction',
        lat: -6.201,
        lng: 106.803,
        elevation: 19,
        baseDemand: 0,
        enabled: true,
      },
    },
    links: {
      P0: {
        id: 'P0',
        type: 'pipe',
        fromNode: 'R1',
        toNode: 'J1',
        vertices: [],
        length: 111,
        diameter: 200,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        enabled: true,
      },
      P1: {
        id: 'P1',
        type: 'pipe',
        fromNode: 'J1',
        toNode: 'J2',
        vertices: [],
        length: 222,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        enabled: true,
      },
      P2: {
        id: 'P2',
        type: 'pipe',
        fromNode: 'J2',
        toNode: 'J3',
        vertices: [{ lat: -6.2005, lng: 106.8035 }],
        length: 160,
        diameter: 100,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        enabled: true,
      },
    },
    patterns: {},
    curves: {},
    controls: [],
    options: {
      flowUnits: 'LPS',
      headlossFormula: 'H-W',
      durationHours: 0,
      hydraulicTimestepHours: 1,
      patternTimestepHours: 1,
      demandMultiplier: 1,
      specificGravity: 1,
      viscosity: 1,
      trials: 40,
      accuracy: 0.001,
      qualityType: 'NONE',
      chemicalName: 'Chlorine',
      defaultBulkCoeff: -0.5,
      defaultWallCoeff: -0.1,
      energyCostPerKwh: 1444,
      pumpEfficiencyDefault: 75,
    },
    customerPoints: {},
  };
}

test('nearest-pipe-split proportionally divides demand and honors reservoir safety', () => {
  const net = makeBaseNetwork();
  net.customerPoints = {
    // 25% along P1 from J1 to J2
    CP1: {
      id: 'CP1',
      label: 'SR-1',
      lat: -6.20005,
      lng: 106.8015,
      baseDemand: 4,
      enabled: true,
    },
    // Near pipe P0 (R1 -> J1): 100% must go to J1, never to Reservoir R1
    CP2: {
      id: 'CP2',
      label: 'SR-2',
      lat: -6.20005,
      lng: 106.8002,
      baseDemand: 2,
      enabled: true,
    },
    // Far away -> unallocated warning
    CP_FAR: {
      id: 'CP_FAR',
      label: 'SR-Far',
      lat: -6.21,
      lng: 106.82,
      baseDemand: 1.5,
      enabled: true,
    },
  };

  const report = runSpatialDemandAllocation(net, {
    method: 'nearest-pipe-split',
    scope: 'all',
    rules: [{ id: 'r1', maxDiameterMm: 250, maxDistanceM: 100, enabled: true }],
    applyMode: 'link-customers',
  });

  assert.equal(report.allocatedCount, 2);
  assert.equal(report.unallocatedCount, 1);
  assert.equal(report.splitAllocatedCount, 1);
  assert.equal(report.topologySafe, true);
  assert.equal(report.demandConserved, true);
  assert.equal(report.writesToJunctions, false);
  assert.ok(Math.abs(report.totalAllocatedDemand - 6) < 1e-4);
  assert.ok(Math.abs(report.totalUnallocatedDemand - 1.5) < 1e-4);

  const cp1 = report.updated.CP1;
  assert.equal(cp1.allocatedPipeId, 'P1');
  assert.ok(cp1.allocationSplits && cp1.allocationSplits.length === 2);
  const wJ1 = cp1.allocationSplits.find((s) => s.nodeId === 'J1')?.weight ?? 0;
  const wJ2 = cp1.allocationSplits.find((s) => s.nodeId === 'J2')?.weight ?? 0;
  assert.ok(Math.abs(wJ1 - 0.75) < 0.02, `Expected J1 weight ~0.75, got ${wJ1}`);
  assert.ok(Math.abs(wJ2 - 0.25) < 0.02, `Expected J2 weight ~0.25, got ${wJ2}`);
  assert.ok(Math.abs(wJ1 + wJ2 - 1) < 1e-6);

  const cp2 = report.updated.CP2;
  assert.equal(cp2.allocatedNodeId, 'J1');
  assert.equal(cp2.allocationSplits, undefined);

  assert.equal(report.unallocatedSamples.length, 1);
  assert.equal(report.unallocatedSamples[0].reason, 'exceeds-max-distance');
  assert.ok((report.unallocatedSamples[0].nearestDistanceM ?? 0) > 1000);

  // Check INP export and demand breakdown honor splits identically
  const linkedNet: HydraulicNetwork = { ...net, customerPoints: report.updated };
  const breakdown = computeNetworkDemandBreakdown(linkedNet);
  assert.ok(Math.abs(breakdown.customerPointsDemandTotal - 6) < 1e-4);

  const nodeMap = computeCustomerDemandByNode(linkedNet);
  assert.ok(Math.abs((nodeMap.J1 ?? 0) - (4 * wJ1 + 2)) < 1e-4);
  assert.ok(Math.abs((nodeMap.J2 ?? 0) - 4 * wJ2) < 1e-4);
  assert.equal(nodeMap.R1, undefined);

  const inp = exportToInp(linkedNet, { forSimulation: true });
  assert.ok(inp.includes('[DEMANDS]'));
  assert.ok(inp.includes('J1'));
  assert.ok(inp.includes('J2'));
});

test('nearest-junction Voronoi mode and maxDiameter filtering', () => {
  const net = makeBaseNetwork();
  net.customerPoints = {
    CP_A: {
      id: 'CP_A',
      label: 'SR-A',
      lat: -6.20095,
      lng: 106.80305,
      baseDemand: 1.2,
      enabled: true,
    },
    CP_BIG: {
      id: 'CP_BIG',
      label: 'SR-BigPipe',
      lat: -6.20005,
      lng: 106.8015,
      baseDemand: 0.8,
      enabled: true,
    },
  };

  const jReport = runSpatialDemandAllocation(net, {
    method: 'nearest-junction',
    scope: 'all',
    rules: [{ id: 'r1', maxDiameterMm: 100, maxDistanceM: 40, enabled: true }],
  });
  assert.equal(jReport.updated.CP_A.allocatedNodeId, 'J3');
  assert.equal(jReport.updated.CP_A.allocatedPipeId, undefined);
  assert.equal(jReport.updated.CP_BIG.allocatedNodeId, undefined);

  // Diameter filter test in pipe mode
  const diamReport = runSpatialDemandAllocation(net, {
    method: 'nearest-pipe-split',
    scope: 'all',
    rules: [{ id: 'r1', maxDiameterMm: 100, maxDistanceM: 100, enabled: true }],
  });
  assert.equal(diamReport.updated.CP_A.allocatedPipeId, 'P2');
  assert.equal(diamReport.updated.CP_BIG.allocatedPipeId, undefined);
  const bigSample = diamReport.unallocatedSamples.find((s) => s.id === 'CP_BIG');
  assert.equal(bigSample?.reason, 'exceeds-max-diameter');
});

test('building-area weighting and idempotent junction-category apply mode', () => {
  const net = makeBaseNetwork();
  net.customerPoints = {
    B1: {
      id: 'B1',
      label: 'Ruko 2 Lantai',
      lat: -6.20005,
      lng: 106.802, // midpoint of P1 (50/50 split)
      baseDemand: 0,
      buildingAreaM2: 120,
      buildingFloors: 2,
      enabled: true,
    },
    B2: {
      id: 'B2',
      label: 'Rumah Attr',
      lat: -6.20005,
      lng: 106.802,
      baseDemand: 0,
      customAttributes: { LUAS_M2: 100, LANTAI: 1 },
      enabled: true,
    },
  };

  // (120*2 + 100*1) * 15 L/m²/d = 5100 L/d = 0.059028 L/s
  const r1 = runSpatialDemandAllocation(net, {
    method: 'nearest-pipe-split',
    demandSource: 'building-area',
    buildingLpdPerM2: 15,
    applyMode: 'junction-category',
    rules: [{ id: 'r1', maxDiameterMm: 300, maxDistanceM: 100, enabled: true }],
  });

  const expectedLps = 5100 / 86400;
  assert.equal(r1.writesToJunctions, true);
  assert.ok(Math.abs(r1.totalAllocatedLps - expectedLps) < 1e-3);

  const j1 = r1.updatedNodes.J1 as JunctionNode;
  const j2 = r1.updatedNodes.J2 as JunctionNode;
  assert.equal(j1.baseDemand, 1.5); // primary baseDemand preserved!
  assert.equal(j2.baseDemand, 0.5);
  const catJ1 = j1.demandCategories?.find((c) => c.categoryName === MANAGED_CUSTOMER_CATEGORY_NAME);
  const catJ2 = j2.demandCategories?.find((c) => c.categoryName === MANAGED_CUSTOMER_CATEGORY_NAME);
  assert.ok(catJ1 && catJ2);
  assert.ok(Math.abs(catJ1.baseDemand + catJ2.baseDemand - expectedLps) < 1e-4);

  // Re-running must replace MANAGED_CUSTOMER_CATEGORY_NAME without double-counting
  const net2: HydraulicNetwork = { ...net, nodes: r1.updatedNodes, customerPoints: r1.updated };
  const r2 = runSpatialDemandAllocation(net2, {
    method: 'nearest-pipe-split',
    demandSource: 'building-area',
    buildingLpdPerM2: 15,
    applyMode: 'junction-category',
    rules: [{ id: 'r1', maxDiameterMm: 300, maxDistanceM: 100, enabled: true }],
  });
  const j1After = r2.updatedNodes.J1 as JunctionNode;
  assert.equal(
    j1After.demandCategories?.filter((c) => c.categoryName === MANAGED_CUSTOMER_CATEGORY_NAME).length,
    1
  );
});

test('topology safety: deleting pipe or merging junctions updates allocationSplits cleanly', () => {
  const net = makeBaseNetwork();
  net.customerPoints = {
    CP1: {
      id: 'CP1',
      label: 'SR-1',
      lat: -6.20005,
      lng: 106.8015,
      baseDemand: 2,
      allocatedPipeId: 'P1',
      allocatedNodeId: 'J1',
      allocationSplits: [
        { nodeId: 'J1', weight: 0.75 },
        { nodeId: 'J2', weight: 0.25 },
      ],
    },
  };

  // Merge J2 into J1 -> split collapses cleanly to single node J1 (no duplicate split!)
  const merged = mergeTwoJunctions(net, 'J1', 'J2');
  assert.ok(merged);
  assert.equal(merged.customerPoints?.CP1.allocatedNodeId, 'J1');
  assert.equal(merged.customerPoints?.CP1.allocationSplits, undefined);

  // Delete pipe P1 -> customer point preserved, splits cleared
  const deleted = deleteAssetsFromNetwork(net, [{ kind: 'link', id: 'P1' }]);
  assert.equal(deleted.disconnectedCustomerCount, 1);
  assert.ok(deleted.network.customerPoints?.CP1);
  assert.equal(deleted.network.customerPoints?.CP1.allocatedNodeId, undefined);
  assert.equal(deleted.network.customerPoints?.CP1.allocationSplits, undefined);

  // Helper fallback resolves safely even if one split node is missing
  const partialSplits = resolveCustomerAllocationSplits(net.customerPoints.CP1, {
    J1: net.nodes.J1,
  });
  assert.deepEqual(partialSplits, [{ nodeId: 'J1', weight: 1 }]);
});

test('legacy allocateCustomerPoints wrapper stays compatible & fast on 1000 SR / 200 pipes', () => {
  const net = makeBaseNetwork();
  net.nodes = {};
  net.links = {};
  net.customerPoints = {};

  for (let i = 0; i <= 200; i++) {
    net.nodes[`J${i}`] = {
      id: `J${i}`,
      type: 'junction',
      lat: -6.2 + i * 0.0005,
      lng: 106.8,
      elevation: 15,
      baseDemand: 0,
      enabled: true,
    };
    if (i > 0) {
      net.links[`P${i}`] = {
        id: `P${i}`,
        type: 'pipe',
        fromNode: `J${i - 1}`,
        toNode: `J${i}`,
        vertices: [],
        length: 55,
        diameter: 100,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        enabled: true,
      };
    }
  }

  for (let c = 0; c < 1000; c++) {
    net.customerPoints[`SR${c}`] = {
      id: `SR${c}`,
      label: `SR-${c}`,
      lat: -6.2 + (c / 5) * 0.0005,
      lng: 106.8001,
      baseDemand: 0.02,
      enabled: true,
    };
  }

  const res = allocateCustomerPoints(net, 100);
  assert.equal(res.allocatedCount, 1000);
  assert.equal(res.unallocatedCount, 0);

  const splitRes = runSpatialDemandAllocation(net, {
    method: 'nearest-pipe-split',
    rules: [{ id: 'r1', maxDiameterMm: 300, maxDistanceM: 100, enabled: true }],
  });
  assert.equal(splitRes.allocatedCount, 1000);
  assert.equal(splitRes.demandConserved, true);
  assert.ok(splitRes.elapsedMs < 2000, `Expected fast SpatialGrid2D allocation, got ${splitRes.elapsedMs}ms`);
});
