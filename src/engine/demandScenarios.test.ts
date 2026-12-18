import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyDemandScenarioToNetwork,
  BUILTIN_ALL_DEMANDS_SCENARIO,
  BUILTIN_BASE_DEMANDS_SCENARIO,
  computeNetworkDemandBreakdown,
  getActiveDemandScenarioLabel,
  resolveEffectiveDemandConfig,
} from './demandScenarios';
import { buildEmptyNetwork } from './pipeLibraryPresets';
import { exportToInp } from './inpExporter';
import { runHydraulicSimulationAsync } from './solver';
import { DemandScenarioItem, HydraulicNetwork } from './types';

function createDemandScenarioFixture(): HydraulicNetwork {
  const net = buildEmptyNetwork('Demand Scenario Test');
  net.options = {
    ...net.options,
    flowUnits: 'LPS',
    durationHours: 0,
    demandMultiplier: 1,
  };
  net.nodes = {
    R1: {
      id: 'R1',
      type: 'reservoir',
      lat: -6.2,
      lng: 106.8,
      elevation: 60,
      head: 60,
      enabled: true,
    },
    J1: {
      id: 'J1',
      type: 'junction',
      lat: -6.201,
      lng: 106.805,
      elevation: 15,
      baseDemand: 2,
      demandCategories: [{ id: 'dc-1', categoryName: 'Commercial', baseDemand: 3 }],
      enabled: true,
    },
  };
  net.links = {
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
      enabled: true,
    },
  };
  net.customerPoints = {
    CP1: {
      id: 'CP1',
      label: 'CP1',
      lat: -6.2012,
      lng: 106.8052,
      baseDemand: 1,
      allocatedNodeId: 'J1',
      allocatedPipeId: 'P1',
      enabled: true,
    },
  };
  return net;
}

test('resolveEffectiveDemandConfig & breakdown distinguish Kebutuhan dasar vs Semua kebutuhan vs Custom', () => {
  const net = createDemandScenarioFixture();

  // Default ('all')
  const defaultCfg = resolveEffectiveDemandConfig(net.options, net.demandScenarios);
  assert.equal(defaultCfg.mode, 'all');
  assert.equal(defaultCfg.includeExtraCategories, true);
  assert.equal(defaultCfg.includeCustomerPoints, true);
  assert.equal(getActiveDemandScenarioLabel(net, 'id'), 'Semua kebutuhan');
  assert.equal(getActiveDemandScenarioLabel(net, 'en'), 'All demands');

  const allBreakdown = computeNetworkDemandBreakdown(net);
  assert.equal(allBreakdown.primaryBaseDemandTotal, 2);
  assert.equal(allBreakdown.extraCategoriesDemandTotal, 3);
  assert.equal(allBreakdown.customerPointsDemandTotal, 1);
  assert.equal(allBreakdown.effectiveTotalDemand, 6);

  // Switch to Base demands (Kebutuhan dasar)
  const baseNet = applyDemandScenarioToNetwork(net, BUILTIN_BASE_DEMANDS_SCENARIO);
  assert.equal(getActiveDemandScenarioLabel(baseNet, 'id'), 'Kebutuhan dasar');
  assert.equal(getActiveDemandScenarioLabel(baseNet, 'en'), 'Base demands');
  const baseBreakdown = computeNetworkDemandBreakdown(baseNet);
  assert.equal(baseBreakdown.effectiveTotalDemand, 2);
  const baseInp = exportToInp(baseNet, { forSimulation: true });
  assert.equal(baseInp.includes('Commercial'), false);
  assert.equal(baseInp.includes('Customer_1'), false);

  // Custom Demand Scenario with Commercial multiplier 2.0 & global 1.5
  const customScenario: DemandScenarioItem = {
    id: 'peak-comm',
    name: 'Jam Puncak Niaga',
    mode: 'custom',
    globalMultiplier: 1.5,
    includeExtraCategories: true,
    includeCustomerPoints: false,
    categoryMultipliers: { Commercial: 2 },
  };
  const customNet = applyDemandScenarioToNetwork(
    { ...net, demandScenarios: [customScenario] },
    customScenario
  );
  assert.equal(getActiveDemandScenarioLabel(customNet, 'id'), 'Jam Puncak Niaga');
  const customBreakdown = computeNetworkDemandBreakdown(customNet);
  // Primary (2 * 1) + Commercial (3 * 2) = 8; CP excluded; global * 1.5 => 12
  assert.equal(customBreakdown.effectiveBeforeGlobal, 8);
  assert.equal(customBreakdown.effectiveTotalDemand, 12);
});

test('EPANET 2.2 WASM simulation applies Demand Scenario modes accurately', async () => {
  const net = createDemandScenarioFixture();

  // 1. All demands: Primary (2) + Commercial (3) + Customer Point (1) = 6 LPS
  const allRes = await runHydraulicSimulationAsync(
    applyDemandScenarioToNetwork(net, BUILTIN_ALL_DEMANDS_SCENARIO),
    { lang: 'id' }
  );
  assert.equal(allRes.hasErrors, false);
  const j1AllDemand = allRes.timesteps[0].nodes['J1'].demand;
  assert.ok(Math.abs(j1AllDemand - 6) < 1e-3, `Expected 6.0 LPS, got ${j1AllDemand}`);

  // 2. Base demands: Primary (2) only = 2 LPS
  const baseRes = await runHydraulicSimulationAsync(
    applyDemandScenarioToNetwork(net, BUILTIN_BASE_DEMANDS_SCENARIO),
    { lang: 'id' }
  );
  assert.equal(baseRes.hasErrors, false);
  const j1BaseDemand = baseRes.timesteps[0].nodes['J1'].demand;
  assert.ok(Math.abs(j1BaseDemand - 2) < 1e-3, `Expected 2.0 LPS, got ${j1BaseDemand}`);

  // 3. Custom global multiplier 1.5 on All demands => 6 * 1.5 = 9 LPS
  const customScenario: DemandScenarioItem = {
    id: 'peak-150',
    name: 'Peak 1.5x',
    mode: 'custom',
    globalMultiplier: 1.5,
    includeExtraCategories: true,
    includeCustomerPoints: true,
  };
  const customNet = applyDemandScenarioToNetwork(
    { ...net, demandScenarios: [customScenario] },
    customScenario
  );
  const customRes = await runHydraulicSimulationAsync(customNet, { lang: 'id' });
  assert.equal(customRes.hasErrors, false);
  const j1CustomDemand = customRes.timesteps[0].nodes['J1'].demand;
  assert.ok(Math.abs(j1CustomDemand - 9) < 1e-3, `Expected 9.0 LPS, got ${j1CustomDemand}`);
});
