import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEmptyNetwork } from './pipeLibraryPresets';
import {
  buildReportAssetLookup,
  extractMatchedAssetIds,
  tokenizeReportLine,
} from './reportTokenizer';
import { exportToInp } from './inpExporter';
import { runEpanetWasmCore } from './epanetRunnerCore';

function makeSampleNetwork() {
  const net = buildEmptyNetwork('Tokenizer Test');
  net.nodes['R-1'] = { id: 'R-1', type: 'reservoir', lat: -6.2, lng: 106.8, elevation: 50, head: 55 };
  net.nodes['J1'] = { id: 'J1', type: 'junction', lat: -6.21, lng: 106.81, elevation: 20, baseDemand: 2 };
  net.nodes['T-1'] = {
    id: 'T-1',
    type: 'tank',
    lat: -6.22,
    lng: 106.82,
    elevation: 40,
    initLevel: 3,
    minLevel: 0.5,
    maxLevel: 5.5,
    diameter: 10,
    minVolume: 0,
  };
  net.nodes['1'] = { id: '1', type: 'junction', lat: -6.23, lng: 106.83, elevation: 18, baseDemand: 1 };
  net.links['P-1'] = {
    id: 'P-1',
    type: 'pipe',
    fromNode: 'R-1',
    toNode: 'J1',
    vertices: [],
    length: 300,
    diameter: 150,
    roughness: 140,
    minorLoss: 0,
    status: 'Open',
  };
  return net;
}

test('tokenizeReportLine turns real asset IDs (P-1, T-1, j1) and sections ([CONTROLS]) into clickable tokens', () => {
  const net = makeSampleNetwork();
  const lookup = buildReportAssetLookup(net);

  const errHeader = tokenizeReportLine('Error 201: syntax error  in [CONTROLS] section:', lookup);
  assert.ok(
    errHeader.some((t) => t.kind === 'section' && t.text === '[CONTROLS]' && t.operationalTab === 'controls'),
    'Should detect [CONTROLS] section link'
  );

  const ctrlLine = tokenizeReportLine('Link P-1 OPEN if T-1 below 2.0', lookup);
  const assets = ctrlLine.filter((t) => t.kind === 'asset');
  assert.equal(assets.length, 2);
  assert.deepEqual(assets[0], { kind: 'asset', text: 'P-1', assetKind: 'link', assetId: 'P-1' });
  assert.deepEqual(assets[1], { kind: 'asset', text: 'T-1', assetKind: 'node', assetId: 'T-1' });

  // Case-insensitive match for lowercase j1 -> node J1
  const lowerLine = tokenizeReportLine('WARNING: Negative pressure at j1.', lookup);
  const j1Tok = lowerLine.find((t) => t.kind === 'asset');
  assert.deepEqual(j1Tok, { kind: 'asset', text: 'j1', assetKind: 'node', assetId: 'J1' });
  // Preserves exact reconstructed line text
  assert.equal(lowerLine.map((t) => t.text).join(''), 'WARNING: Negative pressure at j1.');
});

test('tokenizeReportLine ignores numeric false positives like Page 1 while matching Node 1', () => {
  const net = makeSampleNetwork();
  const lookup = buildReportAssetLookup(net);

  const pageLine = tokenizeReportLine('Page 1                   Wed Dec 16 06:10:25 2026', lookup);
  assert.equal(pageLine.filter((t) => t.kind === 'asset').length, 0, 'Page 1 must not link to Node 1');

  const nodeLine = tokenizeReportLine('WARNING: System disconnected at Node 1 at 0:00:00 hrs.', lookup);
  const matched = nodeLine.filter((t) => t.kind === 'asset');
  assert.equal(matched.length, 1);
  assert.deepEqual(matched[0], { kind: 'asset', text: '1', assetKind: 'node', assetId: '1' });
});

test('extractMatchedAssetIds collects unique assets across multi-line .rpt error blocks', () => {
  const net = makeSampleNetwork();
  const block = `Error 201: syntax error in [CONTROLS] section:\nLink P-1 OPEN if T-1 below 2.0\nNode j1 negative pressure`;
  assert.deepEqual(extractMatchedAssetIds(block, net), ['P-1', 'T-1', 'J1']);
});

test('forSimulation INP emits Page 0 / Nodes ALL / Links ALL and full .rpt includes Node & Link Results', async () => {
  const net = makeSampleNetwork();
  net.links['P-2'] = {
    id: 'P-2',
    type: 'pipe',
    fromNode: 'J1',
    toNode: 'T-1',
    vertices: [],
    length: 250,
    diameter: 150,
    roughness: 140,
    minorLoss: 0,
    status: 'Open',
  };
  const inp = exportToInp(net, { forSimulation: true });
  assert.match(inp, /\[REPORT\][\s\S]*Page\t0/);
  assert.match(inp, /\[REPORT\][\s\S]*Nodes\tALL/);
  assert.match(inp, /\[REPORT\][\s\S]*Links\tALL/);

  const res = await runEpanetWasmCore(net, { lang: 'id', yieldBetweenSteps: false });
  assert.ok(res.reportText.includes('Node Results'), 'Full .rpt should contain Node Results');
  assert.ok(res.reportText.includes('Link Results'), 'Full .rpt should contain Link Results');
  assert.ok(res.reportText.includes('Hydraulic Flow Balance'), 'Full .rpt should contain Flow Balance');
});
