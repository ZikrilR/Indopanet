const NKRI_BOUNDS = {
  minLat: -11.5,
  maxLat: 6.5,
  minLng: 94.5,
  maxLng: 141.5,
} as const;

export interface IndonesianRegionEntry {
  name: string; // Strictly formatted: "[Nama Desa/Kelurahan] / [Nama Kecamatan] / [Kabupaten/Kota]"
  desa: string;
  kecamatan: string;
  kabupaten: string;
  province: string;
  bpsCode?: string;
  lat: number;
  lng: number;
  zoom: number;
  bounds?: [number, number, number, number]; // [southLat, westLng, northLat, eastLng]
}

export interface BpsCatalogSeed {
  desa: string;
  kecamatan: string;
  kabupaten: string;
  province: string;
  lat: number;
  lng: number;
  zoom?: number;
  bpsCode?: string;
}

interface CompactBpsJson {
  p: string[]; // provinces
  r: Array<[string, number]>; // [regency/city, provIdx]
  d: Array<[string, number]>; // [kecamatan, regIdx]
  v: Array<[string, number, number, number, string?]>; // [desa, kecIdx, lat, lng, bpsCode]
}

interface IndexedBpsCatalog {
  count: number;
  desa: string[];
  kec: string[];
  kab: string[];
  prov: string[];
  desaLow: string[];
  desaCompact: string[];
  kecLow: string[];
  kabLow: string[];
  provLow: string[];
  lat: Float64Array;
  lng: Float64Array;
  zoom: Uint8Array;
  bpsCode: string[];
}

function makeEntry(seed: BpsCatalogSeed): IndonesianRegionEntry {
  return {
    name: `${seed.desa} / ${seed.kecamatan} / ${seed.kabupaten}`,
    desa: seed.desa,
    kecamatan: seed.kecamatan,
    kabupaten: seed.kabupaten,
    province: seed.province,
    bpsCode: seed.bpsCode,
    lat: seed.lat,
    lng: seed.lng,
    zoom: seed.zoom ?? 15,
  };
}

/**
 * Curated instant-start seeds (merged with full 80,500+ BPS village catalog loaded from /data/bps-villages-id.json).
 */
const BPS_SEEDS: BpsCatalogSeed[] = [
  // Aceh Utara — Kecamatan Lhoksukon & sekitarnya
  { desa: 'Lhoksukon', kecamatan: 'Lhoksukon', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.0517, lng: 97.3181, zoom: 15, bpsCode: '1111110042' },
  { desa: 'Kuta Lhoksukon', kecamatan: 'Lhoksukon', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.041, lng: 97.323, zoom: 15, bpsCode: '1111110042' },
  { desa: 'Meunasah Blang', kecamatan: 'Lhoksukon', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.0545, lng: 97.3228, zoom: 15, bpsCode: '1111110036' },
  { desa: 'Bintang Hu', kecamatan: 'Lhoksukon', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.0432, lng: 97.321, zoom: 15, bpsCode: '1111110028' },
  { desa: 'Meunasah Dayah', kecamatan: 'Lhoksukon', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.0598, lng: 97.3145, zoom: 15, bpsCode: '1111110037' },
  { desa: 'Rambot', kecamatan: 'Lhoksukon', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.0695, lng: 97.362, zoom: 15, bpsCode: '1111110052' },
  { desa: 'Bukit Hagu', kecamatan: 'Lhoksukon', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.0285, lng: 97.324, zoom: 15, bpsCode: '1111110012' },
  { desa: 'Blang Jruen', kecamatan: 'Tanah Luas', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.041, lng: 97.272, zoom: 15, bpsCode: '1111040018' },
  { desa: 'Hueng', kecamatan: 'Tanah Luas', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.091, lng: 97.345, zoom: 15, bpsCode: '1111040042' },
  { desa: 'Keureutou', kecamatan: 'Tanah Luas', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.115, lng: 97.341, zoom: 15, bpsCode: '1111040048' },
  { desa: 'Geulumpang Samlako', kecamatan: 'Baktiya', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.119, lng: 97.432, zoom: 15, bpsCode: '1111090015' },
  { desa: 'Matang Cut', kecamatan: 'Baktiya', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.165, lng: 97.438, zoom: 15, bpsCode: '1111090032' },
  { desa: 'Alue Ie Puteh', kecamatan: 'Baktiya', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.098, lng: 97.46, zoom: 15, bpsCode: '1111090010' },
  { desa: 'Ulee Rubek Timur', kecamatan: 'Seunuddon', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.2181, lng: 97.4233, zoom: 15, bpsCode: '1111100024' },
  { desa: 'Simpang Tiga', kecamatan: 'Seunuddon', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.193, lng: 97.458, zoom: 15, bpsCode: '1111100018' },
  { desa: 'Paya Bakong', kecamatan: 'Paya Bakong', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 4.995, lng: 97.23, zoom: 15 },
  { desa: 'Matangkuli', kecamatan: 'Matangkuli', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.0255, lng: 97.265, zoom: 15, bpsCode: '1111060025' },
  { desa: 'Syamtalira Aron', kecamatan: 'Syamtalira Aron', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.0935, lng: 97.2535, zoom: 15, bpsCode: '1111120014' },
  { desa: 'Krueng Geukueh', kecamatan: 'Dewantara', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.2395, lng: 97.022, zoom: 15, bpsCode: '1111170008' },
  { desa: 'Panton Labu', kecamatan: 'Tanah Jambo Aye', kabupaten: 'Aceh Utara', province: 'Aceh', lat: 5.1072, lng: 97.4694, zoom: 15, bpsCode: '1111110035' },

  // Lhokseumawe & Banda Aceh
  { desa: 'Banda Sakti', kecamatan: 'Banda Sakti', kabupaten: 'Lhokseumawe', province: 'Aceh', lat: 5.1801, lng: 97.1507, zoom: 15, bpsCode: '1174020010' },
  { desa: 'Simpang Empat', kecamatan: 'Banda Sakti', kabupaten: 'Lhokseumawe', province: 'Aceh', lat: 5.1842, lng: 97.1452, zoom: 15, bpsCode: '1174020012' },
  { desa: 'Muara Dua', kecamatan: 'Muara Dua', kabupaten: 'Lhokseumawe', province: 'Aceh', lat: 5.1635, lng: 97.131, zoom: 15, bpsCode: '1174010009' },
  { desa: 'Banda Aceh', kecamatan: 'Baiturrahman', kabupaten: 'Banda Aceh', province: 'Aceh', lat: 5.5483, lng: 95.3238, zoom: 14, bpsCode: '1171020001' },
  { desa: 'Kampung Baru', kecamatan: 'Baiturrahman', kabupaten: 'Banda Aceh', province: 'Aceh', lat: 5.5536, lng: 95.3171, zoom: 15, bpsCode: '1171020005' },
  { desa: 'Peunayong', kecamatan: 'Kuta Alam', kabupaten: 'Banda Aceh', province: 'Aceh', lat: 5.5579, lng: 95.3218, zoom: 15, bpsCode: '1171030004' },

  // Sumatera
  { desa: 'Petisah Tengah', kecamatan: 'Medan Petisah', kabupaten: 'Medan', province: 'Sumatera Utara', lat: 3.5897, lng: 98.6656, zoom: 15, bpsCode: '1275140004' },
  { desa: 'Kesawan', kecamatan: 'Medan Barat', kabupaten: 'Medan', province: 'Sumatera Utara', lat: 3.5912, lng: 98.6774, zoom: 15, bpsCode: '1275150002' },
  { desa: 'Belakang Tangsi', kecamatan: 'Padang Barat', kabupaten: 'Padang', province: 'Sumatera Barat', lat: -0.9492, lng: 100.3543, zoom: 15, bpsCode: '1371040006' },
  { desa: '16 Ilir', kecamatan: 'Ilir Timur I', kabupaten: 'Palembang', province: 'Sumatera Selatan', lat: -2.9896, lng: 104.7604, zoom: 15, bpsCode: '1671050004' },
  { desa: 'Simpang Empat', kecamatan: 'Pekanbaru Kota', kabupaten: 'Pekanbaru', province: 'Riau', lat: 0.5171, lng: 101.4478, zoom: 15, bpsCode: '1471060002' },
  { desa: 'Enggal', kecamatan: 'Enggal', kabupaten: 'Bandar Lampung', province: 'Lampung', lat: -5.4244, lng: 105.2611, zoom: 15, bpsCode: '1871051001' },

  // DKI Jakarta & Bodetabek
  { desa: 'Menteng', kecamatan: 'Menteng', kabupaten: 'Jakarta Pusat', province: 'DKI Jakarta', lat: -6.1944, lng: 106.8322, zoom: 15, bpsCode: '3173010001' },
  { desa: 'Gondangdia', kecamatan: 'Menteng', kabupaten: 'Jakarta Pusat', province: 'DKI Jakarta', lat: -6.1865, lng: 106.8341, zoom: 15, bpsCode: '3173010004' },
  { desa: 'Gambir', kecamatan: 'Gambir', kabupaten: 'Jakarta Pusat', province: 'DKI Jakarta', lat: -6.1754, lng: 106.8272, zoom: 15, bpsCode: '3173020001' },
  { desa: 'Senayan', kecamatan: 'Kebayoran Baru', kabupaten: 'Jakarta Selatan', province: 'DKI Jakarta', lat: -6.2241, lng: 106.7995, zoom: 15, bpsCode: '3171070007' },
  { desa: 'Melawai', kecamatan: 'Kebayoran Baru', kabupaten: 'Jakarta Selatan', province: 'DKI Jakarta', lat: -6.2442, lng: 106.8007, zoom: 15, bpsCode: '3171070002' },
  { desa: 'Tebet Barat', kecamatan: 'Tebet', kabupaten: 'Jakarta Selatan', province: 'DKI Jakarta', lat: -6.2356, lng: 106.8492, zoom: 15, bpsCode: '3171090005' },
  { desa: 'Penjaringan', kecamatan: 'Penjaringan', kabupaten: 'Jakarta Utara', province: 'DKI Jakarta', lat: -6.1244, lng: 106.7922, zoom: 15, bpsCode: '3175010001' },
  { desa: 'Kelapa Gading Timur', kecamatan: 'Kelapa Gading', kabupaten: 'Jakarta Utara', province: 'DKI Jakarta', lat: -6.1585, lng: 106.9058, zoom: 15, bpsCode: '3175060002' },
  { desa: 'Sukaasih', kecamatan: 'Tangerang', kabupaten: 'Tangerang', province: 'Banten', lat: -6.1783, lng: 106.6319, zoom: 15, bpsCode: '3671030002' },
  { desa: 'Serpong', kecamatan: 'Serpong', kabupaten: 'Tangerang Selatan', province: 'Banten', lat: -6.3228, lng: 106.6634, zoom: 15, bpsCode: '3674020005' },
  { desa: 'Kotabaru', kecamatan: 'Serang', kabupaten: 'Serang', province: 'Banten', lat: -6.12, lng: 106.1503, zoom: 15, bpsCode: '3673040004' },

  // Jawa Barat
  { desa: 'Dago', kecamatan: 'Coblong', kabupaten: 'Bandung', province: 'Jawa Barat', lat: -6.8852, lng: 107.6152, zoom: 15, bpsCode: '3273190004' },
  { desa: 'Citarum', kecamatan: 'Bandung Wetan', kabupaten: 'Bandung', province: 'Jawa Barat', lat: -6.9032, lng: 107.6212, zoom: 15, bpsCode: '3273140001' },
  { desa: 'Babakan Ciamis', kecamatan: 'Sumur Bandung', kabupaten: 'Bandung', province: 'Jawa Barat', lat: -6.9147, lng: 107.6098, zoom: 15, bpsCode: '3273120002' },
  { desa: 'Paledang', kecamatan: 'Bogor Tengah', kabupaten: 'Bogor', province: 'Jawa Barat', lat: -6.5971, lng: 106.798, zoom: 15, bpsCode: '3271020002' },
  { desa: 'Pekayon Jaya', kecamatan: 'Bekasi Selatan', kabupaten: 'Bekasi', province: 'Jawa Barat', lat: -6.258, lng: 106.983, zoom: 15, bpsCode: '3275020004' },
  { desa: 'Depok', kecamatan: 'Pancoran Mas', kabupaten: 'Depok', province: 'Jawa Barat', lat: -6.4025, lng: 106.812, zoom: 15, bpsCode: '3276020006' },

  // Jawa Tengah & DI Yogyakarta
  { desa: 'Sekayu', kecamatan: 'Semarang Tengah', kabupaten: 'Semarang', province: 'Jawa Tengah', lat: -6.982, lng: 110.4158, zoom: 15, bpsCode: '3374070006' },
  { desa: 'Manahan', kecamatan: 'Banjarsari', kabupaten: 'Surakarta (Solo)', province: 'Jawa Tengah', lat: -7.5558, lng: 110.8075, zoom: 15, bpsCode: '3372050004' },
  { desa: 'Suryatmajan', kecamatan: 'Danurejan', kabupaten: 'Yogyakarta', province: 'DI Yogyakarta', lat: -7.7956, lng: 110.3695, zoom: 15, bpsCode: '3471090001' },
  { desa: 'Terban', kecamatan: 'Gondokusuman', kabupaten: 'Yogyakarta', province: 'DI Yogyakarta', lat: -7.7815, lng: 110.3765, zoom: 15, bpsCode: '3471030005' },

  // Jawa Timur & Bali & Nusa Tenggara
  { desa: 'Gubeng', kecamatan: 'Gubeng', kabupaten: 'Surabaya', province: 'Jawa Timur', lat: -7.2654, lng: 112.7521, zoom: 15, bpsCode: '3578080003' },
  { desa: 'Ketabang', kecamatan: 'Genteng', kabupaten: 'Surabaya', province: 'Jawa Timur', lat: -7.2575, lng: 112.7478, zoom: 15, bpsCode: '3578070004' },
  { desa: 'Klojen', kecamatan: 'Klojen', kabupaten: 'Malang', province: 'Jawa Timur', lat: -7.9772, lng: 112.6326, zoom: 15, bpsCode: '3573020006' },
  { desa: 'Ketawanggede', kecamatan: 'Lowokwaru', kabupaten: 'Malang', province: 'Jawa Timur', lat: -7.947, lng: 112.6152, zoom: 15, bpsCode: '3573040004' },
  { desa: 'Dauh Puri', kecamatan: 'Denpasar Barat', kabupaten: 'Denpasar', province: 'Bali', lat: -8.665, lng: 115.2126, zoom: 15, bpsCode: '5171020003' },
  { desa: 'Ubud', kecamatan: 'Ubud', kabupaten: 'Gianyar', province: 'Bali', lat: -8.5069, lng: 115.2625, zoom: 15, bpsCode: '5104050003' },
  { desa: 'Mataram Timur', kecamatan: 'Mataram', kabupaten: 'Mataram', province: 'Nusa Tenggara Barat', lat: -8.5833, lng: 116.1167, zoom: 15, bpsCode: '5271020002' },
  { desa: 'Oebobo', kecamatan: 'Oebobo', kabupaten: 'Kupang', province: 'Nusa Tenggara Timur', lat: -10.1632, lng: 123.6012, zoom: 15, bpsCode: '5371020004' },

  // Kalimantan & IKN Nusantara
  { desa: 'Sepaku (IKN Nusantara)', kecamatan: 'Sepaku', kabupaten: 'Penajam Paser Utara', province: 'Kalimantan Timur', lat: -0.962, lng: 116.697, zoom: 14, bpsCode: '6409040005' },
  { desa: 'Bumi Harapan (Nusantara)', kecamatan: 'Sepaku', kabupaten: 'Penajam Paser Utara', province: 'Kalimantan Timur', lat: -0.946, lng: 116.726, zoom: 15, bpsCode: '6409040008' },
  { desa: 'Klandasan Ulu', kecamatan: 'Balikpapan Kota', kabupaten: 'Balikpapan', province: 'Kalimantan Timur', lat: -1.2749, lng: 116.8285, zoom: 15, bpsCode: '6471051003' },
  { desa: 'Pasar Pagi', kecamatan: 'Samarinda Kota', kabupaten: 'Samarinda', province: 'Kalimantan Timur', lat: -0.4948, lng: 117.1436, zoom: 15, bpsCode: '6472021001' },
  { desa: 'Kertak Baru Ulu', kecamatan: 'Banjarmasin Tengah', kabupaten: 'Banjarmasin', province: 'Kalimantan Selatan', lat: -3.3186, lng: 114.5908, zoom: 15, bpsCode: '6371040003' },
  { desa: 'Benua Melayu Darat', kecamatan: 'Pontianak Selatan', kabupaten: 'Pontianak', province: 'Kalimantan Barat', lat: -0.0263, lng: 109.3425, zoom: 15, bpsCode: '6171010002' },

  // Sulawesi, Maluku, Papua
  { desa: 'Losari', kecamatan: 'Ujung Pandang', kabupaten: 'Makassar', province: 'Sulawesi Selatan', lat: -5.1477, lng: 119.4095, zoom: 15, bpsCode: '7371040001' },
  { desa: 'Pinaesaan', kecamatan: 'Wenang', kabupaten: 'Manado', province: 'Sulawesi Utara', lat: 1.4882, lng: 124.8415, zoom: 15, bpsCode: '7171040005' },
  { desa: 'Kadia', kecamatan: 'Kadia', kabupaten: 'Kendari', province: 'Sulawesi Tenggara', lat: -3.9778, lng: 122.5151, zoom: 15, bpsCode: '7471041002' },
  { desa: 'Honipopu', kecamatan: 'Sirimau', kabupaten: 'Ambon', province: 'Maluku', lat: -3.6954, lng: 128.1814, zoom: 15, bpsCode: '8171020007' },
  { desa: 'Gurabesi', kecamatan: 'Jayapura Utara', kabupaten: 'Jayapura', province: 'Papua', lat: -2.533, lng: 140.715, zoom: 15, bpsCode: '9471040004' },
];

export const INDONESIA_CITIES_CATALOG: IndonesianRegionEntry[] = BPS_SEEDS.map(makeEntry);

let indexedCatalog: IndexedBpsCatalog | null = null;
let catalogLoadPromise: Promise<number> | null = null;

function normalizeText(value: string): string {
  return value.trim().toLowerCase().replace(/\s+/g, ' ');
}

function toCompact(lower: string): string {
  return lower.replace(/[\s\-./]+/g, '');
}

function stripAdminPrefix(raw: string): string {
  return raw
    .replace(
      /^(desa|kelurahan|kel\.|gampong|kampung|pek(on)?|nagari|kecamatan|kec\.|kabupaten|kab\.|kota administrasi)\s+/i,
      ''
    )
    .trim();
}

function isWithinIndonesiaBox(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= NKRI_BOUNDS.minLat &&
    lat <= NKRI_BOUNDS.maxLat &&
    lng >= NKRI_BOUNDS.minLng &&
    lng <= NKRI_BOUNDS.maxLng
  );
}

function buildIndexedCatalog(compactJson: CompactBpsJson | null): IndexedBpsCatalog {
  const seen = new Set<string>();
  const seenBpsCoord = new Set<string>();
  const desaArr: string[] = [];
  const kecArr: string[] = [];
  const kabArr: string[] = [];
  const provArr: string[] = [];
  const desaLowArr: string[] = [];
  const desaCompactArr: string[] = [];
  const kecLowArr: string[] = [];
  const kabLowArr: string[] = [];
  const provLowArr: string[] = [];
  const latArr: number[] = [];
  const lngArr: number[] = [];
  const zoomArr: number[] = [];
  const codeArr: string[] = [];

  const pushRow = (
    desa: string,
    kec: string,
    kab: string,
    prov: string,
    lat: number,
    lng: number,
    zoom: number,
    bpsCode: string
  ) => {
    const dl = normalizeText(desa);
    const kl = normalizeText(kec);
    const rl = normalizeText(kab);
    const key = `${dl}|${kl}|${rl}`;
    if (seen.has(key)) return;
    seen.add(key);

    let effectiveCode = bpsCode.trim();
    if (effectiveCode) {
      const codeCoordKey = `${effectiveCode}|${lat.toFixed(4)}|${lng.toFixed(4)}`;
      if (seenBpsCoord.has(codeCoordKey)) {
        effectiveCode = '';
      } else {
        seenBpsCoord.add(codeCoordKey);
      }
    }

    desaArr.push(desa);
    kecArr.push(kec);
    kabArr.push(kab);
    provArr.push(prov);
    desaLowArr.push(dl);
    desaCompactArr.push(toCompact(dl));
    kecLowArr.push(kl);
    kabLowArr.push(rl);
    provLowArr.push(normalizeText(prov));
    latArr.push(lat);
    lngArr.push(lng);
    zoomArr.push(zoom);
    codeArr.push(effectiveCode);
  };

  if (compactJson && Array.isArray(compactJson.v)) {
    const { p, r, d, v } = compactJson;
    for (let i = 0; i < v.length; i++) {
      const row = v[i];
      const kecTuple = d[row[1]];
      if (!kecTuple) continue;
      const regTuple = r[kecTuple[1]];
      if (!regTuple) continue;
      const provName = p[regTuple[1]] || 'Indonesia';
      const lat = row[2];
      const lng = row[3];
      if (!isWithinIndonesiaBox(lat, lng)) continue;
      pushRow(row[0], kecTuple[0], regTuple[0], provName, lat, lng, 15, row[4] || '');
    }
  }

  for (const s of BPS_SEEDS) {
    pushRow(s.desa, s.kecamatan, s.kabupaten, s.province, s.lat, s.lng, s.zoom ?? 15, s.bpsCode || '');
  }

  return {
    count: desaArr.length,
    desa: desaArr,
    kec: kecArr,
    kab: kabArr,
    prov: provArr,
    desaLow: desaLowArr,
    desaCompact: desaCompactArr,
    kecLow: kecLowArr,
    kabLow: kabLowArr,
    provLow: provLowArr,
    lat: Float64Array.from(latArr),
    lng: Float64Array.from(lngArr),
    zoom: Uint8Array.from(zoomArr),
    bpsCode: codeArr,
  };
}

function getOrSeedIndex(): IndexedBpsCatalog {
  if (!indexedCatalog) {
    indexedCatalog = buildIndexedCatalog(null);
  }
  return indexedCatalog;
}

export function getLoadedBpsVillageCount(): number {
  return getOrSeedIndex().count;
}

async function fetchFullBpsJson(): Promise<CompactBpsJson | null> {
  if (typeof window === 'undefined') {
    try {
      const fsMod = 'node:fs/promises';
      const pathMod = 'node:path';
      const fs = (await import(/* @vite-ignore */ fsMod)) as typeof import('node:fs/promises');
      const path = (await import(/* @vite-ignore */ pathMod)) as typeof import('node:path');
      const filePath = path.resolve(process.cwd(), 'public', 'data', 'bps-villages-id.json');
      const text = await fs.readFile(filePath, 'utf8');
      return JSON.parse(text) as CompactBpsJson;
    } catch {
      return null;
    }
  }

  // Electron Desktop (.exe) offline IPC path — avoids file:// fetch CORS restrictions
  try {
    const desktopBridge = (
      window as Window & {
        indopanetDesktop?: { readBundledAsset?: (relPath: string) => Promise<string | null> };
      }
    ).indopanetDesktop;
    if (desktopBridge?.readBundledAsset) {
      const rawText = await desktopBridge.readBundledAsset('data/bps-villages-id.json');
      if (rawText) {
        return JSON.parse(rawText) as CompactBpsJson;
      }
    }
  } catch {
    // Fall back to HTTP/relative fetch candidates below
  }

  const candidates = [
    new URL('data/bps-villages-id.json', window.location.href).href,
    './data/bps-villages-id.json',
    '/data/bps-villages-id.json',
  ];
  for (const url of candidates) {
    try {
      const resp = await fetch(url);
      if (resp.ok) {
        return (await resp.json()) as CompactBpsJson;
      }
    } catch {
      // try next candidate URL
    }
  }
  return null;
}

/**
 * Loads the complete 80,500+ Indonesian Desa/Kelurahan BPS catalog into memory once.
 * Safe to call multiple times; deduplicates concurrent requests.
 */
export async function preloadIndonesianBpsCatalog(): Promise<number> {
  if (indexedCatalog && indexedCatalog.count > 1000) {
    return indexedCatalog.count;
  }
  if (!catalogLoadPromise) {
    catalogLoadPromise = fetchFullBpsJson()
      .then((json) => {
        if (json && Array.isArray(json.v) && json.v.length > 0) {
          indexedCatalog = buildIndexedCatalog(json);
        }
        return getOrSeedIndex().count;
      })
      .catch(() => getOrSeedIndex().count);
  }
  return catalogLoadPromise;
}

function materializeIndexedEntry(cat: IndexedBpsCatalog, i: number): IndonesianRegionEntry {
  const desa = cat.desa[i];
  const kec = cat.kec[i];
  const kab = cat.kab[i];
  return {
    name: `${desa} / ${kec} / ${kab}`,
    desa,
    kecamatan: kec,
    kabupaten: kab,
    province: cat.prov[i],
    bpsCode: cat.bpsCode[i] || undefined,
    lat: cat.lat[i],
    lng: cat.lng[i],
    zoom: cat.zoom[i] || 15,
  };
}

/**
 * Scores a BPS entry with strict priority on Nama Desa/Kelurahan first,
 * followed by Kecamatan, then Kabupaten/Kota, then Province.
 * Returns -1 when the query does not match.
 */
export function scoreBpsRegionEntry(entry: IndonesianRegionEntry, rawQuery: string): number {
  const q = normalizeText(rawQuery);
  if (!q) return 1;
  const qCompact = toCompact(q);

  const desa = normalizeText(entry.desa);
  const desaCompact = toCompact(desa);
  const kec = normalizeText(entry.kecamatan);
  const kab = normalizeText(entry.kabupaten);
  const prov = normalizeText(entry.province);
  const full = normalizeText(entry.name);

  let score = 0;

  // 1. Primary priority: Nama Desa / Kelurahan (supports space-collapsed match e.g. "payabakong")
  if (desa === q || (qCompact.length >= 3 && desaCompact === qCompact)) score += 2000;
  else if (desa.startsWith(q) || (qCompact.length >= 3 && desaCompact.startsWith(qCompact))) score += 1500;
  else if (desa.split(/[\s\-()]+/).some((w) => w.startsWith(q))) score += 1200;
  else if (desa.includes(q) || (qCompact.length >= 3 && desaCompact.includes(qCompact))) score += 900;

  // 2. Secondary priority: Nama Kecamatan
  if (kec === q) score += 450;
  else if (kec.startsWith(q)) score += 350;
  else if (kec.includes(q)) score += 200;

  // 3. Tertiary: Nama Kabupaten / Kota
  if (kab === q) score += 150;
  else if (kab.startsWith(q)) score += 110;
  else if (kab.includes(q)) score += 80;

  // 4. Province or multi-token match across full hierarchy
  if (prov.includes(q)) score += 40;

  if (score === 0) {
    const tokens = q.split(/[\s/,]+/).filter(Boolean);
    if (tokens.length > 1) {
      const combined = `${full} ${prov}`;
      if (tokens.every((tok) => combined.includes(tok))) {
        score = tokens.some((tok) => desa.includes(tok)) ? 750 : 280;
      }
    }
  }

  return score > 0 ? score : -1;
}

export function filterIndonesianCities(query: string): IndonesianRegionEntry[] {
  const cat = getOrSeedIndex();
  const q = normalizeText(query);
  if (!q) {
    const out: IndonesianRegionEntry[] = [];
    const limit = Math.min(12, cat.count);
    for (let i = 0; i < limit; i++) out.push(materializeIndexedEntry(cat, i));
    return out;
  }

  const qCompact = toCompact(q);
  const useCompact = qCompact.length >= 3;
  const tokens = q.split(/[\s/,]+/).filter(Boolean);
  const hasMulti = tokens.length > 1;
  const checkTokens = (idx: number): number => {
    const combined = `${cat.desaLow[idx]} ${cat.kecLow[idx]} ${cat.kabLow[idx]} ${cat.provLow[idx]}`;
    for (let t = 0; t < tokens.length; t++) {
      if (!combined.includes(tokens[t])) return 0;
    }
    return cat.desaLow[idx].includes(tokens[0]) ? 750 : 280;
  };

  const TOP_K = 32;
  const top: Array<{ idx: number; score: number }> = [];
  let worstPos = 0;
  const n = cat.count;

  const isWorse = (aScore: number, aIdx: number, bScore: number, bIdx: number): boolean =>
    aScore !== bScore ? aScore < bScore : cat.desaLow[aIdx] > cat.desaLow[bIdx];

  const recomputeWorst = () => {
    let w = 0;
    for (let k = 1; k < top.length; k++) {
      if (isWorse(top[k].score, top[k].idx, top[w].score, top[w].idx)) {
        w = k;
      }
    }
    worstPos = w;
  };

  for (let i = 0; i < n; i++) {
    const dl = cat.desaLow[i];
    const dc = cat.desaCompact[i];
    const kl = cat.kecLow[i];
    const rl = cat.kabLow[i];
    const pl = cat.provLow[i];

    let score = 0;

    if (dl === q || (useCompact && dc === qCompact)) score += 2000;
    else if (dl.startsWith(q) || (useCompact && dc.startsWith(qCompact))) score += 1500;
    else if (dl.includes(` ${q}`) || dl.includes(`-${q}`)) score += 1200;
    else if (dl.includes(q) || (useCompact && dc.includes(qCompact))) score += 900;

    if (kl === q) score += 450;
    else if (kl.startsWith(q)) score += 350;
    else if (kl.includes(q)) score += 200;

    if (rl === q) score += 150;
    else if (rl.startsWith(q)) score += 110;
    else if (rl.includes(q)) score += 80;

    if (pl.includes(q)) score += 40;

    if (score === 0 && hasMulti) {
      score = checkTokens(i);
    }

    if (score > 0) {
      if (top.length < TOP_K) {
        top.push({ idx: i, score });
        if (top.length === TOP_K) recomputeWorst();
      } else if (!isWorse(score, i, top[worstPos].score, top[worstPos].idx)) {
        top[worstPos] = { idx: i, score };
        recomputeWorst();
      }
    }
  }

  top.sort((a, b) => b.score - a.score || cat.desa[a.idx].localeCompare(cat.desa[b.idx]));
  return top.slice(0, 15).map((m) => materializeIndexedEntry(cat, m.idx));
}

export interface NominatimRawRow {
  display_name: string;
  name?: string;
  lat: string;
  lon: string;
  type?: string;
  addresstype?: string;
  boundingbox?: [string, string, string, string]; // Nominatim raw: [south, north, west, east]
  address?: Record<string, string | undefined>;
}

/**
 * Parses an OpenStreetMap Nominatim result (`addressdetails=1`) into strict
 * "[Nama Desa/Kelurahan] / [Nama Kecamatan] / [Kabupaten/Kota]" format.
 */
export function parseNominatimRowToBpsEntry(
  row: NominatimRawRow,
  fallbackQuery = ''
): IndonesianRegionEntry | null {
  const lat = Number(row.lat);
  const lng = Number(row.lon);
  if (!isWithinIndonesiaBox(lat, lng)) return null;

  const addr = row.address ?? {};
  const countryCode = addr.country_code?.toLowerCase();
  if (countryCode && countryCode !== 'id') return null;
  if (addr.country && !/indonesia/i.test(addr.country)) return null;

  const parts = row.display_name
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const lowerDisplay = row.display_name.toLowerCase();
  const mentionsForeignCountry =
    /\b(singapore|singapura|malaysia|brunei|timor[\s-]leste|papua new guinea|australia|philippines)\b/i.test(
      lowerDisplay
    );
  if (mentionsForeignCountry && !/\bindonesia\b/i.test(lowerDisplay)) {
    return null;
  }
  if (!countryCode && !addr.country && parts.length === 1 && !/\bindonesia\b/i.test(lowerDisplay)) {
    return null;
  }

  const rawDesa =
    addr.village ||
    addr.suburb ||
    addr.quarter ||
    addr.neighbourhood ||
    addr.hamlet ||
    row.name ||
    parts[0] ||
    fallbackQuery;

  const rawKecamatan =
    addr.city_district ||
    addr.subdistrict ||
    addr.municipality ||
    addr.town ||
    parts[1] ||
    rawDesa;

  const rawKabupaten =
    addr.regency ||
    addr.county ||
    addr.city ||
    addr.state_district ||
    parts[2] ||
    addr.state ||
    'Indonesia';

  const desa = stripAdminPrefix(rawDesa) || rawDesa;
  const kecamatan = stripAdminPrefix(rawKecamatan) || desa;
  const kabupaten = stripAdminPrefix(rawKabupaten) || kecamatan;
  const province = stripAdminPrefix(addr.state || addr.region || 'Indonesia') || 'Indonesia';

  let bounds: [number, number, number, number] | undefined;
  let zoom = 15;

  if (Array.isArray(row.boundingbox) && row.boundingbox.length === 4) {
    const south = Number(row.boundingbox[0]);
    const north = Number(row.boundingbox[1]);
    const west = Number(row.boundingbox[2]);
    const east = Number(row.boundingbox[3]);
    if (
      Number.isFinite(south) &&
      Number.isFinite(north) &&
      Number.isFinite(west) &&
      Number.isFinite(east) &&
      south < north &&
      west < east
    ) {
      const latSpan = Math.abs(north - south);
      const lngSpan = Math.abs(east - west);
      // Keep strict village/kelurahan scale bounds ([southLat, westLng, northLat, eastLng])
      if (latSpan > 0.002 && latSpan < 0.25 && lngSpan > 0.002 && lngSpan < 0.25) {
        bounds = [south, west, north, east];
      }
      if (latSpan > 0.12) zoom = 12;
      else if (latSpan > 0.04) zoom = 13;
      else zoom = 15;
    }
  }

  const addrType = (row.addresstype || row.type || '').toLowerCase();
  if (addrType === 'village' || addrType === 'hamlet' || addrType === 'suburb' || addrType === 'quarter') {
    zoom = 15;
  }

  return {
    name: `${desa} / ${kecamatan} / ${kabupaten}`,
    desa,
    kecamatan,
    kabupaten,
    province,
    lat,
    lng,
    zoom,
    bounds,
  };
}

export async function searchIndonesianRegionsOnline(
  query: string
): Promise<IndonesianRegionEntry[]> {
  await preloadIndonesianBpsCatalog();
  const localMatches = filterIndonesianCities(query);
  const q = query.trim();
  if (q.length < 2) return localMatches;

  // If the 80,500+ official BPS villages database already matched richly, return immediately
  if (localMatches.length >= 6) {
    return localMatches;
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3500);
    let resp: Response;
    try {
      resp = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&countrycodes=id&limit=12&accept-language=id&q=${encodeURIComponent(q)}`,
        { signal: controller.signal, headers: { Accept: 'application/json' } }
      );
    } finally {
      clearTimeout(timeout);
    }
    if (!resp.ok) return localMatches;
    const rows = (await resp.json()) as NominatimRawRow[];
    const remote = rows
      .filter((r) => {
        const t = (r.addresstype || r.type || '').toLowerCase();
        // Prefer administrative settlements/villages; allow fallback only when local matches are sparse
        if (localMatches.length > 0 && (t === 'railway' || t === 'amenity' || t === 'shop')) {
          return false;
        }
        return true;
      })
      .map((r) => parseNominatimRowToBpsEntry(r, q))
      .filter((entry): entry is IndonesianRegionEntry => entry !== null);

    const merged: IndonesianRegionEntry[] = [...localMatches];
    for (const r of remote) {
      const sameName = merged.some(
        (m) =>
          normalizeText(m.desa) === normalizeText(r.desa) &&
          normalizeText(m.kecamatan) === normalizeText(r.kecamatan) &&
          normalizeText(m.kabupaten) === normalizeText(r.kabupaten)
      );
      const veryClose = merged.some((m) => Math.hypot(m.lat - r.lat, m.lng - r.lng) < 0.008);
      if (!sameName && !veryClose) {
        merged.push(r);
      }
    }

    return merged
      .map((entry) => ({ entry, score: Math.max(scoreBpsRegionEntry(entry, q), 10) }))
      .sort((a, b) => b.score - a.score || a.entry.desa.localeCompare(b.entry.desa))
      .map((x) => x.entry)
      .slice(0, 15);
  } catch {
    return localMatches;
  }
}

export function splitHighlightSegments(
  text: string,
  query: string
): Array<{ text: string; match: boolean }> {
  const q = query.trim();
  if (!q) return [{ text, match: false }];
  const lowerText = text.toLowerCase();
  const lowerQ = q.toLowerCase();
  const idx = lowerText.indexOf(lowerQ);
  if (idx === -1) return [{ text, match: false }];

  const segments: Array<{ text: string; match: boolean }> = [];
  if (idx > 0) segments.push({ text: text.slice(0, idx), match: false });
  segments.push({ text: text.slice(idx, idx + q.length), match: true });
  if (idx + q.length < text.length) {
    segments.push({ text: text.slice(idx + q.length), match: false });
  }
  return segments;
}
