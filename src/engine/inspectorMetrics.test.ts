import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEmptyNetwork } from './pipeLibraryPresets';
import {
  computeNodeLeakageFlow,
  computeNodePressureBounds,
  computePipeLeakageFlow,
} from './inspectorMetrics';
import type { TimestepResult } from './types';

function makeStep(timeHours: number, pJ1: number, pJ2: number): TimestepResult {
  return {
    timeHours,
    timeLabel: `${String(timeHours).padStart(2, '0')}:00`,
    nodes: {
      R1: { head: 100, pressure: 0, demand: -5, waterAge: 0, quality: 0 },
      J1: { head: 90 + pJ1, pressure: pJ1, demand: 2.5, waterAge: 1, quality: 0 },
      J2: { head: 85 + pJ2, pressure: pJ2, demand: 2.5, waterAge: 2, quality: 0 },
    },
    links: {
      P1: { flow: 5, velocity: 0.6, unitHeadloss: 2.5, headloss: 1.25, frictionFactor: 0.02, status: 'Open' },
    },
    totalDemand: 5,
    totalSupply: 5,
    minPressure: Math.min(pJ1, pJ2),
    maxPressure: Math.max(pJ1, pJ2),
    avgPressure: (pJ1 + pJ2) / 2,
    maxVelocity: 0.6,
    totalPumpKw: 0,
    converged: true,
    iterations: 3,
    maxHeadError: 0.0001,
  };
}

test('computeNodePressureBounds returns min/max across EPS timesteps and null before simulation', () => {
  assert.equal(computeNodePressureBounds('J1', undefined, undefined), null);

  const steps = [makeStep(0, 24.5, 18.2), makeStep(1, 19.1, 14.0), makeStep(2, 28.4, 21.7)];
  const bounds = computeNodePressureBounds('J1', steps[1], steps);
  assert.ok(bounds);
  assert.equal(bounds.minPressure, 19.1);
  assert.equal(bounds.maxPressure, 28.4);
});

test('computePipeLeakageFlow and computeNodeLeakageFlow return null unsimulated and positive flow when leakArea > 0', () => {
  const net = buildEmptyNetwork('Leak Test');
  net.nodes.J1 = { id: 'J1', type: 'junction', lat: -6.9, lng: 107.6, elevation: 50, baseDemand: 1 };
  net.nodes.J2 = { id: 'J2', type: 'junction', lat: -6.905, lng: 107.6, elevation: 48, baseDemand: 1 };
  net.links.P1 = {
    id: 'P1',
    type: 'pipe',
    fromNode: 'J1',
    toNode: 'J2',
    vertices: [],
    length: 500,
    diameter: 150,
    roughness: 130,
    minorLoss: 0,
    status: 'Open',
    leakArea: 10,
  };

  assert.equal(computePipeLeakageFlow(net, net.links.P1, undefined), null);
  assert.equal(computeNodeLeakageFlow(net, 'J1', undefined), null);

  const step = makeStep(0, 25, 20);
  const pipeLeak = computePipeLeakageFlow(net, net.links.P1, step);
  const nodeLeak = computeNodeLeakageFlow(net, 'J1', step);
  assert.ok(pipeLeak !== null && pipeLeak > 0);
  assert.ok(nodeLeak !== null && Math.abs(nodeLeak - pipeLeak / 2) < 1e-6);
});
