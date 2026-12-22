import { createDefaultOptions } from './inpParser';
import { DEFAULT_PIPE_LIBRARY, suggestPipeRoughness } from './pipeLibraryPresets';
import {
  CustomAttributeDef,
  CustomerPoint,
  ElevationSourceId,
  FlowUnits,
  HeadlossFormula,
  HydraulicNetwork,
  JunctionNode,
  LatLngPoint,
  NetworkLink,
  NetworkNode,
  PipeLink,
  PipeStatus,
  PumpLink,
  ReservoirNode,
  TankNode,
  UserDemLayerConfig,
  ValveLink,
  ValveType,
  ZonePolygon,
} from './types';
import { calculatePolylineLengthMeters, getUnitConversion } from './units';
import {
  detectCrsFromPrjWkt,
  detectNaturalUtmZone,
  GisCrsSpec,
  makeCrsSpec,
  parseUtmZoneId,
  unprojectCrsToLatLng,
} from './utmProjection';
import {
  cleanGisTopology,
  TopologyCleanOptions,
  TopologyCleanReport,
} from './gisTopologyCleaner';
import { repairNetworkInvariants } from './topologyInvariants';
import { readZipEntries } from '../utils/zipCodec';
import { sampleActiveDemElevationMeters } from '../services/elevationService';
import { extractKmlFromKmzBytes, parseKmlToGeoJson } from './kmlCodec';

export type GisGeometryKind = 'point' | 'line' | 'polygon';

export type GisAssignTarget =
  | 'pipe'
  | 'pump'
  | 'valve'
  | 'junction'
  | 'reservoir'
  | 'tank'
  | 'customer-point'
  | 'zone'
  | 'ignore';

export type GisFilterOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'is_empty'
  | 'not_empty';

export interface GisFilterRule {
  id: string;
  field: string;
  operator: GisFilterOperator;
  value: string;
}

export interface GisRawFeature {
  id: string;
  kind: GisGeometryKind;
  rawRings: Array<Array<[number, number]>>;
  latLngRings: Array<Array<LatLngPoint>>;
  properties: Record<string, string | number | boolean | null>;
}

export interface GisLayerItem {
  id: string;
  sourceId: string;
  sourceName: string;
  formatLabel: string;
  kind: GisGeometryKind;
  fields: string[];
  features: GisRawFeature[];
  assignTo: GisAssignTarget;
  filters: GisFilterRule[];
}

export interface GisSourceFile {
  id: string;
  name: string;
  fileName: string;
  formatLabel: 'JSON' | 'DXF' | 'CSV' | 'SHP' | 'ZIP' | 'KML' | 'KMZ';
  isProjected: boolean;
  utmZoneId: string;
  crsSpec?: GisCrsSpec;
  prjDetected?: boolean;
  layers: GisLayerItem[];
  warnings: string[];
}

export interface ModelBuilderProjectSettings {
  name: string;
  unitSystem: 'US' | 'SI';
  flowUnits: FlowUnits;
  headlossFormula: HeadlossFormula;
}

export type AttributeMappingMode =
  | 'auto'
  | 'empty'
  | 'default'
  | 'field'
  | 'dem'
  | 'suggest-roughness';

export interface AttributeMappingEntry {
  mode: AttributeMappingMode;
  fieldName?: string;
  defaultValue?: string | number;
}

export interface CustomAttrMapping {
  id: string;
  attrName: string;
  fieldName: string;
  type: 'text' | 'number';
}

export type LayerAttributeMapping = Record<string, AttributeMappingEntry>;

export interface AttributeFieldSchema {
  key: string;
  labelId: string;
  labelEn: string;
  required?: boolean;
  supportsAuto?: boolean;
  supportsEmpty?: boolean;
  supportsDefault?: boolean;
  supportsDem?: boolean;
  supportsSuggestRoughness?: boolean;
  defaultInputType?: 'text' | 'number' | 'select';
  selectOptions?: Array<{ value: string; labelId: string; labelEn: string }>;
  initialMode: AttributeMappingMode;
  initialDefault?: string | number;
}

export function getAttributeSchemaForTarget(
  target: GisAssignTarget,
  unitSystem: 'US' | 'SI'
): AttributeFieldSchema[] {
  const isUs = unitSystem === 'US';
  if (target === 'pipe') {
    return [
      {
        key: 'id',
        labelId: 'ID',
        labelEn: 'ID',
        supportsAuto: true,
        initialMode: 'auto',
      },
      {
        key: 'diameter',
        labelId: isUs ? 'Diameter (in)' : 'Diameter (mm)',
        labelEn: isUs ? 'Diameter (in)' : 'Diameter (mm)',
        supportsEmpty: true,
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'empty',
        initialDefault: isUs ? 6 : 150,
      },
      {
        key: 'minorLoss',
        labelId: 'Koef. rugi',
        labelEn: 'Minor loss',
        supportsEmpty: true,
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'empty',
        initialDefault: 0,
      },
      {
        key: 'status',
        labelId: 'Status',
        labelEn: 'Status',
        supportsDefault: true,
        defaultInputType: 'select',
        selectOptions: [
          { value: 'Open', labelId: 'Terbuka', labelEn: 'Open' },
          { value: 'Closed', labelId: 'Tertutup', labelEn: 'Closed' },
          { value: 'CV', labelId: 'Katup Periksa (CV)', labelEn: 'Check Valve (CV)' },
        ],
        initialMode: 'default',
        initialDefault: 'Open',
      },
      {
        key: 'material',
        labelId: 'Material',
        labelEn: 'Material',
        supportsEmpty: true,
        supportsDefault: true,
        defaultInputType: 'text',
        initialMode: 'empty',
        initialDefault: 'PVC SNI',
      },
      {
        key: 'installYear',
        labelId: 'Tahun pemasangan',
        labelEn: 'Install year',
        supportsEmpty: true,
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'empty',
        initialDefault: new Date().getFullYear(),
      },
      {
        key: 'roughness',
        labelId: 'Kekasaran',
        labelEn: 'Roughness',
        supportsEmpty: true,
        supportsDefault: true,
        supportsSuggestRoughness: true,
        defaultInputType: 'number',
        initialMode: 'empty',
        initialDefault: 140,
      },
    ];
  }

  if (target === 'junction') {
    return [
      { key: 'id', labelId: 'ID', labelEn: 'ID', supportsAuto: true, initialMode: 'auto' },
      {
        key: 'elevation',
        labelId: isUs ? 'Elevasi (ft)' : 'Elevasi (m)',
        labelEn: isUs ? 'Elevation (ft)' : 'Elevation (m)',
        supportsDem: true,
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'dem',
        initialDefault: 0,
      },
      {
        key: 'baseDemand',
        labelId: 'Permintaan dasar',
        labelEn: 'Base demand',
        supportsEmpty: true,
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'default',
        initialDefault: 0,
      },
      {
        key: 'emitterCoeff',
        labelId: 'Koef. emitter',
        labelEn: 'Emitter coeff',
        supportsEmpty: true,
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'empty',
        initialDefault: 0,
      },
      {
        key: 'tag',
        labelId: 'Zona / Tag',
        labelEn: 'Zone / Tag',
        supportsEmpty: true,
        supportsDefault: true,
        defaultInputType: 'text',
        initialMode: 'empty',
        initialDefault: '',
      },
    ];
  }

  if (target === 'reservoir') {
    return [
      { key: 'id', labelId: 'ID', labelEn: 'ID', supportsAuto: true, initialMode: 'auto' },
      {
        key: 'elevation',
        labelId: isUs ? 'Elevasi (ft)' : 'Elevasi (m)',
        labelEn: isUs ? 'Elevation (ft)' : 'Elevation (m)',
        supportsDem: true,
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'dem',
        initialDefault: 0,
      },
      {
        key: 'head',
        labelId: isUs ? 'Total Head (ft)' : 'Total Head (m)',
        labelEn: isUs ? 'Total Head (ft)' : 'Total Head (m)',
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'default',
        initialDefault: isUs ? 100 : 45,
      },
    ];
  }

  if (target === 'tank') {
    return [
      { key: 'id', labelId: 'ID', labelEn: 'ID', supportsAuto: true, initialMode: 'auto' },
      {
        key: 'elevation',
        labelId: isUs ? 'Elevasi (ft)' : 'Elevasi (m)',
        labelEn: isUs ? 'Elevation (ft)' : 'Elevation (m)',
        supportsDem: true,
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'dem',
        initialDefault: 0,
      },
      {
        key: 'diameter',
        labelId: isUs ? 'Diameter (ft)' : 'Diameter (m)',
        labelEn: isUs ? 'Diameter (ft)' : 'Diameter (m)',
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'default',
        initialDefault: isUs ? 30 : 10,
      },
      {
        key: 'initLevel',
        labelId: isUs ? 'Level Awal (ft)' : 'Level Awal (m)',
        labelEn: isUs ? 'Initial Level (ft)' : 'Initial Level (m)',
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'default',
        initialDefault: isUs ? 10 : 3,
      },
      {
        key: 'maxLevel',
        labelId: isUs ? 'Level Maks (ft)' : 'Level Maks (m)',
        labelEn: isUs ? 'Max Level (ft)' : 'Max Level (m)',
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'default',
        initialDefault: isUs ? 20 : 6,
      },
    ];
  }

  if (target === 'pump') {
    return [
      { key: 'id', labelId: 'ID', labelEn: 'ID', supportsAuto: true, initialMode: 'auto' },
      {
        key: 'power',
        labelId: isUs ? 'Daya (HP)' : 'Daya (kW)',
        labelEn: isUs ? 'Power (HP)' : 'Power (kW)',
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'default',
        initialDefault: 15,
      },
      {
        key: 'status',
        labelId: 'Status',
        labelEn: 'Status',
        supportsDefault: true,
        defaultInputType: 'select',
        selectOptions: [
          { value: 'Open', labelId: 'Terbuka', labelEn: 'Open' },
          { value: 'Closed', labelId: 'Tertutup', labelEn: 'Closed' },
        ],
        initialMode: 'default',
        initialDefault: 'Open',
      },
    ];
  }

  if (target === 'valve') {
    return [
      { key: 'id', labelId: 'ID', labelEn: 'ID', supportsAuto: true, initialMode: 'auto' },
      {
        key: 'valveType',
        labelId: 'Tipe Katup',
        labelEn: 'Valve Type',
        supportsDefault: true,
        defaultInputType: 'select',
        selectOptions: [
          { value: 'PRV', labelId: 'PRV', labelEn: 'PRV' },
          { value: 'PSV', labelId: 'PSV', labelEn: 'PSV' },
          { value: 'FCV', labelId: 'FCV', labelEn: 'FCV' },
          { value: 'TCV', labelId: 'TCV', labelEn: 'TCV' },
          { value: 'PBV', labelId: 'PBV', labelEn: 'PBV' },
        ],
        initialMode: 'default',
        initialDefault: 'PRV',
      },
      {
        key: 'diameter',
        labelId: isUs ? 'Diameter (in)' : 'Diameter (mm)',
        labelEn: isUs ? 'Diameter (in)' : 'Diameter (mm)',
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'default',
        initialDefault: isUs ? 6 : 150,
      },
      {
        key: 'setting',
        labelId: 'Setting',
        labelEn: 'Setting',
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'default',
        initialDefault: isUs ? 40 : 30,
      },
    ];
  }

  if (target === 'customer-point') {
    return [
      { key: 'id', labelId: 'ID', labelEn: 'ID', supportsAuto: true, initialMode: 'auto' },
      {
        key: 'label',
        labelId: 'Nama / Label',
        labelEn: 'Label',
        supportsEmpty: true,
        supportsDefault: true,
        defaultInputType: 'text',
        initialMode: 'empty',
        initialDefault: '',
      },
      {
        key: 'baseDemand',
        labelId: 'Pemakaian Dasar',
        labelEn: 'Demand',
        supportsDefault: true,
        defaultInputType: 'number',
        initialMode: 'default',
        initialDefault: 0.05,
      },
      {
        key: 'zone',
        labelId: 'Zona / DMA',
        labelEn: 'Zone / DMA',
        supportsEmpty: true,
        supportsDefault: true,
        defaultInputType: 'text',
        initialMode: 'empty',
        initialDefault: '',
      },
    ];
  }

  if (target === 'zone') {
    return [
      { key: 'id', labelId: 'Nama Zona', labelEn: 'Zone Name', supportsAuto: true, initialMode: 'auto' },
    ];
  }

  return [];
}

export function createInitialMappingForTarget(
  target: GisAssignTarget,
  unitSystem: 'US' | 'SI',
  fields: string[] = []
): LayerAttributeMapping {
  const schema = getAttributeSchemaForTarget(target, unitSystem);
  const out: LayerAttributeMapping = {};
  const lowerMap = new Map<string, string>();
  fields.forEach((f) => lowerMap.set(f.toLowerCase(), f));

  const tryMatchField = (candidates: string[]): string | undefined => {
    for (const c of candidates) {
      const found = lowerMap.get(c);
      if (found) return found;
    }
    return undefined;
  };

  for (const field of schema) {
    let autoField: string | undefined;
    if (field.key === 'diameter') {
      autoField = tryMatchField(['diameter', 'diam', 'dia', 'dn', 'ukuran', 'size_mm', 'pipe_dia']);
    } else if (field.key === 'roughness') {
      autoField = tryMatchField(['roughness', 'c_value', 'hazen', 'kekasaran', 'c']);
    } else if (field.key === 'material') {
      autoField = tryMatchField(['material', 'bahan', 'jenis_pipa', 'pipe_mat']);
    } else if (field.key === 'installYear') {
      autoField = tryMatchField(['year', 'install_year', 'tahun', 'tahun_pasang', 'yr']);
    } else if (field.key === 'elevation') {
      autoField = tryMatchField(['elevation', 'elev', 'elevasi', 'z', 'alt']);
    } else if (field.key === 'baseDemand') {
      autoField = tryMatchField(['demand', 'base_demand', 'debit', 'pemakaian', 'q']);
    } else if (field.key === 'tag' || field.key === 'zone') {
      autoField = tryMatchField(['zone', 'zona', 'dma', 'tag', 'blok']);
    }

    if (autoField) {
      out[field.key] = {
        mode: 'field',
        fieldName: autoField,
        defaultValue: field.initialDefault,
      };
    } else {
      out[field.key] = {
        mode: field.initialMode,
        defaultValue: field.initialDefault,
      };
    }
  }
  return out;
}

function defaultAssignTarget(kind: GisGeometryKind, fileName: string): GisAssignTarget {
  const lower = fileName.toLowerCase();
  if (kind === 'line') {
    if (lower.includes('pump') || lower.includes('pompa')) return 'pump';
    if (lower.includes('valve') || lower.includes('katup')) return 'valve';
    return 'pipe';
  }
  if (kind === 'polygon') {
    if (lower.includes('pelanggan') || lower.includes('customer') || lower.includes('bangunan')) {
      return 'customer-point';
    }
    return 'zone';
  }
  if (lower.includes('reservoir') || lower.includes('intake') || lower.includes('wtp') || lower.includes('ipa')) {
    return 'reservoir';
  }
  if (lower.includes('tank') || lower.includes('tangki') || lower.includes('menara')) {
    return 'tank';
  }
  if (lower.includes('pelanggan') || lower.includes('customer') || lower.includes('sr')) {
    return 'customer-point';
  }
  return 'junction';
}

function autoPickProjectedUtm(rawRings: Array<Array<[number, number]>>, prjText?: string, fallbackUtm = '48S'): string {
  if (prjText) {
    const m = prjText.match(/UTM[_\s]*Zone[_\s]*(\d{2}[NS]?)/i);
    if (m) {
      const code = m[1].toUpperCase();
      if (code.endsWith('N') || code.endsWith('S')) {
        if (parseUtmZoneId(code)) return code;
      } else {
        const south = `${code}S`;
        if (parseUtmZoneId(south)) return south;
      }
    }
  }
  const sample = rawRings[0]?.[0];
  if (sample && Number.isFinite(sample[1])) {
    if (sample[1] < 1_000_000 && fallbackUtm.endsWith('S')) {
      return `${fallbackUtm.slice(0, 2)}N`;
    }
  }
  return parseUtmZoneId(fallbackUtm) ? fallbackUtm : '48S';
}

function projectRawRingsWithCrs(
  rawRings: Array<Array<[number, number]>>,
  crs: GisCrsSpec
): Array<Array<LatLngPoint>> {
  return rawRings.map((ring) =>
    ring.map(([x, y]) => {
      if (crs.kind === 'wgs84') return { lat: y, lng: x };
      const pt = unprojectCrsToLatLng(x, y, crs);
      return { lat: pt.lat, lng: pt.lng };
    })
  );
}

function checkProjectedCoords(rawRings: Array<Array<[number, number]>>): boolean {
  for (const ring of rawRings) {
    for (const [x, y] of ring) {
      if (Math.abs(x) > 180 || Math.abs(y) > 90) return true;
    }
  }
  return false;
}

function collectFields(features: GisRawFeature[]): string[] {
  const seen = new Set<string>();
  for (const f of features) {
    for (const k of Object.keys(f.properties)) {
      seen.add(k);
    }
  }
  return Array.from(seen);
}

function normalizeProps(
  raw: Record<string, unknown> | undefined,
  featureId?: string | number
): Record<string, string | number | boolean | null> {
  const props: Record<string, string | number | boolean | null> = {};
  if (featureId !== undefined && (!raw || raw.id === undefined)) {
    props.id = String(featureId);
  }
  if (!raw) return props;
  for (const [k, v] of Object.entries(raw)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    if (v === undefined || v === null) props[k] = null;
    else if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') props[k] = v;
    else props[k] = JSON.stringify(v);
  }
  return props;
}

function parseGeoJsonFeatures(text: string): GisRawFeature[] {
  const parsed = JSON.parse(text);
  const rawList: Array<{
    id?: string | number;
    geometry?: { type?: string; coordinates?: unknown } | null;
    properties?: Record<string, unknown>;
  }> = [];

  if (parsed?.type === 'FeatureCollection' && Array.isArray(parsed.features)) {
    rawList.push(...parsed.features);
  } else if (parsed?.type === 'Feature' && parsed.geometry) {
    rawList.push(parsed);
  } else if (parsed?.type && parsed?.coordinates) {
    rawList.push({ geometry: parsed, properties: {} });
  } else {
    throw new Error('Berkas GeoJSON harus berupa FeatureCollection atau Feature.');
  }

  const out: GisRawFeature[] = [];
  rawList.forEach((f, idx) => {
    const g = f.geometry;
    if (!g || !g.type || !g.coordinates) return;
    const props = normalizeProps(f.properties, f.id);
    const idBase = `gj_${idx + 1}`;

    if (g.type === 'Point' && Array.isArray(g.coordinates) && g.coordinates.length >= 2) {
      const x = Number(g.coordinates[0]);
      const y = Number(g.coordinates[1]);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        out.push({ id: idBase, kind: 'point', rawRings: [[[x, y]]], latLngRings: [], properties: props });
      }
    } else if (g.type === 'MultiPoint' && Array.isArray(g.coordinates)) {
      (g.coordinates as number[][]).forEach((pt, sub) => {
        const x = Number(pt?.[0]);
        const y = Number(pt?.[1]);
        if (Number.isFinite(x) && Number.isFinite(y)) {
          out.push({
            id: `${idBase}_${sub}`,
            kind: 'point',
            rawRings: [[[x, y]]],
            latLngRings: [],
            properties: props,
          });
        }
      });
    } else if (g.type === 'LineString' && Array.isArray(g.coordinates)) {
      const pts = (g.coordinates as number[][])
        .map((c) => [Number(c[0]), Number(c[1])] as [number, number])
        .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
      if (pts.length >= 2) {
        out.push({ id: idBase, kind: 'line', rawRings: [pts], latLngRings: [], properties: props });
      }
    } else if (g.type === 'MultiLineString' && Array.isArray(g.coordinates)) {
      (g.coordinates as number[][][]).forEach((line, sub) => {
        const pts = line
          .map((c) => [Number(c[0]), Number(c[1])] as [number, number])
          .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y));
        if (pts.length >= 2) {
          out.push({
            id: `${idBase}_${sub}`,
            kind: 'line',
            rawRings: [pts],
            latLngRings: [],
            properties: props,
          });
        }
      });
    } else if (g.type === 'Polygon' && Array.isArray(g.coordinates)) {
      const rings = (g.coordinates as number[][][])
        .map((r) =>
          r
            .map((c) => [Number(c[0]), Number(c[1])] as [number, number])
            .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
        )
        .filter((r) => r.length >= 3);
      if (rings.length > 0) {
        out.push({ id: idBase, kind: 'polygon', rawRings: rings, latLngRings: [], properties: props });
      }
    } else if (g.type === 'MultiPolygon' && Array.isArray(g.coordinates)) {
      (g.coordinates as number[][][][]).forEach((poly, sub) => {
        const rings = poly
          .map((r) =>
            r
              .map((c) => [Number(c[0]), Number(c[1])] as [number, number])
              .filter(([x, y]) => Number.isFinite(x) && Number.isFinite(y))
          )
          .filter((r) => r.length >= 3);
        if (rings.length > 0) {
          out.push({
            id: `${idBase}_${sub}`,
            kind: 'polygon',
            rawRings: rings,
            latLngRings: [],
            properties: props,
          });
        }
      });
    }
  });

  return out;
}

function parseDxfFeatures(text: string): GisRawFeature[] {
  const rawLines = text.split(/\r?\n/);
  const pairs: Array<{ code: number; value: string }> = [];
  for (let i = 0; i + 1 < rawLines.length; i += 2) {
    const code = Number.parseInt(rawLines[i].trim(), 10);
    const value = rawLines[i + 1].trim();
    if (!Number.isNaN(code)) pairs.push({ code, value });
  }

  const out: GisRawFeature[] = [];
  let inEntities = false;
  let currentType: string | null = null;
  let layer = '0';
  let handle = '';
  let textLabel = '';
  let x1: number | null = null;
  let y1: number | null = null;
  let x2: number | null = null;
  let y2: number | null = null;
  let polyFlag = 0;
  let polyPts: Array<[number, number]> = [];
  let activeVertexX: number | null = null;
  let activeVertexY: number | null = null;
  let inPolylineSeq = false;
  let seqLayer = '0';
  let seqHandle = '';
  let seqClosed = false;
  let seqPts: Array<[number, number]> = [];

  const flushActivePolyVertex = () => {
    if (activeVertexX !== null && activeVertexY !== null) {
      polyPts.push([activeVertexX, activeVertexY]);
      activeVertexX = null;
      activeVertexY = null;
    }
  };

  const flushEntity = () => {
    flushActivePolyVertex();
    if (!currentType) return;

    if (currentType === 'POINT' || currentType === 'TEXT' || currentType === 'MTEXT' || currentType === 'INSERT') {
      if (x1 !== null && y1 !== null && Number.isFinite(x1) && Number.isFinite(y1)) {
        out.push({
          id: `dxf_${out.length + 1}`,
          kind: 'point',
          rawRings: [[[x1, y1]]],
          latLngRings: [],
          properties: { id: handle || null, label: textLabel || null, layer, entityType: currentType },
        });
      }
    } else if (currentType === 'LINE') {
      if (
        x1 !== null &&
        y1 !== null &&
        x2 !== null &&
        y2 !== null &&
        Number.isFinite(x1) &&
        Number.isFinite(y1) &&
        Number.isFinite(x2) &&
        Number.isFinite(y2)
      ) {
        out.push({
          id: `dxf_${out.length + 1}`,
          kind: 'line',
          rawRings: [[[x1, y1], [x2, y2]]],
          latLngRings: [],
          properties: { id: handle || null, layer, entityType: 'LINE' },
        });
      }
    } else if (currentType === 'LWPOLYLINE' && polyPts.length >= 2) {
      const isClosed = (polyFlag & 1) === 1 && polyPts.length >= 3;
      if (isClosed) {
        const ring = [...polyPts, polyPts[0]];
        out.push({
          id: `dxf_${out.length + 1}`,
          kind: 'polygon',
          rawRings: [ring],
          latLngRings: [],
          properties: { id: handle || null, layer, entityType: 'LWPOLYLINE' },
        });
      } else {
        out.push({
          id: `dxf_${out.length + 1}`,
          kind: 'line',
          rawRings: [polyPts],
          latLngRings: [],
          properties: { id: handle || null, layer, entityType: 'LWPOLYLINE' },
        });
      }
    }

    currentType = null;
    layer = '0';
    handle = '';
    textLabel = '';
    x1 = null;
    y1 = null;
    x2 = null;
    y2 = null;
    polyFlag = 0;
    polyPts = [];
  };

  for (const { code, value } of pairs) {
    if (code === 2 && value.toUpperCase() === 'ENTITIES') {
      inEntities = true;
      continue;
    }
    if (inEntities && code === 0 && value.toUpperCase() === 'ENDSEC') {
      flushEntity();
      break;
    }
    if (!inEntities) continue;

    if (code === 0) {
      const upper = value.toUpperCase();
      if (inPolylineSeq) {
        if (upper === 'VERTEX') {
          flushEntity();
          currentType = 'VERTEX';
          continue;
        } else if (upper === 'SEQEND') {
          if (seqPts.length >= 2) {
            if (seqClosed && seqPts.length >= 3) {
              out.push({
                id: `dxf_${out.length + 1}`,
                kind: 'polygon',
                rawRings: [[...seqPts, seqPts[0]]],
                latLngRings: [],
                properties: { id: seqHandle || null, layer: seqLayer, entityType: 'POLYLINE' },
              });
            } else {
              out.push({
                id: `dxf_${out.length + 1}`,
                kind: 'line',
                rawRings: [seqPts],
                latLngRings: [],
                properties: { id: seqHandle || null, layer: seqLayer, entityType: 'POLYLINE' },
              });
            }
          }
          inPolylineSeq = false;
          seqPts = [];
          currentType = null;
          continue;
        }
      }
      flushEntity();
      if (upper === 'POLYLINE') {
        inPolylineSeq = true;
        seqLayer = '0';
        seqHandle = '';
        seqClosed = false;
        seqPts = [];
        currentType = 'POLYLINE';
      } else {
        currentType = upper;
      }
    } else if (inPolylineSeq && currentType === 'POLYLINE') {
      if (code === 8) seqLayer = value;
      else if (code === 5) seqHandle = value;
      else if (code === 70) seqClosed = (Number(value) & 1) === 1;
    } else if (inPolylineSeq && currentType === 'VERTEX') {
      if (code === 10) x1 = Number(value);
      else if (code === 20) {
        y1 = Number(value);
        if (x1 !== null && Number.isFinite(x1) && Number.isFinite(y1)) {
          seqPts.push([x1, y1]);
          x1 = null;
          y1 = null;
        }
      }
    } else if (currentType) {
      if (code === 8) layer = value;
      else if (code === 5) handle = value;
      else if (code === 1 || code === 3) textLabel = value;
      else if (code === 70) polyFlag = Number(value) || 0;
      else if (currentType === 'LWPOLYLINE') {
        if (code === 10) {
          flushActivePolyVertex();
          activeVertexX = Number(value);
        } else if (code === 20) {
          activeVertexY = Number(value);
        }
      } else {
        if (code === 10) x1 = Number(value);
        else if (code === 20) y1 = Number(value);
        else if (code === 11) x2 = Number(value);
        else if (code === 21) y2 = Number(value);
      }
    }
  }
  flushEntity();
  return out;
}

function splitCsvRow(line: string, delimiter: string): string[] {
  const out: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function parseWktGeometry(wkt: string): { kind: GisGeometryKind; rings: Array<Array<[number, number]>> } | null {
  const trimmed = wkt.trim();
  const parseCoords = (s: string): Array<[number, number]> =>
    s
      .split(',')
      .map((pair) => pair.trim().split(/\s+/).map(Number))
      .filter((nums) => nums.length >= 2 && Number.isFinite(nums[0]) && Number.isFinite(nums[1]))
      .map(([x, y]) => [x, y]);

  const pt = trimmed.match(/^POINT\s*\(\s*([^)]+)\)/i);
  if (pt) {
    const pts = parseCoords(pt[1]);
    return pts.length > 0 ? { kind: 'point', rings: [[pts[0]]] } : null;
  }
  const ln = trimmed.match(/^LINESTRING\s*\(\s*([^)]+)\)/i);
  if (ln) {
    const pts = parseCoords(ln[1]);
    return pts.length >= 2 ? { kind: 'line', rings: [pts] } : null;
  }
  const pg = trimmed.match(/^POLYGON\s*\(\(\s*([^)]+)\)\)/i);
  if (pg) {
    const pts = parseCoords(pg[1]);
    return pts.length >= 3 ? { kind: 'polygon', rings: [pts] } : null;
  }
  return null;
}

function parseCsvFeatures(text: string): GisRawFeature[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) throw new Error('Berkas CSV kosong atau hanya berisi header.');

  const headerLine = lines[0];
  const commaCount = (headerLine.match(/,/g) || []).length;
  const semiCount = (headerLine.match(/;/g) || []).length;
  const tabCount = (headerLine.match(/\t/g) || []).length;
  const delimiter = tabCount > commaCount && tabCount > semiCount ? '\t' : semiCount > commaCount ? ';' : ',';

  const headers = splitCsvRow(headerLine, delimiter).map((h, i) => h || `col_${i + 1}`);
  const lower = headers.map((h) => h.toLowerCase());
  const wktIdx = lower.findIndex((h) => h === 'wkt' || h === 'geom' || h === 'geometry');
  const latIdx = lower.findIndex((h) =>
    ['lat', 'latitude', 'y', 'lintang', 'northing'].includes(h)
  );
  const lngIdx = lower.findIndex((h) =>
    ['lng', 'lon', 'long', 'longitude', 'x', 'bujur', 'easting'].includes(h)
  );

  const out: GisRawFeature[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitCsvRow(lines[i], delimiter);
    const props: Record<string, string | number | boolean | null> = {};
    headers.forEach((h, idx) => {
      const raw = cols[idx] ?? '';
      if (raw === '') props[h] = null;
      else {
        const num = Number(raw);
        props[h] = Number.isFinite(num) && !/^0\d+/.test(raw) ? num : raw;
      }
    });

    if (wktIdx >= 0 && cols[wktIdx]) {
      const geom = parseWktGeometry(cols[wktIdx]);
      if (geom) {
        out.push({
          id: `csv_${i}`,
          kind: geom.kind,
          rawRings: geom.rings,
          latLngRings: [],
          properties: props,
        });
        continue;
      }
    }

    if (latIdx >= 0 && lngIdx >= 0) {
      const y = Number(cols[latIdx]);
      const x = Number(cols[lngIdx]);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        out.push({
          id: `csv_${i}`,
          kind: 'point',
          rawRings: [[[x, y]]],
          latLngRings: [],
          properties: props,
        });
      }
    }
  }
  return out;
}

function createDbfDecoder(cpgText?: string): TextDecoder {
  const raw = (cpgText ?? '').trim().toLowerCase();
  const candidates: string[] = [];
  if (raw.includes('1252') || raw.includes('ansi') || raw.includes('latin1') || raw.includes('8859')) {
    candidates.push('windows-1252', 'iso-8859-1');
  } else if (raw.includes('utf-8') || raw.includes('utf8') || raw.includes('65001')) {
    candidates.push('utf-8');
  }
  candidates.push('utf-8');
  for (const label of candidates) {
    try {
      return new TextDecoder(label);
    } catch {
      // Fallback to next supported label
    }
  }
  return new TextDecoder('utf-8');
}

function parseDbfRecords(
  buffer: Uint8Array,
  cpgText?: string
): Array<Record<string, string | number | null>> {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  if (buffer.length < 32) return [];
  const numRecords = view.getUint32(4, true);
  const headerLen = view.getUint16(8, true);
  const recordLen = view.getUint16(10, true);
  const decoder = createDbfDecoder(cpgText);

  const fields: Array<{ name: string; type: string; length: number }> = [];
  let pos = 32;
  while (pos + 32 <= headerLen && buffer[pos] !== 0x0d) {
    const rawName = decoder.decode(buffer.subarray(pos, pos + 11)).replace(/\0.*$/, '').trim();
    const type = String.fromCharCode(buffer[pos + 11]);
    const length = buffer[pos + 16];
    fields.push({ name: rawName || `COL_${fields.length + 1}`, type, length });
    pos += 32;
  }

  const out: Array<Record<string, string | number | null>> = [];
  for (let r = 0; r < numRecords; r++) {
    const recStart = headerLen + r * recordLen;
    if (recStart + recordLen > buffer.length) break;
    if (buffer[recStart] === 0x2a) {
      out.push({}); // Preserve record index alignment with .shp geometry records
      continue;
    }
    let fOff = recStart + 1;
    const obj: Record<string, string | number | null> = {};
    for (const f of fields) {
      const raw = decoder.decode(buffer.subarray(fOff, fOff + f.length)).trim();
      fOff += f.length;
      if (raw === '' || raw === '?') {
        obj[f.name] = null;
      } else if (f.type === 'N' || f.type === 'F') {
        const num = Number(raw);
        obj[f.name] = Number.isFinite(num) ? num : raw;
      } else {
        obj[f.name] = raw;
      }
    }
    out.push(obj);
  }
  return out;
}

function parseShpBinaryFeatures(
  shpBytes: Uint8Array,
  dbfBytes?: Uint8Array,
  cpgText?: string
): GisRawFeature[] {
  if (shpBytes.length < 100) throw new Error('Berkas .shp tidak valid atau terlalu pendek.');
  const view = new DataView(shpBytes.buffer, shpBytes.byteOffset, shpBytes.byteLength);
  if (view.getInt32(0, false) !== 9994) {
    throw new Error('Header berkas Shapefile (.shp) tidak valid.');
  }

  const dbfRows = dbfBytes ? parseDbfRecords(dbfBytes, cpgText) : [];
  const out: GisRawFeature[] = [];
  let offset = 100;
  let recIdx = 0;

  while (offset + 8 <= shpBytes.length) {
    const contentWords = view.getInt32(offset + 4, false);
    const contentBytes = contentWords * 2;
    const recStart = offset + 8;
    if (recStart + contentBytes > shpBytes.length) break;

    if (contentBytes >= 4) {
      const shapeType = view.getInt32(recStart, true);
      const attrs: Record<string, string | number | boolean | null> = {
        ...(dbfRows[recIdx] ?? {}),
      };

      if ((shapeType === 1 || shapeType === 11 || shapeType === 21) && contentBytes >= 20) {
        const x = view.getFloat64(recStart + 4, true);
        const y = view.getFloat64(recStart + 12, true);
        if (Number.isFinite(x) && Number.isFinite(y)) {
          out.push({
            id: `shp_${recIdx + 1}`,
            kind: 'point',
            rawRings: [[[x, y]]],
            latLngRings: [],
            properties: attrs,
          });
        }
      } else if (
        (shapeType === 3 || shapeType === 13 || shapeType === 23 || shapeType === 5 || shapeType === 15 || shapeType === 25) &&
        contentBytes >= 44
      ) {
        const isPoly = shapeType === 5 || shapeType === 15 || shapeType === 25;
        const numParts = view.getInt32(recStart + 36, true);
        const numPoints = view.getInt32(recStart + 40, true);
        const partsOffset = recStart + 44;
        const pointsOffset = partsOffset + numParts * 4;
        if (pointsOffset + numPoints * 16 <= recStart + contentBytes && numParts > 0 && numPoints > 0) {
          const partStarts: number[] = [];
          for (let p = 0; p < numParts; p++) {
            partStarts.push(view.getInt32(partsOffset + p * 4, true));
          }
          const rings: Array<Array<[number, number]>> = [];
          for (let p = 0; p < numParts; p++) {
            const startIdx = partStarts[p];
            const endIdx = p + 1 < numParts ? partStarts[p + 1] : numPoints;
            const pts: Array<[number, number]> = [];
            for (let k = startIdx; k < endIdx; k++) {
              const px = view.getFloat64(pointsOffset + k * 16, true);
              const py = view.getFloat64(pointsOffset + k * 16 + 8, true);
              if (Number.isFinite(px) && Number.isFinite(py)) pts.push([px, py]);
            }
            if ((isPoly && pts.length >= 3) || (!isPoly && pts.length >= 2)) {
              rings.push(pts);
            }
          }
          if (rings.length > 0) {
            if (isPoly) {
              out.push({
                id: `shp_${recIdx + 1}`,
                kind: 'polygon',
                rawRings: rings,
                latLngRings: [],
                properties: attrs,
              });
            } else {
              rings.forEach((lineRing, sub) => {
                out.push({
                  id: `shp_${recIdx + 1}_${sub}`,
                  kind: 'line',
                  rawRings: [lineRing],
                  latLngRings: [],
                  properties: attrs,
                });
              });
            }
          }
        }
      }
    }

    offset = recStart + contentBytes;
    recIdx++;
  }

  return out;
}

function buildSourceFromFeatures(
  displayName: string,
  fileName: string,
  formatLabel: GisSourceFile['formatLabel'],
  features: GisRawFeature[],
  prjText?: string,
  defaultUtmZone = '48S'
): GisSourceFile {
  if (features.length === 0) {
    throw new Error(`Tidak ditemukan fitur geometri (Titik, Garis, atau Poligon) pada "${fileName}".`);
  }

  const allRawRings = features.flatMap((f) => f.rawRings);
  const sampleCoord = allRawRings[0]?.[0];
  const isProjected = checkProjectedCoords(allRawRings);
  const detected = detectCrsFromPrjWkt(prjText, sampleCoord, defaultUtmZone);
  const crsSpec: GisCrsSpec =
    isProjected && detected.crs.kind === 'wgs84'
      ? makeCrsSpec('utm', autoPickProjectedUtm(allRawRings, prjText, defaultUtmZone))
      : detected.crs;
  const effectiveIsProjected = isProjected || crsSpec.kind !== 'wgs84';
  const utmZoneId =
    crsSpec.kind === 'utm'
      ? crsSpec.code
      : parseUtmZoneId(defaultUtmZone)
        ? defaultUtmZone
        : '48S';

  const projectedFeatures = features.map((f) => ({
    ...f,
    latLngRings: projectRawRingsWithCrs(f.rawRings, crsSpec),
  }));

  const byKind = new Map<GisGeometryKind, GisRawFeature[]>();
  projectedFeatures.forEach((f) => {
    const arr = byKind.get(f.kind) ?? [];
    arr.push(f);
    byKind.set(f.kind, arr);
  });

  const sourceId = `src_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const layers: GisLayerItem[] = [];
  (['line', 'point', 'polygon'] as GisGeometryKind[]).forEach((kind) => {
    const group = byKind.get(kind);
    if (!group || group.length === 0) return;
    layers.push({
      id: `${sourceId}_${kind}`,
      sourceId,
      sourceName: displayName,
      formatLabel,
      kind,
      fields: collectFields(group),
      features: group,
      assignTo: defaultAssignTarget(kind, displayName),
      filters: [],
    });
  });

  const warnings: string[] = [];
  if (effectiveIsProjected) {
    warnings.push(
      detected.detectedFromPrj
        ? `Proyeksi ${crsSpec.labelId} terdeteksi otomatis dari berkas .prj pada "${displayName}".`
        : `Koordinat terproyeksi (meter) terdeteksi tanpa .prj pada "${displayName}"; sementara diasumsikan ${crsSpec.labelId}.`
    );
  }

  return {
    id: sourceId,
    name: displayName,
    fileName,
    formatLabel,
    isProjected: effectiveIsProjected,
    utmZoneId,
    crsSpec,
    prjDetected: detected.detectedFromPrj,
    layers,
    warnings,
  };
}

export function reprojectGisSource(
  source: GisSourceFile,
  nextCrsOrUtmZone: string | GisCrsSpec
): GisSourceFile {
  const nextCrs: GisCrsSpec =
    typeof nextCrsOrUtmZone === 'string'
      ? nextCrsOrUtmZone === '4326' || nextCrsOrUtmZone.toLowerCase() === 'wgs84'
        ? makeCrsSpec('wgs84', '4326')
        : nextCrsOrUtmZone === '3857'
          ? makeCrsSpec('web_mercator', '3857')
          : nextCrsOrUtmZone.startsWith('tm3:')
            ? makeCrsSpec('tm3', nextCrsOrUtmZone.slice(4))
            : makeCrsSpec('utm', nextCrsOrUtmZone.replace(/^utm:/i, ''))
      : nextCrsOrUtmZone;

  const layers = source.layers.map((layer) => ({
    ...layer,
    features: layer.features.map((f) => ({
      ...f,
      latLngRings: projectRawRingsWithCrs(f.rawRings, nextCrs),
    })),
  }));
  return {
    ...source,
    isProjected: nextCrs.kind !== 'wgs84',
    utmZoneId: nextCrs.kind === 'utm' ? nextCrs.code : source.utmZoneId,
    crsSpec: nextCrs,
    layers,
  };
}

export async function parseGisSourceFiles(
  files: Array<{ name: string; buffer: ArrayBuffer | Uint8Array; text?: string }>,
  defaultUtmZone = '48S'
): Promise<GisSourceFile[]> {
  const decoder = new TextDecoder('utf-8');
  const results: GisSourceFile[] = [];

  const shpGroups = new Map<
    string,
    { name: string; shp?: Uint8Array; dbf?: Uint8Array; prj?: string; cpg?: string }
  >();

  const registerShpPart = (fileName: string, data: Uint8Array) => {
    const base = fileName.replace(/\.(shp|dbf|prj|shx|cpg)$/i, '');
    const key = base.toLowerCase();
    const grp = shpGroups.get(key) ?? { name: base.split('/').pop() || base };
    const lower = fileName.toLowerCase();
    if (lower.endsWith('.shp')) grp.shp = data;
    else if (lower.endsWith('.dbf')) grp.dbf = data;
    else if (lower.endsWith('.prj')) grp.prj = decoder.decode(data);
    else if (lower.endsWith('.cpg')) grp.cpg = decoder.decode(data);
    shpGroups.set(key, grp);
  };

  for (const f of files) {
    const lower = f.name.toLowerCase();
    const rawBytes = f.buffer instanceof Uint8Array ? f.buffer : new Uint8Array(f.buffer);
    if (lower.endsWith('.zip')) {
      const zipBuf = rawBytes.slice().buffer;
      const entries = await readZipEntries(zipBuf);
      for (const [entryName, data] of entries.entries()) {
        const el = entryName.toLowerCase();
        if (el.startsWith('__macosx')) continue;
        if (el.endsWith('.shp') || el.endsWith('.dbf') || el.endsWith('.prj') || el.endsWith('.cpg')) {
          registerShpPart(entryName, data);
        } else if (el.endsWith('.geojson') || el.endsWith('.json')) {
          const text = decoder.decode(data);
          const display = entryName.split('/').pop()?.replace(/\.(geojson|json)$/i, '') || entryName;
          results.push(
            buildSourceFromFeatures(display, entryName, 'ZIP', parseGeoJsonFeatures(text), undefined, defaultUtmZone)
          );
        } else if (el.endsWith('.dxf')) {
          const text = decoder.decode(data);
          const display = entryName.split('/').pop()?.replace(/\.dxf$/i, '') || entryName;
          results.push(
            buildSourceFromFeatures(display, entryName, 'ZIP', parseDxfFeatures(text), undefined, defaultUtmZone)
          );
        } else if (el.endsWith('.csv') || el.endsWith('.tsv')) {
          const text = decoder.decode(data);
          const display = entryName.split('/').pop()?.replace(/\.(csv|tsv)$/i, '') || entryName;
          results.push(
            buildSourceFromFeatures(display, entryName, 'ZIP', parseCsvFeatures(text), undefined, defaultUtmZone)
          );
        } else if (el.endsWith('.kml')) {
          const text = decoder.decode(data);
          const display = entryName.split('/').pop()?.replace(/\.kml$/i, '') || entryName;
          const kmlJson = JSON.stringify(parseKmlToGeoJson(text));
          results.push(
            buildSourceFromFeatures(display, entryName, 'KML', parseGeoJsonFeatures(kmlJson), undefined, defaultUtmZone)
          );
        } else if (el.endsWith('.kmz')) {
          const { kmlText } = await extractKmlFromKmzBytes(data);
          const display = entryName.split('/').pop()?.replace(/\.kmz$/i, '') || entryName;
          const kmlJson = JSON.stringify(parseKmlToGeoJson(kmlText));
          results.push(
            buildSourceFromFeatures(display, entryName, 'KMZ', parseGeoJsonFeatures(kmlJson), undefined, defaultUtmZone)
          );
        }
      }
    } else if (lower.endsWith('.shp') || lower.endsWith('.dbf') || lower.endsWith('.prj') || lower.endsWith('.cpg')) {
      registerShpPart(f.name, rawBytes);
    } else if (lower.endsWith('.geojson') || lower.endsWith('.json')) {
      const text = f.text ?? decoder.decode(rawBytes);
      const display = f.name.replace(/\.(geojson|json)$/i, '');
      results.push(
        buildSourceFromFeatures(display, f.name, 'JSON', parseGeoJsonFeatures(text), undefined, defaultUtmZone)
      );
    } else if (lower.endsWith('.kml')) {
      const text = f.text ?? decoder.decode(rawBytes);
      const display = f.name.replace(/\.kml$/i, '');
      const kmlJson = JSON.stringify(parseKmlToGeoJson(text));
      results.push(
        buildSourceFromFeatures(display, f.name, 'KML', parseGeoJsonFeatures(kmlJson), undefined, defaultUtmZone)
      );
    } else if (lower.endsWith('.kmz')) {
      const { kmlText } = await extractKmlFromKmzBytes(rawBytes);
      const display = f.name.replace(/\.kmz$/i, '');
      const kmlJson = JSON.stringify(parseKmlToGeoJson(kmlText));
      results.push(
        buildSourceFromFeatures(display, f.name, 'KMZ', parseGeoJsonFeatures(kmlJson), undefined, defaultUtmZone)
      );
    } else if (lower.endsWith('.dxf')) {
      const text = f.text ?? decoder.decode(rawBytes);
      const display = f.name.replace(/\.dxf$/i, '');
      results.push(
        buildSourceFromFeatures(display, f.name, 'DXF', parseDxfFeatures(text), undefined, defaultUtmZone)
      );
    } else if (lower.endsWith('.csv') || lower.endsWith('.tsv') || lower.endsWith('.txt')) {
      const text = f.text ?? decoder.decode(rawBytes);
      const display = f.name.replace(/\.(csv|tsv|txt)$/i, '');
      results.push(
        buildSourceFromFeatures(display, f.name, 'CSV', parseCsvFeatures(text), undefined, defaultUtmZone)
      );
    }
  }

  for (const grp of shpGroups.values()) {
    if (!grp.shp) continue;
    const feats = parseShpBinaryFeatures(grp.shp, grp.dbf, grp.cpg);
    results.push(
      buildSourceFromFeatures(grp.name, `${grp.name}.shp`, 'SHP', feats, grp.prj, defaultUtmZone)
    );
  }

  if (results.length === 0) {
    throw new Error(
      'Tidak ada layer GIS yang dapat dibaca. Gunakan GeoJSON (.geojson/.json), KML/KMZ (.kml/.kmz), DXF (.dxf), CSV (.csv), Shapefile (.shp+.dbf), atau ZIP.'
    );
  }

  return results;
}

export function filterGisFeatures(
  features: GisRawFeature[],
  filters: GisFilterRule[]
): GisRawFeature[] {
  if (!filters || filters.length === 0) return features;
  return features.filter((feat) => {
    for (const rule of filters) {
      if (!rule.field) continue;
      const rawVal = feat.properties[rule.field];
      const strVal = rawVal === null || rawVal === undefined ? '' : String(rawVal).trim();
      const targetStr = rule.value.trim();

      if (rule.operator === 'is_empty') {
        if (strVal !== '') return false;
      } else if (rule.operator === 'not_empty') {
        if (strVal === '') return false;
      } else if (rule.operator === 'equals') {
        if (strVal.toLowerCase() !== targetStr.toLowerCase()) return false;
      } else if (rule.operator === 'not_equals') {
        if (strVal.toLowerCase() === targetStr.toLowerCase()) return false;
      } else if (rule.operator === 'contains') {
        if (!strVal.toLowerCase().includes(targetStr.toLowerCase())) return false;
      } else {
        const nVal = Number(rawVal);
        const nTarget = Number(targetStr);
        if (!Number.isFinite(nVal) || !Number.isFinite(nTarget)) return false;
        if (rule.operator === 'gt' && !(nVal > nTarget)) return false;
        if (rule.operator === 'gte' && !(nVal >= nTarget)) return false;
        if (rule.operator === 'lt' && !(nVal < nTarget)) return false;
        if (rule.operator === 'lte' && !(nVal <= nTarget)) return false;
      }
    }
    return true;
  });
}

function getIdPrefixForTarget(target: GisAssignTarget): string {
  switch (target) {
    case 'pipe':
      return 'P';
    case 'pump':
      return 'PU';
    case 'valve':
      return 'V';
    case 'junction':
      return 'J';
    case 'reservoir':
      return 'R';
    case 'tank':
      return 'T';
    case 'customer-point':
      return 'SR';
    case 'zone':
      return 'DMA';
    default:
      return 'A';
  }
}

function resolveMappedValue(
  feature: GisRawFeature,
  index: number,
  fieldKey: string,
  entry: AttributeMappingEntry | undefined,
  target: GisAssignTarget,
  projectSettings: ModelBuilderProjectSettings,
  demOpts?: {
    elevationSource: ElevationSourceId;
    datumOffsetM: number;
    userDem?: UserDemLayerConfig | null;
  },
  resolvedMaterial?: string,
  resolvedYear?: number | null
): { raw: string | number | null; display: string; isDefault: boolean } {
  const mode = entry?.mode ?? 'empty';

  if (mode === 'auto' && fieldKey === 'id') {
    const val = `${getIdPrefixForTarget(target)}${index + 1}`;
    return { raw: val, display: val, isDefault: true };
  }

  if (mode === 'empty') {
    return { raw: null, display: '', isDefault: true };
  }

  if (mode === 'dem' && fieldKey === 'elevation') {
    const pt = feature.latLngRings[0]?.[0];
    if (pt && demOpts) {
      const sampled = sampleActiveDemElevationMeters(
        pt,
        demOpts.elevationSource,
        demOpts.datumOffsetM,
        demOpts.userDem
      );
      if (sampled.elevationM !== null) {
        const val =
          projectSettings.unitSystem === 'US'
            ? Number((sampled.elevationM / 0.3048).toFixed(1))
            : sampled.elevationM;
        return { raw: val, display: String(val), isDefault: true };
      }
    }
    const fallback = Number(entry?.defaultValue ?? 0) || 0;
    return { raw: fallback, display: String(fallback), isDefault: true };
  }

  if (mode === 'suggest-roughness' && fieldKey === 'roughness') {
    const sugg = suggestPipeRoughness(
      resolvedMaterial,
      resolvedYear,
      projectSettings.headlossFormula
    );
    return { raw: sugg.value, display: String(sugg.value), isDefault: true };
  }

  if (mode === 'field' && entry?.fieldName) {
    const propVal = feature.properties[entry.fieldName];
    if (propVal !== undefined && propVal !== null && String(propVal).trim() !== '') {
      return {
        raw: typeof propVal === 'boolean' ? (propVal ? 1 : 0) : propVal,
        display: String(propVal),
        isDefault: false,
      };
    }
    return { raw: null, display: '', isDefault: true };
  }

  const def = entry?.defaultValue ?? '';
  if (fieldKey === 'status') {
    const str = String(def || 'Open');
    const idLabel = str === 'Closed' ? 'Tertutup' : str === 'CV' ? 'Katup Periksa' : 'Terbuka';
    return { raw: str, display: idLabel, isDefault: true };
  }
  return { raw: def === '' ? null : def, display: String(def), isDefault: true };
}

export interface AttributePreviewResult {
  columns: Array<{ key: string; label: string }>;
  rows: Array<{
    featureId: string;
    cells: Array<{ value: string; isDefault: boolean }>;
  }>;
  totalFiltered: number;
}

export function buildAttributePreviewRows(
  layer: GisLayerItem,
  mapping: LayerAttributeMapping,
  customMappings: CustomAttrMapping[],
  projectSettings: ModelBuilderProjectSettings,
  lang: 'id' | 'en' = 'id',
  maxRows = 100,
  demOpts?: {
    elevationSource: ElevationSourceId;
    datumOffsetM: number;
    userDem?: UserDemLayerConfig | null;
  }
): AttributePreviewResult {
  const schema = getAttributeSchemaForTarget(layer.assignTo, projectSettings.unitSystem);
  const filtered = filterGisFeatures(layer.features, layer.filters);

  const columns: Array<{ key: string; label: string }> = [
    ...schema.map((s) => ({ key: s.key, label: lang === 'id' ? s.labelId : s.labelEn })),
    ...customMappings
      .filter((c) => c.attrName.trim())
      .map((c) => ({ key: `custom:${c.id}`, label: c.attrName })),
  ];

  const slice = filtered.slice(0, maxRows);
  const rows = slice.map((feat, idx) => {
    const matRes = resolveMappedValue(
      feat,
      idx,
      'material',
      mapping.material,
      layer.assignTo,
      projectSettings
    );
    const yrRes = resolveMappedValue(
      feat,
      idx,
      'installYear',
      mapping.installYear,
      layer.assignTo,
      projectSettings
    );

    const cells: Array<{ value: string; isDefault: boolean }> = schema.map((s) => {
      const res = resolveMappedValue(
        feat,
        idx,
        s.key,
        mapping[s.key],
        layer.assignTo,
        projectSettings,
        demOpts,
        typeof matRes.raw === 'string' ? matRes.raw : undefined,
        yrRes.raw !== null && Number.isFinite(Number(yrRes.raw)) ? Number(yrRes.raw) : null
      );
      if (s.key === 'status' && res.isDefault && mapping.status?.mode === 'default') {
        const sRaw = String(res.raw || 'Open');
        const label =
          lang === 'id'
            ? sRaw === 'Closed'
              ? 'Tertutup'
              : sRaw === 'CV'
                ? 'Katup Periksa'
                : 'Terbuka'
            : sRaw;
        return { value: label, isDefault: true };
      }
      return { value: res.display, isDefault: res.isDefault };
    });

    for (const cm of customMappings) {
      if (!cm.attrName.trim()) continue;
      const v = cm.fieldName ? feat.properties[cm.fieldName] : null;
      cells.push({
        value: v !== null && v !== undefined ? String(v) : '',
        isDefault: v === null || v === undefined || String(v).trim() === '',
      });
    }

    return { featureId: feat.id, cells };
  });

  return { columns, rows, totalFiltered: filtered.length };
}

export interface BuildNetworkOptions {
  settings: ModelBuilderProjectSettings;
  sources: GisSourceFile[];
  layerMappings: Record<string, LayerAttributeMapping>;
  customMappingsByTarget: Partial<Record<GisAssignTarget, CustomAttrMapping[]>>;
  snapToleranceMeters?: number;
  topologyClean?: TopologyCleanOptions;
  demOpts?: {
    elevationSource: ElevationSourceId;
    datumOffsetM: number;
    userDem?: UserDemLayerConfig | null;
  };
}

export interface BuildNetworkOutput {
  network: HydraulicNetwork;
  gisOverlay: GeoJSON.FeatureCollection | null;
  topologyReport?: TopologyCleanReport;
  stats: {
    junctions: number;
    reservoirs: number;
    tanks: number;
    pipes: number;
    pumps: number;
    valves: number;
    customerPoints: number;
    zones: number;
  };
}

function pointInRingSimple(lat: number, lng: number, ring: LatLngPoint[]): boolean {
  if (ring.length < 3) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].lng;
    const yi = ring[i].lat;
    const xj = ring[j].lng;
    const yj = ring[j].lat;
    const intersect = yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function buildNetworkFromGisBuilder(opts: BuildNetworkOptions): BuildNetworkOutput {
  const { settings, sources, layerMappings, customMappingsByTarget, demOpts } = opts;
  const isUs = settings.unitSystem === 'US';
  const snapMeters = opts.snapToleranceMeters ?? 1.5;
  const snapDeg = snapMeters / 111195;

  const baseOptions = createDefaultOptions();
  baseOptions.flowUnits = settings.flowUnits;
  baseOptions.headlossFormula = settings.headlossFormula;

  const nodes: Record<string, NetworkNode> = {};
  const links: Record<string, NetworkLink> = {};
  const customerPoints: Record<string, CustomerPoint> = {};
  const zones: ZonePolygon[] = [];
  const customAttributes: CustomAttributeDef[] = [];
  const registeredCustomNames = new Set<string>();
  const zoneGeoFeatures: GeoJSON.Feature[] = [];

  const conv = getUnitConversion(settings.flowUnits, baseOptions.specificGravity);

  Object.entries(customMappingsByTarget).forEach(([targetKey, list]) => {
    const scope: CustomAttributeDef['appliesTo'] =
      targetKey === 'pipe' || targetKey === 'pump' || targetKey === 'valve' ? 'link' : 'node';
    for (const cm of list ?? []) {
      const trimmed = cm.attrName.trim();
      if (!trimmed) continue;
      if (!registeredCustomNames.has(`${scope}:${trimmed}`)) {
        registeredCustomNames.add(`${scope}:${trimmed}`);
        customAttributes.push({
          id: `cattr_${Date.now()}_${customAttributes.length + 1}`,
          name: trimmed,
          appliesTo: scope,
          type: cm.type,
          defaultValue: null,
          nullable: true,
        });
      }
    }
  });

  const bucketSizeDeg = Math.max(snapDeg * 2, 0.00004);
  const buckets = new Map<string, string[]>();
  const bucketKey = (lat: number, lng: number) =>
    `${Math.floor(lat / bucketSizeDeg)}_${Math.floor(lng / bucketSizeDeg)}`;

  const indexNode = (node: NetworkNode) => {
    const key = bucketKey(node.lat, node.lng);
    const list = buckets.get(key) ?? [];
    list.push(node.id);
    buckets.set(key, list);
  };

  const findSnapNode = (lat: number, lng: number): NetworkNode | null => {
    const bx = Math.floor(lat / bucketSizeDeg);
    const by = Math.floor(lng / bucketSizeDeg);
    let best: NetworkNode | null = null;
    let bestDist = snapDeg;

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const ids = buckets.get(`${bx + dx}_${by + dy}`);
        if (!ids) continue;
        for (const id of ids) {
          const n = nodes[id];
          if (!n) continue;
          const d = Math.hypot(n.lat - lat, n.lng - lng);
          if (d <= bestDist) {
            bestDist = d;
            best = n;
          }
        }
      }
    }
    return best;
  };

  const uniqueId = (preferred: string, map: Record<string, unknown>, prefix: string): string => {
    const clean = preferred.replace(/[\s;[\]]+/g, '_').trim();
    if (clean && !map[clean]) return clean;
    let seq = Object.keys(map).length + 1;
    while (map[`${prefix}${seq}`]) seq++;
    return `${prefix}${seq}`;
  };

  const allLayers = sources.flatMap((s) => s.layers);

  const extractCustomAttrs = (
    feat: GisRawFeature,
    target: GisAssignTarget
  ): Record<string, string | number | null> | undefined => {
    const cms = customMappingsByTarget[target] ?? [];
    const out: Record<string, string | number | null> = {};
    let hasAny = false;
    for (const cm of cms) {
      const k = cm.attrName.trim();
      if (!k || !cm.fieldName) continue;
      const v = feat.properties[cm.fieldName];
      if (v === undefined || v === null || String(v).trim() === '') {
        out[k] = null;
      } else if (cm.type === 'number') {
        const num = Number(v);
        out[k] = Number.isFinite(num) ? num : null;
      } else {
        out[k] = String(v);
      }
      hasAny = true;
    }
    return hasAny ? out : undefined;
  };

  // Pass 1: Point-based nodes
  for (const layer of allLayers) {
    if (!['reservoir', 'tank', 'junction'].includes(layer.assignTo)) continue;
    const mapping =
      layerMappings[layer.id] ?? createInitialMappingForTarget(layer.assignTo, settings.unitSystem, layer.fields);
    const filtered = filterGisFeatures(layer.features, layer.filters);

    filtered.forEach((feat, idx) => {
      const pt = feat.latLngRings[0]?.[0];
      if (!pt) return;
      const idRes = resolveMappedValue(feat, idx, 'id', mapping.id, layer.assignTo, settings);
      const id = uniqueId(String(idRes.raw ?? ''), nodes, getIdPrefixForTarget(layer.assignTo));
      const elevRes = resolveMappedValue(feat, idx, 'elevation', mapping.elevation, layer.assignTo, settings, demOpts);
      const elevation = Number.isFinite(Number(elevRes.raw)) ? Number(elevRes.raw) : 0;
      const customAttrs = extractCustomAttrs(feat, layer.assignTo);

      if (layer.assignTo === 'reservoir') {
        const headRes = resolveMappedValue(feat, idx, 'head', mapping.head, 'reservoir', settings);
        const head = Number.isFinite(Number(headRes.raw)) ? Number(headRes.raw) : elevation + (isUs ? 80 : 30);
        const node: ReservoirNode = {
          id,
          type: 'reservoir',
          lat: pt.lat,
          lng: pt.lng,
          elevation,
          head,
          enabled: true,
          customAttributes: customAttrs,
        };
        nodes[id] = node;
        indexNode(node);
      } else if (layer.assignTo === 'tank') {
        const diaRes = resolveMappedValue(feat, idx, 'diameter', mapping.diameter, 'tank', settings);
        const initRes = resolveMappedValue(feat, idx, 'initLevel', mapping.initLevel, 'tank', settings);
        const maxRes = resolveMappedValue(feat, idx, 'maxLevel', mapping.maxLevel, 'tank', settings);
        const node: TankNode = {
          id,
          type: 'tank',
          lat: pt.lat,
          lng: pt.lng,
          elevation,
          diameter: Number(diaRes.raw) > 0 ? Number(diaRes.raw) : isUs ? 30 : 10,
          initLevel: Number(initRes.raw) >= 0 ? Number(initRes.raw) : isUs ? 10 : 3,
          minLevel: 0,
          maxLevel: Number(maxRes.raw) > 0 ? Number(maxRes.raw) : isUs ? 20 : 6,
          minVolume: 0,
          enabled: true,
          customAttributes: customAttrs,
        };
        nodes[id] = node;
        indexNode(node);
      } else {
        const demRes = resolveMappedValue(feat, idx, 'baseDemand', mapping.baseDemand, 'junction', settings);
        const emitRes = resolveMappedValue(feat, idx, 'emitterCoeff', mapping.emitterCoeff, 'junction', settings);
        const tagRes = resolveMappedValue(feat, idx, 'tag', mapping.tag, 'junction', settings);
        const node: JunctionNode = {
          id,
          type: 'junction',
          lat: pt.lat,
          lng: pt.lng,
          elevation,
          baseDemand: Number.isFinite(Number(demRes.raw)) ? Number(demRes.raw) : 0,
          emitterCoeff: emitRes.raw !== null && Number.isFinite(Number(emitRes.raw)) ? Number(emitRes.raw) : null,
          tag: tagRes.raw ? String(tagRes.raw) : undefined,
          enabled: true,
          customAttributes: customAttrs,
        };
        nodes[id] = node;
        indexNode(node);
      }
    });
  }

  let autoJunctionSeq = Object.keys(nodes).length + 1;
  const getOrCreateEndpointNode = (pt: LatLngPoint): NetworkNode => {
    const snapped = findSnapNode(pt.lat, pt.lng);
    if (snapped) return snapped;

    while (nodes[`J${autoJunctionSeq}`]) autoJunctionSeq++;
    const id = `J${autoJunctionSeq++}`;
    let elevation = 0;
    if (demOpts) {
      const sampled = sampleActiveDemElevationMeters(
        pt,
        demOpts.elevationSource,
        demOpts.datumOffsetM,
        demOpts.userDem
      );
      if (sampled.elevationM !== null) {
        elevation = isUs ? Number((sampled.elevationM / 0.3048).toFixed(1)) : sampled.elevationM;
      }
    }
    const j: JunctionNode = {
      id,
      type: 'junction',
      lat: pt.lat,
      lng: pt.lng,
      elevation,
      baseDemand: 0,
      enabled: true,
    };
    nodes[id] = j;
    indexNode(j);
    return j;
  };

  // Pass 2: Line-based links with SpatialGrid Topology Cleaning
  interface PendingLinkRecord {
    assignTo: 'pipe' | 'pump' | 'valve';
    feat: GisRawFeature;
    featIdx: number;
    mapping: LayerAttributeMapping;
  }
  const pendingLinkMeta = new Map<string, PendingLinkRecord>();
  const rawTopologyLines: Array<{ sourceKey: string; points: LatLngPoint[] }> = [];

  for (const layer of allLayers) {
    if (!['pipe', 'pump', 'valve'].includes(layer.assignTo)) continue;
    const mapping =
      layerMappings[layer.id] ?? createInitialMappingForTarget(layer.assignTo, settings.unitSystem, layer.fields);
    const filtered = filterGisFeatures(layer.features, layer.filters);

    filtered.forEach((feat, idx) => {
      const line = feat.latLngRings[0];
      if (!line || line.length < 2) return;
      const sourceKey = `${layer.id}::${feat.id}::${idx}`;
      pendingLinkMeta.set(sourceKey, {
        assignTo: layer.assignTo as 'pipe' | 'pump' | 'valve',
        feat,
        featIdx: idx,
        mapping,
      });
      rawTopologyLines.push({ sourceKey, points: line });
    });
  }

  const topoResult = cleanGisTopology(
    rawTopologyLines,
    Object.values(nodes).map((n) => ({ id: n.id, lat: n.lat, lng: n.lng })),
    {
      snapToleranceMeters: opts.topologyClean?.snapToleranceMeters ?? snapMeters,
      splitIntersections: opts.topologyClean?.splitIntersections ?? true,
      snapToSegments: opts.topologyClean?.snapToSegments ?? true,
      deduplicateSegments: opts.topologyClean?.deduplicateSegments ?? true,
      minSegmentLengthMeters: opts.topologyClean?.minSegmentLengthMeters ?? 0.25,
    }
  );

  for (const cleanLine of topoResult.lines) {
    const meta = pendingLinkMeta.get(cleanLine.sourceKey);
    if (!meta) continue;
    const { assignTo, feat, featIdx: idx, mapping } = meta;
    const line = cleanLine.points;
    if (line.length < 2) continue;

    const startPt = line[0];
    const endPt = line[line.length - 1];
    const fromNode = getOrCreateEndpointNode(startPt);
    const toNode = getOrCreateEndpointNode(endPt);
    if (fromNode.id === toNode.id) continue;

    const vertices = line.slice(1, -1);
    const idRes = resolveMappedValue(feat, idx, 'id', mapping.id, assignTo, settings);
    const id = uniqueId(String(idRes.raw ?? ''), links, getIdPrefixForTarget(assignTo));
    const customAttrs = extractCustomAttrs(feat, assignTo);

    if (assignTo === 'pipe') {
        const diaRes = resolveMappedValue(feat, idx, 'diameter', mapping.diameter, 'pipe', settings);
        const mlRes = resolveMappedValue(feat, idx, 'minorLoss', mapping.minorLoss, 'pipe', settings);
        const stRes = resolveMappedValue(feat, idx, 'status', mapping.status, 'pipe', settings);
        const matRes = resolveMappedValue(feat, idx, 'material', mapping.material, 'pipe', settings);
        const yrRes = resolveMappedValue(feat, idx, 'installYear', mapping.installYear, 'pipe', settings);
        const matVal = typeof matRes.raw === 'string' && matRes.raw.trim() ? matRes.raw.trim() : undefined;
        const yrVal = yrRes.raw !== null && Number.isFinite(Number(yrRes.raw)) ? Number(yrRes.raw) : null;
        const roughRes = resolveMappedValue(
          feat,
          idx,
          'roughness',
          mapping.roughness,
          'pipe',
          settings,
          demOpts,
          matVal,
          yrVal
        );

        const lenMeters = Math.max(
          1,
          calculatePolylineLengthMeters([
            { lat: fromNode.lat, lng: fromNode.lng },
            ...vertices,
            { lat: toNode.lat, lng: toNode.lng },
          ])
        );
        const length = Number((lenMeters / conv.lengthToM).toFixed(2));
        const rawDiameter = diaRes.raw !== null && Number.isFinite(Number(diaRes.raw)) && Number(diaRes.raw) > 0
          ? Number(diaRes.raw)
          : isUs
            ? 6
            : 150;
        const rawRoughness =
          roughRes.raw !== null && Number.isFinite(Number(roughRes.raw)) && Number(roughRes.raw) > 0
            ? Number(roughRes.raw)
            : settings.headlossFormula === 'D-W'
              ? 0.02
              : settings.headlossFormula === 'C-M'
                ? 0.01
                : 130;
        const rawStatus = String(stRes.raw || 'Open');
        const status: PipeStatus =
          rawStatus === 'Closed' ? 'Closed' : rawStatus === 'CV' ? 'CV' : 'Open';

        const pipe: PipeLink = {
          id,
          type: 'pipe',
          fromNode: fromNode.id,
          toNode: toNode.id,
          vertices,
          length,
          diameter: rawDiameter,
          roughness: rawRoughness,
          minorLoss: mlRes.raw !== null && Number.isFinite(Number(mlRes.raw)) ? Number(mlRes.raw) : 0,
          status,
          material: matVal,
          installYear: yrVal,
          enabled: true,
          customAttributes: customAttrs,
        };
        links[id] = pipe;
      } else if (assignTo === 'pump') {
        const pwrRes = resolveMappedValue(feat, idx, 'power', mapping.power, 'pump', settings);
        const stRes = resolveMappedValue(feat, idx, 'status', mapping.status, 'pump', settings);
        const pump: PumpLink = {
          id,
          type: 'pump',
          fromNode: fromNode.id,
          toNode: toNode.id,
          vertices,
          pumpType: 'constant-power',
          power: Number(pwrRes.raw) > 0 ? Number(pwrRes.raw) : 15,
          status: String(stRes.raw) === 'Closed' ? 'Closed' : 'Open',
          speed: 1,
          efficiency: 75,
          enabled: true,
          customAttributes: customAttrs,
        };
        links[id] = pump;
      } else {
        const vtRes = resolveMappedValue(feat, idx, 'valveType', mapping.valveType, 'valve', settings);
        const diaRes = resolveMappedValue(feat, idx, 'diameter', mapping.diameter, 'valve', settings);
        const setRes = resolveMappedValue(feat, idx, 'setting', mapping.setting, 'valve', settings);
        const vtRaw = String(vtRes.raw || 'PRV').toUpperCase();
        const valveType: ValveType = (['PRV', 'PSV', 'PBV', 'FCV', 'TCV', 'GPV'].includes(vtRaw)
          ? vtRaw
          : 'PRV') as ValveType;
        const valve: ValveLink = {
          id,
          type: 'valve',
          fromNode: fromNode.id,
          toNode: toNode.id,
          vertices,
          valveType,
          diameter: Number(diaRes.raw) > 0 ? Number(diaRes.raw) : isUs ? 6 : 150,
          setting: Number.isFinite(Number(setRes.raw)) ? Number(setRes.raw) : 30,
          minorLoss: 0,
          status: 'Active',
          enabled: true,
          customAttributes: customAttrs,
        };
        links[id] = valve;
      }
  }

  // Pass 3: Customer points
  for (const layer of allLayers) {
    if (layer.assignTo !== 'customer-point') continue;
    const mapping =
      layerMappings[layer.id] ?? createInitialMappingForTarget('customer-point', settings.unitSystem, layer.fields);
    const filtered = filterGisFeatures(layer.features, layer.filters);

    filtered.forEach((feat, idx) => {
      const ring = feat.latLngRings[0];
      if (!ring || ring.length === 0) return;
      const lat = ring.reduce((s, p) => s + p.lat, 0) / ring.length;
      const lng = ring.reduce((s, p) => s + p.lng, 0) / ring.length;
      const idRes = resolveMappedValue(feat, idx, 'id', mapping.id, 'customer-point', settings);
      const id = uniqueId(String(idRes.raw ?? ''), customerPoints, 'SR');
      const lblRes = resolveMappedValue(feat, idx, 'label', mapping.label, 'customer-point', settings);
      const demRes = resolveMappedValue(feat, idx, 'baseDemand', mapping.baseDemand, 'customer-point', settings);
      const znRes = resolveMappedValue(feat, idx, 'zone', mapping.zone, 'customer-point', settings);
      customerPoints[id] = {
        id,
        label: String(lblRes.raw || id),
        lat,
        lng,
        baseDemand: Number.isFinite(Number(demRes.raw)) ? Number(demRes.raw) : 0.05,
        zone: znRes.raw ? String(znRes.raw) : undefined,
        enabled: true,
      };
    });
  }

  // Pass 4: Zones
  for (const layer of allLayers) {
    if (layer.assignTo !== 'zone') continue;
    const mapping =
      layerMappings[layer.id] ?? createInitialMappingForTarget('zone', settings.unitSystem, layer.fields);
    const filtered = filterGisFeatures(layer.features, layer.filters);

    filtered.forEach((feat, idx) => {
      const ring = feat.latLngRings[0];
      if (!ring || ring.length < 3) return;
      const idRes = resolveMappedValue(feat, idx, 'id', mapping.id, 'zone', settings);
      const zoneName = String(idRes.raw || `DMA-${zones.length + 1}`);
      zones.push({
        id: `zone_${zones.length + 1}`,
        name: zoneName,
        color: '#0284c7',
        coordinates: ring,
      });
      zoneGeoFeatures.push({
        type: 'Feature',
        properties: { name: zoneName },
        geometry: {
          type: 'Polygon',
          coordinates: [ring.map((p) => [p.lng, p.lat])],
        },
      });
      for (const node of Object.values(nodes)) {
        if (!node.tag && pointInRingSimple(node.lat, node.lng, ring)) {
          node.tag = zoneName;
        }
      }
    });
  }

  const nodeList = Object.values(nodes);
  const firstProjectedSource = sources.find((s) => s.isProjected);
  const preferredUtmZone = firstProjectedSource
    ? firstProjectedSource.utmZoneId
    : nodeList.length > 0
      ? detectNaturalUtmZone(nodeList[0].lat, nodeList[0].lng).id
      : undefined;

  const network: HydraulicNetwork = {
    id: `net_${Date.now()}`,
    name: settings.name.trim() || 'Model GIS Baru',
    description: `Dibangun dari ${sources.map((s) => s.fileName).join(', ')}`,
    options: baseOptions,
    patterns: {},
    curves: {},
    controls: [],
    rules: [],
    nodes,
    links,
    customerPoints,
    pipeLibrary: DEFAULT_PIPE_LIBRARY.map((p) => ({ ...p })),
    pumpLibrary: [],
    customAttributes,
    selectionSets: [],
    bookmarks: [],
    zones,
    coordinateBounds: {
      isSchematic: false,
      projectionStatus: 'wgs84',
      preferredUtmZone,
      displayCrs: 'WGS84',
    },
  };

  // Enforce Tahap 1 Topology Invariant Gate before handing network to workspace/WASM
  const repairedNetwork = repairNetworkInvariants(network).network;

  const stats = {
    junctions: Object.values(repairedNetwork.nodes).filter((n) => n.type === 'junction').length,
    reservoirs: Object.values(repairedNetwork.nodes).filter((n) => n.type === 'reservoir').length,
    tanks: Object.values(repairedNetwork.nodes).filter((n) => n.type === 'tank').length,
    pipes: Object.values(repairedNetwork.links).filter((l) => l.type === 'pipe').length,
    pumps: Object.values(repairedNetwork.links).filter((l) => l.type === 'pump').length,
    valves: Object.values(repairedNetwork.links).filter((l) => l.type === 'valve').length,
    customerPoints: Object.keys(repairedNetwork.customerPoints ?? {}).length,
    zones: (repairedNetwork.zones ?? []).length,
  };

  return {
    network: repairedNetwork,
    gisOverlay:
      zoneGeoFeatures.length > 0 ? { type: 'FeatureCollection', features: zoneGeoFeatures } : null,
    topologyReport: topoResult.report,
    stats,
  };
}
