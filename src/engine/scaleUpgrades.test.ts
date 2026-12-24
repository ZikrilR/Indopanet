import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNetworkSpatialIndex, computeLinkGeoBBox } from './rbushSpatialIndex';
import { runNetworkReview } from './reviewAndTools';
import {
  runServerSideSimulation,
  SERVER_SIM_MAX_NODES,
  ServerSimulationValidationError,
  validateServerSimulationPayload,
} from '../services/simulationServer';
import { runSimulationWithComputePolicyAsync } from './remoteSolver';
import { HydraulicNetwork } from './types';

function createSmallTestNetwork(): HydraulicNetwork {
  return {
    id: 'scale_test',
    name: 'Scale Test Network',
    description: 'Unit test network',
    nodes: {
      R1: { id: 'R1', type: 'reservoir', lat: -6.2, lng: 106.8, elevation: 0, head: 50 },
      J1: { id: 'J1', type: 'junction', lat: -6.201, lng: 106.801, elevation: 10, baseDemand: 5 },
      J2: { id: 'J2', type: 'junction', lat: -6.202, lng: 106.802, elevation: 12, baseDemand: 5 },
      // Close to J2 (~4m) without direct link
      J3: { id: 'J3', type: 'junction', lat: -6.20203, lng: 106.80202, elevation: 12, baseDemand: 2 },
      // Orphan node
      J_ORPHAN: { id: 'J_ORPHAN', type: 'junction', lat: -6.205, lng: 106.805, elevation: 10, baseDemand: 1 },
      // Crossing pair endpoints
      JA: { id: 'JA', type: 'junction', lat: -6.203, lng: 106.8, elevation: 10, baseDemand: 1 },
      JB: { id: 'JB', type: 'junction', lat: -6.203, lng: 106.802, elevation: 10, baseDemand: 1 },
      JC: { id: 'JC', type: 'junction', lat: -6.2025, lng: 106.801, elevation: 10, baseDemand: 1 },
      JD: { id: 'JD', type: 'junction', lat: -6.2035, lng: 106.801, elevation: 10, baseDemand: 1 },
    },
    links: {
      P1: {
        id: 'P1',
        type: 'pipe',
        fromNode: 'R1',
        toNode: 'J1',
        length: 150,
        diameter: 200,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        vertices: [{ lat: -6.2005, lng: 106.8015 }],
      },
      P2: {
        id: 'P2',
        type: 'pipe',
        fromNode: 'J1',
        toNode: 'J2',
        length: 150,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
      },
      P_X1: {
        id: 'P_X1',
        type: 'pipe',
        fromNode: 'JA',
        toNode: 'JB',
        length: 220,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
      },
      P_X2: {
        id: 'P_X2',
        type: 'pipe',
        fromNode: 'JC',
        toNode: 'JD',
        length: 110,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
      },
    },
    patterns: {},
    curves: {},
    controls: [],
    options: {
      flowUnits: 'LPS',
      headlossFormula: 'H-W',
      specificGravity: 1,
      viscosity: 1,
      durationHours: 0,
      hydraulicTimestepHours: 1,
      patternTimestepHours: 1,
      reportTimestepHours: 1,
      qualityType: 'NONE',
      chemicalName: '',
      massUnits: 'mg/L',
      diffusivity: 1,
      defaultBulkCoeff: 0,
      defaultWallCoeff: 0,
      accuracy: 0.001,
      trials: 40,
      unbalanced: 'STOP',
      demandMultiplier: 1,
      emitterExponent: 0.5,
      energyCostPerKwh: 1445,
      pumpEfficiencyDefault: 75,
    },
    customerPoints: {
      CP1: {
        id: 'CP1',
        label: 'Rumah 1',
        lat: -6.2012,
        lng: 106.8012,
        baseDemand: 0.5,
        allocatedNodeId: 'J1',
      },
    },
  };
}

test('RBush spatial index accurately queries nodes, bent link bboxes, and customer points', () => {
  const net = createSmallTestNetwork();
  const idx = buildNetworkSpatialIndex(net);
  assert.equal(idx.nodeCount, 9);
  assert.equal(idx.linkCount, 4);
  assert.equal(idx.customerCount, 1);

  const bboxP1 = computeLinkGeoBBox(net, net.links.P1);
  assert.ok(bboxP1);
  assert.equal(bboxP1.maxX, 106.8015);

  const vertexAreaLinks = idx.queryLinks(-6.2007, 106.8013, -6.2003, 106.8017);
  assert.equal(vertexAreaLinks.length, 1);
  assert.equal(vertexAreaLinks[0].id, 'P1');

  const hitNodes = idx.queryNodes(-6.2015, 106.8005, -6.2005, 106.8015);
  assert.deepEqual(
    hitNodes.map((n) => n.id),
    ['J1']
  );

  const hitCps = idx.queryCustomers(-6.2015, 106.801, -6.201, 106.8015);
  assert.equal(hitCps.length, 1);
  assert.equal(hitCps[0].id, 'CP1');
});

test('RBush-accelerated runNetworkReview finds orphan, proximity, and crossing pipes accurately', () => {
  const net = createSmallTestNetwork();
  const report = runNetworkReview(net, 12, 'id');

  assert.ok(report.orphans.some((i) => i.assetId === 'J_ORPHAN'));
  assert.ok(
    report.proximity.some(
      (i) =>
        (i.assetId === 'J2' && i.secondaryAssetId === 'J3') ||
        (i.assetId === 'J3' && i.secondaryAssetId === 'J2')
    )
  );
  assert.ok(
    report.crossingPipes.some(
      (i) =>
        (i.assetId === 'P_X1' && i.secondaryAssetId === 'P_X2') ||
        (i.assetId === 'P_X2' && i.secondaryAssetId === 'P_X1')
    )
  );
});

test('RBush runNetworkReview scales rapidly on a 2,000-node grid network', () => {
  const nodes: HydraulicNetwork['nodes'] = {};
  const links: HydraulicNetwork['links'] = {};
  const cols = 50;
  const rows = 40; // 2,000 nodes
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const id = `N_${r}_${c}`;
      nodes[id] = {
        id,
        type: r === 0 && c === 0 ? 'reservoir' : 'junction',
        lat: -6.2 - r * 0.0005,
        lng: 106.8 + c * 0.0005,
        elevation: 10,
        ...(r === 0 && c === 0 ? { head: 60 } : { baseDemand: 1 }),
      } as HydraulicNetwork['nodes'][string];
      if (c > 0) {
        const lid = `LH_${r}_${c}`;
        links[lid] = {
          id: lid,
          type: 'pipe',
          fromNode: `N_${r}_${c - 1}`,
          toNode: id,
          length: 55,
          diameter: 150,
          roughness: 130,
          minorLoss: 0,
          status: 'Open',
          vertices: [],
        };
      }
      if (r > 0) {
        const lid = `LV_${r}_${c}`;
        links[lid] = {
          id: lid,
          type: 'pipe',
          fromNode: `N_${r - 1}_${c}`,
          toNode: id,
          length: 55,
          diameter: 150,
          roughness: 130,
          minorLoss: 0,
          status: 'Open',
          vertices: [],
        };
      }
    }
  }

  const bigNet: HydraulicNetwork = {
    ...createSmallTestNetwork(),
    nodes,
    links,
    customerPoints: {},
  };

  const t0 = performance.now();
  const report = runNetworkReview(bigNet, 12, 'en');
  const elapsedMs = performance.now() - t0;

  assert.equal(report.orphans.length, 0);
  assert.equal(report.crossingPipes.length, 0);
  assert.equal(report.proximity.length, 0);
  assert.ok(elapsedMs < 2500, `Expected RBush review < 2500ms, got ${elapsedMs.toFixed(1)}ms`);
});

test('server simulation payload validation guards against invalid keys, empty nodes, and oversized networks', () => {
  const valid = createSmallTestNetwork();
  assert.equal(validateServerSimulationPayload(valid).id, 'scale_test');

  assert.throws(() => validateServerSimulationPayload(null), ServerSimulationValidationError);
  assert.throws(
    () => validateServerSimulationPayload({ ...valid, nodes: {} }),
    ServerSimulationValidationError
  );
  assert.throws(
    () =>
      validateServerSimulationPayload(
        JSON.parse('{"nodes":{"J1":{}},"links":{},"options":{},"__proto__":{"polluted":true}}')
      ),
    ServerSimulationValidationError
  );
  assert.throws(
    () =>
      validateServerSimulationPayload({
        ...valid,
        options: { ...valid.options, durationHours: 9999 },
      }),
    ServerSimulationValidationError
  );

  assert.ok(SERVER_SIM_MAX_NODES >= 50_000);
});

test('runServerSideSimulation and compute policy execute EPANET 2.2 WASM cleanly', async () => {
  const net = createSmallTestNetwork();
  const serverRes = await runServerSideSimulation(net, 'id');
  assert.equal(serverRes.executedOn, 'server');
  assert.equal(serverRes.engineUsed, 'epanet-wasm');
  assert.ok(serverRes.timesteps.length >= 1);
  assert.ok(Number.isFinite(serverRes.timesteps[0].nodes.J1.pressure));

  const localRes = await runSimulationWithComputePolicyAsync(net, {
    lang: 'id',
    computeMode: 'local',
  });
  assert.equal(localRes.engineUsed, 'epanet-wasm');
  assert.ok(localRes.timesteps.length >= 1);
});
