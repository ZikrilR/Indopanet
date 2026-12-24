import type {
  Curve,
  HydraulicNetwork,
  JunctionNode,
  NetworkNode,
  PipeLink,
  PumpLink,
  SimulationResult,
  TimestepResult,
} from './types.ts';
import { formatHourLabel, getUnitConversion } from './units.ts';
import { resolveEffectiveDemandConfig } from './demandScenarios.ts';
import { resolveCustomerAllocationSplits } from './spatialDemandAllocator.ts';
import { getUtmZoneInfo } from './utmProjection.ts';

export const ZEECDEV_HEADER_COMMENT =
  '; Indopanet — Simulasi Hidrolika Jaringan Air Minum Indonesia | Copyright (c) ZeecDev (MIT License)';

export interface ExportInpOptions {
  forSimulation?: boolean;
  /** Optional pre-computed reachable node IDs from Reservoirs/Tanks (excludes disconnected islands during simulation). */
  reachableNodeIds?: Set<string>;
  /** Optional pre-computed reachable link IDs (excludes disconnected islands & self-loops during simulation). */
  reachableLinkIds?: Set<string>;
}

export interface HydraulicConnectivityAnalysis {
  reachableNodeIds: Set<string>;
  reachableLinkIds: Set<string>;
  disconnectedNodeIds: string[];
  disconnectedLinkIds: string[];
  selfLoopLinkIds: string[];
  sourceNodeIds: string[];
}

/**
 * Fast O(V + E) BFS from all active Reservoirs & Tanks to identify the solvable connected
 * hydraulic subnetwork vs. isolated nodes / disconnected islands / self-loops.
 */
export function analyzeHydraulicConnectivity(
  network: HydraulicNetwork
): HydraulicConnectivityAnalysis {
  const activeNodes: Record<string, NetworkNode> = {};
  for (const [id, n] of Object.entries(network.nodes)) {
    if (n.enabled === false) continue;
    activeNodes[id] = n;
  }

  const selfLoopLinkIds: string[] = [];
  const validActiveLinks: Array<{ id: string; fromNode: string; toNode: string }> = [];
  const adj = new Map<string, Array<{ to: string; linkId: string }>>();

  for (const l of Object.values(network.links)) {
    if (l.enabled === false) continue;
    if (!activeNodes[l.fromNode] || !activeNodes[l.toNode]) continue;
    if (l.fromNode === l.toNode) {
      selfLoopLinkIds.push(l.id);
      continue;
    }
    validActiveLinks.push(l);
    let a = adj.get(l.fromNode);
    if (!a) {
      a = [];
      adj.set(l.fromNode, a);
    }
    a.push({ to: l.toNode, linkId: l.id });
    let b = adj.get(l.toNode);
    if (!b) {
      b = [];
      adj.set(l.toNode, b);
    }
    b.push({ to: l.fromNode, linkId: l.id });
  }

  const sourceNodeIds: string[] = [];
  const reachableNodeIds = new Set<string>();
  const queue: string[] = [];

  for (const n of Object.values(activeNodes)) {
    if (n.type === 'reservoir' || n.type === 'tank') {
      sourceNodeIds.push(n.id);
      // Only seed sources that actually have at least one attached link;
      // isolated reservoirs/tanks with 0 links are flagged as disconnected sources.
      if ((adj.get(n.id)?.length ?? 0) > 0) {
        reachableNodeIds.add(n.id);
        queue.push(n.id);
      }
    }
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    const neighbors = adj.get(cur);
    if (!neighbors) continue;
    for (const edge of neighbors) {
      if (!reachableNodeIds.has(edge.to)) {
        reachableNodeIds.add(edge.to);
        queue.push(edge.to);
      }
    }
  }

  const reachableLinkIds = new Set<string>();
  const disconnectedLinkIds: string[] = [];
  for (const l of validActiveLinks) {
    if (reachableNodeIds.has(l.fromNode) && reachableNodeIds.has(l.toNode)) {
      reachableLinkIds.add(l.id);
    } else {
      disconnectedLinkIds.push(l.id);
    }
  }

  const disconnectedNodeIds: string[] = [];
  for (const id of Object.keys(activeNodes)) {
    if (!reachableNodeIds.has(id)) {
      disconnectedNodeIds.push(id);
    }
  }

  return {
    reachableNodeIds,
    reachableLinkIds,
    disconnectedNodeIds,
    disconnectedLinkIds,
    selfLoopLinkIds,
    sourceNodeIds,
  };
}

/**
 * Ensures curve points have finite numbers and strictly increasing X-values
 * (prevents EPANET Error 230: nonincreasing x-values for curve).
 */
export function sanitizeCurvePointsForSim(
  points: Array<{ x: number; y: number }>
): Array<{ x: number; y: number }> {
  const finite = points
    .filter((pt) => Number.isFinite(pt.x) && Number.isFinite(pt.y))
    .map((pt) => ({ x: pt.x, y: pt.y }))
    .sort((a, b) => a.x - b.x);

  const out: Array<{ x: number; y: number }> = [];
  for (const pt of finite) {
    if (out.length === 0) {
      out.push(pt);
    } else {
      const prev = out[out.length - 1];
      if (pt.x > prev.x) {
        out.push(pt);
      } else {
        // Deduplicate identical X values by keeping the later entry only if distinct, else skip
        out[out.length - 1] = pt;
      }
    }
  }
  return out;
}

/**
 * Validates that a pump head curve obeys OWA EPANET 2.2 rules:
 * - 1-point curve: x > 0 and y > 0
 * - Multi-point curve: strictly increasing x >= 0 and strictly decreasing y >= 0
 */
export function isValidPumpHeadCurve(points: Array<{ x: number; y: number }>): boolean {
  const clean = sanitizeCurvePointsForSim(points);
  if (clean.length === 0) return false;
  if (clean.length === 1) {
    return clean[0].x > 0 && clean[0].y > 0;
  }
  for (let i = 0; i < clean.length; i++) {
    if (clean[i].x < 0 || clean[i].y < 0) return false;
    if (i > 0) {
      if (clean[i].x <= clean[i - 1].x) return false;
      if (clean[i].y >= clean[i - 1].y) return false;
    }
  }
  return true;
}

export interface ExportGeoJsonOptions {
  timestep?: TimestepResult;
  includeResults?: boolean;
  selectedAssetKeys?: Set<string>;
  includeCustomerPoints?: boolean;
}

/**
 * Synthesizes valid 3-point curve points from 1-point or 3-point pump configuration.
 */
export function resolvePumpCurvePoints(pump: PumpLink, curves: Record<string, Curve>): Array<{ x: number; y: number }> | null {
  const mode = pump.pumpType || (pump.power && !pump.curveId ? 'constant-power' : 'custom-curve');
  if (mode === 'constant-power') return null;

  if (mode === '1-point' && typeof pump.designFlow === 'number' && typeof pump.designHead === 'number') {
    const qd = Math.max(0.01, pump.designFlow);
    const hd = Math.max(0.1, pump.designHead);
    return [
      { x: 0, y: Number(((4 / 3) * hd).toFixed(3)) },
      { x: Number(qd.toFixed(3)), y: Number(hd.toFixed(3)) },
      { x: Number((2 * qd).toFixed(3)), y: 0 },
    ];
  }

  if (
    mode === '3-point' &&
    typeof pump.shutoffHead === 'number' &&
    typeof pump.designFlow === 'number' &&
    typeof pump.designHead === 'number' &&
    typeof pump.maxFlow === 'number'
  ) {
    return [
      { x: 0, y: pump.shutoffHead },
      { x: pump.designFlow, y: pump.designHead },
      { x: pump.maxFlow, y: pump.maxHead ?? 0 },
    ];
  }

  if (pump.curveId && curves[pump.curveId]?.points?.length) {
    return curves[pump.curveId].points;
  }

  return null;
}

export function exportToInp(network: HydraulicNetwork, opts?: ExportInpOptions): string {
  const forSim = Boolean(opts?.forSimulation);
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const reachNodes = opts?.reachableNodeIds;
  const reachLinks = opts?.reachableLinkIds;

  const activeNodes: Record<string, NetworkNode> = {};
  for (const [id, n] of Object.entries(network.nodes)) {
    if (forSim && n.enabled === false) continue;
    if (forSim && reachNodes && !reachNodes.has(id)) continue;
    activeNodes[id] = n;
  }

  const activeLinks = Object.values(network.links).filter((l) => {
    if (forSim && l.enabled === false) return false;
    if (forSim && l.fromNode === l.toNode) return false;
    if (forSim && reachLinks && !reachLinks.has(l.id)) return false;
    return Boolean(activeNodes[l.fromNode] && activeNodes[l.toNode]);
  });
  const activeLinkIds = new Set<string>(activeLinks.map((l) => l.id));

  const validPatternIds = new Set<string>(
    Object.values(network.patterns)
      .filter((p) => p.multipliers && p.multipliers.length > 0)
      .map((p) => p.id)
  );
  const resolvePat = (patId?: string): string => {
    if (!patId) return '';
    if (!forSim) return patId;
    return validPatternIds.has(patId) ? patId : '';
  };

  const extraAutoCurves: Record<string, Curve> = {};
  const pumpCurveRefByLink: Record<string, string | undefined> = {};

  const baseValidCurveIds = new Set<string>(
    Object.values(network.curves)
      .filter((c) => sanitizeCurvePointsForSim(c.points || []).length > 0)
      .map((c) => c.id)
  );
  const validPumpCurveIds = new Set<string>(
    Object.values(network.curves)
      .filter((c) => isValidPumpHeadCurve(c.points || []))
      .map((c) => c.id)
  );

  for (const l of activeLinks) {
    if (l.type !== 'pump') continue;
    const mode = l.pumpType || (l.power && !l.curveId ? 'constant-power' : 'custom-curve');
    if (mode === 'constant-power') {
      pumpCurveRefByLink[l.id] = undefined;
    } else if ((mode === '1-point' || mode === '3-point') && !l.curveId) {
      const pts = resolvePumpCurvePoints(l, network.curves);
      if (pts && pts.length > 0 && (!forSim || isValidPumpHeadCurve(pts))) {
        const autoId = `AUTO_CRV_${l.id.replace(/\s+/g, '_')}`;
        extraAutoCurves[autoId] = {
          id: autoId,
          curveType: 'PUMP',
          description: `Auto curve for pump ${l.id}`,
          points: forSim ? sanitizeCurvePointsForSim(pts) : pts,
        };
        pumpCurveRefByLink[l.id] = autoId;
      }
    } else {
      pumpCurveRefByLink[l.id] = !forSim
        ? l.curveId
        : l.curveId && validPumpCurveIds.has(l.curveId)
          ? l.curveId
          : undefined;
    }
  }

  const validCurveIds = new Set<string>([
    ...baseValidCurveIds,
    ...Object.keys(extraAutoCurves),
  ]);

  const demandCfg = resolveEffectiveDemandConfig(network.options, network.demandScenarios);

  // Aggregate customer points per allocated junction if simulating and enabled by active Demand Scenario
  const cpByNode: Record<string, Array<{ demand: number; patternId?: string }>> = {};
  if (forSim && demandCfg.includeCustomerPoints) {
    const cpFactor = demandCfg.categoryMultipliers['Customer Points'] ?? 1;
    Object.values(network.customerPoints ?? {}).forEach((cp) => {
      if (cp.enabled === false) return;
      const splits = resolveCustomerAllocationSplits(cp, activeNodes);
      if (splits.length === 0) return;
      for (const split of splits) {
        if (!cpByNode[split.nodeId]) cpByNode[split.nodeId] = [];
        const weightFactor = cpFactor * split.weight;
        if (cp.demandCategories && cp.demandCategories.length > 0) {
          cp.demandCategories.forEach((dc) => {
            if (dc.baseDemand !== 0) {
              cpByNode[split.nodeId].push({
                demand: dc.baseDemand * weightFactor,
                patternId: dc.patternId || cp.patternId,
              });
            }
          });
        } else if (cp.baseDemand !== 0) {
          cpByNode[split.nodeId].push({
            demand: cp.baseDemand * weightFactor,
            patternId: cp.patternId,
          });
        }
      }
    });
  }

  // Aggregate FAVAD leakage emitter equivalents onto end junctions when forSim
  const extraLeakEmitterByNode: Record<string, number> = {};
  if (forSim) {
    for (const l of activeLinks) {
      if (l.type !== 'pipe') continue;
      const pipe = l as PipeLink;
      const areaMm2Per100m = pipe.leakArea ?? 0;
      if (areaMm2Per100m > 0) {
        // Approximate orifice emitter conversion C = Cd * A_total * sqrt(2g) in active flow units / pressure^0.5
        const lenM = pipe.length * conv.lengthToM;
        const areaM2 = (areaMm2Per100m * (lenM / 100)) * 1e-6;
        const cd = 0.6;
        const emitterM3sPerSqrtM = cd * areaM2 * Math.sqrt(2 * 9.80665);
        const halfFlowUnits = (emitterM3sPerSqrtM * conv.m3sToFlow) / 2;
        if (activeNodes[pipe.fromNode]?.type === 'junction') {
          extraLeakEmitterByNode[pipe.fromNode] =
            (extraLeakEmitterByNode[pipe.fromNode] || 0) + halfFlowUnits;
        }
        if (activeNodes[pipe.toNode]?.type === 'junction') {
          extraLeakEmitterByNode[pipe.toNode] =
            (extraLeakEmitterByNode[pipe.toNode] || 0) + halfFlowUnits;
        }
      }
    }
  }

  const sanitizeTitleLine = (s: string) =>
    s
      .replace(/\r?\n/g, ' ')
      .trim()
      .replace(/^\[+/, '(');

  const lines: string[] = [];
  lines.push(ZEECDEV_HEADER_COMMENT);
  const prefUtm = network.coordinateBounds?.preferredUtmZone;
  const utmZoneMeta = prefUtm && prefUtm !== 'auto' ? getUtmZoneInfo(prefUtm) : undefined;
  if (utmZoneMeta) {
    lines.push(`;CRS\tUTM ${utmZoneMeta.id}\tEPSG:${utmZoneMeta.epsg}`);
  }
  lines.push('[TITLE]');
  lines.push(sanitizeTitleLine(network.name || 'Indopanet Hydraulic Model'));
  if (network.description) {
    const descClean = sanitizeTitleLine(network.description);
    if (descClean) lines.push(descClean);
  }
  lines.push('');

  // [JUNCTIONS]
  lines.push('[JUNCTIONS]');
  lines.push(';ID\tElev\tDemand\tPattern');
  const multiDemands: Array<{ nodeId: string; demand: number; patternId?: string; category?: string }> = [];

  for (const node of Object.values(activeNodes)) {
    if (node.type !== 'junction') continue;
    const jNode = node as JunctionNode;
    const extraCps = cpByNode[jNode.id] || [];
    const extraCats = jNode.demandCategories || [];
    const simExtraCats = forSim && !demandCfg.includeExtraCategories ? [] : extraCats;
    const primaryCatMult = forSim ? (demandCfg.categoryMultipliers['Primary'] ?? 1) : 1;
    const primaryDemand = jNode.baseDemand * primaryCatMult;
    const primaryPattern = resolvePat(jNode.patternId);

    lines.push(`${jNode.id}\t${jNode.elevation}\t${primaryDemand}\t${primaryPattern}\t;`);

    if (forSim) {
      // Include primary demand explicitly in [DEMANDS] only if we also have extra categories or CPs
      if (simExtraCats.length > 0 || extraCps.length > 0) {
        multiDemands.push({
          nodeId: jNode.id,
          demand: primaryDemand,
          patternId: primaryPattern || undefined,
          category: 'Primary',
        });
        simExtraCats.forEach((cat, idx) => {
          const catKey = (cat.categoryName || '').trim() || `Cat_${idx + 1}`;
          const catFactor = demandCfg.categoryMultipliers[catKey] ?? 1;
          multiDemands.push({
            nodeId: jNode.id,
            demand: cat.baseDemand * catFactor,
            patternId: resolvePat(cat.patternId) || undefined,
            category: cat.categoryName || `Cat_${idx + 1}`,
          });
        });
        extraCps.forEach((cp, idx) => {
          multiDemands.push({
            nodeId: jNode.id,
            demand: cp.demand,
            patternId: resolvePat(cp.patternId) || undefined,
            category: `Customer_${idx + 1}`,
          });
        });
      }
    } else if (extraCats.length > 0) {
      multiDemands.push({
        nodeId: jNode.id,
        demand: primaryDemand,
        patternId: jNode.patternId,
        category: 'Primary',
      });
      extraCats.forEach((cat, idx) => {
        multiDemands.push({
          nodeId: jNode.id,
          demand: cat.baseDemand,
          patternId: cat.patternId,
          category: cat.categoryName || `Cat_${idx + 1}`,
        });
      });
    }
  }
  lines.push('');

  // [RESERVOIRS]
  lines.push('[RESERVOIRS]');
  lines.push(';ID\tHead\tPattern');
  for (const node of Object.values(activeNodes)) {
    if (node.type === 'reservoir') {
      lines.push(`${node.id}\t${node.head}\t${resolvePat(node.patternId)}\t;`);
    }
  }
  lines.push('');

  // [TANKS]
  lines.push('[TANKS]');
  lines.push(';ID\tElevation\tInitLevel\tMinLevel\tMaxLevel\tDiameter\tMinVol\tVolCurve\tOverflow');
  for (const node of Object.values(activeNodes)) {
    if (node.type === 'tank') {
      const minLvl = Math.max(0, Number.isFinite(node.minLevel) ? node.minLevel : 0);
      const maxLvl = Math.max(minLvl + 0.01, Number.isFinite(node.maxLevel) ? node.maxLevel : minLvl + 5);
      const initLvl = forSim
        ? Math.min(maxLvl, Math.max(minLvl, Number.isFinite(node.initLevel) ? node.initLevel : minLvl))
        : node.initLevel;
      const diam = forSim ? Math.max(0.01, node.diameter || 10) : node.diameter;
      const volCurve =
        node.volumeCurveId && (!forSim || validCurveIds.has(node.volumeCurveId))
          ? node.volumeCurveId
          : '*';
      const ovf = node.canOverflow ? 'YES' : '';
      lines.push(
        `${node.id}\t${node.elevation}\t${initLvl}\t${minLvl}\t${maxLvl}\t${diam}\t${Math.max(0, node.minVolume || 0)}\t${volCurve}\t${ovf}\t;`
      );
    }
  }
  lines.push('');

  // [PIPES]
  lines.push('[PIPES]');
  lines.push(';ID\tNode1\tNode2\tLength\tDiameter\tRoughness\tMinorLoss\tStatus');
  for (const link of activeLinks) {
    if (link.type === 'pipe') {
      const len = forSim ? Math.max(0.01, link.length || 1) : link.length;
      const diam = forSim ? Math.max(0.01, link.diameter || 100) : link.diameter;
      const rough = forSim ? Math.max(0.0001, link.roughness || 130) : link.roughness;
      lines.push(
        `${link.id}\t${link.fromNode}\t${link.toNode}\t${len}\t${diam}\t${rough}\t${link.minorLoss || 0}\t${link.status}\t;`
      );
    }
  }
  lines.push('');

  // [PUMPS]
  lines.push('[PUMPS]');
  lines.push(';ID\tNode1\tNode2\tParameters');
  for (const link of activeLinks) {
    if (link.type === 'pump') {
      const parts: string[] = [];
      const crvId = pumpCurveRefByLink[link.id];
      if (crvId) parts.push(`HEAD ${crvId}`);
      else if (link.power && link.power > 0) parts.push(`POWER ${link.power}`);
      if (link.speed && link.speed !== 1) parts.push(`SPEED ${link.speed}`);
      const pPat = resolvePat(link.patternId);
      if (pPat) parts.push(`PATTERN ${pPat}`);
      lines.push(`${link.id}\t${link.fromNode}\t${link.toNode}\t${parts.join(' ')}\t;`);
    }
  }
  lines.push('');

  // [VALVES]
  lines.push('[VALVES]');
  lines.push(';ID\tNode1\tNode2\tDiameter\tType\tSetting\tMinorLoss');
  for (const link of activeLinks) {
    if (link.type === 'valve') {
      const diam = forSim ? Math.max(0.01, link.diameter || 150) : link.diameter;
      const settingToken =
        link.valveType === 'GPV' && link.curveId && (!forSim || validCurveIds.has(link.curveId))
          ? link.curveId
          : `${link.setting}`;
      lines.push(
        `${link.id}\t${link.fromNode}\t${link.toNode}\t${diam}\t${link.valveType}\t${settingToken}\t${link.minorLoss || 0}\t;`
      );
    }
  }
  lines.push('');

  // [STATUS] for closed pumps / valves or open/closed valves
  const statusRows = activeLinks.filter(
    (l) =>
      (l.type === 'pump' && l.status === 'Closed') ||
      (l.type === 'valve' && (l.status === 'Closed' || l.status === 'Open'))
  );
  if (statusRows.length > 0) {
    lines.push('[STATUS]');
    lines.push(';ID\tStatus');
    for (const l of statusRows) {
      lines.push(`${l.id}\t${l.status.toUpperCase()}`);
    }
    lines.push('');
  }

  // [DEMANDS]
  if (multiDemands.length > 0) {
    lines.push('[DEMANDS]');
    lines.push(';Junction\tDemand\tPattern\tCategory');
    for (const d of multiDemands) {
      lines.push(
        `${d.nodeId}\t${d.demand}\t${d.patternId || ''}\t;${d.category || ''}`
      );
    }
    lines.push('');
  }

  // [PATTERNS]
  lines.push('[PATTERNS]');
  lines.push(';ID\tMultipliers');
  for (const pat of Object.values(network.patterns)) {
    if (!pat.multipliers.length) continue;
    for (let i = 0; i < pat.multipliers.length; i += 6) {
      const chunk = pat.multipliers.slice(i, i + 6).join('\t');
      lines.push(`${pat.id}\t${chunk}`);
    }
  }
  lines.push('');

  // [CURVES]
  lines.push('[CURVES]');
  lines.push(';ID\tX-Value\tY-Value');
  const allCurves = [...Object.values(network.curves), ...Object.values(extraAutoCurves)];
  for (const curve of allCurves) {
    const pts = forSim ? sanitizeCurvePointsForSim(curve.points || []) : curve.points || [];
    if (!pts.length) continue;
    lines.push(`;${curve.curveType}: ${curve.description}`);
    for (const pt of pts) {
      lines.push(`${curve.id}\t${pt.x}\t${pt.y}`);
    }
  }
  lines.push('');

  const referencesExcludedAsset = (text: string): boolean => {
    if (!forSim) return false;
    const nodeRe = /\b(?:NODE|JUNCTION|TANK|RESERVOIR)\s+(\S+)/gi;
    let m: RegExpExecArray | null;
    while ((m = nodeRe.exec(text)) !== null) {
      const id = m[1];
      if (network.nodes[id] && !activeNodes[id]) return true;
    }
    const linkRe = /\b(?:LINK|PIPE|PUMP|VALVE)\s+(\S+)/gi;
    while ((m = linkRe.exec(text)) !== null) {
      const id = m[1];
      if (network.links[id] && !activeLinkIds.has(id)) return true;
    }
    return false;
  };

  if (network.controls.length > 0) {
    const validCtrls = network.controls.filter(
      (ctrl) => ctrl.enabled && !referencesExcludedAsset(ctrl.text)
    );
    if (validCtrls.length > 0) {
      lines.push('[CONTROLS]');
      for (const ctrl of validCtrls) {
        lines.push(ctrl.text);
      }
      lines.push('');
    }
  }

  if ((network.rules?.length ?? 0) > 0) {
    const validRules = (network.rules ?? []).filter(
      (r) => r.enabled && !referencesExcludedAsset(r.text)
    );
    if (validRules.length > 0) {
      lines.push('[RULES]');
      for (const r of validRules) {
        lines.push(r.text);
        lines.push('');
      }
    }
  }

  // [EMITTERS]
  const emitterRows: Array<{ id: string; coeff: number }> = [];
  for (const node of Object.values(activeNodes)) {
    if (node.type !== 'junction') continue;
    const baseEmit = typeof node.emitterCoeff === 'number' && node.emitterCoeff > 0 ? node.emitterCoeff : 0;
    const leakEmit = extraLeakEmitterByNode[node.id] || 0;
    const totalEmit = baseEmit + leakEmit;
    if (totalEmit > 0) {
      emitterRows.push({ id: node.id, coeff: Number(totalEmit.toFixed(6)) });
    }
  }
  if (emitterRows.length > 0) {
    lines.push('[EMITTERS]');
    lines.push(';Junction\tFlowCoeff');
    for (const er of emitterRows) {
      lines.push(`${er.id}\t${er.coeff}`);
    }
    lines.push('');
  }

  // [QUALITY]
  const initQualNodes = Object.values(activeNodes).filter(
    (n) => typeof n.initQuality === 'number' && n.initQuality > 0
  );
  if (initQualNodes.length > 0) {
    lines.push('[QUALITY]');
    lines.push(';Node\tInitQual');
    for (const n of initQualNodes) {
      lines.push(`${n.id}\t${n.initQuality}`);
    }
    lines.push('');
  }

  // [SOURCES]
  const sourceNodes = Object.values(activeNodes).filter(
    (n) => n.chemicalSource && n.chemicalSource.strength > 0
  );
  if (sourceNodes.length > 0) {
    lines.push('[SOURCES]');
    lines.push(';Node\tType\tQuality\tPattern');
    for (const n of sourceNodes) {
      if (n.chemicalSource) {
        lines.push(
          `${n.id}\t${n.chemicalSource.type}\t${n.chemicalSource.strength}\t${resolvePat(n.chemicalSource.patternId)}`
        );
      }
    }
    lines.push('');
  }

  // [MIXING]
  const tanksWithMixing = Object.values(activeNodes).filter(
    (n) => n.type === 'tank' && (n.mixingModel && n.mixingModel !== 'MIXED')
  );
  if (tanksWithMixing.length > 0) {
    lines.push('[MIXING]');
    lines.push(';Tank\tModel\tFraction');
    for (const n of tanksWithMixing) {
      if (n.type === 'tank' && n.mixingModel) {
        lines.push(
          `${n.id}\t${n.mixingModel}\t${n.mixingModel === '2COMP' ? (n.mixingFraction ?? 0.5) : ''}`
        );
      }
    }
    lines.push('');
  }

  // [REACTIONS]
  lines.push('[REACTIONS]');
  lines.push(`Order Bulk\t${network.options.bulkOrder ?? 1}`);
  lines.push(`Order Wall\t${network.options.wallOrder ?? 1}`);
  lines.push(`Order Tank\t${network.options.tankOrder ?? 1}`);
  lines.push(`Global Bulk\t${network.options.defaultBulkCoeff ?? -0.5}`);
  lines.push(`Global Wall\t${network.options.defaultWallCoeff ?? -0.1}`);
  if (typeof network.options.limitingPotential === 'number' && network.options.limitingPotential > 0) {
    lines.push(`Limiting Potential\t${network.options.limitingPotential}`);
  }
  if (typeof network.options.roughnessCorrelation === 'number' && network.options.roughnessCorrelation !== 0) {
    lines.push(`Roughness Correlation\t${network.options.roughnessCorrelation}`);
  }
  for (const l of activeLinks) {
    if (l.type === 'pipe') {
      if (typeof l.bulkCoeff === 'number') lines.push(`Bulk\t${l.id}\t${l.bulkCoeff}`);
      if (typeof l.wallCoeff === 'number') lines.push(`Wall\t${l.id}\t${l.wallCoeff}`);
    }
  }
  lines.push('');

  // [ENERGY]
  lines.push('[ENERGY]');
  lines.push(`Global Efficiency\t${network.options.pumpEfficiencyDefault ?? 75}`);
  lines.push(`Global Price\t${network.options.energyCostPerKwh ?? 1445}`);
  const globalEnergyPat = resolvePat(network.options.energyPricePatternId);
  if (globalEnergyPat) {
    lines.push(`Global Pattern\t${globalEnergyPat}`);
  }
  lines.push(`Demand Charge\t${network.options.demandCharge ?? 0}`);
  for (const l of activeLinks) {
    if (l.type === 'pump') {
      if (l.efficiencyCurveId && (!forSim || validCurveIds.has(l.efficiencyCurveId))) {
        lines.push(`Pump\t${l.id}\tEfficiency\t${l.efficiencyCurveId}`);
      }
      if (typeof l.energyPrice === 'number') lines.push(`Pump\t${l.id}\tPrice\t${l.energyPrice}`);
      const pEnergyPat = resolvePat(l.energyPatternId);
      if (pEnergyPat) lines.push(`Pump\t${l.id}\tPattern\t${pEnergyPat}`);
    }
  }
  lines.push('');

  // [TIMES]
  const safeHydStep = Math.max(1 / 60, network.options.hydraulicTimestepHours || 1);
  const safePatStep = Math.max(1 / 60, network.options.patternTimestepHours || 1);
  const safeRepStep = Math.max(1 / 60, network.options.reportTimestepHours ?? safeHydStep);
  lines.push('[TIMES]');
  lines.push(`Duration\t${formatHourLabel(Math.max(0, network.options.durationHours || 0))}`);
  lines.push(`Hydraulic Timestep\t${formatHourLabel(safeHydStep)}`);
  lines.push(`Pattern Timestep\t${formatHourLabel(safePatStep)}`);
  lines.push(`Pattern Start\t${formatHourLabel(Math.max(0, network.options.patternStartHours ?? 0))}`);
  lines.push(`Report Timestep\t${formatHourLabel(safeRepStep)}`);
  lines.push(`Report Start\t${formatHourLabel(Math.max(0, network.options.reportStartHours ?? 0))}`);
  if (typeof network.options.qualityTimestepHours === 'number' && network.options.qualityTimestepHours > 0) {
    lines.push(`Quality Timestep\t${formatHourLabel(network.options.qualityTimestepHours)}`);
  }
  if (typeof network.options.ruleTimestepHours === 'number' && network.options.ruleTimestepHours > 0) {
    lines.push(`Rule Timestep\t${formatHourLabel(network.options.ruleTimestepHours)}`);
  }
  if (network.options.startClockTime) {
    lines.push(`Start ClockTime\t${network.options.startClockTime}`);
  }
  lines.push('');

  // [REPORT]
  lines.push('[REPORT]');
  lines.push('Page\t0');
  lines.push(`Status\t${network.options.statusReport ?? 'FULL'}`);
  lines.push('Summary\tYES');
  lines.push(`Energy\t${network.options.reportEnergy === false ? 'NO' : 'YES'}`);
  if (forSim) {
    const assetCount = Object.keys(network.nodes).length + Object.keys(network.links).length;
    const repStep = Math.max(
      1 / 60,
      network.options.reportTimestepHours ?? network.options.hydraulicTimestepHours ?? 1
    );
    const totalSteps = Math.max(1, Math.floor((network.options.durationHours || 0) / repStep) + 1);
    if (assetCount * totalSteps <= 6000) {
      lines.push('Nodes\tALL');
      lines.push('Links\tALL');
    }
  }
  lines.push('');

  // [OPTIONS]
  lines.push('[OPTIONS]');
  lines.push(`Units\t${network.options.flowUnits}`);
  lines.push(`Headloss\t${network.options.headlossFormula}`);
  lines.push(`Specific Gravity\t${network.options.specificGravity}`);
  lines.push(`Viscosity\t${network.options.viscosity}`);
  lines.push(`Trials\t${network.options.trials}`);
  lines.push(`Accuracy\t${network.options.accuracy}`);
  if (network.options.unbalanced === 'STOP') {
    lines.push('Unbalanced\tSTOP');
  } else {
    lines.push(`Unbalanced\tCONTINUE ${network.options.extraTrials ?? 10}`);
  }
  if (network.options.demandModel === 'PDA') {
    lines.push('Demand Model\tPDA');
    lines.push(`Minimum Pressure\t${network.options.minimumPressure ?? 0}`);
    lines.push(`Required Pressure\t${network.options.requiredPressure ?? 10}`);
    lines.push(`Pressure Exponent\t${network.options.pressureExponent ?? 0.5}`);
  } else {
    lines.push('Demand Model\tDDA');
  }
  const defPat = resolvePat(network.options.defaultPatternId);
  if (defPat) {
    lines.push(`Pattern\t${defPat}`);
  }
  lines.push(`Emitter Exponent\t${network.options.emitterExponent ?? 0.5}`);
  lines.push(`Demand Multiplier\t${network.options.demandMultiplier}`);
  if (typeof network.options.maxHeadError === 'number' && network.options.maxHeadError > 0) {
    lines.push(`HeadError\t${network.options.maxHeadError}`);
  }
  if (typeof network.options.maxFlowChange === 'number' && network.options.maxFlowChange > 0) {
    lines.push(`FlowChange\t${network.options.maxFlowChange}`);
  }
  lines.push(`Checkfreq\t${network.options.statusCheckFreq ?? 2}`);
  lines.push(`Maxcheck\t${network.options.maxStatusCheck ?? 10}`);
  lines.push(`Damplimit\t${network.options.dampingLimit ?? 0}`);
  lines.push(`Tolerance\t${network.options.qualityTolerance ?? 0.01}`);
  if (typeof network.options.diffusivity === 'number' && network.options.diffusivity !== 1) {
    lines.push(`Diffusivity\t${network.options.diffusivity}`);
  }

  if (network.options.qualityType === 'TRACE') {
    const traceTarget =
      network.options.traceNodeId ||
      Object.values(activeNodes).find((n) => n.type === 'reservoir')?.id ||
      '';
    lines.push(traceTarget ? `Quality\tTRACE ${traceTarget}` : 'Quality\tNONE');
  } else {
    lines.push(
      `Quality\t${
        network.options.qualityType === 'CHEMICAL'
          ? `${network.options.chemicalName || 'Chlorine'} ${network.options.massUnits || 'mg/L'}`
          : network.options.qualityType
      }`
    );
  }
  lines.push('');

  lines.push('[COORDINATES]');
  lines.push(';Node\tX-Coord\tY-Coord');
  for (const node of Object.values(activeNodes)) {
    lines.push(`${node.id}\t${node.lng.toFixed(6)}\t${node.lat.toFixed(6)}`);
  }
  lines.push('');

  lines.push('[VERTICES]');
  lines.push(';Link\tX-Coord\tY-Coord');
  for (const link of activeLinks) {
    for (const v of link.vertices) {
      lines.push(`${link.id}\t${v.lng.toFixed(6)}\t${v.lat.toFixed(6)}`);
    }
  }
  lines.push('');

  const tagLines: string[] = [];
  for (const node of Object.values(activeNodes)) {
    const cleanTag = (node.tag || '').replace(/[\r\n\t]+/g, ' ').trim();
    if (cleanTag) {
      tagLines.push(`NODE\t${node.id}\t${cleanTag}`);
    }
  }
  for (const link of activeLinks) {
    const cleanTag = (link.tag || '').replace(/[\r\n\t]+/g, ' ').trim();
    if (cleanTag) {
      tagLines.push(`LINK\t${link.id}\t${cleanTag}`);
    }
  }
  if (tagLines.length > 0) {
    lines.push('[TAGS]');
    lines.push(';Object\tID\tTag');
    lines.push(...tagLines);
    lines.push('');
  }

  const labelItems = network.mapLabels || [];
  if (labelItems.length > 0) {
    lines.push('[LABELS]');
    lines.push(';X-Coord\tY-Coord\tLabel\tAnchor Node');
    for (const lbl of labelItems) {
      const cleanText = (lbl.text || '').replace(/[\r\n]+/g, ' ').replace(/"/g, '""').trim();
      if (!cleanText || !Number.isFinite(lbl.lng) || !Number.isFinite(lbl.lat)) continue;
      const anchor = lbl.anchorNodeId && activeNodes[lbl.anchorNodeId] ? `\t${lbl.anchorNodeId}` : '';
      lines.push(`${lbl.lng.toFixed(6)}\t${lbl.lat.toFixed(6)}\t"${cleanText}"${anchor}`);
    }
    lines.push('');
  }

  lines.push('[END]');

  return lines.join('\n');
}

export function exportToGeoJSON(
  network: HydraulicNetwork,
  timestepOrOptions?: TimestepResult | ExportGeoJsonOptions
): string {
  let timestep: TimestepResult | undefined;
  let includeResults = true;
  let selectedSet: Set<string> | undefined;
  let includeCustomerPoints = false;

  if (timestepOrOptions && 'timesteps' in timestepOrOptions === false && ('nodes' in timestepOrOptions || 'links' in timestepOrOptions)) {
    timestep = timestepOrOptions as TimestepResult;
  } else if (timestepOrOptions) {
    const o = timestepOrOptions as ExportGeoJsonOptions;
    timestep = o.timestep;
    includeResults = o.includeResults ?? true;
    selectedSet = o.selectedAssetKeys;
    includeCustomerPoints = Boolean(o.includeCustomerPoints);
  }

  const features: Array<Record<string, unknown>> = [];

  for (const link of Object.values(network.links)) {
    if (selectedSet && !selectedSet.has(`link:${link.id}`)) continue;
    const fromNode = network.nodes[link.fromNode];
    const toNode = network.nodes[link.toNode];
    if (!fromNode || !toNode) continue;

    const coords: number[][] = [
      [Number(fromNode.lng.toFixed(7)), Number(fromNode.lat.toFixed(7))],
      ...link.vertices.map((v) => [Number(v.lng.toFixed(7)), Number(v.lat.toFixed(7))]),
      [Number(toNode.lng.toFixed(7)), Number(toNode.lat.toFixed(7))],
    ];
    const res = includeResults ? timestep?.links[link.id] : undefined;

    features.push({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: coords,
      },
      properties: {
        id: link.id,
        category: 'link',
        linkType: link.type,
        enabled: link.enabled !== false,
        fromNode: link.fromNode,
        toNode: link.toNode,
        tag: link.tag || undefined,
        description: link.description || undefined,
        length: link.type === 'pipe' ? link.length : undefined,
        diameter: link.type !== 'pump' ? link.diameter : undefined,
        roughness: link.type === 'pipe' ? link.roughness : undefined,
        material: link.type === 'pipe' ? link.material : undefined,
        installYear: link.type === 'pipe' ? link.installYear : undefined,
        leakArea: link.type === 'pipe' ? link.leakArea : undefined,
        leakExpansion: link.type === 'pipe' ? link.leakExpansion : undefined,
        flow: res ? Number(res.flow.toFixed(4)) : undefined,
        velocity: res ? Number(res.velocity.toFixed(4)) : undefined,
        unitHeadloss: res ? Number(res.unitHeadloss.toFixed(4)) : undefined,
        headloss: res ? Number(res.headloss.toFixed(4)) : undefined,
        status: res ? res.status : link.status,
        ...(link.customAttributes || {}),
      },
    });
  }

  for (const node of Object.values(network.nodes)) {
    if (selectedSet && !selectedSet.has(`node:${node.id}`)) continue;
    const res = includeResults ? timestep?.nodes[node.id] : undefined;
    features.push({
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [Number(node.lng.toFixed(7)), Number(node.lat.toFixed(7))],
      },
      properties: {
        id: node.id,
        category: 'node',
        nodeType: node.type,
        enabled: node.enabled !== false,
        elevation: node.elevation,
        tag: node.tag || undefined,
        description: node.description || undefined,
        baseDemand: node.type === 'junction' ? node.baseDemand : undefined,
        head: res ? Number(res.head.toFixed(4)) : undefined,
        pressure: res ? Number(res.pressure.toFixed(4)) : undefined,
        demand: res ? Number(res.demand.toFixed(4)) : undefined,
        waterAge: res ? Number(res.waterAge.toFixed(3)) : undefined,
        quality: res ? Number(res.quality.toFixed(4)) : undefined,
        ...(node.customAttributes || {}),
      },
    });
  }

  if (includeCustomerPoints) {
    for (const cp of Object.values(network.customerPoints ?? {})) {
      if (selectedSet && !selectedSet.has(`customer:${cp.id}`)) continue;
      features.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [Number(cp.lng.toFixed(7)), Number(cp.lat.toFixed(7))],
        },
        properties: {
          id: cp.id,
          category: 'customer',
          label: cp.label,
          customerNumber: cp.customerNumber || undefined,
          tariffClass: cp.tariffClass || undefined,
          monthlyUsageM3: cp.monthlyUsageM3,
          baseDemand: cp.baseDemand,
          allocatedNodeId: cp.allocatedNodeId || undefined,
          allocatedPipeId: cp.allocatedPipeId || undefined,
          zone: cp.zone || undefined,
          enabled: cp.enabled !== false,
          ...(cp.customAttributes || {}),
        },
      });
    }
  }

  const geoPrefUtm = network.coordinateBounds?.preferredUtmZone;
  const geoUtmMeta = geoPrefUtm && geoPrefUtm !== 'auto' ? getUtmZoneInfo(geoPrefUtm) : undefined;
  return JSON.stringify(
    {
      type: 'FeatureCollection',
      name: network.name,
      copyright: 'Copyright (c) ZeecDev (MIT License) - Indopanet',
      crs: { type: 'name', properties: { name: 'urn:ogc:def:crs:OGC:1.3:CRS84' } },
      ...(geoUtmMeta ? { utmZone: geoUtmMeta.id, utmEpsg: geoUtmMeta.epsg } : {}),
      features,
    },
    null,
    2
  );
}

export function exportResultsCSV(
  network: HydraulicNetwork,
  simResult: SimulationResult,
  timestepIndex: number,
  lang: 'id' | 'en' = 'id'
): string {
  const ts = simResult.timesteps[timestepIndex] ?? simResult.timesteps[0];
  if (!ts) return '';

  const rows: string[] = [];
  rows.push(`# Indopanet Hydraulic Simulation Report - ${network.name} (${ts.timeLabel})`);
  rows.push(`# Copyright (c) ZeecDev (MIT Open Source Edition) | Engine: ${simResult.engineUsed}`);
  rows.push('');
  rows.push(
    lang === 'en'
      ? 'NODE_ID,Type,Elevation,Demand,Head,Pressure,WaterAge_hr,Quality'
      : 'ELEMEN_NODE,Tipe,Elevasi,Demand,Head,Tekanan,Umur_Air_jam,Kualitas'
  );
  for (const node of Object.values(network.nodes)) {
    const r = ts.nodes[node.id];
    rows.push(
      `${node.id},${node.type},${node.elevation},${r ? r.demand.toFixed(3) : ''},${r ? r.head.toFixed(3) : ''},${r ? r.pressure.toFixed(3) : ''},${r ? r.waterAge.toFixed(2) : ''},${r ? r.quality.toFixed(3) : ''}`
    );
  }
  rows.push('');
  rows.push(
    lang === 'en'
      ? 'LINK_ID,Type,From,To,Length,Diameter,Flow,Velocity,UnitHeadloss,Status'
      : 'ELEMEN_LINK,Tipe,Dari,Ke,Panjang,Diameter,Debit,Kecepatan,Headloss_Unit,Status'
  );
  for (const link of Object.values(network.links)) {
    const r = ts.links[link.id];
    const len = link.type === 'pipe' ? link.length : 0;
    const dia = link.type !== 'pump' ? link.diameter : 0;
    rows.push(
      `${link.id},${link.type},${link.fromNode},${link.toNode},${len},${dia},${r ? r.flow.toFixed(3) : ''},${r ? r.velocity.toFixed(3) : ''},${r ? r.unitHeadloss.toFixed(3) : ''},${r ? r.status : link.status}`
    );
  }
  return rows.join('\n');
}
