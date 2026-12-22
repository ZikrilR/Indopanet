import { buildZipUint8Array, ZipBuildEntry } from '../utils/zipCodec';
import { HydraulicNetwork, TimestepResult } from './types';
import { getCrsWkt, GisCrsSpec, makeCrsSpec, projectLatLngToCrs } from './utmProjection';

export interface DbfFieldDef {
  name: string; // Max 10 ASCII chars (uppercase recommended)
  type: 'C' | 'N';
  length: number;
  decimals?: number;
}

export interface ShapefileExportOptions {
  crs?: GisCrsSpec;
  timestep?: TimestepResult;
  includeResults?: boolean;
  selectedAssetKeys?: Set<string>;
  includeCustomerPoints?: boolean;
  includeZones?: boolean;
}

export interface ShapefileExportSummary {
  fileName: string;
  crs: GisCrsSpec;
  layers: {
    nodes: number;
    links: number;
    customers: number;
    zones: number;
  };
  byteLength: number;
}

const textEncoder = new TextEncoder();

function encodeFixedUtf8(value: string, maxBytes: number): Uint8Array {
  const out = new Uint8Array(maxBytes);
  out.fill(0x20); // space padding per dBASE spec
  const encoded = textEncoder.encode(value);
  const copyLen = Math.min(encoded.length, maxBytes);
  out.set(encoded.subarray(0, copyLen), 0);
  return out;
}

function buildDbfBytes(
  fields: DbfFieldDef[],
  rows: Array<Record<string, string | number | boolean | null | undefined>>
): Uint8Array {
  const headerLen = 32 + fields.length * 32 + 1;
  const recordLen = 1 + fields.reduce((sum, f) => sum + f.length, 0);
  const totalBytes = headerLen + rows.length * recordLen + 1;
  const buffer = new Uint8Array(totalBytes);
  const view = new DataView(buffer.buffer);

  const now = new Date();
  buffer[0] = 0x03; // dBASE III without memo
  buffer[1] = Math.max(0, now.getFullYear() - 1900) & 0xff;
  buffer[2] = now.getMonth() + 1;
  buffer[3] = now.getDate();
  view.setUint32(4, rows.length, true);
  view.setUint16(8, headerLen, true);
  view.setUint16(10, recordLen, true);
  buffer[29] = 0x00; // codepage declared via .cpg UTF-8

  let pos = 32;
  for (const f of fields) {
    const cleanName = f.name.replace(/[^A-Za-z0-9_]/g, '').toUpperCase().slice(0, 10) || 'FIELD';
    const nameBytes = textEncoder.encode(cleanName);
    buffer.set(nameBytes.subarray(0, 10), pos);
    buffer[pos + 11] = f.type.charCodeAt(0);
    buffer[pos + 16] = Math.max(1, Math.min(254, f.length));
    buffer[pos + 17] = f.type === 'N' ? Math.max(0, Math.min(15, f.decimals ?? 2)) : 0;
    pos += 32;
  }
  buffer[pos] = 0x0d; // field descriptor terminator

  let recOffset = headerLen;
  for (const row of rows) {
    buffer[recOffset] = 0x20; // active (non-deleted) record
    let fOff = recOffset + 1;
    for (const f of fields) {
      const raw = row[f.name];
      if (f.type === 'N') {
        const num = typeof raw === 'number' ? raw : raw !== undefined && raw !== null && raw !== '' ? Number(raw) : NaN;
        let formatted = '';
        if (Number.isFinite(num)) {
          const dec = f.decimals ?? 2;
          formatted = dec > 0 ? num.toFixed(dec) : Math.round(num).toString();
          if (formatted.length > f.length) {
            formatted = num.toPrecision(Math.max(1, f.length - 4));
          }
          if (formatted.length > f.length) formatted = '';
        }
        const padded = formatted.padStart(f.length, ' ').slice(0, f.length);
        buffer.set(textEncoder.encode(padded), fOff);
      } else {
        const str = raw === undefined || raw === null ? '' : typeof raw === 'boolean' ? (raw ? 'true' : 'false') : String(raw);
        buffer.set(encodeFixedUtf8(str, f.length), fOff);
      }
      fOff += f.length;
    }
    recOffset += recordLen;
  }
  buffer[recOffset] = 0x1a; // EOF marker
  return buffer;
}

function writeShpHeader(
  view: DataView,
  byteLength: number,
  shapeType: number,
  bbox: [number, number, number, number]
): void {
  view.setInt32(0, 9994, false); // big-endian file code
  view.setInt32(24, byteLength / 2, false); // file length in 16-bit words
  view.setInt32(28, 1000, true); // version
  view.setInt32(32, shapeType, true); // shape type
  view.setFloat64(36, bbox[0], true); // Xmin
  view.setFloat64(44, bbox[1], true); // Ymin
  view.setFloat64(52, bbox[2], true); // Xmax
  view.setFloat64(60, bbox[3], true); // Ymax
  // Zmin, Zmax, Mmin, Mmax remain 0
}

function buildPointShapefileSet(
  baseName: string,
  points: Array<{ x: number; y: number; attrs: Record<string, string | number | boolean | null | undefined> }>,
  fields: DbfFieldDef[],
  crs: GisCrsSpec
): ZipBuildEntry[] {
  const recContentBytes = 20; // shapeType(4) + x(8) + y(8)
  const shpLen = 100 + points.length * (8 + recContentBytes);
  const shxLen = 100 + points.length * 8;
  const shp = new Uint8Array(shpLen);
  const shx = new Uint8Array(shxLen);
  const shpView = new DataView(shp.buffer);
  const shxView = new DataView(shx.buffer);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  let offset = 100;
  let shxOff = 100;
  for (let i = 0; i < points.length; i++) {
    const pt = points[i];
    if (pt.x < minX) minX = pt.x;
    if (pt.x > maxX) maxX = pt.x;
    if (pt.y < minY) minY = pt.y;
    if (pt.y > maxY) maxY = pt.y;

    shxView.setInt32(shxOff, offset / 2, false);
    shxView.setInt32(shxOff + 4, recContentBytes / 2, false);
    shxOff += 8;

    shpView.setInt32(offset, i + 1, false);
    shpView.setInt32(offset + 4, recContentBytes / 2, false);
    shpView.setInt32(offset + 8, 1, true); // Point
    shpView.setFloat64(offset + 12, pt.x, true);
    shpView.setFloat64(offset + 20, pt.y, true);
    offset += 8 + recContentBytes;
  }

  const bbox: [number, number, number, number] =
    points.length > 0 ? [minX, minY, maxX, maxY] : [0, 0, 0, 0];
  writeShpHeader(shpView, shpLen, 1, bbox);
  writeShpHeader(shxView, shxLen, 1, bbox);

  const dbf = buildDbfBytes(
    fields,
    points.map((p) => p.attrs)
  );
  const prj = textEncoder.encode(getCrsWkt(crs));
  const cpg = textEncoder.encode('UTF-8');

  return [
    { name: `${baseName}.shp`, data: shp },
    { name: `${baseName}.shx`, data: shx },
    { name: `${baseName}.dbf`, data: dbf },
    { name: `${baseName}.prj`, data: prj },
    { name: `${baseName}.cpg`, data: cpg },
  ];
}

function buildPolyShapeSet(
  baseName: string,
  shapeType: 3 | 5, // 3 = PolyLine, 5 = Polygon
  geoms: Array<{
    rings: Array<Array<[number, number]>>;
    attrs: Record<string, string | number | boolean | null | undefined>;
  }>,
  fields: DbfFieldDef[],
  crs: GisCrsSpec
): ZipBuildEntry[] {
  const recSizes = geoms.map((g) => {
    const numParts = g.rings.length;
    const numPoints = g.rings.reduce((s, r) => s + r.length, 0);
    return 4 + 32 + 4 + 4 + numParts * 4 + numPoints * 16;
  });

  const shpLen = 100 + recSizes.reduce((s, sz) => s + 8 + sz, 0);
  const shxLen = 100 + geoms.length * 8;
  const shp = new Uint8Array(shpLen);
  const shx = new Uint8Array(shxLen);
  const shpView = new DataView(shp.buffer);
  const shxView = new DataView(shx.buffer);

  let gMinX = Infinity;
  let gMinY = Infinity;
  let gMaxX = -Infinity;
  let gMaxY = -Infinity;

  let offset = 100;
  let shxOff = 100;

  for (let i = 0; i < geoms.length; i++) {
    const geom = geoms[i];
    const contentBytes = recSizes[i];

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const r of geom.rings) {
      for (const [x, y] of r) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    if (minX < gMinX) gMinX = minX;
    if (minY < gMinY) gMinY = minY;
    if (maxX > gMaxX) gMaxX = maxX;
    if (maxY > gMaxY) gMaxY = maxY;

    shxView.setInt32(shxOff, offset / 2, false);
    shxView.setInt32(shxOff + 4, contentBytes / 2, false);
    shxOff += 8;

    shpView.setInt32(offset, i + 1, false);
    shpView.setInt32(offset + 4, contentBytes / 2, false);

    const recStart = offset + 8;
    shpView.setInt32(recStart, shapeType, true);
    shpView.setFloat64(recStart + 4, minX, true);
    shpView.setFloat64(recStart + 12, minY, true);
    shpView.setFloat64(recStart + 20, maxX, true);
    shpView.setFloat64(recStart + 28, maxY, true);

    const numParts = geom.rings.length;
    const numPoints = geom.rings.reduce((s, r) => s + r.length, 0);
    shpView.setInt32(recStart + 36, numParts, true);
    shpView.setInt32(recStart + 40, numPoints, true);

    let partIdx = 0;
    let pOff = recStart + 44;
    for (let p = 0; p < numParts; p++) {
      shpView.setInt32(pOff, partIdx, true);
      pOff += 4;
      partIdx += geom.rings[p].length;
    }

    let ptOff = pOff;
    for (const r of geom.rings) {
      for (const [x, y] of r) {
        shpView.setFloat64(ptOff, x, true);
        shpView.setFloat64(ptOff + 8, y, true);
        ptOff += 16;
      }
    }

    offset += 8 + contentBytes;
  }

  const bbox: [number, number, number, number] =
    geoms.length > 0 && Number.isFinite(gMinX) ? [gMinX, gMinY, gMaxX, gMaxY] : [0, 0, 0, 0];
  writeShpHeader(shpView, shpLen, shapeType, bbox);
  writeShpHeader(shxView, shxLen, shapeType, bbox);

  const dbf = buildDbfBytes(
    fields,
    geoms.map((g) => g.attrs)
  );
  const prj = textEncoder.encode(getCrsWkt(crs));
  const cpg = textEncoder.encode('UTF-8');

  return [
    { name: `${baseName}.shp`, data: shp },
    { name: `${baseName}.shx`, data: shx },
    { name: `${baseName}.dbf`, data: dbf },
    { name: `${baseName}.prj`, data: prj },
    { name: `${baseName}.cpg`, data: cpg },
  ];
}

function slugifyName(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'indopanet_model';
}

/**
 * Exports a HydraulicNetwork as a QGIS/ArcGIS-ready ZIP archive containing ESRI Shapefiles
 * (.shp, .shx, .dbf, .prj, .cpg UTF-8) for nodes, links (with vertices), customer points, and zones.
 */
export function exportNetworkToShapefileZip(
  network: HydraulicNetwork,
  options: ShapefileExportOptions = {}
): { bytes: Uint8Array; summary: ShapefileExportSummary } {
  const crs = options.crs ?? makeCrsSpec('wgs84', '4326');
  const includeResults = Boolean(options.includeResults && options.timestep);
  const ts = options.timestep;
  const selectedSet = options.selectedAssetKeys;
  const slug = slugifyName(network.name);

  const entries: ZipBuildEntry[] = [];

  // 1. Nodes (Point)
  const nodePoints: Array<{
    x: number;
    y: number;
    attrs: Record<string, string | number | boolean | null | undefined>;
  }> = [];
  for (const node of Object.values(network.nodes)) {
    if (selectedSet && !selectedSet.has(`node:${node.id}`)) continue;
    if (!Number.isFinite(node.lat) || !Number.isFinite(node.lng)) continue;
    const [x, y] = projectLatLngToCrs(node.lat, node.lng, crs);
    const res = includeResults ? ts?.nodes[node.id] : undefined;
    nodePoints.push({
      x,
      y,
      attrs: {
        ID: node.id,
        TYPE: node.type,
        ELEV: node.elevation,
        DEMAND: node.type === 'junction' ? node.baseDemand : 0,
        HEAD: res ? res.head : node.type === 'reservoir' ? node.head : null,
        PRESSURE: res ? res.pressure : null,
        WATER_AGE: res ? res.waterAge : null,
        QUALITY: res ? res.quality : null,
        TAG: node.tag ?? '',
      },
    });
  }
  const nodeFields: DbfFieldDef[] = [
    { name: 'ID', type: 'C', length: 32 },
    { name: 'TYPE', type: 'C', length: 16 },
    { name: 'ELEV', type: 'N', length: 12, decimals: 2 },
    { name: 'DEMAND', type: 'N', length: 12, decimals: 4 },
    { name: 'HEAD', type: 'N', length: 12, decimals: 3 },
    { name: 'PRESSURE', type: 'N', length: 12, decimals: 3 },
    { name: 'WATER_AGE', type: 'N', length: 12, decimals: 2 },
    { name: 'QUALITY', type: 'N', length: 12, decimals: 4 },
    { name: 'TAG', type: 'C', length: 32 },
  ];
  if (nodePoints.length > 0) {
    entries.push(...buildPointShapefileSet(`${slug}_nodes`, nodePoints, nodeFields, crs));
  }

  // 2. Links (PolyLine)
  const linkGeoms: Array<{
    rings: Array<Array<[number, number]>>;
    attrs: Record<string, string | number | boolean | null | undefined>;
  }> = [];
  for (const link of Object.values(network.links)) {
    if (selectedSet && !selectedSet.has(`link:${link.id}`)) continue;
    const fromNode = network.nodes[link.fromNode];
    const toNode = network.nodes[link.toNode];
    if (!fromNode || !toNode) continue;
    const rawPts = [
      { lat: fromNode.lat, lng: fromNode.lng },
      ...(link.vertices ?? []),
      { lat: toNode.lat, lng: toNode.lng },
    ].filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
    if (rawPts.length < 2) continue;

    const ring = rawPts.map((p) => projectLatLngToCrs(p.lat, p.lng, crs));
    const res = includeResults ? ts?.links[link.id] : undefined;
    linkGeoms.push({
      rings: [ring],
      attrs: {
        ID: link.id,
        TYPE: link.type,
        FROM_NODE: link.fromNode,
        TO_NODE: link.toNode,
        LENGTH: link.type === 'pipe' ? link.length : 0,
        DIAMETER: link.type !== 'pump' ? link.diameter : 0,
        ROUGHNESS: link.type === 'pipe' ? link.roughness : 0,
        MATERIAL: link.type === 'pipe' ? link.material ?? '' : '',
        STATUS: res ? res.status : link.status,
        FLOW: res ? res.flow : null,
        VELOCITY: res ? res.velocity : null,
        UNIT_HL: res ? res.unitHeadloss : null,
        TAG: link.tag ?? '',
      },
    });
  }
  const linkFields: DbfFieldDef[] = [
    { name: 'ID', type: 'C', length: 32 },
    { name: 'TYPE', type: 'C', length: 12 },
    { name: 'FROM_NODE', type: 'C', length: 32 },
    { name: 'TO_NODE', type: 'C', length: 32 },
    { name: 'LENGTH', type: 'N', length: 14, decimals: 2 },
    { name: 'DIAMETER', type: 'N', length: 12, decimals: 2 },
    { name: 'ROUGHNESS', type: 'N', length: 12, decimals: 4 },
    { name: 'MATERIAL', type: 'C', length: 24 },
    { name: 'STATUS', type: 'C', length: 12 },
    { name: 'FLOW', type: 'N', length: 12, decimals: 4 },
    { name: 'VELOCITY', type: 'N', length: 12, decimals: 4 },
    { name: 'UNIT_HL', type: 'N', length: 12, decimals: 4 },
    { name: 'TAG', type: 'C', length: 32 },
  ];
  if (linkGeoms.length > 0) {
    entries.push(...buildPolyShapeSet(`${slug}_links`, 3, linkGeoms, linkFields, crs));
  }

  // 3. Customer Points (optional)
  const cpPoints: Array<{
    x: number;
    y: number;
    attrs: Record<string, string | number | boolean | null | undefined>;
  }> = [];
  if (options.includeCustomerPoints !== false) {
    for (const cp of Object.values(network.customerPoints ?? {})) {
      if (selectedSet && !selectedSet.has(`customer:${cp.id}`)) continue;
      if (!Number.isFinite(cp.lat) || !Number.isFinite(cp.lng)) continue;
      const [x, y] = projectLatLngToCrs(cp.lat, cp.lng, crs);
      cpPoints.push({
        x,
        y,
        attrs: {
          ID: cp.id,
          LABEL: cp.label ?? '',
          CUST_NO: cp.customerNumber ?? '',
          TARIFF: cp.tariffClass ?? '',
          DEMAND: cp.baseDemand,
          ALLOC_NODE: cp.allocatedNodeId ?? '',
          ALLOC_PIPE: cp.allocatedPipeId ?? '',
          ZONE: cp.zone ?? '',
        },
      });
    }
    if (cpPoints.length > 0) {
      const cpFields: DbfFieldDef[] = [
        { name: 'ID', type: 'C', length: 32 },
        { name: 'LABEL', type: 'C', length: 48 },
        { name: 'CUST_NO', type: 'C', length: 24 },
        { name: 'TARIFF', type: 'C', length: 16 },
        { name: 'DEMAND', type: 'N', length: 12, decimals: 5 },
        { name: 'ALLOC_NODE', type: 'C', length: 32 },
        { name: 'ALLOC_PIPE', type: 'C', length: 32 },
        { name: 'ZONE', type: 'C', length: 32 },
      ];
      entries.push(...buildPointShapefileSet(`${slug}_customers`, cpPoints, cpFields, crs));
    }
  }

  // 4. Zones (Polygon, optional)
  const zoneGeoms: Array<{
    rings: Array<Array<[number, number]>>;
    attrs: Record<string, string | number | boolean | null | undefined>;
  }> = [];
  if (options.includeZones !== false) {
    for (const zone of network.zones ?? []) {
      const coords = zone.coordinates.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
      if (coords.length < 3) continue;
      const ring = coords.map((p) => projectLatLngToCrs(p.lat, p.lng, crs));
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) {
        ring.push([first[0], first[1]]);
      }
      zoneGeoms.push({
        rings: [ring],
        attrs: {
          ID: zone.id,
          NAME: zone.name,
          COLOR: zone.color ?? '',
        },
      });
    }
    if (zoneGeoms.length > 0) {
      const zoneFields: DbfFieldDef[] = [
        { name: 'ID', type: 'C', length: 32 },
        { name: 'NAME', type: 'C', length: 48 },
        { name: 'COLOR', type: 'C', length: 16 },
      ];
      entries.push(...buildPolyShapeSet(`${slug}_zones`, 5, zoneGeoms, zoneFields, crs));
    }
  }

  const crsSuffix = crs.kind === 'wgs84' ? 'wgs84' : crs.kind === 'web_mercator' ? 'epsg3857' : `${crs.kind}_${crs.code.replace('.', '_')}`;
  const fileName = `${slug}_shp_${crsSuffix}.zip`;
  const bytes = buildZipUint8Array(entries);

  return {
    bytes,
    summary: {
      fileName,
      crs,
      layers: {
        nodes: nodePoints.length,
        links: linkGeoms.length,
        customers: cpPoints.length,
        zones: zoneGeoms.length,
      },
      byteLength: bytes.byteLength,
    },
  };
}
