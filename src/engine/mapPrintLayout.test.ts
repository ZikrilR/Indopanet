import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLegendSection,
  buildPrintHeatmapLayer,
  computeGridTicks,
  computeNetworkGeoBounds,
  computePrintHydraulicSummary,
  computeSheetLayoutMm,
  createDefaultPrintConfig,
  createProjectedMapWindow,
  formatScaleDistanceLabel,
  formatScaleRatio,
  getPaperDimensionsMm,
  getSheetPixelSize,
  pickNiceScaleDistanceMeters,
  resolvePrintAccessorySizeMm,
  resolvePrintCustomerRadiusMm,
  resolvePrintLinkWidthMm,
  resolvePrintNodeRadiusMm,
} from './mapPrintLayout';
import type { HydraulicNetwork, TimestepResult } from './types';

function makeSampleNetwork(): HydraulicNetwork {
  return {
    id: 'net-print-test',
    name: 'SPAM Uji Bandung',
    description: 'Jaringan uji cetak',
    nodes: {
      R1: { id: 'R1', type: 'reservoir', lat: -6.9, lng: 107.6, elevation: 760, head: 785 },
      J1: { id: 'J1', type: 'junction', lat: -6.905, lng: 107.605, elevation: 745, baseDemand: 3.5 },
      J2: { id: 'J2', type: 'junction', lat: -6.91, lng: 107.612, elevation: 735, baseDemand: 4.2 },
    },
    links: {
      P1: {
        id: 'P1',
        type: 'pipe',
        fromNode: 'R1',
        toNode: 'J1',
        vertices: [],
        length: 780,
        diameter: 200,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
      },
      P2: {
        id: 'P2',
        type: 'pipe',
        fromNode: 'J1',
        toNode: 'J2',
        vertices: [{ lat: -6.907, lng: 107.609 }],
        length: 920,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
      },
    },
    patterns: {},
    curves: {},
    controls: [],
    options: {
      flowUnits: 'LPS',
      headlossFormula: 'H-W',
      durationHours: 24,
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
    customerPoints: {
      C1: { id: 'C1', label: 'SR-01', lat: -6.906, lng: 107.606, baseDemand: 0.05 },
    },
    coordinateBounds: {
      isSchematic: false,
      preferredUtmZone: '48S',
      displayCrs: 'UTM',
    },
  };
}

test('getPaperDimensionsMm returns ISO paper dimensions for landscape and portrait', () => {
  assert.deepEqual(getPaperDimensionsMm('A4', 'landscape'), { widthMm: 297, heightMm: 210 });
  assert.deepEqual(getPaperDimensionsMm('A4', 'portrait'), { widthMm: 210, heightMm: 297 });
  assert.deepEqual(getPaperDimensionsMm('A3', 'landscape'), { widthMm: 420, heightMm: 297 });
  assert.deepEqual(getPaperDimensionsMm('A2', 'portrait'), { widthMm: 420, heightMm: 594 });
});

test('getSheetPixelSize respects DPI and caps huge canvas edges safely', () => {
  const a3 = getPaperDimensionsMm('A3', 'landscape');
  const dpi200 = getSheetPixelSize(a3, 200);
  assert.equal(Math.round(dpi200.widthPx), 3307);
  assert.equal(Math.round(dpi200.heightPx), 2339);

  const a2High = getSheetPixelSize(getPaperDimensionsMm('A2', 'landscape'), 300, 4200);
  assert.ok(a2High.widthPx <= 4200);
  assert.ok(a2High.heightPx <= 4200);
});

test('computeSheetLayoutMm produces non-overlapping map and title block inside frame', () => {
  for (const size of ['A4', 'A3', 'A2'] as const) {
    for (const orient of ['landscape', 'portrait'] as const) {
      for (const style of ['sidebar', 'bottom'] as const) {
        const l = computeSheetLayoutMm(size, orient, style);
        assert.ok(l.mapRect.w > 80, `map width too small for ${size} ${orient} ${style}`);
        assert.ok(l.mapRect.h > 80, `map height too small for ${size} ${orient} ${style}`);
        assert.ok(l.mapRect.x >= l.frameRect.x);
        assert.ok(l.mapRect.y >= l.frameRect.y);
        assert.ok(l.titleBlockRect.x + l.titleBlockRect.w <= l.frameRect.x + l.frameRect.w + 0.01);
        assert.ok(l.titleBlockRect.y + l.titleBlockRect.h <= l.frameRect.y + l.frameRect.h + 0.01);
        if (style === 'sidebar') {
          assert.ok(l.mapRect.x + l.mapRect.w <= l.titleBlockRect.x + 0.01);
        } else {
          assert.ok(l.mapRect.y + l.mapRect.h <= l.titleBlockRect.y + 0.01);
        }
      }
    }
  }
});

test('createProjectedMapWindow preserves aspect ratio and produces valid scale bar', () => {
  const net = makeSampleNetwork();
  const bounds = computeNetworkGeoBounds(net, { includeCustomers: true });
  const layout = computeSheetLayoutMm('A3', 'landscape', 'sidebar');
  const proj = createProjectedMapWindow(bounds, layout.mapRect, 0.1);

  const p1 = proj.project(net.nodes.R1.lat, net.nodes.R1.lng);
  const p2 = proj.project(net.nodes.J2.lat, net.nodes.J2.lng);
  assert.ok(p1.xMm > layout.mapRect.x && p1.xMm < layout.mapRect.x + layout.mapRect.w);
  assert.ok(p2.yMm > layout.mapRect.y && p2.yMm < layout.mapRect.y + layout.mapRect.h);
  assert.ok(p2.xMm > p1.xMm);
  assert.ok(p2.yMm > p1.yMm);

  assert.ok(proj.scaleDenominator > 500 && proj.scaleDenominator < 50000);
  assert.ok(proj.scaleBarMm > 10 && proj.scaleBarMm < layout.mapRect.w * 0.5);
  assert.match(formatScaleRatio(proj.scaleDenominator), /^1 : /);
  assert.equal(pickNiceScaleDistanceMeters(480), 500);
  assert.equal(formatScaleDistanceLabel(1500), '1.5 km');
  assert.equal(formatScaleDistanceLabel(250), '250 m');
});

test('computeGridTicks produces both X and Y ticks for UTM and WGS84', () => {
  const net = makeSampleNetwork();
  const bounds = computeNetworkGeoBounds(net);
  const layout = computeSheetLayoutMm('A3', 'landscape', 'sidebar');
  const proj = createProjectedMapWindow(bounds, layout.mapRect, 0.1);

  const utmTicks = computeGridTicks(proj, layout.mapRect, 'utm', '48S');
  assert.ok(utmTicks.some((t) => t.axis === 'x' && t.label.endsWith('E')));
  assert.ok(utmTicks.some((t) => t.axis === 'y' && t.label.endsWith('N')));

  const wgsTicks = computeGridTicks(proj, layout.mapRect, 'wgs84', '48S');
  assert.ok(wgsTicks.some((t) => t.axis === 'x' && t.label.includes('E')));
  assert.ok(wgsTicks.some((t) => t.axis === 'y' && t.label.includes('S')));

  const noTicks = computeGridTicks(proj, layout.mapRect, 'none', '48S');
  assert.equal(noTicks.length, 0);
});

test('buildLegendSection and computePrintHydraulicSummary produce accurate metrics', () => {
  const net = makeSampleNetwork();
  const ts: TimestepResult = {
    timeHours: 7,
    timeLabel: '07:00',
    nodes: {
      R1: { head: 785, pressure: 25, demand: -7.7, waterAge: 0, quality: 0 },
      J1: { head: 778, pressure: 33, demand: 3.5, waterAge: 1, quality: 0 },
      J2: { head: 772, pressure: 37, demand: 4.2, waterAge: 2, quality: 0 },
    },
    links: {
      P1: { flow: 7.7, velocity: 0.25, unitHeadloss: 0.5, headloss: 0.4, frictionFactor: 0.02, status: 'Open' },
      P2: { flow: 4.2, velocity: 0.24, unitHeadloss: 0.6, headloss: 0.55, frictionFactor: 0.02, status: 'Open' },
    },
    totalDemand: 7.7,
    totalSupply: 7.7,
    minPressure: 25,
    maxPressure: 37,
    avgPressure: 31.6,
    maxVelocity: 0.25,
    totalPumpKw: 0,
    converged: true,
    iterations: 3,
    maxHeadError: 0.0001,
  };

  const legend = buildLegendSection('Tekanan', 'm', [25, 33, 37], 'pretty', 'yl-gn-bu', 'id', {
    classes: 5,
  });
  assert.equal(legend.section.entries.length, 5);
  assert.equal(legend.section.title, 'Tekanan');

  const summary = computePrintHydraulicSummary(net, ts);
  assert.equal(summary.nodeCount, 3);
  assert.equal(summary.pipeCount, 2);
  assert.equal(summary.customerCount, 1);
  assert.equal(summary.totalPipeLengthM, 1700);
  assert.equal(summary.minPressureText, '25.00 m');
  assert.equal(summary.timeLabel, '07:00');

  const defCfg = createDefaultPrintConfig(net, 'id');
  assert.equal(defCfg.paperSize, 'A3');
  assert.equal(defCfg.title, 'SPAM Uji Bandung');
  assert.equal(defCfg.showHeatmap, false);
  assert.equal(defCfg.showHeatmapContours, true);
});

test('buildPrintHeatmapLayer generates IDW grid, Marching Squares contours, and continuous legend', () => {
  const net = makeSampleNetwork();
  net.nodes.J3 = { id: 'J3', type: 'junction', lat: -6.915, lng: 107.602, elevation: 728, baseDemand: 2.5 };
  const ts: TimestepResult = {
    timeHours: 0,
    timeLabel: '00:00',
    nodes: {
      R1: { head: 785, pressure: 25, demand: -10.2, waterAge: 0, quality: 0 },
      J1: { head: 778, pressure: 33, demand: 3.5, waterAge: 1, quality: 0 },
      J2: { head: 772, pressure: 37, demand: 4.2, waterAge: 2, quality: 0 },
      J3: { head: 769, pressure: 41, demand: 2.5, waterAge: 3, quality: 0 },
    },
    links: {
      P1: { flow: 7.7, velocity: 0.25, unitHeadloss: 0.5, headloss: 0.4, frictionFactor: 0.02, status: 'Open' },
      P2: { flow: 4.2, velocity: 0.24, unitHeadloss: 0.6, headloss: 0.55, frictionFactor: 0.02, status: 'Open' },
    },
    totalDemand: 10.2,
    totalSupply: 10.2,
    minPressure: 33,
    maxPressure: 41,
    avgPressure: 37,
    maxVelocity: 0.25,
    totalPumpKw: 0,
    converged: true,
    iterations: 3,
    maxHeadError: 0.0001,
  };

  const baseCfg = createDefaultPrintConfig(net, 'id');
  assert.equal(buildPrintHeatmapLayer(net, ts, baseCfg, 'id'), null);

  const enabledCfg = {
    ...baseCfg,
    showHeatmap: true,
    showHeatmapContours: true,
    heatmapMetric: 'pressure' as const,
    heatmapContourBands: 8,
  };
  const layer = buildPrintHeatmapLayer(net, ts, enabledCfg, 'id');
  assert.ok(layer, 'Expected non-null print heatmap layer');
  assert.equal(layer.grid.sampleCount, 3); // R1 excluded for pressure
  assert.equal(layer.rgba.length, layer.grid.cols * layer.grid.rows * 4);
  assert.ok(layer.contourSegments.length > 0, 'Expected Marching Squares contour segments');
  assert.equal(layer.legendSection.mode, 'continuous');
  assert.ok(layer.legendSection.title.includes('Tekanan'));
  assert.ok(layer.legendSection.entries[0]?.label.includes('Kontur Δ'));

  const noContoursLayer = buildPrintHeatmapLayer(
    net,
    ts,
    { ...enabledCfg, showHeatmapContours: false },
    'id'
  );
  assert.ok(noContoursLayer);
  assert.equal(noContoursLayer.contourSegments.length, 0);

  // Elevation heatmap works even without simulation timestep
  const elevLayer = buildPrintHeatmapLayer(
    net,
    null,
    { ...enabledCfg, heatmapMetric: 'elevation', heatmapRampId: 'yl-gn-bu' },
    'en'
  );
  assert.ok(elevLayer);
  assert.equal(elevLayer.grid.sampleCount, 4);
  assert.ok(elevLayer.legendSection.title.includes('Elevation'));
});

test('resolvePrintNodeRadiusMm and resolvePrintLinkWidthMm honor size modes and scale multipliers', () => {
  const net = makeSampleNetwork();
  const { scale } = buildLegendSection('Tekanan', 'm', [20, 40], 'pretty', 'epanet-jet', 'id');

  const smallJunc = resolvePrintNodeRadiusMm('junction', 20, 'pressure', scale, '1-20', 1);
  const bigJunc = resolvePrintNodeRadiusMm('junction', 40, 'pressure', scale, '1-20', 1);
  const doubledBigJunc = resolvePrintNodeRadiusMm('junction', 40, 'pressure', scale, '1-20', 2);
  const uniformJunc = resolvePrintNodeRadiusMm('junction', 40, 'pressure', scale, 'uniform', 1);

  assert.ok(bigJunc > smallJunc, 'Proportional nodeSizeMode should scale higher values larger');
  assert.ok(Math.abs(doubledBigJunc - bigJunc * 2) < 1e-6);
  assert.equal(uniformJunc, 1.45);
  assert.equal(resolvePrintNodeRadiusMm('reservoir', 40, 'pressure', scale, '1-20', 1.5), 2.4 * 1.5);

  const pipeSmall = net.links.P2; // diameter 150
  const pipeBig = net.links.P1; // diameter 250
  const wSmall = resolvePrintLinkWidthMm(pipeSmall, 0.001, 'diameter', 1);
  const wBig = resolvePrintLinkWidthMm(pipeBig, 0.001, 'diameter', 1);
  assert.ok(wBig > wSmall, 'Diameter link size mode should draw wider pipes thicker');

  const wUniformA = resolvePrintLinkWidthMm(pipeSmall, 0.001, 'uniform', 1.5);
  const wUniformB = resolvePrintLinkWidthMm(pipeBig, 0.001, 'uniform', 1.5);
  assert.equal(wUniformA, wUniformB);

  const wFlowLow = resolvePrintLinkWidthMm(pipeBig, 0.001, 'flow', 1, { min: 1, max: 10 }, 1, 0.2);
  const wFlowHigh = resolvePrintLinkWidthMm(pipeBig, 0.001, 'flow', 1, { min: 1, max: 10 }, 10, 0.2);
  assert.ok(wFlowHigh > wFlowLow, 'Flow link size mode should scale with flow magnitude');

  assert.equal(resolvePrintNodeRadiusMm('reservoir', 40, 'pressure', scale, '1-20', 0.8, 2.0), 2.4 * 2.0);
  assert.equal(resolvePrintNodeRadiusMm('tank', 40, 'pressure', scale, '1-20', 0.8, 0.5), 2.3 * 0.5);
  assert.ok(resolvePrintCustomerRadiusMm(2.0) > resolvePrintCustomerRadiusMm(0.5));
  assert.ok(resolvePrintAccessorySizeMm('pump', 1.8) > resolvePrintAccessorySizeMm('pump', 0.6));
  assert.ok(resolvePrintAccessorySizeMm('valve', 1.8) > resolvePrintAccessorySizeMm('valve', 0.6));
  assert.ok(resolvePrintAccessorySizeMm('arrow', 1.8) > resolvePrintAccessorySizeMm('arrow', 0.6));
});

