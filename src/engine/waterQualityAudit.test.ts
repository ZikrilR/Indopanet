import assert from 'node:assert/strict';
import test from 'node:test';
import { HydraulicNetwork, SimulationResult } from './types';
import { createDefaultOptions, parseInpFile } from './inpParser';
import { exportToInp } from './inpExporter';
import {
  computeWaterQualityAudit,
  enableChlorineQualityMode,
  exportWaterQualityAuditCsv,
  removeChemicalBooster,
  updateReactionCoefficients,
  upsertChemicalBooster,
} from './waterQualityAudit';

function makeTestNetwork(): HydraulicNetwork {
  return {
    id: 'wq-test',
    name: 'Jaringan Uji Klorin',
    description: '',
    nodes: {
      'R-1': {
        id: 'R-1',
        type: 'reservoir',
        lat: -6.2,
        lng: 106.8,
        elevation: 50,
        head: 55,
        initQuality: 0.7,
        chemicalSource: { type: 'CONCEN', strength: 0.7 },
        tag: 'IPA',
      },
      'J-1': {
        id: 'J-1',
        type: 'junction',
        lat: -6.201,
        lng: 106.801,
        elevation: 20,
        baseDemand: 5,
        tag: 'Zona-A',
      },
      'J-2': {
        id: 'J-2',
        type: 'junction',
        lat: -6.202,
        lng: 106.802,
        elevation: 20,
        baseDemand: 4,
        tag: 'Zona-A',
      },
      'J-3': {
        id: 'J-3',
        type: 'junction',
        lat: -6.203,
        lng: 106.803,
        elevation: 22,
        baseDemand: 3,
        tag: 'Zona-B',
      },
    },
    links: {
      'P-1': {
        id: 'P-1',
        type: 'pipe',
        fromNode: 'R-1',
        toNode: 'J-1',
        length: 500,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
        vertices: [],
        bulkCoeff: -0.6,
      },
    },
    patterns: {},
    curves: {},
    controls: [],
    options: {
      ...createDefaultOptions(),
      qualityType: 'CHEMICAL',
      chemicalName: 'Chlorine',
      massUnits: 'mg/L',
      defaultBulkCoeff: -0.5,
      defaultWallCoeff: -0.1,
      durationHours: 2,
    },
  };
}

function makeSimResult(series: Record<string, number[]>): SimulationResult {
  const timesteps = [0, 1, 2].map((hr, idx) => {
    const nodes: SimulationResult['timesteps'][number]['nodes'] = {};
    for (const [id, vals] of Object.entries(series)) {
      const q = vals[idx] ?? 0;
      nodes[id] = {
        head: 40,
        pressure: 20,
        demand: id.startsWith('R') ? -12 : 4,
        waterAge: q,
        quality: q,
      };
    }
    return {
      timeHours: hr,
      timeLabel: `${String(hr).padStart(2, '0')}:00`,
      nodes,
      links: {},
      totalDemand: 12,
      totalSupply: 12,
      minPressure: 20,
      maxPressure: 20,
      avgPressure: 20,
      maxVelocity: 0.8,
      totalPumpKw: 0,
      converged: true,
      iterations: 3,
      maxHeadError: 0.001,
    };
  });
  return {
    warnings: [],
    timesteps,
    summary: {
      minPressure: 20,
      minPressureNodeId: 'J-1',
      maxPressure: 20,
      maxPressureNodeId: 'J-1',
      maxVelocity: 0.8,
      maxVelocityLinkId: 'P-1',
      totalDemandPeak: 12,
      totalPumpEnergyKwh: 0,
      dailyEnergyCost: 0,
      negativePressureNodes: [],
      convergedAllSteps: true,
    },
    reportText: '',
    computeTimeMs: 12,
    engineUsed: 'epanet-wasm',
  };
}

test('classifies residual chlorine against Permenkes No. 2/2023 (0.2–0.5 mg/L)', () => {
  const net = makeTestNetwork();
  const sim = makeSimResult({
    'R-1': [0.7, 0.7, 0.7],
    'J-1': [0.62, 0.58, 0.55], // lebih (>0.5)
    'J-2': [0.42, 0.35, 0.28], // aman (0.2-0.5)
    'J-3': [0.24, 0.17, 0.11], // kurang (<0.2)
  });

  const audit = computeWaterQualityAudit(net, sim);
  assert.equal(audit.qualityType, 'CHEMICAL');
  assert.equal(audit.junctionCount, 3);
  assert.equal(audit.compliantCount, 1);
  assert.equal(audit.highCount, 1);
  assert.equal(audit.lowCount, 1);
  assert.equal(audit.boosters.length, 1);
  assert.equal(audit.reactions.pipesWithCustomKb, 1);

  const byId = Object.fromEntries(audit.junctions.map((j) => [j.nodeId, j]));
  assert.equal(byId['J-1'].status, 'lebih');
  assert.equal(byId['J-2'].status, 'aman');
  assert.equal(byId['J-3'].status, 'kurang');
  assert.equal(byId['J-3'].lowSteps, 2);

  // Zone breakdown and booster recommendations
  assert.equal(audit.zoneBreakdown.length, 2);
  const zonaB = audit.zoneBreakdown.find((z) => z.zone === 'Zona-B');
  assert.ok(zonaB);
  assert.equal(zonaB!.lowCount, 1);
  assert.equal(zonaB!.worstNodeId, 'J-3');
  assert.ok(audit.recommendations.some((r) => r.nodeId === 'J-3' && r.suggestedType === 'SETPOINT'));
});

test('booster CRUD, Kb/Kw updates, and .inp [SOURCES] round-trip preserve data', () => {
  let net = makeTestNetwork();
  net = enableChlorineQualityMode({
    ...net,
    nodes: {
      ...net.nodes,
      'R-1': { ...net.nodes['R-1'], chemicalSource: undefined },
    },
    options: { ...net.options, qualityType: 'NONE' },
  }, 0.85);
  assert.equal(net.options.qualityType, 'CHEMICAL');
  assert.equal(net.nodes['R-1'].chemicalSource?.strength, 0.85);

  net = upsertChemicalBooster(net, 'J-3', {
    type: 'SETPOINT',
    strength: 0.55,
  });
  assert.equal(net.nodes['J-3'].chemicalSource?.type, 'SETPOINT');
  assert.equal(net.nodes['J-3'].chemicalSource?.strength, 0.55);

  net = updateReactionCoefficients(net, {
    defaultBulkCoeff: -0.75,
    defaultWallCoeff: -0.25,
  });
  assert.equal(net.options.defaultBulkCoeff, -0.75);
  assert.equal(net.options.defaultWallCoeff, -0.25);

  // Export and re-parse .inp to confirm [SOURCES] and [REACTIONS] round-trip
  const inp = exportToInp(net);
  assert.match(inp, /\[SOURCES\]/);
  assert.match(inp, /J-3\tSETPOINT\t0\.55/);
  assert.match(inp, /Global Bulk\t-0\.75/);

  const reparsed = parseInpFile(inp);
  assert.equal(reparsed.nodes['J-3']?.chemicalSource?.type, 'SETPOINT');
  assert.equal(reparsed.nodes['J-3']?.chemicalSource?.strength, 0.55);
  assert.equal(reparsed.options.defaultBulkCoeff, -0.75);
  assert.equal(reparsed.options.defaultWallCoeff, -0.25);

  net = removeChemicalBooster(net, 'J-3');
  assert.equal(net.nodes['J-3'].chemicalSource, undefined);
});

test('exports CSV with BOM, KPIs, boosters, and zone summary', () => {
  const net = makeTestNetwork();
  const sim = makeSimResult({
    'R-1': [0.7, 0.7, 0.7],
    'J-1': [0.4, 0.35, 0.3],
    'J-2': [0.3, 0.25, 0.2],
    'J-3': [0.22, 0.16, 0.12],
  });
  const audit = computeWaterQualityAudit(net, sim);
  const csv = exportWaterQualityAuditCsv(audit, net.name, 'id');
  assert.ok(csv.startsWith('\uFEFF'));
  assert.match(csv, /Audit Kualitas Air & Sisa Klorin/);
  assert.match(csv, /R-1,reservoir,CONCEN,0\.7/);
  assert.match(csv, /J-3,Zona-B,Kurang/);
  assert.match(csv, /REKAP PER ZONA/);
});

test('handles AGE mode stagnation detection without misclassifying as chlorine', () => {
  const net = {
    ...makeTestNetwork(),
    options: { ...makeTestNetwork().options, qualityType: 'AGE' as const },
  };
  const sim = makeSimResult({
    'R-1': [0, 0, 0],
    'J-1': [6, 12, 18],
    'J-2': [12, 26, 30],
    'J-3': [20, 42, 54],
  });
  const audit = computeWaterQualityAudit(net, sim);
  assert.equal(audit.qualityType, 'AGE');
  assert.equal(audit.recommendations.length, 0);
  assert.equal(audit.maxAgeRiskCount, 1);
  const byId = Object.fromEntries(audit.junctions.map((j) => [j.nodeId, j]));
  assert.equal(byId['J-1'].ageRisk, 'segar');
  assert.equal(byId['J-2'].ageRisk, 'perhatian');
  assert.equal(byId['J-3'].ageRisk, 'stagnan');
});
