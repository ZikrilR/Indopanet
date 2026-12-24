import type {
  HelpAnnotatedScreenshotSpec,
  HelpCarouselSlide,
} from './helpIndopanetTypes';

/**
 * Spesifikasi koordinat kotak merah (0–100%) terukur langsung dari DOM
 * getBoundingClientRect() via playwright-cli pada seluruh 110 screenshot nyata
 * (11 modul × 10 slide unik).
 */
export const HELP_SCREENSHOT_ANNOTATIONS: readonly HelpAnnotatedScreenshotSpec[] = [
  {
    "slideId": "m1-s01",
    "src": "./assets/help/modul-1-beranda-berkas-navigasi/01-layar-sambutan.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Layar sambutan saat studio pertama kali dibuka — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Dialog Sambutan Indopanet",
        "description": "Pintu awal untuk membuat proyek baru, membuka berkas .inp, draf lokal, atau impor GIS.",
        "box": {
          "top": 25.51,
          "left": 19.18,
          "width": 61.64,
          "height": 48.98
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m1-s02",
    "src": "./assets/help/modul-1-beranda-berkas-navigasi/02-header-terpadu.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Header terpadu satu baris & kanvas peta utama — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Bilah Utama Terpadu",
        "description": "Satu baris di layar desktop lebar berisi Menu Berkas, alat cepat, Demo, Simulasikan, AI Agent, dan Cloud.",
        "box": {
          "top": 0,
          "left": 0,
          "width": 100,
          "height": 6.46
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Kanvas Peta GIS",
        "description": "Area utama menggambar dan memantau jaringan distribusi air minum langsung di atas peta nyata.",
        "box": {
          "top": 6.73,
          "left": 4.1,
          "width": 70.23,
          "height": 88.76
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m1-s03",
    "src": "./assets/help/modul-1-beranda-berkas-navigasi/03-menu-berkas.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Menu Berkas lengkap untuk proyek & berkas lokal — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Menu Berkas",
        "description": "Akses cepat proyek Baru, Proyek Lokal, Impor, Ekspor, Cetak Peta, dan berkas terbaru.",
        "box": {
          "top": 5.69,
          "left": 11.44,
          "width": 18.83,
          "height": 37.51
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m1-s04",
    "src": "./assets/help/modul-1-beranda-berkas-navigasi/04-submenu-baru.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Submenu Proyek Baru & akses ke 15 jaringan demo — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pilihan Proyek Baru",
        "description": "Buat kanvas kosong baru atau buka salah satu dari 15 jaringan Demo siap simulasi.",
        "box": {
          "top": 6.66,
          "left": 29.34,
          "width": 17.41,
          "height": 14.32
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m1-s05",
    "src": "./assets/help/modul-1-beranda-berkas-navigasi/05-submenu-impor.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Submenu Impor (.inp, GIS, titik pelanggan & zona) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Menu Impor Data",
        "description": "Muat file EPANET (.inp), proyek Indopanet (.idpnet.json / .indopanet), GIS Model Builder, titik pelanggan, atau zona DMA.",
        "box": {
          "top": 28.61,
          "left": 29.34,
          "width": 17.41,
          "height": 20.42
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m1-s06",
    "src": "./assets/help/modul-1-beranda-berkas-navigasi/06-submenu-ekspor.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Submenu Ekspor (.inp, .dxf, .kml/.kmz, Excel & PDF) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Menu Ekspor Lengkap",
        "description": "Unduh hasil dalam format .inp, .dxf, .kml, .kmz, GeoJSON, Shapefile, Workbook Excel (.xlsx), maupun Laporan PDF.",
        "box": {
          "top": 32.5,
          "left": 29.34,
          "width": 18.66,
          "height": 47.22
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m1-s07",
    "src": "./assets/help/modul-1-beranda-berkas-navigasi/07-menu-bantuan-proyek.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Menu Bantuan, Proyek Lokal, PWA, Donasi & Masukan — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tombol Menu & Bantuan",
        "description": "Membuka akses Proyek Lokal, panduan help.indopanet, instalasi PWA, Donasi, dan kirim masukan.",
        "box": {
          "top": 0.83,
          "left": 96.68,
          "width": 2.89,
          "height": 4.59
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m1-s08",
    "src": "./assets/help/modul-1-beranda-berkas-navigasi/08-kolaborasi-cloud.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Dialog Kolaborasi Cloud opsional (local-first default) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Modal Kolaborasi Cloud",
        "description": "Fitur opsional untuk berbagi proyek bersama tim; penyimpanan lokal (local-first) tetap aktif secara bawaan.",
        "box": {
          "top": 29.37,
          "left": 23.4,
          "width": 53.2,
          "height": 41.26
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m1-s09",
    "src": "./assets/help/modul-1-beranda-berkas-navigasi/09-pilih-demo-belajar.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Pemilih 15 Demo Simulasi Belajar siap pakai — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Daftar 15 Jaringan Demo",
        "description": "Pilih kasus gravitasi, pompa, katup, kualitas air, hingga SPAM multi-zona siap pakai.",
        "box": {
          "top": 20.32,
          "left": 25.04,
          "width": 49.92,
          "height": 6.25
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 2,
        "label": "Muat & Jalankan Simulasi",
        "description": "Langsung membuka jaringan di atas peta dan menjalankan perhitungan EPANET 2.2 WASM.",
        "box": {
          "top": 88.98,
          "left": 61.53,
          "width": 13.43,
          "height": 5.15
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m1-s10",
    "src": "./assets/help/modul-1-beranda-berkas-navigasi/10-statusbar-proyek-aktif.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Status bar proyek aktif, ganti satuan & skenario — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Ringkasan Jumlah Aset",
        "description": "Menampilkan total node dan link aktif pada proyek yang sedang dibuka.",
        "box": {
          "top": 95.9,
          "left": 0,
          "width": 10.04,
          "height": 4.1
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Ganti Satuan Cepat",
        "description": "Klik untuk beralih satuan tampilan metrik/imperial langsung tanpa membuka pengaturan.",
        "box": {
          "top": 95.9,
          "left": 15.12,
          "width": 5.62,
          "height": 4.1
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 3,
        "label": "Skenario Kebutuhan Aktif",
        "description": "Pintasan menuju pengelolaan skenario demand dan perbandingan kondisi operasi.",
        "box": {
          "top": 95.9,
          "left": 33.48,
          "width": 11.25,
          "height": 4.1
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m2-s01",
    "src": "./assets/help/modul-2-canvas-gis-vertex/01-kanvas-demo15-hasil.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Kanvas Demo 15 hasil simulasi EPANET 2.2 WASM — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Kanvas Jaringan Hasil Simulasi",
        "description": "Demo 15 (SPAM Terpadu Multi-Zona) tampil dengan warna tekanan node dan pipa hasil simulasi nyata.",
        "box": {
          "top": 6.73,
          "left": 4.1,
          "width": 70.23,
          "height": 88.76
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 2,
        "label": "Statistik Aset Aktif",
        "description": "Menunjukkan 12 node dan 12 link yang sedang aktif pada kanvas GIS.",
        "box": {
          "top": 95.9,
          "left": 0,
          "width": 11.13,
          "height": 4.1
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m2-s02",
    "src": "./assets/help/modul-2-canvas-gis-vertex/02-alat-gambar-peta.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Deretan alat gambar node, pipa, katup & SR — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Alat Pilih (1)",
        "description": "Gunakan untuk memilih node/pipa atau memindahkan posisi simpul di peta.",
        "box": {
          "top": 9.09,
          "left": 11.6,
          "width": 3.2,
          "height": 5.15
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 2,
        "label": "Tambah Junction (2)",
        "description": "Klik di peta untuk menaruh titik sambungan atau kebutuhan air pelanggan.",
        "box": {
          "top": 9.09,
          "left": 19.57,
          "width": 3.2,
          "height": 5.15
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 3,
        "label": "Gambar Pipa (5)",
        "description": "Hubungkan dua simpul dengan pipa lurus maupun berbelok mengikuti jalan.",
        "box": {
          "top": 9.09,
          "left": 27.54,
          "width": 3.2,
          "height": 5.15
        },
        "badgePosition": "bottom-right",
        "verified": true
      },
      {
        "id": 4,
        "label": "Titik Pelanggan (8)",
        "description": "Tambahkan sambungan rumah (SR) yang terhubung ke jaringan distribusi.",
        "box": {
          "top": 9.09,
          "left": 35.51,
          "width": 3.2,
          "height": 5.15
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m2-s03",
    "src": "./assets/help/modul-2-canvas-gis-vertex/03-cari-wilayah-bps.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Pencarian wilayah Indonesia (BPS) di atas peta — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Kolom Cari Wilayah",
        "description": "Ketik nama kota, kecamatan, atau desa di Indonesia untuk berpindah lokasi peta.",
        "box": {
          "top": 10.21,
          "left": 41.6,
          "width": 23.2,
          "height": 2.92
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 2,
        "label": "Hasil Wilayah BPS",
        "description": "Pilih salah satu hasil untuk langsung memusatkan peta ke lokasi tersebut.",
        "box": {
          "top": 15.07,
          "left": 41.53,
          "width": 25.69,
          "height": 40.7
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m2-s04",
    "src": "./assets/help/modul-2-canvas-gis-vertex/04-pilihan-basemap.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Pilihan 7 peta dasar (basemap) & over-zoom — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pilihan 7 Peta Dasar",
        "description": "Ganti latar antara Monochrome, Satelit, OpenStreetMap, Topo, dan Dark Canvas (over-zoom hingga 24).",
        "box": {
          "top": 55.62,
          "left": 5.04,
          "width": 16.95,
          "height": 29.87
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m2-s05",
    "src": "./assets/help/modul-2-canvas-gis-vertex/05-dark-canvas.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Mode Gelap & Dark Canvas otomatis — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tombol Tema Gelap/Terang",
        "description": "Mengaktifkan mode gelap sekaligus mengganti peta ke Dark Canvas agar warna pipa tetap kontras.",
        "box": {
          "top": 0.97,
          "left": 94.49,
          "width": 2.74,
          "height": 4.31
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Tampilan Dark Canvas",
        "description": "Nyaman digunakan untuk pemeriksaan jaringan jangka panjang tanpa silau.",
        "box": {
          "top": 6.73,
          "left": 4.1,
          "width": 70.23,
          "height": 88.76
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m2-s06",
    "src": "./assets/help/modul-2-canvas-gis-vertex/06-salin-koordinat-wgs84.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Menu klik-kanan salin koordinat WGS84 (EPSG:4326) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Menu Koordinat WGS84",
        "description": "Klik kanan area peta untuk menyalin titik lintang-bujur EPSG:4326 format Lat, Lng atau GeoJSON.",
        "box": {
          "top": 37.98,
          "left": 19.65,
          "width": 20.08,
          "height": 18.57
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m2-s07",
    "src": "./assets/help/modul-2-canvas-gis-vertex/07-mode-gambar-pipa.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Alat gambar pipa aktif beserta panel parameter — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Panel Gambar Pipa Aktif",
        "description": "Atur diameter dan kekasaran awal sebelum mengklik titik mulai dan titik akhir pipa.",
        "box": {
          "top": 14.51,
          "left": 26.25,
          "width": 25.94,
          "height": 5.98
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Petunjuk Interaktif",
        "description": "Panduan singkat langkah berikutnya tampil di bawah kanvas selama alat gambar aktif.",
        "box": {
          "top": 78.45,
          "left": 21.49,
          "width": 35.46,
          "height": 7.04
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m2-s08",
    "src": "./assets/help/modul-2-canvas-gis-vertex/08-zoom-elevasi-dem.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Indikator level zoom, elevasi DEM & satuan — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Indikator Level Zoom",
        "description": "Menunjukkan skala zoom peta saat ini untuk memudahkan pengaturan detail jaringan.",
        "box": {
          "top": 78.33,
          "left": 70.04,
          "width": 3.28,
          "height": 3.27
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Satuan Elevasi & Panjang",
        "description": "Klik untuk menukar pembacaan meter (m) atau kaki (ft) pada indikator kursor DEM.",
        "box": {
          "top": 87.29,
          "left": 55.35,
          "width": 2.27,
          "height": 3.62
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m2-s09",
    "src": "./assets/help/modul-2-canvas-gis-vertex/09-pilih-area-massal.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Alat Pilih Area (M) untuk seleksi banyak aset — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Alat Pilih Area (M)",
        "description": "Tarik kotak di atas kanvas untuk memilih banyak node dan pipa sekaligus untuk pengeditan massal.",
        "box": {
          "top": 9.09,
          "left": 14.26,
          "width": 3.2,
          "height": 5.15
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m2-s10",
    "src": "./assets/help/modul-2-canvas-gis-vertex/10-tata-letak-tablet-responsif.png",
    "naturalWidth": 768,
    "naturalHeight": 432,
    "alt": "Tampilan responsif tablet dengan header 2 baris — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Header 2 Baris Simetris",
        "description": "Pada layar tablet/ponsel, bilah atas otomatis dirapikan jadi dua baris seimbang agar semua tombol mudah disentuh.",
        "box": {
          "top": 0,
          "left": 0,
          "width": 100,
          "height": 19.56
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Kanvas Tanpa Overflow",
        "description": "Area peta dan panel menyesuaikan ukuran layar tanpa terpotong ke samping.",
        "box": {
          "top": 18.86,
          "left": 5.38,
          "width": 94.62,
          "height": 65.75
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m3-s01",
    "src": "./assets/help/modul-3-asset-inspector/01-inspector-kosong.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Inspector Aset kosong dengan pintasan cepat — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pintasan Inspector Kosong",
        "description": "Saat belum ada aset dipilih, tampil tombol cepat untuk mulai menggambar atau memilih objek.",
        "box": {
          "top": 13.82,
          "left": 75.35,
          "width": 23.36,
          "height": 86.18
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m3-s02",
    "src": "./assets/help/modul-3-asset-inspector/02-tabel-pilih-aset.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tabel Data untuk memilih aset langsung ke peta — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tabel Data Aset",
        "description": "Klik baris mana saja di tabel untuk langsung menyorot aset di peta dan membukanya di Inspector kanan.",
        "box": {
          "top": 67.24,
          "left": 5.12,
          "width": 70.07,
          "height": 32.76
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m3-s03",
    "src": "./assets/help/modul-3-asset-inspector/03-inspector-junction.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Inspector Sambungan (Junction) & hasil tekanan — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Inspector Atribut Junction",
        "description": "Menampilkan Elevasi, Kebutuhan Dasar, serta hasil Tekanan dan HGL setelah simulasi.",
        "box": {
          "top": 6.59,
          "left": 74.18,
          "width": 25.7,
          "height": 89.04
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m3-s04",
    "src": "./assets/help/modul-3-asset-inspector/04-inspector-pipa.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Inspector Pipa, material, debit & kecepatan — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Inspector Atribut Pipa",
        "description": "Ubah diameter, panjang, atau kekasaran C dan pantau debit, kecepatan, serta headloss.",
        "box": {
          "top": 6.59,
          "left": 74.18,
          "width": 25.7,
          "height": 89.04
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m3-s05",
    "src": "./assets/help/modul-3-asset-inspector/05-inspector-pompa.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Inspector Pompa, kurva & status operasi — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Inspector Pompa",
        "description": "Lihat kurva pompa, daya, status hidup/mati, serta hasil aliran dan head pompa.",
        "box": {
          "top": 6.59,
          "left": 74.18,
          "width": 25.7,
          "height": 89.04
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m3-s06",
    "src": "./assets/help/modul-3-asset-inspector/06-inspector-katup.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Inspector Katup (PRV/PSV/FCV/TCV) & setting — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Inspector Katup",
        "description": "Atur tipe katup (PRV/PSV/FCV/TCV/PBV), diameter, dan nilai setting tekanan atau debit.",
        "box": {
          "top": 6.59,
          "left": 74.18,
          "width": 25.7,
          "height": 89.04
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m3-s07",
    "src": "./assets/help/modul-3-asset-inspector/07-inspector-reservoir.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Inspector Reservoir & tinggi tekan total — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Inspector Reservoir",
        "description": "Menyimpan tinggi tekan total (Total Head), koordinat geografis, dan pola head jika ada.",
        "box": {
          "top": 6.59,
          "left": 74.18,
          "width": 25.7,
          "height": 89.04
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m3-s08",
    "src": "./assets/help/modul-3-asset-inspector/08-inspector-tangki.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Inspector Tangki (elevasi, diameter & level air) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Inspector Tangki",
        "description": "Mengatur elevasi dasar, diameter, serta level awal, minimum, dan maksimum air.",
        "box": {
          "top": 6.59,
          "left": 74.18,
          "width": 25.7,
          "height": 89.04
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m3-s09",
    "src": "./assets/help/modul-3-asset-inspector/09-inspector-pelanggan.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Inspector Titik Pelanggan (SR) terhubung pipa — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Inspector Titik Pelanggan (SR)",
        "description": "Kelola sambungan rumah, hubungan pipa/node terdekat, dan beban kebutuhan pelanggan.",
        "box": {
          "top": 6.59,
          "left": 74.18,
          "width": 25.7,
          "height": 89.04
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m3-s10",
    "src": "./assets/help/modul-3-asset-inspector/10-panel-kanan-peta-layer.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Panel Peta & Layer untuk mengatur simbologi — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Peta & Layer",
        "description": "Beralih ke pengaturan tampilan peta, simbologi warna node/pipa, serta elevasi DEM.",
        "box": {
          "top": 7.84,
          "left": 0.59,
          "width": 3.2,
          "height": 5.15
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 2,
        "label": "Panel Simbologi & Layer",
        "description": "Memudahkan penyesuaian tema warna hasil simulasi pada jaringan aktif.",
        "box": {
          "top": 6.59,
          "left": 4.03,
          "width": 23.2,
          "height": 89.04
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m4-s01",
    "src": "./assets/help/modul-4-elevation-profile/01-pilih-pipa-perbukitan.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Pilih pipa di tabel untuk memeriksa profil — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Inspector Pipa Terpilih",
        "description": "Buka bagian KONEKSI pada Inspector untuk mengakses tombol Profil Elevasi pipa.",
        "box": {
          "top": 6.59,
          "left": 74.18,
          "width": 25.7,
          "height": 89.04
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m4-s02",
    "src": "./assets/help/modul-4-elevation-profile/02-buka-profil-dari-inspector.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Bagian KONEKSI & tombol Profil Ketinggian — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Elevasi Hulu & Hilir Pipa",
        "description": "Memperlihatkan perbandingan ketinggian simpul awal dan simpul akhir.",
        "box": {
          "top": 37.02,
          "left": 75.35,
          "width": 23.36,
          "height": 12
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Tombol Profil Elevasi",
        "description": "Klik untuk membuka grafik kontur elevasi di sepanjang jalur pipa.",
        "box": {
          "top": 44.01,
          "left": 86.92,
          "width": 11.09,
          "height": 3.76
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m4-s03",
    "src": "./assets/help/modul-4-elevation-profile/03-panel-profil-elevasi.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Panel Profil Ketinggian pipa P-TR terbuka — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Panel Profil Ketinggian Pipa",
        "description": "Menampilkan grafik elevasi tanah sepanjang jalur pipa dari node hulu hingga hilir.",
        "box": {
          "top": 35.12,
          "left": 8.87,
          "width": 60.7,
          "height": 51.48
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m4-s04",
    "src": "./assets/help/modul-4-elevation-profile/04-ringkasan-statistik-elevasi.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Statistik panjang, elevasi min/maks & kelandaian — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Statistik Profil Pipa",
        "description": "Mencakup panjang jalur, elevasi min/maks, serta beda tinggi untuk mendeteksi potensi air-lock.",
        "box": {
          "top": 44.38,
          "left": 8.95,
          "width": 60.54,
          "height": 7.68
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m4-s05",
    "src": "./assets/help/modul-4-elevation-profile/05-grafik-kontur-svg.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Grafik kontur elevasi tanah sepanjang pipa — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Grafik Profil Ketinggian",
        "description": "Arahkan kursor di sepanjang garis profil untuk membaca jarak dan elevasi tanah tiap titik.",
        "box": {
          "top": 53.03,
          "left": 9.88,
          "width": 58.67,
          "height": 22.92
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m4-s06",
    "src": "./assets/help/modul-4-elevation-profile/06-tooltip-jarak-elevasi.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tooltip interaktif jarak, elevasi & koordinat UTM — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pembacaan Titik Interaktif",
        "description": "Posisi kursor menampilkan estimasi stasiun jarak dan ketinggian permukaan lokal.",
        "box": {
          "top": 53.03,
          "left": 9.88,
          "width": 58.67,
          "height": 22.92
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Tooltip Elevasi",
        "description": "Informasi presisi stasiun (m) dan elevasi (m) di titik yang sedang disorot.",
        "box": {
          "top": 53.03,
          "left": 39.47,
          "width": 18.67,
          "height": 8.85
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m4-s07",
    "src": "./assets/help/modul-4-elevation-profile/07-sinkron-dem-utm.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tombol Sinkron DEM & Sinkron UTM di header panel — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Sinkron Elevasi DEM",
        "description": "Ambil ulang data ketinggian titik jalur pipa dari sumber elevasi DEM aktif.",
        "box": {
          "top": 39.84,
          "left": 10.04,
          "width": 14.14,
          "height": 3.85
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Sinkron UTM / Panjang",
        "description": "Menyesuaikan koordinat & panjang pipa berdasarkan zona proyeksi UTM Indonesia.",
        "box": {
          "top": 39.7,
          "left": 23.95,
          "width": 10.23,
          "height": 4.13
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m4-s08",
    "src": "./assets/help/modul-4-elevation-profile/08-deteksi-titik-maks-airlock.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Deteksi Titik Maks (potensi air-lock) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Titik Puncak / Air-Lock",
        "description": "Arahkan penanda ke titik elevasi tertinggi untuk merencanakan lokasi air valve.",
        "box": {
          "top": 39.84,
          "left": 33.95,
          "width": 13.59,
          "height": 3.85
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m4-s09",
    "src": "./assets/help/modul-4-elevation-profile/09-perlengkapan-dan-footer.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Rekomendasi aksesoris (WO/AV) & info node ujung — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Rekomendasi Perlengkapan Pipa",
        "description": "Ringkasan lokasi potensial Air Valve, Washout, dan PRV sepanjang jalur.",
        "box": {
          "top": 75.25,
          "left": 9.88,
          "width": 58.67,
          "height": 4.59
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Info Node Hulu & Hilir",
        "description": "Menampilkan ID dan elevasi titik awal serta akhir pipa secara bersebelahan.",
        "box": {
          "top": 79.14,
          "left": 9.88,
          "width": 58.67,
          "height": 6.21
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m4-s10",
    "src": "./assets/help/modul-4-elevation-profile/10-pasang-node-dan-tutup.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tombol Pasang Node di jalur & tutup panel — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pasang Node di Jalur",
        "description": "Aktifkan mode penempatan simpul baru tepat pada koordinat elevasi kritis.",
        "box": {
          "top": 39.84,
          "left": 47.31,
          "width": 8.59,
          "height": 3.85
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Tutup Panel Profil",
        "description": "Kembali ke tampilan penuh peta jaringan GIS.",
        "box": {
          "top": 39.75,
          "left": 55.67,
          "width": 2.57,
          "height": 4.03
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m5-s01",
    "src": "./assets/help/modul-5-data-operasional/01-menu-data-operasional.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Dropdown 8 pilihan menu Data Operasional — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Ikon Data Operasional",
        "description": "Buka menu Pola Waktu, Kurva, Pustaka Pompa/Pipa, Kontrol, Aturan, Atribut Kustom, dan Georeferensi.",
        "box": {
          "top": 0.83,
          "left": 24.57,
          "width": 4.45,
          "height": 4.59
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "8 Pilihan Data Operasional",
        "description": "Pilih jenis data operasional yang ingin diedit tanpa harus mencari di dalam pengaturan lain.",
        "box": {
          "top": 5.28,
          "left": 24.57,
          "width": 18.2,
          "height": 34.45
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m5-s02",
    "src": "./assets/help/modul-5-data-operasional/02-pola-kebutuhan-24jam.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Editor Pola Waktu (Patterns) kebutuhan 24 jam — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Editor Pola Waktu 24 Jam",
        "description": "Atur pengali kebutuhan air per jam untuk simulasi periode panjang (EPS).",
        "box": {
          "top": 24.93,
          "left": 14.65,
          "width": 70.7,
          "height": 50.14
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m5-s03",
    "src": "./assets/help/modul-5-data-operasional/03-kurva-pompa-dan-tangki.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Editor Kurva Karakteristik Pompa & Tangki — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Editor Kurva Karakteristik",
        "description": "Lihat grafik dan tabel titik Debit–Head pompa, efisiensi, rugi katup, serta volume tangki.",
        "box": {
          "top": 28.12,
          "left": 14.65,
          "width": 70.7,
          "height": 43.76
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m5-s04",
    "src": "./assets/help/modul-5-data-operasional/04-pustaka-pompa.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Pustaka Pompa standar siap pakai ulang — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pustaka Pompa Siap Pakai",
        "description": "Kelola spesifikasi dan kurva pompa standar yang bisa dipakai berulang di proyek lain.",
        "box": {
          "top": 27.29,
          "left": 14.65,
          "width": 70.7,
          "height": 45.42
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m5-s05",
    "src": "./assets/help/modul-5-data-operasional/05-pustaka-pipa.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Pustaka Material & Pipa (PVC, HDPE, GI, DI) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pustaka Material & Pipa",
        "description": "Daftar standar material pipa (PVC, HDPE, GI, Ductile Iron) beserta koefisien kekasaran.",
        "box": {
          "top": 4.65,
          "left": 14.65,
          "width": 70.7,
          "height": 90.7
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m5-s06",
    "src": "./assets/help/modul-5-data-operasional/06-kontrol-sederhana-visual.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Kontrol Sederhana dalam mode visual — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Kontrol Sederhana (Mode Visual)",
        "description": "Atur kondisi buka/tutup pompa atau katup berdasarkan level tangki, tekanan, atau jam operasi.",
        "box": {
          "top": 20.53,
          "left": 14.65,
          "width": 70.7,
          "height": 58.93
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m5-s07",
    "src": "./assets/help/modul-5-data-operasional/07-kontrol-sederhana-teks.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Kontrol Sederhana dalam mode teks EPANET — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Kontrol Sederhana (Mode Teks)",
        "description": "Format asli EPANET untuk penyuntingan atau penyalinan aturan secara massal.",
        "box": {
          "top": 28.1,
          "left": 14.65,
          "width": 70.7,
          "height": 43.8
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m5-s08",
    "src": "./assets/help/modul-5-data-operasional/08-aturan-logika-rules.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Editor Aturan logika IF–THEN–ELSE ([RULES]) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Editor Aturan ([RULES])",
        "description": "Susun skenario operasi otomatis IF–THEN–ELSE dengan banyak syarat sekaligus.",
        "box": {
          "top": 24.54,
          "left": 14.65,
          "width": 70.7,
          "height": 50.92
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m5-s09",
    "src": "./assets/help/modul-5-data-operasional/09-atribut-kustom-aset.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Atribut Kustom tambahan untuk node & pipa — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Atribut Kustom Aset",
        "description": "Tambahkan kolom informasi internal (nomor aset, tahun pasang, lokasi RW) pada node/pipa.",
        "box": {
          "top": 32.29,
          "left": 14.65,
          "width": 70.7,
          "height": 35.42
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m5-s10",
    "src": "./assets/help/modul-5-data-operasional/10-hasil-kontrol-simulasi-eps.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Simulasi pompa & tangki aktif mengikuti aturan — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Hasil Kontrol Pompa & Tangki",
        "description": "Demo 06 menunjukkan respons level tangki dan aliran pompa terhadap pola serta kontrol otomatis.",
        "box": {
          "top": 6.73,
          "left": 4.1,
          "width": 70.23,
          "height": 88.76
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 2,
        "label": "Status Jaringan Demo 06",
        "description": "Seluruh aturan operasional otomatis dihitung langsung oleh mesin EPANET 2.2 WASM.",
        "box": {
          "top": 95.9,
          "left": 0,
          "width": 10.04,
          "height": 4.1
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-s01",
    "src": "./assets/help/modul-6-simulation-eps-report/01-modal-15-demo-simulasi.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Modal 15 Demo Simulasi Belajar lintas zona UTM — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pilihan 15 Jaringan Demo",
        "description": "Pilih kasus gravitasi, pompa, katup, kualitas air, hingga SPAM multi-zona (17 zona UTM Indonesia).",
        "box": {
          "top": 21.53,
          "left": 25.04,
          "width": 49.92,
          "height": 6.26
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 2,
        "label": "Muat & Simulasikan",
        "description": "Buka jaringan contoh ke kanvas dan langsung hitung dengan EPANET 2.2 WASM.",
        "box": {
          "top": 87.77,
          "left": 61.53,
          "width": 13.43,
          "height": 5.14
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-s02",
    "src": "./assets/help/modul-6-simulation-eps-report/02-pengaturan-umum-waktu.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Pengaturan Simulasi: 14 sub-bagian Umum & Waktu — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "14 Sub-Bagian Pengaturan",
        "description": "Navigasi cepat antara Umum, Waktu, Kebutuhan (DDA/PDA), Hidraulika, Kualitas Air, dan Energi.",
        "box": {
          "top": 12.15,
          "left": 20.82,
          "width": 15.7,
          "height": 75.42
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 2,
        "label": "Parameter Simulasi",
        "description": "Atur satuan debit (LPS/GPM), rumus headloss, dan durasi simulasi EPS 24–48 jam.",
        "box": {
          "top": 12.15,
          "left": 35.82,
          "width": 43.36,
          "height": 75.42
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-s03",
    "src": "./assets/help/modul-6-simulation-eps-report/03-pengaturan-kebutuhan-dda-pda.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Pengaturan Kebutuhan: pilihan model DDA / PDA — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Model Kebutuhan DDA / PDA",
        "description": "Pilih Demand Driven (DDA) atau Pressure Driven (PDA) beserta ambang tekanan layanan.",
        "box": {
          "top": 12.15,
          "left": 35.82,
          "width": 43.36,
          "height": 75.42
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-s04",
    "src": "./assets/help/modul-6-simulation-eps-report/04-pengaturan-hidraulika.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Pengaturan Hidraulika: rumus headloss & konvergensi — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Opsi Hidraulika & Headloss",
        "description": "Konfigurasi rumus Hazen-Williams, Darcy-Weisbach, atau Chezy-Manning serta batas konvergensi.",
        "box": {
          "top": 12.15,
          "left": 35.82,
          "width": 43.36,
          "height": 75.42
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-s05",
    "src": "./assets/help/modul-6-simulation-eps-report/05-pengaturan-energi-tarif.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Pengaturan Energi, efisiensi pompa & tarif listrik — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Parameter Energi & Tarif Pompa",
        "description": "Atur efisiensi pompa bawaan, tarif listrik (Rp/kWh), dan biaya daya untuk laporan energi.",
        "box": {
          "top": 12.15,
          "left": 35.82,
          "width": 43.36,
          "height": 75.42
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-s06",
    "src": "./assets/help/modul-6-simulation-eps-report/06-laporan-tab-rpt.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Laporan Simulasi Tab 1: teks .rpt interaktif — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Laporan .RPT",
        "description": "Menampilkan laporan asli EPANET 2.2 dengan tautan ID aset dan seksi yang bisa diklik.",
        "box": {
          "top": 25.3,
          "left": 13.01,
          "width": 15.54,
          "height": 4.77
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Unduh .rpt",
        "description": "Simpan laporan teks diagnostik penuh ke komputer Anda.",
        "box": {
          "top": 92.57,
          "left": 21.21,
          "width": 8.98,
          "height": 4.86
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-s07",
    "src": "./assets/help/modul-6-simulation-eps-report/07-laporan-tab-iwa.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Laporan Simulasi Tab 2: Neraca Air IWA & NRW — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Neraca Air IWA",
        "description": "Ringkasan konsumsi resmi, kehilangan air semu/fisik, dan perhitungan NRW otomatis.",
        "box": {
          "top": 25.3,
          "left": 28.17,
          "width": 13.9,
          "height": 4.77
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-s08",
    "src": "./assets/help/modul-6-simulation-eps-report/08-laporan-tab-dma-sensor.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Laporan Simulasi Tab 3: DMA & rekomendasi sensor — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab DMA & Sensor",
        "description": "Evaluasi keseimbangan zona pelayanan (DMA) dan rekomendasi titik penempatan sensor tekanan/aliran.",
        "box": {
          "top": 25.3,
          "left": 41.68,
          "width": 10.31,
          "height": 4.77
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-s09",
    "src": "./assets/help/modul-6-simulation-eps-report/09-laporan-tab-energi.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Laporan Simulasi Tab 4: Energi Pompa & biaya — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Energi Pompa",
        "description": "Estimasi pemakaian daya (kWh), efisiensi pompa, dan biaya listrik harian/bulanan.",
        "box": {
          "top": 25.3,
          "left": 51.6,
          "width": 10.31,
          "height": 4.77
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-s10",
    "src": "./assets/help/modul-6-simulation-eps-report/10-laporan-tab-kualitas-air.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Laporan Simulasi Tab 5: Kualitas Air & konsentrasi — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Kualitas Air",
        "description": "Pantau sisa disinfektan, umur air, serta sebaran konsentrasi sepanjang periode simulasi.",
        "box": {
          "top": 25.3,
          "left": 61.53,
          "width": 9.05,
          "height": 4.77
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-s01",
    "src": "./assets/help/modul-7-peta-dem-simbologi-utm/01-simbologi-node-dan-tema.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Simbologi Node berdasarkan hasil & tema warna — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Simbologi Node & Tema",
        "description": "Pilih atribut pewarnaan node (Tekanan, Elevasi, Kebutuhan), skala warna, dan simpan sebagai Tema.",
        "box": {
          "top": 6.59,
          "left": 4.03,
          "width": 23.2,
          "height": 89.04
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-s02",
    "src": "./assets/help/modul-7-peta-dem-simbologi-utm/02-simbologi-tautan-dan-legenda.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Simbologi Tautan pipa & legenda aktif di peta — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Simbologi Tautan / Pipa",
        "description": "Atur warna dan ketebalan pipa berdasarkan debit, kecepatan, atau kehilangan tekan.",
        "box": {
          "top": 6.59,
          "left": 4.03,
          "width": 23.2,
          "height": 89.04
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 2,
        "label": "Legenda Aktif di Peta",
        "description": "Menampilkan rentang warna hasil simulasi secara langsung di atas kanvas.",
        "box": {
          "top": 15.62,
          "left": 28.01,
          "width": 17.89,
          "height": 22.92
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-s03",
    "src": "./assets/help/modul-7-peta-dem-simbologi-utm/03-heatmap-kontur-idw.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Heatmap & garis kontur IDW di atas kanvas — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pengaturan Heatmap & Kontur",
        "description": "Aktifkan gradasi warna dan garis kontur tekanan atau elevasi di seluruh area layanan.",
        "box": {
          "top": 51.13,
          "left": 5.2,
          "width": 20.85,
          "height": 4.45
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 2,
        "label": "Overlay Heatmap pada Kanvas",
        "description": "Memudahkan melihat zona bertekanan rendah maupun tinggi secara visual.",
        "box": {
          "top": 6.73,
          "left": 27.07,
          "width": 47.26,
          "height": 88.76
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-s04",
    "src": "./assets/help/modul-7-peta-dem-simbologi-utm/04-label-anotasi-peta.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Anotasi Label Peta bebas di koordinat nyata — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Anotasi Label Peta",
        "description": "Tambahkan teks keterangan bebas langsung di koordinat peta untuk kebutuhan laporan dan cetak.",
        "box": {
          "top": 87.31,
          "left": 5.2,
          "width": 20.85,
          "height": 12.69
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-s05",
    "src": "./assets/help/modul-7-peta-dem-simbologi-utm/05-filter-map-query.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Filter kondisi Map Query (tekanan/kecepatan) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Filter Kondisi (Map Query)",
        "description": "Saring node atau pipa berdasarkan ambang tekanan, kecepatan, atau diameter secara instan.",
        "box": {
          "top": 33.05,
          "left": 5.2,
          "width": 20.85,
          "height": 35.56
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-s06",
    "src": "./assets/help/modul-7-peta-dem-simbologi-utm/06-proyeksi-utm-nkri.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Sinkron CRS tampilan & 17 zona UTM Indonesia — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Sinkron CRS Tampilan",
        "description": "Beralih antara WGS84 (EPSG:4326) dan koordinat meter UTM setempat.",
        "box": {
          "top": 44.63,
          "left": 20.27,
          "width": 5.78,
          "height": 3.38
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 2,
        "label": "Sinkron Zona UTM (17 Zona)",
        "description": "Menyesuaikan 17 zona UTM wilayah Indonesia (46N–54S) agar perhitungan panjang pipa akurat.",
        "box": {
          "top": 52.45,
          "left": 20.27,
          "width": 5.78,
          "height": 3.39
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-s07",
    "src": "./assets/help/modul-7-peta-dem-simbologi-utm/07-basemap-satelit-overzoom.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Menu 7 basemap dengan over-zoom maxZoom: 24 — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Daftar 7 Lapisan Peta Dasar",
        "description": "Pilih Monochrome, OpenStreetMap, Dark Canvas, Satelit, Hybrid, Topo, atau Grid CAD (maxZoom: 24).",
        "box": {
          "top": 55.62,
          "left": 5.04,
          "width": 16.95,
          "height": 29.87
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-s08",
    "src": "./assets/help/modul-7-peta-dem-simbologi-utm/08-layout-cetak-peta.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Pratinjau Layout Cetak Peta A3 Lanskap WYSIWYG — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pratinjau Lembar Cetak WYSIWYG",
        "description": "Tampilan nyata peta lengkap dengan kop gambar, legenda, skala grafis, dan grid koordinat.",
        "box": {
          "top": 22.32,
          "left": 35.89,
          "width": 54.78,
          "height": 68.7
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-s09",
    "src": "./assets/help/modul-7-peta-dem-simbologi-utm/09-pengaturan-kop-dan-ukuran.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Ganti orientasi kertas Potret & pengaturan kop — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pengaturan Ukuran & Ekspor",
        "description": "Ubah ukuran kertas A4/A3/A2, orientasi lanskap/potret, serta unduh langsung ke PNG atau PDF.",
        "box": {
          "top": 2.65,
          "left": 0.9,
          "width": 98.2,
          "height": 94.7
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-s10",
    "src": "./assets/help/modul-7-peta-dem-simbologi-utm/10-tombol-cetak-dan-peta-final.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tombol cetak peta cepat & hasil peta siap lapor — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pintasan Layout Cetak Peta",
        "description": "Dapat diakses kapan saja dari bilah atas untuk menghasilkan peta laporan siap cetak.",
        "box": {
          "top": 0.83,
          "left": 41.13,
          "width": 2.89,
          "height": 4.59
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Jaringan Siap Cetak",
        "description": "Peta aktif dengan tema warna, legenda, dan proyeksi UTM yang telah disinkronkan.",
        "box": {
          "top": 6.73,
          "left": 4.1,
          "width": 70.23,
          "height": 88.76
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-s01",
    "src": "./assets/help/modul-8-bottom-analysis-scenarios/01-tabel-data-pipa-autosizing.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Panel Bawah Tab Tabel Data Pipa & Saran Ø — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tabel Data Pipa & Saran Ø",
        "description": "Edit diameter, material, dan panjang langsung di sel serta lihat saran ukuran ekonomis otomatis.",
        "box": {
          "top": 67.24,
          "left": 5.12,
          "width": 89.89,
          "height": 32.76
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Terapkan Ø Otomatis",
        "description": "Ubah seluruh pipa sesuai rekomendasi kecepatan dan kehilangan tekan sekaligus.",
        "box": {
          "top": 62.06,
          "left": 9.73,
          "width": 13.35,
          "height": 4.12
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-s02",
    "src": "./assets/help/modul-8-bottom-analysis-scenarios/02-tab-profil-hgl.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tab Profil HGL (garis energi & elevasi tanah) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Profil Garis Energi (HGL)",
        "description": "Bandingkan elevasi tanah, garis energi hidraulik (HGL), dan sisa tekanan antar node.",
        "box": {
          "top": 50.48,
          "left": 4.03,
          "width": 70.38,
          "height": 45.15
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-s03",
    "src": "./assets/help/modul-8-bottom-analysis-scenarios/03-tab-grafik-waktu-eps.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tab Grafik Waktu (Time-Series 24 jam EPS) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Grafik Waktu (Time-Series)",
        "description": "Pantau perubahan tekanan, debit, kecepatan, atau level tangki selama 24 jam simulasi.",
        "box": {
          "top": 50.48,
          "left": 4.03,
          "width": 70.38,
          "height": 45.15
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-s04",
    "src": "./assets/help/modul-8-bottom-analysis-scenarios/04-grafik-distribusi-frekuensi.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Mode Distribusi Frekuensi pada Grafik Waktu — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Distribusi Frekuensi",
        "description": "Melihat seberapa sering tekanan atau kecepatan memenuhi rentang layanan yang diharapkan.",
        "box": {
          "top": 50.48,
          "left": 4.03,
          "width": 70.38,
          "height": 45.15
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-s05",
    "src": "./assets/help/modul-8-bottom-analysis-scenarios/05-tab-aliran-pemadam.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tab Aliran Pemadam (Fire Flow) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Analisis Aliran Pemadam (Fire Flow)",
        "description": "Uji kapasitas debit hydrant maksimum pada setiap simpul sambil menjaga tekanan sisa minimum.",
        "box": {
          "top": 50.48,
          "left": 4.03,
          "width": 70.38,
          "height": 45.15
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-s06",
    "src": "./assets/help/modul-8-bottom-analysis-scenarios/06-tab-kekritisan-katup.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tab Kekritisan Katup (Valve Criticality) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Analisis Kekritisan Katup",
        "description": "Mengidentifikasi segmen pipa dan jumlah pelanggan terdampak bila satu katup atau pipa ditutup.",
        "box": {
          "top": 50.48,
          "left": 4.03,
          "width": 70.38,
          "height": 45.15
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-s07",
    "src": "./assets/help/modul-8-bottom-analysis-scenarios/07-tab-kalibrasi-lapangan.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tab Kalibrasi model vs data lapangan — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Kalibrasi Model",
        "description": "Bandingkan tekanan/debit hasil simulasi terhadap data pengukuran lapangan untuk menilai akurasi.",
        "box": {
          "top": 50.48,
          "left": 4.03,
          "width": 70.38,
          "height": 45.15
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-s08",
    "src": "./assets/help/modul-8-bottom-analysis-scenarios/08-tab-darurat-ai.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tab Darurat AI (simulasi skenario gangguan) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Simulasi Darurat AI",
        "description": "Uji skenario kebocoran pipa besar, pompa mati, atau kebakaran dan lihat rencana isolasi.",
        "box": {
          "top": 50.48,
          "left": 4.03,
          "width": 70.38,
          "height": 45.15
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-s09",
    "src": "./assets/help/modul-8-bottom-analysis-scenarios/09-tab-skenario-perbandingan.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tab Skenario topologi & kebutuhan air — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Manajemen Skenario",
        "description": "Buat cabang skenario topologi atau kebutuhan air (Demand Scenarios) tanpa merusak model utama.",
        "box": {
          "top": 50.48,
          "left": 4.03,
          "width": 70.38,
          "height": 45.15
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-s10",
    "src": "./assets/help/modul-8-bottom-analysis-scenarios/10-tab-rab-boq-biaya.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tab RAB / BoQ & estimasi biaya pipa — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab RAB / BoQ & Umur Pipa",
        "description": "Hitung estimasi kebutuhan pipa, aksesoris, galian, dan rencana biaya langsung dari model aktif.",
        "box": {
          "top": 50.48,
          "left": 4.03,
          "width": 70.38,
          "height": 45.15
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m9-s01",
    "src": "./assets/help/modul-9-left-review-collections-scripts/01-panel-tinjauan-jaringan.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Panel Kiri: Tinjauan Jaringan & audit topologi — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Panel Tinjauan Jaringan",
        "description": "Menampilkan hasil audit topologi otomatis untuk mendeteksi pipa putus, node terisolasi, dan duplikat.",
        "box": {
          "top": 6.59,
          "left": 4.03,
          "width": 23.2,
          "height": 89.04
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m9-s02",
    "src": "./assets/help/modul-9-left-review-collections-scripts/02-audit-teknis-spam.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Rincian hasil Audit Teknis SPAM — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Audit Teknis Jaringan",
        "description": "Mengecek kecepatan, tekanan layanan, dan kelengkapan pipa agar siap dievaluasi.",
        "box": {
          "top": 59.2,
          "left": 5.28,
          "width": 20.7,
          "height": 5.33
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m9-s03",
    "src": "./assets/help/modul-9-left-review-collections-scripts/03-penyederhanaan-skeletonisasi.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Pratinjau Skeletonisasi jaringan & konservasi demand — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Skeletonisasi Jaringan",
        "description": "Pratinjau pemangkasan cabang buntu atau penggabungan pipa seri sebelum diterapkan.",
        "box": {
          "top": 64.11,
          "left": 5.28,
          "width": 20.7,
          "height": 29.28
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m9-s04",
    "src": "./assets/help/modul-9-left-review-collections-scripts/04-tab-koleksi-zona-pelanggan.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tab Koleksi, ringkasan zona DMA & bookmark — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Koleksi, Zona & Bookmark",
        "description": "Simpan kelompok seleksi aset berulang, pantau ringkasan zona DMA, serta bookmark tampilan peta.",
        "box": {
          "top": 6.59,
          "left": 4.03,
          "width": 23.2,
          "height": 89.04
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m9-s05",
    "src": "./assets/help/modul-9-left-review-collections-scripts/05-tab-skrip-otomasi.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tab Skrip dengan editor JavaScript bawaan — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Editor Skrip JavaScript",
        "description": "Tulis atau pilih skrip audit/otomasi untuk menganalisis jaringan secara terprogram.",
        "box": {
          "top": 30.14,
          "left": 5.04,
          "width": 21.17,
          "height": 16.95
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m9-s06",
    "src": "./assets/help/modul-9-left-review-collections-scripts/06-pilih-contoh-skrip.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Memilih skrip contoh siap pakai — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Skrip Contoh Siap Pakai",
        "description": "Klik salah satu templat skrip bawaan untuk langsung mengisi kode ke dalam editor.",
        "box": {
          "top": 35.81,
          "left": 19.73,
          "width": 60.54,
          "height": 8.43
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m9-s07",
    "src": "./assets/help/modul-9-left-review-collections-scripts/07-asisten-skrip-bahasa-natural.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Asisten Skrip Bahasa Natural di atas editor — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Asisten Skrip Bahasa Natural",
        "description": "Ketik instruksi dengan bahasa sehari-hari untuk membantu menyusun kode audit otomatis.",
        "box": {
          "top": 18.12,
          "left": 5.04,
          "width": 17.58,
          "height": 4.38
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m9-s08",
    "src": "./assets/help/modul-9-left-review-collections-scripts/08-hasil-eksekusi-output-skrip.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Output eksekusi skrip di Panel Bawah — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Output Eksekusi Skrip",
        "description": "Hasil log, ringkasan angka, dan temuan skrip tampil seketika di Panel Bawah.",
        "box": {
          "top": 50.48,
          "left": 26.99,
          "width": 47.42,
          "height": 45.15
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m9-s09",
    "src": "./assets/help/modul-9-left-review-collections-scripts/09-modal-eksekusi-skrip.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Modal Eksekusi Skrip layar penuh — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Modal Eksekusi Skrip",
        "description": "Tampilan layar penuh untuk memeriksa log panjang dan mengunduh hasil otomasi.",
        "box": {
          "top": 35.81,
          "left": 19.73,
          "width": 60.54,
          "height": 8.43
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m9-s10",
    "src": "./assets/help/modul-9-left-review-collections-scripts/10-kembali-ke-kanvas-utama.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Rel aktivitas kiri saat panel ditutup rapi — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Rel Aktivitas Kiri",
        "description": "Buka atau tutup cepat Peta & Layer, Tinjauan Jaringan, Koleksi, dan Skrip kapan saja.",
        "box": {
          "top": 6.59,
          "left": 0.12,
          "width": 4.14,
          "height": 89.04
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m10-s01",
    "src": "./assets/help/modul-10-gis-customer-georef/01-menu-impor-gis-dan-dma.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Menu Impor data GIS, pelanggan, zona & georef — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Menu Impor GIS & Pelanggan",
        "description": "Akses wizard impor Titik Pelanggan, Poligon Zona DMA, Data Sensor, dan Georeferensi .inp.",
        "box": {
          "top": 28.61,
          "left": 29.34,
          "width": 17.41,
          "height": 20.42
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m10-s02",
    "src": "./assets/help/modul-10-gis-customer-georef/02-model-builder-sumber-data.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Wizard Pembangunan Model GIS (4 langkah) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Wizard Pembangunan Model GIS",
        "description": "Unggah file GeoJSON, Shapefile, DXF, atau CSV untuk membangun jaringan pipa otomatis dalam 4 langkah.",
        "box": {
          "top": 6.32,
          "left": 0,
          "width": 100,
          "height": 86.25
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m10-s03",
    "src": "./assets/help/modul-10-gis-customer-georef/03-impor-titik-pelanggan-sr.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Wizard Impor Titik Pelanggan (SR) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Wizard Impor Titik Pelanggan (SR)",
        "description": "Muat koordinat rumah pelanggan dan siapkan kolom kebutuhan air untuk dialokasikan ke pipa.",
        "box": {
          "top": 24.4,
          "left": 19.65,
          "width": 60.7,
          "height": 51.2
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m10-s04",
    "src": "./assets/help/modul-10-gis-customer-georef/04-impor-poligon-zona-dma.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Wizard Impor Poligon Zona / Blok DMA — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Wizard Impor Zona / Blok DMA",
        "description": "Masukkan batas poligon area layanan lengkap dengan pilihan zona UTM bawaan dan kolom label.",
        "box": {
          "top": 13.73,
          "left": 23.4,
          "width": 53.2,
          "height": 72.54
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m10-s05",
    "src": "./assets/help/modul-10-gis-customer-georef/05-alokasi-pelanggan-ke-pipa.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Alokasi otomatis titik pelanggan ke pipa — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Alokasi Titik Pelanggan",
        "description": "Sambungkan seluruh SR ke pipa atau junction terdekat dan tambahkan bebannya ke simulasi.",
        "box": {
          "top": 3.65,
          "left": 23.4,
          "width": 53.2,
          "height": 92.7
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m10-s06",
    "src": "./assets/help/modul-10-gis-customer-georef/06-georeferensi-inp-wgs84.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Georeferensi koordinat .inp ke WGS84 — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Georeferensi Koordinat (.inp)",
        "description": "Luruskan file .inp berkoordinat lokal atau UTM agar tepat berada di atas jalan nyata peta.",
        "box": {
          "top": 15.95,
          "left": 23.4,
          "width": 53.2,
          "height": 68.1
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m10-s07",
    "src": "./assets/help/modul-10-gis-customer-georef/07-georeferensi-titik-kontrol.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Mode kalibrasi 2-Titik Kontrol pada Georeferensi — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Kalibrasi 2-Titik Kontrol",
        "description": "Cocokkan dua node acuan dengan koordinat lintang-bujur nyata agar rotasi dan skala presisi.",
        "box": {
          "top": 13.59,
          "left": 23.4,
          "width": 53.2,
          "height": 72.82
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m10-s08",
    "src": "./assets/help/modul-10-gis-customer-georef/08-kanvas-pelanggan-terhubung.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Kanvas Demo 15 dengan titik pelanggan terhubung — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "SR & Zona pada Kanvas Nyata",
        "description": "Demo 15 menampilkan 6 titik pelanggan (SR) yang sudah tersambung langsung ke jalur pipa jalan.",
        "box": {
          "top": 6.73,
          "left": 4.1,
          "width": 70.23,
          "height": 88.76
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m10-s09",
    "src": "./assets/help/modul-10-gis-customer-georef/09-tabel-titik-pelanggan.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tabel Data Pelanggan (SR) pada Panel Bawah — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tabel Data Pelanggan (SR)",
        "description": "Pantau koneksi pipa, node terhubung, dan beban kebutuhan harian setiap pelanggan.",
        "box": {
          "top": 67.24,
          "left": 5.12,
          "width": 68.2,
          "height": 28.98
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m10-s10",
    "src": "./assets/help/modul-10-gis-customer-georef/10-tabel-zona-dma.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tabel Ringkasan Zona DMA pada Panel Bawah — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tabel Ringkasan Zona DMA",
        "description": "Daftar blok layanan beserta jumlah node, panjang pipa, dan titik pelanggan di dalamnya.",
        "box": {
          "top": 50.48,
          "left": 4.03,
          "width": 70.38,
          "height": 45.15
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m11-s01",
    "src": "./assets/help/modul-11-ai-agent-indopanet/01-tombol-ai-agent-header.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tombol Indopanet AI Agent di bilah atas — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tombol Indopanet AI Agent",
        "description": "Klik untuk membuka asisten AI yang terhubung ke /api/agent/chat dan cadangan lokal indopanet-local-core.",
        "box": {
          "top": 0.97,
          "left": 59.65,
          "width": 7.26,
          "height": 4.31
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m11-s02",
    "src": "./assets/help/modul-11-ai-agent-indopanet/02-laci-ai-agent-dan-model.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Laci AI Agent & indikator penyedia model aktif — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Laci Indopanet AI Agent",
        "description": "Berjalan berdampingan dengan peta tanpa menutup area kerja utama.",
        "box": {
          "top": 6.87,
          "left": 66.68,
          "width": 32.73,
          "height": 89.04
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Indikator Model Aktif",
        "description": "Menampilkan mesin AI aktif (router multi-model atau inti lokal).",
        "box": {
          "top": 12.01,
          "left": 67.85,
          "width": 27.58,
          "height": 2.89
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m11-s03",
    "src": "./assets/help/modul-11-ai-agent-indopanet/03-maskot-dan-100-tips.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Kolom perintah & Maskot Indopanet (100 tips) — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Kolom Perintah & Maskot (100 Tips)",
        "description": "Di atas kotak ketik tampil Maskot Indopanet dengan 100 tips praktis yang berganti otomatis.",
        "box": {
          "top": 86.46,
          "left": 67.7,
          "width": 24.37,
          "height": 7.64
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m11-s04",
    "src": "./assets/help/modul-11-ai-agent-indopanet/04-ketik-perintah-analisis.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Mengetik perintah analisis untuk jaringan aktif — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Instruksi Analisis Nyata",
        "description": "Tuliskan perintah dalam bahasa Indonesia mengenai jaringan yang sedang dibuka di kanvas.",
        "box": {
          "top": 86.46,
          "left": 67.7,
          "width": 24.37,
          "height": 7.64
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m11-s05",
    "src": "./assets/help/modul-11-ai-agent-indopanet/05-proses-analisis-ai.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Status pemrosesan analisis jaringan oleh AI Agent — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Status Pemrosesan AI",
        "description": "Asisten membaca struktur jaringan aktif dan hasil simulasi EPANET sebelum menjawab.",
        "box": {
          "top": 6.87,
          "left": 66.68,
          "width": 32.73,
          "height": 89.04
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m11-s06",
    "src": "./assets/help/modul-11-ai-agent-indopanet/06-hasil-jawaban-ai.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Hasil jawaban nyata berdasarkan simulasi EPANET — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Hasil Jawaban AI Agent",
        "description": "Menampilkan temuan analisis berdasarkan model dan hasil simulasi nyata.",
        "box": {
          "top": 6.87,
          "left": 66.68,
          "width": 32.73,
          "height": 89.04
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m11-s07",
    "src": "./assets/help/modul-11-ai-agent-indopanet/07-umpan-balik-jawaban.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Tombol umpan balik 👍/👎 & Maskot 100 tips aktif — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Jawaban Membantu",
        "description": "Beri tanda suka agar sistem mengetahui respons sesuai kebutuhan.",
        "box": {
          "top": 65.14,
          "left": 90.27,
          "width": 2.26,
          "height": 3.47
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Minta Jawaban Alternatif",
        "description": "Tekan bila ingin asisten mencoba pendekatan analisis atau solusi berbeda.",
        "box": {
          "top": 65.41,
          "left": 92.14,
          "width": 2.58,
          "height": 2.93
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m11-s08",
    "src": "./assets/help/modul-11-ai-agent-indopanet/08-tanya-lanjut-jaringan.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Menulis pertanyaan lanjutan tanpa mengulang konteks — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pertanyaan Lanjutan",
        "description": "Anda dapat melanjutkan diskusi tanpa mengulang konteks proyek aktif.",
        "box": {
          "top": 86.46,
          "left": 67.7,
          "width": 24.37,
          "height": 7.64
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m11-s09",
    "src": "./assets/help/modul-11-ai-agent-indopanet/09-ai-agent-mode-gelap.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "AI Agent dalam Mode Gelap berdampingan dengan peta — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Peta Tetap Terlihat",
        "description": "Hasil rekomendasi bisa langsung dibandingkan dengan kondisi visual di atas peta.",
        "box": {
          "top": 6.73,
          "left": 4.1,
          "width": 70.23,
          "height": 88.76
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 2,
        "label": "AI Agent Mode Gelap",
        "description": "Tampilan nyaman untuk pemeriksaan jaringan dalam waktu lama.",
        "box": {
          "top": 6.87,
          "left": 66.68,
          "width": 32.73,
          "height": 89.04
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m11-s10",
    "src": "./assets/help/modul-11-ai-agent-indopanet/10-hapus-chat-dan-tutup.png",
    "naturalWidth": 1280,
    "naturalHeight": 720,
    "alt": "Kontrol bersihkan riwayat percakapan & tutup laci — Indopanet",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Kontrol Bersihkan & Tutup",
        "description": "Gunakan ikon tempat sampah untuk memulai sesi baru atau tanda silang untuk menutup laci.",
        "box": {
          "top": 6.87,
          "left": 66.68,
          "width": 32.73,
          "height": 89.04
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  }
];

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
