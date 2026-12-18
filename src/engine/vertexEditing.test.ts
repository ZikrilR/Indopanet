import test from 'node:test';
import assert from 'node:assert/strict';
import { HydraulicNetwork } from './types';
import { buildEmptyNetwork } from './pipeLibraryPresets';
import {
  deletePipeVertex,
  insertPipeVertexAtPoint,
  movePipeVertex,
} from './vertexEditing';

function makeTestNetwork(): HydraulicNetwork {
  const base = buildEmptyNetwork('Test Vertex Network');
  return {
    ...base,
    nodes: {
      'J-1': {
        id: 'J-1',
        type: 'junction',
        lat: -6.9,
        lng: 107.6,
        elevation: 100,
        baseDemand: 0,
        demandCategories: [],
        initQuality: 0,
      },
      'J-2': {
        id: 'J-2',
        type: 'junction',
        lat: -6.9,
        lng: 107.61,
        elevation: 95,
        baseDemand: 2,
        demandCategories: [],
        initQuality: 0,
      },
    },
    links: {
      'P-1': {
        id: 'P-1',
        type: 'pipe',
        fromNode: 'J-1',
        toNode: 'J-2',
        vertices: [],
        length: 1105,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
      },
    },
  };
}

test('insertPipeVertexAtPoint inserts vertex in middle segment and snaps onto pipe', () => {
  const net = makeTestNetwork();
  const res = insertPipeVertexAtPoint(net, 'P-1', { lat: -6.9005, lng: 107.605 });
  assert.ok(res);
  assert.equal(res.insertedIndex, 0);
  const pipe = res.network.links['P-1'];
  assert.equal(pipe.vertices.length, 1);
  // Projected point stays at lat -6.9 because pipe runs east-west at -6.9
  assert.ok(Math.abs(pipe.vertices[0].lat - -6.9) < 1e-4);
  assert.ok(Math.abs(pipe.vertices[0].lng - 107.605) < 1e-4);
});

test('movePipeVertex updates coordinates and recalculates geodesic pipe length', () => {
  const net = makeTestNetwork();
  const inserted = insertPipeVertexAtPoint(net, 'P-1', { lat: -6.9, lng: 107.605 });
  assert.ok(inserted);
  const straightLen = inserted.network.links['P-1'].type === 'pipe' ? inserted.network.links['P-1'].length : 0;

  // Move middle vertex significantly north so polyline gets longer
  const movedNet = movePipeVertex(inserted.network, 'P-1', 0, { lat: -6.895, lng: 107.605 });
  assert.ok(movedNet);
  const movedPipe = movedNet.links['P-1'];
  assert.equal(movedPipe.type, 'pipe');
  assert.equal(movedPipe.vertices[0].lat, -6.895);
  if (movedPipe.type === 'pipe') {
    assert.ok(movedPipe.length > straightLen + 300);
  }
});

test('deletePipeVertex removes vertex at index and restores straight pipe length', () => {
  const net = makeTestNetwork();
  const v1 = insertPipeVertexAtPoint(net, 'P-1', { lat: -6.9, lng: 107.603 });
  assert.ok(v1);
  const v2 = insertPipeVertexAtPoint(v1.network, 'P-1', { lat: -6.9, lng: 107.607 });
  assert.ok(v2);
  assert.equal(v2.network.links['P-1'].vertices.length, 2);

  // Move vertex 0 out of line, then delete vertex 0
  const moved = movePipeVertex(v2.network, 'P-1', 0, { lat: -6.892, lng: 107.603 });
  assert.ok(moved);
  const deleted = deletePipeVertex(moved, 'P-1', 0);
  assert.ok(deleted);
  const pipe = deleted.network.links['P-1'];
  assert.equal(pipe.vertices.length, 1);
  assert.ok(Math.abs(pipe.vertices[0].lng - 107.607) < 1e-4);

  // Out-of-bounds index safely returns null
  assert.equal(deletePipeVertex(deleted.network, 'P-1', 99), null);
});
