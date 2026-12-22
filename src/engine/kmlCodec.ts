/**
 * Zero-dependency pure TypeScript KML / KMZ (Google Earth) codec.
 * Works identically in both browser and Node.js runtimes (no DOMParser dependency).
 * Reuses `buildZipArchive` / `parseZipArchive` from `../utils/zipBuilder`.
 */

import { buildZipArchive, parseZipArchive } from '../utils/zipBuilder';
import {
  HydraulicNetwork,
  NetworkLink,
  NetworkNode,
  TimestepResult,
} from './types';

export interface GeoJsonFeatureLite {
  type: 'Feature';
  id?: string;
  geometry:
    | { type: 'Point'; coordinates: [number, number] | [number, number, number] }
    | { type: 'LineString'; coordinates: Array<[number, number] | [number, number, number]> }
    | { type: 'Polygon'; coordinates: Array<Array<[number, number] | [number, number, number]>> };
  properties: Record<string, string | number | null>;
}

export interface GeoJsonFeatureCollectionLite {
  type: 'FeatureCollection';
  features: GeoJsonFeatureLite[];
}

export interface KmlExportStats {
  nodeCount: number;
  linkCount: number;
  customerCount: number;
  zoneCount: number;
}

export interface KmlExportOptions {
  timestep?: TimestepResult | null;
  includeCustomerPoints?: boolean;
  includeZones?: boolean;
}

const MAX_KMZ_KML_BYTES = 25 * 1024 * 1024; // 25 MB safety cap

function escapeXml(raw: unknown): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function unescapeXml(raw: string): string {
  // Strip CDATA wrapper first if present
  const cdataStripped = raw.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, '$1');
  return cdataStripped
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&amp;/g, '&');
}

function isValidWgs84(lng: number, lat: number): boolean {
  return (
    Number.isFinite(lng) &&
    Number.isFinite(lat) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function parseKmlCoordinates(
  rawText: string
): Array<[number, number] | [number, number, number]> {
  const out: Array<[number, number] | [number, number, number]> = [];
  const tokens = rawText.trim().split(/\s+/);
  for (const tok of tokens) {
    if (!tok) continue;
    const parts = tok.split(',');
    if (parts.length < 2) continue;
    const lng = Number(parts[0]);
    const lat = Number(parts[1]);
    if (!isValidWgs84(lng, lat)) continue;
    if (parts.length >= 3 && parts[2].trim() !== '') {
      const elev = Number(parts[2]);
      if (Number.isFinite(elev)) {
        out.push([lng, lat, elev]);
        continue;
      }
    }
    out.push([lng, lat]);
  }
  return out;
}

function extractFirstTagText(xml: string, tagName: string): string | null {
  const re = new RegExp(`<(?:[\\w-]+:)?${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?${tagName}>`, 'i');
  const m = xml.match(re);
  if (!m) return null;
  return unescapeXml(m[1].trim());
}

function extractAllBlocks(xml: string, tagName: string): string[] {
  const re = new RegExp(`<(?:[\\w-]+:)?${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:[\\w-]+:)?${tagName}>`, 'gi');
  const out: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    out.push(m[1]);
  }
  return out;
}

function parseExtendedData(placemarkBody: string): Record<string, string | number | null> {
  const props: Record<string, string | number | null> = {};
  const extBlocks = extractAllBlocks(placemarkBody, 'ExtendedData');
  for (const ext of extBlocks) {
    // <Data name="foo"><value>bar</value></Data>
    const dataRe = /<(?:\w+:)?Data\s+[^>]*name\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/(?:\w+:)?Data>/gi;
    let dm: RegExpExecArray | null;
    while ((dm = dataRe.exec(ext)) !== null) {
      const key = unescapeXml(dm[1]).trim();
      if (!key) continue;
      const valText = extractFirstTagText(dm[2], 'value');
      props[key] = coercePropValue(valText);
    }

    // <SimpleData name="foo">bar</SimpleData>
    const simpleRe = /<(?:\w+:)?SimpleData\s+[^>]*name\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/(?:\w+:)?SimpleData>/gi;
    let sm: RegExpExecArray | null;
    while ((sm = simpleRe.exec(ext)) !== null) {
      const key = unescapeXml(sm[1]).trim();
      if (!key) continue;
      const valText = unescapeXml(sm[2].trim());
      props[key] = coercePropValue(valText);
    }
  }
  return props;
}

function coercePropValue(raw: string | null): string | number | null {
  if (raw === null) return null;
  const trimmed = raw.trim();
  if (trimmed === '') return null;
  if (/^[-+]?\d+(?:\.\d+)?$/.test(trimmed)) {
    const n = Number(trimmed);
    if (Number.isFinite(n)) return n;
  }
  return trimmed;
}

function extractGeometriesFromXml(
  xml: string
): Array<GeoJsonFeatureLite['geometry']> {
  const geoms: Array<GeoJsonFeatureLite['geometry']> = [];

  // Process nested MultiGeometry recursively
  const multiBlocks = extractAllBlocks(xml, 'MultiGeometry');
  if (multiBlocks.length > 0) {
    for (const mb of multiBlocks) {
      geoms.push(...extractGeometriesFromXml(mb));
    }
    return geoms;
  }

  for (const ptXml of extractAllBlocks(xml, 'Point')) {
    const coordText = extractFirstTagText(ptXml, 'coordinates');
    if (!coordText) continue;
    const coords = parseKmlCoordinates(coordText);
    if (coords.length > 0) {
      geoms.push({ type: 'Point', coordinates: coords[0] });
    }
  }

  for (const lineXml of extractAllBlocks(xml, 'LineString')) {
    const coordText = extractFirstTagText(lineXml, 'coordinates');
    if (!coordText) continue;
    const coords = parseKmlCoordinates(coordText);
    if (coords.length >= 2) {
      geoms.push({ type: 'LineString', coordinates: coords });
    }
  }

  for (const polyXml of extractAllBlocks(xml, 'Polygon')) {
    const rings: Array<Array<[number, number] | [number, number, number]>> = [];
    for (const outerXml of extractAllBlocks(polyXml, 'outerBoundaryIs')) {
      const coordText = extractFirstTagText(outerXml, 'coordinates');
      if (!coordText) continue;
      const ring = parseKmlCoordinates(coordText);
      if (ring.length >= 3) {
        const first = ring[0];
        const last = ring[ring.length - 1];
        if (first[0] !== last[0] || first[1] !== last[1]) {
          ring.push([...first] as [number, number] | [number, number, number]);
        }
        rings.push(ring);
      }
    }
    for (const innerXml of extractAllBlocks(polyXml, 'innerBoundaryIs')) {
      const coordText = extractFirstTagText(innerXml, 'coordinates');
      if (!coordText) continue;
      const ring = parseKmlCoordinates(coordText);
      if (ring.length >= 3) {
        const first = ring[0];
        const last = ring[ring.length - 1];
        if (first[0] !== last[0] || first[1] !== last[1]) {
          ring.push([...first] as [number, number] | [number, number, number]);
        }
        rings.push(ring);
      }
    }
    if (rings.length > 0) {
      geoms.push({ type: 'Polygon', coordinates: rings });
    }
  }

  return geoms;
}

/**
 * Parses KML XML text into a GeoJSON FeatureCollection compatible with `gisModelBuilder`.
 */
export function parseKmlToGeoJson(kmlText: string): GeoJsonFeatureCollectionLite {
  if (!kmlText || typeof kmlText !== 'string') {
    throw new Error('Isi berkas KML kosong atau tidak valid.');
  }
  if (!/<(?:\w+:)?kml[\s>]/i.test(kmlText) && !/<(?:\w+:)?Placemark[\s>]/i.test(kmlText)) {
    throw new Error('Format XML bukan berkas KML Google Earth yang valid.');
  }

  const features: GeoJsonFeatureLite[] = [];
  const placemarks = extractAllBlocks(kmlText, 'Placemark');

  for (let i = 0; i < placemarks.length; i += 1) {
    const pm = placemarks[i];
    const name = extractFirstTagText(pm, 'name');
    const description = extractFirstTagText(pm, 'description');
    const extProps = parseExtendedData(pm);
    const geoms = extractGeometriesFromXml(pm);

    if (geoms.length === 0) continue;

    for (let g = 0; g < geoms.length; g += 1) {
      const geom = geoms[g];
      const properties: Record<string, string | number | null> = {
        ...extProps,
      };
      if (name && properties.name === undefined) properties.name = name;
      if (name && properties.id === undefined) properties.id = name;
      if (description && properties.description === undefined) {
        properties.description = description;
      }
      if (geom.type === 'Point' && geom.coordinates.length === 3 && properties.elevation === undefined) {
        properties.elevation = geom.coordinates[2];
      }

      features.push({
        type: 'Feature',
        id: name ? (geoms.length > 1 ? `${name}_${g + 1}` : name) : `kml_${i + 1}_${g + 1}`,
        geometry: geom,
        properties,
      });
    }
  }

  if (features.length === 0) {
    throw new Error('Tidak ditemukan geometri Placemark valid (Point, LineString, atau Polygon) di dalam KML.');
  }

  return {
    type: 'FeatureCollection',
    features,
  };
}

/**
 * Extracts the main KML XML text from a KMZ (ZIP) archive.
 * Prefers `doc.kml` when multiple KML files exist.
 */
export async function extractKmlFromKmzBytes(
  input: ArrayBuffer | Uint8Array
): Promise<{ kmlText: string; entryPath: string }> {
  const entries = await parseZipArchive(input);
  const kmlEntries = entries.filter(
    (e) =>
      e.path.toLowerCase().endsWith('.kml') &&
      !e.path.toLowerCase().startsWith('__macosx')
  );
  if (kmlEntries.length === 0) {
    throw new Error('Arsip KMZ tidak berisi berkas .kml.');
  }
  const preferred =
    kmlEntries.find((e) => e.path.toLowerCase().endsWith('doc.kml')) ?? kmlEntries[0];
  if (preferred.bytes.byteLength > MAX_KMZ_KML_BYTES) {
    throw new Error('Ukuran berkas KML di dalam KMZ melebihi batas aman 25 MB.');
  }
  const decoder = new TextDecoder('utf-8');
  return {
    kmlText: decoder.decode(preferred.bytes),
    entryPath: preferred.path,
  };
}

function buildExtendedDataXml(entries: Array<[string, string | number | null | undefined]>): string {
  const valid = entries.filter(([, v]) => v !== undefined && v !== null && String(v) !== '');
  if (valid.length === 0) return '';
  const body = valid
    .map(
      ([k, v]) =>
        `        <Data name="${escapeXml(k)}"><value>${escapeXml(v)}</value></Data>`
    )
    .join('\n');
  return `      <ExtendedData>\n${body}\n      </ExtendedData>\n`;
}

function buildNodePlacemarkXml(
  node: NetworkNode,
  timestep?: TimestepResult | null
): string {
  const nr = timestep?.nodes[node.id];
  const styleUrl =
    node.type === 'reservoir'
      ? '#style-reservoir'
      : node.type === 'tank'
        ? '#style-tank'
        : '#style-junction';
  const extEntries: Array<[string, string | number | null | undefined]> = [
    ['assetKind', 'node'],
    ['id', node.id],
    ['type', node.type],
    ['elevation', node.elevation],
    ['tag', node.tag],
  ];
  if (node.type === 'junction') {
    extEntries.push(['baseDemand', node.baseDemand]);
  } else if (node.type === 'reservoir') {
    extEntries.push(['head', node.head]);
  } else if (node.type === 'tank') {
    extEntries.push(['initLevel', node.initLevel]);
    extEntries.push(['maxLevel', node.maxLevel]);
  }
  if (nr) {
    extEntries.push(['pressure', Number(nr.pressure.toFixed(2))]);
    extEntries.push(['headSim', Number(nr.head.toFixed(2))]);
    extEntries.push(['demandSim', Number(nr.demand.toFixed(3))]);
  }
  const elev = Number.isFinite(node.elevation) ? node.elevation : 0;
  return [
    '      <Placemark>',
    `        <name>${escapeXml(node.id)}</name>`,
    `        <styleUrl>${styleUrl}</styleUrl>`,
    buildExtendedDataXml(extEntries).trimEnd(),
    `        <Point><coordinates>${node.lng},${node.lat},${elev}</coordinates></Point>`,
    '      </Placemark>',
  ]
    .filter(Boolean)
    .join('\n');
}

function buildLinkPlacemarkXml(
  link: NetworkLink,
  nodes: Record<string, NetworkNode>,
  timestep?: TimestepResult | null
): string | null {
  const from = nodes[link.fromNode];
  const to = nodes[link.toNode];
  if (!from || !to) return null;
  const pts = [
    { lng: from.lng, lat: from.lat },
    ...(link.vertices ?? []).map((v) => ({ lng: v.lng, lat: v.lat })),
    { lng: to.lng, lat: to.lat },
  ].filter((p) => isValidWgs84(p.lng, p.lat));
  if (pts.length < 2) return null;

  const lr = timestep?.links[link.id];
  const styleUrl =
    link.type === 'pump'
      ? '#style-pump'
      : link.type === 'valve'
        ? '#style-valve'
        : '#style-pipe';

  const extEntries: Array<[string, string | number | null | undefined]> = [
    ['assetKind', 'link'],
    ['id', link.id],
    ['type', link.type],
    ['fromNode', link.fromNode],
    ['toNode', link.toNode],
    ['tag', link.tag],
  ];
  if (link.type === 'pipe') {
    extEntries.push(['diameter', link.diameter]);
    extEntries.push(['length', link.length]);
    extEntries.push(['roughness', link.roughness]);
    extEntries.push(['material', link.material]);
    extEntries.push(['status', link.status]);
  }
  if (lr) {
    extEntries.push(['flowSim', Number(lr.flow.toFixed(3))]);
    extEntries.push(['velocitySim', Number(lr.velocity.toFixed(3))]);
    extEntries.push(['statusSim', lr.status]);
  }

  const coordStr = pts.map((p) => `${p.lng},${p.lat},0`).join(' ');
  return [
    '      <Placemark>',
    `        <name>${escapeXml(link.id)}</name>`,
    `        <styleUrl>${styleUrl}</styleUrl>`,
    buildExtendedDataXml(extEntries).trimEnd(),
    `        <LineString><tessellate>1</tessellate><coordinates>${coordStr}</coordinates></LineString>`,
    '      </Placemark>',
  ]
    .filter(Boolean)
    .join('\n');
}

/**
 * Exports an Indopanet HydraulicNetwork (plus optional simulation results, customer points, and zones)
 * into standards-compliant Google Earth KML 2.2 XML.
 */
export function exportNetworkToKml(
  network: HydraulicNetwork,
  options: KmlExportOptions = {}
): { kmlText: string; stats: KmlExportStats } {
  const { timestep = null, includeCustomerPoints = true, includeZones = true } = options;
  const nodePlacemarks: string[] = [];
  const linkPlacemarks: string[] = [];
  const customerPlacemarks: string[] = [];
  const zonePlacemarks: string[] = [];

  for (const node of Object.values(network.nodes)) {
    if (!isValidWgs84(node.lng, node.lat)) continue;
    nodePlacemarks.push(buildNodePlacemarkXml(node, timestep));
  }

  for (const link of Object.values(network.links)) {
    const pm = buildLinkPlacemarkXml(link, network.nodes, timestep);
    if (pm) linkPlacemarks.push(pm);
  }

  if (includeCustomerPoints && network.customerPoints) {
    for (const cp of Object.values(network.customerPoints)) {
      if (!isValidWgs84(cp.lng, cp.lat)) continue;
      customerPlacemarks.push(
        [
          '      <Placemark>',
          `        <name>${escapeXml(cp.label || cp.id)}</name>`,
          '        <styleUrl>#style-customer</styleUrl>',
          buildExtendedDataXml([
            ['assetKind', 'customer'],
            ['id', cp.id],
            ['baseDemand', cp.baseDemand],
            ['allocatedNodeId', cp.allocatedNodeId],
            ['allocatedPipeId', cp.allocatedPipeId],
          ]).trimEnd(),
          `        <Point><coordinates>${cp.lng},${cp.lat},0</coordinates></Point>`,
          '      </Placemark>',
        ]
          .filter(Boolean)
          .join('\n')
      );
    }
  }

  if (includeZones && network.zones) {
    for (const z of network.zones) {
      const ringPts = (z.coordinates ?? []).filter((p) => isValidWgs84(p.lng, p.lat));
      if (ringPts.length < 3) continue;
      const closed = [...ringPts];
      if (
        closed[0].lng !== closed[closed.length - 1].lng ||
        closed[0].lat !== closed[closed.length - 1].lat
      ) {
        closed.push(closed[0]);
      }
      const coordStr = closed.map((p) => `${p.lng},${p.lat},0`).join(' ');
      zonePlacemarks.push(
        [
          '      <Placemark>',
          `        <name>${escapeXml(z.name || z.id)}</name>`,
          '        <styleUrl>#style-zone</styleUrl>',
          buildExtendedDataXml([
            ['assetKind', 'zone'],
            ['id', z.id],
            ['color', z.color],
          ]).trimEnd(),
          `        <Polygon><outerBoundaryIs><LinearRing><coordinates>${coordStr}</coordinates></LinearRing></outerBoundaryIs></Polygon>`,
          '      </Placemark>',
        ]
          .filter(Boolean)
          .join('\n')
      );
    }
  }

  const folders: string[] = [];
  if (linkPlacemarks.length > 0) {
    folders.push(`    <Folder>\n      <name>Pipa &amp; Link</name>\n${linkPlacemarks.join('\n')}\n    </Folder>`);
  }
  if (nodePlacemarks.length > 0) {
    folders.push(`    <Folder>\n      <name>Simpul &amp; Node</name>\n${nodePlacemarks.join('\n')}\n    </Folder>`);
  }
  if (customerPlacemarks.length > 0) {
    folders.push(`    <Folder>\n      <name>Titik Pelanggan (SR)</name>\n${customerPlacemarks.join('\n')}\n    </Folder>`);
  }
  if (zonePlacemarks.length > 0) {
    folders.push(`    <Folder>\n      <name>Zona Layanan</name>\n${zonePlacemarks.join('\n')}\n    </Folder>`);
  }

  const styles = [
    '    <Style id="style-pipe"><LineStyle><color>ffc78402</color><width>2.5</width></LineStyle></Style>',
    '    <Style id="style-pump"><LineStyle><color>ff0088ff</color><width>3.2</width></LineStyle></Style>',
    '    <Style id="style-valve"><LineStyle><color>ff4444ef</color><width>3.0</width></LineStyle></Style>',
    '    <Style id="style-junction"><IconStyle><color>ffe9a50e</color><scale>0.75</scale></IconStyle></Style>',
    '    <Style id="style-reservoir"><IconStyle><color>ff3b82f6</color><scale>1.0</scale></IconStyle></Style>',
    '    <Style id="style-tank"><IconStyle><color>ff10b981</color><scale>0.95</scale></IconStyle></Style>',
    '    <Style id="style-customer"><IconStyle><color>ff8b5cf6</color><scale>0.6</scale></IconStyle></Style>',
    '    <Style id="style-zone"><LineStyle><color>ff0ea5e9</color><width>2</width></LineStyle><PolyStyle><color>330ea5e9</color></PolyStyle></Style>',
  ].join('\n');

  const kmlText = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<kml xmlns="http://www.opengis.net/kml/2.2">',
    '  <Document>',
    `    <name>${escapeXml(network.name || 'Indopanet Network')}</name>`,
    `    <description>${escapeXml(network.description || 'Diekspor dari Indopanet')}</description>`,
    styles,
    ...folders,
    '  </Document>',
    '</kml>',
  ].join('\n');

  return {
    kmlText,
    stats: {
      nodeCount: nodePlacemarks.length,
      linkCount: linkPlacemarks.length,
      customerCount: customerPlacemarks.length,
      zoneCount: zonePlacemarks.length,
    },
  };
}

/**
 * Packages KML XML text into a valid KMZ archive (`doc.kml` inside a standard ZIP container).
 */
export function buildKmzFromKml(kmlText: string, innerName = 'doc.kml'): Uint8Array {
  return buildZipArchive([{ path: innerName, content: kmlText }]);
}
