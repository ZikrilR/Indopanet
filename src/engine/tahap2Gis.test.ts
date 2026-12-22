import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  detectCrsFromPrjWkt,
  getCrsWkt,
  latLngToTm3,
  latLngToWebMercator,
  makeCrsSpec,
  tm3ToLatLng,
  webMercatorToLatLng,
} from './utmProjection';
import { cleanGisTopology } from './gisTopologyCleaner';
import { exportNetworkToShapefileZip } from './shapefileExporter';
import {
  buildNetworkFromGisBuilder,
  createInitialMappingForTarget,
  parseGisSourceFiles,
} from './gisModelBuilder';
import { validateNetworkInvariants } from './topologyInvariants';
import { createDefaultOptions } from './inpParser';
import { HydraulicNetwork, TimestepResult } from './types';
import { readZipEntries } from '../utils/zipCodec';

function makeSampleNetwork(): HydraulicNetwork {
  const options = createDefaultOptions();
  options.flowUnits = 'LPS';
  options.headlossFormula = 'H-W';
  return {
    id: 'net_tahap2_test',
    name: 'PDAM Uji Tahap 2',
    description: 'Jaringan uji ekspor & impor Shapefile',
    options,
    patterns: {},
    curves: {},
    controls: [],
    rules: [],
    nodes: {
      R1: { id: 'R1', type: 'reservoir', lat: -6.2088, lng: 106.8456, elevation: 30, head: 65, enabled: true },
      J1: { id: 'J1', type: 'junction', lat: -6.2098, lng: 106.8466, elevation: 20, baseDemand: 2.5, enabled: true, tag: 'DMA-1' },
      J2: { id: 'J2', type: 'junction', lat: -6.2108, lng: 106.8476, elevation: 18, baseDemand: 1.8, enabled: true, tag: 'DMA-1' },
    },
    links: {
      P1: {
        id: 'P1',
        type: 'pipe',
        fromNode: 'R1',
        toNode: 'J1',
        vertices: [{ lat: -6.2092, lng: 106.8462 }],
        length: 160,
        diameter: 200,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        material: 'HDPE',
        enabled: true,
      },
      P2: {
        id: 'P2',
        type: 'pipe',
        fromNode: 'J1',
        toNode: 'J2',
        vertices: [],
        length: 155,
        diameter: 150,
        roughness: 140,
        minorLoss: 0,
        status: 'Open',
        material: 'PVC SNI',
        enabled: true,
      },
    },
    customerPoints: {
      SR1: {
        id: 'SR1',
        label: 'Rumah Jl. Merdeka 1',
        lat: -6.2101,
        lng: 106.8469,
        baseDemand: 0.05,
        allocatedPipeId: 'P2',
        allocatedNodeId: 'J1',
        zone: 'DMA-1',
        enabled: true,
      },
    },
    zones: [
      {
        id: 'zone_1',
        name: 'DMA-1',
        color: '#0284c7',
        coordinates: [
          { lat: -6.208, lng: 106.845 },
          { lat: -6.208, lng: 106.849 },
          { lat: -6.212, lng: 106.849 },
          { lat: -6.212, lng: 106.845 },
        ],
      },
    ],
  };
}

describe('Tahap 2: CRS TM-3°, Topology Cleaning & Shapefile Round-Trip', () => {
  it('TM-3° DGN95 and Web Mercator round-trip accurately across Indonesia', () => {
    const samples = [
      { name: 'Jakarta', lat: -6.2088, lng: 106.8456, tm3: '48.2' },
      { name: 'Semarang', lat: -6.9667, lng: 110.4167, tm3: '49.1' },
      { name: 'Makassar', lat: -5.1477, lng: 119.4327, tm3: '50.2' },
      { name: 'Jayapura', lat: -2.5337, lng: 140.7181, tm3: '54.1' },
    ];
    for (const s of samples) {
      const t = latLngToTm3(s.lat, s.lng, s.tm3);
      assert.equal(t.zoneId, s.tm3);
      const back = tm3ToLatLng(t.easting, t.northing, s.tm3);
      assert.ok(Math.abs(back.lat - s.lat) < 1e-5, `${s.name} TM-3 lat drift`);
      assert.ok(Math.abs(back.lng - s.lng) < 1e-5, `${s.name} TM-3 lng drift`);

      const wm = latLngToWebMercator(s.lat, s.lng);
      const wmBack = webMercatorToLatLng(wm.x, wm.y);
      assert.ok(Math.abs(wmBack.lat - s.lat) < 1e-5, `${s.name} WM lat drift`);
      assert.ok(Math.abs(wmBack.lng - s.lng) < 1e-5, `${s.name} WM lng drift`);
    }
  });

  it('detectCrsFromPrjWkt resolves WGS84, UTM, TM-3° DGN95, Web Mercator, and missing .prj heuristics', () => {
    const wgs = detectCrsFromPrjWkt(getCrsWkt(makeCrsSpec('wgs84', '4326')));
    assert.equal(wgs.detectedFromPrj, true);
    assert.equal(wgs.crs.epsg, 4326);

    const utm = detectCrsFromPrjWkt(getCrsWkt(makeCrsSpec('utm', '48S')));
    assert.equal(utm.detectedFromPrj, true);
    assert.equal(utm.crs.kind, 'utm');
    assert.equal(utm.crs.code, '48S');

    const tm3 = detectCrsFromPrjWkt(getCrsWkt(makeCrsSpec('tm3', '48.2')));
    assert.equal(tm3.detectedFromPrj, true);
    assert.equal(tm3.crs.kind, 'tm3');
    assert.equal(tm3.crs.code, '48.2');
    assert.equal(tm3.crs.epsg, 23834);

    const wm = detectCrsFromPrjWkt(getCrsWkt(makeCrsSpec('web_mercator', '3857')));
    assert.equal(wm.detectedFromPrj, true);
    assert.equal(wm.crs.epsg, 3857);

    // Heuristic without .prj for Web Mercator Jakarta coordinates
    const inferredWm = detectCrsFromPrjWkt(undefined, [11893990, -692760], '48S');
    assert.equal(inferredWm.detectedFromPrj, false);
    assert.equal(inferredWm.crs.epsg, 3857);
  });

  it('cleanGisTopology splits X-intersections, snaps T-junctions, removes duplicates & zero-length lines', () => {
    const baseLat = -6.2;
    const baseLng = 106.8;
    const dLat = 0.0005; // ~55m
    const dLng = 0.0005;

    const rawLines = [
      // Horizontal line with an intermediate vertex
      {
        sourceKey: 'h',
        points: [
          { lat: baseLat, lng: baseLng - dLng },
          { lat: baseLat, lng: baseLng - dLng * 0.2 },
          { lat: baseLat, lng: baseLng + dLng },
        ],
      },
      // Vertical crossing line (X-intersection at baseLat, baseLng)
      {
        sourceKey: 'v',
        points: [
          { lat: baseLat - dLat, lng: baseLng },
          { lat: baseLat + dLat, lng: baseLng },
        ],
      },
      // Duplicate of horizontal line (reversed orientation)
      {
        sourceKey: 'h_dup',
        points: [
          { lat: baseLat, lng: baseLng + dLng },
          { lat: baseLat, lng: baseLng - dLng * 0.2 },
          { lat: baseLat, lng: baseLng - dLng },
        ],
      },
      // Dangling T-junction undershoot ~0.8m south of the horizontal line on the east side
      {
        sourceKey: 't_branch',
        points: [
          { lat: baseLat - 0.000007, lng: baseLng + dLng * 0.5 },
          { lat: baseLat - dLat * 0.5, lng: baseLng + dLng * 0.5 },
        ],
      },
      // Zero-length line
      {
        sourceKey: 'zero',
        points: [
          { lat: baseLat, lng: baseLng },
          { lat: baseLat, lng: baseLng },
        ],
      },
    ];

    const res = cleanGisTopology(rawLines, [], {
      snapToleranceMeters: 1.5,
      splitIntersections: true,
      snapToSegments: true,
      deduplicateSegments: true,
    });

    assert.equal(res.report.zeroLengthRemoved, 1);
    assert.ok(res.report.intersectionsSplit >= 1, 'Expected X-intersection to split');
    assert.ok(res.report.tJunctionsSnapped >= 1, 'Expected dangling T-junction to snap');
    assert.ok(res.report.duplicatesRemoved >= 1, 'Expected reversed duplicate line to be removed');
    // H split at X + T => 3 pieces, V split at X => 2 pieces, T-branch => 1 piece = 6 segments total
    assert.equal(res.lines.length, 6);
  });

  it('exports valid Shapefile .zip (UTM 48S & TM-3° 48.2) and round-trips through parseGisSourceFiles + buildNetworkFromGisBuilder', async () => {
    const net = makeSampleNetwork();
    const simTs: TimestepResult = {
      timeHours: 0,
      timeLabel: '00:00',
      totalDemand: 4.3,
      totalSupply: 4.3,
      minPressure: 35,
      maxPressure: 40.2,
      avgPressure: 38.4,
      maxVelocity: 0.14,
      totalPumpKw: 0,
      converged: true,
      iterations: 4,
      maxHeadError: 0.001,
      nodes: {
        R1: { head: 65, pressure: 35, demand: -4.3, waterAge: 0, quality: 0.5 },
        J1: { head: 60.2, pressure: 40.2, demand: 2.5, waterAge: 1.2, quality: 0.45 },
        J2: { head: 58.1, pressure: 40.1, demand: 1.8, waterAge: 2.1, quality: 0.4 },
      },
      links: {
        P1: { flow: 4.3, velocity: 0.14, headloss: 4.8, unitHeadloss: 0.03, frictionFactor: 0.02, status: 'Open' },
        P2: { flow: 1.8, velocity: 0.1, headloss: 2.1, unitHeadloss: 0.013, frictionFactor: 0.02, status: 'Open' },
      },
    };

    for (const crs of [makeCrsSpec('utm', '48S'), makeCrsSpec('tm3', '48.2')]) {
      const { bytes, summary } = exportNetworkToShapefileZip(net, {
        crs,
        timestep: simTs,
        includeResults: true,
        includeCustomerPoints: true,
        includeZones: true,
      });
      assert.equal(summary.layers.nodes, 3);
      assert.equal(summary.layers.links, 2);
      assert.equal(summary.layers.customers, 1);
      assert.equal(summary.layers.zones, 1);

      // Verify ZIP contains all required sidecar files
      const entries = await readZipEntries(bytes.slice().buffer);
      const names = Array.from(entries.keys());
      assert.ok(names.some((n) => n.endsWith('_links.shp')));
      assert.ok(names.some((n) => n.endsWith('_links.shx')));
      assert.ok(names.some((n) => n.endsWith('_links.dbf')));
      assert.ok(names.some((n) => n.endsWith('_links.prj')));
      assert.ok(names.some((n) => n.endsWith('_links.cpg')));

      // Re-import back into Indopanet GIS Model Builder
      const sources = await parseGisSourceFiles([{ name: summary.fileName, buffer: bytes }], '48S');
      const linkSrc = sources.find((s) => s.name.endsWith('_links'));
      const nodeSrc = sources.find((s) => s.name.endsWith('_nodes'));
      assert.ok(linkSrc, 'Links shapefile should re-import');
      assert.ok(nodeSrc, 'Nodes shapefile should re-import');
      assert.equal(linkSrc.prjDetected, true, `Expected .prj auto-detect for ${crs.labelId}`);
      assert.equal(linkSrc.crsSpec?.epsg, crs.epsg);

      // Check coordinates match original Jakarta positions within < 1e-4 deg (~11m, actually <0.0001°)
      const firstLine = linkSrc.layers[0].features[0];
      assert.equal(firstLine.latLngRings[0].length, 3, 'Pipe P1 intermediate vertex must survive round-trip');
      assert.ok(Math.abs(firstLine.latLngRings[0][0].lat - (-6.2088)) < 1e-4);
      assert.ok(Math.abs(firstLine.latLngRings[0][0].lng - 106.8456) < 1e-4);
      assert.equal(firstLine.properties.MATERIAL, 'HDPE');
      assert.ok(Number(firstLine.properties.FLOW) > 4.0, 'Simulation FLOW attribute must be written to DBF');

      // Rebuild HydraulicNetwork and verify zero invariant errors
      const mappings: Record<string, ReturnType<typeof createInitialMappingForTarget>> = {};
      for (const s of sources) {
        for (const l of s.layers) {
          mappings[l.id] = createInitialMappingForTarget(l.assignTo, 'SI', l.fields);
        }
      }
      const built = buildNetworkFromGisBuilder({
        settings: { name: 'Roundtrip', unitSystem: 'SI', flowUnits: 'LPS', headlossFormula: 'H-W' },
        sources: [nodeSrc, linkSrc],
        layerMappings: mappings,
        customMappingsByTarget: {},
      });
      assert.equal(built.stats.pipes, 2);
      const issues = validateNetworkInvariants(built.network);
      assert.equal(issues.filter((i) => i.severity === 'error').length, 0);
    }
  });
});
