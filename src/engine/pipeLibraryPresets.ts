import { createDefaultOptions } from './inpParser';
import { repairNetworkInvariants } from './topologyInvariants';
import { HeadlossFormula, HydraulicNetwork, PipeLibraryItem } from './types';

export const INDONESIA_FULL_BOUNDS: [[number, number], [number, number]] = [
  [-11.2, 94.8], // Southwest (Rote / Sumatra west)
  [6.2, 141.2],  // Northeast (Sabang / Papua east)
];

export const DEFAULT_PIPE_LIBRARY: PipeLibraryItem[] = [
  {
    id: 'lib-pvc-63',
    name: 'PVC SNI Ø63 mm',
    material: 'PVC SNI',
    diameter: 63,
    roughness: 140,
    roughnessDW: 0.02,
    roughnessCM: 0.01,
    minRoughness: 110,
    installYear: 2024,
  },
  {
    id: 'lib-pvc-100',
    name: 'PVC SNI Ø100 mm',
    material: 'PVC SNI',
    diameter: 100,
    roughness: 140,
    roughnessDW: 0.02,
    roughnessCM: 0.01,
    minRoughness: 110,
    installYear: 2024,
  },
  {
    id: 'lib-pvc-150',
    name: 'PVC SNI Ø150 mm',
    material: 'PVC SNI',
    diameter: 150,
    roughness: 140,
    roughnessDW: 0.02,
    roughnessCM: 0.01,
    minRoughness: 110,
    installYear: 2024,
  },
  {
    id: 'lib-hdpe-200',
    name: 'HDPE PN10 Ø200 mm',
    material: 'HDPE PN10',
    diameter: 200,
    roughness: 145,
    roughnessDW: 0.015,
    roughnessCM: 0.009,
    minRoughness: 120,
    installYear: 2024,
  },
  {
    id: 'lib-hdpe-300',
    name: 'HDPE PN10 Ø300 mm',
    material: 'HDPE PN10',
    diameter: 300,
    roughness: 145,
    roughnessDW: 0.015,
    roughnessCM: 0.009,
    minRoughness: 120,
    installYear: 2024,
  },
  {
    id: 'lib-di-400',
    name: 'Ductile Iron Ø400 mm',
    material: 'Ductile Iron',
    diameter: 400,
    roughness: 130,
    roughnessDW: 0.12,
    roughnessCM: 0.012,
    minRoughness: 95,
    installYear: 2020,
  },
  {
    id: 'lib-steel-500',
    name: 'Steel Ø500 mm',
    material: 'Steel',
    diameter: 500,
    roughness: 135,
    roughnessDW: 0.05,
    roughnessCM: 0.011,
    minRoughness: 95,
    installYear: 2020,
  },
];

export const PIPE_MATERIAL_PRESETS: Array<{
  material: string;
  roughnessHW: number;
  roughnessDW: number;
  roughnessCM: number;
  annualDecayHW: number;
  descriptionId: string;
  descriptionEn: string;
}> = [
  {
    material: 'HDPE PN10',
    roughnessHW: 145,
    roughnessDW: 0.015,
    roughnessCM: 0.009,
    annualDecayHW: 0.15,
    descriptionId: 'Pipa polietilena fleksibel modern',
    descriptionEn: 'Modern flexible polyethylene pipe',
  },
  {
    material: 'PVC SNI',
    roughnessHW: 140,
    roughnessDW: 0.02,
    roughnessCM: 0.01,
    annualDecayHW: 0.2,
    descriptionId: 'Pipa distribusi sekunder/tersier standar',
    descriptionEn: 'Standard distribution PVC pipe',
  },
  {
    material: 'Ductile Iron',
    roughnessHW: 130,
    roughnessDW: 0.12,
    roughnessCM: 0.012,
    annualDecayHW: 0.55,
    descriptionId: 'Pipa transmisi tekanan tinggi berlapis semen',
    descriptionEn: 'Cement-lined high pressure transmission main',
  },
  {
    material: 'Steel',
    roughnessHW: 135,
    roughnessDW: 0.05,
    roughnessCM: 0.011,
    annualDecayHW: 0.5,
    descriptionId: 'Pipa baja konstruksi jembatan & header pompa',
    descriptionEn: 'Welded steel pipe for bridges and pump headers',
  },
  {
    material: 'Cast Iron',
    roughnessHW: 120,
    roughnessDW: 0.26,
    roughnessCM: 0.014,
    annualDecayHW: 0.85,
    descriptionId: 'Pipa besi tuang eksisting/lama',
    descriptionEn: 'Legacy cast iron pipe',
  },
  {
    material: 'Asbestos Cement',
    roughnessHW: 135,
    roughnessDW: 0.04,
    roughnessCM: 0.011,
    annualDecayHW: 0.45,
    descriptionId: 'Pipa ACP lama (perlu pengawasan peremajaan)',
    descriptionEn: 'Aging asbestos-cement pipe',
  },
];

/**
 * Suggests pipe roughness based on material, installation year, pipe library overrides, and headloss formula.
 */
export function suggestPipeRoughness(
  material: string | undefined,
  installYear: number | null | undefined,
  formula: HeadlossFormula = 'H-W',
  referenceYear = new Date().getFullYear(),
  lang: 'id' | 'en' = 'id',
  pipeLibrary?: PipeLibraryItem[]
): { value: number; note: string } {
  const norm = (material || 'PVC SNI').trim().toLowerCase();

  // Prefer matching user pipeLibrary entry if material & installYear closely align
  const libMatch = pipeLibrary?.find(
    (item) =>
      item.material.toLowerCase() === norm &&
      (!installYear || !item.installYear || item.installYear === installYear)
  );
  if (libMatch) {
    if (formula === 'H-W') {
      return {
        value: libMatch.roughness,
        note:
          lang === 'id'
            ? `Pustaka Pipa ${libMatch.name} → C = ${libMatch.roughness}`
            : `Pipe Library ${libMatch.name} → C = ${libMatch.roughness}`,
      };
    }
    if (formula === 'D-W' && typeof libMatch.roughnessDW === 'number') {
      return {
        value: libMatch.roughnessDW,
        note: `Pipe Library ${libMatch.name} → ε = ${libMatch.roughnessDW} mm`,
      };
    }
    if (formula === 'C-M' && typeof libMatch.roughnessCM === 'number') {
      return {
        value: libMatch.roughnessCM,
        note: `Pipe Library ${libMatch.name} → n = ${libMatch.roughnessCM}`,
      };
    }
  }

  const preset =
    PIPE_MATERIAL_PRESETS.find(
      (p) => norm.includes(p.material.toLowerCase()) || p.material.toLowerCase().includes(norm)
    ) || PIPE_MATERIAL_PRESETS[1];

  const validYear =
    typeof installYear === 'number' &&
    Number.isFinite(installYear) &&
    installYear > 1900 &&
    installYear <= referenceYear + 1
      ? installYear
      : null;
  const ageYears = validYear ? Math.max(0, referenceYear - validYear) : 0;

  if (formula === 'H-W') {
    const agedHW = Math.max(70, Math.round(preset.roughnessHW - ageYears * preset.annualDecayHW));
    return {
      value: agedHW,
      note: validYear
        ? lang === 'id'
          ? `${preset.material} (${validYear}, umur ${ageYears} thn) → saran C = ${agedHW}`
          : `${preset.material} (${validYear}, age ${ageYears} yr) → C = ${agedHW}`
        : lang === 'id'
          ? `${preset.material} baru → saran C = ${agedHW}`
          : `New ${preset.material} → C = ${agedHW}`,
    };
  }

  if (formula === 'D-W') {
    const agedDW = Math.round(preset.roughnessDW * (1 + ageYears * 0.04) * 1000) / 1000;
    return {
      value: agedDW,
      note: validYear
        ? lang === 'id'
          ? `${preset.material} (${validYear}, umur ${ageYears} thn) → saran ε = ${agedDW} mm`
          : `${preset.material} (${validYear}, age ${ageYears} yr) → ε = ${agedDW} mm`
        : lang === 'id'
          ? `${preset.material} baru → saran ε = ${agedDW} mm`
          : `New ${preset.material} → ε = ${agedDW} mm`,
    };
  }

  const agedCM = Math.round(preset.roughnessCM * (1 + ageYears * 0.008) * 10000) / 10000;
  return {
    value: agedCM,
    note: validYear
      ? lang === 'id'
        ? `${preset.material} (${validYear}, umur ${ageYears} thn) → saran n = ${agedCM}`
        : `${preset.material} (${validYear}, age ${ageYears} yr) → n = ${agedCM}`
      : lang === 'id'
        ? `${preset.material} baru → saran n = ${agedCM}`
        : `New ${preset.material} → n = ${agedCM}`,
  };
}

/**
 * Clean empty HydraulicNetwork (zero demo/sample assets).
 * Opens directly on the Indonesia map ready for drawing or importing .inp / GIS files.
 */
export function buildEmptyNetwork(name = 'Proyek Indopanet Baru'): HydraulicNetwork {
  return {
    id: `net_${Date.now()}`,
    name,
    description: '',
    options: createDefaultOptions(),
    patterns: {},
    curves: {},
    controls: [],
    rules: [],
    nodes: {},
    links: {},
    customerPoints: {},
    pipeLibrary: DEFAULT_PIPE_LIBRARY.map((p) => ({ ...p })),
    pumpLibrary: [],
    customAttributes: [],
    selectionSets: [],
    bookmarks: [],
    zones: [],
    coordinateBounds: {
      isSchematic: false,
      projectionStatus: 'wgs84',
    },
  };
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/**
 * Safely normalizes an autosaved or imported HydraulicNetwork object so missing
 * optional arrays/maps, invalid flowUnits, or malformed node/link fields never
 * crash initial render.
 */
export function sanitizeLoadedNetwork(raw: unknown): HydraulicNetwork | null {
  if (!isPlainRecord(raw)) return null;
  if (!isPlainRecord(raw.nodes) || !isPlainRecord(raw.links) || !isPlainRecord(raw.options)) {
    return null;
  }

  const base = buildEmptyNetwork(
    typeof raw.name === 'string' && raw.name.trim() ? raw.name : 'Proyek Baru Indopanet'
  );

  const safeNodes: HydraulicNetwork['nodes'] = {};
  for (const [key, val] of Object.entries(raw.nodes)) {
    if (!isPlainRecord(val)) continue;
    const id = typeof val.id === 'string' && val.id.trim() ? val.id : key;
    if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') continue;
    const lat = Number(val.lat);
    const lng = Number(val.lng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    safeNodes[id] = {
      ...(val as unknown as HydraulicNetwork['nodes'][string]),
      id,
      lat,
      lng,
    };
  }

  const safeLinks: HydraulicNetwork['links'] = {};
  for (const [key, val] of Object.entries(raw.links)) {
    if (!isPlainRecord(val)) continue;
    const id = typeof val.id === 'string' && val.id.trim() ? val.id : key;
    if (!id || id === '__proto__' || id === 'constructor' || id === 'prototype') continue;
    const fromNode =
      typeof val.fromNode === 'string'
        ? val.fromNode
        : typeof val.startNodeId === 'string'
          ? val.startNodeId
          : '';
    const toNode =
      typeof val.toNode === 'string'
        ? val.toNode
        : typeof val.endNodeId === 'string'
          ? val.endNodeId
          : '';
    if (!fromNode || !toNode || !safeNodes[fromNode] || !safeNodes[toNode]) continue;
    const rawVerts = Array.isArray(val.vertices) ? val.vertices : [];
    const safeVerts = rawVerts
      .filter((v): v is { lat: number; lng: number } =>
        isPlainRecord(v) && Number.isFinite(Number(v.lat)) && Number.isFinite(Number(v.lng))
      )
      .map((v) => ({ lat: Number(v.lat), lng: Number(v.lng) }));
    safeLinks[id] = {
      ...(val as unknown as HydraulicNetwork['links'][string]),
      id,
      fromNode,
      toNode,
      vertices: safeVerts,
    };
  }

  const rawOptions = raw.options as Record<string, unknown>;
  const mergedOptions: HydraulicNetwork['options'] = {
    ...base.options,
    ...(rawOptions as Partial<HydraulicNetwork['options']>),
  };
  if (typeof rawOptions.flowUnits !== 'string' || !rawOptions.flowUnits.trim()) {
    const legacyUnits = typeof rawOptions.units === 'string' && rawOptions.units.trim() ? rawOptions.units : 'LPS';
    mergedOptions.flowUnits = legacyUnits as HydraulicNetwork['options']['flowUnits'];
  }

  return repairNetworkInvariants({
    ...base,
    ...(raw as unknown as Partial<HydraulicNetwork>),
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id : base.id,
    name: base.name,
    description: typeof raw.description === 'string' ? raw.description : '',
    options: mergedOptions,
    nodes: safeNodes,
    links: safeLinks,
    patterns: isPlainRecord(raw.patterns)
      ? (raw.patterns as HydraulicNetwork['patterns'])
      : {},
    curves: isPlainRecord(raw.curves)
      ? (raw.curves as HydraulicNetwork['curves'])
      : {},
    controls: Array.isArray(raw.controls) ? (raw.controls as HydraulicNetwork['controls']) : [],
    rules: Array.isArray(raw.rules) ? (raw.rules as HydraulicNetwork['rules']) : [],
    customerPoints: isPlainRecord(raw.customerPoints)
      ? (raw.customerPoints as HydraulicNetwork['customerPoints'])
      : {},
    pipeLibrary: Array.isArray(raw.pipeLibrary) && raw.pipeLibrary.length > 0
      ? (raw.pipeLibrary as HydraulicNetwork['pipeLibrary'])
      : base.pipeLibrary,
    pumpLibrary: Array.isArray(raw.pumpLibrary)
      ? (raw.pumpLibrary as HydraulicNetwork['pumpLibrary'])
      : [],
    customAttributes: Array.isArray(raw.customAttributes)
      ? (raw.customAttributes as HydraulicNetwork['customAttributes'])
      : [],
    selectionSets: Array.isArray(raw.selectionSets)
      ? (raw.selectionSets as HydraulicNetwork['selectionSets'])
      : [],
    bookmarks: Array.isArray(raw.bookmarks)
      ? (raw.bookmarks as HydraulicNetwork['bookmarks'])
      : [],
    zones: Array.isArray(raw.zones)
      ? (raw.zones as HydraulicNetwork['zones'])
      : [],
  }).network;
}
