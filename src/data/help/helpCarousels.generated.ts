import type { HelpCarouselSlide } from '../helpIndopanetTypes';

/**
 * 110 slide carousel unik (10 screenshot nyata per modul × 11 modul)
 * dengan koordinat kotak merah terukur langsung dari DOM aplikasi.
 */
export const HELP_CAROUSELS_BY_MODULE: Readonly<Record<string, HelpCarouselSlide[]>> = {
  "modul-1-beranda-berkas-navigasi": [
    {
      "id": "m1-s01",
      "stepBadge": "Langkah 1/10",
      "src": "./assets/help/modul-1-beranda-berkas-navigasi/01-layar-sambutan.png",
      "alt": "Layar sambutan saat studio pertama kali dibuka — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Layar sambutan saat studio pertama kali dibuka",
      "verified": true,
      "caption": "Layar sambutan saat studio pertama kali dibuka. Pintu awal untuk membuat proyek baru, membuka berkas .inp, draf lokal, atau impor GIS.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 19.18,
          "yPct": 25.51,
          "wPct": 61.64,
          "hPct": 48.98,
          "box": {
            "top": 25.51,
            "left": 19.18,
            "width": 61.64,
            "height": 48.98
          },
          "label": "Dialog Sambutan Indopanet",
          "description": "Pintu awal untuk membuat proyek baru, membuka berkas .inp, draf lokal, atau impor GIS.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m1-s02",
      "stepBadge": "Langkah 2/10",
      "src": "./assets/help/modul-1-beranda-berkas-navigasi/02-header-terpadu.png",
      "alt": "Header terpadu satu baris & kanvas peta utama — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Header terpadu satu baris & kanvas peta utama",
      "verified": true,
      "caption": "Header terpadu satu baris & kanvas peta utama. Sorotan mencakup 1) Bilah Utama Terpadu, 2) Kanvas Peta GIS.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 0,
          "yPct": 0,
          "wPct": 100,
          "hPct": 6.46,
          "box": {
            "top": 0,
            "left": 0,
            "width": 100,
            "height": 6.46
          },
          "label": "Bilah Utama Terpadu",
          "description": "Satu baris di layar desktop lebar berisi Menu Berkas, alat cepat, Demo, Simulasikan, AI Agent, dan Cloud.",
          "badgePosition": "bottom-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 4.1,
          "yPct": 6.73,
          "wPct": 70.23,
          "hPct": 88.76,
          "box": {
            "top": 6.73,
            "left": 4.1,
            "width": 70.23,
            "height": 88.76
          },
          "label": "Kanvas Peta GIS",
          "description": "Area utama menggambar dan memantau jaringan distribusi air minum langsung di atas peta nyata.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m1-s03",
      "stepBadge": "Langkah 3/10",
      "src": "./assets/help/modul-1-beranda-berkas-navigasi/03-menu-berkas.png",
      "alt": "Menu Berkas lengkap untuk proyek & berkas lokal — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Menu Berkas lengkap untuk proyek & berkas lokal",
      "verified": true,
      "caption": "Menu Berkas lengkap untuk proyek & berkas lokal. Akses cepat proyek Baru, Proyek Lokal, Impor, Ekspor, Cetak Peta, dan berkas terbaru.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 11.44,
          "yPct": 5.69,
          "wPct": 18.83,
          "hPct": 37.51,
          "box": {
            "top": 5.69,
            "left": 11.44,
            "width": 18.83,
            "height": 37.51
          },
          "label": "Menu Berkas",
          "description": "Akses cepat proyek Baru, Proyek Lokal, Impor, Ekspor, Cetak Peta, dan berkas terbaru.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m1-s04",
      "stepBadge": "Langkah 4/10",
      "src": "./assets/help/modul-1-beranda-berkas-navigasi/04-submenu-baru.png",
      "alt": "Submenu Proyek Baru & akses ke 15 jaringan demo — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Submenu Proyek Baru & akses ke 15 jaringan demo",
      "verified": true,
      "caption": "Submenu Proyek Baru & akses ke 15 jaringan demo. Buat kanvas kosong baru atau buka salah satu dari 15 jaringan Demo siap simulasi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 29.34,
          "yPct": 6.66,
          "wPct": 17.41,
          "hPct": 14.32,
          "box": {
            "top": 6.66,
            "left": 29.34,
            "width": 17.41,
            "height": 14.32
          },
          "label": "Pilihan Proyek Baru",
          "description": "Buat kanvas kosong baru atau buka salah satu dari 15 jaringan Demo siap simulasi.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m1-s05",
      "stepBadge": "Langkah 5/10",
      "src": "./assets/help/modul-1-beranda-berkas-navigasi/05-submenu-impor.png",
      "alt": "Submenu Impor (.inp, GIS, titik pelanggan & zona) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Submenu Impor (.inp, GIS, titik pelanggan & zona)",
      "verified": true,
      "caption": "Submenu Impor (.inp, GIS, titik pelanggan & zona). Muat file EPANET (.inp), proyek Indopanet (.idpnet.json / .indopanet), GIS Model Builder, titik pelanggan, atau zona DMA.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 29.34,
          "yPct": 28.61,
          "wPct": 17.41,
          "hPct": 20.42,
          "box": {
            "top": 28.61,
            "left": 29.34,
            "width": 17.41,
            "height": 20.42
          },
          "label": "Menu Impor Data",
          "description": "Muat file EPANET (.inp), proyek Indopanet (.idpnet.json / .indopanet), GIS Model Builder, titik pelanggan, atau zona DMA.",
          "badgePosition": "bottom-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m1-s06",
      "stepBadge": "Langkah 6/10",
      "src": "./assets/help/modul-1-beranda-berkas-navigasi/06-submenu-ekspor.png",
      "alt": "Submenu Ekspor (.inp, .dxf, .kml/.kmz, Excel & PDF) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Submenu Ekspor (.inp, .dxf, .kml/.kmz, Excel & PDF)",
      "verified": true,
      "caption": "Submenu Ekspor (.inp, .dxf, .kml/.kmz, Excel & PDF). Unduh hasil dalam format .inp, .dxf, .kml, .kmz, GeoJSON, Shapefile, Workbook Excel (.xlsx), maupun Laporan PDF.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 29.34,
          "yPct": 32.5,
          "wPct": 18.66,
          "hPct": 47.22,
          "box": {
            "top": 32.5,
            "left": 29.34,
            "width": 18.66,
            "height": 47.22
          },
          "label": "Menu Ekspor Lengkap",
          "description": "Unduh hasil dalam format .inp, .dxf, .kml, .kmz, GeoJSON, Shapefile, Workbook Excel (.xlsx), maupun Laporan PDF.",
          "badgePosition": "bottom-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m1-s07",
      "stepBadge": "Langkah 7/10",
      "src": "./assets/help/modul-1-beranda-berkas-navigasi/07-menu-bantuan-proyek.png",
      "alt": "Menu Bantuan, Proyek Lokal, PWA, Donasi & Masukan — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Menu Bantuan, Proyek Lokal, PWA, Donasi & Masukan",
      "verified": true,
      "caption": "Menu Bantuan, Proyek Lokal, PWA, Donasi & Masukan. Membuka akses Proyek Lokal, panduan help.indopanet, instalasi PWA, Donasi, dan kirim masukan.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 96.68,
          "yPct": 0.83,
          "wPct": 2.89,
          "hPct": 4.59,
          "box": {
            "top": 0.83,
            "left": 96.68,
            "width": 2.89,
            "height": 4.59
          },
          "label": "Tombol Menu & Bantuan",
          "description": "Membuka akses Proyek Lokal, panduan help.indopanet, instalasi PWA, Donasi, dan kirim masukan.",
          "badgePosition": "bottom-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m1-s08",
      "stepBadge": "Langkah 8/10",
      "src": "./assets/help/modul-1-beranda-berkas-navigasi/08-kolaborasi-cloud.png",
      "alt": "Dialog Kolaborasi Cloud opsional (local-first default) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Dialog Kolaborasi Cloud opsional (local-first default)",
      "verified": true,
      "caption": "Dialog Kolaborasi Cloud opsional (local-first default). Fitur opsional untuk berbagi proyek bersama tim; penyimpanan lokal (local-first) tetap aktif secara bawaan.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 23.4,
          "yPct": 29.37,
          "wPct": 53.2,
          "hPct": 41.26,
          "box": {
            "top": 29.37,
            "left": 23.4,
            "width": 53.2,
            "height": 41.26
          },
          "label": "Modal Kolaborasi Cloud",
          "description": "Fitur opsional untuk berbagi proyek bersama tim; penyimpanan lokal (local-first) tetap aktif secara bawaan.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m1-s09",
      "stepBadge": "Langkah 9/10",
      "src": "./assets/help/modul-1-beranda-berkas-navigasi/09-pilih-demo-belajar.png",
      "alt": "Pemilih 15 Demo Simulasi Belajar siap pakai — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Pemilih 15 Demo Simulasi Belajar siap pakai",
      "verified": true,
      "caption": "Pemilih 15 Demo Simulasi Belajar siap pakai. Sorotan mencakup 1) Daftar 15 Jaringan Demo, 2) Muat & Jalankan Simulasi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 25.04,
          "yPct": 20.32,
          "wPct": 49.92,
          "hPct": 6.25,
          "box": {
            "top": 20.32,
            "left": 25.04,
            "width": 49.92,
            "height": 6.25
          },
          "label": "Daftar 15 Jaringan Demo",
          "description": "Pilih kasus gravitasi, pompa, katup, kualitas air, hingga SPAM multi-zona siap pakai.",
          "badgePosition": "top-right",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 61.53,
          "yPct": 88.98,
          "wPct": 13.43,
          "hPct": 5.15,
          "box": {
            "top": 88.98,
            "left": 61.53,
            "width": 13.43,
            "height": 5.15
          },
          "label": "Muat & Jalankan Simulasi",
          "description": "Langsung membuka jaringan di atas peta dan menjalankan perhitungan EPANET 2.2 WASM.",
          "badgePosition": "bottom-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m1-s10",
      "stepBadge": "Langkah 10/10",
      "src": "./assets/help/modul-1-beranda-berkas-navigasi/10-statusbar-proyek-aktif.png",
      "alt": "Status bar proyek aktif, ganti satuan & skenario — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Status bar proyek aktif, ganti satuan & skenario",
      "verified": true,
      "caption": "Status bar proyek aktif, ganti satuan & skenario. Sorotan mencakup 1) Ringkasan Jumlah Aset, 2) Ganti Satuan Cepat, 3) Skenario Kebutuhan Aktif.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 0,
          "yPct": 95.9,
          "wPct": 10.04,
          "hPct": 4.1,
          "box": {
            "top": 95.9,
            "left": 0,
            "width": 10.04,
            "height": 4.1
          },
          "label": "Ringkasan Jumlah Aset",
          "description": "Menampilkan total node dan link aktif pada proyek yang sedang dibuka.",
          "badgePosition": "top-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 15.12,
          "yPct": 95.9,
          "wPct": 5.62,
          "hPct": 4.1,
          "box": {
            "top": 95.9,
            "left": 15.12,
            "width": 5.62,
            "height": 4.1
          },
          "label": "Ganti Satuan Cepat",
          "description": "Klik untuk beralih satuan tampilan metrik/imperial langsung tanpa membuka pengaturan.",
          "badgePosition": "top-right",
          "verified": true
        },
        {
          "stepNum": 3,
          "id": 3,
          "xPct": 33.48,
          "yPct": 95.9,
          "wPct": 11.25,
          "hPct": 4.1,
          "box": {
            "top": 95.9,
            "left": 33.48,
            "width": 11.25,
            "height": 4.1
          },
          "label": "Skenario Kebutuhan Aktif",
          "description": "Pintasan menuju pengelolaan skenario demand dan perbandingan kondisi operasi.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    }
  ],
  "modul-2-canvas-gis-vertex": [
    {
      "id": "m2-s01",
      "stepBadge": "Langkah 1/10",
      "src": "./assets/help/modul-2-canvas-gis-vertex/01-kanvas-demo15-hasil.png",
      "alt": "Kanvas Demo 15 hasil simulasi EPANET 2.2 WASM — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Kanvas Demo 15 hasil simulasi EPANET 2.2 WASM",
      "verified": true,
      "caption": "Kanvas Demo 15 hasil simulasi EPANET 2.2 WASM. Sorotan mencakup 1) Kanvas Jaringan Hasil Simulasi, 2) Statistik Aset Aktif.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.1,
          "yPct": 6.73,
          "wPct": 70.23,
          "hPct": 88.76,
          "box": {
            "top": 6.73,
            "left": 4.1,
            "width": 70.23,
            "height": 88.76
          },
          "label": "Kanvas Jaringan Hasil Simulasi",
          "description": "Demo 15 (SPAM Terpadu Multi-Zona) tampil dengan warna tekanan node dan pipa hasil simulasi nyata.",
          "badgePosition": "top-right",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 0,
          "yPct": 95.9,
          "wPct": 11.13,
          "hPct": 4.1,
          "box": {
            "top": 95.9,
            "left": 0,
            "width": 11.13,
            "height": 4.1
          },
          "label": "Statistik Aset Aktif",
          "description": "Menunjukkan 12 node dan 12 link yang sedang aktif pada kanvas GIS.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m2-s02",
      "stepBadge": "Langkah 2/10",
      "src": "./assets/help/modul-2-canvas-gis-vertex/02-alat-gambar-peta.png",
      "alt": "Deretan alat gambar node, pipa, katup & SR — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Deretan alat gambar node, pipa, katup & SR",
      "verified": true,
      "caption": "Deretan alat gambar node, pipa, katup & SR. Sorotan mencakup 1) Alat Pilih (1), 2) Tambah Junction (2), 3) Gambar Pipa (5), 4) Titik Pelanggan (8).",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 11.6,
          "yPct": 9.09,
          "wPct": 3.2,
          "hPct": 5.15,
          "box": {
            "top": 9.09,
            "left": 11.6,
            "width": 3.2,
            "height": 5.15
          },
          "label": "Alat Pilih (1)",
          "description": "Gunakan untuk memilih node/pipa atau memindahkan posisi simpul di peta.",
          "badgePosition": "top-right",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 19.57,
          "yPct": 9.09,
          "wPct": 3.2,
          "hPct": 5.15,
          "box": {
            "top": 9.09,
            "left": 19.57,
            "width": 3.2,
            "height": 5.15
          },
          "label": "Tambah Junction (2)",
          "description": "Klik di peta untuk menaruh titik sambungan atau kebutuhan air pelanggan.",
          "badgePosition": "top-right",
          "verified": true
        },
        {
          "stepNum": 3,
          "id": 3,
          "xPct": 27.54,
          "yPct": 9.09,
          "wPct": 3.2,
          "hPct": 5.15,
          "box": {
            "top": 9.09,
            "left": 27.54,
            "width": 3.2,
            "height": 5.15
          },
          "label": "Gambar Pipa (5)",
          "description": "Hubungkan dua simpul dengan pipa lurus maupun berbelok mengikuti jalan.",
          "badgePosition": "bottom-right",
          "verified": true
        },
        {
          "stepNum": 4,
          "id": 4,
          "xPct": 35.51,
          "yPct": 9.09,
          "wPct": 3.2,
          "hPct": 5.15,
          "box": {
            "top": 9.09,
            "left": 35.51,
            "width": 3.2,
            "height": 5.15
          },
          "label": "Titik Pelanggan (8)",
          "description": "Tambahkan sambungan rumah (SR) yang terhubung ke jaringan distribusi.",
          "badgePosition": "bottom-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m2-s03",
      "stepBadge": "Langkah 3/10",
      "src": "./assets/help/modul-2-canvas-gis-vertex/03-cari-wilayah-bps.png",
      "alt": "Pencarian wilayah Indonesia (BPS) di atas peta — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Pencarian wilayah Indonesia (BPS) di atas peta",
      "verified": true,
      "caption": "Pencarian wilayah Indonesia (BPS) di atas peta. Sorotan mencakup 1) Kolom Cari Wilayah, 2) Hasil Wilayah BPS.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 41.6,
          "yPct": 10.21,
          "wPct": 23.2,
          "hPct": 2.92,
          "box": {
            "top": 10.21,
            "left": 41.6,
            "width": 23.2,
            "height": 2.92
          },
          "label": "Kolom Cari Wilayah",
          "description": "Ketik nama kota, kecamatan, atau desa di Indonesia untuk berpindah lokasi peta.",
          "badgePosition": "top-right",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 41.53,
          "yPct": 15.07,
          "wPct": 25.69,
          "hPct": 40.7,
          "box": {
            "top": 15.07,
            "left": 41.53,
            "width": 25.69,
            "height": 40.7
          },
          "label": "Hasil Wilayah BPS",
          "description": "Pilih salah satu hasil untuk langsung memusatkan peta ke lokasi tersebut.",
          "badgePosition": "bottom-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m2-s04",
      "stepBadge": "Langkah 4/10",
      "src": "./assets/help/modul-2-canvas-gis-vertex/04-pilihan-basemap.png",
      "alt": "Pilihan 7 peta dasar (basemap) & over-zoom — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Pilihan 7 peta dasar (basemap) & over-zoom",
      "verified": true,
      "caption": "Pilihan 7 peta dasar (basemap) & over-zoom. Ganti latar antara Monochrome, Satelit, OpenStreetMap, Topo, dan Dark Canvas (over-zoom hingga 24).",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 5.04,
          "yPct": 55.62,
          "wPct": 16.95,
          "hPct": 29.87,
          "box": {
            "top": 55.62,
            "left": 5.04,
            "width": 16.95,
            "height": 29.87
          },
          "label": "Pilihan 7 Peta Dasar",
          "description": "Ganti latar antara Monochrome, Satelit, OpenStreetMap, Topo, dan Dark Canvas (over-zoom hingga 24).",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m2-s05",
      "stepBadge": "Langkah 5/10",
      "src": "./assets/help/modul-2-canvas-gis-vertex/05-dark-canvas.png",
      "alt": "Mode Gelap & Dark Canvas otomatis — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Mode Gelap & Dark Canvas otomatis",
      "verified": true,
      "caption": "Mode Gelap & Dark Canvas otomatis. Sorotan mencakup 1) Tombol Tema Gelap/Terang, 2) Tampilan Dark Canvas.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 94.49,
          "yPct": 0.97,
          "wPct": 2.74,
          "hPct": 4.31,
          "box": {
            "top": 0.97,
            "left": 94.49,
            "width": 2.74,
            "height": 4.31
          },
          "label": "Tombol Tema Gelap/Terang",
          "description": "Mengaktifkan mode gelap sekaligus mengganti peta ke Dark Canvas agar warna pipa tetap kontras.",
          "badgePosition": "bottom-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 4.1,
          "yPct": 6.73,
          "wPct": 70.23,
          "hPct": 88.76,
          "box": {
            "top": 6.73,
            "left": 4.1,
            "width": 70.23,
            "height": 88.76
          },
          "label": "Tampilan Dark Canvas",
          "description": "Nyaman digunakan untuk pemeriksaan jaringan jangka panjang tanpa silau.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m2-s06",
      "stepBadge": "Langkah 6/10",
      "src": "./assets/help/modul-2-canvas-gis-vertex/06-salin-koordinat-wgs84.png",
      "alt": "Menu klik-kanan salin koordinat WGS84 (EPSG:4326) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Menu klik-kanan salin koordinat WGS84 (EPSG:4326)",
      "verified": true,
      "caption": "Menu klik-kanan salin koordinat WGS84 (EPSG:4326). Klik kanan area peta untuk menyalin titik lintang-bujur EPSG:4326 format Lat, Lng atau GeoJSON.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 19.65,
          "yPct": 37.98,
          "wPct": 20.08,
          "hPct": 18.57,
          "box": {
            "top": 37.98,
            "left": 19.65,
            "width": 20.08,
            "height": 18.57
          },
          "label": "Menu Koordinat WGS84",
          "description": "Klik kanan area peta untuk menyalin titik lintang-bujur EPSG:4326 format Lat, Lng atau GeoJSON.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m2-s07",
      "stepBadge": "Langkah 7/10",
      "src": "./assets/help/modul-2-canvas-gis-vertex/07-mode-gambar-pipa.png",
      "alt": "Alat gambar pipa aktif beserta panel parameter — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Alat gambar pipa aktif beserta panel parameter",
      "verified": true,
      "caption": "Alat gambar pipa aktif beserta panel parameter. Sorotan mencakup 1) Panel Gambar Pipa Aktif, 2) Petunjuk Interaktif.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 26.25,
          "yPct": 14.51,
          "wPct": 25.94,
          "hPct": 5.98,
          "box": {
            "top": 14.51,
            "left": 26.25,
            "width": 25.94,
            "height": 5.98
          },
          "label": "Panel Gambar Pipa Aktif",
          "description": "Atur diameter dan kekasaran awal sebelum mengklik titik mulai dan titik akhir pipa.",
          "badgePosition": "bottom-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 21.49,
          "yPct": 78.45,
          "wPct": 35.46,
          "hPct": 7.04,
          "box": {
            "top": 78.45,
            "left": 21.49,
            "width": 35.46,
            "height": 7.04
          },
          "label": "Petunjuk Interaktif",
          "description": "Panduan singkat langkah berikutnya tampil di bawah kanvas selama alat gambar aktif.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m2-s08",
      "stepBadge": "Langkah 8/10",
      "src": "./assets/help/modul-2-canvas-gis-vertex/08-zoom-elevasi-dem.png",
      "alt": "Indikator level zoom, elevasi DEM & satuan — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Indikator level zoom, elevasi DEM & satuan",
      "verified": true,
      "caption": "Indikator level zoom, elevasi DEM & satuan. Sorotan mencakup 1) Indikator Level Zoom, 2) Satuan Elevasi & Panjang.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 70.04,
          "yPct": 78.33,
          "wPct": 3.28,
          "hPct": 3.27,
          "box": {
            "top": 78.33,
            "left": 70.04,
            "width": 3.28,
            "height": 3.27
          },
          "label": "Indikator Level Zoom",
          "description": "Menunjukkan skala zoom peta saat ini untuk memudahkan pengaturan detail jaringan.",
          "badgePosition": "top-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 55.35,
          "yPct": 87.29,
          "wPct": 2.27,
          "hPct": 3.62,
          "box": {
            "top": 87.29,
            "left": 55.35,
            "width": 2.27,
            "height": 3.62
          },
          "label": "Satuan Elevasi & Panjang",
          "description": "Klik untuk menukar pembacaan meter (m) atau kaki (ft) pada indikator kursor DEM.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m2-s09",
      "stepBadge": "Langkah 9/10",
      "src": "./assets/help/modul-2-canvas-gis-vertex/09-pilih-area-massal.png",
      "alt": "Alat Pilih Area (M) untuk seleksi banyak aset — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Alat Pilih Area (M) untuk seleksi banyak aset",
      "verified": true,
      "caption": "Alat Pilih Area (M) untuk seleksi banyak aset. Tarik kotak di atas kanvas untuk memilih banyak node dan pipa sekaligus untuk pengeditan massal.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 14.26,
          "yPct": 9.09,
          "wPct": 3.2,
          "hPct": 5.15,
          "box": {
            "top": 9.09,
            "left": 14.26,
            "width": 3.2,
            "height": 5.15
          },
          "label": "Alat Pilih Area (M)",
          "description": "Tarik kotak di atas kanvas untuk memilih banyak node dan pipa sekaligus untuk pengeditan massal.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m2-s10",
      "stepBadge": "Langkah 10/10",
      "src": "./assets/help/modul-2-canvas-gis-vertex/10-tata-letak-tablet-responsif.png",
      "alt": "Tampilan responsif tablet dengan header 2 baris — Indopanet",
      "naturalWidth": 768,
      "naturalHeight": 432,
      "screenArea": "Tampilan responsif tablet dengan header 2 baris",
      "verified": true,
      "caption": "Tampilan responsif tablet dengan header 2 baris dan Mode Sentuh otomatis: bilah tombol Multi pilih muncul saat layar disentuh lalu tersembunyi otomatis setelah 15 detik tidak ada sentuhan. Sorotan mencakup 1) Header 2 Baris Simetris, 2) Kanvas Tanpa Overflow.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 0,
          "yPct": 0,
          "wPct": 100,
          "hPct": 19.56,
          "box": {
            "top": 0,
            "left": 0,
            "width": 100,
            "height": 19.56
          },
          "label": "Header 2 Baris Simetris",
          "description": "Pada layar tablet/ponsel, bilah atas otomatis dirapikan jadi dua baris seimbang agar semua tombol mudah disentuh.",
          "badgePosition": "bottom-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 5.38,
          "yPct": 18.86,
          "wPct": 94.62,
          "hPct": 65.75,
          "box": {
            "top": 18.86,
            "left": 5.38,
            "width": 94.62,
            "height": 65.75
          },
          "label": "Kanvas Tanpa Overflow",
          "description": "Area peta dan panel menyesuaikan ukuran layar tanpa terpotong ke samping.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    }
  ],
  "modul-3-asset-inspector": [
    {
      "id": "m3-s01",
      "stepBadge": "Langkah 1/10",
      "src": "./assets/help/modul-3-asset-inspector/01-inspector-kosong.png",
      "alt": "Inspector Aset kosong dengan pintasan cepat — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Inspector Aset kosong dengan pintasan cepat",
      "verified": true,
      "caption": "Inspector Aset kosong dengan pintasan cepat. Saat belum ada aset dipilih, tampil tombol cepat untuk mulai menggambar atau memilih objek.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 75.35,
          "yPct": 13.82,
          "wPct": 23.36,
          "hPct": 86.18,
          "box": {
            "top": 13.82,
            "left": 75.35,
            "width": 23.36,
            "height": 86.18
          },
          "label": "Pintasan Inspector Kosong",
          "description": "Saat belum ada aset dipilih, tampil tombol cepat untuk mulai menggambar atau memilih objek.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m3-s02",
      "stepBadge": "Langkah 2/10",
      "src": "./assets/help/modul-3-asset-inspector/02-tabel-pilih-aset.png",
      "alt": "Tabel Data untuk memilih aset langsung ke peta — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tabel Data untuk memilih aset langsung ke peta",
      "verified": true,
      "caption": "Tabel Data untuk memilih aset langsung ke peta. Klik baris mana saja di tabel untuk langsung menyorot aset di peta dan membukanya di Inspector kanan.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 5.12,
          "yPct": 67.24,
          "wPct": 70.07,
          "hPct": 32.76,
          "box": {
            "top": 67.24,
            "left": 5.12,
            "width": 70.07,
            "height": 32.76
          },
          "label": "Tabel Data Aset",
          "description": "Klik baris mana saja di tabel untuk langsung menyorot aset di peta dan membukanya di Inspector kanan.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m3-s03",
      "stepBadge": "Langkah 3/10",
      "src": "./assets/help/modul-3-asset-inspector/03-inspector-junction.png",
      "alt": "Inspector Sambungan (Junction) & hasil tekanan — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Inspector Sambungan (Junction) & hasil tekanan",
      "verified": true,
      "caption": "Inspector Sambungan (Junction) & hasil tekanan. Menampilkan Elevasi, Kebutuhan Dasar, serta hasil Tekanan dan HGL setelah simulasi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 74.18,
          "yPct": 6.59,
          "wPct": 25.7,
          "hPct": 89.04,
          "box": {
            "top": 6.59,
            "left": 74.18,
            "width": 25.7,
            "height": 89.04
          },
          "label": "Inspector Atribut Junction",
          "description": "Menampilkan Elevasi, Kebutuhan Dasar, serta hasil Tekanan dan HGL setelah simulasi.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m3-s04",
      "stepBadge": "Langkah 4/10",
      "src": "./assets/help/modul-3-asset-inspector/04-inspector-pipa.png",
      "alt": "Inspector Pipa, material, debit & kecepatan — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Inspector Pipa, material, debit & kecepatan",
      "verified": true,
      "caption": "Inspector Pipa, material, debit & kecepatan. Ubah diameter, panjang, atau kekasaran C dan pantau debit, kecepatan, serta headloss.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 74.18,
          "yPct": 6.59,
          "wPct": 25.7,
          "hPct": 89.04,
          "box": {
            "top": 6.59,
            "left": 74.18,
            "width": 25.7,
            "height": 89.04
          },
          "label": "Inspector Atribut Pipa",
          "description": "Ubah diameter, panjang, atau kekasaran C dan pantau debit, kecepatan, serta headloss.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m3-s05",
      "stepBadge": "Langkah 5/10",
      "src": "./assets/help/modul-3-asset-inspector/05-inspector-pompa.png",
      "alt": "Inspector Pompa, kurva & status operasi — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Inspector Pompa, kurva & status operasi",
      "verified": true,
      "caption": "Inspector Pompa, kurva & status operasi. Lihat kurva pompa, daya, status hidup/mati, serta hasil aliran dan head pompa.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 74.18,
          "yPct": 6.59,
          "wPct": 25.7,
          "hPct": 89.04,
          "box": {
            "top": 6.59,
            "left": 74.18,
            "width": 25.7,
            "height": 89.04
          },
          "label": "Inspector Pompa",
          "description": "Lihat kurva pompa, daya, status hidup/mati, serta hasil aliran dan head pompa.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m3-s06",
      "stepBadge": "Langkah 6/10",
      "src": "./assets/help/modul-3-asset-inspector/06-inspector-katup.png",
      "alt": "Inspector Katup (PRV/PSV/FCV/TCV) & setting — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Inspector Katup (PRV/PSV/FCV/TCV) & setting",
      "verified": true,
      "caption": "Inspector Katup (PRV/PSV/FCV/TCV) & setting. Atur tipe katup (PRV/PSV/FCV/TCV/PBV), diameter, dan nilai setting tekanan atau debit.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 74.18,
          "yPct": 6.59,
          "wPct": 25.7,
          "hPct": 89.04,
          "box": {
            "top": 6.59,
            "left": 74.18,
            "width": 25.7,
            "height": 89.04
          },
          "label": "Inspector Katup",
          "description": "Atur tipe katup (PRV/PSV/FCV/TCV/PBV), diameter, dan nilai setting tekanan atau debit.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m3-s07",
      "stepBadge": "Langkah 7/10",
      "src": "./assets/help/modul-3-asset-inspector/07-inspector-reservoir.png",
      "alt": "Inspector Reservoir & tinggi tekan total — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Inspector Reservoir & tinggi tekan total",
      "verified": true,
      "caption": "Inspector Reservoir & tinggi tekan total. Menyimpan tinggi tekan total (Total Head), koordinat geografis, dan pola head jika ada.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 74.18,
          "yPct": 6.59,
          "wPct": 25.7,
          "hPct": 89.04,
          "box": {
            "top": 6.59,
            "left": 74.18,
            "width": 25.7,
            "height": 89.04
          },
          "label": "Inspector Reservoir",
          "description": "Menyimpan tinggi tekan total (Total Head), koordinat geografis, dan pola head jika ada.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m3-s08",
      "stepBadge": "Langkah 8/10",
      "src": "./assets/help/modul-3-asset-inspector/08-inspector-tangki.png",
      "alt": "Inspector Tangki (elevasi, diameter & level air) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Inspector Tangki (elevasi, diameter & level air)",
      "verified": true,
      "caption": "Inspector Tangki (elevasi, diameter & level air). Mengatur elevasi dasar, diameter, serta level awal, minimum, dan maksimum air.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 74.18,
          "yPct": 6.59,
          "wPct": 25.7,
          "hPct": 89.04,
          "box": {
            "top": 6.59,
            "left": 74.18,
            "width": 25.7,
            "height": 89.04
          },
          "label": "Inspector Tangki",
          "description": "Mengatur elevasi dasar, diameter, serta level awal, minimum, dan maksimum air.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m3-s09",
      "stepBadge": "Langkah 9/10",
      "src": "./assets/help/modul-3-asset-inspector/09-inspector-pelanggan.png",
      "alt": "Inspector Titik Pelanggan (SR) terhubung pipa — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Inspector Titik Pelanggan (SR) terhubung pipa",
      "verified": true,
      "caption": "Inspector Titik Pelanggan (SR) terhubung pipa. Kelola sambungan rumah, hubungan pipa/node terdekat, dan beban kebutuhan pelanggan.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 74.18,
          "yPct": 6.59,
          "wPct": 25.7,
          "hPct": 89.04,
          "box": {
            "top": 6.59,
            "left": 74.18,
            "width": 25.7,
            "height": 89.04
          },
          "label": "Inspector Titik Pelanggan (SR)",
          "description": "Kelola sambungan rumah, hubungan pipa/node terdekat, dan beban kebutuhan pelanggan.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m3-s10",
      "stepBadge": "Langkah 10/10",
      "src": "./assets/help/modul-3-asset-inspector/10-panel-kanan-peta-layer.png",
      "alt": "Panel Peta & Layer untuk mengatur simbologi — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Panel Peta & Layer untuk mengatur simbologi",
      "verified": true,
      "caption": "Panel Peta & Layer untuk mengatur simbologi. Sorotan mencakup 1) Tab Peta & Layer, 2) Panel Simbologi & Layer.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 0.59,
          "yPct": 7.84,
          "wPct": 3.2,
          "hPct": 5.15,
          "box": {
            "top": 7.84,
            "left": 0.59,
            "width": 3.2,
            "height": 5.15
          },
          "label": "Tab Peta & Layer",
          "description": "Beralih ke pengaturan tampilan peta, simbologi warna node/pipa, serta elevasi DEM.",
          "badgePosition": "top-right",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 4.03,
          "yPct": 6.59,
          "wPct": 23.2,
          "hPct": 89.04,
          "box": {
            "top": 6.59,
            "left": 4.03,
            "width": 23.2,
            "height": 89.04
          },
          "label": "Panel Simbologi & Layer",
          "description": "Memudahkan penyesuaian tema warna hasil simulasi pada jaringan aktif.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    }
  ],
  "modul-4-elevation-profile": [
    {
      "id": "m4-s01",
      "stepBadge": "Langkah 1/10",
      "src": "./assets/help/modul-4-elevation-profile/01-pilih-pipa-perbukitan.png",
      "alt": "Pilih pipa di tabel untuk memeriksa profil — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Pilih pipa di tabel untuk memeriksa profil",
      "verified": true,
      "caption": "Pilih pipa di tabel untuk memeriksa profil. Buka bagian KONEKSI pada Inspector untuk mengakses tombol Profil Elevasi pipa.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 74.18,
          "yPct": 6.59,
          "wPct": 25.7,
          "hPct": 89.04,
          "box": {
            "top": 6.59,
            "left": 74.18,
            "width": 25.7,
            "height": 89.04
          },
          "label": "Inspector Pipa Terpilih",
          "description": "Buka bagian KONEKSI pada Inspector untuk mengakses tombol Profil Elevasi pipa.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m4-s02",
      "stepBadge": "Langkah 2/10",
      "src": "./assets/help/modul-4-elevation-profile/02-buka-profil-dari-inspector.png",
      "alt": "Bagian KONEKSI & tombol Profil Ketinggian — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Bagian KONEKSI & tombol Profil Ketinggian",
      "verified": true,
      "caption": "Bagian KONEKSI & tombol Profil Ketinggian. Sorotan mencakup 1) Elevasi Hulu & Hilir Pipa, 2) Tombol Profil Elevasi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 75.35,
          "yPct": 37.02,
          "wPct": 23.36,
          "hPct": 12,
          "box": {
            "top": 37.02,
            "left": 75.35,
            "width": 23.36,
            "height": 12
          },
          "label": "Elevasi Hulu & Hilir Pipa",
          "description": "Memperlihatkan perbandingan ketinggian simpul awal dan simpul akhir.",
          "badgePosition": "top-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 86.92,
          "yPct": 44.01,
          "wPct": 11.09,
          "hPct": 3.76,
          "box": {
            "top": 44.01,
            "left": 86.92,
            "width": 11.09,
            "height": 3.76
          },
          "label": "Tombol Profil Elevasi",
          "description": "Klik untuk membuka grafik kontur elevasi di sepanjang jalur pipa.",
          "badgePosition": "bottom-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m4-s03",
      "stepBadge": "Langkah 3/10",
      "src": "./assets/help/modul-4-elevation-profile/03-panel-profil-elevasi.png",
      "alt": "Panel Profil Ketinggian pipa P-TR terbuka — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Panel Profil Ketinggian pipa P-TR terbuka",
      "verified": true,
      "caption": "Panel Profil Ketinggian pipa P-TR terbuka. Menampilkan grafik elevasi tanah sepanjang jalur pipa dari node hulu hingga hilir.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 8.87,
          "yPct": 35.12,
          "wPct": 60.7,
          "hPct": 51.48,
          "box": {
            "top": 35.12,
            "left": 8.87,
            "width": 60.7,
            "height": 51.48
          },
          "label": "Panel Profil Ketinggian Pipa",
          "description": "Menampilkan grafik elevasi tanah sepanjang jalur pipa dari node hulu hingga hilir.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m4-s04",
      "stepBadge": "Langkah 4/10",
      "src": "./assets/help/modul-4-elevation-profile/04-ringkasan-statistik-elevasi.png",
      "alt": "Statistik panjang, elevasi min/maks & kelandaian — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Statistik panjang, elevasi min/maks & kelandaian",
      "verified": true,
      "caption": "Statistik panjang, elevasi min/maks & kelandaian. Mencakup panjang jalur, elevasi min/maks, serta beda tinggi untuk mendeteksi potensi air-lock.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 8.95,
          "yPct": 44.38,
          "wPct": 60.54,
          "hPct": 7.68,
          "box": {
            "top": 44.38,
            "left": 8.95,
            "width": 60.54,
            "height": 7.68
          },
          "label": "Statistik Profil Pipa",
          "description": "Mencakup panjang jalur, elevasi min/maks, serta beda tinggi untuk mendeteksi potensi air-lock.",
          "badgePosition": "bottom-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m4-s05",
      "stepBadge": "Langkah 5/10",
      "src": "./assets/help/modul-4-elevation-profile/05-grafik-kontur-svg.png",
      "alt": "Grafik kontur elevasi tanah sepanjang pipa — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Grafik kontur elevasi tanah sepanjang pipa",
      "verified": true,
      "caption": "Grafik kontur elevasi tanah sepanjang pipa. Arahkan kursor di sepanjang garis profil untuk membaca jarak dan elevasi tanah tiap titik.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 9.88,
          "yPct": 53.03,
          "wPct": 58.67,
          "hPct": 22.92,
          "box": {
            "top": 53.03,
            "left": 9.88,
            "width": 58.67,
            "height": 22.92
          },
          "label": "Grafik Profil Ketinggian",
          "description": "Arahkan kursor di sepanjang garis profil untuk membaca jarak dan elevasi tanah tiap titik.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m4-s06",
      "stepBadge": "Langkah 6/10",
      "src": "./assets/help/modul-4-elevation-profile/06-tooltip-jarak-elevasi.png",
      "alt": "Tooltip interaktif jarak, elevasi & koordinat UTM — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tooltip interaktif jarak, elevasi & koordinat UTM",
      "verified": true,
      "caption": "Tooltip interaktif jarak, elevasi & koordinat UTM. Sorotan mencakup 1) Pembacaan Titik Interaktif, 2) Tooltip Elevasi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 9.88,
          "yPct": 53.03,
          "wPct": 58.67,
          "hPct": 22.92,
          "box": {
            "top": 53.03,
            "left": 9.88,
            "width": 58.67,
            "height": 22.92
          },
          "label": "Pembacaan Titik Interaktif",
          "description": "Posisi kursor menampilkan estimasi stasiun jarak dan ketinggian permukaan lokal.",
          "badgePosition": "top-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 39.47,
          "yPct": 53.03,
          "wPct": 18.67,
          "hPct": 8.85,
          "box": {
            "top": 53.03,
            "left": 39.47,
            "width": 18.67,
            "height": 8.85
          },
          "label": "Tooltip Elevasi",
          "description": "Informasi presisi stasiun (m) dan elevasi (m) di titik yang sedang disorot.",
          "badgePosition": "bottom-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m4-s07",
      "stepBadge": "Langkah 7/10",
      "src": "./assets/help/modul-4-elevation-profile/07-sinkron-dem-utm.png",
      "alt": "Tombol Sinkron DEM & Sinkron UTM di header panel — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tombol Sinkron DEM & Sinkron UTM di header panel",
      "verified": true,
      "caption": "Tombol Sinkron DEM & Sinkron UTM di header panel. Sorotan mencakup 1) Sinkron Elevasi DEM, 2) Sinkron UTM / Panjang.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 10.04,
          "yPct": 39.84,
          "wPct": 14.14,
          "hPct": 3.85,
          "box": {
            "top": 39.84,
            "left": 10.04,
            "width": 14.14,
            "height": 3.85
          },
          "label": "Sinkron Elevasi DEM",
          "description": "Ambil ulang data ketinggian titik jalur pipa dari sumber elevasi DEM aktif.",
          "badgePosition": "bottom-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 23.95,
          "yPct": 39.7,
          "wPct": 10.23,
          "hPct": 4.13,
          "box": {
            "top": 39.7,
            "left": 23.95,
            "width": 10.23,
            "height": 4.13
          },
          "label": "Sinkron UTM / Panjang",
          "description": "Menyesuaikan koordinat & panjang pipa berdasarkan zona proyeksi UTM Indonesia.",
          "badgePosition": "bottom-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m4-s08",
      "stepBadge": "Langkah 8/10",
      "src": "./assets/help/modul-4-elevation-profile/08-deteksi-titik-maks-airlock.png",
      "alt": "Deteksi Titik Maks (potensi air-lock) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Deteksi Titik Maks (potensi air-lock)",
      "verified": true,
      "caption": "Deteksi Titik Maks (potensi air-lock). Arahkan penanda ke titik elevasi tertinggi untuk merencanakan lokasi air valve.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 33.95,
          "yPct": 39.84,
          "wPct": 13.59,
          "hPct": 3.85,
          "box": {
            "top": 39.84,
            "left": 33.95,
            "width": 13.59,
            "height": 3.85
          },
          "label": "Titik Puncak / Air-Lock",
          "description": "Arahkan penanda ke titik elevasi tertinggi untuk merencanakan lokasi air valve.",
          "badgePosition": "bottom-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m4-s09",
      "stepBadge": "Langkah 9/10",
      "src": "./assets/help/modul-4-elevation-profile/09-perlengkapan-dan-footer.png",
      "alt": "Rekomendasi aksesoris (WO/AV) & info node ujung — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Rekomendasi aksesoris (WO/AV) & info node ujung",
      "verified": true,
      "caption": "Rekomendasi aksesoris (WO/AV) & info node ujung. Sorotan mencakup 1) Rekomendasi Perlengkapan Pipa, 2) Info Node Hulu & Hilir.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 9.88,
          "yPct": 75.25,
          "wPct": 58.67,
          "hPct": 4.59,
          "box": {
            "top": 75.25,
            "left": 9.88,
            "width": 58.67,
            "height": 4.59
          },
          "label": "Rekomendasi Perlengkapan Pipa",
          "description": "Ringkasan lokasi potensial Air Valve, Washout, dan PRV sepanjang jalur.",
          "badgePosition": "top-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 9.88,
          "yPct": 79.14,
          "wPct": 58.67,
          "hPct": 6.21,
          "box": {
            "top": 79.14,
            "left": 9.88,
            "width": 58.67,
            "height": 6.21
          },
          "label": "Info Node Hulu & Hilir",
          "description": "Menampilkan ID dan elevasi titik awal serta akhir pipa secara bersebelahan.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m4-s10",
      "stepBadge": "Langkah 10/10",
      "src": "./assets/help/modul-4-elevation-profile/10-pasang-node-dan-tutup.png",
      "alt": "Tombol Pasang Node di jalur & tutup panel — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tombol Pasang Node di jalur & tutup panel",
      "verified": true,
      "caption": "Tombol Pasang Node di jalur & tutup panel. Sorotan mencakup 1) Pasang Node di Jalur, 2) Tutup Panel Profil.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 47.31,
          "yPct": 39.84,
          "wPct": 8.59,
          "hPct": 3.85,
          "box": {
            "top": 39.84,
            "left": 47.31,
            "width": 8.59,
            "height": 3.85
          },
          "label": "Pasang Node di Jalur",
          "description": "Aktifkan mode penempatan simpul baru tepat pada koordinat elevasi kritis.",
          "badgePosition": "bottom-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 55.67,
          "yPct": 39.75,
          "wPct": 2.57,
          "hPct": 4.03,
          "box": {
            "top": 39.75,
            "left": 55.67,
            "width": 2.57,
            "height": 4.03
          },
          "label": "Tutup Panel Profil",
          "description": "Kembali ke tampilan penuh peta jaringan GIS.",
          "badgePosition": "bottom-right",
          "verified": true
        }
      ]
    }
  ],
  "modul-5-data-operasional": [
    {
      "id": "m5-s01",
      "stepBadge": "Langkah 1/10",
      "src": "./assets/help/modul-5-data-operasional/01-menu-data-operasional.png",
      "alt": "Dropdown 8 pilihan menu Data Operasional — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Dropdown 8 pilihan menu Data Operasional",
      "verified": true,
      "caption": "Dropdown 8 pilihan menu Data Operasional. Sorotan mencakup 1) Ikon Data Operasional, 2) 8 Pilihan Data Operasional.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 24.57,
          "yPct": 0.83,
          "wPct": 4.45,
          "hPct": 4.59,
          "box": {
            "top": 0.83,
            "left": 24.57,
            "width": 4.45,
            "height": 4.59
          },
          "label": "Ikon Data Operasional",
          "description": "Buka menu Pola Waktu, Kurva, Pustaka Pompa/Pipa, Kontrol, Aturan, Atribut Kustom, dan Georeferensi.",
          "badgePosition": "top-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 24.57,
          "yPct": 5.28,
          "wPct": 18.2,
          "hPct": 34.45,
          "box": {
            "top": 5.28,
            "left": 24.57,
            "width": 18.2,
            "height": 34.45
          },
          "label": "8 Pilihan Data Operasional",
          "description": "Pilih jenis data operasional yang ingin diedit tanpa harus mencari di dalam pengaturan lain.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m5-s02",
      "stepBadge": "Langkah 2/10",
      "src": "./assets/help/modul-5-data-operasional/02-pola-kebutuhan-24jam.png",
      "alt": "Editor Pola Waktu (Patterns) kebutuhan 24 jam — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Editor Pola Waktu (Patterns) kebutuhan 24 jam",
      "verified": true,
      "caption": "Editor Pola Waktu (Patterns) kebutuhan 24 jam. Atur pengali kebutuhan air per jam untuk simulasi periode panjang (EPS).",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 14.65,
          "yPct": 24.93,
          "wPct": 70.7,
          "hPct": 50.14,
          "box": {
            "top": 24.93,
            "left": 14.65,
            "width": 70.7,
            "height": 50.14
          },
          "label": "Editor Pola Waktu 24 Jam",
          "description": "Atur pengali kebutuhan air per jam untuk simulasi periode panjang (EPS).",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m5-s03",
      "stepBadge": "Langkah 3/10",
      "src": "./assets/help/modul-5-data-operasional/03-kurva-pompa-dan-tangki.png",
      "alt": "Editor Kurva Karakteristik Pompa & Tangki — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Editor Kurva Karakteristik Pompa & Tangki",
      "verified": true,
      "caption": "Editor Kurva Karakteristik Pompa & Tangki. Lihat grafik dan tabel titik Debit–Head pompa, efisiensi, rugi katup, serta volume tangki.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 14.65,
          "yPct": 28.12,
          "wPct": 70.7,
          "hPct": 43.76,
          "box": {
            "top": 28.12,
            "left": 14.65,
            "width": 70.7,
            "height": 43.76
          },
          "label": "Editor Kurva Karakteristik",
          "description": "Lihat grafik dan tabel titik Debit–Head pompa, efisiensi, rugi katup, serta volume tangki.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m5-s04",
      "stepBadge": "Langkah 4/10",
      "src": "./assets/help/modul-5-data-operasional/04-pustaka-pompa.png",
      "alt": "Pustaka Pompa standar siap pakai ulang — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Pustaka Pompa standar siap pakai ulang",
      "verified": true,
      "caption": "Pustaka Pompa standar siap pakai ulang. Kelola spesifikasi dan kurva pompa standar yang bisa dipakai berulang di proyek lain.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 14.65,
          "yPct": 27.29,
          "wPct": 70.7,
          "hPct": 45.42,
          "box": {
            "top": 27.29,
            "left": 14.65,
            "width": 70.7,
            "height": 45.42
          },
          "label": "Pustaka Pompa Siap Pakai",
          "description": "Kelola spesifikasi dan kurva pompa standar yang bisa dipakai berulang di proyek lain.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m5-s05",
      "stepBadge": "Langkah 5/10",
      "src": "./assets/help/modul-5-data-operasional/05-pustaka-pipa.png",
      "alt": "Pustaka Material & Pipa (PVC, HDPE, GI, DI) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Pustaka Material & Pipa (PVC, HDPE, GI, DI)",
      "verified": true,
      "caption": "Pustaka Material & Pipa (PVC, HDPE, GI, DI). Daftar standar material pipa (PVC, HDPE, GI, Ductile Iron) beserta koefisien kekasaran.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 14.65,
          "yPct": 4.65,
          "wPct": 70.7,
          "hPct": 90.7,
          "box": {
            "top": 4.65,
            "left": 14.65,
            "width": 70.7,
            "height": 90.7
          },
          "label": "Pustaka Material & Pipa",
          "description": "Daftar standar material pipa (PVC, HDPE, GI, Ductile Iron) beserta koefisien kekasaran.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m5-s06",
      "stepBadge": "Langkah 6/10",
      "src": "./assets/help/modul-5-data-operasional/06-kontrol-sederhana-visual.png",
      "alt": "Kontrol Sederhana dalam mode visual — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Kontrol Sederhana dalam mode visual",
      "verified": true,
      "caption": "Kontrol Sederhana dalam mode visual. Atur kondisi buka/tutup pompa atau katup berdasarkan level tangki, tekanan, atau jam operasi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 14.65,
          "yPct": 20.53,
          "wPct": 70.7,
          "hPct": 58.93,
          "box": {
            "top": 20.53,
            "left": 14.65,
            "width": 70.7,
            "height": 58.93
          },
          "label": "Kontrol Sederhana (Mode Visual)",
          "description": "Atur kondisi buka/tutup pompa atau katup berdasarkan level tangki, tekanan, atau jam operasi.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m5-s07",
      "stepBadge": "Langkah 7/10",
      "src": "./assets/help/modul-5-data-operasional/07-kontrol-sederhana-teks.png",
      "alt": "Kontrol Sederhana dalam mode teks EPANET — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Kontrol Sederhana dalam mode teks EPANET",
      "verified": true,
      "caption": "Kontrol Sederhana dalam mode teks EPANET. Format asli EPANET untuk penyuntingan atau penyalinan aturan secara massal.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 14.65,
          "yPct": 28.1,
          "wPct": 70.7,
          "hPct": 43.8,
          "box": {
            "top": 28.1,
            "left": 14.65,
            "width": 70.7,
            "height": 43.8
          },
          "label": "Kontrol Sederhana (Mode Teks)",
          "description": "Format asli EPANET untuk penyuntingan atau penyalinan aturan secara massal.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m5-s08",
      "stepBadge": "Langkah 8/10",
      "src": "./assets/help/modul-5-data-operasional/08-aturan-logika-rules.png",
      "alt": "Editor Aturan logika IF–THEN–ELSE ([RULES]) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Editor Aturan logika IF–THEN–ELSE ([RULES])",
      "verified": true,
      "caption": "Editor Aturan logika IF–THEN–ELSE ([RULES]). Susun skenario operasi otomatis IF–THEN–ELSE dengan banyak syarat sekaligus.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 14.65,
          "yPct": 24.54,
          "wPct": 70.7,
          "hPct": 50.92,
          "box": {
            "top": 24.54,
            "left": 14.65,
            "width": 70.7,
            "height": 50.92
          },
          "label": "Editor Aturan ([RULES])",
          "description": "Susun skenario operasi otomatis IF–THEN–ELSE dengan banyak syarat sekaligus.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m5-s09",
      "stepBadge": "Langkah 9/10",
      "src": "./assets/help/modul-5-data-operasional/09-atribut-kustom-aset.png",
      "alt": "Atribut Kustom tambahan untuk node & pipa — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Atribut Kustom tambahan untuk node & pipa",
      "verified": true,
      "caption": "Atribut Kustom tambahan untuk node & pipa. Tambahkan kolom informasi internal (nomor aset, tahun pasang, lokasi RW) pada node/pipa.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 14.65,
          "yPct": 32.29,
          "wPct": 70.7,
          "hPct": 35.42,
          "box": {
            "top": 32.29,
            "left": 14.65,
            "width": 70.7,
            "height": 35.42
          },
          "label": "Atribut Kustom Aset",
          "description": "Tambahkan kolom informasi internal (nomor aset, tahun pasang, lokasi RW) pada node/pipa.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m5-s10",
      "stepBadge": "Langkah 10/10",
      "src": "./assets/help/modul-5-data-operasional/10-hasil-kontrol-simulasi-eps.png",
      "alt": "Simulasi pompa & tangki aktif mengikuti aturan — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Simulasi pompa & tangki aktif mengikuti aturan",
      "verified": true,
      "caption": "Simulasi pompa & tangki aktif mengikuti aturan. Sorotan mencakup 1) Hasil Kontrol Pompa & Tangki, 2) Status Jaringan Demo 06.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.1,
          "yPct": 6.73,
          "wPct": 70.23,
          "hPct": 88.76,
          "box": {
            "top": 6.73,
            "left": 4.1,
            "width": 70.23,
            "height": 88.76
          },
          "label": "Hasil Kontrol Pompa & Tangki",
          "description": "Demo 06 menunjukkan respons level tangki dan aliran pompa terhadap pola serta kontrol otomatis.",
          "badgePosition": "top-right",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 0,
          "yPct": 95.9,
          "wPct": 10.04,
          "hPct": 4.1,
          "box": {
            "top": 95.9,
            "left": 0,
            "width": 10.04,
            "height": 4.1
          },
          "label": "Status Jaringan Demo 06",
          "description": "Seluruh aturan operasional otomatis dihitung langsung oleh mesin EPANET 2.2 WASM.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    }
  ],
  "modul-6-simulation-eps-report": [
    {
      "id": "m6-s01",
      "stepBadge": "Langkah 1/10",
      "src": "./assets/help/modul-6-simulation-eps-report/01-modal-15-demo-simulasi.png",
      "alt": "Modal 15 Demo Simulasi Belajar lintas zona UTM — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Modal 15 Demo Simulasi Belajar lintas zona UTM",
      "verified": true,
      "caption": "Modal 15 Demo Simulasi Belajar lintas zona UTM. Sorotan mencakup 1) Pilihan 15 Jaringan Demo, 2) Muat & Simulasikan.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 25.04,
          "yPct": 21.53,
          "wPct": 49.92,
          "hPct": 6.26,
          "box": {
            "top": 21.53,
            "left": 25.04,
            "width": 49.92,
            "height": 6.26
          },
          "label": "Pilihan 15 Jaringan Demo",
          "description": "Pilih kasus gravitasi, pompa, katup, kualitas air, hingga SPAM multi-zona (17 zona UTM Indonesia).",
          "badgePosition": "top-right",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 61.53,
          "yPct": 87.77,
          "wPct": 13.43,
          "hPct": 5.14,
          "box": {
            "top": 87.77,
            "left": 61.53,
            "width": 13.43,
            "height": 5.14
          },
          "label": "Muat & Simulasikan",
          "description": "Buka jaringan contoh ke kanvas dan langsung hitung dengan EPANET 2.2 WASM.",
          "badgePosition": "bottom-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m6-s02",
      "stepBadge": "Langkah 2/10",
      "src": "./assets/help/modul-6-simulation-eps-report/02-pengaturan-umum-waktu.png",
      "alt": "Pengaturan Simulasi: 14 sub-bagian Umum & Waktu — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Pengaturan Simulasi: 14 sub-bagian Umum & Waktu",
      "verified": true,
      "caption": "Pengaturan Simulasi: 14 sub-bagian Umum & Waktu. Sorotan mencakup 1) 14 Sub-Bagian Pengaturan, 2) Parameter Simulasi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 20.82,
          "yPct": 12.15,
          "wPct": 15.7,
          "hPct": 75.42,
          "box": {
            "top": 12.15,
            "left": 20.82,
            "width": 15.7,
            "height": 75.42
          },
          "label": "14 Sub-Bagian Pengaturan",
          "description": "Navigasi cepat antara Umum, Waktu, Kebutuhan (DDA/PDA), Hidraulika, Kualitas Air, dan Energi.",
          "badgePosition": "top-right",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 35.82,
          "yPct": 12.15,
          "wPct": 43.36,
          "hPct": 75.42,
          "box": {
            "top": 12.15,
            "left": 35.82,
            "width": 43.36,
            "height": 75.42
          },
          "label": "Parameter Simulasi",
          "description": "Atur satuan debit (LPS/GPM), rumus headloss, dan durasi simulasi EPS 24–48 jam.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m6-s03",
      "stepBadge": "Langkah 3/10",
      "src": "./assets/help/modul-6-simulation-eps-report/03-pengaturan-kebutuhan-dda-pda.png",
      "alt": "Pengaturan Kebutuhan: pilihan model DDA / PDA — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Pengaturan Kebutuhan: pilihan model DDA / PDA",
      "verified": true,
      "caption": "Pengaturan Kebutuhan: pilihan model DDA / PDA. Pilih Demand Driven (DDA) atau Pressure Driven (PDA) beserta ambang tekanan layanan.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 35.82,
          "yPct": 12.15,
          "wPct": 43.36,
          "hPct": 75.42,
          "box": {
            "top": 12.15,
            "left": 35.82,
            "width": 43.36,
            "height": 75.42
          },
          "label": "Model Kebutuhan DDA / PDA",
          "description": "Pilih Demand Driven (DDA) atau Pressure Driven (PDA) beserta ambang tekanan layanan.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m6-s04",
      "stepBadge": "Langkah 4/10",
      "src": "./assets/help/modul-6-simulation-eps-report/04-pengaturan-hidraulika.png",
      "alt": "Pengaturan Hidraulika: rumus headloss & konvergensi — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Pengaturan Hidraulika: rumus headloss & konvergensi",
      "verified": true,
      "caption": "Pengaturan Hidraulika: rumus headloss & konvergensi. Konfigurasi rumus Hazen-Williams, Darcy-Weisbach, atau Chezy-Manning serta batas konvergensi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 35.82,
          "yPct": 12.15,
          "wPct": 43.36,
          "hPct": 75.42,
          "box": {
            "top": 12.15,
            "left": 35.82,
            "width": 43.36,
            "height": 75.42
          },
          "label": "Opsi Hidraulika & Headloss",
          "description": "Konfigurasi rumus Hazen-Williams, Darcy-Weisbach, atau Chezy-Manning serta batas konvergensi.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m6-s05",
      "stepBadge": "Langkah 5/10",
      "src": "./assets/help/modul-6-simulation-eps-report/05-pengaturan-energi-tarif.png",
      "alt": "Pengaturan Energi, efisiensi pompa & tarif listrik — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Pengaturan Energi, efisiensi pompa & tarif listrik",
      "verified": true,
      "caption": "Pengaturan Energi, efisiensi pompa & tarif listrik. Atur efisiensi pompa bawaan, tarif listrik (Rp/kWh), dan biaya daya untuk laporan energi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 35.82,
          "yPct": 12.15,
          "wPct": 43.36,
          "hPct": 75.42,
          "box": {
            "top": 12.15,
            "left": 35.82,
            "width": 43.36,
            "height": 75.42
          },
          "label": "Parameter Energi & Tarif Pompa",
          "description": "Atur efisiensi pompa bawaan, tarif listrik (Rp/kWh), dan biaya daya untuk laporan energi.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m6-s06",
      "stepBadge": "Langkah 6/10",
      "src": "./assets/help/modul-6-simulation-eps-report/06-laporan-tab-rpt.png",
      "alt": "Laporan Simulasi Tab 1: teks .rpt interaktif — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Laporan Simulasi Tab 1: teks .rpt interaktif",
      "verified": true,
      "caption": "Laporan Simulasi Tab 1: teks .rpt interaktif. Sorotan mencakup 1) Tab Laporan .RPT, 2) Unduh .rpt.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 13.01,
          "yPct": 25.3,
          "wPct": 15.54,
          "hPct": 4.77,
          "box": {
            "top": 25.3,
            "left": 13.01,
            "width": 15.54,
            "height": 4.77
          },
          "label": "Tab Laporan .RPT",
          "description": "Menampilkan laporan asli EPANET 2.2 dengan tautan ID aset dan seksi yang bisa diklik.",
          "badgePosition": "bottom-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 21.21,
          "yPct": 92.57,
          "wPct": 8.98,
          "hPct": 4.86,
          "box": {
            "top": 92.57,
            "left": 21.21,
            "width": 8.98,
            "height": 4.86
          },
          "label": "Unduh .rpt",
          "description": "Simpan laporan teks diagnostik penuh ke komputer Anda.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m6-s07",
      "stepBadge": "Langkah 7/10",
      "src": "./assets/help/modul-6-simulation-eps-report/07-laporan-tab-iwa.png",
      "alt": "Laporan Simulasi Tab 2: Neraca Air IWA & NRW — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Laporan Simulasi Tab 2: Neraca Air IWA & NRW",
      "verified": true,
      "caption": "Laporan Simulasi Tab 2: Neraca Air IWA & NRW. Ringkasan konsumsi resmi, kehilangan air semu/fisik, dan perhitungan NRW otomatis.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 28.17,
          "yPct": 25.3,
          "wPct": 13.9,
          "hPct": 4.77,
          "box": {
            "top": 25.3,
            "left": 28.17,
            "width": 13.9,
            "height": 4.77
          },
          "label": "Tab Neraca Air IWA",
          "description": "Ringkasan konsumsi resmi, kehilangan air semu/fisik, dan perhitungan NRW otomatis.",
          "badgePosition": "bottom-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m6-s08",
      "stepBadge": "Langkah 8/10",
      "src": "./assets/help/modul-6-simulation-eps-report/08-laporan-tab-dma-sensor.png",
      "alt": "Laporan Simulasi Tab 3: DMA & rekomendasi sensor — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Laporan Simulasi Tab 3: DMA & rekomendasi sensor",
      "verified": true,
      "caption": "Laporan Simulasi Tab 3: DMA & rekomendasi sensor. Evaluasi keseimbangan zona pelayanan (DMA) dan rekomendasi titik penempatan sensor tekanan/aliran.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 41.68,
          "yPct": 25.3,
          "wPct": 10.31,
          "hPct": 4.77,
          "box": {
            "top": 25.3,
            "left": 41.68,
            "width": 10.31,
            "height": 4.77
          },
          "label": "Tab DMA & Sensor",
          "description": "Evaluasi keseimbangan zona pelayanan (DMA) dan rekomendasi titik penempatan sensor tekanan/aliran.",
          "badgePosition": "bottom-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m6-s09",
      "stepBadge": "Langkah 9/10",
      "src": "./assets/help/modul-6-simulation-eps-report/09-laporan-tab-energi.png",
      "alt": "Laporan Simulasi Tab 4: Energi Pompa & biaya — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Laporan Simulasi Tab 4: Energi Pompa & biaya",
      "verified": true,
      "caption": "Laporan Simulasi Tab 4: Energi Pompa & biaya. Estimasi pemakaian daya (kWh), efisiensi pompa, dan biaya listrik harian/bulanan.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 51.6,
          "yPct": 25.3,
          "wPct": 10.31,
          "hPct": 4.77,
          "box": {
            "top": 25.3,
            "left": 51.6,
            "width": 10.31,
            "height": 4.77
          },
          "label": "Tab Energi Pompa",
          "description": "Estimasi pemakaian daya (kWh), efisiensi pompa, dan biaya listrik harian/bulanan.",
          "badgePosition": "bottom-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m6-s10",
      "stepBadge": "Langkah 10/10",
      "src": "./assets/help/modul-6-simulation-eps-report/10-laporan-tab-kualitas-air.png",
      "alt": "Laporan Simulasi Tab 5: Kualitas Air & konsentrasi — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Laporan Simulasi Tab 5: Kualitas Air & konsentrasi",
      "verified": true,
      "caption": "Laporan Simulasi Tab 5: Kualitas Air & konsentrasi. Pantau sisa disinfektan, umur air, serta sebaran konsentrasi sepanjang periode simulasi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 61.53,
          "yPct": 25.3,
          "wPct": 9.05,
          "hPct": 4.77,
          "box": {
            "top": 25.3,
            "left": 61.53,
            "width": 9.05,
            "height": 4.77
          },
          "label": "Tab Kualitas Air",
          "description": "Pantau sisa disinfektan, umur air, serta sebaran konsentrasi sepanjang periode simulasi.",
          "badgePosition": "bottom-right",
          "verified": true
        }
      ]
    }
  ],
  "modul-7-peta-dem-simbologi-utm": [
    {
      "id": "m7-s01",
      "stepBadge": "Langkah 1/10",
      "src": "./assets/help/modul-7-peta-dem-simbologi-utm/01-simbologi-node-dan-tema.png",
      "alt": "Simbologi Node berdasarkan hasil & tema warna — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Simbologi Node berdasarkan hasil & tema warna",
      "verified": true,
      "caption": "Simbologi Node berdasarkan hasil & tema warna. Pilih atribut pewarnaan node (Tekanan, Elevasi, Kebutuhan), skala warna, dan simpan sebagai Tema.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.03,
          "yPct": 6.59,
          "wPct": 23.2,
          "hPct": 89.04,
          "box": {
            "top": 6.59,
            "left": 4.03,
            "width": 23.2,
            "height": 89.04
          },
          "label": "Simbologi Node & Tema",
          "description": "Pilih atribut pewarnaan node (Tekanan, Elevasi, Kebutuhan), skala warna, dan simpan sebagai Tema.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m7-s02",
      "stepBadge": "Langkah 2/10",
      "src": "./assets/help/modul-7-peta-dem-simbologi-utm/02-simbologi-tautan-dan-legenda.png",
      "alt": "Simbologi Tautan pipa & legenda aktif di peta — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Simbologi Tautan pipa & legenda aktif di peta",
      "verified": true,
      "caption": "Simbologi Tautan pipa & legenda aktif di peta. Sorotan mencakup 1) Simbologi Tautan / Pipa, 2) Legenda Aktif di Peta.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.03,
          "yPct": 6.59,
          "wPct": 23.2,
          "hPct": 89.04,
          "box": {
            "top": 6.59,
            "left": 4.03,
            "width": 23.2,
            "height": 89.04
          },
          "label": "Simbologi Tautan / Pipa",
          "description": "Atur warna dan ketebalan pipa berdasarkan debit, kecepatan, atau kehilangan tekan.",
          "badgePosition": "top-right",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 28.01,
          "yPct": 15.62,
          "wPct": 17.89,
          "hPct": 22.92,
          "box": {
            "top": 15.62,
            "left": 28.01,
            "width": 17.89,
            "height": 22.92
          },
          "label": "Legenda Aktif di Peta",
          "description": "Menampilkan rentang warna hasil simulasi secara langsung di atas kanvas.",
          "badgePosition": "bottom-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m7-s03",
      "stepBadge": "Langkah 3/10",
      "src": "./assets/help/modul-7-peta-dem-simbologi-utm/03-heatmap-kontur-idw.png",
      "alt": "Heatmap & garis kontur IDW di atas kanvas — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Heatmap & garis kontur IDW di atas kanvas",
      "verified": true,
      "caption": "Heatmap & garis kontur IDW di atas kanvas. Sorotan mencakup 1) Pengaturan Heatmap & Kontur, 2) Overlay Heatmap pada Kanvas.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 5.2,
          "yPct": 51.13,
          "wPct": 20.85,
          "hPct": 4.45,
          "box": {
            "top": 51.13,
            "left": 5.2,
            "width": 20.85,
            "height": 4.45
          },
          "label": "Pengaturan Heatmap & Kontur",
          "description": "Aktifkan gradasi warna dan garis kontur tekanan atau elevasi di seluruh area layanan.",
          "badgePosition": "top-right",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 27.07,
          "yPct": 6.73,
          "wPct": 47.26,
          "hPct": 88.76,
          "box": {
            "top": 6.73,
            "left": 27.07,
            "width": 47.26,
            "height": 88.76
          },
          "label": "Overlay Heatmap pada Kanvas",
          "description": "Memudahkan melihat zona bertekanan rendah maupun tinggi secara visual.",
          "badgePosition": "bottom-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m7-s04",
      "stepBadge": "Langkah 4/10",
      "src": "./assets/help/modul-7-peta-dem-simbologi-utm/04-label-anotasi-peta.png",
      "alt": "Anotasi Label Peta bebas di koordinat nyata — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Anotasi Label Peta bebas di koordinat nyata",
      "verified": true,
      "caption": "Anotasi Label Peta bebas di koordinat nyata. Tambahkan teks keterangan bebas langsung di koordinat peta untuk kebutuhan laporan dan cetak.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 5.2,
          "yPct": 87.31,
          "wPct": 20.85,
          "hPct": 12.69,
          "box": {
            "top": 87.31,
            "left": 5.2,
            "width": 20.85,
            "height": 12.69
          },
          "label": "Anotasi Label Peta",
          "description": "Tambahkan teks keterangan bebas langsung di koordinat peta untuk kebutuhan laporan dan cetak.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m7-s05",
      "stepBadge": "Langkah 5/10",
      "src": "./assets/help/modul-7-peta-dem-simbologi-utm/05-filter-map-query.png",
      "alt": "Filter kondisi Map Query (tekanan/kecepatan) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Filter kondisi Map Query (tekanan/kecepatan)",
      "verified": true,
      "caption": "Filter kondisi Map Query (tekanan/kecepatan). Saring node atau pipa berdasarkan ambang tekanan, kecepatan, atau diameter secara instan.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 5.2,
          "yPct": 33.05,
          "wPct": 20.85,
          "hPct": 35.56,
          "box": {
            "top": 33.05,
            "left": 5.2,
            "width": 20.85,
            "height": 35.56
          },
          "label": "Filter Kondisi (Map Query)",
          "description": "Saring node atau pipa berdasarkan ambang tekanan, kecepatan, atau diameter secara instan.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m7-s06",
      "stepBadge": "Langkah 6/10",
      "src": "./assets/help/modul-7-peta-dem-simbologi-utm/06-proyeksi-utm-nkri.png",
      "alt": "Sinkron CRS tampilan & 17 zona UTM Indonesia — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Sinkron CRS tampilan & 17 zona UTM Indonesia",
      "verified": true,
      "caption": "Sinkron CRS tampilan & 17 zona UTM Indonesia. Sorotan mencakup 1) Sinkron CRS Tampilan, 2) Sinkron Zona UTM (17 Zona).",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 20.27,
          "yPct": 44.63,
          "wPct": 5.78,
          "hPct": 3.38,
          "box": {
            "top": 44.63,
            "left": 20.27,
            "width": 5.78,
            "height": 3.38
          },
          "label": "Sinkron CRS Tampilan",
          "description": "Beralih antara WGS84 (EPSG:4326) dan koordinat meter UTM setempat.",
          "badgePosition": "top-right",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 20.27,
          "yPct": 52.45,
          "wPct": 5.78,
          "hPct": 3.39,
          "box": {
            "top": 52.45,
            "left": 20.27,
            "width": 5.78,
            "height": 3.39
          },
          "label": "Sinkron Zona UTM (17 Zona)",
          "description": "Menyesuaikan 17 zona UTM wilayah Indonesia (46N–54S) agar perhitungan panjang pipa akurat.",
          "badgePosition": "bottom-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m7-s07",
      "stepBadge": "Langkah 7/10",
      "src": "./assets/help/modul-7-peta-dem-simbologi-utm/07-basemap-satelit-overzoom.png",
      "alt": "Menu 7 basemap dengan over-zoom maxZoom: 24 — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Menu 7 basemap dengan over-zoom maxZoom: 24",
      "verified": true,
      "caption": "Menu 7 basemap dengan over-zoom maxZoom: 24. Pilih Monochrome, OpenStreetMap, Dark Canvas, Satelit, Hybrid, Topo, atau Grid CAD (maxZoom: 24).",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 5.04,
          "yPct": 55.62,
          "wPct": 16.95,
          "hPct": 29.87,
          "box": {
            "top": 55.62,
            "left": 5.04,
            "width": 16.95,
            "height": 29.87
          },
          "label": "Daftar 7 Lapisan Peta Dasar",
          "description": "Pilih Monochrome, OpenStreetMap, Dark Canvas, Satelit, Hybrid, Topo, atau Grid CAD (maxZoom: 24).",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m7-s08",
      "stepBadge": "Langkah 8/10",
      "src": "./assets/help/modul-7-peta-dem-simbologi-utm/08-layout-cetak-peta.png",
      "alt": "Pratinjau Layout Cetak Peta A3 Lanskap WYSIWYG — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Pratinjau Layout Cetak Peta A3 Lanskap WYSIWYG",
      "verified": true,
      "caption": "Pratinjau Layout Cetak Peta A3 Lanskap WYSIWYG. Tampilan nyata peta lengkap dengan kop gambar, legenda, skala grafis, dan grid koordinat.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 35.89,
          "yPct": 22.32,
          "wPct": 54.78,
          "hPct": 68.7,
          "box": {
            "top": 22.32,
            "left": 35.89,
            "width": 54.78,
            "height": 68.7
          },
          "label": "Pratinjau Lembar Cetak WYSIWYG",
          "description": "Tampilan nyata peta lengkap dengan kop gambar, legenda, skala grafis, dan grid koordinat.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m7-s09",
      "stepBadge": "Langkah 9/10",
      "src": "./assets/help/modul-7-peta-dem-simbologi-utm/09-pengaturan-kop-dan-ukuran.png",
      "alt": "Ganti orientasi kertas Potret & pengaturan kop — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Ganti orientasi kertas Potret & pengaturan kop",
      "verified": true,
      "caption": "Ganti orientasi kertas Potret & pengaturan kop. Ubah ukuran kertas A4/A3/A2, orientasi lanskap/potret, serta unduh langsung ke PNG atau PDF.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 0.9,
          "yPct": 2.65,
          "wPct": 98.2,
          "hPct": 94.7,
          "box": {
            "top": 2.65,
            "left": 0.9,
            "width": 98.2,
            "height": 94.7
          },
          "label": "Pengaturan Ukuran & Ekspor",
          "description": "Ubah ukuran kertas A4/A3/A2, orientasi lanskap/potret, serta unduh langsung ke PNG atau PDF.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m7-s10",
      "stepBadge": "Langkah 10/10",
      "src": "./assets/help/modul-7-peta-dem-simbologi-utm/10-tombol-cetak-dan-peta-final.png",
      "alt": "Tombol cetak peta cepat & hasil peta siap lapor — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tombol cetak peta cepat & hasil peta siap lapor",
      "verified": true,
      "caption": "Tombol cetak peta cepat & hasil peta siap lapor. Sorotan mencakup 1) Pintasan Layout Cetak Peta, 2) Jaringan Siap Cetak.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 41.13,
          "yPct": 0.83,
          "wPct": 2.89,
          "hPct": 4.59,
          "box": {
            "top": 0.83,
            "left": 41.13,
            "width": 2.89,
            "height": 4.59
          },
          "label": "Pintasan Layout Cetak Peta",
          "description": "Dapat diakses kapan saja dari bilah atas untuk menghasilkan peta laporan siap cetak.",
          "badgePosition": "bottom-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 4.1,
          "yPct": 6.73,
          "wPct": 70.23,
          "hPct": 88.76,
          "box": {
            "top": 6.73,
            "left": 4.1,
            "width": 70.23,
            "height": 88.76
          },
          "label": "Jaringan Siap Cetak",
          "description": "Peta aktif dengan tema warna, legenda, dan proyeksi UTM yang telah disinkronkan.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    }
  ],
  "modul-8-bottom-analysis-scenarios": [
    {
      "id": "m8-s01",
      "stepBadge": "Langkah 1/10",
      "src": "./assets/help/modul-8-bottom-analysis-scenarios/01-tabel-data-pipa-autosizing.png",
      "alt": "Panel Bawah Tab Tabel Data Pipa & Saran Ø — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Panel Bawah Tab Tabel Data Pipa & Saran Ø",
      "verified": true,
      "caption": "Panel Bawah Tab Tabel Data Pipa & Saran Ø. Sorotan mencakup 1) Tabel Data Pipa & Saran Ø, 2) Terapkan Ø Otomatis.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 5.12,
          "yPct": 67.24,
          "wPct": 89.89,
          "hPct": 32.76,
          "box": {
            "top": 67.24,
            "left": 5.12,
            "width": 89.89,
            "height": 32.76
          },
          "label": "Tabel Data Pipa & Saran Ø",
          "description": "Edit diameter, material, dan panjang langsung di sel serta lihat saran ukuran ekonomis otomatis.",
          "badgePosition": "top-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 9.73,
          "yPct": 62.06,
          "wPct": 13.35,
          "hPct": 4.12,
          "box": {
            "top": 62.06,
            "left": 9.73,
            "width": 13.35,
            "height": 4.12
          },
          "label": "Terapkan Ø Otomatis",
          "description": "Ubah seluruh pipa sesuai rekomendasi kecepatan dan kehilangan tekan sekaligus.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m8-s02",
      "stepBadge": "Langkah 2/10",
      "src": "./assets/help/modul-8-bottom-analysis-scenarios/02-tab-profil-hgl.png",
      "alt": "Tab Profil HGL (garis energi & elevasi tanah) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tab Profil HGL (garis energi & elevasi tanah)",
      "verified": true,
      "caption": "Tab Profil HGL (garis energi & elevasi tanah). Bandingkan elevasi tanah, garis energi hidraulik (HGL), dan sisa tekanan antar node.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.03,
          "yPct": 50.48,
          "wPct": 70.38,
          "hPct": 45.15,
          "box": {
            "top": 50.48,
            "left": 4.03,
            "width": 70.38,
            "height": 45.15
          },
          "label": "Tab Profil Garis Energi (HGL)",
          "description": "Bandingkan elevasi tanah, garis energi hidraulik (HGL), dan sisa tekanan antar node.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m8-s03",
      "stepBadge": "Langkah 3/10",
      "src": "./assets/help/modul-8-bottom-analysis-scenarios/03-tab-grafik-waktu-eps.png",
      "alt": "Tab Grafik Waktu (Time-Series 24 jam EPS) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tab Grafik Waktu (Time-Series 24 jam EPS)",
      "verified": true,
      "caption": "Tab Grafik Waktu (Time-Series 24 jam EPS). Pantau perubahan tekanan, debit, kecepatan, atau level tangki selama 24 jam simulasi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.03,
          "yPct": 50.48,
          "wPct": 70.38,
          "hPct": 45.15,
          "box": {
            "top": 50.48,
            "left": 4.03,
            "width": 70.38,
            "height": 45.15
          },
          "label": "Grafik Waktu (Time-Series)",
          "description": "Pantau perubahan tekanan, debit, kecepatan, atau level tangki selama 24 jam simulasi.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m8-s04",
      "stepBadge": "Langkah 4/10",
      "src": "./assets/help/modul-8-bottom-analysis-scenarios/04-grafik-distribusi-frekuensi.png",
      "alt": "Mode Distribusi Frekuensi pada Grafik Waktu — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Mode Distribusi Frekuensi pada Grafik Waktu",
      "verified": true,
      "caption": "Mode Distribusi Frekuensi pada Grafik Waktu. Melihat seberapa sering tekanan atau kecepatan memenuhi rentang layanan yang diharapkan.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.03,
          "yPct": 50.48,
          "wPct": 70.38,
          "hPct": 45.15,
          "box": {
            "top": 50.48,
            "left": 4.03,
            "width": 70.38,
            "height": 45.15
          },
          "label": "Distribusi Frekuensi",
          "description": "Melihat seberapa sering tekanan atau kecepatan memenuhi rentang layanan yang diharapkan.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m8-s05",
      "stepBadge": "Langkah 5/10",
      "src": "./assets/help/modul-8-bottom-analysis-scenarios/05-tab-aliran-pemadam.png",
      "alt": "Tab Aliran Pemadam (Fire Flow) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tab Aliran Pemadam (Fire Flow)",
      "verified": true,
      "caption": "Tab Aliran Pemadam (Fire Flow). Uji kapasitas debit hydrant maksimum pada setiap simpul sambil menjaga tekanan sisa minimum.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.03,
          "yPct": 50.48,
          "wPct": 70.38,
          "hPct": 45.15,
          "box": {
            "top": 50.48,
            "left": 4.03,
            "width": 70.38,
            "height": 45.15
          },
          "label": "Analisis Aliran Pemadam (Fire Flow)",
          "description": "Uji kapasitas debit hydrant maksimum pada setiap simpul sambil menjaga tekanan sisa minimum.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m8-s06",
      "stepBadge": "Langkah 6/10",
      "src": "./assets/help/modul-8-bottom-analysis-scenarios/06-tab-kekritisan-katup.png",
      "alt": "Tab Kekritisan Katup (Valve Criticality) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tab Kekritisan Katup (Valve Criticality)",
      "verified": true,
      "caption": "Tab Kekritisan Katup (Valve Criticality). Mengidentifikasi segmen pipa dan jumlah pelanggan terdampak bila satu katup atau pipa ditutup.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.03,
          "yPct": 50.48,
          "wPct": 70.38,
          "hPct": 45.15,
          "box": {
            "top": 50.48,
            "left": 4.03,
            "width": 70.38,
            "height": 45.15
          },
          "label": "Analisis Kekritisan Katup",
          "description": "Mengidentifikasi segmen pipa dan jumlah pelanggan terdampak bila satu katup atau pipa ditutup.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m8-s07",
      "stepBadge": "Langkah 7/10",
      "src": "./assets/help/modul-8-bottom-analysis-scenarios/07-tab-kalibrasi-lapangan.png",
      "alt": "Tab Kalibrasi model vs data lapangan — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tab Kalibrasi model vs data lapangan",
      "verified": true,
      "caption": "Tab Kalibrasi model vs data lapangan. Bandingkan tekanan/debit hasil simulasi terhadap data pengukuran lapangan untuk menilai akurasi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.03,
          "yPct": 50.48,
          "wPct": 70.38,
          "hPct": 45.15,
          "box": {
            "top": 50.48,
            "left": 4.03,
            "width": 70.38,
            "height": 45.15
          },
          "label": "Tab Kalibrasi Model",
          "description": "Bandingkan tekanan/debit hasil simulasi terhadap data pengukuran lapangan untuk menilai akurasi.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m8-s08",
      "stepBadge": "Langkah 8/10",
      "src": "./assets/help/modul-8-bottom-analysis-scenarios/08-tab-darurat-ai.png",
      "alt": "Tab Darurat AI (simulasi skenario gangguan) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tab Darurat AI (simulasi skenario gangguan)",
      "verified": true,
      "caption": "Tab Darurat AI (simulasi skenario gangguan). Uji skenario kebocoran pipa besar, pompa mati, atau kebakaran dan lihat rencana isolasi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.03,
          "yPct": 50.48,
          "wPct": 70.38,
          "hPct": 45.15,
          "box": {
            "top": 50.48,
            "left": 4.03,
            "width": 70.38,
            "height": 45.15
          },
          "label": "Simulasi Darurat AI",
          "description": "Uji skenario kebocoran pipa besar, pompa mati, atau kebakaran dan lihat rencana isolasi.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m8-s09",
      "stepBadge": "Langkah 9/10",
      "src": "./assets/help/modul-8-bottom-analysis-scenarios/09-tab-skenario-perbandingan.png",
      "alt": "Tab Skenario topologi & kebutuhan air — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tab Skenario topologi & kebutuhan air",
      "verified": true,
      "caption": "Tab Skenario topologi & kebutuhan air. Buat cabang skenario topologi atau kebutuhan air (Demand Scenarios) tanpa merusak model utama.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.03,
          "yPct": 50.48,
          "wPct": 70.38,
          "hPct": 45.15,
          "box": {
            "top": 50.48,
            "left": 4.03,
            "width": 70.38,
            "height": 45.15
          },
          "label": "Tab Manajemen Skenario",
          "description": "Buat cabang skenario topologi atau kebutuhan air (Demand Scenarios) tanpa merusak model utama.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m8-s10",
      "stepBadge": "Langkah 10/10",
      "src": "./assets/help/modul-8-bottom-analysis-scenarios/10-tab-rab-boq-biaya.png",
      "alt": "Tab RAB / BoQ & estimasi biaya pipa — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tab RAB / BoQ & estimasi biaya pipa",
      "verified": true,
      "caption": "Tab RAB / BoQ & estimasi biaya pipa. Hitung estimasi kebutuhan pipa, aksesoris, galian, dan rencana biaya langsung dari model aktif.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.03,
          "yPct": 50.48,
          "wPct": 70.38,
          "hPct": 45.15,
          "box": {
            "top": 50.48,
            "left": 4.03,
            "width": 70.38,
            "height": 45.15
          },
          "label": "Tab RAB / BoQ & Umur Pipa",
          "description": "Hitung estimasi kebutuhan pipa, aksesoris, galian, dan rencana biaya langsung dari model aktif.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    }
  ],
  "modul-9-left-review-collections-scripts": [
    {
      "id": "m9-s01",
      "stepBadge": "Langkah 1/10",
      "src": "./assets/help/modul-9-left-review-collections-scripts/01-panel-tinjauan-jaringan.png",
      "alt": "Panel Kiri: Tinjauan Jaringan & audit topologi — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Panel Kiri: Tinjauan Jaringan & audit topologi",
      "verified": true,
      "caption": "Panel Kiri: Tinjauan Jaringan & audit topologi. Menampilkan hasil audit topologi otomatis untuk mendeteksi pipa putus, node terisolasi, dan duplikat.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.03,
          "yPct": 6.59,
          "wPct": 23.2,
          "hPct": 89.04,
          "box": {
            "top": 6.59,
            "left": 4.03,
            "width": 23.2,
            "height": 89.04
          },
          "label": "Panel Tinjauan Jaringan",
          "description": "Menampilkan hasil audit topologi otomatis untuk mendeteksi pipa putus, node terisolasi, dan duplikat.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m9-s02",
      "stepBadge": "Langkah 2/10",
      "src": "./assets/help/modul-9-left-review-collections-scripts/02-audit-teknis-spam.png",
      "alt": "Rincian hasil Audit Teknis SPAM — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Rincian hasil Audit Teknis SPAM",
      "verified": true,
      "caption": "Rincian hasil Audit Teknis SPAM. Mengecek kecepatan, tekanan layanan, dan kelengkapan pipa agar siap dievaluasi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 5.28,
          "yPct": 59.2,
          "wPct": 20.7,
          "hPct": 5.33,
          "box": {
            "top": 59.2,
            "left": 5.28,
            "width": 20.7,
            "height": 5.33
          },
          "label": "Audit Teknis Jaringan",
          "description": "Mengecek kecepatan, tekanan layanan, dan kelengkapan pipa agar siap dievaluasi.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m9-s03",
      "stepBadge": "Langkah 3/10",
      "src": "./assets/help/modul-9-left-review-collections-scripts/03-penyederhanaan-skeletonisasi.png",
      "alt": "Pratinjau Skeletonisasi jaringan & konservasi demand — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Pratinjau Skeletonisasi jaringan & konservasi demand",
      "verified": true,
      "caption": "Pratinjau Skeletonisasi jaringan & konservasi demand. Pratinjau pemangkasan cabang buntu atau penggabungan pipa seri sebelum diterapkan.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 5.28,
          "yPct": 64.11,
          "wPct": 20.7,
          "hPct": 29.28,
          "box": {
            "top": 64.11,
            "left": 5.28,
            "width": 20.7,
            "height": 29.28
          },
          "label": "Skeletonisasi Jaringan",
          "description": "Pratinjau pemangkasan cabang buntu atau penggabungan pipa seri sebelum diterapkan.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m9-s04",
      "stepBadge": "Langkah 4/10",
      "src": "./assets/help/modul-9-left-review-collections-scripts/04-tab-koleksi-zona-pelanggan.png",
      "alt": "Tab Koleksi, ringkasan zona DMA & bookmark — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tab Koleksi, ringkasan zona DMA & bookmark",
      "verified": true,
      "caption": "Tab Koleksi, ringkasan zona DMA & bookmark. Simpan kelompok seleksi aset berulang, pantau ringkasan zona DMA, serta bookmark tampilan peta.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.03,
          "yPct": 6.59,
          "wPct": 23.2,
          "hPct": 89.04,
          "box": {
            "top": 6.59,
            "left": 4.03,
            "width": 23.2,
            "height": 89.04
          },
          "label": "Tab Koleksi, Zona & Bookmark",
          "description": "Simpan kelompok seleksi aset berulang, pantau ringkasan zona DMA, serta bookmark tampilan peta.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m9-s05",
      "stepBadge": "Langkah 5/10",
      "src": "./assets/help/modul-9-left-review-collections-scripts/05-tab-skrip-otomasi.png",
      "alt": "Tab Skrip dengan editor JavaScript bawaan — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tab Skrip dengan editor JavaScript bawaan",
      "verified": true,
      "caption": "Tab Skrip dengan editor JavaScript bawaan. Tulis atau pilih skrip audit/otomasi untuk menganalisis jaringan secara terprogram.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 5.04,
          "yPct": 30.14,
          "wPct": 21.17,
          "hPct": 16.95,
          "box": {
            "top": 30.14,
            "left": 5.04,
            "width": 21.17,
            "height": 16.95
          },
          "label": "Editor Skrip JavaScript",
          "description": "Tulis atau pilih skrip audit/otomasi untuk menganalisis jaringan secara terprogram.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m9-s06",
      "stepBadge": "Langkah 6/10",
      "src": "./assets/help/modul-9-left-review-collections-scripts/06-pilih-contoh-skrip.png",
      "alt": "Memilih skrip contoh siap pakai — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Memilih skrip contoh siap pakai",
      "verified": true,
      "caption": "Memilih skrip contoh siap pakai. Klik salah satu templat skrip bawaan untuk langsung mengisi kode ke dalam editor.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 19.73,
          "yPct": 35.81,
          "wPct": 60.54,
          "hPct": 8.43,
          "box": {
            "top": 35.81,
            "left": 19.73,
            "width": 60.54,
            "height": 8.43
          },
          "label": "Skrip Contoh Siap Pakai",
          "description": "Klik salah satu templat skrip bawaan untuk langsung mengisi kode ke dalam editor.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m9-s07",
      "stepBadge": "Langkah 7/10",
      "src": "./assets/help/modul-9-left-review-collections-scripts/07-asisten-skrip-bahasa-natural.png",
      "alt": "Asisten Skrip Bahasa Natural di atas editor — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Asisten Skrip Bahasa Natural di atas editor",
      "verified": true,
      "caption": "Asisten Skrip Bahasa Natural di atas editor. Ketik instruksi dengan bahasa sehari-hari untuk membantu menyusun kode audit otomatis.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 5.04,
          "yPct": 18.12,
          "wPct": 17.58,
          "hPct": 4.38,
          "box": {
            "top": 18.12,
            "left": 5.04,
            "width": 17.58,
            "height": 4.38
          },
          "label": "Asisten Skrip Bahasa Natural",
          "description": "Ketik instruksi dengan bahasa sehari-hari untuk membantu menyusun kode audit otomatis.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m9-s08",
      "stepBadge": "Langkah 8/10",
      "src": "./assets/help/modul-9-left-review-collections-scripts/08-hasil-eksekusi-output-skrip.png",
      "alt": "Output eksekusi skrip di Panel Bawah — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Output eksekusi skrip di Panel Bawah",
      "verified": true,
      "caption": "Output eksekusi skrip di Panel Bawah. Hasil log, ringkasan angka, dan temuan skrip tampil seketika di Panel Bawah.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 26.99,
          "yPct": 50.48,
          "wPct": 47.42,
          "hPct": 45.15,
          "box": {
            "top": 50.48,
            "left": 26.99,
            "width": 47.42,
            "height": 45.15
          },
          "label": "Output Eksekusi Skrip",
          "description": "Hasil log, ringkasan angka, dan temuan skrip tampil seketika di Panel Bawah.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m9-s09",
      "stepBadge": "Langkah 9/10",
      "src": "./assets/help/modul-9-left-review-collections-scripts/09-modal-eksekusi-skrip.png",
      "alt": "Modal Eksekusi Skrip layar penuh — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Modal Eksekusi Skrip layar penuh",
      "verified": true,
      "caption": "Modal Eksekusi Skrip layar penuh. Tampilan layar penuh untuk memeriksa log panjang dan mengunduh hasil otomasi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 19.73,
          "yPct": 35.81,
          "wPct": 60.54,
          "hPct": 8.43,
          "box": {
            "top": 35.81,
            "left": 19.73,
            "width": 60.54,
            "height": 8.43
          },
          "label": "Modal Eksekusi Skrip",
          "description": "Tampilan layar penuh untuk memeriksa log panjang dan mengunduh hasil otomasi.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m9-s10",
      "stepBadge": "Langkah 10/10",
      "src": "./assets/help/modul-9-left-review-collections-scripts/10-kembali-ke-kanvas-utama.png",
      "alt": "Rel aktivitas kiri saat panel ditutup rapi — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Rel aktivitas kiri saat panel ditutup rapi",
      "verified": true,
      "caption": "Rel aktivitas kiri saat panel ditutup rapi. Buka atau tutup cepat Peta & Layer, Tinjauan Jaringan, Koleksi, dan Skrip kapan saja.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 0.12,
          "yPct": 6.59,
          "wPct": 4.14,
          "hPct": 89.04,
          "box": {
            "top": 6.59,
            "left": 0.12,
            "width": 4.14,
            "height": 89.04
          },
          "label": "Rel Aktivitas Kiri",
          "description": "Buka atau tutup cepat Peta & Layer, Tinjauan Jaringan, Koleksi, dan Skrip kapan saja.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    }
  ],
  "modul-10-gis-customer-georef": [
    {
      "id": "m10-s01",
      "stepBadge": "Langkah 1/10",
      "src": "./assets/help/modul-10-gis-customer-georef/01-menu-impor-gis-dan-dma.png",
      "alt": "Menu Impor data GIS, pelanggan, zona & georef — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Menu Impor data GIS, pelanggan, zona & georef",
      "verified": true,
      "caption": "Menu Impor data GIS, pelanggan, zona & georef. Akses wizard impor Titik Pelanggan, Poligon Zona DMA, Data Sensor, dan Georeferensi .inp.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 29.34,
          "yPct": 28.61,
          "wPct": 17.41,
          "hPct": 20.42,
          "box": {
            "top": 28.61,
            "left": 29.34,
            "width": 17.41,
            "height": 20.42
          },
          "label": "Menu Impor GIS & Pelanggan",
          "description": "Akses wizard impor Titik Pelanggan, Poligon Zona DMA, Data Sensor, dan Georeferensi .inp.",
          "badgePosition": "bottom-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m10-s02",
      "stepBadge": "Langkah 2/10",
      "src": "./assets/help/modul-10-gis-customer-georef/02-model-builder-sumber-data.png",
      "alt": "Wizard Pembangunan Model GIS (4 langkah) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Wizard Pembangunan Model GIS (4 langkah)",
      "verified": true,
      "caption": "Wizard Pembangunan Model GIS (4 langkah). Unggah file GeoJSON, Shapefile, DXF, atau CSV untuk membangun jaringan pipa otomatis dalam 4 langkah.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 0,
          "yPct": 6.32,
          "wPct": 100,
          "hPct": 86.25,
          "box": {
            "top": 6.32,
            "left": 0,
            "width": 100,
            "height": 86.25
          },
          "label": "Wizard Pembangunan Model GIS",
          "description": "Unggah file GeoJSON, Shapefile, DXF, atau CSV untuk membangun jaringan pipa otomatis dalam 4 langkah.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m10-s03",
      "stepBadge": "Langkah 3/10",
      "src": "./assets/help/modul-10-gis-customer-georef/03-impor-titik-pelanggan-sr.png",
      "alt": "Wizard Impor Titik Pelanggan (SR) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Wizard Impor Titik Pelanggan (SR)",
      "verified": true,
      "caption": "Wizard Impor Titik Pelanggan (SR). Muat koordinat rumah pelanggan dan siapkan kolom kebutuhan air untuk dialokasikan ke pipa.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 19.65,
          "yPct": 24.4,
          "wPct": 60.7,
          "hPct": 51.2,
          "box": {
            "top": 24.4,
            "left": 19.65,
            "width": 60.7,
            "height": 51.2
          },
          "label": "Wizard Impor Titik Pelanggan (SR)",
          "description": "Muat koordinat rumah pelanggan dan siapkan kolom kebutuhan air untuk dialokasikan ke pipa.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m10-s04",
      "stepBadge": "Langkah 4/10",
      "src": "./assets/help/modul-10-gis-customer-georef/04-impor-poligon-zona-dma.png",
      "alt": "Wizard Impor Poligon Zona / Blok DMA — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Wizard Impor Poligon Zona / Blok DMA",
      "verified": true,
      "caption": "Wizard Impor Poligon Zona / Blok DMA. Masukkan batas poligon area layanan lengkap dengan pilihan zona UTM bawaan dan kolom label.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 23.4,
          "yPct": 13.73,
          "wPct": 53.2,
          "hPct": 72.54,
          "box": {
            "top": 13.73,
            "left": 23.4,
            "width": 53.2,
            "height": 72.54
          },
          "label": "Wizard Impor Zona / Blok DMA",
          "description": "Masukkan batas poligon area layanan lengkap dengan pilihan zona UTM bawaan dan kolom label.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m10-s05",
      "stepBadge": "Langkah 5/10",
      "src": "./assets/help/modul-10-gis-customer-georef/05-alokasi-pelanggan-ke-pipa.png",
      "alt": "Alokasi otomatis titik pelanggan ke pipa — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Alokasi otomatis titik pelanggan ke pipa",
      "verified": true,
      "caption": "Alokasi otomatis titik pelanggan ke pipa. Sambungkan seluruh SR ke pipa atau junction terdekat dan tambahkan bebannya ke simulasi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 23.4,
          "yPct": 3.65,
          "wPct": 53.2,
          "hPct": 92.7,
          "box": {
            "top": 3.65,
            "left": 23.4,
            "width": 53.2,
            "height": 92.7
          },
          "label": "Alokasi Titik Pelanggan",
          "description": "Sambungkan seluruh SR ke pipa atau junction terdekat dan tambahkan bebannya ke simulasi.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m10-s06",
      "stepBadge": "Langkah 6/10",
      "src": "./assets/help/modul-10-gis-customer-georef/06-georeferensi-inp-wgs84.png",
      "alt": "Georeferensi koordinat .inp ke WGS84 — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Georeferensi koordinat .inp ke WGS84",
      "verified": true,
      "caption": "Georeferensi koordinat .inp ke WGS84. Luruskan file .inp berkoordinat lokal atau UTM agar tepat berada di atas jalan nyata peta.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 23.4,
          "yPct": 15.95,
          "wPct": 53.2,
          "hPct": 68.1,
          "box": {
            "top": 15.95,
            "left": 23.4,
            "width": 53.2,
            "height": 68.1
          },
          "label": "Georeferensi Koordinat (.inp)",
          "description": "Luruskan file .inp berkoordinat lokal atau UTM agar tepat berada di atas jalan nyata peta.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m10-s07",
      "stepBadge": "Langkah 7/10",
      "src": "./assets/help/modul-10-gis-customer-georef/07-georeferensi-titik-kontrol.png",
      "alt": "Mode kalibrasi 2-Titik Kontrol pada Georeferensi — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Mode kalibrasi 2-Titik Kontrol pada Georeferensi",
      "verified": true,
      "caption": "Mode kalibrasi 2-Titik Kontrol pada Georeferensi. Cocokkan dua node acuan dengan koordinat lintang-bujur nyata agar rotasi dan skala presisi.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 23.4,
          "yPct": 13.59,
          "wPct": 53.2,
          "hPct": 72.82,
          "box": {
            "top": 13.59,
            "left": 23.4,
            "width": 53.2,
            "height": 72.82
          },
          "label": "Kalibrasi 2-Titik Kontrol",
          "description": "Cocokkan dua node acuan dengan koordinat lintang-bujur nyata agar rotasi dan skala presisi.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m10-s08",
      "stepBadge": "Langkah 8/10",
      "src": "./assets/help/modul-10-gis-customer-georef/08-kanvas-pelanggan-terhubung.png",
      "alt": "Kanvas Demo 15 dengan titik pelanggan terhubung — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Kanvas Demo 15 dengan titik pelanggan terhubung",
      "verified": true,
      "caption": "Kanvas Demo 15 dengan titik pelanggan terhubung. Demo 15 menampilkan 6 titik pelanggan (SR) yang sudah tersambung langsung ke jalur pipa jalan.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.1,
          "yPct": 6.73,
          "wPct": 70.23,
          "hPct": 88.76,
          "box": {
            "top": 6.73,
            "left": 4.1,
            "width": 70.23,
            "height": 88.76
          },
          "label": "SR & Zona pada Kanvas Nyata",
          "description": "Demo 15 menampilkan 6 titik pelanggan (SR) yang sudah tersambung langsung ke jalur pipa jalan.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m10-s09",
      "stepBadge": "Langkah 9/10",
      "src": "./assets/help/modul-10-gis-customer-georef/09-tabel-titik-pelanggan.png",
      "alt": "Tabel Data Pelanggan (SR) pada Panel Bawah — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tabel Data Pelanggan (SR) pada Panel Bawah",
      "verified": true,
      "caption": "Tabel Data Pelanggan (SR) pada Panel Bawah. Pantau koneksi pipa, node terhubung, dan beban kebutuhan harian setiap pelanggan.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 5.12,
          "yPct": 67.24,
          "wPct": 68.2,
          "hPct": 28.98,
          "box": {
            "top": 67.24,
            "left": 5.12,
            "width": 68.2,
            "height": 28.98
          },
          "label": "Tabel Data Pelanggan (SR)",
          "description": "Pantau koneksi pipa, node terhubung, dan beban kebutuhan harian setiap pelanggan.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m10-s10",
      "stepBadge": "Langkah 10/10",
      "src": "./assets/help/modul-10-gis-customer-georef/10-tabel-zona-dma.png",
      "alt": "Tabel Ringkasan Zona DMA pada Panel Bawah — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tabel Ringkasan Zona DMA pada Panel Bawah",
      "verified": true,
      "caption": "Tabel Ringkasan Zona DMA pada Panel Bawah. Daftar blok layanan beserta jumlah node, panjang pipa, dan titik pelanggan di dalamnya.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.03,
          "yPct": 50.48,
          "wPct": 70.38,
          "hPct": 45.15,
          "box": {
            "top": 50.48,
            "left": 4.03,
            "width": 70.38,
            "height": 45.15
          },
          "label": "Tabel Ringkasan Zona DMA",
          "description": "Daftar blok layanan beserta jumlah node, panjang pipa, dan titik pelanggan di dalamnya.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    }
  ],
  "modul-11-ai-agent-indopanet": [
    {
      "id": "m11-s01",
      "stepBadge": "Langkah 1/10",
      "src": "./assets/help/modul-11-ai-agent-indopanet/01-tombol-ai-agent-header.png",
      "alt": "Tombol Indopanet AI Agent di bilah atas — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tombol Indopanet AI Agent di bilah atas",
      "verified": true,
      "caption": "Tombol Indopanet AI Agent di bilah atas. Klik untuk membuka asisten AI yang terhubung ke /api/agent/chat dan cadangan lokal indopanet-local-core.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 59.65,
          "yPct": 0.97,
          "wPct": 7.26,
          "hPct": 4.31,
          "box": {
            "top": 0.97,
            "left": 59.65,
            "width": 7.26,
            "height": 4.31
          },
          "label": "Tombol Indopanet AI Agent",
          "description": "Klik untuk membuka asisten AI yang terhubung ke /api/agent/chat dan cadangan lokal indopanet-local-core.",
          "badgePosition": "bottom-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m11-s02",
      "stepBadge": "Langkah 2/10",
      "src": "./assets/help/modul-11-ai-agent-indopanet/02-laci-ai-agent-dan-model.png",
      "alt": "Laci AI Agent & indikator penyedia model aktif — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Laci AI Agent & indikator penyedia model aktif",
      "verified": true,
      "caption": "Laci AI Agent & indikator penyedia model aktif. Sorotan mencakup 1) Laci Indopanet AI Agent, 2) Indikator Model Aktif.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 66.68,
          "yPct": 6.87,
          "wPct": 32.73,
          "hPct": 89.04,
          "box": {
            "top": 6.87,
            "left": 66.68,
            "width": 32.73,
            "height": 89.04
          },
          "label": "Laci Indopanet AI Agent",
          "description": "Berjalan berdampingan dengan peta tanpa menutup area kerja utama.",
          "badgePosition": "top-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 67.85,
          "yPct": 12.01,
          "wPct": 27.58,
          "hPct": 2.89,
          "box": {
            "top": 12.01,
            "left": 67.85,
            "width": 27.58,
            "height": 2.89
          },
          "label": "Indikator Model Aktif",
          "description": "Menampilkan mesin AI aktif (router multi-model atau inti lokal).",
          "badgePosition": "bottom-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m11-s03",
      "stepBadge": "Langkah 3/10",
      "src": "./assets/help/modul-11-ai-agent-indopanet/03-maskot-dan-100-tips.png",
      "alt": "Kolom perintah & Maskot Indopanet (100 tips) — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Kolom perintah & Maskot Indopanet (100 tips)",
      "verified": true,
      "caption": "Kolom perintah & Maskot Indopanet (100 tips). Di atas kotak ketik tampil Maskot Indopanet dengan 100 tips praktis yang berganti otomatis.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 67.7,
          "yPct": 86.46,
          "wPct": 24.37,
          "hPct": 7.64,
          "box": {
            "top": 86.46,
            "left": 67.7,
            "width": 24.37,
            "height": 7.64
          },
          "label": "Kolom Perintah & Maskot (100 Tips)",
          "description": "Di atas kotak ketik tampil Maskot Indopanet dengan 100 tips praktis yang berganti otomatis.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m11-s04",
      "stepBadge": "Langkah 4/10",
      "src": "./assets/help/modul-11-ai-agent-indopanet/04-ketik-perintah-analisis.png",
      "alt": "Mengetik perintah analisis untuk jaringan aktif — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Mengetik perintah analisis untuk jaringan aktif",
      "verified": true,
      "caption": "Mengetik perintah analisis untuk jaringan aktif. Tuliskan perintah dalam bahasa Indonesia mengenai jaringan yang sedang dibuka di kanvas.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 67.7,
          "yPct": 86.46,
          "wPct": 24.37,
          "hPct": 7.64,
          "box": {
            "top": 86.46,
            "left": 67.7,
            "width": 24.37,
            "height": 7.64
          },
          "label": "Instruksi Analisis Nyata",
          "description": "Tuliskan perintah dalam bahasa Indonesia mengenai jaringan yang sedang dibuka di kanvas.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m11-s05",
      "stepBadge": "Langkah 5/10",
      "src": "./assets/help/modul-11-ai-agent-indopanet/05-proses-analisis-ai.png",
      "alt": "Status pemrosesan analisis jaringan oleh AI Agent — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Status pemrosesan analisis jaringan oleh AI Agent",
      "verified": true,
      "caption": "Status pemrosesan analisis jaringan oleh AI Agent. Asisten membaca struktur jaringan aktif dan hasil simulasi EPANET sebelum menjawab.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 66.68,
          "yPct": 6.87,
          "wPct": 32.73,
          "hPct": 89.04,
          "box": {
            "top": 6.87,
            "left": 66.68,
            "width": 32.73,
            "height": 89.04
          },
          "label": "Status Pemrosesan AI",
          "description": "Asisten membaca struktur jaringan aktif dan hasil simulasi EPANET sebelum menjawab.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m11-s06",
      "stepBadge": "Langkah 6/10",
      "src": "./assets/help/modul-11-ai-agent-indopanet/06-hasil-jawaban-ai.png",
      "alt": "Hasil jawaban nyata berdasarkan simulasi EPANET — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Hasil jawaban nyata berdasarkan simulasi EPANET",
      "verified": true,
      "caption": "Hasil jawaban nyata berdasarkan simulasi EPANET. Menampilkan temuan analisis berdasarkan model dan hasil simulasi nyata.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 66.68,
          "yPct": 6.87,
          "wPct": 32.73,
          "hPct": 89.04,
          "box": {
            "top": 6.87,
            "left": 66.68,
            "width": 32.73,
            "height": 89.04
          },
          "label": "Hasil Jawaban AI Agent",
          "description": "Menampilkan temuan analisis berdasarkan model dan hasil simulasi nyata.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m11-s07",
      "stepBadge": "Langkah 7/10",
      "src": "./assets/help/modul-11-ai-agent-indopanet/07-umpan-balik-jawaban.png",
      "alt": "Tombol umpan balik 👍/👎 & Maskot 100 tips aktif — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Tombol umpan balik 👍/👎 & Maskot 100 tips aktif",
      "verified": true,
      "caption": "Tombol umpan balik 👍/👎 & Maskot 100 tips aktif. Sorotan mencakup 1) Jawaban Membantu, 2) Minta Jawaban Alternatif.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 90.27,
          "yPct": 65.14,
          "wPct": 2.26,
          "hPct": 3.47,
          "box": {
            "top": 65.14,
            "left": 90.27,
            "width": 2.26,
            "height": 3.47
          },
          "label": "Jawaban Membantu",
          "description": "Beri tanda suka agar sistem mengetahui respons sesuai kebutuhan.",
          "badgePosition": "top-left",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 92.14,
          "yPct": 65.41,
          "wPct": 2.58,
          "hPct": 2.93,
          "box": {
            "top": 65.41,
            "left": 92.14,
            "width": 2.58,
            "height": 2.93
          },
          "label": "Minta Jawaban Alternatif",
          "description": "Tekan bila ingin asisten mencoba pendekatan analisis atau solusi berbeda.",
          "badgePosition": "bottom-right",
          "verified": true
        }
      ]
    },
    {
      "id": "m11-s08",
      "stepBadge": "Langkah 8/10",
      "src": "./assets/help/modul-11-ai-agent-indopanet/08-tanya-lanjut-jaringan.png",
      "alt": "Menulis pertanyaan lanjutan tanpa mengulang konteks — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Menulis pertanyaan lanjutan tanpa mengulang konteks",
      "verified": true,
      "caption": "Menulis pertanyaan lanjutan tanpa mengulang konteks. Anda dapat melanjutkan diskusi tanpa mengulang konteks proyek aktif.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 67.7,
          "yPct": 86.46,
          "wPct": 24.37,
          "hPct": 7.64,
          "box": {
            "top": 86.46,
            "left": 67.7,
            "width": 24.37,
            "height": 7.64
          },
          "label": "Pertanyaan Lanjutan",
          "description": "Anda dapat melanjutkan diskusi tanpa mengulang konteks proyek aktif.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m11-s09",
      "stepBadge": "Langkah 9/10",
      "src": "./assets/help/modul-11-ai-agent-indopanet/09-ai-agent-mode-gelap.png",
      "alt": "AI Agent dalam Mode Gelap berdampingan dengan peta — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "AI Agent dalam Mode Gelap berdampingan dengan peta",
      "verified": true,
      "caption": "AI Agent dalam Mode Gelap berdampingan dengan peta. Sorotan mencakup 1) Peta Tetap Terlihat, 2) AI Agent Mode Gelap.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 4.1,
          "yPct": 6.73,
          "wPct": 70.23,
          "hPct": 88.76,
          "box": {
            "top": 6.73,
            "left": 4.1,
            "width": 70.23,
            "height": 88.76
          },
          "label": "Peta Tetap Terlihat",
          "description": "Hasil rekomendasi bisa langsung dibandingkan dengan kondisi visual di atas peta.",
          "badgePosition": "top-right",
          "verified": true
        },
        {
          "stepNum": 2,
          "id": 2,
          "xPct": 66.68,
          "yPct": 6.87,
          "wPct": 32.73,
          "hPct": 89.04,
          "box": {
            "top": 6.87,
            "left": 66.68,
            "width": 32.73,
            "height": 89.04
          },
          "label": "AI Agent Mode Gelap",
          "description": "Tampilan nyaman untuk pemeriksaan jaringan dalam waktu lama.",
          "badgePosition": "top-left",
          "verified": true
        }
      ]
    },
    {
      "id": "m11-s10",
      "stepBadge": "Langkah 10/10",
      "src": "./assets/help/modul-11-ai-agent-indopanet/10-hapus-chat-dan-tutup.png",
      "alt": "Kontrol bersihkan riwayat percakapan & tutup laci — Indopanet",
      "naturalWidth": 1280,
      "naturalHeight": 720,
      "screenArea": "Kontrol bersihkan riwayat percakapan & tutup laci",
      "verified": true,
      "caption": "Kontrol bersihkan riwayat percakapan & tutup laci. Gunakan ikon tempat sampah untuk memulai sesi baru atau tanda silang untuk menutup laci.",
      "annotations": [
        {
          "stepNum": 1,
          "id": 1,
          "xPct": 66.68,
          "yPct": 6.87,
          "wPct": 32.73,
          "hPct": 89.04,
          "box": {
            "top": 6.87,
            "left": 66.68,
            "width": 32.73,
            "height": 89.04
          },
          "label": "Kontrol Bersihkan & Tutup",
          "description": "Gunakan ikon tempat sampah untuk memulai sesi baru atau tanda silang untuk menutup laci.",
          "badgePosition": "top-right",
          "verified": true
        }
      ]
    }
  ]
};
