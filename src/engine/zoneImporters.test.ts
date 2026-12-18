import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUTO_ZONE_LABEL_FIELD,
  buildZoneColorLookup,
  buildZonesFromParsedFeatures,
  computePolygonLabelPoint,
  computeZonesBoundingBox,
  getZoneAttributeKeys,
  parseZoneSourceFiles,
  pointInZonePolygon,
  resolveZoneLabelText,
  tagNetworkAssetsWithZones,
} from './zoneImporters';
import { HydraulicNetwork } from './types';

function makeMinimalNetwork(): HydraulicNetwork {
  return {
    id: 'net-1',
    name: 'Test Net',
    description: '',
    nodes: {
      J1: {
        id: 'J1',
        type: 'junction',
        lat: 5.05,
        lng: 97.35,
        elevation: 10,
        baseDemand: 1,
        demandCategories: [],
        emitterCoeff: 0,
        initQuality: 0,
      },
      J2: {
        id: 'J2',
        type: 'junction',
        lat: 5.15,
        lng: 97.45,
        elevation: 12,
        baseDemand: 2,
        demandCategories: [],
        emitterCoeff: 0,
        initQuality: 0,
      },
    },
    links: {
      P1: {
        id: 'P1',
        type: 'pipe',
        fromNode: 'J1',
        toNode: 'J2',
        vertices: [],
        length: 100,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
      },
    },
    patterns: {},
    curves: {},
    controls: [],
    customerPoints: {
      CP1: {
        id: 'CP1',
        label: 'Pelanggan 1',
        lat: 5.04,
        lng: 97.34,
        baseDemand: 0.2,
      },
    },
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
      defaultBulkCoeff: 0,
      defaultWallCoeff: 0,
      energyCostPerKwh: 1500,
      pumpEfficiencyDefault: 75,
    },
  };
}

test('parseZoneSourceFiles parses GeoJSON Polygon & MultiPolygon and builds auto Z1..Zn labels', async () => {
  const geojson = JSON.stringify({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { DESA: 'BLANG PANTE', KECAMATAN: 'PAYA BAKONG', fid: 1 },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [97.3, 5.0],
              [97.4, 5.0],
              [97.4, 5.1],
              [97.3, 5.1],
              [97.3, 5.0],
            ],
          ],
        },
      },
      {
        type: 'Feature',
        properties: { DESA: 'PEUREUPOK', KECAMATAN: 'PAYA BAKONG', fid: 2 },
        geometry: {
          type: 'MultiPolygon',
          coordinates: [
            [
              [
                [97.4, 5.1],
                [97.5, 5.1],
                [97.5, 5.2],
                [97.4, 5.2],
                [97.4, 5.1],
              ],
            ],
          ],
        },
      },
    ],
  });

  const parsed = await parseZoneSourceFiles([
    { name: 'Payabakong11.geojson', buffer: new TextEncoder().encode(geojson), text: geojson },
  ]);

  assert.equal(parsed.fileSummaries.length, 1);
  assert.equal(parsed.fileSummaries[0].formatLabel, 'GEOJSON');
  assert.equal(parsed.fileSummaries[0].featureCount, 2);
  assert.equal(parsed.suggestedLabelField, 'DESA');
  assert.deepEqual(parsed.fields, ['DESA', 'KECAMATAN', 'fid']);

  const autoZones = buildZonesFromParsedFeatures(parsed.features, {
    labelField: AUTO_ZONE_LABEL_FIELD,
    customAttributeFields: [],
  });
  assert.deepEqual(
    autoZones.map((z) => z.name),
    ['Z1', 'Z2']
  );

  const mappedZones = buildZonesFromParsedFeatures(parsed.features, {
    labelField: 'DESA',
    customAttributeFields: ['KECAMATAN', 'fid'],
    paletteId: 'spectrum-10',
  });
  assert.deepEqual(
    mappedZones.map((z) => z.name),
    ['BLANG PANTE', 'PEUREUPOK']
  );
  assert.equal(mappedZones[0].attributes?.KECAMATAN, 'PAYA BAKONG');
  assert.equal(mappedZones[1].attributes?.fid, 2);
  assert.deepEqual(getZoneAttributeKeys(mappedZones), ['KECAMATAN', 'fid']);
});

test('parseZoneSourceFiles parses DXF closed polyline polygons with projected UTM coords', async () => {
  const dxf = [
    '0', 'SECTION',
    '2', 'ENTITIES',
    '0', 'LWPOLYLINE',
    '8', 'ZONA_A',
    '70', '1',
    '10', '700000', '20', '9300000',
    '10', '700500', '20', '9300000',
    '10', '700500', '20', '9300500',
    '10', '700000', '20', '9300500',
    '0', 'ENDSEC',
    '0', 'EOF',
  ].join('\n');

  const parsed = await parseZoneSourceFiles(
    [{ name: 'zona_utm.dxf', buffer: new TextEncoder().encode(dxf), text: dxf }],
    '48S'
  );
  assert.equal(parsed.features.length, 1);
  assert.equal(parsed.fileSummaries[0].isProjected, true);
  assert.ok(Math.abs(parsed.features[0].rings[0][0].lat) < 90);
  assert.ok(Math.abs(parsed.features[0].rings[0][0].lng) <= 180);
});

test('zone color lookup, label resolution, interior point, bounding box, and spatial tagging work end-to-end', () => {
  const zones = buildZonesFromParsedFeatures(
    [
      {
        id: 'f1',
        sourceFileName: 'test.geojson',
        rings: [
          [
            { lat: 5.0, lng: 97.3 },
            { lat: 5.0, lng: 97.4 },
            { lat: 5.1, lng: 97.4 },
            { lat: 5.1, lng: 97.3 },
          ],
        ],
        properties: { DESA: 'BLANG PANTE', KECAMATAN: 'MATANG' },
      },
      {
        id: 'f2',
        sourceFileName: 'test.geojson',
        rings: [
          [
            { lat: 5.1, lng: 97.4 },
            { lat: 5.1, lng: 97.5 },
            { lat: 5.2, lng: 97.5 },
            { lat: 5.2, lng: 97.4 },
          ],
        ],
        properties: { DESA: 'PEUREUPOK', KECAMATAN: 'LHOKSUKON' },
      },
    ],
    {
      labelField: 'DESA',
      customAttributeFields: ['KECAMATAN'],
      paletteId: 'spectrum-10',
    }
  );

  const byLabelColors = buildZoneColorLookup(zones, 'label', 'spectrum-10', '#8b5cf6');
  assert.notEqual(byLabelColors.get(zones[0].id), byLabelColors.get(zones[1].id));

  const noneColors = buildZoneColorLookup(zones, 'none', 'spectrum-10', '#123456');
  assert.equal(noneColors.get(zones[0].id), '#123456');
  assert.equal(noneColors.get(zones[1].id), '#123456');

  assert.equal(resolveZoneLabelText(zones[0], 'none'), null);
  assert.equal(resolveZoneLabelText(zones[0], 'label'), 'BLANG PANTE');
  assert.equal(resolveZoneLabelText(zones[0], 'KECAMATAN'), 'MATANG');

  const center = computePolygonLabelPoint(zones[0]);
  assert.ok(center);
  assert.ok(pointInZonePolygon(center!.lat, center!.lng, zones[0]));

  const bbox = computeZonesBoundingBox(zones);
  assert.deepEqual(bbox, [
    [5.0, 97.3],
    [5.2, 97.5],
  ]);

  const net = makeMinimalNetwork();
  const tagged = tagNetworkAssetsWithZones(net, zones);
  assert.equal(tagged.taggedNodes, 2);
  assert.equal(tagged.taggedCustomers, 1);
  assert.equal(tagged.network.nodes.J1.tag, 'BLANG PANTE');
  assert.equal(tagged.network.nodes.J2.tag, 'PEUREUPOK');
  assert.equal(tagged.network.customerPoints?.CP1.zone, 'BLANG PANTE');
  assert.equal(tagged.network.zones?.length, 2);
});

test('computePolygonLabelPoint places label inside C-shaped concave polygon', () => {
  const cZone = {
    id: 'concave',
    name: 'COT TEUFAH',
    color: '#21a074',
    coordinates: [
      { lat: 0, lng: 0 },
      { lat: 0, lng: 10 },
      { lat: 2, lng: 10 },
      { lat: 2, lng: 2 },
      { lat: 8, lng: 2 },
      { lat: 8, lng: 10 },
      { lat: 10, lng: 10 },
      { lat: 10, lng: 0 },
    ],
  };
  const pt = computePolygonLabelPoint(cZone);
  assert.ok(pt);
  assert.equal(pointInZonePolygon(pt!.lat, pt!.lng, cZone), true);
});

test('parseZoneSourceFiles applies utmZoneOverrides for projected GeoJSON polygons', async () => {
  const projectedGeojson = JSON.stringify({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { DESA: 'PAYA BAKONG' },
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [310000, 560000],
              [311000, 560000],
              [311000, 561000],
              [310000, 561000],
              [310000, 560000],
            ],
          ],
        },
      },
    ],
  });

  const fileInput = [
    {
      name: 'Payabakong11.geojson',
      buffer: new TextEncoder().encode(projectedGeojson),
      text: projectedGeojson,
    },
  ];

  const defaultParsed = await parseZoneSourceFiles(fileInput, '48S');
  assert.equal(defaultParsed.fileSummaries[0].isProjected, true);
  assert.equal(defaultParsed.fileSummaries[0].utmZoneId, '48N');

  const overridden = await parseZoneSourceFiles(fileInput, '48S', {
    'payabakong11.geojson': '47N',
  });
  assert.equal(overridden.fileSummaries[0].utmZoneId, '47N');
  const firstPt = overridden.features[0].rings[0][0];
  // UTM 47N (central meridian 99E) places easting 310000 near Aceh (~97.28E, 5.06N)
  assert.ok(firstPt.lng > 97 && firstPt.lng < 98, `Expected Aceh lng ~97.3, got ${firstPt.lng}`);
  assert.ok(firstPt.lat > 4.9 && firstPt.lat < 5.2, `Expected Aceh lat ~5.06, got ${firstPt.lat}`);
});

