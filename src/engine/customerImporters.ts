import type { CustomerPoint, FlowUnits } from './types.ts';
import { getUnitConversion } from './units.ts';
import { readZipEntries } from '../utils/zipCodec.ts';

export type CustomerImportFormat = 'geojson' | 'csv' | 'dxf' | 'shapefile';
export type CustomerDemandInputUnit = 'l/s' | 'l/d' | 'm3/month' | 'flowUnit';

export interface ImportedCustomerFieldRow {
  lat: number;
  lng: number;
  properties: Record<string, string | number | null>;
}

export interface ParsedCustomerDataset {
  format: CustomerImportFormat;
  fileName: string;
  fields: string[];
  rows: ImportedCustomerFieldRow[];
  warnings: string[];
}

export interface CustomerImportFieldMapping {
  idField: string;
  labelField: string;
  latField?: string;
  lngField?: string;
  demandField: string;
  zoneField: string;
  customerNumberField: string;
  tariffField: string;
  meterStatusField: string;
}

export interface CustomerImportDemandConfig {
  inputUnit: CustomerDemandInputUnit;
  fallbackDemand: number;
  daysPerMonth: number;
  patternId?: string;
  defaultZone?: string;
}

export function convertDemandToFlowUnits(
  value: number,
  inputUnit: CustomerDemandInputUnit,
  targetFlowUnits: FlowUnits,
  daysPerMonth = 30
): number {
  if (!Number.isFinite(value)) return 0;
  const conv = getUnitConversion(targetFlowUnits);
  if (inputUnit === 'flowUnit') return value;
  if (inputUnit === 'l/s') {
    const m3s = value * 0.001;
    return Number((m3s * conv.m3sToFlow).toFixed(6));
  }
  if (inputUnit === 'l/d') {
    const m3s = (value * 0.001) / 86400;
    return Number((m3s * conv.m3sToFlow).toFixed(6));
  }
  // m3/month
  const safeDays = Math.max(1, daysPerMonth || 30);
  const m3s = value / (safeDays * 86400);
  return Number((m3s * conv.m3sToFlow).toFixed(6));
}

export function convertFlowUnitsToLpd(value: number, sourceFlowUnits: FlowUnits): number {
  if (!Number.isFinite(value)) return 0;
  const conv = getUnitConversion(sourceFlowUnits);
  const lpd = value * conv.flowToM3s * 86400 * 1000;
  return Number(lpd.toFixed(2));
}

export function convertLpdToFlowUnits(lpd: number, targetFlowUnits: FlowUnits): number {
  return convertDemandToFlowUnits(lpd, 'l/d', targetFlowUnits);
}

function collectUniqueFieldNames(rows: ImportedCustomerFieldRow[]): string[] {
  const seen = new Set<string>();
  for (const r of rows) {
    for (const k of Object.keys(r.properties)) {
      seen.add(k);
    }
  }
  return Array.from(seen);
}

export function parseGeoJsonCustomerPoints(text: string, fileName: string): ParsedCustomerDataset {
  const parsed = JSON.parse(text);
  const features: Array<{
    id?: string | number;
    geometry?: { type?: string; coordinates?: unknown };
    properties?: Record<string, unknown>;
  }> =
    parsed?.type === 'FeatureCollection' && Array.isArray(parsed.features)
      ? parsed.features
      : parsed?.type === 'Feature'
        ? [parsed]
        : [];

  if (features.length === 0) {
    throw new Error('GeoJSON tidak memiliki FeatureCollection / Feature yang valid.');
  }

  const rows: ImportedCustomerFieldRow[] = [];
  const warnings: string[] = [];

  for (let i = 0; i < features.length; i++) {
    const f = features[i];
    const g = f.geometry;
    if (!g || !g.coordinates) continue;

    let lng = NaN;
    let lat = NaN;
    if (g.type === 'Point' && Array.isArray(g.coordinates)) {
      lng = Number(g.coordinates[0]);
      lat = Number(g.coordinates[1]);
    } else if (g.type === 'MultiPoint' && Array.isArray(g.coordinates) && Array.isArray(g.coordinates[0])) {
      lng = Number((g.coordinates[0] as number[])[0]);
      lat = Number((g.coordinates[0] as number[])[1]);
    } else if (g.type === 'Polygon' && Array.isArray(g.coordinates) && Array.isArray(g.coordinates[0])) {
      // Use centroid of building footprint polygon if buildings imported as customer points
      const ring = g.coordinates[0] as number[][];
      if (ring.length > 0) {
        lng = ring.reduce((s, p) => s + Number(p[0] || 0), 0) / ring.length;
        lat = ring.reduce((s, p) => s + Number(p[1] || 0), 0) / ring.length;
      }
    }

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const rawProps = f.properties ?? {};
    const properties: Record<string, string | number | null> = {};
    if (f.id !== undefined && rawProps.id === undefined) {
      properties.id = String(f.id);
    }
    for (const [k, v] of Object.entries(rawProps)) {
      if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
      if (v === null || v === undefined) properties[k] = null;
      else if (typeof v === 'number' || typeof v === 'string') properties[k] = v;
      else properties[k] = JSON.stringify(v);
    }
    rows.push({ lat, lng, properties });
  }

  if (rows.length === 0) {
    throw new Error('Tidak ditemukan geometri Point / Polygon valid di dalam GeoJSON.');
  }

  return {
    format: 'geojson',
    fileName,
    fields: collectUniqueFieldNames(rows),
    rows,
    warnings,
  };
}

function splitDelimitedRow(line: string, delimiter: string): string[] {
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

export function parseCsvCustomerPoints(text: string, fileName: string): ParsedCustomerDataset {
  const cleanText = text.replace(/^\uFEFF/, '');
  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) {
    throw new Error('Berkas CSV kosong atau hanya berisi header.');
  }

  const headerLine = lines[0];
  const commaCount = (headerLine.match(/,/g) || []).length;
  const semiCount = (headerLine.match(/;/g) || []).length;
  const tabCount = (headerLine.match(/\t/g) || []).length;
  const delimiter = tabCount > commaCount && tabCount > semiCount ? '\t' : semiCount > commaCount ? ';' : ',';

  const headers = splitDelimitedRow(headerLine, delimiter).map((h, i) => h || `col_${i + 1}`);
  const lower = headers.map((h) => h.toLowerCase());
  const latIdx = lower.findIndex((h) => h === 'lat' || h === 'latitude' || h === 'y' || h === 'lintang');
  const lngIdx = lower.findIndex(
    (h) => h === 'lng' || h === 'lon' || h === 'long' || h === 'longitude' || h === 'x' || h === 'bujur'
  );

  const rows: ImportedCustomerFieldRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = splitDelimitedRow(lines[i], delimiter);
    const properties: Record<string, string | number | null> = {};
    headers.forEach((h, idx) => {
      if (h === '__proto__' || h === 'constructor' || h === 'prototype') return;
      const raw = cols[idx] ?? '';
      if (raw === '') {
        properties[h] = null;
      } else {
        const num = Number(raw);
        properties[h] = Number.isFinite(num) && !/^0\d+/.test(raw) ? num : raw;
      }
    });
    const lat = latIdx >= 0 ? Number(cols[latIdx]) : NaN;
    const lng = lngIdx >= 0 ? Number(cols[lngIdx]) : NaN;
    rows.push({
      lat: Number.isFinite(lat) ? lat : 0,
      lng: Number.isFinite(lng) ? lng : 0,
      properties,
    });
  }

  const warnings: string[] = [];
  if (latIdx === -1 || lngIdx === -1) {
    warnings.push('Kolom lat/lng tidak terdeteksi otomatis; pilih kolom koordinat pada Langkah 2.');
  }

  return {
    format: 'csv',
    fileName,
    fields: headers,
    rows,
    warnings,
  };
}

export function parseDxfCustomerPoints(text: string, fileName: string): ParsedCustomerDataset {
  const rawLines = text.split(/\r?\n/);
  const pairs: Array<{ code: number; value: string }> = [];
  for (let i = 0; i + 1 < rawLines.length; i += 2) {
    const code = Number.parseInt(rawLines[i].trim(), 10);
    const value = rawLines[i + 1].trim();
    if (!Number.isNaN(code)) {
      pairs.push({ code, value });
    }
  }

  const rows: ImportedCustomerFieldRow[] = [];
  let inEntities = false;
  let currentType: string | null = null;
  let x: number | null = null;
  let y: number | null = null;
  let z: number | null = null;
  let layer = '0';
  let textLabel = '';
  let handle = '';

  const flushEntity = () => {
    if (
      (currentType === 'POINT' || currentType === 'TEXT' || currentType === 'MTEXT' || currentType === 'INSERT') &&
      x !== null &&
      y !== null &&
      Number.isFinite(x) &&
      Number.isFinite(y)
    ) {
      rows.push({
        lat: y,
        lng: x,
        properties: {
          id: handle || `DXF-${rows.length + 1}`,
          label: textLabel || handle || `Pelanggan DXF ${rows.length + 1}`,
          layer,
          entityType: currentType,
          x,
          y,
          z: z ?? 0,
        },
      });
    }
    currentType = null;
    x = null;
    y = null;
    z = null;
    layer = '0';
    textLabel = '';
    handle = '';
  };

  for (let i = 0; i < pairs.length; i++) {
    const { code, value } = pairs[i];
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
      flushEntity();
      currentType = value.toUpperCase();
    } else if (currentType) {
      if (code === 8) layer = value;
      else if (code === 5) handle = value;
      else if (code === 1 || code === 3) textLabel = value;
      else if (code === 10) x = Number(value);
      else if (code === 20) y = Number(value);
      else if (code === 30) z = Number(value);
    }
  }
  flushEntity();

  if (rows.length === 0) {
    throw new Error('Tidak ditemukan entitas POINT / TEXT / INSERT valid di berkas DXF.');
  }

  const warnings: string[] = [];
  const sample = rows[0];
  if (Math.abs(sample.lat) > 90 || Math.abs(sample.lng) > 180) {
    warnings.push(
      'Koordinat DXF terdeteksi dalam meter terproyeksi (UTM/Lokal) di luar derajat WGS84.'
    );
  }

  return {
    format: 'dxf',
    fileName,
    fields: collectUniqueFieldNames(rows),
    rows,
    warnings,
  };
}

function parseDbfRecords(buffer: Uint8Array): Array<Record<string, string | number | null>> {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  if (buffer.length < 32) return [];
  const numRecords = view.getUint32(4, true);
  const headerLen = view.getUint16(8, true);
  const recordLen = view.getUint16(10, true);
  const decoder = new TextDecoder('utf-8');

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
    if (buffer[recStart] === 0x2a) continue; // deleted record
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

export async function parseShapefileCustomerPoints(
  files: Array<{ name: string; buffer: ArrayBuffer }>
): Promise<ParsedCustomerDataset> {
  let shpBytes: Uint8Array | null = null;
  let dbfBytes: Uint8Array | null = null;
  let mainName = files[0]?.name || 'shapefile.shp';

  for (const f of files) {
    const lower = f.name.toLowerCase();
    if (lower.endsWith('.zip')) {
      const entries = await readZipEntries(f.buffer);
      for (const [entryName, data] of entries.entries()) {
        const el = entryName.toLowerCase();
        if (el.endsWith('.shp') && !shpBytes) {
          shpBytes = data;
          mainName = entryName;
        } else if (el.endsWith('.dbf') && !dbfBytes) {
          dbfBytes = data;
        }
      }
    } else if (lower.endsWith('.shp')) {
      shpBytes = new Uint8Array(f.buffer);
      mainName = f.name;
    } else if (lower.endsWith('.dbf')) {
      dbfBytes = new Uint8Array(f.buffer);
    }
  }

  if (!shpBytes || shpBytes.length < 100) {
    throw new Error('Berkas .shp (Point) tidak ditemukan atau rusak.');
  }

  const view = new DataView(shpBytes.buffer, shpBytes.byteOffset, shpBytes.byteLength);
  const fileCode = view.getInt32(0, false);
  if (fileCode !== 9994) {
    throw new Error('Header berkas Shapefile (.shp) tidak valid.');
  }

  const dbfRows = dbfBytes ? parseDbfRecords(dbfBytes) : [];
  const rows: ImportedCustomerFieldRow[] = [];

  let offset = 100;
  let recIndex = 0;
  while (offset + 8 <= shpBytes.length) {
    const contentLengthWords = view.getInt32(offset + 4, false);
    const contentBytes = contentLengthWords * 2;
    const recStart = offset + 8;
    if (recStart + contentBytes > shpBytes.length) break;

    if (contentBytes >= 4) {
      const shapeType = view.getInt32(recStart, true);
      // Point (1), PointZ (11), PointM (21)
      if ((shapeType === 1 || shapeType === 11 || shapeType === 21) && contentBytes >= 20) {
        const x = view.getFloat64(recStart + 4, true);
        const y = view.getFloat64(recStart + 12, true);
        if (Number.isFinite(x) && Number.isFinite(y)) {
          const attrs = dbfRows[recIndex] ?? { id: `SHP-${recIndex + 1}` };
          rows.push({
            lat: y,
            lng: x,
            properties: attrs,
          });
        }
      }
    }
    offset = recStart + contentBytes;
    recIndex++;
  }

  if (rows.length === 0) {
    throw new Error('Shapefile tidak mengandung geometri Point yang valid.');
  }

  const warnings: string[] = [];
  if (Math.abs(rows[0].lat) > 90 || Math.abs(rows[0].lng) > 180) {
    warnings.push(
      'Koordinat Shapefile bukan WGS84 derajat (mungkin UTM). Pastikan berkas diekspor dalam EPSG:4326.'
    );
  }

  return {
    format: 'shapefile',
    fileName: mainName,
    fields: collectUniqueFieldNames(rows),
    rows,
    warnings,
  };
}

export function buildCustomerPointsFromDataset(
  dataset: ParsedCustomerDataset,
  mapping: CustomerImportFieldMapping,
  demandConfig: CustomerImportDemandConfig,
  targetFlowUnits: FlowUnits,
  existing: Record<string, CustomerPoint> = {}
): Record<string, CustomerPoint> {
  const next: Record<string, CustomerPoint> = { ...existing };

  dataset.rows.forEach((row, idx) => {
    const props = row.properties;
    const rawLat = mapping.latField ? Number(props[mapping.latField]) : row.lat;
    const rawLng = mapping.lngField ? Number(props[mapping.lngField]) : row.lng;
    const lat = Number.isFinite(rawLat) ? rawLat : row.lat;
    const lng = Number.isFinite(rawLng) ? rawLng : row.lng;
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

    const rawId = mapping.idField ? String(props[mapping.idField] ?? '').trim() : '';
    let cpId = rawId || `SR-${Object.keys(next).length + 1}`;
    if (next[cpId] && !rawId) {
      cpId = `SR-${Object.keys(next).length + idx + 1}`;
    }

    const labelVal = mapping.labelField ? String(props[mapping.labelField] ?? '').trim() : '';
    const demandRaw = mapping.demandField ? Number(props[mapping.demandField]) : NaN;
    const rawValue = Number.isFinite(demandRaw) ? demandRaw : demandConfig.fallbackDemand;
    const convertedDemand = convertDemandToFlowUnits(
      rawValue,
      demandConfig.inputUnit,
      targetFlowUnits,
      demandConfig.daysPerMonth
    );

    const demandLpd = convertFlowUnitsToLpd(convertedDemand, targetFlowUnits);
    const monthlyUsageM3 =
      demandConfig.inputUnit === 'm3/month' && Number.isFinite(demandRaw)
        ? demandRaw
        : undefined;

    const zoneVal = mapping.zoneField ? String(props[mapping.zoneField] ?? '').trim() : '';
    const custNoVal = mapping.customerNumberField
      ? String(props[mapping.customerNumberField] ?? '').trim()
      : '';
    const tariffVal = mapping.tariffField ? String(props[mapping.tariffField] ?? '').trim() : '';
    const meterVal = mapping.meterStatusField
      ? String(props[mapping.meterStatusField] ?? '').trim()
      : '';

    next[cpId] = {
      id: cpId,
      label: labelVal || cpId,
      lat,
      lng,
      enabled: true,
      baseDemand: convertedDemand,
      patternId: demandConfig.patternId || undefined,
      demandCategories: [
        {
          id: `dem_${cpId}_1`,
          baseDemand: convertedDemand,
          demandLpd,
          patternId: demandConfig.patternId || undefined,
        },
      ],
      zone: zoneVal || demandConfig.defaultZone || undefined,
      customerNumber: custNoVal || undefined,
      tariffClass: tariffVal || undefined,
      meterStatus: meterVal || undefined,
      monthlyUsageM3,
    };
  });

  return next;
}
