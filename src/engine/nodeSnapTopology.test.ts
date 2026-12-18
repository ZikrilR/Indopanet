import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeConnectivitySubnetworks,
  connectCustomerPointToTarget,
  mergeNodeIntoTarget,
  snapNodeOntoPipe,
} from './nodeSnapTopology';
import { HydraulicNetwork } from './types';

function makeDisconnectedFixture(): HydraulicNetwork {
  return {
    id: 'test-snap',
    name: 'Snap Connectivity Test',
    description: 'Unit test fixture for drag-snap topology',
    nodes: {
      'R-1': {
        id: 'R-1',
        type: 'reservoir',
        lat: -6.91,
        lng: 107.61,
        elevation: 100,
        head: 115,
      },
      'J-1': {
        id: 'J-1',
        type: 'junction',
        lat: -6.91,
        lng: 107.615,
        elevation: 80,
        baseDemand: 2.0,
      },
      'J-2': {
        id: 'J-2',
        type: 'junction',
        lat: -6.91,
        lng: 107.62,
        elevation: 75,
        baseDemand: 1.5,
      },
      // Disconnected 1-pipe island sitting slightly north of P-1
      'J-39': {
        id: 'J-39',
        type: 'junction',
        lat: -6.9096,
        lng: 107.6125,
        elevation: 82,
        baseDemand: 0.5,
      },
      'J-40': {
        id: 'J-40',
        type: 'junction',
        lat: -6.907,
        lng: 107.6125,
        elevation: 84,
        baseDemand: 1.0,
      },
    },
    links: {
      'P-1': {
        id: 'P-1',
        type: 'pipe',
        fromNode: 'R-1',
        toNode: 'J-1',
        length: 550,
        diameter: 200,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
      },
      'P-2': {
        id: 'P-2',
        type: 'pipe',
        fromNode: 'J-1',
        toNode: 'J-2',
        length: 550,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
      },
      'P-52': {
        id: 'P-52',
        type: 'pipe',
        fromNode: 'J-39',
        toNode: 'J-40',
        length: 290,
        diameter: 100,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
      },
    },
    customerPoints: {
      'SR-1': {
        id: 'SR-1',
        label: 'SR-1',
        lat: -6.9101,
        lng: 107.611,
        baseDemand: 0.2,
        allocatedPipeId: 'P-1',
        allocatedNodeId: 'R-1',
      },
    },
    patterns: {},
    curves: {},
    controls: [],
    rules: [],
    options: {
      flowUnits: 'LPS',
      headlossFormula: 'H-W',
      durationHours: 0,
      hydraulicTimestepHours: 1,
      patternTimestepHours: 1,
      demandMultiplier: 1,
      emitterExponent: 0.5,
      specificGravity: 1,
      viscosity: 1,
      accuracy: 0.001,
      trials: 40,
      unbalanced: 'CONTINUE',
      qualityType: 'NONE',
      chemicalName: 'Chlorine',
      defaultBulkCoeff: -0.5,
      defaultWallCoeff: 0,
      energyCostPerKwh: 1500,
      pumpEfficiencyDefault: 75,
    },
  };
}

test('computeConnectivitySubnetworks identifies supplied main network and unsupplied island', () => {
  const net = makeDisconnectedFixture();
  const subnets = computeConnectivitySubnetworks(net);
  assert.equal(subnets.length, 2);

  assert.equal(subnets[0].index, 1);
  assert.equal(subnets[0].hasSupplySource, true);
  assert.equal(subnets[0].pipeCount, 2);
  assert.deepEqual(subnets[0].linkIds.sort(), ['P-1', 'P-2']);

  assert.equal(subnets[1].index, 2);
  assert.equal(subnets[1].hasSupplySource, false);
  assert.equal(subnets[1].pipeCount, 1);
  assert.deepEqual(subnets[1].linkIds, ['P-52']);
});

test('snapNodeOntoPipe moves node, splits target pipe, merges disconnected island live, and preserves attributes', () => {
  const net = makeDisconnectedFixture();
  const res = snapNodeOntoPipe(
    net,
    'J-39',
    'P-1',
    { lat: -6.91, lng: 107.6125 },
    { elevationOverride: 88.5 }
  );
  assert.ok(res, 'snapNodeOntoPipe should succeed');

  const updated = res.network;
  // Original pipe P-1 removed, replaced by P-1_1 and P-1_2
  assert.equal(updated.links['P-1'], undefined);
  assert.ok(updated.links[res.newPipeIds[0]]);
  assert.ok(updated.links[res.newPipeIds[1]]);

  const pA = updated.links[res.newPipeIds[0]];
  const pB = updated.links[res.newPipeIds[1]];
  assert.equal(pA.fromNode, 'R-1');
  assert.equal(pA.toNode, 'J-39');
  assert.equal(pB.fromNode, 'J-39');
  assert.equal(pB.toNode, 'J-1');
  assert.equal(pA.type === 'pipe' ? pA.diameter : 0, 200);
  assert.equal(pB.type === 'pipe' ? pB.diameter : 0, 200);

  // Moved node sits on the pipe line & gets DEM elevation override
  assert.ok(Math.abs(updated.nodes['J-39'].lat - -6.91) < 1e-6);
  assert.equal(updated.nodes['J-39'].elevation, 88.5);

  // Connectivity trace now collapses into 1 supplied sub-network with 4 pipes (2 + 1 + 1 from split)!
  const subnets = computeConnectivitySubnetworks(updated);
  assert.equal(subnets.length, 1);
  assert.equal(subnets[0].hasSupplySource, true);
  assert.equal(subnets[0].pipeCount, 4);

  // Customer point re-allocated to closer half P-1_1
  assert.equal(updated.customerPoints?.['SR-1']?.allocatedPipeId, res.newPipeIds[0]);
});

test('snapNodeOntoPipe rejects snapping a node onto its own incident pipe', () => {
  const net = makeDisconnectedFixture();
  const res = snapNodeOntoPipe(net, 'J-39', 'P-52', { lat: -6.908, lng: 107.6125 });
  assert.equal(res, null);
});

test('mergeNodeIntoTarget rewires incident links, sums junction demands, drops self-loops, and unifies connectivity', () => {
  const net = makeDisconnectedFixture();
  const res = mergeNodeIntoTarget(net, 'J-39', 'J-1');
  assert.ok(res, 'mergeNodeIntoTarget should succeed');

  const updated = res.network;
  assert.equal(updated.nodes['J-39'], undefined);
  assert.equal(updated.links['P-52'].fromNode, 'J-1');
  assert.equal(updated.links['P-52'].toNode, 'J-40');

  // Junction demand preserved (2.0 + 0.5 = 2.5)
  const j1 = updated.nodes['J-1'];
  assert.equal(j1.type === 'junction' ? j1.baseDemand : 0, 2.5);

  // Connectivity trace collapses into 1 supplied network with 3 pipes!
  const subnets = computeConnectivitySubnetworks(updated);
  assert.equal(subnets.length, 1);
  assert.equal(subnets[0].hasSupplySource, true);
  assert.equal(subnets[0].pipeCount, 3);

  // Merging two adjacent nodes drops the zero-length self-loop pipe cleanly
  const selfLoopMerge = mergeNodeIntoTarget(updated, 'J-2', 'J-1');
  assert.ok(selfLoopMerge);
  assert.deepEqual(selfLoopMerge.removedSelfLoopIds, ['P-2']);
  assert.equal(selfLoopMerge.network.links['P-2'], undefined);
});

test('connectCustomerPointToTarget connects to clicked pipe junction and supports direct Shift+node binding', () => {
  const net = makeDisconnectedFixture();
  // Clicking pipe P-1 (R-1 -> J-1) picks valid junction J-1
  const pipeRes = connectCustomerPointToTarget(net, 'SR-1', {
    kind: 'pipe',
    pipeId: 'P-1',
    snapLatLng: { lat: -6.91, lng: 107.611 },
  });
  assert.ok(pipeRes);
  assert.equal(pipeRes.allocatedPipeId, 'P-1');
  assert.equal(pipeRes.allocatedNodeId, 'J-1');
  assert.equal(pipeRes.network.customerPoints?.['SR-1']?.allocatedNodeId, 'J-1');

  // Shift+clicking J-2 connects directly to J-2 and binds incident pipe P-2
  const nodeRes = connectCustomerPointToTarget(pipeRes.network, 'SR-1', {
    kind: 'node',
    nodeId: 'J-2',
  });
  assert.ok(nodeRes);
  assert.equal(nodeRes.allocatedNodeId, 'J-2');
  assert.equal(nodeRes.allocatedPipeId, 'P-2');
  assert.equal(nodeRes.network.customerPoints?.['SR-1']?.allocatedNodeId, 'J-2');
});

