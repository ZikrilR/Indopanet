import {
  allocateCustomerPoints,
  deleteAssetsFromNetwork,
  reverseLinkDirection,
  runEpanetScript,
  runNetworkReview,
  splitPipeAtPoint,
} from '../engine/reviewAndTools';
import {
  findHydraulicPath,
  runFireFlowAnalysisAsync,
  runHydraulicSimulationAsync,
  runSandboxSimulationAsync,
  runValveCriticalityAnalysis,
} from '../engine/solver';
import {
  parseCrisisIntent,
  runCrisisScenarioAsync,
} from '../engine/crisisEngine';
import {
  BasemapStyle,
  ChemicalSourceType,
  ElevationSourceId,
  FlowUnits,
  HeadlossFormula,
  HydraulicNetwork,
  LinkColorBy,
  LinkLabelBy,
  NetworkLink,
  NetworkNode,
  NodeColorBy,
  NodeLabelBy,
  PipeStatus,
  PumpModeType,
  ReviewIssue,
  SimulationOptions,
  SimulationResult,
  UserDemLayerConfig,
  ValveType,
} from '../engine/types';
import { exportResultsCSV, exportToGeoJSON, exportToInp } from '../engine/inpExporter';
import { exportResultsXlsx } from '../engine/xlsxExporter';
import { calculatePolylineLengthMeters } from '../engine/units';
import {
  filterIndonesianCities,
  INDONESIA_CITIES_CATALOG,
  type IndonesianRegionEntry,
  sampleActiveDemElevationMeters,
  searchIndonesianRegionsOnline,
} from '../services/elevationService';
import { buildStreetBendVertices, routePipeVerticesViaOsrm } from './roadNetworkBuilder';
import { INDONESIAN_UTM_ZONES } from '../engine/utmProjection';
import {
  BUILTIN_ALL_DEMANDS_SCENARIO,
  BUILTIN_BASE_DEMANDS_SCENARIO,
  computeNetworkDemandBreakdown,
  getActiveDemandScenarioLabel,
} from '../engine/demandScenarios';
import { buildIndopanetProjectPayload, downloadBinaryFile, downloadTextFile } from './localFileService';
import type { BottomPanelTab } from '../components/BottomWorkspacePanel';
import type { LeftActivityTab } from '../components/ActivityLeftPanel';

export interface AgentFunctionCall {
  id?: string;
  name?: string;
  args?: Record<string, unknown>;
}

export interface AgentWorkspaceSnapshotDeps {
  network: HydraulicNetwork;
  simResult: SimulationResult | null;
  timestepIndex: number;
  basemap: BasemapStyle;
  elevationSource: ElevationSourceId;
  datumOffsetM: number;
  userDem: UserDemLayerConfig | null;
  viewportCenter: { lat: number; lng: number; zoom: number };
  selectedAssets: Array<{ kind: 'node' | 'link' | 'customer'; id: string }>;
  nodeColorBy: NodeColorBy;
  linkColorBy: LinkColorBy;
  nodeLabelBy: NodeLabelBy;
  linkLabelBy: LinkLabelBy;
  darkMode: boolean;
  lang: 'id' | 'en';
}

export interface AgentExecutionCallbacks {
  getNetwork: () => HydraulicNetwork;
  setNetworkState: (updater: (prev: HydraulicNetwork) => HydraulicNetwork) => void;
  getSimResult: () => SimulationResult | null;
  setSimResultState: (res: SimulationResult) => void;
  getViewportCenter: () => { lat: number; lng: number; zoom: number };
  flyTo: (lat: number, lng: number, zoom: number) => void;
  elevationSource: ElevationSourceId;
  datumOffsetM: number;
  userDem: UserDemLayerConfig | null;
  onSetBasemap: (b: BasemapStyle) => void;
  onSetNodeColorBy: (c: NodeColorBy) => void;
  onSetLinkColorBy: (c: LinkColorBy) => void;
  onSetNodeLabelBy: (l: NodeLabelBy) => void;
  onSetLinkLabelBy: (l: LinkLabelBy) => void;
  onSetShowFlowArrows: (v: boolean) => void;
  onSetShowCustomerPoints: (v: boolean) => void;
  onSetShowZones: (v: boolean) => void;
  onSetDarkMode: (v: boolean) => void;
  onSetLang: (l: 'id' | 'en') => void;
  onFitToNetwork: () => void;
  onOpenBottomTab: (tab: BottomPanelTab) => void;
  onOpenLeftTab: (tab: LeftActivityTab) => void;
  onOpenModal: (modal: string) => void;
  onFocusAsset: (kind: 'node' | 'link', id: string) => void;
  onUpdateReviewIssues: (issues: ReviewIssue[]) => void;
  onToast: (msg: string) => void;
  lang: 'id' | 'en';
}

function nextNodeId(nodes: Record<string, NetworkNode>, prefix: string): string {
  let idx = Object.keys(nodes).length + 1;
  while (nodes[`${prefix}-${idx}`]) idx += 1;
  return `${prefix}-${idx}`;
}

function nextLinkId(links: Record<string, NetworkLink>, prefix: string): string {
  let idx = Object.keys(links).length + 1;
  while (links[`${prefix}-${idx}`]) idx += 1;
  return `${prefix}-${idx}`;
}

function offsetLatLngMeters(lat: number, lng: number, eastM = 0, northM = 0): { lat: number; lng: number } {
  const dLat = northM / 111320;
  const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  const dLng = eastM / (111320 * cosLat);
  return {
    lat: Number((lat + dLat).toFixed(6)),
    lng: Number((lng + dLng).toFixed(6)),
  };
}

function resolveNodeCoordinates(
  item: Record<string, unknown>,
  nodes: Record<string, NetworkNode>,
  fallbackCenter: { lat: number; lng: number },
  autoIndex: number
): { lat: number; lng: number } {
  const rawLat = Number(item.lat);
  const rawLng = Number(item.lng);
  if (Number.isFinite(rawLat) && Number.isFinite(rawLng) && rawLat >= -15 && rawLat <= 10 && rawLng >= 90 && rawLng <= 145) {
    return { lat: rawLat, lng: rawLng };
  }
  const anchorId = typeof item.anchorNodeId === 'string' ? item.anchorNodeId.trim() : '';
  const anchorNode = anchorId && anchorId !== 'MAP_CENTER' ? nodes[anchorId] : undefined;
  const base = anchorNode ? { lat: anchorNode.lat, lng: anchorNode.lng } : fallbackCenter;
  const east = Number.isFinite(Number(item.offsetMetersEast)) ? Number(item.offsetMetersEast) : autoIndex * 180;
  const north = Number.isFinite(Number(item.offsetMetersNorth)) ? Number(item.offsetMetersNorth) : 0;
  return offsetLatLngMeters(base.lat, base.lng, east, north);
}

export function buildWorkspaceContextSummary(deps: AgentWorkspaceSnapshotDeps): string {
  const { network, simResult, timestepIndex } = deps;
  const nodes = Object.values(network.nodes);
  const links = Object.values(network.links);
  const ts = simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0];

  const payload = {
    projectName: network.name,
    lang: deps.lang,
    viewportCenter: deps.viewportCenter,
    basemap: deps.basemap,
    elevationSource: deps.elevationSource,
    preferredUtmZone: network.coordinateBounds?.preferredUtmZone ?? 'auto',
    displayCrs: network.coordinateBounds?.displayCrs ?? 'WGS84',
    symbology: {
      nodeColorBy: deps.nodeColorBy,
      linkColorBy: deps.linkColorBy,
      nodeLabelBy: deps.nodeLabelBy,
      linkLabelBy: deps.linkLabelBy,
    },
    counts: {
      nodes: nodes.length,
      junctions: nodes.filter((n) => n.type === 'junction').length,
      reservoirs: nodes.filter((n) => n.type === 'reservoir').length,
      tanks: nodes.filter((n) => n.type === 'tank').length,
      links: links.length,
      pipes: links.filter((l) => l.type === 'pipe').length,
      pumps: links.filter((l) => l.type === 'pump').length,
      valves: links.filter((l) => l.type === 'valve').length,
      customerPoints: Object.keys(network.customerPoints ?? {}).length,
      patterns: Object.keys(network.patterns).length,
      curves: Object.keys(network.curves).length,
      mapLabels: (network.mapLabels ?? []).length,
    },
    options: network.options,
    demandScenario: {
      activeLabel: getActiveDemandScenarioLabel(network, deps.lang),
      mode: network.options.demandScenarioMode ?? 'all',
      effectiveTotalDemand: Number(
        computeNetworkDemandBreakdown(network).effectiveTotalDemand.toFixed(3)
      ),
      customScenarios: (network.demandScenarios ?? []).map((s) => ({
        id: s.id,
        name: s.name,
        globalMultiplier: s.globalMultiplier,
      })),
    },
    selectedAssets: deps.selectedAssets.slice(0, 20),
    allNodeIds: Object.keys(network.nodes),
    allLinkIds: Object.keys(network.links),
    nodes: nodes.slice(0, 80).map((n) => ({
      id: n.id,
      type: n.type,
      lat: Number(n.lat.toFixed(5)),
      lng: Number(n.lng.toFixed(5)),
      elevation: n.elevation,
      enabled: n.enabled !== false,
      ...(n.type === 'junction' ? { baseDemand: n.baseDemand } : {}),
      ...(n.type === 'reservoir' ? { head: n.head } : {}),
      ...(n.type === 'tank'
        ? { initLevel: n.initLevel, minLevel: n.minLevel, maxLevel: n.maxLevel, diameter: n.diameter }
        : {}),
      ...(ts?.nodes[n.id]
        ? {
            simPressure: Number(ts.nodes[n.id].pressure.toFixed(2)),
            simHead: Number(ts.nodes[n.id].head.toFixed(2)),
          }
        : {}),
    })),
    links: links.slice(0, 80).map((l) => ({
      id: l.id,
      type: l.type,
      fromNode: l.fromNode,
      toNode: l.toNode,
      enabled: l.enabled !== false,
      ...(l.type === 'pipe'
        ? { diameter: l.diameter, length: l.length, roughness: l.roughness, status: l.status, material: l.material }
        : {}),
      ...(l.type === 'pump' ? { pumpType: l.pumpType, power: l.power, curveId: l.curveId } : {}),
      ...(l.type === 'valve' ? { valveType: l.valveType, diameter: l.diameter, setting: l.setting } : {}),
      ...(ts?.links[l.id]
        ? {
            simFlow: Number(ts.links[l.id].flow.toFixed(2)),
            simVel: Number(ts.links[l.id].velocity.toFixed(2)),
            simUnitHl: Number(ts.links[l.id].unitHeadloss.toFixed(2)),
          }
        : {}),
    })),
    simulationSummary: simResult
      ? {
          convergedAllSteps: simResult.summary.convergedAllSteps,
          minPressure: simResult.summary.minPressure,
          minPressureNodeId: simResult.summary.minPressureNodeId,
          maxPressure: simResult.summary.maxPressure,
          maxPressureNodeId: simResult.summary.maxPressureNodeId,
          maxVelocity: simResult.summary.maxVelocity,
          maxVelocityLinkId: simResult.summary.maxVelocityLinkId,
          negativePressureNodes: simResult.summary.negativePressureNodes,
          totalDemandPeak: simResult.summary.totalDemandPeak,
          totalPumpEnergyKwh: simResult.summary.totalPumpEnergyKwh,
          warningsCount: simResult.warnings.length,
          diagnostics: (simResult.diagnostics ?? []).slice(0, 10),
        }
      : null,
  };

  return JSON.stringify(payload);
}

export async function resolveIndonesianCityTarget(query: string): Promise<IndonesianRegionEntry> {
  const trimmed = query.trim();
  const qNorm = trimmed.toLowerCase().replace(/^(kota|kabupaten|kab\.?)\s+/i, '').trim();
  const catalogCityMatch = INDONESIA_CITIES_CATALOG.find(
    (entry) =>
      entry.kabupaten.toLowerCase() === qNorm ||
      entry.kabupaten.toLowerCase().startsWith(`${qNorm} `) ||
      (qNorm === 'jakarta' && entry.kabupaten.toLowerCase() === 'jakarta pusat') ||
      (qNorm === 'jogja' && entry.kabupaten.toLowerCase() === 'yogyakarta') ||
      (qNorm === 'solo' && entry.kabupaten.toLowerCase().includes('surakarta')) ||
      (qNorm === 'bali' && entry.kabupaten.toLowerCase() === 'denpasar') ||
      (qNorm === 'lombok' && entry.kabupaten.toLowerCase() === 'mataram')
  );
  let matches = catalogCityMatch ? [catalogCityMatch] : filterIndonesianCities(trimmed);
  if (matches.length === 0 || (trimmed.length >= 3 && !matches[0].name.toLowerCase().includes(qNorm))) {
    const online = await searchIndonesianRegionsOnline(trimmed);
    if (online.length > 0) matches = online;
  }
  return matches[0] || INDONESIA_CITIES_CATALOG[0];
}

export async function executeIndopanetToolCall(
  call: AgentFunctionCall,
  cb: AgentExecutionCallbacks
): Promise<{ result: Record<string, unknown>; actionLabel: string }> {
  const name = call.name || '';
  const args = call.args || {};

  try {
    switch (name) {
      case 'get_network_details': {
        const net = cb.getNetwork();
        const sim = cb.getSimResult();
        const scope = String(args.scope || 'summary');
        const assetIds = Array.isArray(args.assetIds) ? args.assetIds.map(String) : [];

        if (scope === 'asset' && assetIds.length > 0) {
          const foundNodes = assetIds.map((id) => net.nodes[id]).filter(Boolean);
          const foundLinks = assetIds.map((id) => net.links[id]).filter(Boolean);
          return {
            actionLabel: `Inspect ${assetIds.join(', ')}`,
            result: { nodes: foundNodes, links: foundLinks },
          };
        }
        if (scope === 'patterns_curves') {
          return {
            actionLabel: 'Inspect patterns & curves',
            result: {
              patterns: net.patterns,
              curves: net.curves,
              controls: net.controls,
              rules: net.rules,
            },
          };
        }
        if (scope === 'customers') {
          const cps = Object.values(net.customerPoints ?? {});
          return {
            actionLabel: 'Inspect customer points',
            result: {
              totalCustomers: cps.length,
              allocated: cps.filter((c) => Boolean(c.allocatedNodeId)).length,
              sample: cps.slice(0, 30),
            },
          };
        }
        if (scope === 'diagnostics') {
          return {
            actionLabel: 'Inspect diagnostics',
            result: {
              hasSimulation: Boolean(sim),
              summary: sim?.summary ?? null,
              warnings: sim?.warnings ?? [],
              diagnostics: sim?.diagnostics ?? [],
            },
          };
        }
        return {
          actionLabel: `Inspect ${scope}`,
          result: {
            nodeCount: Object.keys(net.nodes).length,
            linkCount: Object.keys(net.links).length,
            nodes: Object.values(net.nodes).slice(0, 100),
            links: Object.values(net.links).slice(0, 100),
            options: net.options,
          },
        };
      }

      case 'fly_to_indonesia_city': {
        const query = String(args.query || '').trim();
        const zoom = Number.isFinite(Number(args.zoom)) ? Math.max(5, Math.min(18, Number(args.zoom))) : 14;
        const target = await resolveIndonesianCityTarget(query);
        cb.flyTo(target.lat, target.lng, zoom);
        return {
          actionLabel: `Map -> ${target.name}`,
          result: { ok: true, city: target.name, province: target.province, lat: target.lat, lng: target.lng, zoom },
        };
      }

      case 'create_junctions': {
        const items = Array.isArray(args.items) ? (args.items as Array<Record<string, unknown>>) : [];
        const center = cb.getViewportCenter();
        const prev = cb.getNetwork();
        const nextNodes = { ...prev.nodes };
        const createdIds: string[] = [];

        items.forEach((item, idx) => {
          const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : nextNodeId(nextNodes, 'J');
          const coords = resolveNodeCoordinates(item, nextNodes, center, idx);
          const dem = sampleActiveDemElevationMeters(coords, cb.elevationSource, cb.datumOffsetM, cb.userDem);
          const elevation = Number.isFinite(Number(item.elevation))
            ? Number(item.elevation)
            : dem.elevationM ?? 10;
          const baseDemand = Number.isFinite(Number(item.baseDemand)) ? Math.max(0, Number(item.baseDemand)) : 1.5;
          nextNodes[id] = {
            id,
            type: 'junction',
            lat: coords.lat,
            lng: coords.lng,
            elevation: Number(elevation.toFixed(2)),
            baseDemand,
            patternId: typeof item.patternId === 'string' ? item.patternId : '',
            emitterCoeff: 0,
            initQuality: 0,
            enabled: true,
            tag: typeof item.tag === 'string' ? item.tag : undefined,
          };
          createdIds.push(id);
        });

        cb.setNetworkState((cur) => ({ ...cur, nodes: { ...cur.nodes, ...Object.fromEntries(createdIds.map((id) => [id, nextNodes[id]])) } }));

        return {
          actionLabel: `+${createdIds.length} Junction`,
          result: { ok: true, createdIds },
        };
      }

      case 'create_reservoirs': {
        const items = Array.isArray(args.items) ? (args.items as Array<Record<string, unknown>>) : [];
        const center = cb.getViewportCenter();
        const prev = cb.getNetwork();
        const nextNodes = { ...prev.nodes };
        const createdIds: string[] = [];
        const maxJuncElev = Object.values(prev.nodes)
          .filter((n) => n.type === 'junction')
          .reduce((acc, n) => Math.max(acc, n.elevation), -Infinity);

        items.forEach((item, idx) => {
          const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : nextNodeId(nextNodes, 'R');
          const coords = resolveNodeCoordinates(item, nextNodes, center, idx);
          const dem = sampleActiveDemElevationMeters(coords, cb.elevationSource, cb.datumOffsetM, cb.userDem);
          const elevation = Number.isFinite(Number(item.elevation))
            ? Number(item.elevation)
            : dem.elevationM ?? 20;
          const headOffset = Number.isFinite(Number(item.headOffsetMeters)) ? Number(item.headOffsetMeters) : 35;
          const baseElev =
            Number.isFinite(maxJuncElev) && maxJuncElev > elevation
              ? maxJuncElev
              : elevation;
          const head = Number.isFinite(Number(item.head))
            ? Number(item.head)
            : Number((baseElev + headOffset).toFixed(2));
          nextNodes[id] = {
            id,
            type: 'reservoir',
            lat: coords.lat,
            lng: coords.lng,
            elevation: Number(elevation.toFixed(2)),
            head,
            patternId: typeof item.patternId === 'string' ? item.patternId : '',
            initQuality: 0,
            enabled: true,
            tag: typeof item.tag === 'string' ? item.tag : undefined,
          };
          createdIds.push(id);
        });

        cb.setNetworkState((cur) => ({ ...cur, nodes: { ...cur.nodes, ...Object.fromEntries(createdIds.map((id) => [id, nextNodes[id]])) } }));

        return {
          actionLabel: `+${createdIds.length} Reservoir`,
          result: { ok: true, createdIds },
        };
      }

      case 'create_tanks': {
        const items = Array.isArray(args.items) ? (args.items as Array<Record<string, unknown>>) : [];
        const center = cb.getViewportCenter();
        const prev = cb.getNetwork();
        const nextNodes = { ...prev.nodes };
        const createdIds: string[] = [];

        items.forEach((item, idx) => {
          const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : nextNodeId(nextNodes, 'T');
          const coords = resolveNodeCoordinates(item, nextNodes, center, idx);
          const dem = sampleActiveDemElevationMeters(coords, cb.elevationSource, cb.datumOffsetM, cb.userDem);
          const elevation = Number.isFinite(Number(item.elevation))
            ? Number(item.elevation)
            : (dem.elevationM ?? 15) + 15;
          nextNodes[id] = {
            id,
            type: 'tank',
            lat: coords.lat,
            lng: coords.lng,
            elevation: Number(elevation.toFixed(2)),
            initLevel: Number.isFinite(Number(item.initLevel)) ? Number(item.initLevel) : 4,
            minLevel: Number.isFinite(Number(item.minLevel)) ? Number(item.minLevel) : 0.5,
            maxLevel: Number.isFinite(Number(item.maxLevel)) ? Number(item.maxLevel) : 8,
            diameter: Number.isFinite(Number(item.diameter)) ? Number(item.diameter) : 12,
            minVolume: 0,
            canOverflow: Boolean(item.canOverflow),
            mixingModel: 'MIXED',
            initQuality: 0,
            enabled: true,
            tag: typeof item.tag === 'string' ? item.tag : undefined,
          };
          createdIds.push(id);
        });

        cb.setNetworkState((cur) => ({ ...cur, nodes: { ...cur.nodes, ...Object.fromEntries(createdIds.map((id) => [id, nextNodes[id]])) } }));

        return {
          actionLabel: `+${createdIds.length} Tank`,
          result: { ok: true, createdIds },
        };
      }

      case 'create_pipes': {
        const items = Array.isArray(args.items) ? (args.items as Array<Record<string, unknown>>) : [];
        const createdIds: string[] = [];
        const errors: string[] = [];
        let totalVertices = 0;
        const snapshotNet = cb.getNetwork();

        // Pre-resolve OSRM road bend vertices when alignToRoad is requested without explicit vertices
        const precomputedVertices: Array<Array<{ lat: number; lng: number }> | null> =
          await Promise.all(
            items.map(async (item) => {
              const rawVerts = Array.isArray(item.vertices)
                ? (item.vertices as Array<Record<string, unknown>>)
                    .map((v) => ({ lat: Number(v?.lat), lng: Number(v?.lng) }))
                    .filter((v) => Number.isFinite(v.lat) && Number.isFinite(v.lng))
                : [];
              if (rawVerts.length > 0) return rawVerts;
              if (item.alignToRoad !== true) return null;
              const fromNode = String(item.fromNode || '');
              const toNode = String(item.toNode || '');
              const n1 = snapshotNet.nodes[fromNode];
              const n2 = snapshotNet.nodes[toNode];
              if (!n1 || !n2 || fromNode === toNode) return null;
              const osrmVerts = await routePipeVerticesViaOsrm(n1, n2);
              return osrmVerts && osrmVerts.length > 0 ? osrmVerts : null;
            })
          );

        const nextLinks = { ...snapshotNet.links };
        const addedLinks: Record<string, NetworkLink> = {};
        const existingPairSet = new Set<string>(
          Object.values(snapshotNet.links).map((l) =>
            l.fromNode < l.toNode ? `${l.fromNode}|${l.toNode}` : `${l.toNode}|${l.fromNode}`
          )
        );
        items.forEach((item, idx) => {
          const fromNode = String(item.fromNode || '');
          const toNode = String(item.toNode || '');
          const n1 = snapshotNet.nodes[fromNode];
          const n2 = snapshotNet.nodes[toNode];
          if (!n1 || !n2 || fromNode === toNode) {
            errors.push(`Invalid endpoints ${fromNode} -> ${toNode}`);
            return;
          }
          const pairKey = fromNode < toNode ? `${fromNode}|${toNode}` : `${toNode}|${fromNode}`;
          if (item.allowParallel !== true && existingPairSet.has(pairKey)) {
            return;
          }
          existingPairSet.add(pairKey);
          const id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : nextLinkId(nextLinks, 'P');
          const pre = precomputedVertices[idx];
          const vertices =
            pre && pre.length > 0
              ? pre
              : item.alignToRoad === true
                ? buildStreetBendVertices(n1, n2, true)
                : [];
          totalVertices += vertices.length;
          const geoLen = Math.max(
            10,
            Math.round(calculatePolylineLengthMeters([n1, ...vertices, n2]) * 10) / 10
          );
          const length = Number.isFinite(Number(item.length)) && Number(item.length) > 0 ? Number(item.length) : geoLen;
          const diameter = Number.isFinite(Number(item.diameter)) && Number(item.diameter) > 0 ? Number(item.diameter) : 150;
          const roughness = Number.isFinite(Number(item.roughness)) && Number(item.roughness) > 0 ? Number(item.roughness) : 140;
          const rawStatus = String(item.status || 'Open');
          const status: PipeStatus = rawStatus === 'Closed' || rawStatus === 'CV' ? rawStatus : 'Open';
          const pipeObj: NetworkLink = {
            id,
            type: 'pipe',
            fromNode,
            toNode,
            vertices,
            length,
            diameter,
            roughness,
            minorLoss: Number.isFinite(Number(item.minorLoss)) ? Number(item.minorLoss) : 0,
            status,
            material: typeof item.material === 'string' ? item.material : 'PVC SNI',
            enabled: true,
            tag: typeof item.tag === 'string' ? item.tag : undefined,
          };
          nextLinks[id] = pipeObj;
          addedLinks[id] = pipeObj;
          createdIds.push(id);
        });

        cb.setNetworkState((cur) => ({ ...cur, links: { ...cur.links, ...addedLinks } }));

        return {
          actionLabel: `+${createdIds.length} Pipe`,
          result: { ok: createdIds.length > 0, createdIds, totalVertices, errors },
        };
      }

      case 'create_pumps': {
        const fromNode = String(args.fromNode || '');
        const toNode = String(args.toNode || '');
        const net = cb.getNetwork();
        if (!net.nodes[fromNode] || !net.nodes[toNode] || fromNode === toNode) {
          return { actionLabel: 'Create Pump failed', result: { ok: false, error: 'Invalid pump endpoints' } };
        }
        let createdId = '';
        cb.setNetworkState((prev) => {
          const nextLinks = { ...prev.links };
          const nextCurves = { ...prev.curves };
          const id = typeof args.id === 'string' && args.id.trim() ? args.id.trim() : nextLinkId(nextLinks, 'PUMP');
          createdId = id;
          const pumpType = (['1-point', 'constant-power', 'custom-curve'].includes(String(args.pumpType))
            ? String(args.pumpType)
            : Number.isFinite(Number(args.powerKw))
              ? 'constant-power'
              : '1-point') as PumpModeType;
          let curveId = typeof args.curveId === 'string' ? args.curveId : undefined;
          const designFlow = Number.isFinite(Number(args.designFlow)) ? Number(args.designFlow) : 20;
          const designHead = Number.isFinite(Number(args.designHead)) ? Number(args.designHead) : 35;

          if (pumpType === '1-point' && !curveId) {
            curveId = `CURVE-${id}`;
            nextCurves[curveId] = {
              id: curveId,
              curveType: 'PUMP',
              description: `1-Point Pump Curve for ${id}`,
              points: [{ x: designFlow, y: designHead }],
            };
          }

          const rawVerts = Array.isArray(args.vertices)
            ? (args.vertices as Array<Record<string, unknown>>)
                .map((v) => ({ lat: Number(v?.lat), lng: Number(v?.lng) }))
                .filter((v) => Number.isFinite(v.lat) && Number.isFinite(v.lng))
            : [];
          nextLinks[id] = {
            id,
            type: 'pump',
            fromNode,
            toNode,
            vertices: rawVerts,
            pumpType,
            power: pumpType === 'constant-power' ? (Number(args.powerKw) || 15) : null,
            curveId,
            designFlow,
            designHead,
            speed: Number.isFinite(Number(args.speed)) ? Number(args.speed) : 1,
            efficiency: Number.isFinite(Number(args.efficiency)) ? Number(args.efficiency) : 75,
            status: 'Open',
            enabled: true,
          };
          return { ...prev, links: nextLinks, curves: nextCurves };
        });

        return {
          actionLabel: `+Pump ${createdId}`,
          result: { ok: true, id: createdId },
        };
      }

      case 'create_valves': {
        const fromNode = String(args.fromNode || '');
        const toNode = String(args.toNode || '');
        const net = cb.getNetwork();
        if (!net.nodes[fromNode] || !net.nodes[toNode] || fromNode === toNode) {
          return { actionLabel: 'Create Valve failed', result: { ok: false, error: 'Invalid valve endpoints' } };
        }
        let createdId = '';
        cb.setNetworkState((prev) => {
          const nextLinks = { ...prev.links };
          const id = typeof args.id === 'string' && args.id.trim() ? args.id.trim() : nextLinkId(nextLinks, 'V');
          createdId = id;
          const vt = (['PRV', 'PSV', 'PBV', 'FCV', 'TCV', 'GPV'].includes(String(args.valveType))
            ? String(args.valveType)
            : 'PRV') as ValveType;
          const st = (['Active', 'Open', 'Closed'].includes(String(args.status))
            ? String(args.status)
            : 'Active') as 'Active' | 'Open' | 'Closed';
          const rawVerts = Array.isArray(args.vertices)
            ? (args.vertices as Array<Record<string, unknown>>)
                .map((v) => ({ lat: Number(v?.lat), lng: Number(v?.lng) }))
                .filter((v) => Number.isFinite(v.lat) && Number.isFinite(v.lng))
            : [];
          nextLinks[id] = {
            id,
            type: 'valve',
            fromNode,
            toNode,
            vertices: rawVerts,
            valveType: vt,
            diameter: Number.isFinite(Number(args.diameter)) ? Number(args.diameter) : 150,
            setting: Number.isFinite(Number(args.setting)) ? Number(args.setting) : 25,
            minorLoss: 0,
            status: st,
            enabled: true,
          };
          return { ...prev, links: nextLinks };
        });
        return {
          actionLabel: `+Valve ${createdId}`,
          result: { ok: true, id: createdId },
        };
      }

      case 'update_assets': {
        const updates = Array.isArray(args.updates) ? (args.updates as Array<Record<string, unknown>>) : [];
        const updatedIds: string[] = [];

        cb.setNetworkState((prev) => {
          const nextNodes = { ...prev.nodes };
          const nextLinks = { ...prev.links };
          for (const u of updates) {
            const id = String(u.id || '');
            const kind = String(u.kind || '');
            if (kind === 'node' && nextNodes[id]) {
              const cur = { ...nextNodes[id] };
              if (typeof u.enabled === 'boolean') cur.enabled = u.enabled;
              if (Number.isFinite(Number(u.elevation))) cur.elevation = Number(u.elevation);
              if (typeof u.tag === 'string') cur.tag = u.tag;
              if (typeof u.description === 'string') cur.description = u.description;
              if (typeof u.patternId === 'string' && 'patternId' in cur) cur.patternId = u.patternId;
              if (cur.type === 'junction' && Number.isFinite(Number(u.baseDemand))) {
                cur.baseDemand = Number(u.baseDemand);
              }
              if (cur.type === 'reservoir' && Number.isFinite(Number(u.head))) {
                cur.head = Number(u.head);
              }
              if (cur.type === 'tank') {
                if (Number.isFinite(Number(u.initLevel))) cur.initLevel = Number(u.initLevel);
                if (Number.isFinite(Number(u.minLevel))) cur.minLevel = Number(u.minLevel);
                if (Number.isFinite(Number(u.maxLevel))) cur.maxLevel = Number(u.maxLevel);
                if (Number.isFinite(Number(u.diameter))) cur.diameter = Number(u.diameter);
              }
              nextNodes[id] = cur;
              updatedIds.push(id);
            } else if (kind === 'link' && nextLinks[id]) {
              const cur = { ...nextLinks[id] };
              if (typeof u.enabled === 'boolean') cur.enabled = u.enabled;
              if (typeof u.tag === 'string') cur.tag = u.tag;
              if (typeof u.description === 'string') cur.description = u.description;
              if (cur.type === 'pipe') {
                if (Number.isFinite(Number(u.diameter)) && Number(u.diameter) > 0) cur.diameter = Number(u.diameter);
                if (Number.isFinite(Number(u.length)) && Number(u.length) > 0) cur.length = Number(u.length);
                if (Number.isFinite(Number(u.roughness)) && Number(u.roughness) > 0) cur.roughness = Number(u.roughness);
                if (Number.isFinite(Number(u.minorLoss))) cur.minorLoss = Number(u.minorLoss);
                if (typeof u.material === 'string') cur.material = u.material;
                if (u.status === 'Open' || u.status === 'Closed' || u.status === 'CV') cur.status = u.status;
              } else if (cur.type === 'pump') {
                if (Number.isFinite(Number(u.power))) cur.power = Number(u.power);
                if (u.status === 'Open' || u.status === 'Closed') cur.status = u.status;
              } else if (cur.type === 'valve') {
                if (Number.isFinite(Number(u.diameter)) && Number(u.diameter) > 0) cur.diameter = Number(u.diameter);
                if (Number.isFinite(Number(u.setting))) cur.setting = Number(u.setting);
                if (u.status === 'Active' || u.status === 'Open' || u.status === 'Closed') cur.status = u.status;
              }
              nextLinks[id] = cur;
              updatedIds.push(id);
            }
          }
          return { ...prev, nodes: nextNodes, links: nextLinks };
        });

        return {
          actionLabel: `Update ${updatedIds.length} asset(s)`,
          result: { ok: true, updatedIds },
        };
      }

      case 'delete_assets': {
        const items = Array.isArray(args.items) ? args.items : [];
        const targets = items
          .map((it: Record<string, unknown>) => ({
            kind: (it.kind === 'link' ? 'link' : 'node') as 'node' | 'link',
            id: String(it.id || ''),
          }))
          .filter((it) => it.id);
        let removed = 0;
        cb.setNetworkState((prev) => {
          const outcome = deleteAssetsFromNetwork(prev, targets);
          removed = targets.length;
          return outcome.network;
        });
        return { actionLabel: `Delete ${removed} asset(s)`, result: { ok: true, deleted: targets } };
      }

      case 'split_pipe': {
        const pipeId = String(args.pipeId || '');
        const net = cb.getNetwork();
        const link = net.links[pipeId];
        if (!link || link.type !== 'pipe') {
          return { actionLabel: 'Split pipe failed', result: { ok: false, error: `Pipe ${pipeId} not found` } };
        }
        const n1 = net.nodes[link.fromNode];
        const n2 = net.nodes[link.toNode];
        if (!n1 || !n2) {
          return { actionLabel: 'Split pipe failed', result: { ok: false, error: 'Pipe endpoints missing' } };
        }
        const ratio = Number.isFinite(Number(args.ratio)) ? Math.min(0.9, Math.max(0.1, Number(args.ratio))) : 0.5;
        const pt = {
          lat: n1.lat + (n2.lat - n1.lat) * ratio,
          lng: n1.lng + (n2.lng - n1.lng) * ratio,
        };
        const dem = sampleActiveDemElevationMeters(pt, cb.elevationSource, cb.datumOffsetM, cb.userDem);
        const splitRes = splitPipeAtPoint(net, pipeId, pt);
        if (!splitRes) {
          return { actionLabel: 'Split pipe failed', result: { ok: false, error: 'Unable to split pipe' } };
        }
        const nextNet = { ...splitRes.network, nodes: { ...splitRes.network.nodes } };
        if (dem.elevationM !== null && nextNet.nodes[splitRes.newJunctionId]) {
          nextNet.nodes[splitRes.newJunctionId] = {
            ...nextNet.nodes[splitRes.newJunctionId],
            elevation: Number(dem.elevationM.toFixed(2)),
          };
        }
        cb.setNetworkState(() => nextNet);
        return {
          actionLabel: `Split ${pipeId}`,
          result: {
            ok: true,
            newJunctionId: splitRes.newJunctionId,
            newPipeIds: splitRes.newPipeIds,
          },
        };
      }

      case 'reverse_link': {
        const linkId = String(args.linkId || '');
        cb.setNetworkState((prev) => reverseLinkDirection(prev, linkId));
        return { actionLabel: `Reverse ${linkId}`, result: { ok: true, linkId } };
      }

      case 'add_pattern_or_curve': {
        const kind = String(args.kind || 'pattern');
        const id = String(args.id || '').trim() || `ITEM-${Date.now()}`;
        cb.setNetworkState((prev) => {
          if (kind === 'curve') {
            const pts = Array.isArray(args.points)
              ? (args.points as Array<{ x: number; y: number }>).map((p) => ({
                  x: Number(p.x) || 0,
                  y: Number(p.y) || 0,
                }))
              : [{ x: 20, y: 35 }];
            const curveType = (['PUMP', 'EFFICIENCY', 'VOLUME', 'HEADLOSS'].includes(String(args.curveType))
              ? String(args.curveType)
              : 'PUMP') as 'PUMP' | 'EFFICIENCY' | 'VOLUME' | 'HEADLOSS';
            return {
              ...prev,
              curves: {
                ...prev.curves,
                [id]: {
                  id,
                  curveType,
                  description: typeof args.description === 'string' ? args.description : id,
                  points: pts,
                },
              },
            };
          }
          const multipliers = Array.isArray(args.multipliers) && args.multipliers.length > 0
            ? args.multipliers.map((v) => (Number.isFinite(Number(v)) ? Number(v) : 1))
            : [0.6, 0.7, 0.9, 1.2, 1.3, 1.1, 1.0, 1.1, 1.25, 1.15, 0.9, 0.7];
          const category = (['demand', 'reservoir', 'pump', 'energy', 'source'].includes(String(args.patternCategory))
            ? String(args.patternCategory)
            : 'demand') as 'demand' | 'reservoir' | 'pump' | 'energy' | 'source';
          return {
            ...prev,
            patterns: {
              ...prev.patterns,
              [id]: {
                id,
                category,
                description: typeof args.description === 'string' ? args.description : id,
                multipliers,
              },
            },
          };
        });
        return { actionLabel: `+${kind} ${id}`, result: { ok: true, kind, id } };
      }

      case 'update_simulation_options': {
        cb.setNetworkState((prev) => {
          const nextOpts: SimulationOptions = { ...prev.options };
          if (typeof args.flowUnits === 'string') nextOpts.flowUnits = args.flowUnits as FlowUnits;
          if (typeof args.headlossFormula === 'string') nextOpts.headlossFormula = args.headlossFormula as HeadlossFormula;
          if (Number.isFinite(Number(args.durationHours))) nextOpts.durationHours = Math.max(0, Number(args.durationHours));
          if (Number.isFinite(Number(args.hydraulicTimestepHours))) {
            nextOpts.hydraulicTimestepHours = Math.max(0.05, Number(args.hydraulicTimestepHours));
          }
          if (Number.isFinite(Number(args.demandMultiplier))) nextOpts.demandMultiplier = Math.max(0, Number(args.demandMultiplier));
          if (args.demandScenarioMode === 'base') {
            nextOpts.activeDemandScenarioId = BUILTIN_BASE_DEMANDS_SCENARIO.id;
            nextOpts.demandScenarioMode = 'base';
            nextOpts.demandIncludeExtraCategories = false;
            nextOpts.demandIncludeCustomerPoints = false;
            nextOpts.demandCategoryMultipliers = undefined;
          } else if (args.demandScenarioMode === 'all') {
            nextOpts.activeDemandScenarioId = BUILTIN_ALL_DEMANDS_SCENARIO.id;
            nextOpts.demandScenarioMode = 'all';
            nextOpts.demandIncludeExtraCategories = true;
            nextOpts.demandIncludeCustomerPoints = true;
          } else if (args.demandScenarioMode === 'custom') {
            nextOpts.demandScenarioMode = 'custom';
          }
          if (typeof args.demandIncludeExtraCategories === 'boolean') {
            nextOpts.demandIncludeExtraCategories = args.demandIncludeExtraCategories;
          }
          if (typeof args.demandIncludeCustomerPoints === 'boolean') {
            nextOpts.demandIncludeCustomerPoints = args.demandIncludeCustomerPoints;
          }
          if (args.demandModel === 'DDA' || args.demandModel === 'PDA') nextOpts.demandModel = args.demandModel;
          if (Number.isFinite(Number(args.minimumPressure))) nextOpts.minimumPressure = Number(args.minimumPressure);
          if (Number.isFinite(Number(args.requiredPressure))) nextOpts.requiredPressure = Number(args.requiredPressure);
          if (typeof args.qualityType === 'string') {
            const qUpper = args.qualityType.toUpperCase();
            if (qUpper === 'NONE' || qUpper === 'CHEMICAL' || qUpper === 'AGE' || qUpper === 'TRACE') {
              nextOpts.qualityType = qUpper;
            }
          }

          const nextBounds: NonNullable<HydraulicNetwork['coordinateBounds']> = {
            isSchematic: prev.coordinateBounds?.isSchematic ?? false,
            ...(prev.coordinateBounds ?? {}),
          };
          if (typeof args.preferredUtmZone === 'string') {
            const validZone =
              args.preferredUtmZone === 'auto' || INDONESIAN_UTM_ZONES.some((z) => z.id === args.preferredUtmZone);
            if (validZone) nextBounds.preferredUtmZone = args.preferredUtmZone;
          }
          if (args.displayCrs === 'WGS84' || args.displayCrs === 'UTM') {
            nextBounds.displayCrs = args.displayCrs;
          }

          return { ...prev, options: nextOpts, coordinateBounds: nextBounds };
        });

        return { actionLabel: 'Update options/CRS', result: { ok: true } };
      }

      case 'run_simulation': {
        // Yield briefly so React commits pending network updates before we inspect getNetwork()
        await new Promise((r) => setTimeout(r, 40));
        const net = cb.getNetwork();
        const sim = await runHydraulicSimulationAsync(net, { lang: cb.lang });
        cb.setSimResultState(sim);
        if (args.openReportModal) {
          cb.onOpenModal('report');
        }
        return {
          actionLabel: 'EPANET 2.2 WASM Sim',
          result: {
            ok: !sim.hasErrors,
            convergedAllSteps: sim.summary.convergedAllSteps,
            timesteps: sim.timesteps.length,
            summary: sim.summary,
            warnings: sim.warnings,
            diagnostics: sim.diagnostics ?? [],
          },
        };
      }

      case 'run_network_review': {
        const tol = Number.isFinite(Number(args.proximityToleranceM)) ? Number(args.proximityToleranceM) : 12;
        const report = runNetworkReview(cb.getNetwork(), tol);
        const allIssues = [
          ...report.orphans,
          ...report.proximity,
          ...report.crossingPipes,
          ...report.disconnectedSubnets,
          ...report.attributeIssues,
        ];
        cb.onUpdateReviewIssues(allIssues);
        if (args.openLeftPanel !== false) {
          cb.onOpenLeftTab('review');
        }
        return {
          actionLabel: `Network Review (${allIssues.length})`,
          result: {
            orphans: report.orphans.length,
            proximity: report.proximity.length,
            crossingPipes: report.crossingPipes.length,
            disconnectedSubnets: report.disconnectedSubnets.length,
            attributeIssues: report.attributeIssues.length,
            issues: allIssues.slice(0, 25),
          },
        };
      }

      case 'create_customer_points': {
        const items = Array.isArray(args.items) ? (args.items as Array<Record<string, unknown>>) : [];
        const autoAllocate = args.autoAllocate !== false;
        const maxDiameterMm = Number.isFinite(Number(args.maxDiameterMm)) ? Number(args.maxDiameterMm) : 300;
        const maxDistanceM = Number.isFinite(Number(args.maxDistanceM)) ? Number(args.maxDistanceM) : 80;
        const prev = cb.getNetwork();
        const nextCustomers = { ...(prev.customerPoints ?? {}) };
        const createdIds: string[] = [];

        items.forEach((item, idx) => {
          const lat = Number(item.lat);
          const lng = Number(item.lng);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
          let id =
            typeof item.id === 'string' && item.id.trim()
              ? item.id.trim()
              : `SR-${Object.keys(nextCustomers).length + 1}`;
          while (nextCustomers[id]) {
            id = `SR-${Object.keys(nextCustomers).length + idx + 2}`;
          }
          const label = typeof item.label === 'string' && item.label.trim() ? item.label.trim() : id;
          const baseDemand =
            Number.isFinite(Number(item.baseDemand)) && Number(item.baseDemand) >= 0
              ? Number(item.baseDemand)
              : 0.1;
          nextCustomers[id] = {
            id,
            label,
            lat: Number(lat.toFixed(6)),
            lng: Number(lng.toFixed(6)),
            enabled: true,
            baseDemand,
            zone: typeof item.zone === 'string' ? item.zone : undefined,
            customerNumber: typeof item.customerNumber === 'string' ? item.customerNumber : id,
          };
          createdIds.push(id);
        });

        const withCustomers: HydraulicNetwork = {
          ...prev,
          customerPoints: nextCustomers,
        };

        let allocatedCount = 0;
        let unallocatedCount = 0;
        let finalCustomers = nextCustomers;

        if (autoAllocate && createdIds.length > 0) {
          // Sequential strict -> relaxed fallback rules so 100% of created SR points link to a real pipe & junction
          const alloc = allocateCustomerPoints(withCustomers, {
            scope: 'all',
            rules: [
              { id: 'agent-auto-strict', maxDiameterMm, maxDistanceM, enabled: true },
              { id: 'agent-auto-relaxed', maxDiameterMm: 2000, maxDistanceM: 350, enabled: true },
            ],
          });
          finalCustomers = { ...alloc.updated };

          // Final guaranteed nearest-pipe / nearest-junction link if a network has only pumps/valves or large spans
          const activeLinks = Object.values(withCustomers.links).filter((l) => l.enabled !== false);
          const activeJunctions = Object.values(withCustomers.nodes).filter(
            (n) => n.type === 'junction' && n.enabled !== false
          );
          const activeNodes =
            activeJunctions.length > 0
              ? activeJunctions
              : Object.values(withCustomers.nodes).filter((n) => n.enabled !== false);

          for (const cid of createdIds) {
            const cp = finalCustomers[cid];
            if (!cp || (cp.allocatedPipeId && cp.allocatedNodeId)) continue;
            let bestPipeId: string | undefined = cp.allocatedPipeId;
            let bestNodeId: string | undefined = cp.allocatedNodeId;
            let bestDist = Infinity;
            for (const link of activeLinks) {
              const a = withCustomers.nodes[link.fromNode];
              const b = withCustomers.nodes[link.toNode];
              if (!a || !b) continue;
              const poly = [a, ...(link.vertices ?? []), b];
              for (const pt of poly) {
                const d = calculatePolylineLengthMeters([cp, pt]);
                if (d < bestDist) {
                  bestDist = d;
                  bestPipeId = link.id;
                  const da = calculatePolylineLengthMeters([cp, a]);
                  const db = calculatePolylineLengthMeters([cp, b]);
                  bestNodeId =
                    a.type === 'junction' && b.type !== 'junction'
                      ? a.id
                      : b.type === 'junction' && a.type !== 'junction'
                        ? b.id
                        : da <= db
                          ? a.id
                          : b.id;
                }
              }
            }
            if (!bestNodeId && activeNodes.length > 0) {
              let bestNodeDist = Infinity;
              for (const n of activeNodes) {
                const d = calculatePolylineLengthMeters([cp, n]);
                if (d < bestNodeDist) {
                  bestNodeDist = d;
                  bestNodeId = n.id;
                }
              }
            }
            if (bestNodeId) {
              finalCustomers[cid] = {
                ...cp,
                allocatedPipeId: bestPipeId,
                allocatedNodeId: bestNodeId,
              };
            }
          }

          allocatedCount = createdIds.filter((cid) => Boolean(finalCustomers[cid]?.allocatedNodeId)).length;
          unallocatedCount = createdIds.length - allocatedCount;
        }

        cb.setNetworkState((cur) => ({ ...cur, customerPoints: finalCustomers }));

        if (createdIds.length > 0) {
          cb.onSetShowCustomerPoints(true);
        }

        return {
          actionLabel: autoAllocate
            ? `+${createdIds.length} SR (${allocatedCount} linked)`
            : `+${createdIds.length} SR`,
          result: {
            ok: createdIds.length > 0,
            createdIds,
            allocatedCount,
            unallocatedCount,
          },
        };
      }

      case 'allocate_customers': {
        const net = cb.getNetwork();
        const maxDiameterMm = Number.isFinite(Number(args.maxDiameterMm)) ? Number(args.maxDiameterMm) : 300;
        const maxDistanceM = Number.isFinite(Number(args.maxDistanceM)) ? Number(args.maxDistanceM) : 80;
        const out = allocateCustomerPoints(net, {
          scope: 'all',
          rules: [{ id: 'agent-rule', maxDiameterMm, maxDistanceM, enabled: true }],
        });
        cb.setNetworkState((prev) => ({ ...prev, customerPoints: out.updated }));
        return {
          actionLabel: `Allocate SR (${out.allocatedCount})`,
          result: { allocatedCount: out.allocatedCount, unallocatedCount: out.unallocatedCount },
        };
      }

      case 'run_engineering_analysis': {
        const type = String(args.analysisType || 'fireflow');
        const net = cb.getNetwork();
        if (type === 'criticality') {
          const rows = runValveCriticalityAnalysis(
            net,
            typeof args.targetLinkId === 'string' && args.targetLinkId.trim() ? args.targetLinkId.trim() : undefined
          );
          if (args.openBottomTab !== false) cb.onOpenBottomTab('criticality');
          return {
            actionLabel: 'Valve Criticality',
            result: { count: rows.length, topCritical: rows.slice(0, 12) },
          };
        }
        if (type === 'hgl_path') {
          const startId = String(args.startNodeId || '');
          const endId = String(args.endNodeId || '');
          const path = findHydraulicPath(net, startId, endId);
          if (args.openBottomTab !== false) cb.onOpenBottomTab('hgl');
          return {
            actionLabel: 'HGL Path',
            result: path ?? { found: false, message: 'No hydraulic path found between specified nodes.' },
          };
        }
        const reqFlow = Number.isFinite(Number(args.requiredFireFlowLps)) ? Number(args.requiredFireFlowLps) : 15;
        const minPres = Number.isFinite(Number(args.minResidualPressureM)) ? Number(args.minResidualPressureM) : 14;
        const fire = await runFireFlowAnalysisAsync(net, reqFlow, minPres);
        if (args.openBottomTab !== false) cb.onOpenBottomTab('fireflow');
        return {
          actionLabel: 'Fire Flow',
          result: { count: fire.length, failedNodes: fire.filter((r) => !r.passed), sample: fire.slice(0, 15) },
        };
      }

      case 'run_crisis_simulation': {
        const net = cb.getNetwork();
        const sim = cb.getSimResult();
        const query = String(args.prompt || '').trim();
        const spec = parseCrisisIntent(query || 'Simulasikan pipa utama pecah saat jam puncak', net, sim, 0);
        if (typeof args.targetLinkId === 'string' && args.targetLinkId.trim() && net.links[args.targetLinkId.trim()]) {
          spec.targetLinkId = args.targetLinkId.trim();
        }
        if (typeof args.targetNodeId === 'string' && args.targetNodeId.trim() && net.nodes[args.targetNodeId.trim()]) {
          spec.targetNodeId = args.targetNodeId.trim();
        }
        if (args.kind === 'main_break' || args.kind === 'pump_outage' || args.kind === 'fire_flow') {
          spec.kind = args.kind;
        }
        if (typeof args.fireFlowLps === 'number' && Number.isFinite(args.fireFlowLps)) {
          spec.fireFlowLps = args.fireFlowLps;
        }
        if (typeof args.peakMultiplier === 'number' && Number.isFinite(args.peakMultiplier)) {
          spec.peakMultiplier = Math.max(1, Math.min(3, args.peakMultiplier));
        }
        const report = await runCrisisScenarioAsync(net, spec, sim, (variant) =>
          runSandboxSimulationAsync(variant)
        );
        if (args.openBottomTab !== false) cb.onOpenBottomTab('crisis');
        return {
          actionLabel: `AI Crisis: ${cb.lang === 'en' ? report.spec.titleEn : report.spec.titleId}`,
          result: {
            ok: true,
            title: cb.lang === 'en' ? report.spec.titleEn : report.spec.titleId,
            kind: report.spec.kind,
            severity: report.impact.severity,
            converged: report.impact.converged,
            baselineMinPressure: report.impact.baselineMinPressure,
            crisisMinPressure: report.impact.crisisMinPressure,
            pressureDropM: report.impact.pressureDropM,
            limitingNodeId: report.impact.limitingNodeId,
            negativePressureNodes: report.impact.negativePressureNodes,
            lowPressureNodes: report.impact.lowPressureNodes,
            isolatedNodeIds: report.impact.isolatedNodeIds,
            affectedCustomersCount: report.impact.affectedCustomerIds.length,
            unservedDemand: report.impact.unservedDemand,
            maxVelocity: report.impact.maxVelocity,
            maxVelocityLinkId: report.impact.maxVelocityLinkId,
            isolationValveIds: report.mitigation.isolationValveIds,
            bypassLinks: report.mitigation.bypassActions.map((b) => b.linkId),
            topSteps: report.mitigation.operatorSteps.map((s) =>
              cb.lang === 'en' ? `${s.order}. ${s.titleEn}: ${s.detailEn}` : `${s.order}. ${s.titleId}: ${s.detailId}`
            ),
          },
        };
      }

      case 'configure_map_view': {
        if (typeof args.basemap === 'string') cb.onSetBasemap(args.basemap as BasemapStyle);
        if (typeof args.nodeColorBy === 'string') cb.onSetNodeColorBy(args.nodeColorBy as NodeColorBy);
        if (typeof args.linkColorBy === 'string') cb.onSetLinkColorBy(args.linkColorBy as LinkColorBy);
        if (typeof args.nodeLabelBy === 'string') cb.onSetNodeLabelBy(args.nodeLabelBy as NodeLabelBy);
        if (typeof args.linkLabelBy === 'string') cb.onSetLinkLabelBy(args.linkLabelBy as LinkLabelBy);
        if (typeof args.showFlowArrows === 'boolean') cb.onSetShowFlowArrows(args.showFlowArrows);
        if (typeof args.showCustomerPoints === 'boolean') cb.onSetShowCustomerPoints(args.showCustomerPoints);
        if (typeof args.showZones === 'boolean') cb.onSetShowZones(args.showZones);
        if (typeof args.darkMode === 'boolean') cb.onSetDarkMode(args.darkMode);
        if (args.lang === 'id' || args.lang === 'en') cb.onSetLang(args.lang);
        if (args.fitToNetwork) cb.onFitToNetwork();
        if (typeof args.bottomTab === 'string') cb.onOpenBottomTab(args.bottomTab as BottomPanelTab);
        if (typeof args.leftTab === 'string') cb.onOpenLeftTab(args.leftTab as LeftActivityTab);
        if (typeof args.openModal === 'string' && args.openModal !== 'none') cb.onOpenModal(args.openModal);
        if (typeof args.focusAssetId === 'string' && args.focusAssetId.trim()) {
          cb.onFocusAsset(args.focusAssetKind === 'link' ? 'link' : 'node', args.focusAssetId.trim());
        }
        const applied: Record<string, unknown> = {};
        if (typeof args.basemap === 'string') applied.basemap = args.basemap;
        if (typeof args.nodeColorBy === 'string') applied.nodeColorBy = args.nodeColorBy;
        if (typeof args.linkColorBy === 'string') applied.linkColorBy = args.linkColorBy;
        if (typeof args.nodeLabelBy === 'string') applied.nodeLabelBy = args.nodeLabelBy;
        if (typeof args.linkLabelBy === 'string') applied.linkLabelBy = args.linkLabelBy;
        if (typeof args.showFlowArrows === 'boolean') applied.showFlowArrows = args.showFlowArrows;
        if (typeof args.fitToNetwork === 'boolean' && args.fitToNetwork) applied.fitToNetwork = true;
        if (typeof args.bottomTab === 'string') applied.bottomTab = args.bottomTab;
        if (typeof args.leftTab === 'string') applied.leftTab = args.leftTab;
        if (typeof args.openModal === 'string' && args.openModal !== 'none') applied.openModal = args.openModal;
        if (typeof args.focusAssetId === 'string' && args.focusAssetId.trim()) applied.focusAssetId = args.focusAssetId.trim();
        return { actionLabel: 'Update Map / UI View', result: { ok: true, applied } };
      }

      case 'export_model_file': {
        const format = String(args.format || 'inp').toLowerCase();
        const net = cb.getNetwork();
        const sim = cb.getSimResult();
        const slug = net.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');

        if (format === 'inp') {
          downloadTextFile(`${slug}.inp`, exportToInp(net), 'text/plain;charset=utf-8');
        } else if (format === 'geojson') {
          downloadTextFile(
            `${slug}.geojson`,
            exportToGeoJSON(net, { timestep: sim?.timesteps[0], includeResults: Boolean(sim), includeCustomerPoints: true }),
            'application/geo+json'
          );
        } else if (format === 'csv') {
          if (!sim) return { actionLabel: 'Export CSV skipped', result: { ok: false, error: 'Run simulation first.' } };
          downloadTextFile(`${slug}_results.csv`, exportResultsCSV(net, sim, 0, cb.lang), 'text/csv;charset=utf-8');
        } else if (format === 'xlsx') {
          if (!sim) return { actionLabel: 'Export XLSX skipped', result: { ok: false, error: 'Run simulation first.' } };
          const bytes = exportResultsXlsx(net, sim, 0, cb.lang);
          downloadBinaryFile(`${slug}_results.xlsx`, bytes, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        } else {
          downloadTextFile(`${slug}.idpnet.json`, buildIndopanetProjectPayload(net), 'application/json;charset=utf-8');
        }
        return { actionLabel: `Export .${format}`, result: { ok: true, format } };
      }

      case 'run_epanet_script': {
        const code = String(args.code || '');
        const curNet = cb.getNetwork();
        const out = runEpanetScript(
          code,
          curNet,
          cb.getSimResult(),
          0,
          [],
          (fromId, toId) => findHydraulicPath(curNet, fromId, toId)
        );
        const changed = Boolean(out.modifiedNetwork);
        if (out.modifiedNetwork) {
          const modified = out.modifiedNetwork;
          cb.setNetworkState(() => modified);
        }
        return {
          actionLabel: 'Execute Script',
          result: {
            ok: !out.error,
            logs: out.logs,
            tableRows: out.tableRows,
            error: out.error ?? null,
            networkChanged: changed,
          },
        };
      }

      default:
        return {
          actionLabel: name,
          result: { ok: false, error: `Unknown tool ${name}` },
        };
    }
  } catch (err) {
    return {
      actionLabel: `${name} error`,
      result: { ok: false, error: err instanceof Error ? err.message : String(err) },
    };
  }
}
