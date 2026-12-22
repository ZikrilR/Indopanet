export type UtmHemisphere = 'N' | 'S';

export type IndonesianUtmZoneId =
  | '46N'
  | '46S'
  | '47N'
  | '47S'
  | '48N'
  | '48S'
  | '49N'
  | '49S'
  | '50N'
  | '50S'
  | '51N'
  | '51S'
  | '52N'
  | '52S'
  | '53N'
  | '53S'
  | '54S';

export interface UtmZoneInfo {
  id: string;
  zone: number;
  hemisphere: UtmHemisphere;
  epsg: number;
  centralMeridianLng: number;
  minLng: number;
  maxLng: number;
  regionShort: string;
  labelId: string;
  labelEn: string;
}

export interface UtmCoordinate {
  zoneId: string;
  zone: number;
  hemisphere: UtmHemisphere;
  epsg: number;
  easting: number;
  northing: number;
}

/**
 * Katalog lengkap zona UTM WGS84 untuk seluruh wilayah NKRI (94.5° BT – 141.5° BT, -11.5° LS – +6.5° LU).
 */
export const INDONESIAN_UTM_ZONES: UtmZoneInfo[] = [
  {
    id: '46N',
    zone: 46,
    hemisphere: 'N',
    epsg: 32646,
    centralMeridianLng: 93,
    minLng: 90,
    maxLng: 96,
    regionShort: 'Sabang & Aceh Utara–Barat (LU)',
    labelId: 'UTM 46N (EPSG:32646) — Sabang, Banda Aceh & Aceh Bag. Barat (LU)',
    labelEn: 'UTM 46N (EPSG:32646) — Sabang, Banda Aceh & Western Aceh (N)',
  },
  {
    id: '46S',
    zone: 46,
    hemisphere: 'S',
    epsg: 32746,
    centralMeridianLng: 93,
    minLng: 90,
    maxLng: 96,
    regionShort: 'Simeulue & Kep. Mentawai Barat (LS)',
    labelId: 'UTM 46S (EPSG:32746) — Kep. Simeulue & Perairan Barat Sumatera (LS)',
    labelEn: 'UTM 46S (EPSG:32746) — Simeulue & West Sumatra Outer Islands (S)',
  },
  {
    id: '47N',
    zone: 47,
    hemisphere: 'N',
    epsg: 32647,
    centralMeridianLng: 99,
    minLng: 96,
    maxLng: 102,
    regionShort: 'Aceh Timur, Sumut, Riau Utara (LU)',
    labelId: 'UTM 47N (EPSG:32647) — Lhokseumawe, Medan, Sumut, Riau Utara & Sumbar Utara (LU)',
    labelEn: 'UTM 47N (EPSG:32647) — Lhokseumawe, Medan, North Sumatra & Northern Riau (N)',
  },
  {
    id: '47S',
    zone: 47,
    hemisphere: 'S',
    epsg: 32747,
    centralMeridianLng: 99,
    minLng: 96,
    maxLng: 102,
    regionShort: 'Sumbar, Bengkulu, Jambi Barat (LS)',
    labelId: 'UTM 47S (EPSG:32747) — Padang, Bukittinggi, Bengkulu & Jambi Barat (LS)',
    labelEn: 'UTM 47S (EPSG:32747) — Padang, Bukittinggi, Bengkulu & West Jambi (S)',
  },
  {
    id: '48N',
    zone: 48,
    hemisphere: 'N',
    epsg: 32648,
    centralMeridianLng: 105,
    minLng: 102,
    maxLng: 108,
    regionShort: 'Batam, Bintan, Kepri, Kalbar Utara (LU)',
    labelId: 'UTM 48N (EPSG:32648) — Batam, Tanjungpinang, Natuna & Kep. Riau (LU)',
    labelEn: 'UTM 48N (EPSG:32648) — Batam, Bintan, Natuna & Riau Islands (N)',
  },
  {
    id: '48S',
    zone: 48,
    hemisphere: 'S',
    epsg: 32748,
    centralMeridianLng: 105,
    minLng: 102,
    maxLng: 108,
    regionShort: 'Jakarta, Banten, Jabar, Lampung, Sumsel',
    labelId: 'UTM 48S (EPSG:32748) — DKI Jakarta, Banten, Jabar (Bandung/Bogor), Lampung, Sumsel, Babel & Kalbar Sel.',
    labelEn: 'UTM 48S (EPSG:32748) — Jakarta, Banten, West Java, Lampung, South Sumatra & West Kalimantan',
  },
  {
    id: '49N',
    zone: 49,
    hemisphere: 'N',
    epsg: 32649,
    centralMeridianLng: 111,
    minLng: 108,
    maxLng: 114,
    regionShort: 'Kalbar Timur–Utara & Kaltim Utara (LU)',
    labelId: 'UTM 49N (EPSG:32649) — Kapuas Hulu, Kalimantan Barat Bag. Timur & Utara (LU)',
    labelEn: 'UTM 49N (EPSG:32649) — Kapuas Hulu & Northern West Kalimantan (N)',
  },
  {
    id: '49S',
    zone: 49,
    hemisphere: 'S',
    epsg: 32749,
    centralMeridianLng: 111,
    minLng: 108,
    maxLng: 114,
    regionShort: 'Jateng, DIY, Jatim, Kalteng, Kalsel',
    labelId: 'UTM 49S (EPSG:32749) — Jateng (Semarang/Solo), DIY, Jatim (Surabaya/Malang), Kalteng & Kalsel',
    labelEn: 'UTM 49S (EPSG:32749) — Central Java, Yogyakarta, East Java, Central & South Kalimantan',
  },
  {
    id: '50N',
    zone: 50,
    hemisphere: 'N',
    epsg: 32650,
    centralMeridianLng: 117,
    minLng: 114,
    maxLng: 120,
    regionShort: 'Kaltara (Tarakan), Berau, Sulteng Utara (LU)',
    labelId: 'UTM 50N (EPSG:32650) — Tarakan, Nunukan, Kaltara & Sulawesi Tengah Utara (LU)',
    labelEn: 'UTM 50N (EPSG:32650) — Tarakan, North Kalimantan & Northern Sulawesi (N)',
  },
  {
    id: '50S',
    zone: 50,
    hemisphere: 'S',
    epsg: 32750,
    centralMeridianLng: 117,
    minLng: 114,
    maxLng: 120,
    regionShort: 'Bali, NTB, Kaltim (IKN/Balikpapan), Sulsel',
    labelId: 'UTM 50S (EPSG:32750) — Bali, NTB (Mataram), Kaltim (IKN/Balikpapan/Samarinda) & Sulsel (Makassar)',
    labelEn: 'UTM 50S (EPSG:32750) — Bali, NTB, East Kalimantan (IKN) & South Sulawesi',
  },
  {
    id: '51N',
    zone: 51,
    hemisphere: 'N',
    epsg: 32651,
    centralMeridianLng: 123,
    minLng: 120,
    maxLng: 126,
    regionShort: 'Sulut (Manado), Gorontalo, Sulteng Timur (LU)',
    labelId: 'UTM 51N (EPSG:32651) — Manado, Bitung, Gorontalo & Sulawesi Utara (LU)',
    labelEn: 'UTM 51N (EPSG:32651) — Manado, Gorontalo & North Sulawesi (N)',
  },
  {
    id: '51S',
    zone: 51,
    hemisphere: 'S',
    epsg: 32751,
    centralMeridianLng: 123,
    minLng: 120,
    maxLng: 126,
    regionShort: 'NTT (Kupang/Flores), Sultra, Sulteng Sel.',
    labelId: 'UTM 51S (EPSG:32751) — NTT (Kupang/Labuan Bajo), Sulawesi Tenggara (Kendari) & Sulteng Selatan',
    labelEn: 'UTM 51S (EPSG:32751) — NTT, Southeast Sulawesi & Southern Central Sulawesi',
  },
  {
    id: '52N',
    zone: 52,
    hemisphere: 'N',
    epsg: 32652,
    centralMeridianLng: 129,
    minLng: 126,
    maxLng: 132,
    regionShort: 'Maluku Utara (Ternate/Halmahera) (LU)',
    labelId: 'UTM 52N (EPSG:32652) — Ternate, Tidore, Halmahera & Maluku Utara (LU)',
    labelEn: 'UTM 52N (EPSG:32652) — Ternate, Halmahera & North Maluku (N)',
  },
  {
    id: '52S',
    zone: 52,
    hemisphere: 'S',
    epsg: 32752,
    centralMeridianLng: 129,
    minLng: 126,
    maxLng: 132,
    regionShort: 'Maluku (Ambon) & Papua Barat Daya (Sorong)',
    labelId: 'UTM 52S (EPSG:32752) — Ambon, Maluku, Fakfak & Sorong (Papua Barat Daya)',
    labelEn: 'UTM 52S (EPSG:32752) — Ambon, Maluku & Sorong (Southwest Papua)',
  },
  {
    id: '53N',
    zone: 53,
    hemisphere: 'N',
    epsg: 32653,
    centralMeridianLng: 135,
    minLng: 132,
    maxLng: 138,
    regionShort: 'Kep. Mapia & Perairan Papua Utara (LU)',
    labelId: 'UTM 53N (EPSG:32653) — Kepulauan Mapia & Perairan Utara Papua (LU)',
    labelEn: 'UTM 53N (EPSG:32653) — Mapia Islands & North Papua Waters (N)',
  },
  {
    id: '53S',
    zone: 53,
    hemisphere: 'S',
    epsg: 32753,
    centralMeridianLng: 135,
    minLng: 132,
    maxLng: 138,
    regionShort: 'Papua Barat (Manokwari) & Papua Tengah',
    labelId: 'UTM 53S (EPSG:32753) — Manokwari, Nabire, Timika, Biak & Papua Tengah',
    labelEn: 'UTM 53S (EPSG:32753) — Manokwari, Nabire, Timika & Central Papua',
  },
  {
    id: '54S',
    zone: 54,
    hemisphere: 'S',
    epsg: 32754,
    centralMeridianLng: 141,
    minLng: 138,
    maxLng: 144,
    regionShort: 'Papua (Jayapura), Pegunungan & Merauke',
    labelId: 'UTM 54S (EPSG:32754) — Jayapura, Wamena, Papua Pegunungan & Merauke (Papua Selatan)',
    labelEn: 'UTM 54S (EPSG:32754) — Jayapura, Wamena & Merauke (Papua)',
  },
];

const WGS84_A = 6378137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = WGS84_F * (2 - WGS84_F);
const WGS84_EP2 = WGS84_E2 / (1 - WGS84_E2);
const UTM_K0 = 0.9996;

export function parseUtmZoneId(zoneId: string): {
  zoneId: string;
  zone: number;
  hemisphere: UtmHemisphere;
  epsg: number;
  centralMeridianLng: number;
} | null {
  const m = zoneId.trim().toUpperCase().match(/^(\d{1,2})([NS])$/);
  if (!m) return null;
  const zone = Number.parseInt(m[1], 10);
  const hemisphere = m[2] as UtmHemisphere;
  if (!Number.isFinite(zone) || zone < 1 || zone > 60) return null;
  return {
    zoneId: `${zone}${hemisphere}`,
    zone,
    hemisphere,
    epsg: (hemisphere === 'N' ? 32600 : 32700) + zone,
    centralMeridianLng: (zone - 1) * 6 - 180 + 3,
  };
}

export function getUtmZoneInfo(zoneId: string): UtmZoneInfo | null {
  const norm = zoneId.trim().toUpperCase();
  const known = INDONESIAN_UTM_ZONES.find((z) => z.id === norm);
  if (known) return known;
  const parsed = parseUtmZoneId(norm);
  if (!parsed) return null;
  const minLng = parsed.centralMeridianLng - 3;
  const maxLng = parsed.centralMeridianLng + 3;
  return {
    id: parsed.zoneId,
    zone: parsed.zone,
    hemisphere: parsed.hemisphere,
    epsg: parsed.epsg,
    centralMeridianLng: parsed.centralMeridianLng,
    minLng,
    maxLng,
    regionShort: `${minLng}°–${maxLng}° BT (${parsed.hemisphere})`,
    labelId: `UTM ${parsed.zoneId} (EPSG:${parsed.epsg}) — Bujur ${minLng}°–${maxLng}°`,
    labelEn: `UTM ${parsed.zoneId} (EPSG:${parsed.epsg}) — Lon ${minLng}°–${maxLng}°`,
  };
}

export function detectNaturalUtmZone(lat: number, lng: number): UtmZoneInfo {
  const safeLng = Number.isFinite(lng) ? Math.max(-180, Math.min(179.999999, lng)) : 105;
  const safeLat = Number.isFinite(lat) ? lat : -2.5;
  const zone = Math.max(1, Math.min(60, Math.floor((safeLng + 180) / 6) + 1));
  const hemisphere: UtmHemisphere = safeLat < 0 ? 'S' : 'N';
  return getUtmZoneInfo(`${zone}${hemisphere}`)!;
}

/**
 * Converts WGS84 Geographic (lat, lng) into WGS84 UTM (Easting, Northing) meters.
 * Optionally forces projection onto a chosen regional UTM zone (adjacent zone projection supported).
 */
export function latLngToUtm(
  lat: number,
  lng: number,
  forceZoneId?: string
): UtmCoordinate {
  const parsedForce =
    forceZoneId && forceZoneId !== 'auto' ? parseUtmZoneId(forceZoneId) : null;
  const target = parsedForce ?? detectNaturalUtmZone(lat, lng);

  const clampedLat = Math.max(-80, Math.min(84, lat));
  const phi = (clampedLat * Math.PI) / 180;
  const lambda = (lng * Math.PI) / 180;
  const lambda0 = (target.centralMeridianLng * Math.PI) / 180;

  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const tanPhi = Math.tan(phi);

  const n = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi * sinPhi);
  const t = tanPhi * tanPhi;
  const c = WGS84_EP2 * cosPhi * cosPhi;
  const a = cosPhi * (lambda - lambda0);

  const e2 = WGS84_E2;
  const e4 = e2 * e2;
  const e6 = e4 * e2;

  const m =
    WGS84_A *
    ((1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * phi -
      ((3 * e2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * phi) +
      ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * phi) -
      ((35 * e6) / 3072) * Math.sin(6 * phi));

  const a2 = a * a;
  const a3 = a2 * a;
  const a4 = a3 * a;
  const a5 = a4 * a;
  const a6 = a5 * a;

  const easting =
    UTM_K0 *
      n *
      (a +
        ((1 - t + c) * a3) / 6 +
        ((5 - 18 * t + t * t + 72 * c - 58 * WGS84_EP2) * a5) / 120) +
    500000.0;

  const northingBase =
    UTM_K0 *
    (m +
      n *
        tanPhi *
        (a2 / 2 +
          ((5 - t + 9 * c + 4 * c * c) * a4) / 24 +
          ((61 - 58 * t + t * t + 600 * c - 330 * WGS84_EP2) * a6) / 720));

  const northing = target.hemisphere === 'S' ? northingBase + 10000000.0 : northingBase;

  return {
    zoneId: 'zoneId' in target ? target.zoneId : target.id,
    zone: target.zone,
    hemisphere: target.hemisphere,
    epsg: target.epsg,
    easting: Math.round(easting * 100) / 100,
    northing: Math.round(northing * 100) / 100,
  };
}

/**
 * Converts WGS84 UTM (Easting, Northing) meters in the given zoneId back to WGS84 (lat, lng) degrees.
 */
export function utmToLatLng(
  easting: number,
  northing: number,
  zoneId: string
): { lat: number; lng: number } {
  const zoneMeta = parseUtmZoneId(zoneId);
  if (!zoneMeta) {
    throw new Error(`Zona UTM tidak valid: ${zoneId}`);
  }

  const x = easting - 500000.0;
  const y = zoneMeta.hemisphere === 'S' ? northing - 10000000.0 : northing;

  const e2 = WGS84_E2;
  const e4 = e2 * e2;
  const e6 = e4 * e2;
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const e12 = e1 * e1;
  const e13 = e12 * e1;
  const e14 = e13 * e1;

  const m = y / UTM_K0;
  const mu = m / (WGS84_A * (1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256));

  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e13) / 32) * Math.sin(2 * mu) +
    ((21 * e12) / 16 - (55 * e14) / 32) * Math.sin(4 * mu) +
    ((151 * e13) / 96) * Math.sin(6 * mu) +
    ((1097 * e14) / 512) * Math.sin(8 * mu);

  const sin1 = Math.sin(phi1);
  const cos1 = Math.cos(phi1);
  const tan1 = Math.tan(phi1);

  const n1 = WGS84_A / Math.sqrt(1 - e2 * sin1 * sin1);
  const t1 = tan1 * tan1;
  const c1 = WGS84_EP2 * cos1 * cos1;
  const r1 = (WGS84_A * (1 - e2)) / Math.pow(1 - e2 * sin1 * sin1, 1.5);
  const d = x / (n1 * UTM_K0);

  const d2 = d * d;
  const d3 = d2 * d;
  const d4 = d3 * d;
  const d5 = d4 * d;
  const d6 = d5 * d;

  const phi =
    phi1 -
    ((n1 * tan1) / r1) *
      (d2 / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * WGS84_EP2) * d4) / 24 +
        ((61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * WGS84_EP2 - 3 * c1 * c1) * d6) / 720);

  const lambda0 = (zoneMeta.centralMeridianLng * Math.PI) / 180;
  const lambda =
    lambda0 +
    (d -
      ((1 + 2 * t1 + c1) * d3) / 6 +
      ((5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * WGS84_EP2 + 24 * t1 * t1) * d5) / 120) /
      cos1;

  return {
    lat: Number(((phi * 180) / Math.PI).toFixed(7)),
    lng: Number(((lambda * 180) / Math.PI).toFixed(7)),
  };
}

export function resolveProjectionSync(
  points: Array<{ lat: number; lng: number }>,
  fallbackViewport?: { lat: number; lng: number }
): {
  zone: UtmZoneInfo;
  preferredUtmZone: string;
  displayCrs: 'UTM';
  center: { lat: number; lng: number };
} {
  const validPts = points.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng));
  const center =
    validPts.length > 0
      ? {
          lat: validPts.reduce((sum, p) => sum + p.lat, 0) / validPts.length,
          lng: validPts.reduce((sum, p) => sum + p.lng, 0) / validPts.length,
        }
      : fallbackViewport &&
          Number.isFinite(fallbackViewport.lat) &&
          Number.isFinite(fallbackViewport.lng)
        ? { lat: fallbackViewport.lat, lng: fallbackViewport.lng }
        : { lat: -6.2, lng: 106.8 };

  const zone = detectNaturalUtmZone(center.lat, center.lng);
  return {
    zone,
    preferredUtmZone: zone.id,
    displayCrs: 'UTM',
    center,
  };
}

/* =========================================================
   Tahap 2: Indonesian TM-3° DGN95, Web Mercator & .prj WKT
   ========================================================= */

export type GisCrsKind = 'wgs84' | 'utm' | 'tm3' | 'web_mercator';

export interface GisCrsSpec {
  kind: GisCrsKind;
  code: string; // e.g. '4326', '48S', '48.2', '3857'
  epsg: number;
  labelId: string;
  labelEn: string;
}

export interface Tm3ZoneInfo {
  id: string; // e.g. '48.2'
  epsg: number; // e.g. 23834
  centralMeridianLng: number;
  regionShort: string;
  labelId: string;
  labelEn: string;
}

// DGN95 datum approximates WGS84 at sub-meter scale for GIS overlay / hydraulic modeling.
const TM3_K0 = 0.9999;
const TM3_FALSE_EASTING = 200000.0;
const TM3_FALSE_NORTHING = 1500000.0;

export const INDONESIAN_TM3_ZONES: Tm3ZoneInfo[] = [
  { id: '46.2', epsg: 23830, centralMeridianLng: 94.5, regionShort: 'Aceh Barat & Sabang', labelId: 'TM-3° 46.2 (EPSG:23830) — CM 94.5° BT (Aceh Barat, Sabang)', labelEn: 'TM-3° 46.2 (EPSG:23830) — CM 94.5° E (West Aceh)' },
  { id: '47.1', epsg: 23831, centralMeridianLng: 97.5, regionShort: 'Aceh Timur & Sumut Barat', labelId: 'TM-3° 47.1 (EPSG:23831) — CM 97.5° BT (Aceh Timur, Sumut Barat)', labelEn: 'TM-3° 47.1 (EPSG:23831) — CM 97.5° E (East Aceh, N. Sumatra)' },
  { id: '47.2', epsg: 23832, centralMeridianLng: 100.5, regionShort: 'Medan, Pekanbaru & Padang', labelId: 'TM-3° 47.2 (EPSG:23832) — CM 100.5° BT (Medan, Riau, Sumbar)', labelEn: 'TM-3° 47.2 (EPSG:23832) — CM 100.5° E (Medan, Riau, W. Sumatra)' },
  { id: '48.1', epsg: 23833, centralMeridianLng: 103.5, regionShort: 'Jambi, Bengkulu & Kepri', labelId: 'TM-3° 48.1 (EPSG:23833) — CM 103.5° BT (Jambi, Bengkulu, Batam)', labelEn: 'TM-3° 48.1 (EPSG:23833) — CM 103.5° E (Jambi, Bengkulu, Batam)' },
  { id: '48.2', epsg: 23834, centralMeridianLng: 106.5, regionShort: 'Jakarta, Banten, Bogor & Bandung', labelId: 'TM-3° 48.2 (EPSG:23834) — CM 106.5° BT (Jabodetabek, Banten, Jabar)', labelEn: 'TM-3° 48.2 (EPSG:23834) — CM 106.5° E (Jakarta, Banten, W. Java)' },
  { id: '49.1', epsg: 23835, centralMeridianLng: 109.5, regionShort: 'Cirebon, Semarang, DIY & Kalbar', labelId: 'TM-3° 49.1 (EPSG:23835) — CM 109.5° BT (Jateng, DIY, Pontianak)', labelEn: 'TM-3° 49.1 (EPSG:23835) — CM 109.5° E (Central Java, DIY, Pontianak)' },
  { id: '49.2', epsg: 23836, centralMeridianLng: 112.5, regionShort: 'Surabaya, Malang & Kalteng', labelId: 'TM-3° 49.2 (EPSG:23836) — CM 112.5° BT (Jatim, Kalteng)', labelEn: 'TM-3° 49.2 (EPSG:23836) — CM 112.5° E (East Java, C. Kalimantan)' },
  { id: '50.1', epsg: 23837, centralMeridianLng: 115.5, regionShort: 'Bali, Kalsel & Balikpapan', labelId: 'TM-3° 50.1 (EPSG:23837) — CM 115.5° BT (Bali, Kalsel, Kaltim Barat)', labelEn: 'TM-3° 50.1 (EPSG:23837) — CM 115.5° E (Bali, S. Kalimantan)' },
  { id: '50.2', epsg: 23838, centralMeridianLng: 118.5, regionShort: 'IKN, Samarinda, NTB & Makassar', labelId: 'TM-3° 50.2 (EPSG:23838) — CM 118.5° BT (IKN, Kaltim, NTB, Sulsel)', labelEn: 'TM-3° 50.2 (EPSG:23838) — CM 118.5° E (IKN, E. Kalimantan, Makassar)' },
  { id: '51.1', epsg: 23839, centralMeridianLng: 121.5, regionShort: 'Sulteng, Sultra & NTT Barat', labelId: 'TM-3° 51.1 (EPSG:23839) — CM 121.5° BT (Palu, Kendari, Flores)', labelEn: 'TM-3° 51.1 (EPSG:23839) — CM 121.5° E (Palu, Kendari, Flores)' },
  { id: '51.2', epsg: 23840, centralMeridianLng: 124.5, regionShort: 'Manado, Gorontalo & Kupang', labelId: 'TM-3° 51.2 (EPSG:23840) — CM 124.5° BT (Manado, Gorontalo, Kupang)', labelEn: 'TM-3° 51.2 (EPSG:23840) — CM 124.5° E (Manado, Gorontalo, Kupang)' },
  { id: '52.1', epsg: 23841, centralMeridianLng: 127.5, regionShort: 'Ternate & Maluku Utara', labelId: 'TM-3° 52.1 (EPSG:23841) — CM 127.5° BT (Ternate, Halmahera)', labelEn: 'TM-3° 52.1 (EPSG:23841) — CM 127.5° E (Ternate, Halmahera)' },
  { id: '52.2', epsg: 23842, centralMeridianLng: 130.5, regionShort: 'Ambon & Sorong', labelId: 'TM-3° 52.2 (EPSG:23842) — CM 130.5° BT (Ambon, Sorong)', labelEn: 'TM-3° 52.2 (EPSG:23842) — CM 130.5° E (Ambon, Sorong)' },
  { id: '53.1', epsg: 23843, centralMeridianLng: 133.5, regionShort: 'Manokwari & Fakfak', labelId: 'TM-3° 53.1 (EPSG:23843) — CM 133.5° BT (Manokwari, Fakfak)', labelEn: 'TM-3° 53.1 (EPSG:23843) — CM 133.5° E (Manokwari, Fakfak)' },
  { id: '53.2', epsg: 23844, centralMeridianLng: 136.5, regionShort: 'Nabire, Biak & Timika', labelId: 'TM-3° 53.2 (EPSG:23844) — CM 136.5° BT (Nabire, Biak, Timika)', labelEn: 'TM-3° 53.2 (EPSG:23844) — CM 136.5° E (Nabire, Biak, Timika)' },
  { id: '54.1', epsg: 23845, centralMeridianLng: 139.5, regionShort: 'Jayapura, Wamena & Merauke', labelId: 'TM-3° 54.1 (EPSG:23845) — CM 139.5° BT (Jayapura, Merauke)', labelEn: 'TM-3° 54.1 (EPSG:23845) — CM 139.5° E (Jayapura, Merauke)' },
];

export function getTm3ZoneInfo(zoneId: string): Tm3ZoneInfo | null {
  const norm = zoneId.trim().replace(/^TM-?3\s*/i, '');
  return INDONESIAN_TM3_ZONES.find((z) => z.id === norm || String(z.epsg) === norm) ?? null;
}

export function detectNaturalTm3Zone(lat: number, lng: number): Tm3ZoneInfo {
  const safeLng = Number.isFinite(lng) ? lng : 106.5;
  let best = INDONESIAN_TM3_ZONES[4]; // 48.2 default
  let bestDist = Infinity;
  for (const z of INDONESIAN_TM3_ZONES) {
    const d = Math.abs(safeLng - z.centralMeridianLng);
    if (d < bestDist) {
      bestDist = d;
      best = z;
    }
  }
  return best;
}

export function latLngToTm3(
  lat: number,
  lng: number,
  zoneId?: string
): { zoneId: string; epsg: number; easting: number; northing: number } {
  const target = (zoneId ? getTm3ZoneInfo(zoneId) : null) ?? detectNaturalTm3Zone(lat, lng);
  const clampedLat = Math.max(-80, Math.min(84, lat));
  const phi = (clampedLat * Math.PI) / 180;
  const lambda = (lng * Math.PI) / 180;
  const lambda0 = (target.centralMeridianLng * Math.PI) / 180;

  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const tanPhi = Math.tan(phi);

  const n = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi * sinPhi);
  const t = tanPhi * tanPhi;
  const c = WGS84_EP2 * cosPhi * cosPhi;
  const a = cosPhi * (lambda - lambda0);

  const e2 = WGS84_E2;
  const e4 = e2 * e2;
  const e6 = e4 * e2;

  const m =
    WGS84_A *
    ((1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * phi -
      ((3 * e2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * phi) +
      ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * phi) -
      ((35 * e6) / 3072) * Math.sin(6 * phi));

  const a2 = a * a;
  const a3 = a2 * a;
  const a4 = a3 * a;
  const a5 = a4 * a;
  const a6 = a5 * a;

  const easting =
    TM3_K0 *
      n *
      (a +
        ((1 - t + c) * a3) / 6 +
        ((5 - 18 * t + t * t + 72 * c - 58 * WGS84_EP2) * a5) / 120) +
    TM3_FALSE_EASTING;

  const northing =
    TM3_K0 *
      (m +
        n *
          tanPhi *
          (a2 / 2 +
            ((5 - t + 9 * c + 4 * c * c) * a4) / 24 +
            ((61 - 58 * t + t * t + 600 * c - 330 * WGS84_EP2) * a6) / 720)) +
    TM3_FALSE_NORTHING;

  return {
    zoneId: target.id,
    epsg: target.epsg,
    easting: Math.round(easting * 100) / 100,
    northing: Math.round(northing * 100) / 100,
  };
}

export function tm3ToLatLng(
  easting: number,
  northing: number,
  zoneId: string
): { lat: number; lng: number } {
  const target = getTm3ZoneInfo(zoneId);
  if (!target) {
    throw new Error(`Zona TM-3° tidak valid: ${zoneId}`);
  }
  const x = easting - TM3_FALSE_EASTING;
  const y = northing - TM3_FALSE_NORTHING;

  const e2 = WGS84_E2;
  const e4 = e2 * e2;
  const e6 = e4 * e2;
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const e12 = e1 * e1;
  const e13 = e12 * e1;
  const e14 = e13 * e1;

  const m = y / TM3_K0;
  const mu = m / (WGS84_A * (1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256));

  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e13) / 32) * Math.sin(2 * mu) +
    ((21 * e12) / 16 - (55 * e14) / 32) * Math.sin(4 * mu) +
    ((151 * e13) / 96) * Math.sin(6 * mu) +
    ((1097 * e14) / 512) * Math.sin(8 * mu);

  const sin1 = Math.sin(phi1);
  const cos1 = Math.cos(phi1);
  const tan1 = Math.tan(phi1);

  const n1 = WGS84_A / Math.sqrt(1 - e2 * sin1 * sin1);
  const t1 = tan1 * tan1;
  const c1 = WGS84_EP2 * cos1 * cos1;
  const r1 = (WGS84_A * (1 - e2)) / Math.pow(1 - e2 * sin1 * sin1, 1.5);
  const d = x / (n1 * TM3_K0);

  const d2 = d * d;
  const d3 = d2 * d;
  const d4 = d3 * d;
  const d5 = d4 * d;
  const d6 = d5 * d;

  const phi =
    phi1 -
    ((n1 * tan1) / r1) *
      (d2 / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * WGS84_EP2) * d4) / 24 +
        ((61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * WGS84_EP2 - 3 * c1 * c1) * d6) / 720);

  const lambda0 = (target.centralMeridianLng * Math.PI) / 180;
  const lambda =
    lambda0 +
    (d -
      ((1 + 2 * t1 + c1) * d3) / 6 +
      ((5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * WGS84_EP2 + 24 * t1 * t1) * d5) / 120) /
      cos1;

  return {
    lat: Number(((phi * 180) / Math.PI).toFixed(7)),
    lng: Number(((lambda * 180) / Math.PI).toFixed(7)),
  };
}

const WEB_MERCATOR_R = 6378137.0;

export function latLngToWebMercator(lat: number, lng: number): { x: number; y: number } {
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const x = WEB_MERCATOR_R * ((lng * Math.PI) / 180);
  const phi = (clampedLat * Math.PI) / 180;
  const y = WEB_MERCATOR_R * Math.log(Math.tan(Math.PI / 4 + phi / 2));
  return {
    x: Math.round(x * 100) / 100,
    y: Math.round(y * 100) / 100,
  };
}

export function webMercatorToLatLng(x: number, y: number): { lat: number; lng: number } {
  const lng = (x / WEB_MERCATOR_R) * (180 / Math.PI);
  const lat = (2 * Math.atan(Math.exp(y / WEB_MERCATOR_R)) - Math.PI / 2) * (180 / Math.PI);
  return {
    lat: Number(lat.toFixed(7)),
    lng: Number(lng.toFixed(7)),
  };
}

export function makeCrsSpec(kind: GisCrsKind, code: string): GisCrsSpec {
  if (kind === 'wgs84') {
    return {
      kind: 'wgs84',
      code: '4326',
      epsg: 4326,
      labelId: 'WGS84 Geografis (EPSG:4326)',
      labelEn: 'WGS84 Geographic (EPSG:4326)',
    };
  }
  if (kind === 'web_mercator') {
    return {
      kind: 'web_mercator',
      code: '3857',
      epsg: 3857,
      labelId: 'Web Mercator (EPSG:3857)',
      labelEn: 'Web Mercator (EPSG:3857)',
    };
  }
  if (kind === 'tm3') {
    const z = getTm3ZoneInfo(code) ?? INDONESIAN_TM3_ZONES[4];
    return {
      kind: 'tm3',
      code: z.id,
      epsg: z.epsg,
      labelId: `TM-3° DGN95 ${z.id} (EPSG:${z.epsg})`,
      labelEn: `TM-3° DGN95 ${z.id} (EPSG:${z.epsg})`,
    };
  }
  const u = getUtmZoneInfo(code) ?? getUtmZoneInfo('48S')!;
  return {
    kind: 'utm',
    code: u.id,
    epsg: u.epsg,
    labelId: `UTM ${u.id} (EPSG:${u.epsg})`,
    labelEn: `UTM ${u.id} (EPSG:${u.epsg})`,
  };
}

export function projectLatLngToCrs(lat: number, lng: number, crs: GisCrsSpec): [number, number] {
  if (crs.kind === 'wgs84') {
    return [Number(lng.toFixed(7)), Number(lat.toFixed(7))];
  }
  if (crs.kind === 'web_mercator') {
    const m = latLngToWebMercator(lat, lng);
    return [m.x, m.y];
  }
  if (crs.kind === 'tm3') {
    const t = latLngToTm3(lat, lng, crs.code);
    return [t.easting, t.northing];
  }
  const u = latLngToUtm(lat, lng, crs.code);
  return [u.easting, u.northing];
}

export function unprojectCrsToLatLng(x: number, y: number, crs: GisCrsSpec): { lat: number; lng: number } {
  if (crs.kind === 'wgs84') {
    return { lat: y, lng: x };
  }
  if (crs.kind === 'web_mercator') {
    return webMercatorToLatLng(x, y);
  }
  if (crs.kind === 'tm3') {
    return tm3ToLatLng(x, y, crs.code);
  }
  return utmToLatLng(x, y, crs.code);
}

/**
 * Generates standard ESRI Shapefile .prj WKT string for WGS84, UTM, TM-3° DGN95, or Web Mercator.
 */
export function getCrsWkt(crs: GisCrsSpec): string {
  if (crs.kind === 'wgs84') {
    return 'GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]]';
  }
  if (crs.kind === 'web_mercator') {
    return 'PROJCS["WGS_1984_Web_Mercator_Auxiliary_Sphere",GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Mercator_Auxiliary_Sphere"],PARAMETER["False_Easting",0.0],PARAMETER["False_Northing",0.0],PARAMETER["Central_Meridian",0.0],PARAMETER["Standard_Parallel_1",0.0],PARAMETER["Auxiliary_Sphere_Type",0.0],UNIT["Meter",1.0]]';
  }
  if (crs.kind === 'tm3') {
    const z = getTm3ZoneInfo(crs.code) ?? INDONESIAN_TM3_ZONES[4];
    return `PROJCS["DGN_1995_Indonesia_TM-3_Zone_${z.id}",GEOGCS["GCS_DGN_1995",DATUM["D_Datum_Geodesi_Nasional_1995",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",200000.0],PARAMETER["False_Northing",1500000.0],PARAMETER["Central_Meridian",${z.centralMeridianLng}],PARAMETER["Scale_Factor",0.9999],PARAMETER["Latitude_Of_Origin",0.0],UNIT["Meter",1.0]]`;
  }
  const u = parseUtmZoneId(crs.code) ?? parseUtmZoneId('48S')!;
  const fn = u.hemisphere === 'S' ? 10000000.0 : 0.0;
  return `PROJCS["WGS_1984_UTM_Zone_${u.zoneId}",GEOGCS["GCS_WGS_1984",DATUM["D_WGS_1984",SPHEROID["WGS_1984",6378137.0,298.257223563]],PRIMEM["Greenwich",0.0],UNIT["Degree",0.0174532925199433]],PROJECTION["Transverse_Mercator"],PARAMETER["False_Easting",500000.0],PARAMETER["False_Northing",${fn}],PARAMETER["Central_Meridian",${u.centralMeridianLng}],PARAMETER["Scale_Factor",0.9996],PARAMETER["Latitude_Of_Origin",0.0],UNIT["Meter",1.0]]`;
}

/**
 * Automatically detects CRS from an ESRI .prj WKT string, falling back cleanly
 * to coordinate-range heuristics when .prj is absent or incomplete.
 */
export function detectCrsFromPrjWkt(
  prjText?: string,
  sampleCoord?: [number, number],
  fallbackUtmZone = '48S'
): { crs: GisCrsSpec; detectedFromPrj: boolean } {
  const safeFallback = parseUtmZoneId(fallbackUtmZone) ? fallbackUtmZone : '48S';

  if (prjText && prjText.trim().length > 0) {
    const text = prjText.trim();
    const upper = text.toUpperCase();

    // 1. EPSG authority check (if present)
    const epsgMatch = text.match(/AUTHORITY\s*\[\s*"EPSG"\s*,\s*"?(\d{4,5})"?\s*\]/i);
    if (epsgMatch) {
      const code = Number.parseInt(epsgMatch[1], 10);
      if (code === 4326) return { crs: makeCrsSpec('wgs84', '4326'), detectedFromPrj: true };
      if (code === 3857) return { crs: makeCrsSpec('web_mercator', '3857'), detectedFromPrj: true };
      if (code >= 32601 && code <= 32660) {
        return { crs: makeCrsSpec('utm', `${code - 32600}N`), detectedFromPrj: true };
      }
      if (code >= 32701 && code <= 32760) {
        return { crs: makeCrsSpec('utm', `${code - 32700}S`), detectedFromPrj: true };
      }
      const tm3 = INDONESIAN_TM3_ZONES.find((z) => z.epsg === code);
      if (tm3) return { crs: makeCrsSpec('tm3', tm3.id), detectedFromPrj: true };
    }

    // 2. Web Mercator
    if (upper.includes('MERCATOR_AUXILIARY_SPHERE') || upper.includes('WEB_MERCATOR') || upper.includes('PSEUDO-MERCATOR')) {
      return { crs: makeCrsSpec('web_mercator', '3857'), detectedFromPrj: true };
    }

    // 3. Indonesian TM-3° (DGN95 / BPN / PUPR)
    const tm3NameMatch = text.match(/TM[-_\s]*3[°o]?\s*(?:zone[_\s]*)?(\d{2}\.[12])/i);
    if (tm3NameMatch) {
      const z = getTm3ZoneInfo(tm3NameMatch[1]);
      if (z) return { crs: makeCrsSpec('tm3', z.id), detectedFromPrj: true };
    }
    if (
      (upper.includes('DGN') || upper.includes('TM-3') || upper.includes('TM_3') || upper.includes('INDONESIA')) &&
      upper.includes('TRANSVERSE_MERCATOR')
    ) {
      const cmMatch = text.match(/PARAMETER\s*\[\s*"Central_Meridian"\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\]/i);
      const sfMatch = text.match(/PARAMETER\s*\[\s*"Scale_Factor"\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\]/i);
      const sf = sfMatch ? Number(sfMatch[1]) : NaN;
      if (cmMatch && (!Number.isFinite(sf) || Math.abs(sf - 0.9999) < 0.0002)) {
        const cm = Number(cmMatch[1]);
        const matched = INDONESIAN_TM3_ZONES.find((z) => Math.abs(z.centralMeridianLng - cm) < 0.2);
        if (matched) return { crs: makeCrsSpec('tm3', matched.id), detectedFromPrj: true };
      }
    }

    // 4. UTM Zone name check
    const utmNameMatch = text.match(/UTM[_\s]*Zone[_\s]*(\d{1,2})([NS])?/i);
    if (utmNameMatch) {
      const zNum = Number.parseInt(utmNameMatch[1], 10);
      let hemi = utmNameMatch[2]?.toUpperCase() as UtmHemisphere | undefined;
      if (!hemi) {
        const fnMatch = text.match(/PARAMETER\s*\[\s*"False_Northing"\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\]/i);
        hemi = fnMatch && Number(fnMatch[1]) >= 5_000_000 ? 'S' : sampleCoord && sampleCoord[1] < 1_000_000 ? 'N' : 'S';
      }
      if (zNum >= 1 && zNum <= 60) {
        return { crs: makeCrsSpec('utm', `${zNum}${hemi}`), detectedFromPrj: true };
      }
    }

    // 5. Pure Transverse Mercator matched by central meridian + scale factor
    if (upper.includes('TRANSVERSE_MERCATOR')) {
      const cmMatch = text.match(/PARAMETER\s*\[\s*"Central_Meridian"\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\]/i);
      const fnMatch = text.match(/PARAMETER\s*\[\s*"False_Northing"\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\]/i);
      const sfMatch = text.match(/PARAMETER\s*\[\s*"Scale_Factor"\s*,\s*([+-]?\d+(?:\.\d+)?)\s*\]/i);
      if (cmMatch) {
        const cm = Number(cmMatch[1]);
        const fn = fnMatch ? Number(fnMatch[1]) : 0;
        const sf = sfMatch ? Number(sfMatch[1]) : 0.9996;
        if (Math.abs(sf - 0.9999) < 0.0002 && Math.abs(fn - 1500000) < 100) {
          const matchedTm3 = INDONESIAN_TM3_ZONES.find((z) => Math.abs(z.centralMeridianLng - cm) < 0.2);
          if (matchedTm3) return { crs: makeCrsSpec('tm3', matchedTm3.id), detectedFromPrj: true };
        }
        const zNum = Math.round((cm + 180 - 3) / 6 + 1);
        const hemi: UtmHemisphere = fn >= 5_000_000 ? 'S' : 'N';
        if (zNum >= 1 && zNum <= 60) {
          return { crs: makeCrsSpec('utm', `${zNum}${hemi}`), detectedFromPrj: true };
        }
      }
    }

    // 6. Geographic WGS84 / DGN95
    if (upper.startsWith('GEOGCS') && (upper.includes('WGS') || upper.includes('DGN') || upper.includes('4326'))) {
      return { crs: makeCrsSpec('wgs84', '4326'), detectedFromPrj: true };
    }
  }

  // Fallback heuristic based on sample coordinates
  if (sampleCoord && Number.isFinite(sampleCoord[0]) && Number.isFinite(sampleCoord[1])) {
    const [x, y] = sampleCoord;
    if (Math.abs(x) <= 180 && Math.abs(y) <= 90) {
      return { crs: makeCrsSpec('wgs84', '4326'), detectedFromPrj: false };
    }
    // Classic Web Mercator bounds for Indonesia (~10M..16M Easting, -1.5M..1M Northing)
    if (x > 9_000_000 && x < 17_000_000 && Math.abs(y) < 2_500_000) {
      return { crs: makeCrsSpec('web_mercator', '3857'), detectedFromPrj: false };
    }
    // UTM northern hemisphere heuristic (small positive northing < 1M)
    if (y >= 0 && y < 1_000_000 && safeFallback.endsWith('S')) {
      return { crs: makeCrsSpec('utm', `${safeFallback.slice(0, -1)}N`), detectedFromPrj: false };
    }
  }

  return { crs: makeCrsSpec('utm', safeFallback), detectedFromPrj: false };
}
