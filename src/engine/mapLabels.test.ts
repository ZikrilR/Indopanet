import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  addMapLabel,
  escapeLabelHtml,
  moveMapLabel,
  removeMapLabel,
  resolveMapLabelCoords,
  updateMapLabel,
} from './mapLabels';
import { exportToInp } from './inpExporter';
import { parseInpFile } from './inpParser';
import { HydraulicNetwork } from './types';

function makeBaseNetwork(): HydraulicNetwork {
  return {
    id: 'net_labels',
    name: 'Uji Label Peta',
    description: 'Pengujian CRUD & round-trip [LABELS]',
    nodes: {
      R1: {
        id: 'R1',
        type: 'reservoir',
        lat: -6.91,
        lng: 107.61,
        elevation: 100,
        head: 120,
      },
      J1: {
        id: 'J1',
        type: 'junction',
        lat: -6.915,
        lng: 107.615,
        elevation: 80,
        baseDemand: 10,
      },
    },
    links: {
      P1: {
        id: 'P1',
        type: 'pipe',
        fromNode: 'R1',
        toNode: 'J1',
        vertices: [],
        length: 500,
        diameter: 200,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
      },
    },
    patterns: {},
    curves: {},
    controls: [],
    mapLabels: [],
    options: {
      flowUnits: 'LPS',
      headlossFormula: 'H-W',
      durationHours: 1,
      hydraulicTimestepHours: 1,
      patternTimestepHours: 1,
      demandMultiplier: 1,
      specificGravity: 1,
      viscosity: 1,
      trials: 40,
      accuracy: 0.001,
      qualityType: 'NONE',
      chemicalName: 'Chlorine',
      defaultBulkCoeff: -0.5,
      defaultWallCoeff: -0.1,
      energyCostPerKwh: 1500,
      pumpEfficiencyDefault: 75,
    },
  };
}

describe('Map Labels [LABELS] pure helpers', () => {
  it('supports add, update, move, remove, and round-trips with .inp', () => {
    let net = makeBaseNetwork();
    net = addMapLabel(net, {
      text: 'Zona Utara\nDMA 1',
      lat: -6.914,
      lng: 107.616,
      anchorNodeId: 'J1',
    });
    assert.equal(net.mapLabels?.length, 1);
    const id = net.mapLabels![0].id;
    assert.equal(net.mapLabels![0].text, 'Zona Utara DMA 1');
    assert.equal(net.mapLabels![0].anchorNodeId, 'J1');

    net = updateMapLabel(net, id, { text: 'DMA Utara Baru' });
    assert.equal(net.mapLabels![0].text, 'DMA Utara Baru');

    net = moveMapLabel(net, id, -6.913, 107.617);
    assert.equal(net.mapLabels![0].lat, -6.913);
    assert.equal(net.mapLabels![0].lng, 107.617);

    const inp = exportToInp(net);
    assert.match(inp, /\[LABELS\]/);
    assert.match(inp, /"DMA Utara Baru"\tJ1/);

    const parsed = parseInpFile(inp);
    assert.equal(parsed.mapLabels?.length, 1);
    assert.equal(parsed.mapLabels![0].text, 'DMA Utara Baru');
    assert.equal(parsed.mapLabels![0].anchorNodeId, 'J1');

    net = removeMapLabel(net, id);
    assert.equal(net.mapLabels?.length, 0);
  });

  it('escapes HTML safely and falls back to anchor coordinates when label coords are NaN', () => {
    assert.equal(
      escapeLabelHtml(`<script>alert("x")</script>`),
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    );
    const net = makeBaseNetwork();
    const resolved = resolveMapLabelCoords(net, {
      id: 'LBL_X',
      text: 'Test',
      lat: Number.NaN,
      lng: Number.NaN,
      anchorNodeId: 'J1',
    });
    assert.ok(resolved);
    assert.ok(Math.abs(resolved.lat - (-6.915 + 0.0004)) < 1e-6);
  });
});
