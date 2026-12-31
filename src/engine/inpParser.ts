import {
  ChemicalSourceType,
  ControlRule,
  Curve,
  FlowUnits,
  HeadlossFormula,
  HydraulicNetwork,
  LatLngPoint,
  NetworkLink,
  NetworkNode,
  Pattern,
  PipeStatus,
  SimulationOptions,
  ValveType,
} from './types';
import { DEFAULT_PIPE_LIBRARY } from './pipeLibraryPresets';
import { getUtmZoneInfo, utmToLatLng } from './utmProjection';

function stripComments(line: string): string {
  const idx = line.indexOf(';');
  return (idx >= 0 ? line.slice(0, idx) : line).trim();
}

function parseNum(raw: string | undefined, fallback: number): number {
  if (raw === undefined || raw === '') return fallback;
  const v = parseFloat(raw);
  return Number.isFinite(v) ? v : fallback;
}

function parseTimeToHours(raw: string): number {
  const s = raw.trim();
  if (s.includes(':')) {
    const parts = s.split(':').map(Number);
    const hh = Number.isFinite(parts[0]) ? parts[0] : 0;
    const mm = Number.isFinite(parts[1]) ? parts[1] : 0;
    const ss = Number.isFinite(parts[2]) ? parts[2] : 0;
    return hh + mm / 60 + ss / 3600;
  }
  const num = parseFloat(s);
  return Number.isFinite(num) ? num : 0;
}

export function createDefaultOptions(): SimulationOptions {
  return {
    flowUnits: 'LPS',
    pressureUnits: 'm',
    headlossFormula: 'H-W',
    statusReport: 'FULL',
    durationHours: 24,
    hydraulicTimestepHours: 1,
    patternTimestepHours: 1,
    patternStartHours: 0,
    reportTimestepHours: 1,
    reportStartHours: 0,
    qualityTimestepHours: 5 / 60,
    ruleTimestepHours: 6 / 60,
    startClockTime: '12:00 AM',
    demandMultiplier: 1.0,
    demandModel: 'DDA',
    minimumPressure: 0,
    requiredPressure: 10,
    pressureExponent: 0.5,
    emitterExponent: 0.5,
    backflowAllowed: true,
    specificGravity: 1.0,
    viscosity: 1.0,
    trials: 40,
    accuracy: 0.001,
    unbalanced: 'CONTINUE',
    extraTrials: 10,
    maxHeadError: 0,
    maxFlowChange: 0,
    statusCheckFreq: 2,
    maxStatusCheck: 10,
    dampingLimit: 0,
    qualityType: 'AGE',
    chemicalName: 'Chlorine',
    massUnits: 'mg/L',
    traceNodeId: '',
    qualityTolerance: 0.01,
    bulkOrder: 1,
    wallOrder: 1,
    tankOrder: 1,
    defaultBulkCoeff: -0.5,
    defaultWallCoeff: -0.1,
    limitingPotential: 0,
    roughnessCorrelation: 0,
    diffusivity: 1,
    reportEnergy: true,
    energyCostPerKwh: 1445,
    energyPricePatternId: '',
    demandCharge: 0,
    pumpEfficiencyDefault: 75,
  };
}

/**
 * Parses an EPANET 2.2 .inp text file into Indopanet's HydraulicNetwork model.
 * Automatically converts planar/schematic coordinates to valid WGS84 coordinates if needed.
 */
export function parseInpFile(
  inpText: string,
  fallbackName = 'Jaringan Impor',
  parseOpts?: { utmZone?: string }
): HydraulicNetwork {
  const lines = inpText.split(/\r?\n/);
  let currentSection = '';

  const titleLines: string[] = [];
  const nodes: Record<string, NetworkNode> = {};
  const links: Record<string, NetworkLink> = {};
  const patterns: Record<string, Pattern> = {};
  const curves: Record<string, Curve> = {};
  const controls: ControlRule[] = [];
  const rules: ControlRule[] = [];
  const options = createDefaultOptions();
  const rawCoords: Record<string, { x: number; y: number }> = {};
  const rawVertices: Record<string, Array<{ x: number; y: number }>> = {};
  const rawTags: Array<{ kind: 'NODE' | 'LINK'; id: string; tag: string }> = [];
  const rawLabels: Array<{ x: number; y: number; text: string; anchorNodeId?: string }> = [];
  const demandsByJunction: Record<string, Array<{ baseDemand: number; patternId?: string; categoryName?: string }>> = {};

  let activeRuleBlock: string[] = [];
  const flushActiveRule = () => {
    if (activeRuleBlock.length > 0) {
      rules.push({
        id: `RULE_${rules.length + 1}`,
        enabled: true,
        text: activeRuleBlock.join('\n'),
      });
      activeRuleBlock = [];
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith('[')) {
      flushActiveRule();
      const endIdx = trimmed.indexOf(']');
      if (endIdx > 0) {
        currentSection = trimmed.slice(1, endIdx).trim().toUpperCase();
        continue;
      }
    }

    const commentIdx = rawLine.indexOf(';');
    const inlineComment = commentIdx >= 0 ? rawLine.slice(commentIdx + 1).trim() : '';
    const clean = stripComments(rawLine);
    if (!clean) continue;
    const tokens = clean.split(/\s+/);

    switch (currentSection) {
      case 'TITLE': {
        titleLines.push(clean);
        break;
      }
      case 'JUNCTIONS': {
        const id = tokens[0];
        if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') break;
        const elevation = parseNum(tokens[1], 0);
        const baseDemand = parseNum(tokens[2], 0);
        const patternId = tokens[3] || undefined;
        nodes[id] = {
          id,
          type: 'junction',
          lat: -6.9175,
          lng: 107.6191,
          elevation,
          enabled: true,
          baseDemand,
          patternId,
        };
        break;
      }
      case 'DEMANDS': {
        const jId = tokens[0];
        const demandVal = parseFloat(tokens[1]);
        const patId = tokens[2] || undefined;
        if (
          jId &&
          jId !== '__proto__' &&
          jId !== 'constructor' &&
          jId !== 'prototype' &&
          Number.isFinite(demandVal)
        ) {
          if (!demandsByJunction[jId]) demandsByJunction[jId] = [];
          demandsByJunction[jId].push({
            baseDemand: demandVal,
            patternId: patId,
            categoryName: inlineComment || undefined,
          });
        }
        break;
      }
      case 'RESERVOIRS': {
        const id = tokens[0];
        if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') break;
        const head = parseNum(tokens[1], 0);
        const patternId = tokens[2] || undefined;
        nodes[id] = {
          id,
          type: 'reservoir',
          lat: -6.9175,
          lng: 107.6191,
          elevation: head,
          enabled: true,
          head,
          patternId,
        };
        break;
      }
      case 'TANKS': {
        const id = tokens[0];
        if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') break;
        const elevation = parseNum(tokens[1], 0);
        const initLevel = parseNum(tokens[2], 2);
        const minLevel = parseNum(tokens[3], 0);
        const maxLevel = parseNum(tokens[4], Math.max(initLevel, 5));
        const diameter = Math.max(0.01, parseNum(tokens[5], 10));
        const minVolume = parseNum(tokens[6], 0);
        const rawCurve = tokens[7];
        const volumeCurveId = rawCurve && rawCurve !== '*' ? rawCurve : undefined;
        const overflowRaw = (tokens[8] || '').toUpperCase();
        nodes[id] = {
          id,
          type: 'tank',
          lat: -6.9175,
          lng: 107.6191,
          elevation,
          enabled: true,
          initLevel,
          minLevel,
          maxLevel,
          diameter,
          minVolume,
          volumeCurveId,
          canOverflow: overflowRaw === 'YES',
        };
        break;
      }
      case 'PIPES': {
        const id = tokens[0];
        const fromNode = tokens[1];
        const toNode = tokens[2];
        if (!id || !fromNode || !toNode || id === '__proto__' || id === 'constructor' || id === 'prototype') break;
        const length = Math.max(0.01, parseNum(tokens[3], 100));
        const diameter = Math.max(0.01, parseNum(tokens[4], 150));
        const roughness = Math.max(0.0001, parseNum(tokens[5], 130));
        const minorLoss = parseNum(tokens[6], 0);
        const rawStat = (tokens[7] || 'Open').toUpperCase();
        const status: PipeStatus =
          rawStat === 'CLOSED' ? 'Closed' : rawStat === 'CV' ? 'CV' : 'Open';
        links[id] = {
          id,
          type: 'pipe',
          fromNode,
          toNode,
          vertices: [],
          enabled: true,
          length,
          diameter,
          roughness,
          minorLoss,
          status,
        };
        break;
      }
      case 'PUMPS': {
        const id = tokens[0];
        const fromNode = tokens[1];
        const toNode = tokens[2];
        if (!id || !fromNode || !toNode || id === '__proto__' || id === 'constructor' || id === 'prototype') break;
        let curveId: string | undefined;
        let power: number | undefined;
        let speed = 1;
        let patternId: string | undefined;

        for (let i = 3; i < tokens.length; i += 2) {
          const key = tokens[i].toUpperCase();
          const val = tokens[i + 1];
          if (!val) break;
          if (key === 'HEAD') curveId = val;
          else if (key === 'POWER') {
            const pVal = parseFloat(val);
            if (Number.isFinite(pVal) && pVal > 0) power = pVal;
          } else if (key === 'SPEED') {
            const sVal = parseFloat(val);
            if (Number.isFinite(sVal) && sVal >= 0) speed = sVal;
          } else if (key === 'PATTERN') patternId = val;
        }
        links[id] = {
          id,
          type: 'pump',
          fromNode,
          toNode,
          vertices: [],
          enabled: true,
          pumpType: curveId ? 'custom-curve' : power ? 'constant-power' : 'custom-curve',
          curveId,
          power,
          speed,
          patternId,
          status: 'Open',
          efficiency: options.pumpEfficiencyDefault || 75,
        };
        break;
      }
      case 'VALVES': {
        const id = tokens[0];
        const fromNode = tokens[1];
        const toNode = tokens[2];
        if (!id || !fromNode || !toNode || id === '__proto__' || id === 'constructor' || id === 'prototype') break;
        const diameter = Math.max(0.01, parseNum(tokens[3], 150));
        const valveType = (tokens[4]?.toUpperCase() || 'PRV') as ValveType;
        const rawSetting = tokens[5] || '';
        const setting = parseNum(rawSetting, 0);
        const curveId = valveType === 'GPV' && rawSetting ? rawSetting : undefined;
        const minorLoss = parseNum(tokens[6], 0);
        links[id] = {
          id,
          type: 'valve',
          fromNode,
          toNode,
          vertices: [],
          enabled: true,
          valveType,
          diameter,
          setting,
          curveId,
          minorLoss,
          status: 'Active',
        };
        break;
      }
      case 'PATTERNS': {
        const id = tokens[0];
        if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') break;
        const mults = tokens.slice(1).map(Number).filter((v) => Number.isFinite(v));
        if (!patterns[id]) {
          patterns[id] = { id, description: `Pola ${id}`, category: 'demand', multipliers: [] };
        }
        patterns[id].multipliers.push(...mults);
        break;
      }
      case 'CURVES': {
        const id = tokens[0];
        if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') break;
        const x = parseFloat(tokens[1]);
        const y = parseFloat(tokens[2]);
        if (!curves[id]) {
          curves[id] = { id, curveType: 'PUMP', description: `Kurva ${id}`, points: [] };
        }
        if (Number.isFinite(x) && Number.isFinite(y)) {
          curves[id].points.push({ x, y });
        }
        break;
      }
      case 'CONTROLS': {
        controls.push({
          id: `CTRL_${controls.length + 1}`,
          enabled: true,
          text: clean,
        });
        break;
      }
      case 'RULES': {
        if (/^RULE\b/i.test(clean) && activeRuleBlock.length > 0) {
          flushActiveRule();
        }
        activeRuleBlock.push(clean);
        break;
      }
      case 'MIXING': {
        const nid = tokens[0];
        const modelRaw = (tokens[1] || 'MIXED').toUpperCase();
        const frac = parseFloat(tokens[2]);
        const node = Object.prototype.hasOwnProperty.call(nodes, nid) ? nodes[nid] : undefined;
        if (
          node &&
          node.type === 'tank' &&
          (modelRaw === 'MIXED' || modelRaw === '2COMP' || modelRaw === 'FIFO' || modelRaw === 'LIFO')
        ) {
          node.mixingModel = modelRaw;
          if (Number.isFinite(frac)) node.mixingFraction = frac;
        }
        break;
      }
      case 'REACTIONS': {
        const joined = tokens.join(' ').toUpperCase();
        if (joined.startsWith('GLOBAL BULK')) {
          const val = parseFloat(tokens[2]);
          if (Number.isFinite(val)) options.defaultBulkCoeff = val;
        } else if (joined.startsWith('GLOBAL WALL')) {
          const val = parseFloat(tokens[2]);
          if (Number.isFinite(val)) options.defaultWallCoeff = val;
        } else if (joined.startsWith('ORDER BULK')) {
          const val = parseFloat(tokens[2]);
          if (Number.isFinite(val)) options.bulkOrder = val;
        } else if (joined.startsWith('ORDER WALL')) {
          const val = parseFloat(tokens[2]);
          if (Number.isFinite(val)) options.wallOrder = val;
        } else if (joined.startsWith('ORDER TANK')) {
          const val = parseFloat(tokens[2]);
          if (Number.isFinite(val)) options.tankOrder = val;
        } else if (joined.startsWith('LIMITING POTENTIAL')) {
          const val = parseFloat(tokens[2]);
          if (Number.isFinite(val)) options.limitingPotential = val;
        } else if (joined.startsWith('ROUGHNESS CORRELATION')) {
          const val = parseFloat(tokens[2]);
          if (Number.isFinite(val)) options.roughnessCorrelation = val;
        } else if (
          tokens[0].toUpperCase() === 'BULK' &&
          Object.prototype.hasOwnProperty.call(links, tokens[1]) &&
          links[tokens[1]]?.type === 'pipe'
        ) {
          const val = parseFloat(tokens[2]);
          if (Number.isFinite(val)) (links[tokens[1]] as Extract<NetworkLink, { type: 'pipe' }>).bulkCoeff = val;
        } else if (
          tokens[0].toUpperCase() === 'WALL' &&
          Object.prototype.hasOwnProperty.call(links, tokens[1]) &&
          links[tokens[1]]?.type === 'pipe'
        ) {
          const val = parseFloat(tokens[2]);
          if (Number.isFinite(val)) (links[tokens[1]] as Extract<NetworkLink, { type: 'pipe' }>).wallCoeff = val;
        }
        break;
      }
      case 'ENERGY': {
        const joined = tokens.join(' ').toUpperCase();
        if (joined.startsWith('GLOBAL EFFICIENCY')) {
          const v = parseFloat(tokens[2]);
          if (Number.isFinite(v)) options.pumpEfficiencyDefault = v;
        } else if (joined.startsWith('GLOBAL PRICE')) {
          const v = parseFloat(tokens[2]);
          if (Number.isFinite(v)) options.energyCostPerKwh = v;
        } else if (joined.startsWith('GLOBAL PATTERN')) {
          options.energyPricePatternId = tokens[2] || '';
        } else if (joined.startsWith('DEMAND CHARGE')) {
          const v = parseFloat(tokens[2]);
          if (Number.isFinite(v)) options.demandCharge = v;
        }
        break;
      }
      case 'STATUS': {
        const lid = tokens[0];
        const st = tokens[1]?.toUpperCase();
        if (Object.prototype.hasOwnProperty.call(links, lid) && st) {
          if (links[lid].type === 'pipe' && (st === 'OPEN' || st === 'CLOSED')) {
            (links[lid] as Extract<NetworkLink, { type: 'pipe' }>).status =
              st === 'CLOSED' ? 'Closed' : 'Open';
          } else if (links[lid].type === 'pump' && (st === 'OPEN' || st === 'CLOSED')) {
            (links[lid] as Extract<NetworkLink, { type: 'pump' }>).status =
              st === 'CLOSED' ? 'Closed' : 'Open';
          } else if (links[lid].type === 'valve' && (st === 'OPEN' || st === 'CLOSED' || st === 'ACTIVE')) {
            (links[lid] as Extract<NetworkLink, { type: 'valve' }>).status =
              st === 'CLOSED' ? 'Closed' : st === 'OPEN' ? 'Open' : 'Active';
          }
        }
        break;
      }
      case 'EMITTERS': {
        const nid = tokens[0];
        const coeff = parseFloat(tokens[1]);
        const node = Object.prototype.hasOwnProperty.call(nodes, nid) ? nodes[nid] : undefined;
        if (node && node.type === 'junction' && Number.isFinite(coeff)) {
          node.emitterCoeff = coeff;
        }
        break;
      }
      case 'QUALITY': {
        const nid = tokens[0];
        const q = parseFloat(tokens[1]);
        if (Object.prototype.hasOwnProperty.call(nodes, nid) && Number.isFinite(q)) {
          nodes[nid].initQuality = q;
        }
        break;
      }
      case 'SOURCES': {
        const nid = tokens[0];
        const rawType = (tokens[1] || 'CONCEN').toUpperCase() as ChemicalSourceType;
        const strength = parseFloat(tokens[2]);
        const patId = tokens[3] || undefined;
        if (Object.prototype.hasOwnProperty.call(nodes, nid) && Number.isFinite(strength)) {
          nodes[nid].chemicalSource = {
            type: ['CONCEN', 'MASS', 'SETPOINT', 'FLOWPACED'].includes(rawType) ? rawType : 'CONCEN',
            strength,
            patternId: patId,
          };
        }
        break;
      }
      case 'OPTIONS': {
        const key = tokens[0].toUpperCase();
        const joined = tokens.join(' ').toUpperCase();
        const val = tokens.slice(1).join(' ');
        if (key === 'UNITS') {
          options.flowUnits = val.toUpperCase() as FlowUnits;
          options.pressureUnits = ['CFS', 'GPM', 'MGD', 'IMGD', 'AFD'].includes(options.flowUnits)
            ? 'psi'
            : 'm';
        }
        else if (key === 'HEADLOSS') options.headlossFormula = val.toUpperCase() as HeadlossFormula;
        else if (joined.startsWith('SPECIFIC GRAVITY')) {
          const v = parseFloat(tokens[2]);
          if (Number.isFinite(v) && v > 0) options.specificGravity = v;
        } else if (key === 'VISCOSITY') {
          const v = parseFloat(tokens[1]);
          if (Number.isFinite(v) && v > 0) options.viscosity = v;
        } else if (key === 'TRIALS') {
          const v = parseInt(tokens[1], 10);
          if (Number.isFinite(v) && v > 0) options.trials = v;
        } else if (key === 'ACCURACY') {
          const v = parseFloat(tokens[1]);
          if (Number.isFinite(v) && v > 0) options.accuracy = v;
        } else if (key === 'UNBALANCED') {
          const mode = (tokens[1] || 'CONTINUE').toUpperCase();
          options.unbalanced = mode === 'STOP' ? 'STOP' : 'CONTINUE';
          if (tokens[2]) {
            const v = parseInt(tokens[2], 10);
            if (Number.isFinite(v) && v >= 0) options.extraTrials = v;
          }
        } else if (joined.startsWith('DEMAND MODEL')) {
          options.demandModel = (tokens[2] || 'DDA').toUpperCase() === 'PDA' ? 'PDA' : 'DDA';
        } else if (joined.startsWith('MINIMUM PRESSURE')) {
          const v = parseFloat(tokens[2]);
          if (Number.isFinite(v)) options.minimumPressure = v;
        } else if (joined.startsWith('REQUIRED PRESSURE')) {
          const v = parseFloat(tokens[2]);
          if (Number.isFinite(v)) options.requiredPressure = v;
        } else if (joined.startsWith('PRESSURE EXPONENT')) {
          const v = parseFloat(tokens[2]);
          if (Number.isFinite(v)) options.pressureExponent = v;
        } else if (joined.startsWith('EMITTER EXPONENT')) {
          const v = parseFloat(tokens[2]);
          if (Number.isFinite(v)) options.emitterExponent = v;
        } else if (joined.startsWith('DEMAND MULTIPLIER')) {
          const v = parseFloat(tokens[2]);
          if (Number.isFinite(v) && v >= 0) options.demandMultiplier = v;
        } else if (key === 'HEADERROR') {
          const v = parseFloat(tokens[1]);
          if (Number.isFinite(v)) options.maxHeadError = v;
        } else if (key === 'FLOWCHANGE') {
          const v = parseFloat(tokens[1]);
          if (Number.isFinite(v)) options.maxFlowChange = v;
        } else if (key === 'CHECKFREQ') {
          const v = parseInt(tokens[1], 10);
          if (Number.isFinite(v)) options.statusCheckFreq = v;
        } else if (key === 'MAXCHECK') {
          const v = parseInt(tokens[1], 10);
          if (Number.isFinite(v)) options.maxStatusCheck = v;
        } else if (key === 'DAMPLIMIT') {
          const v = parseFloat(tokens[1]);
          if (Number.isFinite(v)) options.dampingLimit = v;
        } else if (key === 'TOLERANCE') {
          const v = parseFloat(tokens[1]);
          if (Number.isFinite(v)) options.qualityTolerance = v;
        } else if (key === 'DIFFUSIVITY') {
          const v = parseFloat(tokens[1]);
          if (Number.isFinite(v)) options.diffusivity = v;
        } else if (key === 'PATTERN') {
          options.defaultPatternId = tokens[1] || '';
        } else if (key === 'QUALITY') {
          const qType = (tokens[1] || 'NONE').toUpperCase();
          if (qType === 'AGE') options.qualityType = 'AGE';
          else if (qType === 'NONE') options.qualityType = 'NONE';
          else if (qType === 'TRACE') {
            options.qualityType = 'TRACE';
            options.traceNodeId = tokens[2] || '';
          } else {
            options.qualityType = 'CHEMICAL';
            options.chemicalName = tokens[1];
            if (tokens[2] && (tokens[2].toLowerCase() === 'ug/l' || tokens[2].toLowerCase() === 'mg/l')) {
              options.massUnits = tokens[2].toLowerCase() === 'ug/l' ? 'ug/L' : 'mg/L';
            }
          }
        }
        break;
      }
      case 'TIMES': {
        const joined = tokens.join(' ').toUpperCase();
        if (joined.startsWith('DURATION')) {
          options.durationHours = Math.max(0, parseTimeToHours(tokens[1] || '24'));
        } else if (joined.startsWith('HYDRAULIC TIMESTEP')) {
          options.hydraulicTimestepHours = Math.max(1 / 60, parseTimeToHours(tokens[2] || '1'));
        } else if (joined.startsWith('PATTERN TIMESTEP')) {
          options.patternTimestepHours = Math.max(1 / 60, parseTimeToHours(tokens[2] || '1'));
        } else if (joined.startsWith('PATTERN START')) {
          options.patternStartHours = Math.max(0, parseTimeToHours(tokens[2] || '0'));
        } else if (joined.startsWith('REPORT TIMESTEP')) {
          options.reportTimestepHours = Math.max(1 / 60, parseTimeToHours(tokens[2] || '1'));
        } else if (joined.startsWith('REPORT START')) {
          options.reportStartHours = Math.max(0, parseTimeToHours(tokens[2] || '0'));
        } else if (joined.startsWith('QUALITY TIMESTEP')) {
          options.qualityTimestepHours = Math.max(1 / 60, parseTimeToHours(tokens[2] || '0:05'));
        } else if (joined.startsWith('RULE TIMESTEP')) {
          options.ruleTimestepHours = Math.max(1 / 60, parseTimeToHours(tokens[2] || '0:06'));
        } else if (joined.startsWith('START CLOCKTIME')) {
          options.startClockTime = tokens.slice(2).join(' ');
        }
        break;
      }
      case 'REPORT': {
        const key = tokens[0].toUpperCase();
        const val = (tokens[1] || '').toUpperCase();
        if (key === 'STATUS' && (val === 'NO' || val === 'YES' || val === 'FULL')) {
          options.statusReport = val;
        } else if (key === 'ENERGY' && (val === 'YES' || val === 'NO')) {
          options.reportEnergy = val === 'YES';
        }
        break;
      }
      case 'COORDINATES': {
        const id = tokens[0];
        if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') break;
        const x = parseFloat(tokens[1]);
        const y = parseFloat(tokens[2]);
        if (Number.isFinite(x) && Number.isFinite(y)) {
          rawCoords[id] = { x, y };
        }
        break;
      }
      case 'VERTICES': {
        const id = tokens[0];
        if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') break;
        const x = parseFloat(tokens[1]);
        const y = parseFloat(tokens[2]);
        if (Number.isFinite(x) && Number.isFinite(y)) {
          if (!rawVertices[id]) rawVertices[id] = [];
          rawVertices[id].push({ x, y });
        }
        break;
      }
      case 'TAGS': {
        // Format: NODE|LINK  ID  TagText...
        const kind = (tokens[0] || '').toUpperCase();
        const id = tokens[1];
        const tag = tokens.slice(2).join(' ').trim();
        if ((kind === 'NODE' || kind === 'LINK') && id && tag) {
          rawTags.push({ kind, id, tag });
        }
        break;
      }
      case 'LABELS': {
        // Format: X-Coord  Y-Coord  "Label Text"  [AnchorNodeID]
        // Also tolerate unquoted single-word labels: X-Coord Y-Coord Label [Anchor]
        const labelMatch = clean.match(
          /^([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+(?:"((?:[^"]|"")*)"|(\S+))(?:\s+(\S+))?/
        );
        if (labelMatch) {
          const x = parseFloat(labelMatch[1]);
          const y = parseFloat(labelMatch[2]);
          const text = (labelMatch[3] !== undefined
            ? labelMatch[3].replace(/""/g, '"')
            : labelMatch[4] || ''
          ).trim();
          const anchorNodeId = labelMatch[5] ? labelMatch[5].trim() : undefined;
          if (Number.isFinite(x) && Number.isFinite(y) && text) {
            rawLabels.push({ x, y, text, ...(anchorNodeId ? { anchorNodeId } : {}) });
          }
        }
        break;
      }
    }
  }

  // Hydrate [TAGS] onto nodes and links
  for (const t of rawTags) {
    if (t.kind === 'NODE' && Object.prototype.hasOwnProperty.call(nodes, t.id)) {
      nodes[t.id].tag = t.tag;
    } else if (t.kind === 'LINK' && Object.prototype.hasOwnProperty.call(links, t.id)) {
      links[t.id].tag = t.tag;
    }
  }

  // Hydrate multi-demand categories from [DEMANDS]
  for (const [jId, list] of Object.entries(demandsByJunction)) {
    const n = Object.prototype.hasOwnProperty.call(nodes, jId) ? nodes[jId] : undefined;
    if (n && n.type === 'junction' && list.length > 0) {
      n.baseDemand = list[0].baseDemand;
      if (list[0].patternId) n.patternId = list[0].patternId;
      if (list.length > 1) {
        n.demandCategories = list.slice(1).map((d, idx) => ({
          id: `dem_${jId}_${idx + 1}`,
          baseDemand: d.baseDemand,
          patternId: d.patternId,
          categoryName: d.categoryName,
        }));
      }
    }
  }

  // Mark volume curves if referenced by tank
  for (const n of Object.values(nodes)) {
    if (
      n.type === 'tank' &&
      n.volumeCurveId &&
      Object.prototype.hasOwnProperty.call(curves, n.volumeCurveId)
    ) {
      curves[n.volumeCurveId].curveType = 'VOLUME';
    }
  }

  // Detect if coordinates are WGS84
  const coordValues = Object.values(rawCoords);
  let isWGS84 = false;
  if (coordValues.length > 0) {
    const xs = coordValues.map((c) => c.x);
    const ys = coordValues.map((c) => c.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = maxX - minX;
    const spanY = maxY - minY;
    const looksGeographic =
      minX >= -180 &&
      maxX <= 180 &&
      minY >= -85 &&
      maxY <= 85 &&
      spanX > 0 &&
      spanX < 15 &&
      spanY > 0 &&
      spanY < 15 &&
      (minX < 0 || minY < 0 || (minX > 90 && maxX < 145 && minY > -12 && maxY < 10));
    isWGS84 = looksGeographic;
  }

  let isSchematic = false;
  let projectionStatus: 'wgs84' | 'projected-converted' | 'schematic-grid' = 'wgs84';
  let projectionNote = 'Koordinat geografis WGS84 (EPSG:4326) terverifikasi.';
  let preferredUtmZone: string | undefined;
  let displayCrs: 'WGS84' | 'UTM' | undefined;
  let rawProjectedCoords:
    | {
        nodes: Record<string, { x: number; y: number }>;
        vertices: Record<string, Array<{ x: number; y: number }>>;
      }
    | undefined;

  const mapLabels: Array<{ id: string; lat: number; lng: number; text: string; anchorNodeId?: string }> = [];

  if (coordValues.length > 0) {
    if (isWGS84) {
      for (const [id, c] of Object.entries(rawCoords)) {
        if (nodes[id]) {
          nodes[id].lng = c.x;
          nodes[id].lat = c.y;
        }
      }
      for (const [lid, pts] of Object.entries(rawVertices)) {
        if (links[lid]) {
          links[lid].vertices = pts.map((p) => ({ lng: p.x, lat: p.y }));
        }
      }
      rawLabels.forEach((lbl, idx) => {
        mapLabels.push({
          id: `LBL_${idx + 1}`,
          lng: lbl.x,
          lat: lbl.y,
          text: lbl.text,
          ...(lbl.anchorNodeId ? { anchorNodeId: lbl.anchorNodeId } : {}),
        });
      });
    } else {
      const xs = coordValues.map((c) => c.x);
      const ys = coordValues.map((c) => c.y);
      const maxAbsX = Math.max(...xs.map((v) => Math.abs(v)));
      const maxAbsY = Math.max(...ys.map((v) => Math.abs(v)));
      const utmZoneMeta =
        parseOpts?.utmZone && parseOpts.utmZone !== 'auto'
          ? getUtmZoneInfo(parseOpts.utmZone)
          : null;

      if (utmZoneMeta && (maxAbsX > 180 || maxAbsY > 90)) {
        isSchematic = false;
        projectionStatus = 'projected-converted';
        preferredUtmZone = utmZoneMeta.id;
        displayCrs = 'UTM';
        projectionNote = `Koordinat UTM ${utmZoneMeta.id} (EPSG:${utmZoneMeta.epsg}) berhasil dikonversi ke WGS84 (${utmZoneMeta.regionShort}).`;
        for (const [id, c] of Object.entries(rawCoords)) {
          if (nodes[id]) {
            const p = utmToLatLng(c.x, c.y, utmZoneMeta.id);
            nodes[id].lat = p.lat;
            nodes[id].lng = p.lng;
          }
        }
        for (const [lid, pts] of Object.entries(rawVertices)) {
          if (links[lid]) {
            links[lid].vertices = pts.map((pt) => utmToLatLng(pt.x, pt.y, utmZoneMeta.id));
          }
        }
        rawLabels.forEach((lbl, idx) => {
          const p = utmToLatLng(lbl.x, lbl.y, utmZoneMeta.id);
          mapLabels.push({
            id: `LBL_${idx + 1}`,
            lat: p.lat,
            lng: p.lng,
            text: lbl.text,
            ...(lbl.anchorNodeId ? { anchorNodeId: lbl.anchorNodeId } : {}),
          });
        });
      } else {
        isSchematic = true;
        if (maxAbsX > 180 || maxAbsY > 90) {
          projectionStatus = 'projected-converted';
          projectionNote =
            'Koordinat terproyeksi (UTM/planar meter) terdeteksi; pilih zona UTM wilayah di panel Peta atau Georeferensi untuk memposisikan ke peta Indonesia.';
          rawProjectedCoords = {
            nodes: { ...rawCoords },
            vertices: Object.fromEntries(
              Object.entries(rawVertices).map(([k, list]) => [k, list.map((pt) => ({ ...pt }))])
            ),
          };
        } else {
          projectionStatus = 'schematic-grid';
          projectionNote =
            'Koordinat skematik lokal terdeteksi; gunakan Kanvas Skematik atau Georeferensi .inp ke lokasi peta Indonesia.';
        }
        const minX = Math.min(...xs);
        const maxX = Math.max(...xs);
        const minY = Math.min(...ys);
        const maxY = Math.max(...ys);
        const span = Math.max(maxX - minX, maxY - minY, 1);
        const centerX = (minX + maxX) / 2;
        const centerY = (minY + maxY) / 2;
        const baseLat = -6.9175;
        const baseLng = 107.6191;
        const scaleDeg = 0.024 / span;

        const projectPt = (x: number, y: number): LatLngPoint => ({
          lat: baseLat + (y - centerY) * scaleDeg,
          lng: baseLng + (x - centerX) * scaleDeg,
        });

        for (const [id, c] of Object.entries(rawCoords)) {
          if (nodes[id]) {
            const p = projectPt(c.x, c.y);
            nodes[id].lat = p.lat;
            nodes[id].lng = p.lng;
          }
        }
        for (const [lid, pts] of Object.entries(rawVertices)) {
          if (links[lid]) {
            links[lid].vertices = pts.map((p) => projectPt(p.x, p.y));
          }
        }
        rawLabels.forEach((lbl, idx) => {
          const p = projectPt(lbl.x, lbl.y);
          mapLabels.push({
            id: `LBL_${idx + 1}`,
            lat: p.lat,
            lng: p.lng,
            text: lbl.text,
            ...(lbl.anchorNodeId ? { anchorNodeId: lbl.anchorNodeId } : {}),
          });
        });
      }
    }
  } else {
    isSchematic = true;
    projectionStatus = 'schematic-grid';
    projectionNote = 'Berkas tidak memiliki [COORDINATES]; node ditata otomatis ke tata letak kisi skematik.';
    const nodeList = Object.values(nodes);
    const cols = Math.ceil(Math.sqrt(nodeList.length || 1));
    nodeList.forEach((n, idx) => {
      const r = Math.floor(idx / cols);
      const c = idx % cols;
      n.lat = -6.9175 - r * 0.0025;
      n.lng = 107.6191 + c * 0.0025;
    });
    rawLabels.forEach((lbl, idx) => {
      mapLabels.push({
        id: `LBL_${idx + 1}`,
        lat: lbl.y,
        lng: lbl.x,
        text: lbl.text,
        ...(lbl.anchorNodeId ? { anchorNodeId: lbl.anchorNodeId } : {}),
      });
    });
  }

  flushActiveRule();

  return {
    id: `net_${Date.now()}`,
    name: titleLines[0] || fallbackName,
    description: titleLines.slice(1).join(' ') || 'Diimpor dari berkas EPANET .inp',
    nodes,
    links,
    patterns,
    curves,
    controls,
    rules,
    options,
    customerPoints: {},
    pipeLibrary: DEFAULT_PIPE_LIBRARY.map((p) => ({ ...p })),
    pumpLibrary: [],
    customAttributes: [],
    selectionSets: [],
    bookmarks: [],
    zones: [],
    mapLabels,
    coordinateBounds: {
      isSchematic,
      projectionStatus,
      projectionNote,
      preferredUtmZone,
      displayCrs,
      rawProjectedCoords,
    },
  };
}

export function validateCoordinateBounds(points: Array<{ lat: number; lng: number }>): {
  validWgs84: boolean;
  outOfRangeCount: number;
  note: string;
} {
  if (points.length === 0) {
    return { validWgs84: true, outOfRangeCount: 0, note: 'Belum ada koordinat node.' };
  }
  const out = points.filter(
    (p) => !Number.isFinite(p.lat) || !Number.isFinite(p.lng) || p.lat < -85 || p.lat > 85 || p.lng < -180 || p.lng > 180
  );
  if (out.length > 0) {
    return {
      validWgs84: false,
      outOfRangeCount: out.length,
      note: `${out.length} koordinat di luar batas WGS84 (-85..85 lat, -180..180 lng); periksa CRS atau aktifkan Kanvas Skematik.`,
    };
  }
  return {
    validWgs84: true,
    outOfRangeCount: 0,
    note: 'Seluruh koordinat valid pada sistem geografis WGS84 (EPSG:4326).',
  };
}
