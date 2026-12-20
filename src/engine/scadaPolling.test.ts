import test from 'node:test';
import assert from 'node:assert/strict';
import {
  mergeScadaObservations,
  parseScadaPayloadToObservations,
  validateScadaEndpointUrl,
} from './scadaPolling';
import type { SensorObservation } from './types';

test('validateScadaEndpointUrl accepts http/https and rejects unsafe or invalid schemes', () => {
  assert.equal(validateScadaEndpointUrl('https://scada.pdam.local/api/telemetry').ok, true);
  assert.equal(validateScadaEndpointUrl('http://localhost:8080/sensors.json').ok, true);
  assert.equal(validateScadaEndpointUrl('').ok, false);
  assert.equal(validateScadaEndpointUrl('javascript:alert(1)').ok, false);
  assert.equal(validateScadaEndpointUrl('file:///etc/passwd').ok, false);
  assert.equal(validateScadaEndpointUrl('not-a-url').ok, false);
});

test('parseScadaPayloadToObservations parses wrapped arrays, infers link kind for flow, and skips bad rows', () => {
  const payload = {
    readings: [
      { nodeId: 'J-1', parameter: 'pressure', value: '24.5', timestamp: '10:00' },
      { linkId: 'P-1', metric: 'debit', reading: 12.3 },
      { assetId: 'T-1', metric: 'level', val: 3.2 },
      { assetId: '', metric: 'pressure', value: 10 },
      { assetId: 'J-2', metric: 'pressure', value: 'NaN' },
    ],
  };
  const obs = parseScadaPayloadToObservations(payload);
  assert.equal(obs.length, 3);
  assert.equal(obs[0].assetKind, 'node');
  assert.equal(obs[0].assetId, 'J-1');
  assert.equal(obs[0].metric, 'pressure');
  assert.equal(obs[0].value, 24.5);
  assert.equal(obs[1].assetKind, 'link');
  assert.equal(obs[1].metric, 'flow');
  assert.equal(obs[2].assetKind, 'node');
  assert.equal(obs[2].metric, 'level');
});

test('mergeScadaObservations upserts matching sensor readings instead of duplicating rows', () => {
  const existing: SensorObservation[] = [
    { id: 's1', assetKind: 'node', assetId: 'J-1', metric: 'pressure', value: 20, timestamp: '09:00' },
    { id: 's2', assetKind: 'node', assetId: 'J-2', metric: 'pressure', value: 15, timestamp: '09:00' },
  ];
  const incoming: SensorObservation[] = [
    { id: 'new1', assetKind: 'node', assetId: 'J-1', metric: 'pressure', value: 23.4, timestamp: '09:05' },
    { id: 'new2', assetKind: 'link', assetId: 'P-1', metric: 'flow', value: 9.8, timestamp: '09:05' },
  ];
  const merged = mergeScadaObservations(existing, incoming);
  assert.equal(merged.length, 3);
  const j1 = merged.find((o) => o.assetId === 'J-1');
  assert.equal(j1?.value, 23.4);
  assert.equal(j1?.timestamp, '09:05');
  assert.ok(merged.some((o) => o.assetId === 'P-1' && o.metric === 'flow'));
});
