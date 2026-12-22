import type { HelpAnnotatedScreenshotSpec, HelpCarouselSlide } from './helpIndopanetTypes';

/**
 * Katalog terpusat spesifikasi screenshot beranotasi help.indopanet.
 * Seluruh koordinat `box` (`top`, `left`, `width`, `height` dalam persen 0–100)
 * diukur langsung dari DOM `getBoundingClientRect()` saat capture Playwright CDP
 * terhadap dimensi asli gambar (`naturalWidth` × `naturalHeight`).
 */
export const HELP_SCREENSHOT_ANNOTATIONS: HelpAnnotatedScreenshotSpec[] = [
  {
    "slideId": "m1-cloud",
    "src": "./assets/help/help-cloud-collab.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Tombol Cloud di Toolbar Aksi — 5 Tab Kolaborasi Cloud",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tombol Cloud di Toolbar Aksi",
        "description": "Akses cepat sinkronisasi proyek & kolaborasi tim (opsional; Local-First tetap default).",
        "box": {
          "top": 5.46,
          "left": 56.29,
          "width": 6.72,
          "height": 3.95
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "5 Tab Kolaborasi Cloud",
        "description": "Kelola Akun & Sync, Proyek & Tim, Komentar Spasial, Riwayat Revisi, & Konflik.",
        "box": {
          "top": 39.21,
          "left": 23.48,
          "width": 53.04,
          "height": 5.39
        },
        "badgePosition": "bottom-right",
        "verified": true
      },
      {
        "id": 3,
        "label": "Dialog Kolaborasi Tim (Opt-In)",
        "description": "Masuk atau bagikan proyek bersama tim tanpa menghapus alur simpan lokal .idpnet.json.",
        "box": {
          "top": 31.4,
          "left": 23.4,
          "width": 53.2,
          "height": 37.2
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m1-s1",
    "src": "./assets/help/help-welcome.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Panel Mulai Cepat Proyek — Mulai Proyek Kosong di Peta Indonesia",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Panel Mulai Cepat Proyek",
        "description": "Pilih proyek kosong, buka file .inp, draf lokal, atau impor GIS.",
        "box": {
          "top": 37.42,
          "left": 20.82,
          "width": 17.5,
          "height": 19.2
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Mulai Proyek Kosong di Peta Indonesia",
        "description": "Masuk ke peta Indonesia dengan sampling elevasi DEM otomatis.",
        "box": {
          "top": 44.24,
          "left": 41.13,
          "width": 18.75,
          "height": 12.62
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 3,
        "label": "Impor Berkas .INP Eksisting",
        "description": "Buka model EPANET 2.2 lengkap dengan wizard Georeference.",
        "box": {
          "top": 44.24,
          "left": 60.12,
          "width": 18.75,
          "height": 12.62
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 4,
        "label": "Lanjutkan ke Ruang Kerja Peta",
        "description": "Tutup layar awal untuk langsung bekerja di kanvas utama.",
        "box": {
          "top": 64.75,
          "left": 67.78,
          "width": 11.09,
          "height": 4.2
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m1-s2",
    "src": "./assets/help/help-header-filemenu.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Bilah Header & Utilitas — Menu Berkas (Proyek, Impor & Ekspor)",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Bilah Header & Utilitas",
        "description": "Akses Beranda, proyek aktif, Bantuan, Bahasa ID/EN, Tema, dan Instal PWA.",
        "box": {
          "top": 0,
          "left": 0,
          "width": 100,
          "height": 5.35
        },
        "badgePosition": "bottom-right",
        "verified": true
      },
      {
        "id": 2,
        "label": "Menu Berkas (Proyek, Impor & Ekspor)",
        "description": "Buat proyek baru, buka .inp, impor GIS/sensor, atau kelola draf lokal.",
        "box": {
          "top": 9.71,
          "left": 0.59,
          "width": 18.82,
          "height": 33.83
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 3,
        "label": "Submenu Ekspor 10 Format (.inp, .dxf, .kml/.kmz, PDF)",
        "description": "Ekspor model ke EPANET INP, CAD DXF, Google Earth KML/KMZ, Excel, GeoJSON, & PDF Eksekutif.",
        "box": {
          "top": 33.84,
          "left": 18.48,
          "width": 18.67,
          "height": 42.57
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 4,
        "label": "Instal Aplikasi (PWA)",
        "description": "Pasang Indopanet sebagai aplikasi desktop/tablet yang berjalan luring.",
        "box": {
          "top": 0.71,
          "left": 89.49,
          "width": 9.92,
          "height": 3.7
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m1-s3",
    "src": "./assets/help/help-local-projects.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Jendela Draf & Proyek Lokal",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Jendela Draf & Proyek Lokal",
        "description": "Simpan dan muat draf proyek lokal di browser serta templat siap pakai.",
        "box": {
          "top": 23.37,
          "left": 19.65,
          "width": 60.7,
          "height": 53.26
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m1-s4",
    "src": "./assets/help/help-sim-canvas.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Dock 10 Alat Gambar Simbol SVG Kustom — Kanvas Jaringan & Hasil Aliran/Tekanan",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Dock 10 Alat Gambar Simbol SVG Kustom",
        "description": "Simbol hidrolika standar untuk Junction, Reservoir, Tangki, Pipa, Pompa, Katup, & Pelanggan.",
        "box": {
          "top": 11.15,
          "left": 14.81,
          "width": 28.2,
          "height": 5.95
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Kanvas Jaringan & Hasil Aliran/Tekanan",
        "description": "Menampilkan jaringan terhubung dengan kode warna tekanan, debit pipa, serta panah aliran.",
        "box": {
          "top": 9.65,
          "left": 3.09,
          "width": 72.26,
          "height": 87.2
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 3,
        "label": "Bilah Status Unit, CRS & Hasil Simulasi",
        "description": "Tampilkan toggle m/ft, rumus headloss, skenario aktif, CRS WGS84/UTM, & status konvergensi.",
        "box": {
          "top": 96.15,
          "left": 0,
          "width": 100,
          "height": 3.85
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m10-s1",
    "src": "./assets/help/help-model-builder.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Stepper 4 Langkah GIS Model Builder — Pengaturan Unit & Rumus Headloss Model",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Stepper 4 Langkah GIS Model Builder",
        "description": "Tahap 1 Pengaturan, 2 Sumber data, 3 Lapisan, hingga 4 Pemetaan Atribut & DEM.",
        "box": {
          "top": 1.26,
          "left": 57.33,
          "width": 26.35,
          "height": 3.36
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Pengaturan Unit & Rumus Headloss Model",
        "description": "Pilih sistem satuan SI/US, unit aliran (LPS/GPM), dan rumus Hazen-Williams / Darcy-Weisbach.",
        "box": {
          "top": 5.6,
          "left": 16.01,
          "width": 33.61,
          "height": 87.8
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 3,
        "label": "Lanjut ke Unggah Sumber Data GIS/CAD",
        "description": "Klik Sumber data untuk mengunggah GeoJSON, Shapefile (.zip), DXF, atau CSV.",
        "box": {
          "top": 94.16,
          "left": 88.19,
          "width": 10.65,
          "height": 4.8
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m11-s1",
    "src": "./assets/help/help-ai-agent.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Header AI Agent & Label Model Aktif — 4 Tombol Saran Perintah Cepat",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Header AI Agent & Label Model Aktif",
        "description": "Menampilkan penyedia aktif (/api/agent/chat atau indopanet-local-core) tanpa panel kunci API.",
        "box": {
          "top": 10.53,
          "left": 66.76,
          "width": 32.57,
          "height": 8.54
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "4 Tombol Saran Perintah Cepat",
        "description": "Eksekusi cepat jaringan Bandung, analisis tekanan/kecepatan, penjelasan fitur, & tinjauan.",
        "box": {
          "top": 45.76,
          "left": 68.01,
          "width": 30.07,
          "height": 23.95
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 3,
        "label": "Maskot Tetesan Air & 50 Tips Bergilir",
        "description": "Menampilkan mood AI real-time (idle, thinking, success, error, sad) beserta 50 tips kerja.",
        "box": {
          "top": 76.44,
          "left": 66.76,
          "width": 32.57,
          "height": 10.16
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 4,
        "label": "Komposer Prompt Bahasa ID/EN",
        "description": "Ketik instruksi desain atau audit jaringan lalu tekan Enter atau tombol Kirim.",
        "box": {
          "top": 85.9,
          "left": 66.76,
          "width": 32.57,
          "height": 10.08
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m11-s4",
    "src": "./assets/help/help-ai-agent-result.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Jaringan Gravitasi Bandung Ber-Vertices Mengikuti Jalan — Daftar Tool Tereksekusi & Tombol Umpan Balik",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Jaringan Gravitasi Bandung Ber-Vertices Mengikuti Jalan",
        "description": "Reservoir, junction, pipa mengikuti koridor jalan [VERTICES], dan pelanggan tersambung otomatis.",
        "box": {
          "top": 17.65,
          "left": 15.09,
          "width": 45.67,
          "height": 69.2
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Daftar Tool Tereksekusi & Tombol Umpan Balik",
        "description": "Menampilkan riwayat aksi AI Agent serta tombol jempol atas/bawah untuk solusi alternatif.",
        "box": {
          "top": 18.37,
          "left": 66.76,
          "width": 32.57,
          "height": 58.77
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 3,
        "label": "Maskot Status Berhasil & Status Bar Simulasi",
        "description": "Maskot menampilkan ekspresi berhasil sementara status bar mengonfirmasi EPANET 2.2 konvergen.",
        "box": {
          "top": 96.15,
          "left": 0,
          "width": 100,
          "height": 3.85
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m2-s1",
    "src": "./assets/help/help-canvas-bps.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Kotak Cari Wilayah BPS / LatLng / UTM — Daftar Hasil Kelurahan/Desa BPS Nusantara",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Kotak Cari Wilayah BPS / LatLng / UTM",
        "description": "Ketik nama desa/kelurahan BPS, koordinat desimal, atau koordinat UTM untuk zoom cepat.",
        "box": {
          "top": 12.73,
          "left": 45.3,
          "width": 16.12,
          "height": 2.8
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Daftar Hasil Kelurahan/Desa BPS Nusantara",
        "description": "Menampilkan kode wilayah BPS dan kecamatan/kabupaten siap klik.",
        "box": {
          "top": 16.85,
          "left": 37.88,
          "width": 25.8,
          "height": 36.8
        },
        "badgePosition": "bottom-right",
        "verified": true
      },
      {
        "id": 3,
        "label": "Pengganti Peta Dasar Cepat",
        "description": "Ganti cepat basemap Monochrome, Satellite Hybrid, OSM, Dark Canvas, atau Topography.",
        "box": {
          "top": 88.1,
          "left": 3.98,
          "width": 6.89,
          "height": 6.8
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 4,
        "label": "HUD Elevasi Tanah & Koordinat + Zona UTM",
        "description": "Pantau elevasi DEM kursor dan koordinat WGS84 / UTM aktif secara real-time.",
        "box": {
          "top": 71.79,
          "left": 46.48,
          "width": 27.98,
          "height": 21.61
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m2-s2",
    "src": "./assets/help/help-pipe-context.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Tampilkan Profil Ketinggian — Masuk Editor Simpul (Vertices)",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tampilkan Profil Ketinggian",
        "description": "Buka penampang memanjang elevasi tanah langsung dari menu klik kanan pipa.",
        "box": {
          "top": 59.35,
          "left": 39.21,
          "width": 18.14,
          "height": 4.8
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Masuk Editor Simpul (Vertices)",
        "description": "Tambahkan atau geser titik belok pipa mengikuti tikungan jalan nyata.",
        "box": {
          "top": 63.35,
          "left": 39.21,
          "width": 18.14,
          "height": 4.8
        },
        "badgePosition": "bottom-right",
        "verified": true
      },
      {
        "id": 3,
        "label": "Menu Klik-Kanan Pipa",
        "description": "Akses cepat profil elevasi, editor vertices, dan pilih pipa ke Inspector.",
        "box": {
          "top": 54.85,
          "left": 39.13,
          "width": 18.3,
          "height": 17.43
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m2-s3",
    "src": "./assets/help/help-vertex-editor.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Toolbar Editor Simpul (Tambah / Hapus / Selesai) — Bilah Petunjuk Mode Simpul",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Toolbar Editor Simpul (Tambah / Hapus / Selesai)",
        "description": "Tambahkan titik belok baru, hapus vertex berlebih, atau akhiri pengeditan.",
        "box": {
          "top": 16.6,
          "left": 20.93,
          "width": 36.58,
          "height": 9.3
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Bilah Petunjuk Mode Simpul",
        "description": "Menampilkan instruksi aktif dan menyinkronkan panjang pipa otomatis saat selesai.",
        "box": {
          "top": 81.4,
          "left": 20.93,
          "width": 36.58,
          "height": 6.5
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m2-s4",
    "src": "./assets/help/help-touch-mode.png",
    "naturalWidth": 1024,
    "naturalHeight": 768,
    "alt": "Bilah Cepat Mode Sentuh (Tablet/iPad/HP) — HUD Elevasi DEM & Koordinat UTM",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Bilah Cepat Mode Sentuh (Tablet/iPad/HP)",
        "description": "Tombol Multi pilih, Sambung berantai, dan menu aksi tanpa mouse (auto-hide 15 detik).",
        "box": {
          "top": 80.85,
          "left": 31.7,
          "width": 9.65,
          "height": 7.05
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "HUD Elevasi DEM & Koordinat UTM",
        "description": "Tetap menampilkan elevasi tanah dan zona UTM pada viewport tablet.",
        "box": {
          "top": 70.63,
          "left": 33.19,
          "width": 34.79,
          "height": 22.48
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m3-s1",
    "src": "./assets/help/help-inspector.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Pindah Tab Aset / Tab Peta — Ikon Aksi: Zoom, Balik, Belah, Grafik, Hapus",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pindah Tab Aset / Tab Peta",
        "description": "Beralih antara properti aset terpilih dan pengaturan simbologi/DEM/UTM.",
        "box": {
          "top": 9.6,
          "left": 75.62,
          "width": 8.69,
          "height": 5.55
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Ikon Aksi: Zoom, Balik, Belah, Grafik, Hapus",
        "description": "Operasi cepat geometri pipa dan grafik waktu tanpa membuka menu lain.",
        "box": {
          "top": 16.23,
          "left": 83.35,
          "width": 15.96,
          "height": 4.04
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 3,
        "label": "Atribut Pipa (Status, Diameter, Material, C)",
        "description": "Isi ukuran diameter, panjang (m/ft), jenis material, dan kekasaran Hazen-Williams.",
        "box": {
          "top": 38.9,
          "left": 75.46,
          "width": 23.53,
          "height": 3.8
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m3-s3",
    "src": "./assets/help/help-inspector-bottom.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Input Kebocoran (FAVAD) & Kualitas Air — Hasil Simulasi Real-Time Aset",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Input Kebocoran (FAVAD) & Kualitas Air",
        "description": "Atur area/perluasan kebocoran dan koefisien reaksi dinding pipa.",
        "box": {
          "top": 38.53,
          "left": 75.46,
          "width": 23.53,
          "height": 3.8
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Hasil Simulasi Real-Time Aset",
        "description": "Pantau Aliran, Kecepatan, Kehilangan Head, Status Aktual, & Faktor Gesekan.",
        "box": {
          "top": 57.87,
          "left": 75.46,
          "width": 23.53,
          "height": 3.8
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m4-georef",
    "src": "./assets/help/help-georeference.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Modal Georeferensi Model Lokal ke WGS84",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Modal Georeferensi Model Lokal ke WGS84",
        "description": "Sejajarkan model skematik/CAD/UTM ke peta NKRI lewat titik kontrol atau geser/skala/rotasi.",
        "box": {
          "top": 19.32,
          "left": 23.4,
          "width": 53.2,
          "height": 61.36
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m4-s2",
    "src": "./assets/help/help-elevation-profile.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Sinkron DEM — Sinkron UTM Wilayah",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Sinkron DEM",
        "description": "Samakan elevasi node ujung pipa dengan data DEM aktif (SRTM / Copernicus / User DEM).",
        "box": {
          "top": 46.65,
          "left": 9.99,
          "width": 14.24,
          "height": 3.63
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Sinkron UTM Wilayah",
        "description": "Kalibrasi proyeksi jarak dan koordinat Easting/Northing ke zona UTM lokal.",
        "box": {
          "top": 46.52,
          "left": 23.9,
          "width": 10.33,
          "height": 3.88
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 3,
        "label": "Titik Maks (Deteksi Puncak Air-Lock)",
        "description": "Sorot titik tertinggi di jalur pipa untuk menentukan lokasi Air Valve.",
        "box": {
          "top": 46.65,
          "left": 33.9,
          "width": 13.69,
          "height": 3.63
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 4,
        "label": "Pasang Node (Belah Pipa di Kurva)",
        "description": "Aktifkan lalu klik di grafik profil untuk menanam Junction baru lengkap dengan elevasi DEM.",
        "box": {
          "top": 46.65,
          "left": 47.26,
          "width": 8.69,
          "height": 3.63
        },
        "badgePosition": "bottom-right",
        "verified": true
      },
      {
        "id": 5,
        "label": "Grafik Elevasi Tanah & Ringkasan Jarak/Kemiringan",
        "description": "Pantau elevasi min/rata-rata/maks, total jarak (m/ft), dan elevasi naik/turun.",
        "box": {
          "top": 58.52,
          "left": 9.83,
          "width": 58.77,
          "height": 20.8
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m5-s1",
    "src": "./assets/help/help-operational.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "7 Tab Data Operasional — Filter Kategori & Tambah Pattern",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "7 Tab Data Operasional",
        "description": "Berpindah antara Pola Waktu, Kurva, Pustaka Pompa/Pipa, Kontrol, Aturan, & Atribut Kustom.",
        "box": {
          "top": 16.06,
          "left": 15.93,
          "width": 66.27,
          "height": 5.05
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Filter Kategori & Tambah Pattern",
        "description": "Saring pola per kategori (Demand, Reservoir, Pompa, Energi, Sumber) dan tambah pola baru.",
        "box": {
          "top": 27.29,
          "left": 28.12,
          "width": 11.11,
          "height": 4.3
        },
        "badgePosition": "bottom-right",
        "verified": true
      },
      {
        "id": 3,
        "label": "Kartu Pola 24 Jam & Grafik Batang Live",
        "description": "Edit angka pengali jam #1–#24 dan lihat grafik batang langsung menyesuaikan.",
        "box": {
          "top": 34.1,
          "left": 16.94,
          "width": 66.12,
          "height": 3.55
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-dma",
    "src": "./assets/help/help-report-dma.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Tab DMA & Sensor — Analisis Penempatan Sensor & Sektor DMA",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab DMA & Sensor",
        "description": "Rekomendasi penempatan sensor tekanan optimal dan pembagian zona DMA.",
        "box": {
          "top": 26.73,
          "left": 41.68,
          "width": 10.31,
          "height": 4.37
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Analisis Penempatan Sensor & Sektor DMA",
        "description": "Evaluasi kurva cakupan sensor, meter inlet, serta katup batas antar-zona.",
        "box": {
          "top": 4.65,
          "left": 11.37,
          "width": 77.26,
          "height": 90.7
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-energy",
    "src": "./assets/help/help-report-energy.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Tab Energi Pompa & Penjadwal PLN WBP/LWBP — Rincian Biaya Energi & Pump Scheduler",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Energi Pompa & Penjadwal PLN WBP/LWBP",
        "description": "Audit konsumsi kWh/hari, biaya listrik per unit pompa, dan optimasi jam operasi.",
        "box": {
          "top": 26.73,
          "left": 51.6,
          "width": 10.31,
          "height": 4.37
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Rincian Biaya Energi & Pump Scheduler",
        "description": "Bandingkan beban puncak vs luar beban puncak dan cek rekomendasi penjadwalan pompa.",
        "box": {
          "top": 4.65,
          "left": 11.37,
          "width": 77.26,
          "height": 90.7
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-iwa",
    "src": "./assets/help/help-report-iwa.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Tab Neraca Air IWA & NRW — Ringkasan Neraca Air IWA",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Neraca Air IWA & NRW",
        "description": "Buka analisis kehilangan air (NRW), konsumsi resmi, dan efisiensi distribusi.",
        "box": {
          "top": 26.73,
          "left": 28.17,
          "width": 13.9,
          "height": 4.37
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Ringkasan Neraca Air IWA",
        "description": "Lihat komponen input sistem, konsumsi sah bermeter, dan estimasi kehilangan air.",
        "box": {
          "top": 4.65,
          "left": 11.37,
          "width": 77.26,
          "height": 90.7
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-quality",
    "src": "./assets/help/help-report-quality.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Tab Kualitas Air, Reaction Report & Flushing — Laporan Reaksi Massa & Perencana Auto-Flushing",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Kualitas Air, Reaction Report & Flushing",
        "description": "Analisis sisa klorin, umur air (AGE), pelacakan sumber, serta perencana auto-flushing.",
        "box": {
          "top": 26.73,
          "left": 61.53,
          "width": 9.05,
          "height": 4.37
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Laporan Reaksi Massa & Perencana Auto-Flushing",
        "description": "Pantau laju peluruhan Bulk/Wall/Tank (g/hari) dan daftar titik ujung untuk pembilasan pipa.",
        "box": {
          "top": 4.65,
          "left": 11.37,
          "width": 77.26,
          "height": 90.7
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-s1",
    "src": "./assets/help/help-demo-modal.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Pemilih Katalog 15 Demo Resmi — Tombol Muat & Simulasikan",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pemilih Katalog 15 Demo Resmi",
        "description": "Pilih salah satu dari 15 skenario jaringan siap simulasi lengkap dengan zona UTM NKRI.",
        "box": {
          "top": 21.93,
          "left": 25.04,
          "width": 49.92,
          "height": 5.7
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Tombol Muat & Simulasikan",
        "description": "Langsung memuat topologi jaringan beserta routing jalan [VERTICES] dan menjalankan EPANET 2.2.",
        "box": {
          "top": 86.37,
          "left": 61.53,
          "width": 13.43,
          "height": 4.7
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-s2",
    "src": "./assets/help/help-sim-settings.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Navigasi 14 Sub-Bagian Pengaturan — Parameter Mesin EPANET 2.2 WASM",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Navigasi 14 Sub-Bagian Pengaturan",
        "description": "Lompat cepat antara Umum, Waktu (EPS), Kebutuhan (DDA/PDA), Hidraulika, Kualitas Air, & Energi.",
        "box": {
          "top": 13.9,
          "left": 20.82,
          "width": 15.7,
          "height": 71.95
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Parameter Mesin EPANET 2.2 WASM",
        "description": "Atur unit aliran (LPS/GPM), formula H-W/D-W/C-M, durasi EPS, dan toleransi konvergensi.",
        "box": {
          "top": 7.15,
          "left": 20.74,
          "width": 58.52,
          "height": 85.7
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m6-s4",
    "src": "./assets/help/help-demo-report.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "5 Tab Laporan Simulasi EPANET 2.2 — Laporan .rpt Interaktif & Diagnostik",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "5 Tab Laporan Simulasi EPANET 2.2",
        "description": "Akses Laporan .rpt & Diagnostik, Neraca Air IWA, DMA & Sensor, Energi Pompa, & Kualitas Air.",
        "box": {
          "top": 26.73,
          "left": 13.01,
          "width": 73.98,
          "height": 4.49
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Laporan .rpt Interaktif & Diagnostik",
        "description": "Klik ID node/pipa langsung di log .rpt untuk melompat ke aset di peta.",
        "box": {
          "top": 32.02,
          "left": 13.01,
          "width": 73.98,
          "height": 53.83
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 3,
        "label": "Ekspor Laporan Eksekutif (.pdf) & CAD (.dxf)",
        "description": "Unduh laporan eksekutif PDF atau ekspor langsung ke CAD .dxf dan .rpt.",
        "box": {
          "top": 89.28,
          "left": 38.01,
          "width": 9.68,
          "height": 4.45
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-print",
    "src": "./assets/help/help-map-print.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Layout Cetak Peta Teknis (PDF / PNG)",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Layout Cetak Peta Teknis (PDF / PNG)",
        "description": "Susun judul peta, ukuran kertas, skala bar, panah utara, dan legenda simbologi siap cetak.",
        "box": {
          "top": 2.65,
          "left": 0.9,
          "width": 98.2,
          "height": 94.7
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-query",
    "src": "./assets/help/help-map-query.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Filter Kondisi (Map Query) — Skeletonisasi Jaringan (Panel Kiri)",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Filter Kondisi (Map Query)",
        "description": "Saring node atau pipa berdasarkan tekanan, kecepatan, diameter, maupun status.",
        "box": {
          "top": 67.75,
          "left": 75.82,
          "width": 23.44,
          "height": 29.2
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Skeletonisasi Jaringan (Panel Kiri)",
        "description": "Pangkas cabang buntu dan gabungkan pipa seri dengan menjaga total kebutuhan air.",
        "box": {
          "top": 61.79,
          "left": 4.26,
          "width": 20.78,
          "height": 30.42
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 3,
        "label": "Zona UTM 46N–54S & Validasi Wilayah NKRI",
        "description": "Konfirmasi sistem koordinat dan zona UTM aktif di panel kanan tab Peta.",
        "box": {
          "top": 38.67,
          "left": 75.82,
          "width": 23.44,
          "height": 27.78
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-s1",
    "src": "./assets/help/help-symbology-utm.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Tema Simbologi & Skala Rentang (Aktif vs All EPS) — Simbologi Node (Warna, Rentang, Kelas, Ramp, Label)",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tema Simbologi & Skala Rentang (Aktif vs All EPS)",
        "description": "Simpan tema presentasi dan pilih kalibrasi skala rentang per jam atau seluruh EPS.",
        "box": {
          "top": 19.73,
          "left": 75.77,
          "width": 23.54,
          "height": 10.55
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Simbologi Node (Warna, Rentang, Kelas, Ramp, Label)",
        "description": "Atur pewarnaan node berdasarkan Tekanan, Head, Elevasi, atau Umur Air.",
        "box": {
          "top": 30.98,
          "left": 75.77,
          "width": 23.54,
          "height": 39.05
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 3,
        "label": "Legenda Peta Interaktif",
        "description": "Memperbarui kelas batas dan palet warna secara langsung mengikuti hasil simulasi.",
        "box": {
          "top": 17.6,
          "left": 3.98,
          "width": 12.04,
          "height": 43.8
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-s2",
    "src": "./assets/help/help-symbology-links.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Simbologi Tautan (Aliran, Kecepatan, Diameter, Panah) — Simbologi Zona / DMA & Titik Pelanggan",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Simbologi Tautan (Aliran, Kecepatan, Diameter, Panah)",
        "description": "Warnai pipa berdasarkan aliran/kecepatan dan aktifkan panah arah aliran.",
        "box": {
          "top": 23.23,
          "left": 75.77,
          "width": 23.54,
          "height": 38.29
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Simbologi Zona / DMA & Titik Pelanggan",
        "description": "Atur visibilitas poligon DMA serta pewarnaan label blok pelayanan.",
        "box": {
          "top": 62.23,
          "left": 75.77,
          "width": 23.54,
          "height": 21.67
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-s3",
    "src": "./assets/help/help-dark-canvas.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Pengganti Peta Dasar (Dark Canvas Otomatis) — Pemilih 7 Lapisan Peta Dasar & Overlay",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Pengganti Peta Dasar (Dark Canvas Otomatis)",
        "description": "Otomatis beralih ke Dark Canvas pada Mode Gelap atau pilih Satellite Hybrid (over-zoom 24).",
        "box": {
          "top": 88.1,
          "left": 3.98,
          "width": 6.89,
          "height": 6.8
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 2,
        "label": "Pemilih 7 Lapisan Peta Dasar & Overlay",
        "description": "Pilih Monochrome, OpenStreetMap, Dark Canvas, Satellite Imagery, Satellite Hybrid, Topography, atau CAD Blank.",
        "box": {
          "top": 53.58,
          "left": 75.77,
          "width": 23.54,
          "height": 22.13
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m7-s4",
    "src": "./assets/help/help-utm-sync.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Tombol Sinkron Sistem Tampilan Koordinat — Tombol Sinkron Zona UTM Wilayah NKRI (46N–54S)",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tombol Sinkron Sistem Tampilan Koordinat",
        "description": "Beralih cepat antara koordinat geografis WGS84 dan meter proyeksi UTM.",
        "box": {
          "top": 55.87,
          "left": 76.08,
          "width": 23.23,
          "height": 7.09
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Tombol Sinkron Zona UTM Wilayah NKRI (46N–54S)",
        "description": "Deteksi otomatis zona UTM 46N–54S Indonesia lengkap dengan kode EPSG resmi.",
        "box": {
          "top": 62.91,
          "left": 76.08,
          "width": 23.23,
          "height": 7.09
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 3,
        "label": "Status Validasi Proyeksi NKRI",
        "description": "Menampilkan koordinat aktif dan verifikasi batas wilayah Indonesia.",
        "box": {
          "top": 76.2,
          "left": 76.08,
          "width": 23.23,
          "height": 5.88
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-boq",
    "src": "./assets/help/help-boq-panel.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Tab RAB / BoQ (Estimasi Biaya Aset) — Tabel Volume & Harga Satuan Lokal",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab RAB / BoQ (Estimasi Biaya Aset)",
        "description": "Rekap volume panjang pipa per diameter/material serta jumlah pompa, katup, dan aksesoris.",
        "box": {
          "top": 56.88,
          "left": 67.88,
          "width": 7.52,
          "height": 3.86
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Tabel Volume & Harga Satuan Lokal",
        "description": "Sesuaikan harga satuan proyek dan dapatkan estimasi anggaran langsung dari model jaringan.",
        "box": {
          "top": 60.72,
          "left": 3.04,
          "width": 72.36,
          "height": 36.18
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-calib",
    "src": "./assets/help/help-calibration-plot.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Tab Kalibrasi Model vs Lapangan — Impor Data Sensor (.csv / .json / .zip)",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Kalibrasi Model vs Lapangan",
        "description": "Bandingkan bacaan manometer/flowmeter dengan hasil simulasi beserta RMSE.",
        "box": {
          "top": 56.88,
          "left": 42.88,
          "width": 6.66,
          "height": 3.86
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Impor Data Sensor (.csv / .json / .zip)",
        "description": "Muat log ukur lapangan otomatis untuk dicocokkan ke node & jam EPS.",
        "box": {
          "top": 62.35,
          "left": 3.98,
          "width": 18.37,
          "height": 3.8
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 3,
        "label": "Auto-Kalibrasi Kekasaran C & Pengali Demand",
        "description": "Sesuaikan kekasaran C dan demand multiplier agar error model seminimal mungkin.",
        "box": {
          "top": 62.23,
          "left": 22.18,
          "width": 17.28,
          "height": 4.05
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-crisis",
    "src": "./assets/help/help-crisis-panel.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Tab Darurat AI (Asisten Krisis) — Analisis Dampak & Rencana Aksi Mitigasi",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Darurat AI (Asisten Krisis)",
        "description": "Simulasikan respons cepat skenario bocor pipa utama, pompa mati, atau lonjakan kebutuhan.",
        "box": {
          "top": 56.88,
          "left": 48.9,
          "width": 7.05,
          "height": 3.86
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Analisis Dampak & Rencana Aksi Mitigasi",
        "description": "Evaluasi area tekanan kritis dan saran penutupan katup / penyeimbangan pompa darurat.",
        "box": {
          "top": 60.72,
          "left": 3.04,
          "width": 72.36,
          "height": 36.18
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-s1",
    "src": "./assets/help/help-bottom-panel.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "10 Tab Panel Analisis Bawah — Sub-Tab Kategori Aset",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "10 Tab Panel Analisis Bawah",
        "description": "Akses Tabel Data, Profil HGL, Grafik Waktu, Fire Flow, Katup, Kalibrasi, Darurat AI, Skrip, Skenario, & RAB/BoQ.",
        "box": {
          "top": 56.88,
          "left": 3.66,
          "width": 74.32,
          "height": 3.86
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Sub-Tab Kategori Aset",
        "description": "Berpindah antar Sambungan, Pipa, Pompa, Katup, Reservoir, Tangki, Pelanggan (SR), & Zona.",
        "box": {
          "top": 62.23,
          "left": 3.98,
          "width": 58.69,
          "height": 3.88
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 3,
        "label": "Tabel Interaktif + Edit Sel Langsung (Inline)",
        "description": "Klik sel untuk mengubah diameter/elevasi/kekasaran langsung dengan Undo/Redo.",
        "box": {
          "top": 71.18,
          "left": 4.05,
          "width": 70.33,
          "height": 28.82
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-s3",
    "src": "./assets/help/help-hgl-profile.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Tab Profil HGL (Hydraulic Grade Line) — Grafik HGL vs Elevasi Tanah & Jalur Node",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Profil HGL (Hydraulic Grade Line)",
        "description": "Evaluasi garis kemiringan hidrolik terhadap elevasi tanah & batas aman water hammer.",
        "box": {
          "top": 56.88,
          "left": 10.38,
          "width": 7.29,
          "height": 3.86
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Grafik HGL vs Elevasi Tanah & Jalur Node",
        "description": "Pastikan kurva HGL biru tetap di atas garis profil elevasi tanah agar bebas tekanan negatif.",
        "box": {
          "top": 60.72,
          "left": 3.04,
          "width": 72.36,
          "height": 36.18
        },
        "badgePosition": "bottom-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m8-s4",
    "src": "./assets/help/help-scenarios.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Tab Skenario Desain & Branching — Manajemen Cabang & Perbandingan Selisih Δ",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tab Skenario Desain & Branching",
        "description": "Buat alternatif skenario desain dalam satu berkas .idpnet.json tanpa merusak base model.",
        "box": {
          "top": 56.88,
          "left": 62.96,
          "width": 8.14,
          "height": 3.86
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Manajemen Cabang & Perbandingan Selisih Δ",
        "description": "Bandingkan perubahan tekanan dan kecepatan antara skenario aktif terhadap jaringan utama.",
        "box": {
          "top": 60.72,
          "left": 3.04,
          "width": 72.36,
          "height": 36.18
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 3,
        "label": "Kontrol Skenario Cepat di Status Bar",
        "description": "Aktifkan mode cabang dan berpindah antar skenario langsung dari bilah bawah.",
        "box": {
          "top": 96.23,
          "left": 0,
          "width": 88.13,
          "height": 3.77
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m9-s1",
    "src": "./assets/help/help-left-panel.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Rel 3 Ikon: Tinjauan, Koleksi, Skrip — Tombol Periksa (Jalankan Audit Topologi)",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Rel 3 Ikon: Tinjauan, Koleksi, Skrip",
        "description": "Beralih cepat antara audit topologi, koleksi/zona DMA, dan editor skrip JS.",
        "box": {
          "top": 9.65,
          "left": 0,
          "width": 3.79,
          "height": 87.2
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 2,
        "label": "Tombol Periksa (Jalankan Audit Topologi)",
        "description": "Memindai aset terisolasi, kedekatan, persilangan pipa, dan konektivitas sumber.",
        "box": {
          "top": 10.9,
          "left": 18.87,
          "width": 6.25,
          "height": 3.76
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 3,
        "label": "Atur Toleransi Kedekatan (meter)",
        "description": "Batas jarak deteksi ujung pipa nyaris menempel agar mudah disambung ulang.",
        "box": {
          "top": 25.9,
          "left": 19.42,
          "width": 5.7,
          "height": 3.51
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 4,
        "label": "7 Kategori Audit Topologi, SPAM & Skeletonisasi",
        "description": "Klik setiap kategori untuk menyorot temuan langsung ke lokasi aset di peta.",
        "box": {
          "top": 31.46,
          "left": 4.26,
          "width": 20.78,
          "height": 39.72
        },
        "badgePosition": "bottom-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m9-s3",
    "src": "./assets/help/help-left-scripts.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Tombol Jalankan Skrip — Asisten Skrip Bahasa Natural",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Tombol Jalankan Skrip",
        "description": "Eksekusi skrip JavaScript secara lokal di sandbox tanpa unggah data ke server.",
        "box": {
          "top": 10.9,
          "left": 18.24,
          "width": 6.88,
          "height": 3.76
        },
        "badgePosition": "bottom-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Asisten Skrip Bahasa Natural",
        "description": "Tulis perintah singkat lalu klik Buat untuk menghasilkan skrip otomatis.",
        "box": {
          "top": 15.34,
          "left": 3.09,
          "width": 23.12,
          "height": 9.95
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 3,
        "label": "Editor JS (network, ui, selection, table, log)",
        "description": "Tulis atau ubah kode otomasi analisis maupun modifikasi properti jaringan massal.",
        "box": {
          "top": 30.71,
          "left": 4.03,
          "width": 21.24,
          "height": 15.33
        },
        "badgePosition": "bottom-right",
        "verified": true
      },
      {
        "id": 4,
        "label": "17 Contoh Skrip Siap Klik",
        "description": "Kumpulan skrip audit topologi, DMA, ekspor CSV, hingga pembaruan diameter massal.",
        "box": {
          "top": 52.21,
          "left": 4.03,
          "width": 21.24,
          "height": 47.79
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m9-s4",
    "src": "./assets/help/help-script-output.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Log Konsol Eksekusi Sandbox Lokal — Tabel Output Rekap + Salin/Unduh CSV",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Log Konsol Eksekusi Sandbox Lokal",
        "description": "Mencatat hasil cetak log() dan durasi eksekusi skrip di browser.",
        "box": {
          "top": 36.72,
          "left": 20.98,
          "width": 58.04,
          "height": 8.94
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Tabel Output Rekap + Salin/Unduh CSV",
        "description": "Klik ID aset untuk zoom ke peta atau ekspor tabel hasil langsung ke CSV.",
        "box": {
          "top": 46.71,
          "left": 20.98,
          "width": 58.04,
          "height": 17.82
        },
        "badgePosition": "top-right",
        "verified": true
      },
      {
        "id": 3,
        "label": "Lihat di Panel Bawah",
        "description": "Perkecil hasil eksekusi ke tab Output Skrip pada Panel Analisis Bawah.",
        "box": {
          "top": 67.21,
          "left": 63.63,
          "width": 10.63,
          "height": 3.78
        },
        "badgePosition": "top-left",
        "verified": true
      }
    ]
  },
  {
    "slideId": "m9-spam",
    "src": "./assets/help/help-audit-spam.png",
    "naturalWidth": 1280,
    "naturalHeight": 800,
    "alt": "Header Audit Teknis SPAM (Skor % & Temuan) — Tombol Buka Auto-Sizing di Tabel Pipa",
    "verified": true,
    "callouts": [
      {
        "id": 1,
        "label": "Header Audit Teknis SPAM (Skor % & Temuan)",
        "description": "Menampilkan persentase kepatuhan hidrolika dan jumlah temuan di jaringan aktif.",
        "box": {
          "top": 56.87,
          "left": 4.26,
          "width": 20.78,
          "height": 4.87
        },
        "badgePosition": "top-left",
        "verified": true
      },
      {
        "id": 2,
        "label": "Tombol Buka Auto-Sizing di Tabel Pipa",
        "description": "Ubah ambang audit P/V/Diameter lalu buka fitur Auto-Sizing langsung di Tabel Pipa.",
        "box": {
          "top": 69.16,
          "left": 5.04,
          "width": 19.22,
          "height": 4.27
        },
        "badgePosition": "bottom-right",
        "verified": true
      },
      {
        "id": 3,
        "label": "Panel Audit Teknis SPAM & Daftar Temuan",
        "description": "Kriteria tekanan, kecepatan, diameter min, serta daftar aset yang perlu ditinjau.",
        "box": {
          "top": 56.75,
          "left": 4.18,
          "width": 20.94,
          "height": 43.25
        },
        "badgePosition": "top-right",
        "verified": true
      }
    ]
  }
];

/**
 * Pemetaan slide alias yang memakai ulang screenshot yang sama agar tetap
 * memperoleh kotak merah terverifikasi dengan rasio dimensi piksel asli.
 */
export const HELP_SLIDE_ALIASES: Record<string, string> = {
  'm3-s2': 'm4-s2',
  'm3-s4': 'm1-s4',
  'm4-s1': 'm2-s2',
  'm4-s3': 'm4-s2',
  'm4-s4': 'm4-s2',
  'm5-s2': 'm5-s1',
  'm5-s3': 'm3-s1',
  'm5-s4': 'm8-s1',
  'm6-s3': 'm1-s4',
  'm8-s2': 'm8-s1',
  'm9-s2': 'm9-s1',
  'm10-s2': 'm1-s2',
  'm10-s3': 'm4-georef',
  'm10-s4': 'm1-s4',
  'm11-s2': 'm11-s1',
  'm11-s3': 'm11-s1',
};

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

export function resolveSlideAnnotationSpec(slide: Pick<HelpCarouselSlide, 'id' | 'src' | 'alt' | 'naturalWidth' | 'naturalHeight' | 'annotations' | 'verified'>): HelpAnnotatedScreenshotSpec {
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
    naturalHeight: slide.naturalHeight ?? 800,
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
