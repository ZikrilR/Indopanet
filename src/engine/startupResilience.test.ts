import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeLoadedNetwork } from './pipeLibraryPresets';
import { getUnitConversion } from './units';
import { computeConnectivitySubnetworks } from './nodeSnapTopology';
import type { FlowUnits } from './types';

test('getUnitConversion falls back cleanly to LPS when flowUnits is missing or invalid', () => {
  const convUndefined = getUnitConversion(undefined as unknown as FlowUnits);
  assert.equal(convUndefined.flowLabel, 'LPS');
  assert.equal(convUndefined.isSI, true);
  assert.equal(convUndefined.lengthLabel, 'm');

  const convUnknown = getUnitConversion('INVALID' as unknown as FlowUnits, Number.NaN);
  assert.equal(convUnknown.flowLabel, 'LPS');
  assert.equal(convUnknown.pressurePerM, 1);
});

test('sanitizeLoadedNetwork repairs partial legacy autosave payloads safely', () => {
  const sanitized = sanitizeLoadedNetwork({
    id: 'legacy-1',
    name: 'Legacy Proyek',
    nodes: {
      R1: { id: 'R1', type: 'reservoir', lat: -6.9, lng: 107.6, elevation: 100 },
      J1: { id: 'J1', type: 'junction', lat: -6.91, lng: 107.61, elevation: 90, baseDemand: 1 },
      BAD: { id: 'BAD', type: 'junction', lat: null, lng: undefined, elevation: 80 },
    },
    links: {
      P1: {
        id: 'P1',
        type: 'pipe',
        startNodeId: 'R1',
        endNodeId: 'J1',
        diameter: 150,
        length: 500,
        roughness: 120,
      },
      DANGLING: {
        id: 'DANGLING',
        type: 'pipe',
        fromNode: 'MISSING',
        toNode: 'J1',
        diameter: 100,
        length: 200,
        roughness: 120,
      },
    },
    options: { units: 'GPM' },
  });

  assert.ok(sanitized);
  assert.equal(sanitized.options.flowUnits, 'GPM');
  assert.ok(sanitized.nodes.R1);
  assert.ok(sanitized.nodes.J1);
  assert.equal(sanitized.nodes.BAD, undefined);
  assert.ok(sanitized.links.P1);
  assert.equal(sanitized.links.P1.fromNode, 'R1');
  assert.equal(sanitized.links.P1.toNode, 'J1');
  assert.deepEqual(sanitized.links.P1.vertices, []);
  assert.equal(sanitized.links.DANGLING, undefined);
  assert.deepEqual(sanitized.controls, []);
  assert.deepEqual(sanitized.patterns, {});
  assert.deepEqual(sanitized.curves, {});

  // Connectivity trace runs cleanly on the sanitized network
  const subs = computeConnectivitySubnetworks(sanitized);
  assert.equal(subs.length, 1);
  assert.equal(subs[0].pipeCount, 1);
  assert.equal(subs[0].hasSupplySource, true);
});

test('sanitizeLoadedNetwork rejects non-object or structurally invalid payloads', () => {
  assert.equal(sanitizeLoadedNetwork(null), null);
  assert.equal(sanitizeLoadedNetwork('corrupt'), null);
  assert.equal(sanitizeLoadedNetwork({ nodes: [], links: {}, options: {} }), null);
});
