import assert from 'node:assert/strict';
import test from 'node:test';
import { exportToDxf } from './dxfExporter';
import { buildExecutiveReportData } from './executiveReportData';
import { createDefaultOptions } from './inpParser';
import { HydraulicNetwork, SimulationResult } from './types';

function makeFixtureNetwork(): HydraulicNetwork {
  return {
    id: 'tahap13-net',
    name: 'SPAM Kota Contoh',
    description: 'Jaringan uji ekspor CAD dan Laporan Eksekutif',
    nodes: {
      'R-1': {
        id: 'R-1',
        type: 'reservoir',
        lat: -6.2,
        lng: 106.8,
        elevation: 40,
        head: 50,
        initQuality: 0.7,
        chemicalSource: { type: 'CONCEN', strength: 0.7 },
        tag: 'IPA',
      },
      'J-1': {
        id: 'J-1',
        type: 'junction',
        lat: -6.201,
        lng: 106.8015,
        elevation: 20,
        baseDemand: 4.5,
        tag: 'Zona-1',
      },
      'T-1': {
        id: 'T-1',
        type: 'tank',
        lat: -6.202,
        lng: 106.803,
        elevation: 25,
        initLevel: 3,
        minLevel: 1,
        maxLevel: 6,
        diameter: 12,
        minVolume: 0,
        tag: 'Zona-1',
      },
    },
    links: {
      'P-1': {
        id: 'P-1',
        type: 'pipe',
        fromNode: 'R-1',
        toNode: 'J-1',
        length: 250,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        vertices: [{ lat: -6.2005, lng: 106.8007 }],
        material: 'HDPE',
      },
      'PM-1': {
        id: 'PM-1',
        type: 'pump',
        fromNode: 'J-1',
        toNode: 'T-1',
        pumpType: 'constant-power',
        power: 5,
        efficiency: 75,
        speed: 1,
        status: 'Open',
        vertices: [],
      },
    },
    patterns: {},
    curves: {},
    controls: [],
    zones: [
      {
        id: 'z-1',
        name: 'DMA-1',
        color: '#0e7490',
        coordinates: [
          { lat: -6.199, lng: 106.799 },
          { lat: -6.199, lng: 106.804 },
          { lat: -6.203, lng: 106.804 },
          { lat: -6.203, lng: 106.799 },
        ],
      },
    ],
    customerPoints: {
      'C-1': {
        id: 'C-1',
        label: 'Pelanggan 1',
        lat: -6.2012,
        lng: 106.8017,
        baseDemand: 0.2,
      },
    },
    options: {
      ...createDefaultOptions(),
      qualityType: 'CHEMICAL',
      chemicalName: 'Chlorine',
      massUnits: 'mg/L',
      durationHours: 1,
    },
  };
}

function makeFixtureSim(): SimulationResult {
  return {
    warnings: ['Test warning'],
    diagnostics: [
      {
        code: 'P01',
        severity: 'warning',
        title: 'Tekanan Rendah',
        message: 'Simpul J-1 mendekati batas.',
        suggestion: 'Evaluasi diameter P-1.',
        assetIds: ['J-1', 'P-1'],
      },
    ],
    computeTimeMs: 25,
    engineUsed: 'epanet-wasm',
    reportText: 'OK',
    summary: {
      minPressure: 18.5,
      minPressureNodeId: 'J-1',
      maxPressure: 26.2,
      maxPressureNodeId: 'J-1',
      maxVelocity: 1.45,
      maxVelocityLinkId: 'P-1',
      totalDemandPeak: 4.5,
      totalPumpEnergyKwh: 5.0,
      dailyEnergyCost: 7500,
      negativePressureNodes: [],
      convergedAllSteps: true,
    },
    timesteps: [
      {
        timeHours: 0,
        timeLabel: '00:00',
        totalDemand: 4.5,
        totalSupply: 4.5,
        minPressure: 18.5,
        maxPressure: 26.2,
        avgPressure: 21,
        maxVelocity: 1.45,
        totalPumpKw: 5.0,
        converged: true,
        iterations: 3,
        maxHeadError: 0.001,
        nodes: {
          'R-1': { head: 50, pressure: 10, demand: -4.5, waterAge: 0.7, quality: 0.7 },
          'J-1': { head: 38.5, pressure: 18.5, demand: 4.5, waterAge: 0.42, quality: 0.42 },
          'T-1': { head: 28, pressure: 3, demand: 0, waterAge: 0.35, quality: 0.35, tankLevel: 3, tankPercent: 40 },
        },
        links: {
          'P-1': { flow: 4.5, velocity: 1.45, unitHeadloss: 4, headloss: 1, frictionFactor: 0.02, status: 'Open' },
          'PM-1': { flow: 2.0, velocity: 0.8, unitHeadloss: -10, headloss: -10, frictionFactor: 0, status: 'Open', pumpPowerKw: 5, pumpEfficiency: 75 },
        },
      },
    ],
  };
}

test('exportToDxf produces valid ASCII DXF R12 with UTM layers, labels, zones, and customers', () => {
  const net = makeFixtureNetwork();
  const sim = makeFixtureSim();
  const { dxfText, stats } = exportToDxf(net, {
    timestep: sim.timesteps[0],
    includeCustomerPoints: true,
    includeZones: true,
    includeLabels: true,
  });

  // Structural DXF R12 assertions
  assert.ok(dxfText.includes('AC1009'));
  assert.ok(dxfText.trimEnd().endsWith('EOF'));
  const sectionStarts = (dxfText.match(/^0\r\nSECTION$/gm) || []).length;
  const sectionEnds = (dxfText.match(/^0\r\nENDSEC$/gm) || []).length;
  assert.equal(sectionStarts, sectionEnds);
  assert.equal(sectionStarts, 3); // HEADER, TABLES, ENTITIES

  // Layers and entities present
  assert.match(dxfText, /INDOPANET_PIPA/);
  assert.match(dxfText, /INDOPANET_POMPA/);
  assert.match(dxfText, /INDOPANET_JUNCTION/);
  assert.match(dxfText, /INDOPANET_RESERVOIR/);
  assert.match(dxfText, /INDOPANET_TANGKI/);
  assert.match(dxfText, /INDOPANET_ZONA/);
  assert.match(dxfText, /INDOPANET_PELANGGAN/);
  assert.match(dxfText, /P-1 DN150 Q=4\.5/);
  assert.match(dxfText, /J-1 P=18\.5m/);

  // Real Indonesian UTM Zone 48S Easting/Northing (Jakarta region)
  assert.equal(stats.utmZoneId, '48S');
  assert.ok(stats.minX > 600_000 && stats.minX < 800_000, `Expected UTM Easting ~700k, got ${stats.minX}`);
  assert.ok(stats.minY > 9_000_000 && stats.minY < 9_500_000, `Expected UTM Northing ~9.3M, got ${stats.minY}`);
  assert.equal(stats.pipeCount, 1);
  assert.equal(stats.pumpCount, 1);
  assert.equal(stats.zoneCount, 1);
  assert.equal(stats.customerCount, 1);
});

test('exportToDxf supports local origin shift around (0,0)', () => {
  const net = makeFixtureNetwork();
  const { stats } = exportToDxf(net, { useLocalOrigin: true });
  assert.ok(Math.abs((stats.minX + stats.maxX) / 2) < 1);
  assert.ok(Math.abs((stats.minY + stats.maxY) / 2) < 1);
  assert.ok(stats.originOffsetX > 600_000);
});

test('buildExecutiveReportData aggregates hydraulics, quality, IWA, energy, and BoQ', () => {
  const net = makeFixtureNetwork();
  const sim = makeFixtureSim();
  const report = buildExecutiveReportData(net, sim, { lang: 'id' });

  assert.equal(report.utmZoneId, '48S');
  assert.equal(report.counts.pipes, 1);
  assert.equal(report.counts.pumps, 1);
  assert.equal(report.counts.totalPipeLengthM, 250);
  assert.equal(report.hydraulics.minPressure, 18.5);
  assert.equal(report.lowestPressureNodes[0].id, 'J-1');
  assert.equal(report.highestVelocityLinks[0].id, 'P-1');
  assert.equal(report.quality.qualityType, 'CHEMICAL');
  assert.equal(report.quality.nodeCompliancePct, 100);
  assert.equal(report.energy.pumpCount, 1);
  assert.ok(report.boq.grandTotal > 0);
  assert.equal(report.diagnostics.length, 1);
});
