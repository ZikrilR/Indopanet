import fs from 'node:fs';
import path from 'node:path';

const MODULE_META = [
  { num: 1, id: 'modul-1-beranda-berkas-navigasi', titles: [
    'Layar sambutan saat studio pertama kali dibuka',
    'Header terpadu satu baris & kanvas peta utama',
    'Menu Berkas lengkap untuk proyek & berkas lokal',
    'Submenu Proyek Baru & akses ke 15 jaringan demo',
    'Submenu Impor (.inp, GIS, titik pelanggan & zona)',
    'Submenu Ekspor (.inp, .dxf, .kml/.kmz, Excel & PDF)',
    'Menu Bantuan, Proyek Lokal, PWA, Donasi & Masukan',
    'Dialog Kolaborasi Cloud opsional (local-first default)',
    'Pemilih 15 Demo Simulasi Belajar siap pakai',
    'Status bar proyek aktif, ganti satuan & skenario',
  ]},
  { num: 2, id: 'modul-2-canvas-gis-vertex', titles: [
    'Kanvas Demo 15 hasil simulasi EPANET 2.2 WASM',
    'Deretan alat gambar node, pipa, katup & SR',
    'Pencarian wilayah Indonesia (BPS) di atas peta',
    'Pilihan 7 peta dasar (basemap) & over-zoom',
    'Mode Gelap & Dark Canvas otomatis',
    'Menu klik-kanan salin koordinat WGS84 (EPSG:4326)',
    'Alat gambar pipa aktif beserta panel parameter',
    'Indikator level zoom, elevasi DEM & satuan',
    'Alat Pilih Area (M) untuk seleksi banyak aset',
    'Tampilan responsif tablet dengan header 2 baris',
  ]},
  { num: 3, id: 'modul-3-asset-inspector', titles: [
    'Inspector Aset kosong dengan pintasan cepat',
    'Tabel Data untuk memilih aset langsung ke peta',
    'Inspector Sambungan (Junction) & hasil tekanan',
    'Inspector Pipa, material, debit & kecepatan',
    'Inspector Pompa, kurva & status operasi',
    'Inspector Katup (PRV/PSV/FCV/TCV) & setting',
    'Inspector Reservoir & tinggi tekan total',
    'Inspector Tangki (elevasi, diameter & level air)',
    'Inspector Titik Pelanggan (SR) terhubung pipa',
    'Panel Peta & Layer untuk mengatur simbologi',
  ]},
  { num: 4, id: 'modul-4-elevation-profile', titles: [
    'Pilih pipa di tabel untuk memeriksa profil',
    'Bagian KONEKSI & tombol Profil Ketinggian',
    'Panel Profil Ketinggian pipa P-TR terbuka',
    'Statistik panjang, elevasi min/maks & kelandaian',
    'Grafik kontur elevasi tanah sepanjang pipa',
    'Tooltip interaktif jarak, elevasi & koordinat UTM',
    'Tombol Sinkron DEM & Sinkron UTM di header panel',
    'Deteksi Titik Maks (potensi air-lock)',
    'Rekomendasi aksesoris (WO/AV) & info node ujung',
    'Tombol Pasang Node di jalur & tutup panel',
  ]},
  { num: 5, id: 'modul-5-data-operasional', titles: [
    'Dropdown 8 pilihan menu Data Operasional',
    'Editor Pola Waktu (Patterns) kebutuhan 24 jam',
    'Editor Kurva Karakteristik Pompa & Tangki',
    'Pustaka Pompa standar siap pakai ulang',
    'Pustaka Material & Pipa (PVC, HDPE, GI, DI)',
    'Kontrol Sederhana dalam mode visual',
    'Kontrol Sederhana dalam mode teks EPANET',
    'Editor Aturan logika IF–THEN–ELSE ([RULES])',
    'Atribut Kustom tambahan untuk node & pipa',
    'Simulasi pompa & tangki aktif mengikuti aturan',
  ]},
  { num: 6, id: 'modul-6-simulation-eps-report', titles: [
    'Modal 15 Demo Simulasi Belajar lintas zona UTM',
    'Pengaturan Simulasi: 14 sub-bagian Umum & Waktu',
    'Pengaturan Kebutuhan: pilihan model DDA / PDA',
    'Pengaturan Hidraulika: rumus headloss & konvergensi',
    'Pengaturan Energi, efisiensi pompa & tarif listrik',
    'Laporan Simulasi Tab 1: teks .rpt interaktif',
    'Laporan Simulasi Tab 2: Neraca Air IWA & NRW',
    'Laporan Simulasi Tab 3: DMA & rekomendasi sensor',
    'Laporan Simulasi Tab 4: Energi Pompa & biaya',
    'Laporan Simulasi Tab 5: Kualitas Air & konsentrasi',
  ]},
  { num: 7, id: 'modul-7-peta-dem-simbologi-utm', titles: [
    'Simbologi Node berdasarkan hasil & tema warna',
    'Simbologi Tautan pipa & legenda aktif di peta',
    'Heatmap & garis kontur IDW di atas kanvas',
    'Anotasi Label Peta bebas di koordinat nyata',
    'Filter kondisi Map Query (tekanan/kecepatan)',
    'Sinkron CRS tampilan & 17 zona UTM Indonesia',
    'Menu 7 basemap dengan over-zoom maxZoom: 24',
    'Pratinjau Layout Cetak Peta A3 Lanskap WYSIWYG',
    'Ganti orientasi kertas Potret & pengaturan kop',
    'Tombol cetak peta cepat & hasil peta siap lapor',
  ]},
  { num: 8, id: 'modul-8-bottom-analysis-scenarios', titles: [
    'Panel Bawah Tab Tabel Data Pipa & Saran Ø',
    'Tab Profil HGL (garis energi & elevasi tanah)',
    'Tab Grafik Waktu (Time-Series 24 jam EPS)',
    'Mode Distribusi Frekuensi pada Grafik Waktu',
    'Tab Aliran Pemadam (Fire Flow)',
    'Tab Kekritisan Katup (Valve Criticality)',
    'Tab Kalibrasi model vs data lapangan',
    'Tab Darurat AI (simulasi skenario gangguan)',
    'Tab Skenario topologi & kebutuhan air',
    'Tab RAB / BoQ & estimasi biaya pipa',
  ]},
  { num: 9, id: 'modul-9-left-review-collections-scripts', titles: [
    'Panel Kiri: Tinjauan Jaringan & audit topologi',
    'Rincian hasil Audit Teknis SPAM',
    'Pratinjau Skeletonisasi jaringan & konservasi demand',
    'Tab Koleksi, ringkasan zona DMA & bookmark',
    'Tab Skrip dengan editor JavaScript bawaan',
    'Memilih skrip contoh siap pakai',
    'Asisten Skrip Bahasa Natural di atas editor',
    'Output eksekusi skrip di Panel Bawah',
    'Modal Eksekusi Skrip layar penuh',
    'Rel aktivitas kiri saat panel ditutup rapi',
  ]},
  { num: 10, id: 'modul-10-gis-customer-georef', titles: [
    'Menu Impor data GIS, pelanggan, zona & georef',
    'Wizard Pembangunan Model GIS (4 langkah)',
    'Wizard Impor Titik Pelanggan (SR)',
    'Wizard Impor Poligon Zona / Blok DMA',
    'Alokasi otomatis titik pelanggan ke pipa',
    'Georeferensi koordinat .inp ke WGS84',
    'Mode kalibrasi 2-Titik Kontrol pada Georeferensi',
    'Kanvas Demo 15 dengan titik pelanggan terhubung',
    'Tabel Data Pelanggan (SR) pada Panel Bawah',
    'Tabel Ringkasan Zona DMA pada Panel Bawah',
  ]},
  { num: 11, id: 'modul-11-ai-agent-indopanet', titles: [
    'Tombol Indopanet AI Agent di bilah atas',
    'Laci AI Agent & indikator penyedia model aktif',
    'Kolom perintah & Maskot Indopanet (100 tips)',
    'Mengetik perintah analisis untuk jaringan aktif',
    'Status pemrosesan analisis jaringan oleh AI Agent',
    'Hasil jawaban nyata berdasarkan simulasi EPANET',
    'Tombol umpan balik 👍/👎 & Maskot 100 tips aktif',
    'Menulis pertanyaan lanjutan tanpa mengulang konteks',
    'AI Agent dalam Mode Gelap berdampingan dengan peta',
    'Kontrol bersihkan riwayat percakapan & tutup laci',
  ]},
];

const allSpecs = [];
const byModule = {};

for (const mod of MODULE_META) {
  const jsonPath = `.playwright-cli/captured-m${mod.num}.json`;
  const rows = JSON.parse(fs.readFileSync(jsonPath, 'utf8'));
  if (rows.length !== 10) {
    throw new Error(`Expected 10 slides for m${mod.num}, got ${rows.length}`);
  }
  byModule[mod.id] = rows.map((row, idx) => {
    const areaTitle = mod.titles[idx];
    const firstCallout = row.callouts[0];
    const caption = row.callouts.length === 1
      ? `${areaTitle}. ${firstCallout.description}`
      : `${areaTitle}. Sorotan mencakup ${row.callouts.map((c) => `${c.id}) ${c.label}`).join(', ')}.`;

    const spec = {
      slideId: row.slideId,
      src: row.src,
      naturalWidth: row.naturalWidth,
      naturalHeight: row.naturalHeight,
      alt: `${areaTitle} — Indopanet`,
      verified: true,
      callouts: row.callouts.map((c) => ({
        id: c.id,
        label: c.label,
        description: c.description,
        box: c.box,
        badgePosition: c.badgePosition,
        verified: true,
      })),
    };
    allSpecs.push(spec);

    return {
      id: row.slideId,
      stepBadge: `Langkah ${idx + 1}/10`,
      src: row.src,
      alt: spec.alt,
      naturalWidth: row.naturalWidth,
      naturalHeight: row.naturalHeight,
      screenArea: areaTitle,
      verified: true,
      caption,
      annotations: spec.callouts.map((c) => ({
        stepNum: c.id,
        id: c.id,
        xPct: c.box.left,
        yPct: c.box.top,
        wPct: c.box.width,
        hPct: c.box.height,
        box: c.box,
        label: c.label,
        description: c.description,
        badgePosition: c.badgePosition,
        verified: true,
      })),
    };
  });
}

// Write src/data/helpAnnotations.ts
const annFile = `import type {
  HelpAnnotatedScreenshotSpec,
  HelpCarouselSlide,
} from './helpIndopanetTypes';

/**
 * Spesifikasi koordinat kotak merah (0–100%) terukur langsung dari DOM
 * getBoundingClientRect() via playwright-cli pada seluruh 110 screenshot nyata
 * (11 modul × 10 slide unik).
 */
export const HELP_SCREENSHOT_ANNOTATIONS: readonly HelpAnnotatedScreenshotSpec[] = ${JSON.stringify(allSpecs, null, 2)};

export const HELP_SLIDE_ALIASES: Record<string, string> = {};

export const HELP_ANNOTATIONS_BY_SLIDE_ID: Readonly<Record<string, HelpAnnotatedScreenshotSpec>> = Object.fromEntries(
  HELP_SCREENSHOT_ANNOTATIONS.map((spec) => [spec.slideId, spec])
);

export const HELP_ANNOTATIONS_BY_SRC: Readonly<Record<string, HelpAnnotatedScreenshotSpec>> = Object.fromEntries(
  HELP_SCREENSHOT_ANNOTATIONS.map((spec) => [spec.src, spec])
);

export function resolveAnnotationSpecBySlideId(slideId: string): HelpAnnotatedScreenshotSpec | undefined {
  const direct = HELP_ANNOTATIONS_BY_SLIDE_ID[slideId];
  if (direct) return direct;
  const aliasTarget = HELP_SLIDE_ALIASES[slideId];
  if (aliasTarget) return HELP_ANNOTATIONS_BY_SLIDE_ID[aliasTarget];
  return undefined;
}

export function resolveSlideAnnotationSpec(
  slide: Pick<HelpCarouselSlide, 'id' | 'src' | 'alt' | 'naturalWidth' | 'naturalHeight' | 'annotations' | 'verified'>
): HelpAnnotatedScreenshotSpec {
  const byId = resolveAnnotationSpecBySlideId(slide.id);
  if (byId && byId.src === slide.src) {
    return {
      ...byId,
      slideId: slide.id,
      alt: slide.alt || byId.alt,
    };
  }
  const bySrc = HELP_ANNOTATIONS_BY_SRC[slide.src];
  if (bySrc) {
    return {
      ...bySrc,
      slideId: slide.id,
      alt: slide.alt || bySrc.alt,
    };
  }
  return {
    slideId: slide.id,
    src: slide.src,
    naturalWidth: slide.naturalWidth ?? 1280,
    naturalHeight: slide.naturalHeight ?? 720,
    alt: slide.alt,
    verified: Boolean(slide.verified),
    callouts: slide.annotations.map((ann) => ({
      id: ann.id ?? ann.stepNum,
      label: ann.label,
      description: ann.description ?? ann.label,
      box: ann.box ?? {
        top: ann.yPct,
        left: ann.xPct,
        width: ann.wPct,
        height: ann.hPct,
      },
      badgePosition: ann.badgePosition ?? 'top-left',
      arrowFrom: ann.arrowFrom,
      verified: Boolean(ann.verified),
    })),
  };
}
`;
fs.writeFileSync('src/data/helpAnnotations.ts', annFile, 'utf8');

// Write src/data/help/helpCarousels.generated.ts
const carouselFile = `import type { HelpCarouselSlide } from '../helpIndopanetTypes';

/**
 * 110 slide carousel unik (10 screenshot nyata per modul × 11 modul)
 * dengan koordinat kotak merah terukur langsung dari DOM aplikasi.
 */
export const HELP_CAROUSELS_BY_MODULE: Readonly<Record<string, HelpCarouselSlide[]>> = ${JSON.stringify(byModule, null, 2)};
`;
fs.writeFileSync('src/data/help/helpCarousels.generated.ts', carouselFile, 'utf8');

console.log(`Generated helpAnnotations.ts (${allSpecs.length} specs) and helpCarousels.generated.ts (${Object.keys(byModule).length} modules × 10 slides)`);
