import {
  GisRawFeature,
  GisSourceFile,
  parseGisSourceFiles,
  reprojectGisSource,
} from './gisModelBuilder';
import {
  HydraulicNetwork,
  LatLngPoint,
  ZoneColorBy,
  ZoneLabelBy,
  ZonePaletteId,
  ZonePolygon,
} from './types';

export interface ZonePaletteDef {
  id: ZonePaletteId;
  nameId: string;
  nameEn: string;
  colors: string[];
}

export const ZONE_PALETTES: Record<ZonePaletteId, ZonePaletteDef> = {
  'spectrum-10': {
    id: 'spectrum-10',
    nameId: 'Spektrum 10 Warna',
    nameEn: 'Spectrum 10',
    colors: [
      '#3f2b7d',
      '#2475b6',
      '#21a074',
      '#6ec555',
      '#e8d738',
      '#f09436',
      '#e04832',
      '#b0326f',
      '#7e2a79',
      '#8e3b2e',
    ],
  },
  'pastel-soft': {
    id: 'pastel-soft',
    nameId: 'Pastel Lembut',
    nameEn: 'Soft Pastel',
    colors: [
      '#66c2a5',
      '#fc8d62',
      '#8da0cb',
      '#e78ac3',
      '#a6d854',
      '#ffd92f',
      '#e5c494',
      '#7fcdbb',
      '#b3b3b3',
      '#80b1d3',
    ],
  },
  'tableau-10': {
    id: 'tableau-10',
    nameId: 'Klasik 10 (Tableau)',
    nameEn: 'Classic 10 (Tableau)',
    colors: [
      '#4e79a7',
      '#f28e2b',
      '#e15759',
      '#76b7b2',
      '#59a14f',
      '#edc948',
      '#b07aa1',
      '#ff9da7',
      '#9c755f',
      '#bab0ac',
    ],
  },
  'ocean-emerald': {
    id: 'ocean-emerald',
    nameId: 'Samudra & Zamrud',
    nameEn: 'Ocean & Emerald',
    colors: [
      '#0284c7',
      '#0891b2',
      '#0d9488',
      '#059669',
      '#16a34a',
      '#2563eb',
      '#4f46e5',
      '#7c3aed',
      '#0369a1',
      '#14b8a6',
    ],
  },
  'warm-terracotta': {
    id: 'warm-terracotta',
    nameId: 'Terakota Hangat',
    nameEn: 'Warm Terracotta',
    colors: [
      '#c2410c',
      '#d97706',
      '#ca8a04',
      '#b45309',
      '#be123c',
      '#9f1239',
      '#a16207',
      '#ea580c',
      '#e11d48',
      '#854d0e',
    ],
  },
};

export interface ParsedZoneFeature {
  id: string;
  sourceFileName: string;
  rings: LatLngPoint[][];
  properties: Record<string, string | number | boolean | null>;
}

export interface ParsedZoneFileSummary {
  id: string;
  fileName: string;
  formatLabel: GisSourceFile['formatLabel'] | 'GEOJSON' | 'SHAPEFILE';
  featureCount: number;
  isProjected: boolean;
  utmZoneId: string;
}

export interface ParsedZoneDataset {
  fileSummaries: ParsedZoneFileSummary[];
  features: ParsedZoneFeature[];
  fields: string[];
  suggestedLabelField: string;
  warnings: string[];
}

export const AUTO_ZONE_LABEL_FIELD = '__auto__';

function formatFileFormatBadge(
  fileName: string,
  formatLabel: GisSourceFile['formatLabel']
): ParsedZoneFileSummary['formatLabel'] {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.geojson') || lower.endsWith('.json') || formatLabel === 'JSON') {
    return 'GEOJSON';
  }
  if (lower.endsWith('.shp') || lower.endsWith('.zip') || formatLabel === 'SHP' || formatLabel === 'ZIP') {
    return formatLabel === 'ZIP' ? 'ZIP' : 'SHAPEFILE';
  }
  return formatLabel;
}

function normalizeZoneRings(feat: GisRawFeature): LatLngPoint[][] {
  return feat.latLngRings
    .map((ring) => ring.filter((pt) => Number.isFinite(pt.lat) && Number.isFinite(pt.lng)))
    .filter((ring) => ring.length >= 3);
}

function autoPickZoneLabelField(fields: string[]): string {
  if (fields.length === 0) return AUTO_ZONE_LABEL_FIELD;
  const preferred = [
    'desa',
    'kelurahan',
    'kecamatan',
    'zona',
    'zone',
    'dma',
    'nama',
    'name',
    'label',
    'wilayah',
    'blok',
  ];
  const lowerMap = new Map(fields.map((f) => [f.toLowerCase(), f]));
  for (const cand of preferred) {
    if (lowerMap.has(cand)) return lowerMap.get(cand)!;
  }
  for (const f of fields) {
    const fl = f.toLowerCase();
    if (preferred.some((cand) => fl.includes(cand))) return f;
  }
  return AUTO_ZONE_LABEL_FIELD;
}

export async function parseZoneSourceFiles(
  files: Array<{ name: string; buffer: ArrayBuffer | Uint8Array; text?: string }>,
  defaultUtmZone = '48S',
  utmZoneOverrides?: Record<string, string>
): Promise<ParsedZoneDataset> {
  if (!files || files.length === 0) {
    throw new Error('Pilih minimal satu berkas GeoJSON, Shapefile (.zip/.shp), atau DXF.');
  }

  const rawSources = await parseGisSourceFiles(files, defaultUtmZone);
  const sources = rawSources.map((src) => {
    const override =
      utmZoneOverrides?.[src.fileName.toLowerCase()] ?? utmZoneOverrides?.['*'];
    return override && src.isProjected && override !== src.utmZoneId
      ? reprojectGisSource(src, override)
      : src;
  });
  const features: ParsedZoneFeature[] = [];
  const fieldSet = new Set<string>();
  const fileSummaries: ParsedZoneFileSummary[] = [];
  const warnings: string[] = [];

  for (const src of sources) {
    warnings.push(...src.warnings);
    const polyLayers = src.layers.filter((l) => l.kind === 'polygon');
    let polyCount = 0;

    for (const layer of polyLayers) {
      for (const f of layer.fields) fieldSet.add(f);
      for (const feat of layer.features) {
        const rings = normalizeZoneRings(feat);
        if (rings.length === 0) continue;
        Object.keys(feat.properties || {}).forEach((k) => fieldSet.add(k));
        features.push({
          id: `zf_${features.length + 1}`,
          sourceFileName: src.fileName,
          rings,
          properties: feat.properties || {},
        });
        polyCount++;
      }
    }

    if (polyCount > 0) {
      fileSummaries.push({
        id: src.id,
        fileName: src.fileName,
        formatLabel: formatFileFormatBadge(src.fileName, src.formatLabel),
        featureCount: polyCount,
        isProjected: src.isProjected,
        utmZoneId: src.utmZoneId,
      });
    }
  }

  if (features.length === 0) {
    throw new Error(
      'Tidak ditemukan geometri poligon zona pada berkas yang dipilih. Pastikan berkas GeoJSON, Shapefile, atau DXF berisi poligon (Polygon / MultiPolygon / closed LWPOLYLINE).'
    );
  }

  const fields = Array.from(fieldSet);
  return {
    fileSummaries,
    features,
    fields,
    suggestedLabelField: autoPickZoneLabelField(fields),
    warnings,
  };
}

export function formatZonePropValue(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '';
  if (typeof val === 'boolean') return val ? 'true' : 'false';
  return String(val).trim();
}

export function buildZonesFromParsedFeatures(
  features: ParsedZoneFeature[],
  opts: {
    labelField: string;
    customAttributeFields: string[];
    paletteId?: ZonePaletteId;
  }
): ZonePolygon[] {
  const palette = ZONE_PALETTES[opts.paletteId ?? 'spectrum-10'] ?? ZONE_PALETTES['spectrum-10'];
  const useAuto = !opts.labelField || opts.labelField === AUTO_ZONE_LABEL_FIELD;
  const labelIndexMap = new Map<string, number>();

  return features.map((feat, idx) => {
    const rawLabel = useAuto ? '' : formatZonePropValue(feat.properties[opts.labelField]);
    const name = rawLabel || `Z${idx + 1}`;
    const key = name.toLowerCase();
    let catIdx = labelIndexMap.get(key);
    if (catIdx === undefined) {
      catIdx = labelIndexMap.size;
      labelIndexMap.set(key, catIdx);
    }

    const attributes: Record<string, string | number | null> = {};
    for (const field of opts.customAttributeFields) {
      const v = feat.properties[field];
      if (v === undefined || v === null || v === '') {
        attributes[field] = null;
      } else if (typeof v === 'number') {
        attributes[field] = Number.isFinite(v) ? v : null;
      } else if (typeof v === 'boolean') {
        attributes[field] = v ? 'true' : 'false';
      } else {
        attributes[field] = String(v).trim();
      }
    }

    return {
      id: `zone_${idx + 1}`,
      name,
      color: palette.colors[catIdx % palette.colors.length],
      coordinates: feat.rings[0],
      rings: feat.rings,
      ...(opts.customAttributeFields.length > 0 ? { attributes } : {}),
    };
  });
}

export function getZoneAttributeKeys(zones?: ZonePolygon[]): string[] {
  if (!zones || zones.length === 0) return [];
  const keys = new Set<string>();
  for (const z of zones) {
    if (!z.attributes) continue;
    for (const k of Object.keys(z.attributes)) {
      if (k.trim()) keys.add(k);
    }
  }
  return Array.from(keys);
}

export function buildZoneColorLookup(
  zones: ZonePolygon[],
  colorBy: ZoneColorBy,
  paletteId: ZonePaletteId,
  defaultColor: string
): Map<string, string> {
  const out = new Map<string, string>();
  if (zones.length === 0) return out;
  if (colorBy === 'none') {
    for (const z of zones) out.set(z.id, defaultColor);
    return out;
  }

  const palette = ZONE_PALETTES[paletteId] ?? ZONE_PALETTES['spectrum-10'];
  const catMap = new Map<string, string>();

  for (const z of zones) {
    const rawCat =
      colorBy === 'label'
        ? z.name
        : formatZonePropValue(z.attributes?.[colorBy]);
    const key = rawCat.toLowerCase();
    if (!key) {
      out.set(z.id, defaultColor);
      continue;
    }
    let color = catMap.get(key);
    if (!color) {
      color = palette.colors[catMap.size % palette.colors.length];
      catMap.set(key, color);
    }
    out.set(z.id, color);
  }
  return out;
}

export function resolveZoneLabelText(zone: ZonePolygon, labelBy: ZoneLabelBy): string | null {
  if (labelBy === 'none') return null;
  if (labelBy === 'label') return zone.name || null;
  const val = formatZonePropValue(zone.attributes?.[labelBy]);
  return val || null;
}

export function pointInLatLngRing(lat: number, lng: number, ring: LatLngPoint[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i].lng;
    const yi = ring[i].lat;
    const xj = ring[j].lng;
    const yj = ring[j].lat;
    const intersect =
      yi > lat !== yj > lat &&
      lng < ((xj - xi) * (lat - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function pointInZonePolygon(lat: number, lng: number, zone: ZonePolygon): boolean {
  const rings = zone.rings && zone.rings.length > 0 ? zone.rings : [zone.coordinates];
  return rings.some((ring) => ring.length >= 3 && pointInLatLngRing(lat, lng, ring));
}

function ringShoelaceArea(ring: LatLngPoint[]): number {
  let area = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    area += ring[j].lng * ring[i].lat - ring[i].lng * ring[j].lat;
  }
  return Math.abs(area) * 0.5;
}

/**
 * Finds a clean interior visual anchor for placing a zone text label inside
 * convex or concave polygons.
 */
export function computePolygonLabelPoint(zone: ZonePolygon): LatLngPoint | null {
  const rings = (zone.rings && zone.rings.length > 0 ? zone.rings : [zone.coordinates]).filter(
    (r) => r.length >= 3
  );
  if (rings.length === 0) return null;

  let primaryRing = rings[0];
  let bestArea = ringShoelaceArea(primaryRing);
  for (let i = 1; i < rings.length; i++) {
    const a = ringShoelaceArea(rings[i]);
    if (a > bestArea) {
      bestArea = a;
      primaryRing = rings[i];
    }
  }

  let signedArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0, j = primaryRing.length - 1; i < primaryRing.length; j = i++) {
    const p0 = primaryRing[j];
    const p1 = primaryRing[i];
    const cross = p0.lng * p1.lat - p1.lng * p0.lat;
    signedArea += cross;
    cx += (p0.lng + p1.lng) * cross;
    cy += (p0.lat + p1.lat) * cross;
  }

  let candidate: LatLngPoint;
  if (Math.abs(signedArea) > 1e-14) {
    candidate = {
      lat: cy / (3 * signedArea),
      lng: cx / (3 * signedArea),
    };
  } else {
    const avgLat = primaryRing.reduce((s, p) => s + p.lat, 0) / primaryRing.length;
    const avgLng = primaryRing.reduce((s, p) => s + p.lng, 0) / primaryRing.length;
    candidate = { lat: avgLat, lng: avgLng };
  }

  if (pointInLatLngRing(candidate.lat, candidate.lng, primaryRing)) {
    return candidate;
  }

  // Fallback for concave polygons: widest horizontal scanline midpoint at candidate.lat or bbox mid-lat
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const p of primaryRing) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
  }
  const scanLats = [
    candidate.lat,
    (minLat + maxLat) * 0.5,
    minLat + (maxLat - minLat) * 0.35,
    minLat + (maxLat - minLat) * 0.65,
  ];
  let widestSpan = -1;
  let bestMid: LatLngPoint | null = null;
  for (const y of scanLats) {
    const xs: number[] = [];
    for (let i = 0, j = primaryRing.length - 1; i < primaryRing.length; j = i++) {
      const a = primaryRing[j];
      const b = primaryRing[i];
      if ((a.lat > y) !== (b.lat > y)) {
        xs.push(a.lng + ((y - a.lat) * (b.lng - a.lng)) / (b.lat - a.lat));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const span = xs[k + 1] - xs[k];
      if (span > widestSpan) {
        widestSpan = span;
        bestMid = { lat: y, lng: (xs[k] + xs[k + 1]) * 0.5 };
      }
    }
  }

  return bestMid ?? candidate;
}

export function computeZonesBoundingBox(
  zones: ZonePolygon[]
): [[number, number], [number, number]] | null {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const z of zones) {
    const rings = z.rings && z.rings.length > 0 ? z.rings : [z.coordinates];
    for (const r of rings) {
      for (const pt of r) {
        if (!Number.isFinite(pt.lat) || !Number.isFinite(pt.lng)) continue;
        if (pt.lat < minLat) minLat = pt.lat;
        if (pt.lat > maxLat) maxLat = pt.lat;
        if (pt.lng < minLng) minLng = pt.lng;
        if (pt.lng > maxLng) maxLng = pt.lng;
      }
    }
  }

  if (!Number.isFinite(minLat) || !Number.isFinite(minLng)) return null;
  return [
    [minLat, minLng],
    [maxLat, maxLng],
  ];
}

export function tagNetworkAssetsWithZones(
  network: HydraulicNetwork,
  zones: ZonePolygon[]
): {
  network: HydraulicNetwork;
  taggedNodes: number;
  taggedLinks: number;
  taggedCustomers: number;
} {
  let taggedNodes = 0;
  let taggedLinks = 0;
  let taggedCustomers = 0;

  const nextNodes = { ...network.nodes };
  for (const [id, node] of Object.entries(nextNodes)) {
    const matched = zones.find((z) => pointInZonePolygon(node.lat, node.lng, z));
    if (matched) {
      nextNodes[id] = { ...node, tag: matched.name };
      taggedNodes++;
    }
  }

  const nextLinks = { ...network.links };
  for (const [id, link] of Object.entries(nextLinks)) {
    const n1 = nextNodes[link.fromNode];
    const n2 = nextNodes[link.toNode];
    if (!n1 || !n2) continue;
    const midLat = (n1.lat + n2.lat) * 0.5;
    const midLng = (n1.lng + n2.lng) * 0.5;
    const matched = zones.find((z) => pointInZonePolygon(midLat, midLng, z));
    const fallbackTag = matched?.name || n1.tag || n2.tag;
    if (fallbackTag) {
      nextLinks[id] = { ...link, tag: fallbackTag };
      taggedLinks++;
    }
  }

  let nextCustomers = network.customerPoints ? { ...network.customerPoints } : undefined;
  if (nextCustomers) {
    for (const [id, cp] of Object.entries(nextCustomers)) {
      const matched = zones.find((z) => pointInZonePolygon(cp.lat, cp.lng, z));
      if (matched) {
        nextCustomers[id] = { ...cp, zone: matched.name };
        taggedCustomers++;
      }
    }
  }

  return {
    network: {
      ...network,
      nodes: nextNodes,
      links: nextLinks,
      ...(nextCustomers ? { customerPoints: nextCustomers } : {}),
      zones,
    },
    taggedNodes,
    taggedLinks,
    taggedCustomers,
  };
}
