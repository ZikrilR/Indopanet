import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildIdwGrid,
  collectHeatmapSamples,
  computeScenarioPressureDelta,
  extractContourSegments,
  renderIdwGridToRgba,
} from './pressureHeatmap';
import type { HydraulicNetwork, SimulationResult } from './types';

function makeMinimalNetwork(): HydraulicNetwork {
  return {
    id: 'net-test',
    name: 'Test Heatmap',
    description: '',
    nodes: {
      'R-1': {
        id: 'R-1',
        type: 'reservoir',
        lat: -6.2,
        lng: 106.8,
        elevation: 50,
        head: 55,
      },
      'J-1': {
        id: 'J-1',
        type: 'junction',
        lat: -6.2,
        lng: 106.81,
        elevation: 20,
        baseDemand: 5,
      },
      'J-2': {
        id: 'J-2',
        type: 'junction',
        lat: -6.21,
        lng: 106.81,
        elevation: 25,
        baseDemand: 5,
      },
      'J-3': {
        id: 'J-3',
        type: 'junction',
        lat: -6.21,
        lng: 106.8,
        elevation: 30,
        baseDemand: 5,
      },
    },
    links: {},
    patterns: {},
    curves: {},
    customerPoints: {},
    zones: [],
    options: {
      flowUnits: 'LPS',
      headlossFormula: 'H-W',
      demandMultiplier: 1,
      durationHours: 0,
      hydraulicTimestepHours: 1,
      patternTimestepHours: 1,
      reportTimestepHours: 1,
      qualityType: 'NONE',
      chemicalName: 'Chlorine',
      defaultBulkCoeff: -0.5,
      defaultWallCoeff: -0.5,
      energyCostPerKwh: 1500,
      pumpEfficiencyDefault: 75,
      specificGravity: 1,
      viscosity: 1,
      trials: 40,
      accuracy: 0.001,
      emitterExponent: 0.5,
      startClockTime: '12:00 AM',
    },
    controls: [],
    rules: [],
  };
}

function makeSim(pressures: Record<string, number>, timeHours = 0): SimulationResult {
  const nodes: SimulationResult['timesteps'][number]['nodes'] = {
    'R-1': { head: 55, pressure: 0, demand: -15, waterAge: 0, quality: 0 },
  };
  for (const [id, p] of Object.entries(pressures)) {
    nodes[id] = { head: p + 20, pressure: p, demand: 5, waterAge: 2, quality: 0 };
  }
  const vals = Object.values(pressures);
  const minP = Math.min(...vals);
  const maxP = Math.max(...vals);
  return {
    engineUsed: 'epanet-wasm',
    timesteps: [
      {
        timeHours,
        timeLabel: '00:00',
        nodes,
        links: {},
        totalDemand: 15,
        totalSupply: 15,
        minPressure: minP,
        maxPressure: maxP,
        avgPressure: vals.reduce((a, b) => a + b, 0) / Math.max(1, vals.length),
        maxVelocity: 1.2,
        totalPumpKw: 0,
        converged: true,
        iterations: 5,
        maxHeadError: 0.0001,
      },
    ],
    summary: {
      minPressure: minP,
      minPressureNodeId: 'J-3',
      maxPressure: maxP,
      maxPressureNodeId: 'J-1',
      maxVelocity: 1.2,
      maxVelocityLinkId: 'P-1',
      totalDemandPeak: 15,
      totalPumpEnergyKwh: 0,
      dailyEnergyCost: 0,
      negativePressureNodes: [],
      convergedAllSteps: true,
    },
    warnings: [],
    computeTimeMs: 1,
    reportText: '',
  };
}

test('buildIdwGrid interpolates midpoint accurately and masks far corners', () => {
  const grid = buildIdwGrid(
    [
      { id: 'A', lat: -6.2, lng: 106.8, value: 10 },
      { id: 'B', lat: -6.21, lng: 106.81, value: 30 },
    ],
    { resolution: 41, power: 2, influenceRadiusFactor: 0.55, paddingFactor: 0.35 }
  );
  assert.ok(grid);
  assert.equal(grid.min, 10);
  assert.equal(grid.max, 30);

  // Center cell is equidistant from diagonal points A and B -> should equal 20
  const midRow = Math.floor(grid.rows / 2);
  const midCol = Math.floor(grid.cols / 2);
  const midVal = grid.values[midRow * grid.cols + midCol];
  assert.ok(Math.abs(midVal - 20) < 1.0, `Expected midpoint ~20, got ${midVal}`);

  // Far opposite corner (north-east) is well beyond influence radius -> alpha 0
  const neCornerIdx = grid.cols - 1;
  assert.equal(grid.alphaMask[neCornerIdx], 0);
  assert.ok(grid.alphaMask[midRow * grid.cols + midCol] > 0);
});

test('buildIdwGrid handles empty and single-sample inputs without NaN', () => {
  assert.equal(buildIdwGrid([]), null);

  const single = buildIdwGrid([{ id: 'ONLY', lat: -6.2, lng: 106.8, value: 22.5 }], {
    resolution: 28,
  });
  assert.ok(single);
  for (let i = 0; i < single.values.length; i++) {
    assert.ok(Number.isFinite(single.values[i]));
  }
  const rendered = renderIdwGridToRgba(single, 'epanet-jet', { showContours: true });
  assert.equal(rendered.rgba.length, single.cols * single.rows * 4);
  assert.ok(rendered.domainMax > rendered.domainMin);
});

test('computeScenarioPressureDelta excludes reservoirs and counts improved/worsened/unchanged', () => {
  const net = makeMinimalNetwork();
  const baseSim = makeSim({ 'J-1': 30, 'J-2': 25, 'J-3': 20 });
  const scenSim = makeSim({ 'J-1': 24, 'J-2': 25.01, 'J-3': 23.5 });

  const report = computeScenarioPressureDelta(net, baseSim, scenSim, 0, 'scn_1', 'Puncak +25%');
  assert.equal(report.totalNodes, 3);
  assert.equal(report.nodeDeltas['R-1'], undefined);
  assert.equal(report.worsenedCount, 1); // J-1: -6
  assert.equal(report.unchangedCount, 1); // J-2: +0.01
  assert.equal(report.improvedCount, 1); // J-3: +3.5
  assert.equal(report.minDelta, -6);
  assert.equal(report.maxDelta, 3.5);
  assert.equal(report.maxAbsDelta, 6);

  const samples = collectHeatmapSamples(net, baseSim.timesteps[0], 'deltaPressure', report);
  assert.equal(samples.length, 3);

  const grid = buildIdwGrid(samples, { resolution: 32 });
  assert.ok(grid);
  const rendered = renderIdwGridToRgba(grid, 'diverging-rd-bu', {
    divergingZeroCentered: true,
    domainMin: -report.maxAbsDelta,
    domainMax: report.maxAbsDelta,
    showContours: true,
  });
  assert.equal(rendered.domainMin, -6);
  assert.equal(rendered.domainMax, 6);
});

test('diverging Δ Tekanan maps negative values reddish and positive values bluish', () => {
  const grid = buildIdwGrid(
    [
      { id: 'NEG', lat: -6.2, lng: 106.8, value: -5 },
      { id: 'POS', lat: -6.2, lng: 106.82, value: 5 },
    ],
    { resolution: 40, influenceRadiusFactor: 0.9 }
  );
  assert.ok(grid);
  const { rgba } = renderIdwGridToRgba(grid, 'diverging-rd-bu', {
    divergingZeroCentered: true,
    domainMin: -5,
    domainMax: 5,
    showContours: false,
  });

  const midRow = Math.floor(grid.rows / 2);
  const leftIdx = (midRow * grid.cols + 5) * 4;
  const rightIdx = (midRow * grid.cols + (grid.cols - 6)) * 4;

  // Negative side: red > blue
  assert.ok(rgba[leftIdx] > rgba[leftIdx + 2], 'Expected negative side to be red-dominant');
  // Positive side: blue > red
  assert.ok(rgba[rightIdx + 2] > rgba[rightIdx], 'Expected positive side to be blue-dominant');
});

test('border feathering keeps raster edges transparent and extractContourSegments emits normalized isolines', () => {
  const grid = buildIdwGrid(
    [
      { id: 'LOW', lat: -6.2, lng: 106.8, value: 12 },
      { id: 'MID', lat: -6.205, lng: 106.805, value: 28 },
      { id: 'HIGH', lat: -6.21, lng: 106.81, value: 44 },
    ],
    { resolution: 48, influenceRadiusFactor: 0.7 }
  );
  assert.ok(grid);
  // Every outer border pixel must reach alpha 0 (no rectangular box clip)
  for (let c = 0; c < grid.cols; c++) {
    assert.equal(grid.alphaMask[c], 0);
    assert.equal(grid.alphaMask[(grid.rows - 1) * grid.cols + c], 0);
  }
  for (let r = 0; r < grid.rows; r++) {
    assert.equal(grid.alphaMask[r * grid.cols], 0);
    assert.equal(grid.alphaMask[r * grid.cols + (grid.cols - 1)], 0);
  }

  const segments = extractContourSegments(grid, 12, 44, 6);
  assert.ok(segments.length > 0, 'Expected marching squares contour segments');
  for (const s of segments) {
    assert.ok(s.x1 >= 0 && s.x1 <= 1 && s.x2 >= 0 && s.x2 <= 1);
    assert.ok(s.y1 >= 0 && s.y1 <= 1 && s.y2 >= 0 && s.y2 <= 1);
  }
});
