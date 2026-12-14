import {
  AnalysisStatistic,
  InitHydOption,
  NodeProperty,
  Project,
  readBinary,
  Workspace,
} from 'epanet-js';
import {
  FireFlowNodeResult,
  HydraulicNetwork,
  LinkResult,
  NodeResult,
  SimulationResult,
  SimulationSummary,
  TimestepResult,
} from './types';
import { exportToInp } from './inpExporter';
import { formatHourLabel, getUnitConversion } from './units';
import { analyzeEpanetReport } from './reportDiagnostics';
import { getTranslations, Language } from '../i18n/translations';

let cachedWorkspace: Workspace | null = null;
let loadingWorkspacePromise: Promise<Workspace> | null = null;

export async function getEpanetWorkspace(): Promise<Workspace> {
  if (cachedWorkspace) return cachedWorkspace;
  if (!loadingWorkspacePromise) {
    loadingWorkspacePromise = (async () => {
      const ws = new Workspace();
      await ws.loadModule();
      cachedWorkspace = ws;
      return ws;
    })();
  }
  return loadingWorkspacePromise;
}

function mapEpanetLinkStatus(
  code: number,
  fallback: 'Open' | 'Closed' | 'Active' | 'CV-Closed'
): LinkResult['status'] {
  if (code === 0 || code === 1 || code === 2) return 'Closed';
  if (code === 4) return 'Active';
  if (code === 3) return 'Open';
  return fallback;
}

export function validatePreSimulationTopology(
  network: HydraulicNetwork,
  lang: Language = 'id'
): void {
  const t = getTranslations(lang).simulation.errors;
  const activeNodes = Object.values(network.nodes).filter((n) => n.enabled !== false);
  if (activeNodes.length === 0) {
    throw new Error(`${t.noNetworkTitle}: ${t.noNetworkMsg} ${t.noNetworkFix}`);
  }
  const hasSource = activeNodes.some((n) => n.type === 'reservoir' || n.type === 'tank');
  if (!hasSource) {
    throw new Error(`${t.noSourceTitle}: ${t.noSourceMsg} ${t.noSourceFix}`);
  }
}

export async function runEpanetWasmCore(
  network: HydraulicNetwork,
  opts?: {
    lang?: Language;
    shouldAbort?: () => boolean;
    onProgress?: (pct: number, label: string) => void;
    yieldBetweenSteps?: boolean;
  }
): Promise<SimulationResult> {
  const lang: Language = opts?.lang ?? 'id';
  const startTime = performance.now();
  const tr = getTranslations(lang).simulation;

  const checkAbort = () => {
    if (opts?.shouldAbort?.()) {
      const err = new Error(tr.aborted);
      err.name = 'AbortError';
      throw err;
    }
  };

  checkAbort();
  validatePreSimulationTopology(network, lang);

  opts?.onProgress?.(6, tr.running);
  const ws = await getEpanetWorkspace();
  checkAbort();

  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const effectiveInp = exportToInp(network, { forSimulation: true });

  const runId = `indp_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
  const inpName = `${runId}.inp`;
  const rptName = `${runId}.rpt`;
  const binName = `${runId}.bin`;

  ws.writeFile(inpName, effectiveInp);
  const project = new Project(ws);

  const stepHours = Math.max(network.options.hydraulicTimestepHours || 1, 0.05);
  const totalSteps = Math.max(1, Math.floor((network.options.durationHours || 0) / stepHours) + 1);

  let hydOpened = false;
  let qualOpened = false;
  let projOpened = false;

  try {
    opts?.onProgress?.(14, lang === 'en' ? 'Compiling EPANET 2.2 model...' : 'Mengompilasi topologi EPANET 2.2...');
    project.open(inpName, rptName, binName);
    projOpened = true;

    // Apply Tank CanOverFlow flags cleanly via official OWA API
    for (const node of Object.values(network.nodes)) {
      if (node.enabled === false) continue;
      if (node.type === 'tank' && node.canOverflow) {
        try {
          const nIdx = project.getNodeIndex(node.id);
          project.setNodeValue(nIdx, NodeProperty.CanOverFlow, 1);
        } catch {
          // ignore if engine revision restricts property
        }
      }
    }

    // Step through hydraulics so EPS progress updates cleanly and Stop interrupts immediately
    project.openH();
    hydOpened = true;
    project.initH(InitHydOption.SaveAndInit);

    const stepStats: Array<{ iterations: number; maxHeadError: number }> = [];
    let tstep = 1;
    let stepIdx = 0;

    do {
      checkAbort();
      const tSec = project.runH();
      let iters = 0;
      let errH = 0;
      try {
        iters = Math.round(project.getStatistic(AnalysisStatistic.Iterations));
        errH = project.getStatistic(AnalysisStatistic.MaxHeadError);
      } catch {
        // ignore if stat unavailable
      }
      stepStats.push({ iterations: iters, maxHeadError: errH });

      tstep = project.nextH();
      stepIdx++;
      const pct = Math.min(74, 16 + Math.round((stepIdx / totalSteps) * 58));
      opts?.onProgress?.(pct, `EPANET 2.2 · ${formatHourLabel(tSec / 3600)}`);

      if (tstep > 0 && opts?.yieldBetweenSteps !== false) {
        await new Promise((r) => setTimeout(r, 1));
      }
    } while (tstep > 0);

    project.saveH();
    project.closeH();
    hydOpened = false;

    // Water Quality Simulation (AGE / CHEMICAL / TRACE)
    if (network.options.qualityType !== 'NONE') {
      opts?.onProgress?.(
        78,
        lang === 'en'
          ? `Running water quality (${network.options.qualityType})...`
          : `Simulasi kualitas air (${network.options.qualityType})...`
      );
      project.openQ();
      qualOpened = true;
      project.initQ(InitHydOption.Save);
      let qstep = 1;
      let qIter = 0;
      do {
        checkAbort();
        project.runQ();
        qstep = project.nextQ();
        qIter++;
        if (qIter % 8 === 0 && opts?.yieldBetweenSteps !== false) {
          await new Promise((r) => setTimeout(r, 1));
        }
      } while (qstep > 0);
      project.closeQ();
      qualOpened = false;
    }

    opts?.onProgress?.(92, lang === 'en' ? 'Reading binary results...' : 'Membaca hasil biner EPANET 2.2...');
    project.report();
    project.close();
    projOpened = false;

    const rawBin = ws.readFile(binName, 'binary');
    const reportText = String(ws.readFile(rptName) ?? '');
    const parsed = readBinary(rawBin);

    const periods = parsed.prolog.reportingPeriods;
    const timesteps: TimestepResult[] = [];
    const negNodes = new Set<string>();
    let globalMinP = Infinity;
    let globalMinPNode = '-';
    let globalMaxP = -Infinity;
    let globalMaxPNode = '-';
    let globalMaxV = 0;
    let globalMaxVLink = '-';
    let peakDemand = 0;
    let totalPumpEnergyKwh = 0;

    for (let pIdx = 0; pIdx < periods; pIdx++) {
      const timeHours = pIdx * stepHours;
      const nodeResults: Record<string, NodeResult> = {};
      let totalDemand = 0;
      let totalSupply = 0;
      let minP = Infinity;
      let maxP = -Infinity;
      let sumP = 0;
      let jCount = 0;

      for (const nOut of parsed.results.nodes) {
        const netNode = network.nodes[nOut.id];
        if (!netNode) continue;
        const head = nOut.head[pIdx] ?? 0;
        const pressure = nOut.pressure[pIdx] ?? 0;
        const demand = nOut.demand[pIdx] ?? 0;
        const wq = nOut.waterQuality[pIdx] ?? 0;

        if (netNode.type === 'junction') {
          totalDemand += demand;
          minP = Math.min(minP, pressure);
          maxP = Math.max(maxP, pressure);
          sumP += pressure;
          jCount++;
          if (pressure < globalMinP) {
            globalMinP = pressure;
            globalMinPNode = nOut.id;
          }
          if (pressure > globalMaxP) {
            globalMaxP = pressure;
            globalMaxPNode = nOut.id;
          }
          if (pressure < 0) negNodes.add(nOut.id);
        } else if (demand < 0) {
          totalSupply += -demand;
        }

        const tankLevel = netNode.type === 'tank' ? Math.max(0, head - netNode.elevation) : undefined;
        const tankPercent =
          netNode.type === 'tank' && tankLevel !== undefined && netNode.maxLevel > netNode.minLevel
            ? Math.max(
                0,
                Math.min(100, ((tankLevel - netNode.minLevel) / (netNode.maxLevel - netNode.minLevel)) * 100)
              )
            : undefined;

        nodeResults[nOut.id] = {
          head,
          pressure,
          demand,
          waterAge: wq,
          quality: wq,
          tankLevel,
          tankPercent,
        };
      }

      const linkResults: Record<string, LinkResult> = {};
      let maxVel = 0;
      let totalPumpKw = 0;

      for (const lOut of parsed.results.links) {
        const netLink = network.links[lOut.id];
        if (!netLink) continue;
        const flow = lOut.flow[pIdx] ?? 0;
        const velocity = lOut.velocity[pIdx] ?? 0;
        const rawHl = lOut.headloss[pIdx] ?? 0;
        const statusCode = lOut.status[pIdx] ?? 3;
        const frictionFactor = lOut.friction[pIdx] ?? 0.02;

        const fromH = nodeResults[netLink.fromNode]?.head ?? 0;
        const toH = nodeResults[netLink.toNode]?.head ?? 0;
        const headloss = fromH - toH;
        const unitHeadloss = netLink.type === 'pipe' ? rawHl : Math.abs(headloss);

        if (netLink.type === 'pipe' && velocity > maxVel) {
          maxVel = velocity;
        }
        if (netLink.type === 'pipe' && velocity > globalMaxV) {
          globalMaxV = velocity;
          globalMaxVLink = lOut.id;
        }

        const st = mapEpanetLinkStatus(
          statusCode,
          netLink.status === 'Closed' ? 'Closed' : netLink.type === 'valve' ? 'Active' : 'Open'
        );

        let pumpKw: number | undefined;
        if (netLink.type === 'pump' && st !== 'Closed' && Math.abs(flow) > 1e-6) {
          const absQSI = Math.abs(flow) * conv.flowToM3s;
          const gainM = Math.max(0, (toH - fromH) * conv.lengthToM);
          const eff = Math.max((netLink.efficiency || 75) / 100, 0.1);
          pumpKw = (9.80665 * absQSI * gainM) / eff;
          totalPumpKw += pumpKw;
        }

        linkResults[lOut.id] = {
          flow,
          velocity,
          unitHeadloss,
          headloss,
          frictionFactor,
          status: st,
          pumpPowerKw: pumpKw,
          pumpEfficiency: netLink.type === 'pump' ? netLink.efficiency : undefined,
        };
      }

      if (totalDemand > peakDemand) peakDemand = totalDemand;
      totalPumpEnergyKwh += totalPumpKw * stepHours;

      const stat = stepStats[pIdx] ?? stepStats[stepStats.length - 1] ?? { iterations: 0, maxHeadError: 0 };

      timesteps.push({
        timeHours,
        timeLabel: formatHourLabel(timeHours),
        nodes: nodeResults,
        links: linkResults,
        totalDemand,
        totalSupply,
        minPressure: jCount > 0 ? minP : 0,
        maxPressure: jCount > 0 ? maxP : 0,
        avgPressure: jCount > 0 ? sumP / jCount : 0,
        maxVelocity: maxVel,
        totalPumpKw,
        converged: true,
        iterations: stat.iterations,
        maxHeadError: stat.maxHeadError,
      });
    }

    const negArr = Array.from(negNodes);
    const { diagnostics, warnings, hasErrors } = analyzeEpanetReport(
      reportText,
      negArr,
      network,
      lang
    );

    const summary: SimulationSummary = {
      minPressure: globalMinP === Infinity ? 0 : globalMinP,
      minPressureNodeId: globalMinPNode,
      maxPressure: globalMaxP === -Infinity ? 0 : globalMaxP,
      maxPressureNodeId: globalMaxPNode,
      maxVelocity: globalMaxV,
      maxVelocityLinkId: globalMaxVLink,
      totalDemandPeak: peakDemand,
      totalPumpEnergyKwh,
      dailyEnergyCost: totalPumpEnergyKwh * (network.options.energyCostPerKwh || 1445),
      negativePressureNodes: negArr,
      convergedAllSteps: !hasErrors,
    };

    opts?.onProgress?.(100, tr.completed);
    return {
      timesteps,
      summary,
      warnings,
      diagnostics,
      computeTimeMs: Math.round((performance.now() - startTime) * 10) / 10,
      engineUsed: 'epanet-wasm',
      hasErrors,
      reportText,
    };
  } finally {
    try {
      if (hydOpened) project.closeH();
    } catch {
      // ignore
    }
    try {
      if (qualOpened) project.closeQ();
    } catch {
      // ignore
    }
    try {
      if (projOpened) project.close();
    } catch {
      // ignore
    }
  }
}

/**
 * Official EPANET 2.2 WASM Fire Flow Analysis:
 * Uses live EPANET 2.2 Project snapshot + in-memory junction baseDemand mutation & binary search.
 */
export async function runFireFlowViaEpanetWasm(
  network: HydraulicNetwork,
  requiredFireFlowUser: number,
  minResidualPressureUser: number
): Promise<FireFlowNodeResult[]> {
  const snapshotNet: HydraulicNetwork = {
    ...network,
    options: {
      ...network.options,
      durationHours: 0,
      qualityType: 'NONE',
    },
  };

  const baseSim = await runEpanetWasmCore(snapshotNet, { yieldBetweenSteps: false });
  const baseTs = baseSim.timesteps[0];
  if (!baseTs) return [];

  const ws = await getEpanetWorkspace();
  const baseInp = exportToInp(snapshotNet, { forSimulation: true });
  const junctionIds = Object.keys(network.nodes).filter(
    (id) => network.nodes[id].type === 'junction' && network.nodes[id].enabled !== false
  );

  const solveSingleFireDemand = (targetJunctionId: string, extraFlow: number) => {
    const runId = `ff_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
    const inpName = `${runId}.inp`;
    const rptName = `${runId}.rpt`;
    const binName = `${runId}.bin`;
    ws.writeFile(inpName, baseInp);
    const proj = new Project(ws);
    try {
      proj.open(inpName, rptName, binName);
      const nIdx = proj.getNodeIndex(targetJunctionId);
      const curBase = proj.getNodeValue(nIdx, NodeProperty.BaseDemand);
      proj.setNodeValue(nIdx, NodeProperty.BaseDemand, curBase + extraFlow);
      proj.solveH();

      let targetP = 0;
      let minSysP = Infinity;
      let limitingId = targetJunctionId;

      for (const jid of junctionIds) {
        const idx = proj.getNodeIndex(jid);
        const p = proj.getNodeValue(idx, NodeProperty.Pressure);
        if (jid === targetJunctionId) targetP = p;
        if (p < minSysP) {
          minSysP = p;
          limitingId = jid;
        }
      }
      proj.close();
      return {
        targetP,
        minSysP: minSysP === Infinity ? targetP : minSysP,
        limitingId,
      };
    } catch {
      try {
        proj.close();
      } catch {
        // ignore
      }
      return { targetP: -999, minSysP: -999, limitingId: targetJunctionId };
    }
  };

  const results: FireFlowNodeResult[] = [];

  for (const jId of junctionIds) {
    const staticP = baseTs.nodes[jId]?.pressure ?? 0;
    const atTarget = solveSingleFireDemand(jId, requiredFireFlowUser);

    let lo = 0;
    let hi = Math.max(requiredFireFlowUser * 3, 150);
    for (let iter = 0; iter < 8; iter++) {
      const mid = (lo + hi) / 2;
      const probe = solveSingleFireDemand(jId, mid);
      if (probe.minSysP >= minResidualPressureUser) lo = mid;
      else hi = mid;
    }

    results.push({
      nodeId: jId,
      staticPressure: staticP,
      maxFireFlow: Math.round(lo * 10) / 10,
      residualPressure: Math.round(atTarget.targetP * 100) / 100,
      limitingNodeId: atTarget.limitingId,
      limitingPressure: Math.round(atTarget.minSysP * 100) / 100,
      passed: atTarget.minSysP >= minResidualPressureUser,
    });
  }

  return results;
}
