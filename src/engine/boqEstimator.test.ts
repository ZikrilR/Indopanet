import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBoqReport,
  computeTankVolumeM3,
  createDefaultBoqSettings,
  exportBoqCsv,
  getDefaultPipeUnitPricePerM,
  getEffectivePriceDiameters,
  makePipePriceKey,
  normalizePipeMaterialFamily,
  snapNominalDiameterMm,
} from './boqEstimator';
import { buildEmptyNetwork } from './pipeLibraryPresets';
import { exportResultsXlsx } from './xlsxExporter';
import { parseZipArchive } from '../utils/zipBuilder';
import type { HydraulicNetwork } from './types';

function makeSampleSpamNetwork(units: 'LPS' | 'GPM' = 'LPS'): HydraulicNetwork {
  const net = buildEmptyNetwork('SPAM Uji Coba RAB');
  net.options.flowUnits = units;
  net.nodes = {
    R1: { id: 'R1', type: 'reservoir', lat: 5.55, lng: 95.32, elevation: 50, head: 50 },
    T1: {
      id: 'T1',
      type: 'tank',
      lat: 5.551,
      lng: 95.321,
      elevation: 20,
      initLevel: units === 'LPS' ? 3 : 3 * 3.28084,
      minLevel: units === 'LPS' ? 1 : 1 * 3.28084,
      maxLevel: units === 'LPS' ? 5 : 5 * 3.28084,
      diameter: units === 'LPS' ? 10 : 32.8084, // ~10m diameter
      minVolume: 0,
      tag: 'Zona Barat',
    },
    J1: { id: 'J1', type: 'junction', lat: 5.552, lng: 95.322, elevation: 15, baseDemand: 2, tag: 'Zona Barat' },
    J2: { id: 'J2', type: 'junction', lat: 5.553, lng: 95.323, elevation: 14, baseDemand: 3, tag: 'Zona Timur' },
  };
  net.links = {
    P1: {
      id: 'P1',
      type: 'pipe',
      fromNode: 'R1',
      toNode: 'T1',
      vertices: [],
      length: units === 'LPS' ? 500 : 1640.42, // ~500m
      diameter: units === 'LPS' ? 200 : 7.874, // ~200mm
      roughness: 145,
      minorLoss: 0,
      status: 'Open',
      material: 'HDPE PN10',
      tag: 'Zona Barat',
    },
    P2: {
      id: 'P2',
      type: 'pipe',
      fromNode: 'T1',
      toNode: 'J1',
      vertices: [],
      length: units === 'LPS' ? 300 : 984.252, // ~300m
      diameter: units === 'LPS' ? 100 : 3.937, // ~100mm
      roughness: 140,
      minorLoss: 0,
      status: 'Open',
      material: 'PVC SNI',
      tag: 'Zona Barat',
    },
    P3: {
      id: 'P3',
      type: 'pipe',
      fromNode: 'J1',
      toNode: 'J2',
      vertices: [],
      length: units === 'LPS' ? 200 : 656.168, // ~200m
      diameter: units === 'LPS' ? 100 : 3.937, // ~100mm
      roughness: 140,
      minorLoss: 0,
      status: 'Open',
      material: '', // intentionally blank to trigger default PVC warning
      tag: 'Zona Timur',
    },
    PMP1: {
      id: 'PMP1',
      type: 'pump',
      fromNode: 'R1',
      toNode: 'J1',
      vertices: [],
      power: 18.5,
      speed: 1,
      status: 'Open',
      efficiency: 75,
      tag: 'Zona Barat',
    },
    V1: {
      id: 'V1',
      type: 'valve',
      fromNode: 'J1',
      toNode: 'J2',
      vertices: [],
      valveType: 'PRV',
      diameter: units === 'LPS' ? 100 : 3.937,
      setting: 25,
      minorLoss: 0,
      status: 'Active',
      tag: 'Zona Timur',
    },
  };
  net.customerPoints = {
    C1: { id: 'C1', label: 'SR 1', lat: 5.552, lng: 95.322, baseDemand: 0.01, zone: 'Zona Barat' },
    C2: { id: 'C2', label: 'SR 2', lat: 5.553, lng: 95.323, baseDemand: 0.01, zone: 'Zona Timur' },
  };
  return net;
}

test('normalizes pipe materials and snaps nominal diameters cleanly', () => {
  assert.equal(normalizePipeMaterialFamily('HDPE PN10'), 'HDPE');
  assert.equal(normalizePipeMaterialFamily('PVC SNI'), 'PVC');
  assert.equal(normalizePipeMaterialFamily('Ductile Iron'), 'Ductile Iron');
  assert.equal(normalizePipeMaterialFamily('Baja'), 'Steel');
  assert.equal(normalizePipeMaterialFamily(undefined), 'PVC');

  assert.equal(snapNominalDiameterMm(102), 100);
  assert.equal(snapNominalDiameterMm(160), 150);
  assert.equal(snapNominalDiameterMm(200), 200);
  assert.ok(getDefaultPipeUnitPricePerM('HDPE', 200) > getDefaultPipeUnitPricePerM('PVC', 100));
});

test('computes accurate RAB totals, tank volume, arithmetic identity, and zone totals', () => {
  const net = makeSampleSpamNetwork('LPS');
  const settings = createDefaultBoqSettings();
  const report = computeBoqReport(net, { settings });

  assert.equal(report.pipeCount, 3);
  assert.equal(report.totalPipeLengthM, 1000);
  assert.equal(report.pumpCount, 1);
  assert.equal(report.valveCount, 1);
  assert.equal(report.tankCount, 1);
  assert.equal(report.customerCount, 2);

  // Tank volume = pi/4 * 10^2 * (5 - 1) = 314.159 m3
  const expectedVol = computeTankVolumeM3(net.nodes.T1 as Parameters<typeof computeTankVolumeM3>[0], true);
  assert.ok(Math.abs(expectedVol - Math.PI * 100) < 0.01);
  assert.ok(Math.abs(report.totalTankVolumeM3 - expectedVol) < 0.1);

  // Exact financial arithmetic
  const summedItems = report.items.reduce((s, i) => s + i.totalPrice, 0);
  assert.equal(report.subtotalDirect, summedItems);
  assert.equal(report.subtotalBeforeTax, report.subtotalDirect + report.contingencyAmount);
  assert.equal(report.grandTotal, report.subtotalBeforeTax + report.taxAmount);
  assert.ok(report.grandTotal > report.subtotalDirect);

  // Zone breakdown covers both DMA zones and sums pipe lengths cleanly
  assert.equal(report.zoneBreakdown.length, 2);
  const sumZoneLen = report.zoneBreakdown.reduce((s, z) => s + z.pipeLengthM, 0);
  assert.equal(sumZoneLen, 1000);

  // Blank material on P3 triggers helpful warning
  assert.ok(report.warningsId.some((w) => w.includes('material')));
});

test('converts non-SI (GPM/ft/in) models accurately to meters and mm for IDR costing', () => {
  const siNet = makeSampleSpamNetwork('LPS');
  const usNet = makeSampleSpamNetwork('GPM');
  const siReport = computeBoqReport(siNet);
  const usReport = computeBoqReport(usNet);

  assert.ok(Math.abs(siReport.totalPipeLengthM - usReport.totalPipeLengthM) < 0.5);
  assert.ok(Math.abs(siReport.grandTotal - usReport.grandTotal) < 5_000_000);
  assert.ok(usReport.warningsId.some((w) => w.includes('GPM')));
});

test('applies custom unit price overrides and handles empty networks safely', () => {
  const net = makeSampleSpamNetwork('LPS');
  const overrideKey = makePipePriceKey('PVC', 100);
  const report = computeBoqReport(net, {
    settings: {
      pipePriceOverrides: { [overrideKey]: 500_000 },
      includeExcavation: false,
      includeFittings: false,
      includeContingency: false,
      includeTax: false,
    },
  });

  const pvcRow = report.pipeBreakdown.find((r) => r.key === overrideKey);
  assert.ok(pvcRow);
  assert.equal(pvcRow.unitPricePerM, 500_000);
  assert.equal(pvcRow.pipeSubtotal, 250_000_000); // 500m * 500,000
  assert.equal(report.categoryTotals.excavation, 0);
  assert.equal(report.taxAmount, 0);
  assert.equal(report.grandTotal, report.subtotalDirect);

  const empty = computeBoqReport(buildEmptyNetwork('Empty'));
  assert.equal(empty.grandTotal, 0);
  assert.equal(empty.costPerMeterPipe, 0);
  assert.equal(empty.costPerConnection, 0);
  assert.equal(empty.items.length, 0);
});

test('exports BoQ CSV and integrates Sheet 7 (RAB_BoQ) into multi-sheet Excel workbook', async () => {
  const net = makeSampleSpamNetwork('LPS');
  const report = computeBoqReport(net);
  const csv = exportBoqCsv(report, net.name, 'id');
  assert.ok(csv.includes('A.01'));
  assert.ok(csv.includes('TOTAL RAB (Rp)'));

  const xlsxBytes = exportResultsXlsx(net, null, 0, 'id');
  const entries = await parseZipArchive(xlsxBytes);
  const decoder = new TextDecoder();
  const wbEntry = entries.find((e) => e.path === 'xl/workbook.xml');
  assert.ok(wbEntry);
  assert.ok(decoder.decode(wbEntry.bytes).includes('RAB_BoQ'));

  const sheet7 = entries.find((e) => e.path === 'xl/worksheets/sheet7.xml');
  assert.ok(sheet7, 'Expected xl/worksheets/sheet7.xml');
  const xml7 = decoder.decode(sheet7.bytes);
  assert.ok(xml7.includes('TOTAL RAB (Rp)'));
  assert.ok(xml7.includes('Zona Barat'));
  assert.ok(xml7.includes('Zona Timur'));
});

test('supports transmission diameters beyond 600 mm, small pipes, and custom user diameters', () => {
  assert.equal(snapNominalDiameterMm(800), 800);
  assert.equal(snapNominalDiameterMm(1200), 1200);
  assert.equal(snapNominalDiameterMm(1600), 1600);
  assert.equal(snapNominalDiameterMm(32), 32);

  const eff = getEffectivePriceDiameters({ customDiametersMm: [32, 1400] });
  assert.ok(eff.includes(32));
  assert.ok(eff.includes(1200));
  assert.ok(eff.includes(1400));
  assert.equal(snapNominalDiameterMm(1395, eff), 1400);

  const net = makeSampleSpamNetwork('LPS');
  net.links.P_BIG = {
    id: 'P_BIG',
    type: 'pipe',
    fromNode: 'R1',
    toNode: 'T1',
    vertices: [],
    length: 100,
    diameter: 1400,
    roughness: 135,
    minorLoss: 0,
    status: 'Open',
    material: 'Steel',
    tag: 'Transmisi Utama',
  };

  const key1400 = makePipePriceKey('Steel', 1400);
  const report = computeBoqReport(net, {
    settings: {
      customDiametersMm: [1400],
      pipePriceOverrides: { [key1400]: 21_500_000 },
    },
  });
  const bigRow = report.pipeBreakdown.find((r) => r.key === key1400);
  assert.ok(bigRow, 'Expected Steel Ø1400 mm row instead of clamping to 600 mm');
  assert.equal(bigRow.nominalDiameterMm, 1400);
  assert.equal(bigRow.unitPricePerM, 21_500_000);
  assert.equal(bigRow.pipeSubtotal, 2_150_000_000);
});
