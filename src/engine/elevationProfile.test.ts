import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPipeElevationProfile,
  projectLatLngToPolyline,
  replaceSplitPipeInProfileIds,
} from './elevationProfile';
import { splitPipeAtPoint } from './reviewAndTools';
import { buildEmptyNetwork } from './pipeLibraryPresets';
import { HydraulicNetwork, UserDemLayerConfig } from './types';
import {
  clearCopernicusCache,
  fetchBatchElevationsMeters,
  sampleActiveDemElevationMeters,
  setCopernicusCacheEntries,
} from '../services/elevationService';

function makeTestNetwork(): HydraulicNetwork {
  const net = buildEmptyNetwork('Test Profile Net');
  net.nodes = {
    R1: {
      id: 'R1',
      type: 'reservoir',
      lat: 5.04,
      lng: 97.31,
      elevation: 10,
      head: 25,
      enabled: true,
    },
    J1: {
      id: 'J1',
      type: 'junction',
      lat: 5.04,
      lng: 97.319,
      elevation: 6,
      baseDemand: 2,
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
      length: 1000,
      diameter: 150,
      roughness: 130,
      minorLoss: 0,
      status: 'Open',
    },
  };
  return net;
}

test('buildPipeElevationProfile anchors start/end to node elevations and computes stats/peak/slope', () => {
  const net = makeTestNetwork();
  // R1.elevation = 10, J1.elevation = 6 while DEM endpoints are at 5m, peaking +12m at midpoint
  const profile = buildPipeElevationProfile(net, ['P1'], (pt) => {
    const t = (pt.lng - 97.31) / 0.009;
    return 5 + 12 * Math.sin(Math.PI * Math.max(0, Math.min(1, t)));
  });

  assert.ok(profile, 'profile should be created');
  assert.equal(profile.primaryLinkId, 'P1');
  assert.equal(profile.fromNode, 'R1');
  assert.equal(profile.toNode, 'J1');
  assert.deepEqual(profile.nodeIds, ['R1', 'J1']);
  assert.equal(profile.startElevM, 10, 'start elevation must match R1 node elevation');
  assert.equal(profile.endElevM, 6, 'end elevation must match J1 node elevation');
  assert.equal(profile.samples[0].elevM, 10);
  assert.equal(profile.samples[profile.samples.length - 1].elevM, 6);
  assert.equal(profile.demSynced, false, 'nodes intentionally differ from 5m DEM endpoints');
  assert.ok(profile.maxDemDiffM >= 4.9);
  assert.ok(profile.totalDistM > 900 && profile.totalDistM < 1100);
  assert.ok(profile.minElevM >= 5.9 && profile.minElevM <= 6.2);
  assert.ok(profile.maxElevM >= 19.0, 'anchored terrain hill should rise above endpoints');
  assert.ok(profile.avgElevM > profile.minElevM && profile.avgElevM < profile.maxElevM);
  assert.ok(profile.elevGainM > 8, 'elevGainM should track ascent to peak');
  assert.ok(profile.elevLossM > 10, 'elevLossM should track descent after peak');
  assert.ok(profile.maxSlopePct > 1, 'maxSlopePct should be positive');
  assert.ok(profile.avgSlopePct > 0.5, 'avgSlopePct should be positive');
  assert.ok(Math.abs(profile.peakPoint.latLng.lng - 97.3145) < 0.002);
});

test('buildPipeElevationProfile reports demSynced true once endpoints align with DEM and works in GPM (ft)', () => {
  const net = makeTestNetwork();
  // Sync nodes to DEM fn = 5m at endpoints
  net.nodes.R1.elevation = 5;
  net.nodes.J1.elevation = 5;
  const demFn = (pt: { lat: number; lng: number }) => {
    const t = (pt.lng - 97.31) / 0.009;
    return 5 + 12 * Math.sin(Math.PI * Math.max(0, Math.min(1, t)));
  };
  const syncedProfile = buildPipeElevationProfile(net, ['P1'], demFn);
  assert.ok(syncedProfile);
  assert.equal(syncedProfile.demSynced, true);
  assert.equal(syncedProfile.maxDemDiffM, 0);
  assert.equal(syncedProfile.startElevM, 5);
  assert.equal(syncedProfile.endElevM, 5);

  // Check US Customary (GPM -> node elevations stored in ft, profile normalizes to meters)
  net.options.flowUnits = 'GPM';
  net.nodes.R1.elevation = 32.8084; // 10 m
  net.nodes.J1.elevation = 19.68504; // 6 m
  const usProfile = buildPipeElevationProfile(net, ['P1'], () => null);
  assert.ok(usProfile);
  assert.ok(Math.abs(usProfile.startElevM - 10) < 0.01);
  assert.ok(Math.abs(usProfile.endElevM - 6) < 0.01);
});

test('projectLatLngToPolyline snaps cursor coordinates onto pipe geometry', () => {
  const proj = projectLatLngToPolyline(
    { lat: 5.041, lng: 97.3145 },
    [
      { lat: 5.04, lng: 97.31 },
      { lat: 5.04, lng: 97.319 },
    ]
  );
  assert.ok(proj);
  assert.ok(Math.abs(proj.projLatLng.lat - 5.04) < 1e-6);
  assert.ok(Math.abs(proj.projLatLng.lng - 97.3145) < 1e-6);
  assert.ok(proj.distAlongM > 450 && proj.distAlongM < 550);
  assert.ok(proj.perpDistM > 90 && proj.perpDistM < 130);
});

test('splitPipeAtPoint + replaceSplitPipeInProfileIds keeps continuous profile chain with exact intermediate node elevation', () => {
  const net = makeTestNetwork();
  const splitRes = splitPipeAtPoint(
    net,
    'P1',
    { lat: 5.04, lng: 97.3145 },
    { elevationOverride: 17.4, nodeType: 'junction' }
  );
  assert.ok(splitRes);
  const newNode = splitRes.network.nodes[splitRes.newJunctionId];
  assert.ok(newNode);
  assert.equal(newNode.type, 'junction');
  assert.equal(newNode.elevation, 17.4);

  const chainIds = replaceSplitPipeInProfileIds(['P1'], 'P1', splitRes.newPipeIds);
  assert.deepEqual(chainIds, ['P1_1', 'P1_2']);

  const updatedProfile = buildPipeElevationProfile(splitRes.network, chainIds, (pt) => {
    const t = (pt.lng - 97.31) / 0.009;
    return 5 + 12.4 * Math.sin(Math.PI * Math.max(0, Math.min(1, t)));
  });
  assert.ok(updatedProfile);
  assert.equal(updatedProfile.linkIds.length, 2);
  assert.deepEqual(updatedProfile.nodeIds, ['R1', splitRes.newJunctionId, 'J1']);
  assert.equal(updatedProfile.startElevM, 10);
  assert.equal(updatedProfile.endElevM, 6);
  assert.equal(updatedProfile.intermediateNodes.length, 1);
  assert.equal(updatedProfile.intermediateNodes[0].nodeId, splitRes.newJunctionId);
  assert.equal(updatedProfile.intermediateNodes[0].elevM, 17.4);
  const exactInterSample = updatedProfile.samples.find(
    (s) => Math.abs(s.distM - updatedProfile.intermediateNodes[0].distM) < 1e-3
  );
  assert.ok(exactInterSample);
  assert.equal(exactInterSample.elevM, 17.4);
});

test('splitPipeAtPoint honors reservoir/tank nodeType when snapping on pipe', () => {
  const net = makeTestNetwork();
  const tankSplit = splitPipeAtPoint(
    net,
    'P1',
    { lat: 5.04, lng: 97.3145 },
    { elevationOverride: 22.5, nodeType: 'tank' }
  );
  assert.ok(tankSplit);
  const tank = tankSplit.network.nodes[tankSplit.newJunctionId];
  assert.equal(tank.type, 'tank');
  assert.equal(tank.elevation, 22.5);
});

test('sampleActiveDemElevationMeters and fetchBatchElevationsMeters agree across all DEM sources and ignore userDem when inactive', async () => {
  clearCopernicusCache();
  const pt = { lat: -6.9147, lng: 107.6098 };
  const outsideRasterPt = { lat: 5.04, lng: 97.31 };

  const customDem: UserDemLayerConfig = {
    enabled: true,
    fileName: 'test.asc',
    unit: 'm',
    offsetM: 2,
    width: 2,
    height: 2,
    bounds: [107.55, -6.95, 107.65, -6.88],
    values: [100, 100, 100, 100],
  };

  // 1. srtm-regional MUST ignore userDem even when customDem.enabled === true
  const srtmSample = sampleActiveDemElevationMeters(pt, 'srtm-regional', 5, customDem);
  const [srtmBatch] = await fetchBatchElevationsMeters([pt], 'srtm-regional', 5, customDem);
  assert.equal(srtmSample.sourceKind, 'terrain-dem');
  assert.equal(srtmSample.elevationM, srtmBatch);
  assert.notEqual(srtmSample.elevationM, 102);

  // 2. local-datum matches batch with offset
  const localSample = sampleActiveDemElevationMeters(pt, 'local-datum', -3.5, customDem);
  const [localBatch] = await fetchBatchElevationsMeters([pt], 'local-datum', -3.5, customDem);
  assert.equal(localSample.elevationM, localBatch);

  // 3. user-dem inside bounds uses raster + user offset, outside raster falls back to NKRI srtm identically
  const userInside = sampleActiveDemElevationMeters(pt, 'user-dem', 5, customDem);
  const userOutside = sampleActiveDemElevationMeters(outsideRasterPt, 'user-dem', 5, customDem);
  const [batchInside, batchOutside] = await fetchBatchElevationsMeters(
    [pt, outsideRasterPt],
    'user-dem',
    5,
    customDem
  );
  assert.equal(userInside.sourceKind, 'user-dem');
  assert.equal(userInside.elevationM, 102);
  assert.equal(batchInside, 102);
  assert.equal(userOutside.sourceKind, 'terrain-dem');
  assert.equal(userOutside.elevationM, batchOutside);

  // 4. copernicus-open-meteo reads shared Copernicus cache + datumOffsetM identically
  setCopernicusCacheEntries([{ lat: pt.lat, lng: pt.lng, rawElevM: 712.4 }]);
  const copSample = sampleActiveDemElevationMeters(pt, 'copernicus-open-meteo', 3.1, customDem);
  const [copBatch] = await fetchBatchElevationsMeters([pt], 'copernicus-open-meteo', 3.1, customDem);
  assert.equal(copSample.elevationM, 715.5);
  assert.equal(copBatch, 715.5);

  clearCopernicusCache();
});

test('buildPipeElevationProfile keeps DEM parity across GPM (ft) split chain', () => {
  const net = makeTestNetwork();
  net.options.flowUnits = 'GPM';
  // 15 m = 49.2126 ft, 20 m = 65.6168 ft
  net.nodes.R1.elevation = 49.2126;
  net.nodes.J1.elevation = 65.6168;
  const split = splitPipeAtPoint(
    net,
    'P1',
    { lat: 5.04, lng: 97.3145 },
    { elevationOverride: 82.021, nodeType: 'reservoir' } // 25 m in ft
  );
  assert.ok(split);
  const chainIds = replaceSplitPipeInProfileIds(['P1'], 'P1', split.newPipeIds);
  const profile = buildPipeElevationProfile(split.network, chainIds, (pt) => {
    const t = Math.max(0, Math.min(1, (pt.lng - 97.31) / 0.009));
    return 15 + 5 * t + 7.5 * Math.sin(Math.PI * t);
  });
  assert.ok(profile);
  assert.ok(Math.abs(profile.startElevM - 15) < 0.02);
  assert.ok(Math.abs(profile.endElevM - 20) < 0.02);
  assert.equal(profile.demSynced, true);
  assert.equal(profile.intermediateNodes.length, 1);
  assert.ok(Math.abs(profile.intermediateNodes[0].elevM - 25) < 0.02);
});
