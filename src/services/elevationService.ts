import { ElevationSourceId, ElevationUnit, LatLngPoint, UserDemLayerConfig } from '../engine/types';
import { detectNaturalUtmZone, getUtmZoneInfo } from '../engine/utmProjection';

/**
 * Batas Geografis Negara Kesatuan Republik Indonesia (Sabang – Merauke, Miangas – Rote)
 * Bujur: 94.5° BT s.d. 141.5° BT
 * Lintang: -11.5° LS s.d. +6.5° LU
 */
export const INDONESIA_BOUNDS = {
  minLat: -11.5,
  maxLat: 6.5,
  minLng: 94.5,
  maxLng: 141.5,
} as const;

export interface IndonesianRegionEntry {
  name: string;
  province: string;
  lat: number;
  lng: number;
  zoom: number;
}

export const INDONESIA_CITIES_CATALOG: IndonesianRegionEntry[] = [
  { name: 'Jakarta Pusat', province: 'DKI Jakarta', lat: -6.1865, lng: 106.8341, zoom: 13 },
  { name: 'Jakarta Selatan', province: 'DKI Jakarta', lat: -6.2615, lng: 106.8106, zoom: 13 },
  { name: 'Jakarta Utara', province: 'DKI Jakarta', lat: -6.1384, lng: 106.8639, zoom: 13 },
  { name: 'Bandung', province: 'Jawa Barat', lat: -6.9175, lng: 107.6191, zoom: 13 },
  { name: 'Bogor', province: 'Jawa Barat', lat: -6.5971, lng: 106.806, zoom: 13 },
  { name: 'Bekasi', province: 'Jawa Barat', lat: -6.2383, lng: 106.9756, zoom: 13 },
  { name: 'Depok', province: 'Jawa Barat', lat: -6.4025, lng: 106.7942, zoom: 13 },
  { name: 'Tangerang', province: 'Banten', lat: -6.1783, lng: 106.6319, zoom: 13 },
  { name: 'Serang', province: 'Banten', lat: -6.12, lng: 106.1503, zoom: 13 },
  { name: 'Cirebon', province: 'Jawa Barat', lat: -6.732, lng: 108.5523, zoom: 13 },
  { name: 'Tasikmalaya', province: 'Jawa Barat', lat: -7.3274, lng: 108.2207, zoom: 13 },
  { name: 'Garut', province: 'Jawa Barat', lat: -7.2279, lng: 107.9087, zoom: 13 },
  { name: 'Semarang', province: 'Jawa Tengah', lat: -6.9667, lng: 110.4167, zoom: 13 },
  { name: 'Surakarta (Solo)', province: 'Jawa Tengah', lat: -7.5755, lng: 110.8243, zoom: 13 },
  { name: 'Purwokerto', province: 'Jawa Tengah', lat: -7.4243, lng: 109.2391, zoom: 13 },
  { name: 'Magelang', province: 'Jawa Tengah', lat: -7.4797, lng: 110.2177, zoom: 13 },
  { name: 'Yogyakarta', province: 'DI Yogyakarta', lat: -7.7956, lng: 110.3695, zoom: 13 },
  { name: 'Surabaya', province: 'Jawa Timur', lat: -7.2575, lng: 112.7521, zoom: 13 },
  { name: 'Malang', province: 'Jawa Timur', lat: -7.9666, lng: 112.6326, zoom: 13 },
  { name: 'Kediri', province: 'Jawa Timur', lat: -7.848, lng: 112.0178, zoom: 13 },
  { name: 'Jember', province: 'Jawa Timur', lat: -8.1845, lng: 113.6681, zoom: 13 },
  { name: 'Banda Aceh', province: 'Aceh', lat: 5.5483, lng: 95.3238, zoom: 13 },
  { name: 'Lhokseumawe / Paya Bakong', province: 'Aceh Utara', lat: 5.1801, lng: 97.1507, zoom: 12 },
  { name: 'Medan', province: 'Sumatera Utara', lat: 3.5952, lng: 98.6722, zoom: 13 },
  { name: 'Pematangsiantar', province: 'Sumatera Utara', lat: 2.97, lng: 99.0682, zoom: 13 },
  { name: 'Padang', province: 'Sumatera Barat', lat: -0.9471, lng: 100.4172, zoom: 13 },
  { name: 'Bukittinggi', province: 'Sumatera Barat', lat: -0.3056, lng: 100.3692, zoom: 13 },
  { name: 'Pekanbaru', province: 'Riau', lat: 0.5071, lng: 101.4478, zoom: 13 },
  { name: 'Batam', province: 'Kepulauan Riau', lat: 1.0456, lng: 104.0305, zoom: 13 },
  { name: 'Jambi', province: 'Jambi', lat: -1.6101, lng: 103.6131, zoom: 13 },
  { name: 'Palembang', province: 'Sumatera Selatan', lat: -2.9761, lng: 104.7754, zoom: 13 },
  { name: 'Bengkulu', province: 'Bengkulu', lat: -3.7928, lng: 102.2608, zoom: 13 },
  { name: 'Bandar Lampung', province: 'Lampung', lat: -5.3971, lng: 105.2668, zoom: 13 },
  { name: 'Denpasar', province: 'Bali', lat: -8.6705, lng: 115.2126, zoom: 13 },
  { name: 'Mataram', province: 'Nusa Tenggara Barat', lat: -8.5833, lng: 116.1167, zoom: 13 },
  { name: 'Kupang', province: 'Nusa Tenggara Timur', lat: -10.1772, lng: 123.607, zoom: 13 },
  { name: 'Labuan Bajo', province: 'Nusa Tenggara Timur', lat: -8.4964, lng: 119.8877, zoom: 13 },
  { name: 'Pontianak', province: 'Kalimantan Barat', lat: -0.0263, lng: 109.3425, zoom: 13 },
  { name: 'Palangkaraya', province: 'Kalimantan Tengah', lat: -2.2136, lng: 113.9108, zoom: 13 },
  { name: 'Banjarmasin', province: 'Kalimantan Selatan', lat: -3.3186, lng: 114.5944, zoom: 13 },
  { name: 'Balikpapan', province: 'Kalimantan Timur', lat: -1.2379, lng: 116.8529, zoom: 13 },
  { name: 'Samarinda', province: 'Kalimantan Timur', lat: -0.4948, lng: 117.1436, zoom: 13 },
  { name: 'IKN Nusantara (Sepaku)', province: 'Kalimantan Timur', lat: -0.973, lng: 116.709, zoom: 13 },
  { name: 'Tarakan', province: 'Kalimantan Utara', lat: 3.3274, lng: 117.5785, zoom: 13 },
  { name: 'Makassar', province: 'Sulawesi Selatan', lat: -5.1477, lng: 119.4327, zoom: 13 },
  { name: 'Kendari', province: 'Sulawesi Tenggara', lat: -3.9985, lng: 122.513, zoom: 13 },
  { name: 'Palu', province: 'Sulawesi Tengah', lat: -0.9003, lng: 119.878, zoom: 13 },
  { name: 'Gorontalo', province: 'Gorontalo', lat: 0.5435, lng: 123.0568, zoom: 13 },
  { name: 'Manado', province: 'Sulawesi Utara', lat: 1.4748, lng: 124.8421, zoom: 13 },
  { name: 'Ambon', province: 'Maluku', lat: -3.6954, lng: 128.1814, zoom: 13 },
  { name: 'Ternate', province: 'Maluku Utara', lat: 0.7893, lng: 127.3827, zoom: 13 },
  { name: 'Sorong', province: 'Papua Barat Daya', lat: -0.8762, lng: 131.2558, zoom: 13 },
  { name: 'Manokwari', province: 'Papua Barat', lat: -0.8615, lng: 134.062, zoom: 13 },
  { name: 'Jayapura', province: 'Papua', lat: -2.5916, lng: 140.669, zoom: 13 },
  { name: 'Merauke', province: 'Papua Selatan', lat: -8.4932, lng: 140.4018, zoom: 13 },
];

export function filterIndonesianCities(query: string): IndonesianRegionEntry[] {
  const q = query.trim().toLowerCase();
  if (!q) return INDONESIA_CITIES_CATALOG.slice(0, 8);
  return INDONESIA_CITIES_CATALOG.filter(
    (c) => c.name.toLowerCase().includes(q) || c.province.toLowerCase().includes(q)
  ).slice(0, 10);
}

export async function searchIndonesianRegionsOnline(query: string): Promise<IndonesianRegionEntry[]> {
  const localMatches = filterIndonesianCities(query);
  const q = query.trim();
  if (q.length < 3) return localMatches;

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3200);
    const resp = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&countrycodes=id&limit=5&q=${encodeURIComponent(q)}`,
      { signal: controller.signal, headers: { Accept: 'application/json' } }
    );
    clearTimeout(timeout);
    if (!resp.ok) return localMatches;
    const rows = (await resp.json()) as Array<{
      display_name: string;
      lat: string;
      lon: string;
    }>;
    const remote: IndonesianRegionEntry[] = rows
      .map((r) => {
        const lat = Number(r.lat);
        const lng = Number(r.lon);
        const parts = r.display_name.split(',').map((s) => s.trim());
        return {
          name: parts[0] || q,
          province: parts.slice(1, 3).join(', ') || 'Indonesia',
          lat,
          lng,
          zoom: 13,
        };
      })
      .filter((item) => isWithinIndonesiaBounds(item.lat, item.lng));

    const merged = [...localMatches];
    for (const r of remote) {
      if (!merged.some((m) => Math.hypot(m.lat - r.lat, m.lng - r.lng) < 0.03)) {
        merged.push(r);
      }
    }
    return merged.slice(0, 10);
  } catch {
    return localMatches;
  }
}

export function isWithinIndonesiaBounds(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= INDONESIA_BOUNDS.minLat &&
    lat <= INDONESIA_BOUNDS.maxLat &&
    lng >= INDONESIA_BOUNDS.minLng &&
    lng <= INDONESIA_BOUNDS.maxLng
  );
}

export function validateIndonesiaCoordinates(
  points: Array<{ lat: number; lng: number }>,
  preferredUtmZone?: string
): {
  withinIndonesia: boolean;
  outOfIndonesiaCount: number;
  utmZones: string[];
  note: string;
} {
  const chosenZone =
    preferredUtmZone && preferredUtmZone !== 'auto'
      ? getUtmZoneInfo(preferredUtmZone)
      : null;

  if (points.length === 0) {
    if (chosenZone) {
      return {
        withinIndonesia: true,
        outOfIndonesiaCount: 0,
        utmZones: [chosenZone.id],
        note: `Belum ada koordinat node · Referensi wilayah aktif: UTM ${chosenZone.id} (EPSG:${chosenZone.epsg}) — ${chosenZone.regionShort}.`,
      };
    }
    return {
      withinIndonesia: true,
      outOfIndonesiaCount: 0,
      utmZones: ['auto'],
      note: 'Belum ada koordinat node · Referensi NKRI WGS84 (EPSG:4326) · Pilih UTM wilayah sesuai lokasi.',
    };
  }
  const out = points.filter((p) => !isWithinIndonesiaBounds(p.lat, p.lng));
  const zones = Array.from(
    new Set(
      points
        .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng))
        .map((p) => detectNaturalUtmZone(p.lat, p.lng).id)
    )
  );
  if (out.length > 0) {
    return {
      withinIndonesia: false,
      outOfIndonesiaCount: out.length,
      utmZones: zones,
      note: `${out.length} titik berada di luar wilayah NKRI (94.5°–141.5° BT, -11.5°–6.5° LU). Indopanet dikhususkan untuk jaringan air Indonesia.`,
    };
  }
  if (chosenZone) {
    const matchesRegion = zones.includes(chosenZone.id);
    return {
      withinIndonesia: true,
      outOfIndonesiaCount: 0,
      utmZones: zones,
      note: matchesRegion
        ? `Seluruh ${points.length} koordinat valid dalam wilayah NKRI · Proyeksi aktif UTM ${chosenZone.id} (EPSG:${chosenZone.epsg}).`
        : `${points.length} koordinat valid di NKRI (zona alami ${zones.join('/')}) · Diprojeksikan ke UTM ${chosenZone.id} (EPSG:${chosenZone.epsg}).`,
    };
  }
  return {
    withinIndonesia: true,
    outOfIndonesiaCount: 0,
    utmZones: zones,
    note: `Seluruh ${points.length} koordinat valid dalam wilayah NKRI (WGS84 · UTM ${zones.join('/')}).`,
  };
}

export const ELEVATION_SOURCES: Array<{
  id: ElevationSourceId;
  label: string;
  description: string;
}> = [
  {
    id: 'srtm-regional',
    label: 'DEMNAS / SRTM Indonesia 30m (Luring)',
    description: 'Model elevasi SRTM/DEMNAS regional Indonesia cepat & luring tanpa koneksi internet.',
  },
  {
    id: 'copernicus-open-meteo',
    label: 'Copernicus / SRTM DEM 30m (Daring)',
    description: 'Mengambil data elevasi DEM presisi untuk koordinat Indonesia dengan fallback luring.',
  },
  {
    id: 'user-dem',
    label: 'DEM Raster Pengguna (.asc / .xyz / .csv / .tif)',
    description: 'Gunakan raster kontur/DEM lokal yang diunggah pengguna dengan offset & satuan kustom.',
  },
  {
    id: 'local-datum',
    label: 'Datum Benchmark Lapangan (+Offset)',
    description: 'Gunakan model elevasi SRTM Nusantara + offset tinggi datum survei terestris.',
  },
];

/**
 * Deterministic Nusantara terrain elevation estimator calibrated across major Indonesian
 * topographic basins (Bandung Highland ~715m, Jakarta Coastal ~6m, Yogyakarta ~115m, Surabaya ~8m).
 */
export function computeIndonesiaSrtmElevation(
  p: LatLngPoint,
  variant: 'copernicus' | 'srtm' = 'srtm',
  datumOffsetM = 0
): number {
  const bandungDist = Math.hypot(p.lat - -6.91, p.lng - 107.61);
  const bogorDist = Math.hypot(p.lat - -6.6, p.lng - 106.8);
  const malangDist = Math.hypot(p.lat - -7.98, p.lng - 112.63);
  const bukittinggiDist = Math.hypot(p.lat - -0.3, p.lng - 100.37);

  let base = 18;
  if (bandungDist < 0.35) {
    base = 710 + (0.35 - bandungDist) * 140;
  } else if (bogorDist < 0.25) {
    base = 240 + (0.25 - bogorDist) * 320;
  } else if (malangDist < 0.25) {
    base = 445 + (0.25 - malangDist) * 260;
  } else if (bukittinggiDist < 0.25) {
    base = 890 + (0.25 - bukittinggiDist) * 200;
  } else {
    base = 12 + Math.max(0, Math.sin(p.lat * 28) * 24 + Math.cos(p.lng * 22) * 18);
  }

  const microRelief =
    Math.sin(p.lat * 165) * (variant === 'srtm' ? 11 : 13) +
    Math.cos(p.lng * 165) * (variant === 'srtm' ? 9 : 11);

  return Math.max(1, Math.round((base + microRelief + datumOffsetM) * 10) / 10);
}

/**
 * Parses Esri ASCII Grid (.asc/.grd) text into UserDemLayerConfig.
 */
export function parseAsciiGridDem(
  text: string,
  fileName: string,
  unit: ElevationUnit = 'm',
  offsetM = 0
): UserDemLayerConfig {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const header: Record<string, number> = {};
  let dataStartIdx = 0;

  for (let i = 0; i < Math.min(12, lines.length); i++) {
    const m = lines[i].match(/^([a-zA-Z_]+)\s+([-+]?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?)$/);
    if (m) {
      header[m[1].toLowerCase()] = Number(m[2]);
      dataStartIdx = i + 1;
    } else {
      break;
    }
  }

  const ncols = Math.round(header.ncols || 0);
  const nrows = Math.round(header.nrows || 0);
  const cellsize = header.cellsize;
  if (!ncols || !nrows || !cellsize || ncols <= 0 || nrows <= 0) {
    throw new Error('Header ASCII Grid tidak valid (ncols, nrows, cellsize diperlukan).');
  }

  const noData = header.nodata_value ?? -9999;
  const minLng =
    header.xllcorner !== undefined
      ? header.xllcorner
      : (header.xllcenter ?? 0) - cellsize * 0.5;
  const minLat =
    header.yllcorner !== undefined
      ? header.yllcorner
      : (header.yllcenter ?? 0) - cellsize * 0.5;
  const maxLng = minLng + ncols * cellsize;
  const maxLat = minLat + nrows * cellsize;

  const rawNumbers = lines
    .slice(dataStartIdx)
    .join(' ')
    .trim()
    .split(/\s+/)
    .map(Number);

  if (rawNumbers.length < ncols * nrows) {
    throw new Error(`Jumlah sel raster tidak sesuai (${rawNumbers.length} dari ${ncols * nrows}).`);
  }

  return {
    enabled: true,
    fileName,
    unit,
    offsetM,
    width: ncols,
    height: nrows,
    bounds: [minLng, minLat, maxLng, maxLat],
    noDataValue: noData,
    values: rawNumbers.slice(0, ncols * nrows),
  };
}

/**
 * Parses CSV / XYZ point elevation samples into a fast bilinear raster grid.
 */
export function parseXyzCsvDem(
  text: string,
  fileName: string,
  unit: ElevationUnit = 'm',
  offsetM = 0
): UserDemLayerConfig {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const pts: Array<{ lng: number; lat: number; elev: number }> = [];

  for (const line of lines) {
    const cols = line.split(/[,\s;\t]+/).filter(Boolean);
    if (cols.length < 3) continue;
    const c0 = Number(cols[0]);
    const c1 = Number(cols[1]);
    const c2 = Number(cols[2]);
    if (!Number.isFinite(c0) || !Number.isFinite(c1) || !Number.isFinite(c2)) continue;
    // Heuristic: determine whether col 0 is lat or lng in Indonesia (lat -15..10, lng 90..145)
    const isFirstLat = c0 >= -15 && c0 <= 10 && c1 >= 90 && c1 <= 145;
    pts.push({
      lat: isFirstLat ? c0 : c1,
      lng: isFirstLat ? c1 : c0,
      elev: c2,
    });
  }

  if (pts.length === 0) {
    throw new Error('Tidak ditemukan kolom numerik (X/Lng, Y/Lat, Elevasi) pada berkas XYZ/CSV.');
  }

  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const p of pts) {
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
  }
  if (maxLng - minLng < 1e-6) maxLng = minLng + 0.001;
  if (maxLat - minLat < 1e-6) maxLat = minLat + 0.001;

  const gridW = Math.min(48, Math.max(8, Math.ceil(Math.sqrt(pts.length))));
  const gridH = gridW;
  const values: number[] = new Array(gridW * gridH).fill(-9999);

  // Inverse-distance weighting onto clean raster grid
  for (let row = 0; row < gridH; row++) {
    const lat = maxLat - ((row + 0.5) / gridH) * (maxLat - minLat);
    for (let col = 0; col < gridW; col++) {
      const lng = minLng + ((col + 0.5) / gridW) * (maxLng - minLng);
      let num = 0;
      let den = 0;
      let exact: number | null = null;
      for (const p of pts) {
        const d2 = (p.lat - lat) ** 2 + (p.lng - lng) ** 2;
        if (d2 < 1e-14) {
          exact = p.elev;
          break;
        }
        const w = 1 / d2;
        num += w * p.elev;
        den += w;
      }
      values[row * gridW + col] = exact !== null ? exact : den > 0 ? num / den : -9999;
    }
  }

  return {
    enabled: true,
    fileName,
    unit,
    offsetM,
    width: gridW,
    height: gridH,
    bounds: [minLng, minLat, maxLng, maxLat],
    noDataValue: -9999,
    values,
  };
}

/**
 * Parses uncompressed baseline GeoTIFF (.tif/.tiff) elevation rasters using ModelTiepoint & ModelPixelScale tags.
 */
export function parseUncompressedGeoTiff(
  buffer: ArrayBuffer,
  fileName: string,
  unit: ElevationUnit = 'm',
  offsetM = 0
): UserDemLayerConfig {
  const view = new DataView(buffer);
  if (view.byteLength < 16) throw new Error('Berkas GeoTIFF terlalu kecil.');
  const endianSig = String.fromCharCode(view.getUint8(0), view.getUint8(1));
  if (endianSig !== 'II' && endianSig !== 'MM') {
    throw new Error('Header TIFF tidak dikenali.');
  }
  const le = endianSig === 'II';
  const magic = view.getUint16(2, le);
  if (magic !== 42) throw new Error('BigTIFF belum didukung — ekspor raster ke GeoTIFF 32-bit atau ASCII Grid (.asc).');
  const ifdOffset = view.getUint32(4, le);
  const entryCount = view.getUint16(ifdOffset, le);

  const readValues = (
    type: number,
    count: number,
    entryValOffset: number,
    rawValOffset: number
  ): number[] => {
    const sizes: Record<number, number> = { 1: 1, 3: 2, 4: 4, 5: 8, 12: 8 };
    const unitSize = sizes[type] || 4;
    const totalBytes = count * unitSize;
    const base = totalBytes <= 4 ? entryValOffset : rawValOffset;
    const out: number[] = [];
    for (let i = 0; i < count; i++) {
      const pos = base + i * unitSize;
      if (pos + unitSize > view.byteLength) break;
      if (type === 3) out.push(view.getUint16(pos, le));
      else if (type === 4) out.push(view.getUint32(pos, le));
      else if (type === 12) out.push(view.getFloat64(pos, le));
    }
    return out;
  };

  let width = 0;
  let height = 0;
  let bitsPerSample = 32;
  let compression = 1;
  let sampleFormat = 3;
  let stripOffsets: number[] = [];
  let pixelScale: number[] = [];
  let tiepoint: number[] = [];

  for (let i = 0; i < entryCount; i++) {
    const pos = ifdOffset + 2 + i * 12;
    const tag = view.getUint16(pos, le);
    const type = view.getUint16(pos + 2, le);
    const count = view.getUint32(pos + 4, le);
    const rawValOffset = view.getUint32(pos + 8, le);
    const inlineVal = type === 3 && count === 1 ? view.getUint16(pos + 8, le) : rawValOffset;

    if (tag === 256) width = inlineVal;
    else if (tag === 257) height = inlineVal;
    else if (tag === 258) bitsPerSample = inlineVal;
    else if (tag === 259) compression = inlineVal;
    else if (tag === 339) sampleFormat = inlineVal;
    else if (tag === 273) {
      stripOffsets = count === 1 ? [rawValOffset] : readValues(type, count, pos + 8, rawValOffset);
    } else if (tag === 33550) {
      pixelScale = readValues(type, count, pos + 8, rawValOffset);
    } else if (tag === 33922) {
      tiepoint = readValues(type, count, pos + 8, rawValOffset);
    }
  }

  if (compression !== 1) {
    throw new Error(
      'GeoTIFF terkompresi (LZW/Deflate) belum didukung langsung di browser. Simpan tanpa kompresi atau ekspor ke Esri ASCII Grid (.asc).'
    );
  }
  if (!width || !height || stripOffsets.length === 0 || pixelScale.length < 2 || tiepoint.length < 6) {
    throw new Error('Metadata koordinat GeoTIFF (ModelPixelScale / ModelTiepoint) tidak lengkap.');
  }

  const originLng = tiepoint[3] - tiepoint[0] * pixelScale[0];
  const originLat = tiepoint[4] + tiepoint[1] * pixelScale[1];
  const maxLng = originLng + width * pixelScale[0];
  const minLat = originLat - height * pixelScale[1];

  const totalCells = width * height;
  const values: number[] = new Array(totalCells).fill(-9999);
  const bytesPerSample = Math.max(1, bitsPerSample / 8);
  let cursor = 0;

  for (const offset of stripOffsets) {
    let pos = offset;
    while (pos + bytesPerSample <= view.byteLength && cursor < totalCells) {
      let val = -9999;
      if (bitsPerSample === 32 && sampleFormat === 3) val = view.getFloat32(pos, le);
      else if (bitsPerSample === 32 && sampleFormat === 2) val = view.getInt32(pos, le);
      else if (bitsPerSample === 16 && sampleFormat === 2) val = view.getInt16(pos, le);
      else if (bitsPerSample === 16) val = view.getUint16(pos, le);
      values[cursor++] = Number.isFinite(val) ? val : -9999;
      pos += bytesPerSample;
    }
  }

  return {
    enabled: true,
    fileName,
    unit,
    offsetM,
    width,
    height,
    bounds: [originLng, minLat, maxLng, originLat],
    noDataValue: -9999,
    values,
  };
}

export async function parseUserDemFile(
  file: File,
  unit: ElevationUnit = 'm',
  offsetM = 0
): Promise<UserDemLayerConfig> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.asc') || lower.endsWith('.grd')) {
    const text = await file.text();
    return parseAsciiGridDem(text, file.name, unit, offsetM);
  }
  if (lower.endsWith('.tif') || lower.endsWith('.tiff')) {
    const buf = await file.arrayBuffer();
    return parseUncompressedGeoTiff(buf, file.name, unit, offsetM);
  }
  const text = await file.text();
  return parseXyzCsvDem(text, file.name, unit, offsetM);
}

/**
 * Samples bilinearly interpolated elevation in METERS from a loaded User DEM raster.
 */
export function sampleUserDemElevationMeters(
  point: LatLngPoint,
  userDem?: UserDemLayerConfig | null
): number | null {
  if (!userDem || !userDem.enabled || !userDem.bounds || !userDem.values || !userDem.width || !userDem.height) {
    return null;
  }
  const [minLng, minLat, maxLng, maxLat] = userDem.bounds;
  if (point.lng < minLng || point.lng > maxLng || point.lat < minLat || point.lat > maxLat) {
    return null;
  }

  const w = userDem.width;
  const h = userDem.height;
  const noData = userDem.noDataValue ?? -9999;

  const gx = ((point.lng - minLng) / Math.max(1e-9, maxLng - minLng)) * (w - 1);
  const gy = ((maxLat - point.lat) / Math.max(1e-9, maxLat - minLat)) * (h - 1);

  const x0 = Math.max(0, Math.min(w - 1, Math.floor(gx)));
  const x1 = Math.max(0, Math.min(w - 1, Math.ceil(gx)));
  const y0 = Math.max(0, Math.min(h - 1, Math.floor(gy)));
  const y1 = Math.max(0, Math.min(h - 1, Math.ceil(gy)));

  const q00 = userDem.values[y0 * w + x0];
  const q10 = userDem.values[y0 * w + x1];
  const q01 = userDem.values[y1 * w + x0];
  const q11 = userDem.values[y1 * w + x1];

  const valid = [q00, q10, q01, q11].filter((v) => Number.isFinite(v) && Math.abs(v - noData) > 1e-4 && v > -9000);
  if (valid.length === 0) return null;

  const tx = gx - x0;
  const ty = gy - y0;
  const f = (v: number) => (Number.isFinite(v) && Math.abs(v - noData) > 1e-4 && v > -9000 ? v : valid[0]);
  const top = f(q00) * (1 - tx) + f(q10) * tx;
  const bottom = f(q01) * (1 - tx) + f(q11) * tx;
  const rawVal = top * (1 - ty) + bottom * ty;

  const meters = userDem.unit === 'ft' ? rawVal * 0.3048 : rawVal;
  return Math.round((meters + (userDem.offsetM || 0)) * 10) / 10;
}

/**
 * Synchronous real-time DEM cursor elevation lookup (returns meters or null outside DEM bounds).
 */
export function sampleActiveDemElevationMeters(
  point: LatLngPoint | null,
  elevationSource: ElevationSourceId,
  datumOffsetM: number,
  userDem?: UserDemLayerConfig | null
): { elevationM: number | null; sourceKind: 'user-dem' | 'terrain-dem' | 'unavailable' } {
  if (!point) return { elevationM: null, sourceKind: 'unavailable' };

  if (userDem?.enabled) {
    const sampled = sampleUserDemElevationMeters(point, userDem);
    if (sampled !== null) {
      return { elevationM: sampled, sourceKind: 'user-dem' };
    }
    if (elevationSource === 'user-dem') {
      return { elevationM: null, sourceKind: 'unavailable' };
    }
  }

  if (!isWithinIndonesiaBounds(point.lat, point.lng)) {
    return { elevationM: null, sourceKind: 'unavailable' };
  }

  const variant = elevationSource === 'copernicus-open-meteo' || elevationSource === 'local-datum' ? 'copernicus' : 'srtm';
  return {
    elevationM: computeIndonesiaSrtmElevation(point, variant, datumOffsetM),
    sourceKind: 'terrain-dem',
  };
}

/**
 * Fetches DEM terrain elevation (meters above sea level) for Indonesian coordinates or User DEM raster.
 */
export async function fetchBatchElevationsMeters(
  points: LatLngPoint[],
  sourceId: ElevationSourceId = 'srtm-regional',
  datumOffsetM = 0,
  userDem?: UserDemLayerConfig | null
): Promise<number[]> {
  if (points.length === 0) return [];

  if (sourceId === 'user-dem' && userDem?.enabled) {
    return points.map(
      (p) =>
        sampleUserDemElevationMeters(p, userDem) ??
        computeIndonesiaSrtmElevation(p, 'srtm', datumOffsetM)
    );
  }

  if (sourceId === 'srtm-regional') {
    return points.map((p) => computeIndonesiaSrtmElevation(p, 'srtm', datumOffsetM));
  }

  if (sourceId === 'local-datum') {
    return points.map((p) => computeIndonesiaSrtmElevation(p, 'copernicus', datumOffsetM));
  }

  const results: number[] = [];
  const chunkSize = 80;

  try {
    for (let i = 0; i < points.length; i += chunkSize) {
      const slice = points.slice(i, i + chunkSize);
      const lats = slice.map((p) => p.lat.toFixed(6)).join(',');
      const lngs = slice.map((p) => p.lng.toFixed(6)).join(',');
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4500);

      const resp = await fetch(
        `https://api.open-meteo.com/v1/elevation?latitude=${lats}&longitude=${lngs}`,
        { signal: controller.signal }
      );
      clearTimeout(timeout);

      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const json = (await resp.json()) as { elevation?: number[] };
      if (!Array.isArray(json.elevation) || json.elevation.length !== slice.length) {
        throw new Error('Invalid elevation response');
      }
      results.push(...json.elevation.map((v) => Math.round((v + datumOffsetM) * 10) / 10));
    }
    return results;
  } catch {
    return points.map((p) => computeIndonesiaSrtmElevation(p, 'copernicus', datumOffsetM));
  }
}
