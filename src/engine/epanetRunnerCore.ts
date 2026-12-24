import {
  AnalysisStatistic,
  InitHydOption,
  NodeProperty,
  Project,
  readBinary,
  Workspace,
} from 'epanet-js';
import type {
  FireFlowNodeResult,
  HydraulicNetwork,
  LinkResult,
  NodeResult,
  SimulationResult,
  SimulationSummary,
  TimestepResult,
} from './types.ts';
import {
  analyzeHydraulicConnectivity,
  exportToInp,
  isValidPumpHeadCurve,
  resolvePumpCurvePoints,
} from './inpExporter.ts';
import { formatHourLabel, getUnitConversion } from './units.ts';
import { analyzeEpanetReport } from './reportDiagnostics.ts';
import { getTranslations, type Language } from '../i18n/translations.ts';

export const DEFAULT_BATCH_RECYCLE_THRESHOLD = 25;

let cachedWorkspace: Workspace | null = null;
let loadingWorkspacePromise: Promise<Workspace> | null = null;
let workspaceRunCount = 0;
let workspaceRecycledCount = 0;

export function getWasmWorkspaceStats(): {
  runCount: number;
  recycledCount: number;
  hasCachedWorkspace: boolean;
} {
  return {
    runCount: workspaceRunCount,
    recycledCount: workspaceRecycledCount,
    hasCachedWorkspace: Boolean(cachedWorkspace),
  };
}

export function resetEpanetWorkspaceCache(): void {
  if (cachedWorkspace || workspaceRunCount > 0) {
    workspaceRecycledCount += 1;
  }
  cachedWorkspace = null;
  loadingWorkspacePromise = null;
  workspaceRunCount = 0;
}

export async function getEpanetWorkspace(opts?: {
  forceReset?: boolean;
  recycleAfterRuns?: number;
}): Promise<Workspace> {
  const threshold = opts?.recycleAfterRuns ?? 0;
  if (opts?.forceReset || (threshold > 0 && workspaceRunCount >= threshold && cachedWorkspace)) {
    resetEpanetWorkspaceCache();
  }
  if (cachedWorkspace) return cachedWorkspace;
  if (!loadingWorkspacePromise) {
    loadingWorkspacePromise = (async () => {
      try {
        const ws = new Workspace();
        await ws.loadModule();
        cachedWorkspace = ws;
        return ws;
      } catch (err) {
        loadingWorkspacePromise = null;
        throw err;
      }
    })();
  }
  return loadingWorkspacePromise;
}

/**
 * Creates an isolated deep clone of hydraulic entities suitable for Sandbox / What-If
 * simulations (strips heavy UI-only libraries, bookmarks, and raw coordinate caches).
 */
export function cloneNetworkForSandbox(network: HydraulicNetwork): HydraulicNetwork {
  const nodes: HydraulicNetwork['nodes'] = {};
  for (const [id, n] of Object.entries(network.nodes)) {
    nodes[id] =
      n.type === 'junction' && n.demandCategories
        ? { ...n, demandCategories: n.demandCategories.map((dc) => ({ ...dc })) }
        : { ...n };
  }
  const links: HydraulicNetwork['links'] = {};
  for (const [id, l] of Object.entries(network.links)) {
    links[id] = {
      ...l,
      vertices: Array.isArray(l.vertices) ? l.vertices.map((v) => ({ lat: v.lat, lng: v.lng })) : [],
    };
  }
  const patterns: HydraulicNetwork['patterns'] = {};
  for (const [id, p] of Object.entries(network.patterns)) {
    patterns[id] = { ...p, multipliers: [...p.multipliers] };
  }
  const curves: HydraulicNetwork['curves'] = {};
  for (const [id, c] of Object.entries(network.curves)) {
    curves[id] = { ...c, points: c.points.map((pt) => ({ x: pt.x, y: pt.y })) };
  }
  const customerPoints: NonNullable<HydraulicNetwork['customerPoints']> = {};
  for (const [id, cp] of Object.entries(network.customerPoints ?? {})) {
    customerPoints[id] = cp.demandCategories
      ? { ...cp, demandCategories: cp.demandCategories.map((dc) => ({ ...dc })) }
      : { ...cp };
  }
  return {
    id: `${network.id}_sandbox`,
    name: network.name,
    description: network.description,
    nodes,
    links,
    patterns,
    curves,
    controls: network.controls.map((c) => ({ ...c })),
    rules: (network.rules ?? []).map((r) => ({ ...r })),
    options: {
      ...network.options,
      demandCategoryMultipliers: network.options.demandCategoryMultipliers
        ? { ...network.options.demandCategoryMultipliers }
        : undefined,
    },
    customerPoints,
    demandScenarios: (network.demandScenarios ?? []).map((s) => ({
      ...s,
      categoryMultipliers: s.categoryMultipliers ? { ...s.categoryMultipliers } : undefined,
    })),
    coordinateBounds: network.coordinateBounds
      ? {
          isSchematic: network.coordinateBounds.isSchematic,
          projectionStatus: network.coordinateBounds.projectionStatus,
          preferredUtmZone: network.coordinateBounds.preferredUtmZone,
          displayCrs: network.coordinateBounds.displayCrs,
        }
      : undefined,
  };
}

export class EpanetSimulationError extends Error {
  public readonly reportText?: string;

  constructor(message: string, reportText?: string) {
    super(message);
    this.name = 'EpanetSimulationError';
    this.reportText = reportText;
  }
}

function cleanEpanetErrorMessage(raw: string): string {
  // Collapse duplicated WASM error prefix like "EPANET Error 110: Error 110: cannot solve..."
  return raw.replace(/^EPANET\s+Error\s+(\d+)\s*:\s*Error\s+\1\s*:\s*/i, 'EPANET Error $1: ').trim();
}

function readFullRptText(ws: Workspace, rptName: string): string {
  try {
    return String(ws.readFile(rptName) ?? '').trim();
  } catch {
    return '';
  }
}

function extractRptInputErrors(ws: Workspace, rptName: string): string[] {
  try {
    const text = readFullRptText(ws, rptName);
    if (!text) return [];
    const errors: string[] = [];
    const warnings: string[] = [];
    for (const raw of text.split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (
        /(?:Input\s+)?Error\s+\d+/i.test(line) &&
        !/Error\s+(?:200|110)\b/i.test(line)
      ) {
        if (!errors.includes(line)) errors.push(line);
        if (errors.length >= 4) break;
      } else if (
        /WARNING\b/i.test(line) &&
        /(disconnect|unbalanced|pump|valve|illegal|cannot|negative)/i.test(line)
      ) {
        if (!warnings.includes(line) && warnings.length < 3) {
          warnings.push(line);
        }
      }
    }
    return errors.length > 0 ? errors : warnings;
  } catch {
    return [];
  }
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

function validateReachableHydraulics(
  network: HydraulicNetwork,
  reachableLinkIds: Set<string>,
  lang: Language
): void {
  for (const linkId of reachableLinkIds) {
    const link = network.links[linkId];
    if (!link) continue;

    if (link.type === 'pump') {
      const mode = link.pumpType || (link.power && !link.curveId ? 'constant-power' : 'custom-curve');
      let hasValidCurve = false;
      if (mode !== 'constant-power') {
        const pts = resolvePumpCurvePoints(link, network.curves);
        if (pts && isValidPumpHeadCurve(pts)) {
          hasValidCurve = true;
        }
      }
      const hasValidPower = typeof link.power === 'number' && Number.isFinite(link.power) && link.power > 0;
      if (!hasValidCurve && !hasValidPower) {
        throw new Error(
          lang === 'en'
            ? `Pump ${link.id} has no valid decreasing head curve or positive power rating. Assign a valid Pump Curve (head decreases as flow increases) or switch to Constant Power (> 0) in the Inspector.`
            : `Pompa ${link.id} belum memiliki Kurva Pompa yang valid atau Daya (Power > 0). Pilih Kurva Pompa dengan nilai Head menurun terhadap Debit, atau ubah ke mode Daya Konstan (Power > 0) di panel Properti.`
        );
      }
    } else if (link.type === 'valve') {
      const nFrom = network.nodes[link.fromNode];
      const nTo = network.nodes[link.toNode];
      const restrictedValve =
        link.valveType === 'PRV' ||
        link.valveType === 'PSV' ||
        link.valveType === 'PBV' ||
        link.valveType === 'FCV';
      if (
        restrictedValve &&
        (nFrom?.type === 'reservoir' ||
          nFrom?.type === 'tank' ||
          nTo?.type === 'reservoir' ||
          nTo?.type === 'tank')
      ) {
        const srcId =
          nFrom?.type === 'reservoir' || nFrom?.type === 'tank' ? nFrom.id : nTo?.id ?? '';
        throw new Error(
          lang === 'en'
            ? `Valve ${link.id} (${link.valveType}) cannot be connected directly to fixed-head source ${srcId}. Insert a short pipe and a Junction between ${srcId} and ${link.id}.`
            : `Katup ${link.id} (${link.valveType}) tidak boleh terhubung langsung ke Reservoir/Tangki ${srcId} (aturan EPANET Error 219). Sisipkan pipa pendek dan satu Junction di antara ${srcId} dan ${link.id}.`
        );
      }
      if (link.valveType === 'GPV') {
        const crv = link.curveId ? network.curves[link.curveId] : undefined;
        if (!crv || !crv.points || crv.points.length < 2) {
          throw new Error(
            lang === 'en'
              ? `GPV Valve ${link.id} requires a valid Headloss Curve with at least 2 points.`
              : `Katup GPV ${link.id} memerlukan Kurva Headloss yang valid (minimal 2 titik).`
          );
        }
      }
    }
  }
}

export async function runEpanetWasmCore(
  network: HydraulicNetwork,
  opts?: {
    lang?: Language;
    shouldAbort?: () => boolean;
    onProgress?: (pct: number, label: string) => void;
    yieldBetweenSteps?: boolean;
    recycleAfterRuns?: number;
  }
): Promise<SimulationResult> {
  const lang: Language = opts?.lang ?? 'id';
  const startTime = performance.now();
  const tr = getTranslations(lang).simulation;

  let lastProgressAt = 0;
  let lastProgressPct = -1;
  const emitProgress = (pct: number, label: string, force = false) => {
    if (!opts?.onProgress) return;
    const now = performance.now();
    if (!force && pct === lastProgressPct) return;
    if (!force && now - lastProgressAt < 65 && Math.abs(pct - lastProgressPct) < 4) return;
    lastProgressAt = now;
    lastProgressPct = pct;
    opts.onProgress(pct, label);
  };

  const checkAbort = () => {
    if (opts?.shouldAbort?.()) {
      const err = new Error(tr.aborted);
      err.name = 'AbortError';
      throw err;
    }
  };

  checkAbort();
  validatePreSimulationTopology(network, lang);

  // Analyze topological connectivity from all active Reservoirs & Tanks.
  // Isolated nodes & disconnected islands have zero hydraulic interaction with the main network,
  // yet cause OWA EPANET 2.2 to crash with Error 110 / Error 233 if left in the solver matrix.
  const connectivity = analyzeHydraulicConnectivity(network);
  if (connectivity.reachableLinkIds.size === 0) {
    const srcList = connectivity.sourceNodeIds.slice(0, 4).join(', ');
    throw new Error(
      lang === 'en'
        ? `No pipes or links are connected to any active Reservoir/Tank (${srcList || 'none'}). Connect a pipe from a Reservoir or Tank to your network junctions before running the simulation.`
        : `Belum ada pipa/link yang terhubung ke Reservoir/Tangki aktif (${srcList || '-'}). Sambungkan pipa dari Reservoir atau Tangki ke jaringan Junction terlebih dahulu sebelum menjalankan simulasi.`
    );
  }
  validateReachableHydraulics(network, connectivity.reachableLinkIds, lang);

  emitProgress(6, tr.running, true);
  const ws = await getEpanetWorkspace({
    recycleAfterRuns: opts?.recycleAfterRuns ?? DEFAULT_BATCH_RECYCLE_THRESHOLD,
  });
  workspaceRunCount += 1;
  checkAbort();

  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const effectiveInp = exportToInp(network, {
    forSimulation: true,
    reachableNodeIds: connectivity.reachableNodeIds,
    reachableLinkIds: connectivity.reachableLinkIds,
  });

  // Reuse fixed MEMFS filenames so repeated runs never leak Emscripten virtual filesystem memory
  const inpName = 'indopanet_active.inp';
  const rptName = 'indopanet_active.rpt';
  const binName = 'indopanet_active.bin';

  ws.writeFile(inpName, effectiveInp);
  const project = new Project(ws);

  const stepHours = Math.max(network.options.hydraulicTimestepHours || 1, 1 / 60);
  const reportStepHours = Math.max(
    1 / 60,
    Number.isFinite(network.options.reportTimestepHours) && (network.options.reportTimestepHours ?? 0) > 0
      ? (network.options.reportTimestepHours as number)
      : stepHours
  );
  const reportStartHours = Math.max(
    0,
    Number.isFinite(network.options.reportStartHours) ? (network.options.reportStartHours as number) : 0
  );
  const totalSteps = Math.max(1, Math.floor((network.options.durationHours || 0) / stepHours) + 1);
  const maxHydraulicSteps = Math.max(2000, totalSteps * 8);
  const maxQualitySteps = Math.max(20000, totalSteps * 120);

  let hydOpened = false;
  let qualOpened = false;
  let projClosed = false;

  try {
    emitProgress(
      14,
      lang === 'en' ? 'Compiling EPANET 2.2 model...' : 'Mengompilasi topologi EPANET 2.2...',
      true
    );
    try {
      project.open(inpName, rptName, binName);
    } catch (openErr) {
      // CRITICAL: Always close failed EPANET project so .rpt flushes AND Emscripten C state does not corrupt
      try {
        project.close();
        projClosed = true;
      } catch {
        // ignore secondary close error
      }
      const fullRpt = readFullRptText(ws, rptName);
      const rptDetails = extractRptInputErrors(ws, rptName);
      // Invalidate cached WASM workspace so a partially initialized C heap is never reused on subsequent runs
      resetEpanetWorkspaceCache();
      const baseMsg = cleanEpanetErrorMessage(
        openErr instanceof Error ? openErr.message : String(openErr)
      );
      if (rptDetails.length > 0) {
        throw new EpanetSimulationError(`${baseMsg} (${rptDetails.join(' | ')})`, fullRpt || undefined);
      }
      throw new EpanetSimulationError(baseMsg, fullRpt || undefined);
    }

    // Apply Tank CanOverFlow flags cleanly via official OWA API (reachable tanks only)
    for (const nodeId of connectivity.reachableNodeIds) {
      const node = network.nodes[nodeId];
      if (!node || node.enabled === false) continue;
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
    const stepStats: Array<{ iterations: number; maxHeadError: number }> = [];
    try {
      project.openH();
      hydOpened = true;
      project.initH(InitHydOption.SaveAndInit);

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
        if (stepIdx > maxHydraulicSteps) {
          break;
        }
        const pct = Math.min(74, 16 + Math.round((stepIdx / totalSteps) * 58));
        emitProgress(pct, `EPANET 2.2 · ${formatHourLabel(tSec / 3600)}`);

        if (tstep > 0 && opts?.yieldBetweenSteps !== false) {
          await new Promise((r) => setTimeout(r, 1));
        }
      } while (tstep > 0);

      project.saveH();
      project.closeH();
      hydOpened = false;
    } catch (hydErr) {
      if (hydErr instanceof Error && hydErr.name === 'AbortError') {
        throw hydErr;
      }
      // Close hydraulics & project first so EPANET flushes the full .rpt error/warning buffer
      try {
        if (hydOpened) {
          project.closeH();
          hydOpened = false;
        }
      } catch {
        // ignore
      }
      try {
        if (!projClosed) {
          project.close();
          projClosed = true;
        }
      } catch {
        // ignore
      }
      const fullRpt = readFullRptText(ws, rptName);
      const rptDetails = extractRptInputErrors(ws, rptName);
      resetEpanetWorkspaceCache();
      const baseMsg = cleanEpanetErrorMessage(
        hydErr instanceof Error ? hydErr.message : String(hydErr)
      );
      if (rptDetails.length > 0) {
        throw new EpanetSimulationError(`${baseMsg} — ${rptDetails.join(' | ')}`, fullRpt || undefined);
      }
      if (/Error\s+110\b/i.test(baseMsg)) {
        throw new EpanetSimulationError(
          lang === 'en'
            ? `${baseMsg}. Check for closed valves/pumps isolating demands, invalid pump curves, or conflicting PRV/FCV controls.`
            : `${baseMsg}. Periksa pipa/katup/pompa tertutup yang memutus suplai, kurva pompa tidak valid, atau konflik pengaturan katup (PRV/FCV).`,
          fullRpt || undefined
        );
      }
      throw new EpanetSimulationError(baseMsg, fullRpt || undefined);
    }

    // Binary Result & Water Quality Pass:
    // In OWA EPANET 2.2, openQ/initQ(Save)/runQ/nextQ/closeQ writes all EPS hydraulic
    // reporting periods into the binary output file even when Quality is NONE.
    emitProgress(
      78,
      network.options.qualityType !== 'NONE'
        ? lang === 'en'
          ? `Running water quality (${network.options.qualityType})...`
          : `Simulasi kualitas air (${network.options.qualityType})...`
        : lang === 'en'
          ? 'Writing EPS hydraulic timesteps...'
          : 'Menyusun hasil langkah waktu EPS...',
      true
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
      if (qIter > maxQualitySteps) break;
      if (qIter % 8 === 0 && opts?.yieldBetweenSteps !== false) {
        await new Promise((r) => setTimeout(r, 1));
      }
    } while (qstep > 0);
    project.closeQ();
    qualOpened = false;

    emitProgress(
      92,
      lang === 'en' ? 'Reading binary results...' : 'Membaca hasil biner EPANET 2.2...',
      true
    );
    project.report();
    project.close();
    projClosed = true;

    const rawBin = ws.readFile(binName, 'binary');
    const rawReportText = String(ws.readFile(rptName) ?? '');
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
      const timeHours = reportStartHours + pIdx * reportStepHours;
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
      totalPumpEnergyKwh += totalPumpKw * reportStepHours;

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
    const reportNoteLines: string[] = [];
    const { diagnostics, warnings, hasErrors } = analyzeEpanetReport(
      rawReportText,
      negArr,
      network,
      lang
    );

    if (
      connectivity.disconnectedNodeIds.length > 0 ||
      connectivity.disconnectedLinkIds.length > 0
    ) {
      const sampleNodes = connectivity.disconnectedNodeIds.slice(0, 8).join(', ');
      const extraNodes =
        connectivity.disconnectedNodeIds.length > 8
          ? ` (+${connectivity.disconnectedNodeIds.length - 8})`
          : '';
      const discMsg =
        lang === 'en'
          ? `${connectivity.disconnectedNodeIds.length} node(s) and ${connectivity.disconnectedLinkIds.length} link(s) are not connected to any Reservoir/Tank (${sampleNodes}${extraNodes}). Excluded automatically so the connected network could be solved without EPANET Error 110/233.`
          : `${connectivity.disconnectedNodeIds.length} node dan ${connectivity.disconnectedLinkIds.length} pipa/link tidak terhubung ke Reservoir/Tangki mana pun (${sampleNodes}${extraNodes}). Elemen terisolasi dilewati otomatis agar jaringan utama tetap tersimulasi tanpa EPANET Error 110/233.`;
      diagnostics.unshift({
        code: 'WARN-DISCONNECTED',
        severity: 'warning',
        title: tr.errors.disconnectedTitle,
        message: discMsg,
        suggestion: tr.errors.disconnectedFix,
        assetIds: connectivity.disconnectedNodeIds.slice(0, 50),
      });
      warnings.unshift(`${tr.errors.disconnectedTitle}: ${discMsg}`);
      reportNoteLines.push(`INDOPANET NOTICE: ${discMsg}`);
    }

    if (connectivity.selfLoopLinkIds.length > 0) {
      const loopMsg =
        lang === 'en'
          ? `${connectivity.selfLoopLinkIds.length} self-loop link(s) (${connectivity.selfLoopLinkIds.slice(0, 6).join(', ')}) have identical start and end nodes and were skipped.`
          : `${connectivity.selfLoopLinkIds.length} link self-loop (${connectivity.selfLoopLinkIds.slice(0, 6).join(', ')}) memiliki node awal dan akhir yang sama sehingga dilewati otomatis.`;
      diagnostics.push({
        code: 'WARN-SELF-LOOP',
        severity: 'warning',
        title: lang === 'en' ? 'Self-Loop Link Skipped' : 'Link Self-Loop Dilewati',
        message: loopMsg,
        suggestion:
          lang === 'en'
            ? 'Delete or reconnect the self-loop pipe to two distinct nodes.'
            : 'Hapus atau sambungkan ulang pipa self-loop ke dua node yang berbeda.',
        assetIds: connectivity.selfLoopLinkIds.slice(0, 20),
      });
      warnings.push(loopMsg);
      reportNoteLines.push(`INDOPANET NOTICE: ${loopMsg}`);
    }

    const reportText =
      reportNoteLines.length > 0
        ? `${reportNoteLines.join('\n')}\n\n${rawReportText}`
        : rawReportText;

    const summary: SimulationSummary = {
      minPressure: globalMinP === Infinity ? 0 : globalMinP,
      minPressureNodeId: globalMinPNode,
      maxPressure: globalMaxP === -Infinity ? 0 : globalMaxP,
      maxPressureNodeId: globalMaxPNode,
      maxVelocity: globalMaxV,
      maxVelocityLinkId: globalMaxVLink,
      totalDemandPeak: peakDemand,
      totalPumpEnergyKwh,
      dailyEnergyCost:
        totalPumpEnergyKwh *
        (typeof network.options.energyCostPerKwh === 'number' &&
        Number.isFinite(network.options.energyCostPerKwh) &&
        network.options.energyCostPerKwh >= 0
          ? network.options.energyCostPerKwh
          : 1445),
      negativePressureNodes: negArr,
      convergedAllSteps: !hasErrors,
    };

    emitProgress(100, tr.completed, true);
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
  } catch (err) {
    if (!(err instanceof Error && err.name === 'AbortError')) {
      resetEpanetWorkspaceCache();
    }
    throw err;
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
      if (!projClosed) project.close();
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

  const connectivity = analyzeHydraulicConnectivity(snapshotNet);
  const ws = await getEpanetWorkspace();
  const baseInp = exportToInp(snapshotNet, {
    forSimulation: true,
    reachableNodeIds: connectivity.reachableNodeIds,
    reachableLinkIds: connectivity.reachableLinkIds,
  });
  const junctionIds = Object.keys(network.nodes).filter(
    (id) =>
      network.nodes[id].type === 'junction' &&
      network.nodes[id].enabled !== false &&
      connectivity.reachableNodeIds.has(id)
  );

  const solveSingleFireDemand = (targetJunctionId: string, extraFlow: number) => {
    const inpName = 'ff_active.inp';
    const rptName = 'ff_active.rpt';
    const binName = 'ff_active.bin';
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

export interface SandboxBatchItem {
  id: string;
  network: HydraulicNetwork;
}

export interface SandboxBatchItemResult {
  id: string;
  ok: boolean;
  result?: SimulationResult;
  error?: string;
}

/**
 * Runs a batch of isolated sandbox simulations sequentially, recycling the EPANET WASM
 * workspace periodically so Emscripten heap & MEMFS stay bounded across large batches.
 */
export async function runSandboxBatchCore(
  items: SandboxBatchItem[],
  opts?: {
    lang?: Language;
    shouldAbort?: () => boolean;
    recycleEveryRuns?: number;
    onItemComplete?: (completed: number, total: number, id: string) => void;
  }
): Promise<SandboxBatchItemResult[]> {
  const lang: Language = opts?.lang ?? 'id';
  const recycleEveryRuns = Math.max(1, opts?.recycleEveryRuns ?? DEFAULT_BATCH_RECYCLE_THRESHOLD);
  const results: SandboxBatchItemResult[] = [];

  for (let i = 0; i < items.length; i++) {
    if (opts?.shouldAbort?.()) {
      const err = new Error(getTranslations(lang).simulation.aborted);
      err.name = 'AbortError';
      throw err;
    }
    const item = items[i];
    try {
      const res = await runEpanetWasmCore(item.network, {
        lang,
        shouldAbort: opts?.shouldAbort,
        yieldBetweenSteps: false,
        recycleAfterRuns: recycleEveryRuns,
      });
      results.push({ id: item.id, ok: true, result: res });
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') {
        throw err;
      }
      results.push({
        id: item.id,
        ok: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
    opts?.onItemComplete?.(i + 1, items.length, item.id);
  }

  return results;
}
