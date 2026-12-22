import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createLocalMeterOrigin,
  distancePointToSegment2D,
  localMetersToLatLng,
  projectLatLngToLocalMeters,
  segmentIntersection2D,
  simplifyPolylineDouglasPeucker,
  SpatialGrid2D,
} from './spatialIndex';
import {
  applyValidatedNetworkPatch,
  repairNetworkInvariants,
  validateNetworkInvariants,
} from './topologyInvariants';
import {
  cloneNetworkForSandbox,
  getWasmWorkspaceStats,
  resetEpanetWorkspaceCache,
} from './epanetRunnerCore';
import { runSandboxBatchAsync, runSandboxSimulationAsync } from './solver';
import { buildEmptyNetwork } from './pipeLibraryPresets';
import { HydraulicNetwork } from './types';

function makeTestNetwork(): HydraulicNetwork {
  const net = buildEmptyNetwork('Tahap 1 Test Net');
  net.nodes = {
    R1: {
      id: 'R1',
      type: 'reservoir',
      lat: -6.91,
      lng: 107.61,
      elevation: 100,
      head: 130,
      enabled: true,
    },
    J1: {
      id: 'J1',
      type: 'junction',
      lat: -6.912,
      lng: 107.613,
      elevation: 80,
      baseDemand: 5,
      enabled: true,
    },
    J2: {
      id: 'J2',
      type: 'junction',
      lat: -6.914,
      lng: 107.616,
      elevation: 78,
      baseDemand: 4,
      enabled: true,
    },
  };
  net.links = {
    P1: {
      id: 'P1',
      type: 'pipe',
      fromNode: 'R1',
      toNode: 'J1',
      vertices: [],
      length: 400,
      diameter: 200,
      roughness: 130,
      minorLoss: 0,
      status: 'Open',
      enabled: true,
    },
    P2: {
      id: 'P2',
      type: 'pipe',
      fromNode: 'J1',
      toNode: 'J2',
      vertices: [{ lat: -6.9125, lng: 107.6145 }],
      length: 420,
      diameter: 150,
      roughness: 130,
      minorLoss: 0,
      status: 'Open',
      enabled: true,
    },
  };
  net.customerPoints = {
    SR1: {
      id: 'SR1',
      label: 'Pelanggan 1',
      lat: -6.9138,
      lng: 107.6158,
      baseDemand: 0.2,
      allocatedPipeId: 'P2',
      allocatedNodeId: 'J2',
      enabled: true,
    },
  };
  return net;
}

describe('Tahap 1: Spatial Core, Topology Invariants & Sandbox Worker Pool', () => {
  it('SpatialGrid2D & planar metric utilities handle queries, intersections, and simplification accurately', () => {
    const origin = createLocalMeterOrigin(-6.91, 107.61);
    const pt = { lat: -6.911, lng: 107.612 };
    const xy = projectLatLngToLocalMeters(pt, origin);
    assert.ok(Math.abs(xy.x) > 150 && Math.abs(xy.y) > 90);

    const roundTrip = localMetersToLatLng(xy, origin);
    assert.ok(Math.abs(roundTrip.lat - pt.lat) < 1e-9);
    assert.ok(Math.abs(roundTrip.lng - pt.lng) < 1e-9);

    const grid = new SpatialGrid2D<string>(25);
    grid.insertPoint(10, 10, 'A');
    grid.insertPoint(18, 14, 'B');
    grid.insertPoint(120, 120, 'C');
    grid.insertBBox(0, 50, 60, 55, 'PIPE_X');

    const nearA = grid.queryRadius(12, 12, 15);
    assert.ok(nearA.includes('A'));
    assert.ok(nearA.includes('B'));
    assert.ok(!nearA.includes('C'));

    const pipeHits = grid.queryBBox(25, 45, 35, 60);
    assert.ok(pipeHits.includes('PIPE_X'));

    const hit = segmentIntersection2D(0, 0, 10, 10, 0, 10, 10, 0);
    assert.ok(hit);
    assert.ok(Math.abs(hit.x - 5) < 1e-6 && Math.abs(hit.y - 5) < 1e-6);
    assert.equal(segmentIntersection2D(0, 0, 10, 0, 0, 5, 10, 5), null);

    const proj = distancePointToSegment2D(5, 3, 0, 0, 10, 0);
    assert.ok(Math.abs(proj.dist - 3) < 1e-6);
    assert.ok(Math.abs(proj.t - 0.5) < 1e-6);

    const denseLine = [
      { lat: -6.91, lng: 107.61 },
      { lat: -6.9100001, lng: 107.611 }, // almost collinear (~1cm offset)
      { lat: -6.91, lng: 107.612 },
      { lat: -6.912, lng: 107.612 }, // sharp 90deg corner
      { lat: -6.912, lng: 107.614 },
    ];
    const simplified = simplifyPolylineDouglasPeucker(denseLine, 1.0);
    assert.equal(simplified.length, 4);
    assert.deepEqual(simplified[0], denseLine[0]);
    assert.deepEqual(simplified[simplified.length - 1], denseLine[denseLine.length - 1]);
  });

  it('applyValidatedNetworkPatch enforces strict rollback on invalid topology and protects customer points on delete', () => {
    const net = makeTestNetwork();

    // Strict rollback when one op creates a self-loop
    const rollbackRes = applyValidatedNetworkPatch(
      net,
      [
        {
          kind: 'upsert_node',
          node: {
            id: 'J3',
            type: 'junction',
            lat: -6.915,
            lng: 107.617,
            elevation: 75,
            baseDemand: 2,
          },
        },
        {
          kind: 'upsert_link',
          link: {
            id: 'P_SELF',
            type: 'pipe',
            fromNode: 'J3',
            toNode: 'J3',
            vertices: [],
            length: 100,
            diameter: 100,
            roughness: 130,
            minorLoss: 0,
            status: 'Open',
          },
        },
      ],
      { mode: 'strict' }
    );
    assert.equal(rollbackRes.ok, false);
    assert.equal(rollbackRes.rejectedOps.length, 1);
    assert.equal(rollbackRes.network.nodes.J3, undefined);

    // Best-effort keeps valid J3 and rejects NaN node
    const bestEffortRes = applyValidatedNetworkPatch(
      net,
      [
        {
          kind: 'upsert_node',
          node: {
            id: 'J3',
            type: 'junction',
            lat: -6.915,
            lng: 107.617,
            elevation: 75,
            baseDemand: 2,
          },
        },
        {
          kind: 'upsert_node',
          node: {
            id: 'J_NAN',
            type: 'junction',
            lat: Number.NaN,
            lng: 107.61,
            elevation: 70,
            baseDemand: 1,
          },
        },
      ],
      { mode: 'best-effort' }
    );
    assert.equal(bestEffortRes.ok, false);
    assert.equal(bestEffortRes.appliedCount, 1);
    assert.ok(bestEffortRes.network.nodes.J3);
    assert.equal(bestEffortRes.network.nodes.J_NAN, undefined);

    // Deleting node J2 cascades to P2 and disconnects SR1 WITHOUT deleting SR1
    const blockedDelete = applyValidatedNetworkPatch(net, [
      { kind: 'delete_node', id: 'J2', cascadeLinks: false },
    ]);
    assert.equal(blockedDelete.ok, false);

    const cascadeDelete = applyValidatedNetworkPatch(net, [
      { kind: 'delete_node', id: 'J2', cascadeLinks: true },
    ]);
    assert.equal(cascadeDelete.ok, true);
    assert.equal(cascadeDelete.network.nodes.J2, undefined);
    assert.equal(cascadeDelete.network.links.P2, undefined);
    assert.ok(cascadeDelete.network.customerPoints?.SR1);
    assert.equal(cascadeDelete.network.customerPoints?.SR1.allocatedNodeId, undefined);
    assert.equal(cascadeDelete.network.customerPoints?.SR1.allocatedPipeId, undefined);
  });

  it('applyValidatedNetworkPatch handles atomic split_pipe and repairNetworkInvariants cleans corrupt models', () => {
    const net = makeTestNetwork();

    const splitRes = applyValidatedNetworkPatch(net, [
      {
        kind: 'split_pipe',
        pipeId: 'P2',
        point: { lat: -6.913, lng: 107.615 },
        newNodeId: 'J_MID',
      },
    ]);
    assert.equal(splitRes.ok, true);
    assert.ok(splitRes.network.nodes.J_MID);
    assert.equal(splitRes.network.links.P2, undefined);
    assert.ok(splitRes.network.links.P2_1);
    assert.ok(splitRes.network.links.P2_2);
    assert.equal(splitRes.network.customerPoints?.SR1.allocatedPipeId, 'P2_2');
    assert.equal(validateNetworkInvariants(splitRes.network).length, 0);

    // Inject corrupt assets and verify validateNetworkInvariants + repairNetworkInvariants
    const corrupt: HydraulicNetwork = {
      ...net,
      nodes: {
        ...net.nodes,
        BAD_NODE: {
          id: 'BAD_NODE',
          type: 'junction',
          lat: Number.NaN,
          lng: 107.61,
          elevation: 50,
          baseDemand: 1,
        },
        T_BAD: {
          id: 'T_BAD',
          type: 'tank',
          lat: -6.911,
          lng: 107.611,
          elevation: 95,
          initLevel: 20,
          minLevel: 2,
          maxLevel: 8,
          diameter: -5,
          minVolume: 0,
        },
      },
      links: {
        ...net.links,
        DANGLING: {
          id: 'DANGLING',
          type: 'pipe',
          fromNode: 'MISSING',
          toNode: 'J1',
          vertices: [],
          length: 100,
          diameter: 100,
          roughness: 130,
          minorLoss: 0,
          status: 'Open',
        },
        BAD_PIPE: {
          id: 'BAD_PIPE',
          type: 'pipe',
          fromNode: 'R1',
          toNode: 'J2',
          vertices: [{ lat: Number.NaN, lng: 107.6 }],
          length: -10,
          diameter: 0,
          roughness: -5,
          minorLoss: 0,
          status: 'Open',
        },
      },
    };

    const violations = validateNetworkInvariants(corrupt);
    assert.ok(violations.length >= 4);

    const repaired = repairNetworkInvariants(corrupt);
    assert.equal(repaired.repaired, true);
    assert.deepEqual(repaired.removedNodeIds, ['BAD_NODE']);
    assert.deepEqual(repaired.removedLinkIds, ['DANGLING']);
    assert.equal(validateNetworkInvariants(repaired.network).length, 0);
  });

  it('Sandbox Worker Pool isolates clones, runs real EPANET WASM batches, and recycles workspace per memory threshold', async () => {
    const net = makeTestNetwork();
    const cloned = cloneNetworkForSandbox(net);
    cloned.nodes.J1 = { ...cloned.nodes.J1, elevation: 999 };
    assert.equal(net.nodes.J1.elevation, 80, 'Original network must stay untouched');
    assert.equal(cloned.pipeLibrary, undefined, 'Sandbox clone strips heavy UI library payloads');

    const singleSim = await runSandboxSimulationAsync(net, { lang: 'id' });
    assert.equal(singleSim.summary.convergedAllSteps, true);
    assert.ok(singleSim.timesteps[0].nodes.J1.pressure > 0);

    resetEpanetWorkspaceCache();
    const initialStats = getWasmWorkspaceStats();
    assert.equal(initialStats.runCount, 0);

    const brokenVariant = cloneNetworkForSandbox(net);
    brokenVariant.links = {}; // no pipes connected -> triggers topology error isolated to that batch item

    const v1 = cloneNetworkForSandbox(net);
    v1.options.demandMultiplier = 1.2;
    const v2 = cloneNetworkForSandbox(net);
    v2.options.demandMultiplier = 1.4;
    const v3 = cloneNetworkForSandbox(net);
    v3.options.demandMultiplier = 1.6;

    const batchRes = await runSandboxBatchAsync(
      [
        { id: 'v1', network: v1 },
        { id: 'broken', network: brokenVariant },
        { id: 'v2', network: v2 },
        { id: 'v3', network: v3 },
      ],
      { lang: 'id', recycleEveryRuns: 2 }
    );

    assert.equal(batchRes.length, 4);
    assert.equal(batchRes[0].ok, true);
    assert.equal(batchRes[1].ok, false);
    assert.ok(batchRes[1].error && batchRes[1].error.length > 0);
    assert.equal(batchRes[2].ok, true);
    assert.equal(batchRes[3].ok, true);
    assert.ok(
      (batchRes[3].result?.summary.minPressure ?? Infinity) <
        (batchRes[0].result?.summary.minPressure ?? 0),
      'Higher demand multiplier must produce lower minimum pressure'
    );

    const afterStats = getWasmWorkspaceStats();
    assert.ok(
      afterStats.recycledCount > initialStats.recycledCount,
      `Expected WASM workspace recycle across batch (before=${initialStats.recycledCount}, after=${afterStats.recycledCount})`
    );
  });
});
