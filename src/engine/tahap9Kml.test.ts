import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildKmzFromKml,
  exportNetworkToKml,
  extractKmlFromKmzBytes,
  parseKmlToGeoJson,
} from './kmlCodec';
import { createDefaultOptions } from './inpParser';
import { parseGisSourceFiles } from './gisModelBuilder';
import { HydraulicNetwork } from './types';

function makeSampleNetwork(): HydraulicNetwork {
  return {
    id: 'net-kml-1',
    name: 'PDAM "Zona Utara" & Timur',
    description: 'Jaringan uji <KML>',
    options: createDefaultOptions(),
    patterns: {},
    curves: {},
    controls: [],
    nodes: {
      'R-1': {
        id: 'R-1',
        type: 'reservoir',
        lat: -6.91,
        lng: 107.61,
        elevation: 720,
        head: 750,
      },
      'J-1': {
        id: 'J-1',
        type: 'junction',
        lat: -6.912,
        lng: 107.614,
        elevation: 705,
        baseDemand: 2.5,
      },
    },
    links: {
      'P-1': {
        id: 'P-1',
        type: 'pipe',
        fromNode: 'R-1',
        toNode: 'J-1',
        vertices: [{ lat: -6.911, lng: 107.612 }],
        length: 480,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        material: 'HDPE',
      },
    },
    customerPoints: {
      'SR-1': {
        id: 'SR-1',
        label: 'Pelanggan A & B',
        lat: -6.9122,
        lng: 107.6143,
        baseDemand: 0.25,
        allocatedNodeId: 'J-1',
      },
    },
    zones: [
      {
        id: 'Z-1',
        name: 'DMA 01',
        color: '#0ea5e9',
        coordinates: [
          { lat: -6.909, lng: 107.609 },
          { lat: -6.909, lng: 107.616 },
          { lat: -6.914, lng: 107.616 },
        ],
      },
    ],
  };
}

describe('Tahap 9 — KML / KMZ Google Earth Codec', () => {
  it('parses Point, LineString, Polygon, ExtendedData, SimpleData, and unescapes XML entities', () => {
    const sampleKml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <Placemark>
      <name>J-1 &amp; Utara</name>
      <ExtendedData>
        <Data name="elevation"><value>712.5</value></Data>
      </ExtendedData>
      <Point><coordinates>107.61,-6.91,712.5</coordinates></Point>
    </Placemark>
    <Placemark>
      <name>Pipa Utama</name>
      <ExtendedData>
        <SchemaData>
          <SimpleData name="diameter">200</SimpleData>
          <SimpleData name="material">PVC</SimpleData>
        </SchemaData>
      </ExtendedData>
      <LineString><coordinates>107.61,-6.91,0 107.615,-6.912,0 invalid,coords</coordinates></LineString>
    </Placemark>
    <Placemark>
      <name>Zona Pasar</name>
      <Polygon>
        <outerBoundaryIs>
          <LinearRing>
            <coordinates>107.60,-6.90 107.62,-6.90 107.62,-6.92</coordinates>
          </LinearRing>
        </outerBoundaryIs>
      </Polygon>
    </Placemark>
  </Document>
</kml>`;

    const fc = parseKmlToGeoJson(sampleKml);
    assert.equal(fc.features.length, 3);

    const pt = fc.features[0];
    assert.equal(pt.geometry.type, 'Point');
    assert.equal(pt.properties.name, 'J-1 & Utara');
    assert.equal(pt.properties.elevation, 712.5);

    const line = fc.features[1];
    assert.equal(line.geometry.type, 'LineString');
    if (line.geometry.type === 'LineString') {
      assert.equal(line.geometry.coordinates.length, 2);
    }
    assert.equal(line.properties.diameter, 200);
    assert.equal(line.properties.material, 'PVC');

    const poly = fc.features[2];
    assert.equal(poly.geometry.type, 'Polygon');
    if (poly.geometry.type === 'Polygon') {
      // Auto-closed linear ring
      assert.equal(poly.geometry.coordinates[0].length, 4);
      assert.deepEqual(poly.geometry.coordinates[0][0], poly.geometry.coordinates[0][3]);
    }
  });

  it('rejects non-KML or empty input cleanly', () => {
    assert.throws(() => parseKmlToGeoJson(''), /kosong/i);
    assert.throws(() => parseKmlToGeoJson('<html><body>not kml</body></html>'), /KML/i);
  });

  it('exports network with XML escaping and round-trips through KMZ archive', async () => {
    const net = makeSampleNetwork();
    const { kmlText, stats } = exportNetworkToKml(net);
    assert.equal(stats.nodeCount, 2);
    assert.equal(stats.linkCount, 1);
    assert.equal(stats.customerCount, 1);
    assert.equal(stats.zoneCount, 1);

    // Special chars must be safely escaped
    assert.ok(kmlText.includes('PDAM &quot;Zona Utara&quot; &amp; Timur'));
    assert.ok(kmlText.includes('&lt;KML&gt;'));
    assert.ok(kmlText.includes('Pelanggan A &amp; B'));

    // Round-trip KMZ binary zip
    const kmzBytes = buildKmzFromKml(kmlText);
    const extracted = await extractKmlFromKmzBytes(kmzBytes);
    assert.equal(extracted.entryPath, 'doc.kml');

    const parsed = parseKmlToGeoJson(extracted.kmlText);
    assert.equal(parsed.features.length, 5); // 2 nodes + 1 pipe + 1 customer + 1 zone
  });

  it('ingests .kmz directly through parseGisSourceFiles with KMZ formatLabel', async () => {
    const net = makeSampleNetwork();
    const { kmlText } = exportNetworkToKml(net);
    const kmzBytes = buildKmzFromKml(kmlText);
    const sources = await parseGisSourceFiles([{ name: 'survei_pdam.kmz', buffer: kmzBytes }], '48S');
    assert.equal(sources.length, 1);
    assert.equal(sources[0].formatLabel, 'KMZ');
    assert.ok(sources[0].layers.length >= 2);
  });
});
