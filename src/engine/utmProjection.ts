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

