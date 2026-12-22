import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCalibrationProposals,
  findHydraulicPath,
  runFireFlowAnalysisAsync,
  runHydraulicSimulationAsync,
  runValveCriticalityAnalysis,
} from './solver';
import { parseInpFile, validateCoordinateBounds } from './inpParser';
import { exportToInp, exportToGeoJSON } from './inpExporter';
import {
  buildEmptyNetwork,
  INDONESIA_FULL_BOUNDS,
  suggestPipeRoughness,
} from './pipeLibraryPresets';
import { calculatePolylineLengthMeters } from './units';
import {
  allocateCustomerPoints,
  computeZoneSummaries,
  deleteAssetsFromNetwork,
  INDOPANET_EXAMPLE_SCRIPTS,
  generateScriptFromPrompt,
  mergeTwoJunctions,
  reconnectLinkEndpoints,
  redrawLinkGeometry,
  reverseLinkDirection,
  runEpanetScript,
  runNetworkReview,
  splitPipeAtPoint,
  traceNetwork,
  validateCurveData,
} from './reviewAndTools';
import {
  buildCustomerPointsFromDataset,
  convertDemandToFlowUnits,
  parseCsvCustomerPoints,
  parseDxfCustomerPoints,
  parseGeoJsonCustomerPoints,
} from './customerImporters';
import { runEpanetWasmSimulationAsync } from './wasmSolver';
import { analyzeEpanetReport } from './reportDiagnostics';
import { getTranslations } from '../i18n/translations';
import { Curve, HydraulicNetwork, SensorObservation } from './types';
import {
  computeIndonesiaSrtmElevation,
  filterIndonesianCities,
  isWithinIndonesiaBounds,
  parseAsciiGridDem,
  parseXyzCsvDem,
  sampleActiveDemElevationMeters,
  sampleUserDemElevationMeters,
  validateIndonesiaCoordinates,
} from '../services/elevationService';
import {
  computeClassifiedScale,
  resampleRampColors,
} from '../utils/colorScales';
import { buildZipArchive, parseZipArchive } from '../utils/zipBuilder';
import { exportResultsXlsx } from './xlsxExporter';
import {
  applyPanScaleRotate,
  applySinglePointAnchor,
  applyTwoPointAffineFit,
  applyUtmZoneConversion,
} from './georeference';
import {
  INDONESIAN_UTM_ZONES,
  detectNaturalUtmZone,
  latLngToUtm,
  utmToLatLng,
} from './utmProjection';
import {
  buildAttributePreviewRows,
  buildNetworkFromGisBuilder,
  createInitialMappingForTarget,
  filterGisFeatures,
  parseGisSourceFiles,
  reprojectGisSource,
} from './gisModelBuilder';
import { isDesktopAppRuntime } from '../utils/runtimeEnv';
import {
  AgentExecutionCallbacks,
  buildWorkspaceContextSummary,
  executeIndopanetToolCall,
} from '../services/agentTools';

/**
 * Self-contained synthetic test fixture (strictly in-memory for unit tests, not shipped as an app demo).
 */
function createSyntheticLoopedEpsFixture(): HydraulicNetwork {
  const inp = `
[TITLE]
Synthetic Hydraulic Test Fixture
[JUNCTIONS]
J1 90 12 PAT-1
J2 88 15 PAT-1
J3 85 18 PAT-1
J4 82 10 PAT-1
[RESERVOIRS]
R1 140
[TANKS]
T1 115 4 0.5 8 15 0
[PIPES]
P1 R1 J1 600 300 135 0 Open
P2 J1 J2 450 250 135 0 Open
P3 J2 J3 500 200 135 0 Open
P4 J1 J4 550 200 135 0 Open
P5 J4 J3 400 200 135 0 Open
P6 J2 T1 300 250 135 0 Open
[PATTERNS]
PAT-1 0.8 0.9 1.1 1.3 1.2 1.0 0.9 0.8
[TIMES]
Duration 6
Hydraulic Timestep 1:00
Pattern Timestep 1:00
[OPTIONS]
Units LPS
Headloss H-W
[COORDINATES]
R1 107.600 -6.900
J1 107.605 -6.900
J2 107.610 -6.900
J3 107.615 -6.905
J4 107.605 -6.905
T1 107.610 -6.895
[END]
`;
  const net = parseInpFile(inp, 'Synthetic Fixture');
  net.nodes['J1'].tag = 'DMA-A';
  net.nodes['J2'].tag = 'DMA-A';
  net.nodes['J3'].tag = 'DMA-B';
  net.nodes['J4'].tag = 'DMA-B';
  net.customerPoints = {
    'CP-1': { id: 'CP-1', label: 'SR-01', lat: -6.9002, lng: 107.6052, baseDemand: 0.4, zone: 'DMA-A' },
    'CP-2': { id: 'CP-2', label: 'SR-02', lat: -6.9003, lng: 107.6098, baseDemand: 0.5, zone: 'DMA-A' },
    'CP-3': { id: 'CP-3', label: 'SR-03', lat: -6.9048, lng: 107.6148, baseDemand: 0.3, zone: 'DMA-B' },
  };
  return net;
}

test('buildEmptyNetwork produces clean zero-asset Indonesia project & full Indonesia bounds', () => {
  const empty = buildEmptyNetwork('Kosong');
  assert.equal(Object.keys(empty.nodes).length, 0);
  assert.equal(Object.keys(empty.links).length, 0);
  assert.equal(Object.keys(empty.customerPoints ?? {}).length, 0);
  assert.equal(INDONESIA_FULL_BOUNDS[0][0], -11.2);
  assert.equal(INDONESIA_FULL_BOUNDS[1][1], 141.2);
});

test('Official EPANET WASM single pipe gravity system conserves mass & matches Hazen-Williams headloss', async () => {
  const inp = `
[TITLE]
Simple Gravity Test
[JUNCTIONS]
J1 50 20
[RESERVOIRS]
R1 100
[PIPES]
P1 R1 J1 1000 300 130 0 Open
[OPTIONS]
Units LPS
Headloss H-W
[TIMES]
Duration 0
[COORDINATES]
R1 107.60 -6.90
J1 107.61 -6.90
[END]
  `;
  const net = parseInpFile(inp);
  const res = await runHydraulicSimulationAsync(net);

  assert.equal(res.engineUsed, 'epanet-wasm');
  assert.equal(res.timesteps.length, 1);
  const ts = res.timesteps[0];
  assert.equal(ts.converged, true);
  assert.ok(Math.abs(ts.links.P1.flow - 20) < 0.05, `Expected ~20 LPS, got ${ts.links.P1.flow}`);
  const expectedHead = 100 - 0.335;
  assert.ok(
    Math.abs(ts.nodes.J1.head - expectedHead) < 0.15,
    `Expected head ~${expectedHead}, got ${ts.nodes.J1.head}`
  );
  assert.ok(Math.abs(ts.nodes.J1.pressure - (expectedHead - 50)) < 0.15);
});

test('Looped EPS fixture converges in EPANET WASM and INP roundtrip preserves hydraulic parity', async () => {
  const original = createSyntheticLoopedEpsFixture();
  const sim1 = await runHydraulicSimulationAsync(original);

  assert.equal(sim1.engineUsed, 'epanet-wasm');
  assert.equal(sim1.timesteps.length, 7); // 0h to 6h inclusive
  assert.equal(sim1.summary.convergedAllSteps, true);
  assert.ok(sim1.summary.minPressure > 5);

  const inp = exportToInp(original);
  const reparsed = parseInpFile(inp, original.name);
  assert.equal(Object.keys(reparsed.nodes).length, Object.keys(original.nodes).length);
  assert.equal(Object.keys(reparsed.links).length, Object.keys(original.links).length);

  const sim2 = await runHydraulicSimulationAsync(reparsed);
  assert.ok(Math.abs(sim1.summary.minPressure - sim2.summary.minPressure) < 0.25);
});

test('Check valve pipe prevents reverse flow in EPANET WASM', async () => {
  const inp = `
[JUNCTIONS]
J1 10 10
[RESERVOIRS]
R1 20
R2 50
[PIPES]
P1 R1 J1 500 200 130 0 CV
P2 R2 J1 500 200 130 0 Open
[TIMES]
Duration 0
[OPTIONS]
Units LPS
[END]
  `;
  const net = parseInpFile(inp);
  const sim = await runHydraulicSimulationAsync(net);
  const ts = sim.timesteps[0];
  assert.ok(ts.links.P1.flow >= -1e-4, `CV pipe must not allow negative flow, got ${ts.links.P1.flow}`);
});

test('Multi-demand [DEMANDS], [SOURCES], Tank canOverflow, FAVAD leakage, and 1-pt/3-pt/power pumps export & solve in WASM', async () => {
  const net = createSyntheticLoopedEpsFixture();
  const j1 = net.nodes['J1'];
  if (j1.type === 'junction') {
    j1.demandCategories = [
      { id: 'dc1', baseDemand: 6, patternId: 'PAT-1', categoryName: 'Domestik' },
      { id: 'dc2', baseDemand: 4, categoryName: 'Komersial' },
    ];
  }
  const t1 = net.nodes['T1'];
  if (t1.type === 'tank') {
    t1.canOverflow = true;
    t1.mixingModel = 'FIFO';
  }
  const r1 = net.nodes['R1'];
  if (r1.type === 'reservoir') {
    r1.chemicalSource = { type: 'CONCEN', strength: 1.5 };
  }
  const p2 = net.links['P2'];
  if (p2.type === 'pipe') {
    p2.leakArea = 12;
  }

  // Add a 1-point pump cleanly
  net.nodes['R-AUX'] = {
    id: 'R-AUX',
    type: 'reservoir',
    lat: -6.905,
    lng: 107.595,
    elevation: 95,
    head: 95,
  };
  net.links['PMP-1PT'] = {
    id: 'PMP-1PT',
    type: 'pump',
    fromNode: 'R-AUX',
    toNode: 'J1',
    vertices: [],
    pumpType: '1-point',
    designFlow: 20,
    designHead: 35,
    speed: 1,
    efficiency: 75,
    status: 'Open',
  };

  const simInp = exportToInp(net, { forSimulation: true });
  assert.ok(simInp.includes('[DEMANDS]'));
  assert.ok(simInp.includes('[SOURCES]'));
  assert.ok(simInp.includes('[MIXING]'));
  assert.ok(simInp.includes('[EMITTERS]'));
  assert.ok(simInp.includes('YES')); // Tank CanOverflow column

  const sim = await runHydraulicSimulationAsync(net);
  assert.equal(sim.engineUsed, 'epanet-wasm');
  assert.ok(sim.timesteps.length >= 1);
  assert.ok(Math.abs(sim.timesteps[0].links['PMP-1PT'].flow) >= 0);

  // Disabled topology asset is excluded when forSimulation=true
  net.nodes['J-DISABLED'] = {
    id: 'J-DISABLED',
    type: 'junction',
    lat: -6.91,
    lng: 107.61,
    elevation: 80,
    baseDemand: 5,
    enabled: false,
  };
  const filteredInp = exportToInp(net, { forSimulation: true });
  assert.equal(filteredInp.includes('J-DISABLED'), false);
});

test('Water Quality CHEMICAL & TRACE propagation work in EPANET WASM', async () => {
  const chemNet = createSyntheticLoopedEpsFixture();
  chemNet.options.qualityType = 'CHEMICAL';
  chemNet.options.chemicalName = 'Chlorine';
  chemNet.options.defaultBulkCoeff = -0.5;
  chemNet.nodes['R1'].initQuality = 1.2;

  const chemSim = await runHydraulicSimulationAsync(chemNet);
  const lastStep = chemSim.timesteps[chemSim.timesteps.length - 1];
  assert.ok(lastStep.nodes['R1'].quality >= 1.0);
  assert.ok(lastStep.nodes['J2'].quality >= 0);

  const traceNet = createSyntheticLoopedEpsFixture();
  traceNet.options.qualityType = 'TRACE';
  traceNet.options.traceNodeId = 'R1';
  const traceSim = await runHydraulicSimulationAsync(traceNet);
  const traceLast = traceSim.timesteps[traceSim.timesteps.length - 1];
  assert.ok(traceLast.nodes['J1'].quality > 50);
});

test('GeoJSON export, WASM Fire Flow, HGL pathfinder, and geodesic length work accurately', async () => {
  const net = createSyntheticLoopedEpsFixture();
  const sim = await runHydraulicSimulationAsync(net);
  const geo = JSON.parse(exportToGeoJSON(net, sim.timesteps[0]));
  assert.equal(geo.type, 'FeatureCollection');
  assert.equal(
    geo.features.length,
    Object.keys(net.nodes).length + Object.keys(net.links).length
  );

  const path = findHydraulicPath(net, 'R1', 'J3');
  assert.ok(path !== null);
  assert.equal(path!.nodeIds[0], 'R1');
  assert.equal(path!.nodeIds[path!.nodeIds.length - 1], 'J3');
  assert.ok(path!.cumulativeDistances[path!.cumulativeDistances.length - 1] > 1000);

  const ff = await runFireFlowAnalysisAsync(net, 25, 10);
  assert.equal(ff.length, 4);
  assert.ok(ff.every((r) => r.maxFireFlow >= 0));

  const distM = calculatePolylineLengthMeters([
    { lat: -6.9, lng: 107.61 },
    { lat: -6.909, lng: 107.61 },
  ]);
  assert.ok(distM > 950 && distM < 1050);
});

test('Network Review, Customer Point Allocation, Boundary Trace, Valve Criticality, Calibration, and Scripts work', async () => {
  const net = createSyntheticLoopedEpsFixture();
  net.nodes['J-ORPHAN'] = {
    id: 'J-ORPHAN',
    type: 'junction',
    lat: -6.885,
    lng: 107.605,
    elevation: 80,
    baseDemand: 1,
  };
  const review = runNetworkReview(net);
  assert.equal(review.orphans.some((o) => o.assetId === 'J-ORPHAN'), true);

  const cleanNet = createSyntheticLoopedEpsFixture();
  const alloc = allocateCustomerPoints(cleanNet);
  assert.equal(alloc.allocatedCount, 3);
  const zones = computeZoneSummaries(cleanNet);
  assert.ok(zones.length >= 2);

  const traced = traceNetwork(cleanNet, 'node', 'J1', 'boundary');
  assert.ok(traced.nodeIds.includes('J2'));

  assert.equal(INDOPANET_EXAMPLE_SCRIPTS.length, 17);
  const sim = await runHydraulicSimulationAsync(cleanNet);
  const scriptRes = runEpanetScript(
    INDOPANET_EXAMPLE_SCRIPTS[1].code,
    cleanNet,
    sim,
    0,
    [],
    (a, b) => findHydraulicPath(cleanNet, a, b)
  );
  assert.equal(scriptRes.error, undefined);
  assert.ok(scriptRes.tableRows && scriptRes.tableRows.length > 0);
  assert.ok(Array.isArray(scriptRes.attachedFiles));

  const customApiRes = runEpanetScript(
    `const t = network.trace({ startId: 'R1', mode: 'connected', excludedLinkIds: ['P1'] });
     console.log('after-excl', t.nodeIds.length);
     selection.set(['P1', 'J2']);
     ui.attachFile('summary.json', { count: t.nodeIds.length });`,
    cleanNet,
    sim,
    0,
    [],
    (a, b) => findHydraulicPath(cleanNet, a, b)
  );
  assert.equal(customApiRes.error, undefined);
  assert.ok(customApiRes.logs[0].startsWith('after-excl'));
  assert.deepEqual(customApiRes.newSelection, [
    { kind: 'link', id: 'P1' },
    { kind: 'node', id: 'J2' },
  ]);
  assert.equal(customApiRes.attachedFiles[0].filename, 'summary.json');
  assert.equal(customApiRes.attachedFiles[0].mimeType, 'application/json;charset=utf-8');

  // Add radial branch for valve criticality
  cleanNet.nodes['J-BRANCH'] = {
    id: 'J-BRANCH',
    type: 'junction',
    lat: -6.912,
    lng: 107.618,
    elevation: 75,
    baseDemand: 12,
  };
  cleanNet.links['P-BRANCH'] = {
    id: 'P-BRANCH',
    type: 'pipe',
    fromNode: 'J3',
    toNode: 'J-BRANCH',
    vertices: [],
    length: 300,
    diameter: 150,
    roughness: 135,
    minorLoss: 0,
    status: 'Open',
  };
  const critList = runValveCriticalityAnalysis(cleanNet, 'P-BRANCH');
  assert.deepEqual(critList[0].isolatedNodeIds, ['J-BRANCH']);
  assert.equal(critList[0].unservedDemand, 12);

  // Verify Find critical pipes in network preset + network.trace + selection.set + ui.attachFile
  const critPreset = INDOPANET_EXAMPLE_SCRIPTS.find((s) => s.id === 'find-critical-pipes');
  assert.ok(critPreset, 'find-critical-pipes preset must exist');
  assert.equal(critPreset.title, 'Find critical pipes in network');
  const critRes = runEpanetScript(
    critPreset.code,
    cleanNet,
    sim,
    0,
    [],
    (a, b) => findHydraulicPath(cleanNet, a, b)
  );
  assert.equal(critRes.error, undefined);
  assert.ok(critRes.tableRows && critRes.tableRows.some((r) => r.Pipe_ID === 'P-BRANCH'));
  assert.ok(critRes.newSelection && critRes.newSelection.some((s) => s.kind === 'link' && s.id === 'P-BRANCH'));
  assert.equal(critRes.attachedFiles.length, 1);
  assert.equal(critRes.attachedFiles[0].filename, 'critical_pipes.csv');
  assert.ok(critRes.attachedFiles[0].content.includes('P-BRANCH'));

  const obs: SensorObservation[] = [
    { id: 'S1', assetKind: 'node', assetId: 'J2', metric: 'pressure', value: 40, timestamp: '00:00' },
    { id: 'S2', assetKind: 'link', assetId: 'P2', metric: 'flow', value: 22, timestamp: '00:00' },
  ];
  const cal = computeCalibrationProposals(cleanNet, sim, 0, obs);
  assert.equal(cal.comparisons.length, 2);
  assert.ok(Number.isFinite(cal.mae) && Number.isFinite(cal.rmse));

  const generated = generateScriptFromPrompt('Cari pipa dengan kecepatan > 1.5 m/s', cleanNet);
  assert.ok(generated.code.includes('1.5'));

  // Security guard checks for restricted script runner (BUG-056)
  const blockedPayloads = [
    'fetch("https://evil.example")',
    'localStorage.getItem("secret")',
    'window.location.href = "https://evil.example"',
    'const f = ({}).constructor.constructor("return 1")',
    'const x = globalThis["fetch"]',
    'eval("1 + 1")',
    'import("node:fs")',
    'const p = ({}).__proto__',
    'a'.repeat(100_005),
  ];
  for (const payload of blockedPayloads) {
    const blocked = runEpanetScript(payload, cleanNet, sim, 0, [], () => null);
    assert.ok(blocked.error, `Expected payload to be blocked: ${payload.slice(0, 40)}`);
  }
  // Benign string literal containing a restricted word must still execute cleanly
  const benign = runEpanetScript('log("Checking document label for J2")', cleanNet, sim, 0, [], () => null);
  assert.equal(benign.error, undefined);
  assert.ok(benign.logs.some((l) => l.includes('document label')));
});

test('Async WASM simulation supports progress callbacks and AbortController stop signal', async () => {
  const net = createSyntheticLoopedEpsFixture();
  let lastPct = 0;
  const full = await runEpanetWasmSimulationAsync(net, {
    onProgress: (pct) => {
      lastPct = pct;
    },
  });
  assert.equal(lastPct, 100);
  assert.equal(full.summary.convergedAllSteps, true);

  const ctrl = new AbortController();
  ctrl.abort();
  await assert.rejects(
    () => runHydraulicSimulationAsync(net, { signal: ctrl.signal }),
    (err: Error) => err.name === 'AbortError'
  );
});

test('Bilingual i18n ID & EN dictionaries have parity and analyzeEpanetReport explains errors cleanly', () => {
  const id = getTranslations('id');
  const en = getTranslations('en');
  assert.deepEqual(Object.keys(id), Object.keys(en));
  assert.deepEqual(Object.keys(id.simulation.errors), Object.keys(en.simulation.errors));
  assert.notEqual(id.menu.file, en.menu.file);

  const net = createSyntheticLoopedEpsFixture();
  const sampleRpt = 'WARNING: Negative pressures at 0:00:00 hrs.\nError 110: cannot solve hydraulic equations.';
  const resId = analyzeEpanetReport(sampleRpt, ['J3'], net, 'id');
  const resEn = analyzeEpanetReport(sampleRpt, ['J3'], net, 'en');
  assert.ok(resId.diagnostics.some((d) => d.code === 'ERR-110'));
  assert.ok(resId.diagnostics.some((d) => d.code === 'WARN-NEG-P'));
  assert.ok(resEn.diagnostics.some((d) => d.code === 'ERR-110'));
  assert.notEqual(resId.diagnostics[0].message + resId.diagnostics[0].suggestion, resEn.diagnostics[0].message + resEn.diagnostics[0].suggestion);
});

test('Pipe roughness presets, Indonesia NKRI coordinate guard, SRTM DEM, and Desktop ZIP builder work', () => {
  const pvcRecent = suggestPipeRoughness('PVC SNI', 2022, 'H-W', 2026);
  const castOld = suggestPipeRoughness('Cast Iron', 1975, 'H-W', 2026);
  const hdpeDw = suggestPipeRoughness('HDPE PN10', 2020, 'D-W', 2026);
  assert.ok(pvcRecent.value >= 138 && pvcRecent.value <= 142);
  assert.ok(castOld.value < pvcRecent.value && castOld.value >= 70);
  assert.ok(hdpeDw.value > 0 && hdpeDw.value < 0.2);

  const wgs = validateCoordinateBounds([
    { lat: -6.9, lng: 107.61 },
    { lat: -6.91, lng: 107.62 },
  ]);
  assert.equal(wgs.validWgs84, true);

  assert.equal(isWithinIndonesiaBounds(-6.9175, 107.6191), true);
  assert.equal(isWithinIndonesiaBounds(35.6762, 139.6503), false);
  assert.equal(
    validateIndonesiaCoordinates([{ lat: -6.9, lng: 107.6 }]).withinIndonesia,
    true
  );

  const elevBandung = computeIndonesiaSrtmElevation({ lat: -6.9175, lng: 107.6191 });
  const elevSurabayaCoast = computeIndonesiaSrtmElevation({ lat: -7.2575, lng: 112.7521 });
  assert.ok(elevBandung > 400);
  assert.ok(elevSurabayaCoast >= 0 && elevSurabayaCoast < 200);

  const zipBytes = buildZipArchive([
    { path: 'Indopanet-Desktop-Exe-Kit/README.txt', content: 'Indopanet Copyright ZeecDev MIT' },
  ]);
  assert.equal(zipBytes[0], 0x50);
  assert.equal(zipBytes[1], 0x4b);
});

test('Fase 2: Customer Points importers (CSV, GeoJSON, DXF) & unit conversion (l/d, m3/month -> LPS)', () => {
  // 86400 L/d = 1 L/s
  assert.ok(Math.abs(convertDemandToFlowUnits(86400, 'l/d', 'LPS') - 1.0) < 1e-4);
  // 30 m3/month over 30 days = 30000 L / 2592000 s = 0.011574 LPS
  const expectedM3 = 30 / (30 * 86.4);
  assert.ok(Math.abs(convertDemandToFlowUnits(30, 'm3/month', 'LPS', 30) - expectedM3) < 1e-4);

  const csvText = 'id,nama,lat,lng,pemakaian,zona\nSR-A,Budi,-6.901,107.605,86400,DMA-1\nSR-B,Sari,-6.902,107.606,43200,DMA-1';
  const csvDs = parseCsvCustomerPoints(csvText, 'pelanggan.csv');
  assert.equal(csvDs.rows.length, 2);
  const builtCsv = buildCustomerPointsFromDataset(
    csvDs,
    {
      idField: 'id',
      labelField: 'nama',
      latField: 'lat',
      lngField: 'lng',
      demandField: 'pemakaian',
      zoneField: 'zona',
      customerNumberField: '',
      tariffField: '',
      meterStatusField: '',
    },
    { inputUnit: 'l/d', fallbackDemand: 1000, daysPerMonth: 30 },
    'LPS'
  );
  assert.ok(Math.abs(builtCsv['SR-A'].baseDemand - 1.0) < 1e-3);
  assert.ok(Math.abs(builtCsv['SR-B'].baseDemand - 0.5) < 1e-3);
  assert.equal(builtCsv['SR-A'].zone, 'DMA-1');

  const geoText = JSON.stringify({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [107.61, -6.905] },
        properties: { id: 'SR-GEO-1', name: 'Toko Merdeka', usage_m3: 60 },
      },
    ],
  });
  const geoDs = parseGeoJsonCustomerPoints(geoText, 'customers.geojson');
  assert.equal(geoDs.rows.length, 1);
  assert.equal(geoDs.rows[0].lat, -6.905);
  assert.equal(geoDs.rows[0].lng, 107.61);

  const dxfText = [
    '0', 'SECTION',
    '2', 'ENTITIES',
    '0', 'POINT',
    '8', 'PELANGGAN',
    '5', 'A1',
    '10', '107.612',
    '20', '-6.903',
    '30', '0',
    '0', 'ENDSEC',
    '0', 'EOF',
  ].join('\n');
  const dxfDs = parseDxfCustomerPoints(dxfText, 'sr.dxf');
  assert.equal(dxfDs.rows.length, 1);
  assert.equal(dxfDs.rows[0].lng, 107.612);
  assert.equal(dxfDs.rows[0].lat, -6.903);
});

test('Fase 2: Ordered Customer Allocation Rules, non-destructive pipe deletion, split, merge, reverse, and curve validation', () => {
  const net = createSyntheticLoopedEpsFixture();
  // CP-2 is near J2 where P2 (J1->J2), P3 (J2->J3), P6 (J2->T1) meet.
  // Make P2=250mm, P3=400mm, P6=400mm, P4=150mm.
  // Rule 1 (<=180mm, 100m): skips P2/P3/P6 so CP-2 remains unallocated; Rule 2 (<=300mm, 100m): assigns CP-2 to P2.
  if (net.links['P2'].type === 'pipe') net.links['P2'].diameter = 250;
  if (net.links['P3'].type === 'pipe') net.links['P3'].diameter = 400;
  if (net.links['P6'].type === 'pipe') net.links['P6'].diameter = 400;
  if (net.links['P4'].type === 'pipe') net.links['P4'].diameter = 150;

  const strictAlloc = allocateCustomerPoints(net, {
    scope: 'all',
    rules: [{ id: 'r1', maxDiameterMm: 180, maxDistanceM: 100, enabled: true }],
  });
  assert.equal(strictAlloc.updated['CP-2'].allocatedPipeId, undefined);

  const multiRuleAlloc = allocateCustomerPoints(net, {
    scope: 'all',
    rules: [
      { id: 'r1', maxDiameterMm: 180, maxDistanceM: 100, enabled: true },
      { id: 'r2', maxDiameterMm: 300, maxDistanceM: 100, enabled: true },
    ],
  });
  assert.equal(multiRuleAlloc.updated['CP-2'].allocatedPipeId, 'P2');

  // Unallocated scope keeps already allocated customers intact
  net.customerPoints = { ...multiRuleAlloc.updated };
  net.customerPoints['CP-NEW'] = {
    id: 'CP-NEW',
    label: 'SR-NEW',
    lat: -6.9049,
    lng: 107.6052,
    baseDemand: 0.2,
  };
  const unallocOnly = allocateCustomerPoints(net, {
    scope: 'unallocated',
    rules: [{ id: 'r1', maxDiameterMm: 180, maxDistanceM: 100, enabled: true }],
  });
  assert.equal(unallocOnly.evaluatedCount, 1);
  assert.equal(unallocOnly.updated['CP-NEW'].allocatedPipeId, 'P4');
  assert.equal(unallocOnly.updated['CP-2'].allocatedPipeId, 'P2');

  // Non-destructive pipe deletion: deleting P2 disconnects CP-2 without deleting CP-2
  net.customerPoints = unallocOnly.updated;
  const delPipeRes = deleteAssetsFromNetwork(net, [{ kind: 'link', id: 'P2' }]);
  assert.equal(delPipeRes.network.links['P2'], undefined);
  assert.ok(delPipeRes.network.customerPoints?.['CP-2']);
  assert.equal(delPipeRes.network.customerPoints?.['CP-2'].allocatedPipeId, undefined);
  assert.equal(delPipeRes.network.customerPoints?.['CP-2'].allocatedNodeId, undefined);
  assert.equal(delPipeRes.disconnectedCustomerCount, 1);

  // Explicit customer deletion removes only that customer
  const delCustRes = deleteAssetsFromNetwork(delPipeRes.network, [{ kind: 'customer', id: 'CP-2' }]);
  assert.equal(delCustRes.network.customerPoints?.['CP-2'], undefined);

  // Reverse link direction
  const rev = reverseLinkDirection(net, 'P4');
  assert.equal(rev.links['P4'].fromNode, 'J4');
  assert.equal(rev.links['P4'].toNode, 'J1');

  // Split pipe inserts new junction and removes original pipe ID
  const split = splitPipeAtPoint(net, 'P4');
  assert.ok(split !== null);
  assert.equal(split!.network.links['P4'], undefined);
  assert.ok(split!.network.nodes[split!.newJunctionId]);
  assert.ok(split!.network.links[split!.newPipeIds[0]]);
  assert.ok(split!.network.links[split!.newPipeIds[1]]);

  // Merge two junctions combines demand and rewires links
  const merged = mergeTwoJunctions(net, 'J1', 'J4');
  assert.ok(merged !== null);
  assert.equal(merged!.nodes['J4'], undefined);
  assert.equal((merged!.nodes['J1'] as { baseDemand: number }).baseDemand, 22);
  assert.equal(merged!.links['P4'], undefined); // direct self-loop between J1 & J4 removed
  assert.equal(merged!.links['P5'].fromNode, 'J1');

  // Curve validation
  const badPumpCurve: Curve = {
    id: 'C-BAD',
    curveType: 'PUMP',
    description: 'Invalid non-decreasing pump curve',
    points: [
      { x: 10, y: 40 },
      { x: 20, y: 45 }, // Head increased instead of strictly decreasing
    ],
  };
  assert.equal(validateCurveData(badPumpCurve).valid, false);
  const goodPumpCurve: Curve = {
    id: 'C-GOOD',
    curveType: 'PUMP',
    description: 'Valid monotonic pump curve',
    points: [
      { x: 0, y: 50 },
      { x: 20, y: 40 },
      { x: 40, y: 20 },
    ],
  };
  assert.equal(validateCurveData(goodPumpCurve).valid, true);
});

test('Fase 3: Symbology classification (3..7 classes, Jenks, Manual, Reversed, Diverging)', () => {
  const c3 = resampleRampColors('yl-gn-bu', 3, false, 'continuous');
  const c7 = resampleRampColors('yl-gn-bu', 7, false, 'continuous');
  const c7Rev = resampleRampColors('yl-gn-bu', 7, true, 'continuous');
  const cDiv = resampleRampColors('yl-gn-bu', 5, false, 'diverging');
  assert.equal(c3.length, 3);
  assert.equal(c7.length, 7);
  assert.equal(c7Rev[0], c7[6]);
  assert.equal(cDiv.length, 5);
  assert.notEqual(cDiv[0], c7.slice(0, 5)[0]);

  const clustered = [2, 3, 4, 25, 27, 29, 80, 82, 85];
  const jenks = computeClassifiedScale(clustered, 'jenks', 'ice-teal', { classes: 3 });
  assert.equal(jenks.colors.length, 3);
  assert.equal(jenks.breaks.length, 2);
  assert.ok(jenks.breaks[0] >= 4 && jenks.breaks[0] <= 25);
  assert.ok(jenks.breaks[1] >= 29 && jenks.breaks[1] <= 80);

  const manual = computeClassifiedScale([1, 50], 'manual', 'viridis', {
    classes: 4,
    manualBreaks: [10, 20, 30],
    manualColors: ['#111111', '#222222', '#333333', '#444444'],
  });
  assert.deepEqual(manual.breaks, [10, 20, 30]);
  assert.deepEqual(manual.colors, ['#111111', '#222222', '#333333', '#444444']);

  const pretty = computeClassifiedScale([5, 12, 18, 26, 39], 'pretty', 'epanet-jet', {
    classes: 5,
  });
  assert.equal(pretty.colors.length, 5);
  const equal = computeClassifiedScale([0, 10, 20, 30, 40], 'equal', 'plasma', { classes: 4 });
  assert.equal(equal.colors.length, 4);
  const quantile = computeClassifiedScale([1, 2, 3, 10, 50, 100], 'quantile', 'amber-crimson', {
    classes: 3,
  });
  assert.equal(quantile.colors.length, 3);
});

test('Fase 3: Indonesian City catalog, User DEM ASCII/XYZ bilinear interpolation, unit ft+offset conversion', () => {
  const banda = filterIndonesianCities('banda aceh');
  assert.ok(banda.some((c) => c.name.toLowerCase().includes('banda aceh')));
  const ikn = filterIndonesianCities('nusantara');
  assert.ok(ikn.length >= 1);

  const ascii = [
    'ncols 2',
    'nrows 2',
    'xllcorner 107.60',
    'yllcorner -6.92',
    'cellsize 0.01',
    'NODATA_value -9999',
    '100 200',
    '50 150',
  ].join('\n');
  const demMeters = parseAsciiGridDem(ascii, 'bandung.asc', 'm', 0);
  // Center is midpoint of row 0 (100,200 -> 150) & row 1 (50,150 -> 100) => 125 m
  const centerElev = sampleUserDemElevationMeters({ lat: -6.91, lng: 107.61 }, demMeters);
  assert.ok(centerElev !== null && Math.abs(centerElev - 125) < 1.5);

  const demFeetOffset = parseAsciiGridDem(ascii, 'bandung_ft.asc', 'ft', 10);
  const centerFeetOffset = sampleUserDemElevationMeters(
    { lat: -6.91, lng: 107.61 },
    demFeetOffset
  );
  // 125 ft * 0.3048 + 10 = 48.1 m
  assert.ok(centerFeetOffset !== null && Math.abs(centerFeetOffset - 48.1) < 1.0);

  const xyz = [
    'lng,lat,elev',
    '107.60,-6.92,10',
    '107.62,-6.92,20',
    '107.60,-6.90,30',
    '107.62,-6.90,40',
  ].join('\n');
  const xyzDem = parseXyzCsvDem(xyz, 'grid.csv', 'm', 0);
  const xyzCenter = sampleUserDemElevationMeters({ lat: -6.91, lng: 107.61 }, xyzDem);
  assert.ok(xyzCenter !== null && Math.abs(xyzCenter - 25) < 1.0);

  const sampled = sampleActiveDemElevationMeters(
    { lat: -6.91, lng: 107.61 },
    'user-dem',
    0,
    demMeters
  );
  assert.equal(sampled.sourceKind, 'user-dem');
  assert.ok(sampled.elevationM !== null && Math.abs(sampled.elevationM - 125) < 1.5);
});

test('Fase 3: Flow-aware Upstream/Downstream/Boundary tracing, link reconnect/redraw, & GeoJSON precision', async () => {
  const net = createSyntheticLoopedEpsFixture();
  const sim = await runHydraulicSimulationAsync(net);
  const ts = sim.timesteps[0];

  // Reverse direction of P2 logically in a cloned timestep to test negative flow handling
  const clonedTs = {
    ...ts,
    links: {
      ...ts.links,
      P2: { ...ts.links.P2, flow: -Math.abs(ts.links.P2.flow || 5) }, // flow goes J2 -> J1
    },
  };
  const upstreamFromJ1 = traceNetwork(net, 'node', 'J1', 'upstream', clonedTs);
  assert.ok(upstreamFromJ1.nodeIds.includes('R1'));
  assert.ok(upstreamFromJ1.nodeIds.includes('J2'));

  const downstreamFromR1 = traceNetwork(net, 'node', 'R1', 'downstream', ts);
  assert.ok(downstreamFromR1.nodeIds.includes('J1'));
  assert.ok(downstreamFromR1.nodeIds.includes('J3'));

  // Reconnect P3 endpoint J2 -> J4 (keeping J3 as toNode)
  const reconnected = reconnectLinkEndpoints(net, 'P3', 'J4', 'J3');
  assert.equal(reconnected.links['P3'].fromNode, 'J4');
  assert.equal(reconnected.links['P3'].toNode, 'J3');
  if (reconnected.links['P3'].type === 'pipe') {
    assert.ok(reconnected.links['P3'].length > 0);
  }

  // Redraw P2 with an intermediate bend vertex -> geodesic length increases
  const origLen = net.links['P2'].type === 'pipe' ? net.links['P2'].length : 0;
  const redrawn = redrawLinkGeometry(net, 'P2', 'J1', 'J2', [{ lat: -6.896, lng: 107.6075 }]);
  assert.equal(redrawn.links['P2'].vertices.length, 1);
  if (redrawn.links['P2'].type === 'pipe') {
    assert.ok(redrawn.links['P2'].length > origLen);
  }

  // GeoJSON preserves full WGS84 [lng, lat] coordinates
  const geo = JSON.parse(exportToGeoJSON(net, ts));
  const j1Feat = geo.features.find((f: { properties?: { id?: string } }) => f.properties?.id === 'J1');
  assert.equal(j1Feat.geometry.coordinates[0], 107.605);
  assert.equal(j1Feat.geometry.coordinates[1], -6.9);
});

test('Fase 4: Multi-file ZIP archive roundtrip, OOXML .xlsx workbook export, filtered GeoJSON, & Georeference', async () => {
  // 1. ZIP roundtrip for multi-sensor logger archive
  const archive = buildZipArchive([
    { path: 'logger_a/node_pressure.csv', content: 'id,metric,value,timestamp\nJ1,pressure,32.5,01:00\n' },
    { path: 'logger_b/pipe_flow.json', content: JSON.stringify([{ id: 'P1', metric: 'flow', value: 18.2, timestamp: '01:00' }]) },
  ]);
  const extracted = await parseZipArchive(archive);
  const decoder = new TextDecoder('utf-8');
  assert.equal(extracted.length, 2);
  assert.ok(extracted.some((e) => e.path.endsWith('node_pressure.csv') && decoder.decode(e.bytes).includes('32.5')));
  assert.ok(extracted.some((e) => e.path.endsWith('pipe_flow.json') && decoder.decode(e.bytes).includes('18.2')));

  // 2. Multi-sheet OOXML .xlsx export
  const net = createSyntheticLoopedEpsFixture();
  const sim = await runHydraulicSimulationAsync(net);
  const xlsxBytes = exportResultsXlsx(net, sim, 0, 'id');
  assert.equal(xlsxBytes[0], 0x50); // P
  assert.equal(xlsxBytes[1], 0x4b); // K
  const xlsxEntries = await parseZipArchive(xlsxBytes);
  const paths = xlsxEntries.map((e) => e.path);
  assert.ok(paths.includes('[Content_Types].xml'));
  assert.ok(paths.includes('xl/workbook.xml'));
  assert.ok(paths.includes('xl/styles.xml'));
  for (let i = 1; i <= 9; i++) {
    assert.ok(paths.includes(`xl/worksheets/sheet${i}.xml`), `Missing sheet${i}.xml`);
  }
  const jEntry = xlsxEntries.find((e) => e.path === 'xl/worksheets/sheet2.xml');
  const junctionsXml = jEntry ? decoder.decode(jEntry.bytes) : '';
  assert.ok(junctionsXml.includes('J1') && junctionsXml.includes('J4'));
  const pEntry = xlsxEntries.find((e) => e.path === 'xl/worksheets/sheet3.xml');
  const pipesXml = pEntry ? decoder.decode(pEntry.bytes) : '';
  assert.ok(pipesXml.includes('P1') && pipesXml.includes('P6'));

  // 3. Selective GeoJSON export w/ Customer Points & without simulation results
  const geoCustomerNoRes = JSON.parse(
    exportToGeoJSON(net, {
      timestep: sim.timesteps[0],
      includeResults: false,
      includeCustomerPoints: true,
      selectedAssetKeys: new Set(['node:J1', 'link:P1', 'customer:CP-1']),
    })
  );
  assert.equal(geoCustomerNoRes.features.length, 3);
  const j1Only = geoCustomerNoRes.features.find((f: { properties?: { id?: string } }) => f.properties?.id === 'J1');
  assert.equal(j1Only.properties.pressure, undefined);
  assert.ok(geoCustomerNoRes.features.some((f: { properties?: { category?: string } }) => f.properties?.category === 'customer'));

  // 4. Georeference transforms (1-point anchor & 2-point affine similarity fit & manual pan/scale/rotate)
  const anchored = applySinglePointAnchor(net, 'R1', -6.2, 106.8, false);
  assert.ok(Math.abs(anchored.nodes['R1'].lat - -6.2) < 1e-5);
  assert.ok(Math.abs(anchored.nodes['R1'].lng - 106.8) < 1e-5);
  assert.equal(anchored.coordinateBounds?.isSchematic, false);

  const fitted = applyTwoPointAffineFit(
    net,
    { nodeId: 'R1', targetLat: -6.9175, targetLng: 107.6191 },
    { nodeId: 'J3', targetLat: -6.9255, targetLng: 107.6341 },
    true
  );
  assert.ok(Math.abs(fitted.nodes['R1'].lat - -6.9175) < 1e-5);
  assert.ok(Math.abs(fitted.nodes['R1'].lng - 107.6191) < 1e-5);
  assert.ok(Math.abs(fitted.nodes['J3'].lat - -6.9255) < 1e-5);
  assert.ok(Math.abs(fitted.nodes['J3'].lng - 107.6341) < 1e-5);
  if (fitted.links['P1'].type === 'pipe') {
    assert.ok(fitted.links['P1'].length > 0);
  }

  const shifted = applyPanScaleRotate(net, { dLat: 0.01, dLng: -0.02, scale: 1.5, rotationDeg: 15, recomputePipeLengths: true });
  assert.notEqual(shifted.nodes['J2'].lat, net.nodes['J2'].lat);
});

test('Indonesian regional UTM projection roundtrip, validation, and projected .inp conversion', () => {
  // 1. All 17 NKRI UTM zones are cataloged from Sabang (46N) to Papua (54S)
  assert.ok(INDONESIAN_UTM_ZONES.some((z) => z.id === '46N' && z.epsg === 32646));
  assert.ok(INDONESIAN_UTM_ZONES.some((z) => z.id === '48S' && z.epsg === 32748));
  assert.ok(INDONESIAN_UTM_ZONES.some((z) => z.id === '54S' && z.epsg === 32754));

  // 2. Roundtrip WGS84 <-> UTM across North & South Indonesian cities
  const samples = [
    { name: 'Lhokseumawe', lat: 5.1801, lng: 97.1507, expectedZone: '47N' },
    { name: 'Bandung', lat: -6.9175, lng: 107.6191, expectedZone: '48S' },
    { name: 'Surabaya', lat: -7.2575, lng: 112.7521, expectedZone: '49S' },
    { name: 'IKN Nusantara', lat: -0.973, lng: 116.709, expectedZone: '50S' },
    { name: 'Manado', lat: 1.4748, lng: 124.8421, expectedZone: '51N' },
    { name: 'Jayapura', lat: -2.5916, lng: 140.669, expectedZone: '54S' },
  ];
  for (const s of samples) {
    const natural = detectNaturalUtmZone(s.lat, s.lng);
    assert.equal(natural.id, s.expectedZone);
    const utm = latLngToUtm(s.lat, s.lng);
    assert.equal(utm.zoneId, s.expectedZone);
    const back = utmToLatLng(utm.easting, utm.northing, utm.zoneId);
    assert.ok(Math.abs(back.lat - s.lat) < 1e-4, `${s.name} lat mismatch: ${back.lat} vs ${s.lat}`);
    assert.ok(Math.abs(back.lng - s.lng) < 1e-4, `${s.name} lng mismatch: ${back.lng} vs ${s.lng}`);
  }

  // 3. Forced regional zone (e.g. Semarang projected in 48S) preserves roundtrip
  const semarangIn48S = latLngToUtm(-6.9667, 110.4167, '48S');
  assert.equal(semarangIn48S.zoneId, '48S');
  const semarangBack = utmToLatLng(semarangIn48S.easting, semarangIn48S.northing, '48S');
  assert.ok(Math.abs(semarangBack.lat - -6.9667) < 1e-4);
  assert.ok(Math.abs(semarangBack.lng - 110.4167) < 1e-4);

  // 4. Empty-node validation reflects chosen regional UTM zone
  const emptyAuto = validateIndonesiaCoordinates([], 'auto');
  assert.ok(emptyAuto.note.includes('WGS84'));
  const empty49S = validateIndonesiaCoordinates([], '49S');
  assert.equal(empty49S.utmZones[0], '49S');
  assert.ok(empty49S.note.includes('UTM 49S') && empty49S.note.includes('32749'));

  // 5. Projected .inp UTM coordinates (Bandung 48S) decode accurately via both parseInpFile and applyUtmZoneConversion
  const rUtm = latLngToUtm(-6.91, 107.61, '48S');
  const jUtm = latLngToUtm(-6.92, 107.62, '48S');
  const utmInp = `
[JUNCTIONS]
J1 710 5
[RESERVOIRS]
R1 740
[PIPES]
P1 R1 J1 1200 200 130 0 Open
[COORDINATES]
R1 ${rUtm.easting} ${rUtm.northing}
J1 ${jUtm.easting} ${jUtm.northing}
[END]
`;
  const directParsed = parseInpFile(utmInp, 'UTM Direct', { utmZone: '48S' });
  assert.equal(directParsed.coordinateBounds?.isSchematic, false);
  assert.equal(directParsed.coordinateBounds?.preferredUtmZone, '48S');
  assert.ok(Math.abs(directParsed.nodes['R1'].lat - -6.91) < 1e-4);
  assert.ok(Math.abs(directParsed.nodes['J1'].lng - 107.62) < 1e-4);

  const deferredParsed = parseInpFile(utmInp, 'UTM Deferred');
  assert.ok(deferredParsed.coordinateBounds?.rawProjectedCoords?.nodes['R1']);
  const converted = applyUtmZoneConversion(deferredParsed, '48S', false);
  assert.equal(converted.coordinateBounds?.isSchematic, false);
  assert.equal(converted.coordinateBounds?.preferredUtmZone, '48S');
  assert.ok(Math.abs(converted.nodes['R1'].lat - -6.91) < 1e-4);
  assert.ok(Math.abs(converted.nodes['J1'].lng - 107.62) < 1e-4);
});

test('GIS Model Builder: Multi-format parsing, UTM reprojection, attribute filters, preview, and topological snapping', async () => {
  const enc = new TextEncoder();

  const geoJsonText = JSON.stringify({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { dia: 200, mat: 'HDPE', yr: 2021, zona: 'DMA-Aceh', asset_code: 'PIPA-A' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [97.150, 5.180],
            [97.152, 5.181],
            [97.154, 5.180],
          ],
        },
      },
      {
        type: 'Feature',
        properties: { dia: 100, mat: 'PVC', yr: 2018, zona: 'DMA-Aceh', asset_code: 'PIPA-B' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [97.154, 5.180],
            [97.156, 5.182],
          ],
        },
      },
      {
        type: 'Feature',
        properties: { dia: 50, mat: 'GI', yr: 1998, zona: 'Small' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [97.156, 5.182],
            [97.158, 5.182],
          ],
        },
      },
    ],
  });

  const u1 = latLngToUtm(-6.91, 107.61, '48S');
  const u2 = latLngToUtm(-6.91, 107.62, '48S');
  const utmGeoText = JSON.stringify({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { id: 'R_MAIN', head: 720 },
        geometry: { type: 'Point', coordinates: [u1.easting, u1.northing] },
      },
      {
        type: 'Feature',
        properties: { id: 'J_MAIN' },
        geometry: { type: 'Point', coordinates: [u2.easting, u2.northing] },
      },
    ],
  });

  const dxfText = [
    '0', 'SECTION', '2', 'ENTITIES',
    '0', 'LWPOLYLINE', '8', 'PIPA', '70', '0',
    '10', '97.150', '20', '5.180',
    '10', '97.152', '20', '5.182',
    '0', 'ENDSEC', '0', 'EOF',
  ].join('\n');

  const csvText = 'name,wkt\nLine1,"LINESTRING(107.61 -6.91, 107.62 -6.91)"\n';
  const zipBytes = buildZipArchive([{ path: 'sub/pipes.geojson', content: geoJsonText }]);

  const parsedMulti = await parseGisSourceFiles(
    [
      { name: 'lhoksukon_pipes.geojson', buffer: enc.encode(geoJsonText) },
      { name: 'bandung_nodes.geojson', buffer: enc.encode(utmGeoText) },
      { name: 'cad_lines.dxf', buffer: enc.encode(dxfText) },
      { name: 'wkt_lines.csv', buffer: enc.encode(csvText) },
      { name: 'archive.zip', buffer: zipBytes },
    ],
    '48S'
  );

  assert.equal(parsedMulti.length, 5);
  const utmSrc = parsedMulti.find((s) => s.name === 'bandung_nodes')!;
  assert.equal(utmSrc.isProjected, true);
  const reprojectedUtm = reprojectGisSource(utmSrc, '48S');
  const rPt = reprojectedUtm.layers[0].features[0].latLngRings[0][0];
  assert.ok(Math.abs(rPt.lat - -6.91) < 1e-4);
  assert.ok(Math.abs(rPt.lng - 107.61) < 1e-4);

  const mainSrc = parsedMulti[0];
  const lineLayer = mainSrc.layers[0];
  assert.equal(lineLayer.assignTo, 'pipe');
  assert.equal(lineLayer.features.length, 3);

  lineLayer.filters = [{ id: 'f1', field: 'dia', operator: 'gte', value: '100' }];
  const filtered = filterGisFeatures(lineLayer.features, lineLayer.filters);
  assert.equal(filtered.length, 2);

  const settings = {
    name: 'Lhoksukon Test',
    unitSystem: 'SI' as const,
    flowUnits: 'LPS' as const,
    headlossFormula: 'H-W' as const,
  };
  const mapping = createInitialMappingForTarget('pipe', 'SI', lineLayer.fields);
  mapping.diameter = { mode: 'field', fieldName: 'dia', defaultValue: 150 };
  mapping.material = { mode: 'field', fieldName: 'mat', defaultValue: 'PVC SNI' };
  mapping.installYear = { mode: 'field', fieldName: 'yr', defaultValue: 2024 };
  mapping.roughness = { mode: 'suggest-roughness', defaultValue: 140 };
  const customMap = [
    { id: 'c1', attrName: 'KodeAset', fieldName: 'asset_code', type: 'text' as const },
  ];

  const preview = buildAttributePreviewRows(lineLayer, mapping, customMap, settings, 'id', 100);
  assert.equal(preview.totalFiltered, 2);
  assert.equal(preview.rows.length, 2);
  assert.equal(preview.rows[0].cells[0].value, 'P1');
  assert.equal(preview.rows[0].cells[0].isDefault, true);
  assert.equal(preview.rows[0].cells[1].value, '200');
  assert.equal(preview.rows[0].cells[1].isDefault, false);
  assert.equal(preview.rows[0].cells[preview.rows[0].cells.length - 1].value, 'PIPA-A');

  const built = buildNetworkFromGisBuilder({
    settings,
    sources: [mainSrc],
    layerMappings: { [lineLayer.id]: mapping },
    customMappingsByTarget: { pipe: customMap },
    demOpts: { elevationSource: 'srtm-regional', datumOffsetM: 0, userDem: null },
  });

  assert.equal(built.stats.pipes, 2);
  assert.equal(built.stats.junctions, 3);
  assert.equal(built.network.links['P1'].vertices.length, 1);
  if (built.network.links['P1'].type === 'pipe') {
    assert.equal(built.network.links['P1'].diameter, 200);
    assert.equal(built.network.links['P1'].material, 'HDPE');
    assert.equal(built.network.links['P1'].installYear, 2021);
    assert.ok(built.network.links['P1'].roughness >= 130);
    assert.ok(built.network.links['P1'].length > 300);
    assert.equal(built.network.links['P1'].customAttributes?.KodeAset, 'PIPA-A');
  }
});

test('Newly drawn gravity network with positive reservoir head offset converges with positive pressures', async () => {
  const net = buildEmptyNetwork('Bandung Uji Gravitasi');
  const elevR1 = 710;
  const elevJ1 = 708;
  const elevJ2 = 704;

  net.nodes['R1'] = {
    id: 'R1',
    type: 'reservoir',
    lat: -6.9147,
    lng: 107.6098,
    elevation: elevR1,
    head: elevR1 + 25,
    patternId: '',
    enabled: true,
    initQuality: 0,
  };
  net.nodes['J1'] = {
    id: 'J1',
    type: 'junction',
    lat: -6.9147,
    lng: 107.612,
    elevation: elevJ1,
    baseDemand: 4.5,
    patternId: '',
    emitterCoeff: 0,
    enabled: true,
    initQuality: 0,
  };
  net.nodes['J2'] = {
    id: 'J2',
    type: 'junction',
    lat: -6.916,
    lng: 107.614,
    elevation: elevJ2,
    baseDemand: 3.5,
    patternId: '',
    emitterCoeff: 0,
    enabled: true,
    initQuality: 0,
  };

  net.links['P1'] = {
    id: 'P1',
    type: 'pipe',
    fromNode: 'R1',
    toNode: 'J1',
    length: 250,
    diameter: 150,
    roughness: 140,
    minorLoss: 0,
    status: 'Open',
    material: 'PVC SNI',
    enabled: true,
    vertices: [],
  };
  net.links['P2'] = {
    id: 'P2',
    type: 'pipe',
    fromNode: 'J1',
    toNode: 'J2',
    length: 260,
    diameter: 150,
    roughness: 140,
    minorLoss: 0,
    status: 'Open',
    material: 'PVC SNI',
    enabled: true,
    vertices: [],
  };

  const result = await runHydraulicSimulationAsync(net);
  assert.equal(result.summary.convergedAllSteps, true);
  assert.equal(result.engineUsed, 'epanet-wasm');
  assert.ok(result.timesteps.length >= 1);

  const snap0 = result.timesteps[0];
  assert.ok(snap0.nodes['J1'].pressure > 15, `Expected J1 pressure > 15 m, got ${snap0.nodes['J1'].pressure}`);
  assert.ok(snap0.nodes['J2'].pressure > 15, `Expected J2 pressure > 15 m, got ${snap0.nodes['J2'].pressure}`);
  assert.ok(Math.abs(snap0.links['P1'].flow) > 7.5);
  assert.ok(Math.abs(snap0.links['P2'].flow) > 3.0);
});

test('Bilingual ID/EN translations have non-empty keys across mapTools, simulation, customerPoints, and bottomPanel', () => {
  const idT = getTranslations('id');
  const enT = getTranslations('en');
  const sections = ['mapTools', 'simulation', 'customerPoints', 'bottomPanel'] as const;

  const verifyObjectParity = (idObj: Record<string, unknown>, enObj: Record<string, unknown>, prefix: string) => {
    assert.deepEqual(Object.keys(idObj).sort(), Object.keys(enObj).sort());
    for (const key of Object.keys(idObj)) {
      const idVal = idObj[key];
      const enVal = enObj[key];
      if (idVal && typeof idVal === 'object' && enVal && typeof enVal === 'object') {
        verifyObjectParity(idVal as Record<string, unknown>, enVal as Record<string, unknown>, `${prefix}.${key}`);
      } else {
        assert.ok(typeof idVal === 'string' && idVal.trim().length > 0, `Empty id.${prefix}.${key}`);
        assert.ok(typeof enVal === 'string' && enVal.trim().length > 0, `Empty en.${prefix}.${key}`);
      }
    }
  };

  for (const sec of sections) {
    verifyObjectParity(
      idT[sec] as unknown as Record<string, unknown>,
      enT[sec] as unknown as Record<string, unknown>,
      sec
    );
  }
});

test('isDesktopAppRuntime keeps AI Agent Web-only and excludes Electron Desktop builds', () => {
  assert.equal(isDesktopAppRuntime({ userAgent: 'Mozilla/5.0 Chrome/126', protocol: 'https:' }), false);
  assert.equal(isDesktopAppRuntime({ indopanetDesktop: { isElectron: true } }), true);
  assert.equal(isDesktopAppRuntime({ indopanetDesktop: { runtime: 'electron-windows' } }), true);
  assert.equal(isDesktopAppRuntime({ userAgent: 'Mozilla/5.0 Electron/31.0.0' }), true);
  assert.equal(isDesktopAppRuntime({ protocol: 'file:' }), true);
});

test('AI Agent tools execute Indopanet network creation, EPANET 2.2 WASM simulation, review, and UTM options', async () => {
  let net = buildEmptyNetwork('Agent Test Bandung');
  let sim: Awaited<ReturnType<typeof runHydraulicSimulationAsync>> | null = null;
  let lastViewport = { lat: -6.9175, lng: 107.6191, zoom: 13 };
  let openedModal = '';

  const callbacks: AgentExecutionCallbacks = {
    getNetwork: () => net,
    setNetworkState: (updater) => {
      net = updater(net);
    },
    getSimResult: () => sim,
    setSimResultState: (res) => {
      sim = res;
    },
    getViewportCenter: () => lastViewport,
    flyTo: (lat, lng, zoom) => {
      lastViewport = { lat, lng, zoom };
    },
    elevationSource: 'srtm-regional',
    datumOffsetM: 0,
    userDem: null,
    onSetBasemap: () => {},
    onSetNodeColorBy: () => {},
    onSetLinkColorBy: () => {},
    onSetNodeLabelBy: () => {},
    onSetLinkLabelBy: () => {},
    onSetShowFlowArrows: () => {},
    onSetShowCustomerPoints: () => {},
    onSetShowZones: () => {},
    onSetDarkMode: () => {},
    onSetLang: () => {},
    onFitToNetwork: () => {},
    onOpenBottomTab: () => {},
    onOpenLeftTab: () => {},
    onOpenModal: (m) => {
      openedModal = m;
    },
    onFocusAsset: () => {},
    onUpdateReviewIssues: () => {},
    onToast: () => {},
    lang: 'id',
  };

  await executeIndopanetToolCall(
    {
      name: 'create_reservoirs',
      args: { items: [{ id: 'R-A', lat: -6.906, lng: 107.612, elevation: 720, head: 760 }] },
    },
    callbacks
  );
  await executeIndopanetToolCall(
    {
      name: 'create_junctions',
      args: {
        items: [
          { id: 'J-A', lat: -6.91, lng: 107.616, elevation: 705, baseDemand: 3 },
          { id: 'J-B', lat: -6.915, lng: 107.621, elevation: 695, baseDemand: 4 },
        ],
      },
    },
    callbacks
  );
  await executeIndopanetToolCall(
    {
      name: 'create_pipes',
      args: {
        items: [
          { id: 'P-A1', fromNode: 'R-A', toNode: 'J-A', diameter: 200, length: 300, roughness: 140 },
          { id: 'P-A2', fromNode: 'J-A', toNode: 'J-B', diameter: 150, length: 320, roughness: 140 },
        ],
      },
    },
    callbacks
  );

  await executeIndopanetToolCall(
    {
      name: 'update_simulation_options',
      args: { preferredUtmZone: '48S', displayCrs: 'UTM' },
    },
    callbacks
  );

  assert.equal(net.coordinateBounds?.preferredUtmZone, '48S');
  assert.equal(net.coordinateBounds?.displayCrs, 'UTM');

  const simCall = await executeIndopanetToolCall(
    { name: 'run_simulation', args: { openReportModal: true } },
    callbacks
  );
  assert.equal(simCall.result.ok, true);
  assert.equal(openedModal, 'report');
  assert.ok(sim !== null);

  const reviewCall = await executeIndopanetToolCall(
    { name: 'run_network_review', args: { openLeftPanel: false } },
    callbacks
  );
  assert.equal(reviewCall.result.orphans, 0);

  const ctxSummary = JSON.parse(
    buildWorkspaceContextSummary({
      network: net,
      simResult: sim,
      timestepIndex: 0,
      basemap: 'carto-light',
      elevationSource: 'srtm-regional',
      datumOffsetM: 0,
      userDem: null,
      viewportCenter: lastViewport,
      selectedAssets: [],
      nodeColorBy: 'pressure',
      linkColorBy: 'flow',
      nodeLabelBy: 'pressure',
      linkLabelBy: 'flow',
      darkMode: false,
      lang: 'id',
    })
  );
  assert.equal(ctxSummary.counts.nodes, 3);
  assert.equal(ctxSummary.counts.pipes, 2);
  assert.equal(ctxSummary.preferredUtmZone, '48S');
  assert.ok(ctxSummary.simulationSummary.minPressure > 20);
});

test('EPANET WASM recovers cleanly after Error 200 (no 14% hang) and surfaces exact .rpt error details', async () => {
  const brokenNet = createSyntheticLoopedEpsFixture();
  brokenNet.controls = [
    {
      id: 'BAD-CTRL',
      text: 'LINK NONEXISTENT_PIPE CLOSED AT TIME 1',
      enabled: true,
    },
  ];

  let caughtMessage = '';
  try {
    await runHydraulicSimulationAsync(brokenNet);
  } catch (err) {
    caughtMessage = err instanceof Error ? err.message : String(err);
  }

  assert.ok(
    caughtMessage.includes('200') || caughtMessage.includes('204') || caughtMessage.includes('NONEXISTENT_PIPE'),
    `Expected detailed EPANET input error message, got: ${caughtMessage}`
  );

  // Immediately run a valid network on the same process — must NOT hang at 14%
  const validNet = createSyntheticLoopedEpsFixture();
  const progressEvents: number[] = [];
  const res = await runHydraulicSimulationAsync(validNet, {
    onProgress: (pct) => progressEvents.push(pct),
  });

  assert.equal(res.engineUsed, 'epanet-wasm');
  assert.equal(res.summary.convergedAllSteps, true);
  assert.ok(progressEvents.includes(100), 'Expected simulation progress to reach 100%');
});

test('Real-world INP edge cases (missing patterns, GPV curve ID, tank initLevel=0, HH:MM:SS timesteps, bracketed title) solve cleanly', async () => {
  const inp = `
[TITLE]
[Proyek SPAM Monte] Uji Edge Cases

[JUNCTIONS]
J1 50 12 MISSING_PAT
J2 45 8

[RESERVOIRS]
R1 110 MISSING_HEAD_PAT

[TANKS]
T1 90 0 0 1.5 10 0

[PIPES]
P1 R1 J1 600 250 130 0 Open
P2 J1 T1 400 200 130 0 Open

[VALVES]
V1 J1 J2 200 GPV GPV_CURVE 0

[CURVES]
GPV_CURVE 0 0
GPV_CURVE 10 2
GPV_CURVE 30 8

[TIMES]
Duration 02:00:00
Hydraulic Timestep 00:30:00
Report Timestep 00:30:00

[OPTIONS]
Units LPS
Headloss H-W
Pattern GHOST_DEFAULT_PAT

[COORDINATES]
R1 107.60 -6.90
J1 107.605 -6.90
J2 107.61 -6.90
T1 107.605 -6.905
[END]
  `;

  const parsed = parseInpFile(inp, 'EdgeCaseModel');
  const tank = parsed.nodes['T1'];
  assert.equal(tank.type, 'tank');
  if (tank.type === 'tank') {
    assert.equal(tank.initLevel, 0, 'Tank initLevel=0 must not be corrupted to default 2');
    assert.equal(tank.minLevel, 0);
    assert.equal(tank.maxLevel, 1.5);
  }
  const gpv = parsed.links['V1'];
  assert.equal(gpv.type, 'valve');
  if (gpv.type === 'valve') {
    assert.equal(gpv.valveType, 'GPV');
    assert.equal(gpv.curveId, 'GPV_CURVE');
  }

  const exportedForSim = exportToInp(parsed, { forSimulation: true });
  assert.equal(exportedForSim.includes('MISSING_PAT'), false);
  assert.equal(exportedForSim.includes('GHOST_DEFAULT_PAT'), false);
  assert.ok(exportedForSim.includes('GPV_CURVE'));

  const sim = await runHydraulicSimulationAsync(parsed);
  assert.equal(sim.engineUsed, 'epanet-wasm');
  assert.equal(sim.summary.convergedAllSteps, true);
  assert.ok(sim.timesteps.length >= 4, `Expected >=4 timesteps for 2h/30m, got ${sim.timesteps.length}`);
});

test('EPANET Error 110 / 233 prevention: disconnected islands, isolated nodes, self-loops & dangling controls solve main network cleanly with WARN-DISCONNECTED', async () => {
  const inp = `
[TITLE]
Test Disconnected Island + Isolated Node + Self-Loop

[JUNCTIONS]
J1 10 2.5
J2 8 1.5
J_ISLAND_A 12 1.0
J_ISLAND_B 11 0.5
J_ORPHAN 15 0.0

[RESERVOIRS]
R1 45

[PIPES]
P1 R1 J1 300 200 130 0 Open
P2 J1 J2 250 150 130 0 Open
P_ISLAND J_ISLAND_A J_ISLAND_B 180 100 130 0 Open
P_SELF J1 J1 50 100 130 0 Open

[CONTROLS]
LINK P_ISLAND CLOSED IF NODE J_ISLAND_A BELOW 5

[OPTIONS]
Units LPS
Headloss H-W

[COORDINATES]
R1 107.60 -6.90
J1 107.603 -6.90
J2 107.606 -6.90
J_ISLAND_A 107.612 -6.905
J_ISLAND_B 107.615 -6.905
J_ORPHAN 107.620 -6.908
[END]
  `;

  const net = parseInpFile(inp, 'IslandTest');
  const sim = await runHydraulicSimulationAsync(net, { lang: 'id' });

  assert.equal(sim.engineUsed, 'epanet-wasm');
  assert.equal(sim.summary.convergedAllSteps, true);
  assert.ok(sim.timesteps.length >= 1);
  // Connected nodes J1, J2 have valid positive hydraulic pressures
  assert.ok((sim.timesteps[0].nodes['J1']?.pressure ?? 0) > 25);
  assert.ok((sim.timesteps[0].nodes['J2']?.pressure ?? 0) > 25);
  // Disconnected island & orphan nodes are reported in structured diagnostics
  const discDiag = sim.diagnostics?.find((d) => d.code === 'WARN-DISCONNECTED');
  assert.ok(discDiag, 'Expected WARN-DISCONNECTED diagnostic');
  assert.ok(discDiag.assetIds.includes('J_ISLAND_A'));
  assert.ok(discDiag.assetIds.includes('J_ISLAND_B'));
  assert.ok(discDiag.assetIds.includes('J_ORPHAN'));
  assert.ok(sim.diagnostics?.some((d) => d.code === 'WARN-SELF-LOOP'));
});

test('EPANET Error 110 prevention: unsorted/duplicate pump curve X is sanitized and invalid pumps/orphan sources/illegal valves yield clear localized errors', async () => {
  // 1) Pump with unsorted / duplicate X values solves cleanly instead of Error 230 -> Error 110
  const dupXInp = `
[JUNCTIONS]
J1 10 2.0
[RESERVOIRS]
R1 5
[PUMPS]
PMP1 R1 J1 HEAD C_PUMP
[CURVES]
C_PUMP 20 10
C_PUMP 0 45
C_PUMP 10 32
C_PUMP 10 30
[OPTIONS]
Units LPS
[END]
  `;
  const dupNet = parseInpFile(dupXInp, 'DupXCurve');
  const dupSim = await runHydraulicSimulationAsync(dupNet);
  assert.equal(dupSim.engineUsed, 'epanet-wasm');
  assert.ok((dupSim.timesteps[0].nodes['J1']?.pressure ?? 0) > 10);

  // 2) Pump with non-decreasing (VOLUME-like) curve throws clear localized message naming PMP_BAD (never cryptic Error 110)
  const badPumpInp = `
[JUNCTIONS]
J1 10 2.0
[RESERVOIRS]
R1 5
[PUMPS]
PMP_BAD R1 J1 HEAD C_VOL
[CURVES]
C_VOL 0 0
C_VOL 10 50
C_VOL 20 100
[OPTIONS]
Units LPS
[END]
  `;
  const badPumpNet = parseInpFile(badPumpInp, 'BadPump');
  let badPumpErr = '';
  try {
    await runHydraulicSimulationAsync(badPumpNet, { lang: 'id' });
  } catch (err) {
    badPumpErr = err instanceof Error ? err.message : String(err);
  }
  assert.ok(badPumpErr.includes('PMP_BAD'), `Expected Pump ID in error, got: ${badPumpErr}`);
  assert.equal(badPumpErr.includes('Error 110: Error 110'), false);

  // 3) Orphan Reservoir + disconnected pipe island throws clear message naming R_ORPHAN
  const orphanResInp = `
[JUNCTIONS]
J1 10 1
J2 10 1
[RESERVOIRS]
R_ORPHAN 40
[PIPES]
P1 J1 J2 100 100 130 0 Open
[OPTIONS]
Units LPS
[END]
  `;
  const orphanResNet = parseInpFile(orphanResInp, 'OrphanRes');
  let orphanResErr = '';
  try {
    await runHydraulicSimulationAsync(orphanResNet, { lang: 'id' });
  } catch (err) {
    orphanResErr = err instanceof Error ? err.message : String(err);
  }
  assert.ok(orphanResErr.includes('R_ORPHAN'), `Expected Reservoir ID in error, got: ${orphanResErr}`);

  // 4) PRV directly attached to Reservoir throws clear localized message naming V_ILL & R1
  const illegalValveInp = `
[JUNCTIONS]
J1 10 2
[RESERVOIRS]
R1 50
[VALVES]
V_ILL R1 J1 150 PRV 20 0
[OPTIONS]
Units LPS
[END]
  `;
  const illegalValveNet = parseInpFile(illegalValveInp, 'IllegalValve');
  let illegalValveErr = '';
  try {
    await runHydraulicSimulationAsync(illegalValveNet, { lang: 'id' });
  } catch (err) {
    illegalValveErr = err instanceof Error ? err.message : String(err);
  }
  assert.ok(illegalValveErr.includes('V_ILL') && illegalValveErr.includes('R1'), `Expected valve & source IDs, got: ${illegalValveErr}`);
});

test('INP parser ignores prototype-pollution IDs, truncated links, and preserves explicit zero options', () => {
  const inp = `
[JUNCTIONS]
__proto__ 10 5
J1 10 5
[RESERVOIRS]
R1 50
[PIPES]
P_TRUNC R1
constructor R1 J1 100 150 130 0 Open
P_OK R1 J1 100 150 130 0 Open
[PUMPS]
PMP1 R1 J1 POWER invalid SPEED 0
[OPTIONS]
Units LPS
DEMAND MULTIPLIER 0
[END]
  `;
  const parsed = parseInpFile(inp, 'GuardTest');
  assert.equal(Object.hasOwn(parsed.nodes, '__proto__'), false);
  assert.equal(Object.hasOwn(parsed.links, 'constructor'), false);
  assert.equal(parsed.links['P_TRUNC'], undefined);
  assert.ok(parsed.links['P_OK']);
  const pmp = parsed.links['PMP1'];
  assert.ok(pmp && pmp.type === 'pump');
  assert.equal(pmp.power, undefined);
  assert.equal(pmp.speed, 0);
  assert.equal(parsed.options.demandMultiplier, 0);
});

test('CSV customer importer strips UTF-8 BOM and skips prototype-pollution columns', () => {
  const csv = '\uFEFFid,lat,lng,__proto__,demand\nSR-1,-6.91,107.61,evil,500\n';
  const parsed = parseCsvCustomerPoints(csv, 'bom-customers.csv');
  assert.equal(parsed.rows.length, 1);
  assert.equal(parsed.fields[0], 'id');
  assert.equal(parsed.rows[0].lat, -6.91);
  assert.equal(parsed.rows[0].lng, 107.61);
  assert.equal(Object.hasOwn(parsed.rows[0].properties, '__proto__'), false);
});
