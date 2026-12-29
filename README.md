<div align="center">
  <img src="public/icons/pwa-192x192.png" alt="Logo Indopanet" width="88" />

  <h1>Indopanet</h1>

  <p>
    <strong>Aplikasi Web/PWA Pemodelan &amp; Simulasi Hidrolika Jaringan Air Minum Indonesia</strong><br />
    EPANET 2.2 WebAssembly · DEM Elevasi &amp; UTM 46N–54S · Lokal-First &amp; Kolaborasi Cloud Opsional
  </p>

  <p>
    <a href="#tampilan-utama">Tampilan Utama</a> ·
    <a href="#fitur-lengkap">Fitur Lengkap</a> ·
    <a href="#arsitektur--tech-stack">Tech Stack</a> ·
    <a href="#instalasi--menjalankan-secara-lokal">Instalasi Lokal</a> ·
    <a href="#struktur-proyek">Struktur Proyek</a> ·
    <a href="#lisensi--atribusi">Lisensi</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/Version-1.0.0-0B6E8C?style=flat-square" alt="Versi 1.0.0" />
    <img src="https://img.shields.io/badge/EPANET-2.2_WASM-0E7490?style=flat-square" alt="EPANET 2.2 WASM" />
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=0A0A0A" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript 7" />
    <img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite 8" />
    <img src="https://img.shields.io/badge/Firebase-Firestore_%26_Auth-FFCA28?style=flat-square&logo=firebase&logoColor=black" alt="Firebase Firestore dan Auth" />
    <img src="https://img.shields.io/badge/PWA-Installable-0F766E?style=flat-square" alt="PWA Installable" />
    <img src="https://img.shields.io/badge/License-MIT-emerald?style=flat-square" alt="Lisensi MIT" />
  </p>
</div>

---

## Tentang Indopanet

**Indopanet** adalah aplikasi web dan PWA pemodelan hidrolika serta kualitas air jaringan distribusi air minum untuk insinyur, staf teknis PDAM/Perumda Air Minum, konsultan SPAM, mahasiswa, dan operator lapangan di Indonesia.

Perhitungan hidrolika dijalankan langsung di browser melalui **EPANET 2.2 WebAssembly** dengan pendekatan *local-first*: seluruh fitur inti bekerja tanpa akun dan tanpa ketergantungan server eksternal. Tersedia pula fitur opsional **Kolaborasi Cloud** berbasis Firebase Authentication dan Cloud Firestore, serta **Indopanet AI Agent** dengan perutean multi-model di sisi server dan fallback deterministik lokal.

---

## Tampilan Utama

Seluruh tangkapan layar di bawah diambil langsung dari eksekusi nyata aplikasi (menggunakan studi kasus bawaan seperti Demo #06 dan Demo #15). Galeri lengkap **110 tangkapan layar** (11 modul × 10 langkah) tersedia pada bagian indeks di bawah tabel ini.

### Beranda, Kanvas GIS, Responsivitas & Inspector

| Layar Sambutan | Kanvas Demo #15 (Hasil Simulasi EPANET 2.2) |
| :---: | :---: |
| <img src="public/assets/help/modul-1-beranda-berkas-navigasi/01-layar-sambutan.png" alt="Layar sambutan Indopanet dengan opsi mulai proyek baru, impor INP, draf lokal, dan GIS" width="100%" /> | <img src="public/assets/help/modul-2-canvas-gis-vertex/01-kanvas-demo15-hasil.png" alt="Kanvas peta Demo 15 setelah simulasi EPANET 2.2 selesai dengan simbologi tekanan dan aliran" width="100%" /> |
| *Beranda awal: proyek baru, impor `.inp`, draf lokal, dan GIS.* | *Kanvas peta aktif pasca-simulasi dengan header terpadu satu baris.* |

| Peta Dasar Dark Canvas (Mode Gelap) | Tata Letak Tablet Responsif (Mode Sentuh) |
| :---: | :---: |
| <img src="public/assets/help/modul-2-canvas-gis-vertex/05-dark-canvas.png" alt="Kanvas Indopanet pada mode gelap dengan basemap Dark Canvas" width="100%" /> | <img src="public/assets/help/modul-2-canvas-gis-vertex/10-tata-letak-tablet-responsif.png" alt="Tampilan responsif tablet dengan header dua baris dan kanvas tanpa overflow" width="100%" /> |
| *Peralihan otomatis ke Dark Canvas saat tema gelap aktif.* | *Header 2 baris responsif dan dukungan Mode Sentuh pada tablet/HP.* |

| Inspector Pipa & Properti Aset | Profil Ketinggian Pipa & Deteksi Titik Maks |
| :---: | :---: |
| <img src="public/assets/help/modul-3-asset-inspector/04-inspector-pipa.png" alt="Panel Inspector Aset menampilkan properti ruas pipa dan hasil simulasi" width="100%" /> | <img src="public/assets/help/modul-4-elevation-profile/08-deteksi-titik-maks-airlock.png" alt="Grafik profil elevasi pipa menampilkan deteksi titik maksimum potensi air-lock" width="100%" /> |
| *Panel kanan untuk penyuntingan parameter aset dan hasil hidrolika.* | *Profil elevasi DEM sepanjang pipa dan penanda potensi air-lock.* |

### Data Operasional, Laporan Simulasi 5 Tab & Cetak Peta

| Pola Kebutuhan 24 Jam (Patterns) | Pemilih 15 Demo Simulasi |
| :---: | :---: |
| <img src="public/assets/help/modul-5-data-operasional/02-pola-kebutuhan-24jam.png" alt="Editor pola waktu kebutuhan air 24 jam pada menu Data Operasional" width="100%" /> | <img src="public/assets/help/modul-6-simulation-eps-report/01-modal-15-demo-simulasi.png" alt="Modal katalog 15 demo simulasi Indopanet dengan badge zona UTM Indonesia" width="100%" /> |
| *Pengaturan pola kebutuhan, kurva pompa/tangki, kontrol, dan rules.* | *15 skenario belajar bertahap lengkap dengan zona UTM dan EPSG.* |

| Laporan Tab 2: Neraca Air IWA & NRW | Laporan Tab 3: DMA & Rekomendasi Sensor |
| :---: | :---: |
| <img src="public/assets/help/modul-6-simulation-eps-report/07-laporan-tab-iwa.png" alt="Tab Neraca Air IWA dan NRW pada Laporan Simulasi menampilkan matriks SIV dan kebocoran" width="100%" /> | <img src="public/assets/help/modul-6-simulation-eps-report/08-laporan-tab-dma-sensor.png" alt="Tab DMA dan rekomendasi sensor tekanan serta meter induk pada Laporan Simulasi" width="100%" /> |
| *Matriks SIV, kehilangan komersial/fisik, CARL/UARL, dan proyeksi NRW.* | *Pembagian sektor DMA, katup batas isolasi, dan cakupan sensor.* |

| Laporan Tab 4: Energi Pompa & Penjadwal | Laporan Tab 5: Kualitas Air & Reaction Report |
| :---: | :---: |
| <img src="public/assets/help/modul-6-simulation-eps-report/09-laporan-tab-energi.png" alt="Tab Energi Pompa menampilkan konsumsi kWh, profil daya 24 jam, dan biaya listrik" width="100%" /> | <img src="public/assets/help/modul-6-simulation-eps-report/10-laporan-tab-kualitas-air.png" alt="Tab Kualitas Air menampilkan sisa klorin, peluruhan massa, dan auto-flushing" width="100%" /> |
| *Konsumsi energi (kWh), daya puncak, biaya tarif, dan penjadwal pompa.* | *Kepatuhan kualitas air, koefisien `[REACTIONS]`, dan booster `[SOURCES]`.* |

### Cetak Peta, Panel Analisis Bawah, Review, GIS & AI Agent

| Layout Cetak Peta (WYSIWYG) | Panel Bawah: Tab RAB / BoQ |
| :---: | :---: |
| <img src="public/assets/help/modul-7-peta-dem-simbologi-utm/08-layout-cetak-peta.png" alt="Dialog layout cetak peta dengan pilihan ukuran kertas, orientasi, graticule UTM, dan kop gambar" width="100%" /> | <img src="public/assets/help/modul-8-bottom-analysis-scenarios/10-tab-rab-boq-biaya.png" alt="Tab RAB dan BoQ menampilkan estimasi biaya proyek, panjang pipa, dan ekspor Excel 9 sheet" width="100%" /> |
| *Cetak peta A4/A3/A2 (lanskap/potret) dengan kop, skala, dan grid UTM.* | *Rekap biaya otomatis per item/DMA beserta ekspor CSV dan Excel.* |

| Panel Kiri: Audit Teknis SPAM & Skeletonisasi | Georeferensi Koordinat `.inp` ke WGS84 |
| :---: | :---: |
| <img src="public/assets/help/modul-9-left-review-collections-scripts/02-audit-teknis-spam.png" alt="Panel Audit Teknis SPAM menampilkan skor kepatuhan jaringan dan daftar peringatan ruas pipa" width="100%" /> | <img src="public/assets/help/modul-10-gis-customer-georef/06-georeferensi-inp-wgs84.png" alt="Modal georeferensi koordinat lokal file INP ke proyeksi WGS84 dan zona UTM" width="100%" /> |
| *Pemeriksaan tekanan, kecepatan, diameter, dan pintasan Auto-Sizing.* | *Transformasi koordinat proyek lokal (termasuk 2-titik kontrol) ke WGS84.* |

| Indopanet AI Agent & Maskot (100 Tips) | Analisis Jaringan via AI Agent (Mode Gelap) |
| :---: | :---: |
| <img src="public/assets/help/modul-11-ai-agent-indopanet/03-maskot-dan-100-tips.png" alt="Panel Indopanet AI Agent menampilkan Maskot Indopanet dengan rotasi 100 tips praktis" width="100%" /> | <img src="public/assets/help/modul-11-ai-agent-indopanet/09-ai-agent-mode-gelap.png" alt="Hasil analisis jaringan nyata oleh Indopanet AI Agent dalam mode gelap" width="100%" /> |
| *Maskot dengan 100 tips bergilir tiap 10 detik dan saran perintah cepat.* | *Ringkasan metrik hidrolika nyata dengan tombol umpan balik jawaban.* |

<details>
<summary><strong>Lihat indeks lengkap seluruh 110 tangkapan layar panduan (Modul 01–11)</strong></summary>

Seluruh file berikut tersimpan di `public/assets/help/` dan digunakan langsung oleh modal dokumentasi interaktif `help.indopanet`:

#### Modul 01 — Beranda Proyek, Menu Berkas (.idpnet.json) & Status Bar

- [Langkah 1/10 — Layar sambutan saat studio pertama kali dibuka](public/assets/help/modul-1-beranda-berkas-navigasi/01-layar-sambutan.png) (`1280×720`)
- [Langkah 2/10 — Header terpadu satu baris & kanvas peta utama](public/assets/help/modul-1-beranda-berkas-navigasi/02-header-terpadu.png) (`1280×720`)
- [Langkah 3/10 — Menu Berkas lengkap untuk proyek & berkas lokal](public/assets/help/modul-1-beranda-berkas-navigasi/03-menu-berkas.png) (`1280×720`)
- [Langkah 4/10 — Submenu Proyek Baru & akses ke 15 jaringan demo](public/assets/help/modul-1-beranda-berkas-navigasi/04-submenu-baru.png) (`1280×720`)
- [Langkah 5/10 — Submenu Impor (.inp, GIS, titik pelanggan & zona)](public/assets/help/modul-1-beranda-berkas-navigasi/05-submenu-impor.png) (`1280×720`)
- [Langkah 6/10 — Submenu Ekspor (.inp, .dxf, .kml/.kmz, Excel & PDF)](public/assets/help/modul-1-beranda-berkas-navigasi/06-submenu-ekspor.png) (`1280×720`)
- [Langkah 7/10 — Menu Bantuan, Proyek Lokal, PWA, Donasi & Masukan](public/assets/help/modul-1-beranda-berkas-navigasi/07-menu-bantuan-proyek.png) (`1280×720`)
- [Langkah 8/10 — Dialog Kolaborasi Cloud opsional (local-first default)](public/assets/help/modul-1-beranda-berkas-navigasi/08-kolaborasi-cloud.png) (`1280×720`)
- [Langkah 9/10 — Pemilih 15 Demo Simulasi Belajar siap pakai](public/assets/help/modul-1-beranda-berkas-navigasi/09-pilih-demo-belajar.png) (`1280×720`)
- [Langkah 10/10 — Status bar proyek aktif, ganti satuan & skenario](public/assets/help/modul-1-beranda-berkas-navigasi/10-statusbar-proyek-aktif.png) (`1280×720`)

#### Modul 02 — Kanvas Peta, 10 Alat Menggambar, Cari Wilayah & Editor Vertices

- [Langkah 1/10 — Kanvas Demo 15 hasil simulasi EPANET 2.2 WASM](public/assets/help/modul-2-canvas-gis-vertex/01-kanvas-demo15-hasil.png) (`1280×720`)
- [Langkah 2/10 — Deretan alat gambar node, pipa, katup & SR](public/assets/help/modul-2-canvas-gis-vertex/02-alat-gambar-peta.png) (`1280×720`)
- [Langkah 3/10 — Pencarian wilayah Indonesia (BPS) di atas peta](public/assets/help/modul-2-canvas-gis-vertex/03-cari-wilayah-bps.png) (`1280×720`)
- [Langkah 4/10 — Pilihan 7 peta dasar (basemap) & over-zoom](public/assets/help/modul-2-canvas-gis-vertex/04-pilihan-basemap.png) (`1280×720`)
- [Langkah 5/10 — Mode Gelap & Dark Canvas otomatis](public/assets/help/modul-2-canvas-gis-vertex/05-dark-canvas.png) (`1280×720`)
- [Langkah 6/10 — Menu klik-kanan salin koordinat WGS84 (EPSG:4326)](public/assets/help/modul-2-canvas-gis-vertex/06-salin-koordinat-wgs84.png) (`1280×720`)
- [Langkah 7/10 — Alat gambar pipa aktif beserta panel parameter](public/assets/help/modul-2-canvas-gis-vertex/07-mode-gambar-pipa.png) (`1280×720`)
- [Langkah 8/10 — Indikator level zoom, elevasi DEM & satuan](public/assets/help/modul-2-canvas-gis-vertex/08-zoom-elevasi-dem.png) (`1280×720`)
- [Langkah 9/10 — Alat Pilih Area (M) untuk seleksi banyak aset](public/assets/help/modul-2-canvas-gis-vertex/09-pilih-area-massal.png) (`1280×720`)
- [Langkah 10/10 — Tampilan responsif tablet dengan header 2 baris](public/assets/help/modul-2-canvas-gis-vertex/10-tata-letak-tablet-responsif.png) (`768×432`)

#### Modul 03 — Inspector Aset & Panel Kanan Peta/Layer

- [Langkah 1/10 — Inspector Aset kosong dengan pintasan cepat](public/assets/help/modul-3-asset-inspector/01-inspector-kosong.png) (`1280×720`)
- [Langkah 2/10 — Tabel Data untuk memilih aset langsung ke peta](public/assets/help/modul-3-asset-inspector/02-tabel-pilih-aset.png) (`1280×720`)
- [Langkah 3/10 — Inspector Sambungan (Junction) & hasil tekanan](public/assets/help/modul-3-asset-inspector/03-inspector-junction.png) (`1280×720`)
- [Langkah 4/10 — Inspector Pipa, material, debit & kecepatan](public/assets/help/modul-3-asset-inspector/04-inspector-pipa.png) (`1280×720`)
- [Langkah 5/10 — Inspector Pompa, kurva & status operasi](public/assets/help/modul-3-asset-inspector/05-inspector-pompa.png) (`1280×720`)
- [Langkah 6/10 — Inspector Katup (PRV/PSV/FCV/TCV) & setting](public/assets/help/modul-3-asset-inspector/06-inspector-katup.png) (`1280×720`)
- [Langkah 7/10 — Inspector Reservoir & tinggi tekan total](public/assets/help/modul-3-asset-inspector/07-inspector-reservoir.png) (`1280×720`)
- [Langkah 8/10 — Inspector Tangki (elevasi, diameter & level air)](public/assets/help/modul-3-asset-inspector/08-inspector-tangki.png) (`1280×720`)
- [Langkah 9/10 — Inspector Titik Pelanggan (SR) terhubung pipa](public/assets/help/modul-3-asset-inspector/09-inspector-pelanggan.png) (`1280×720`)
- [Langkah 10/10 — Panel Peta & Layer untuk mengatur simbologi](public/assets/help/modul-3-asset-inspector/10-panel-kanan-peta-layer.png) (`1280×720`)

#### Modul 04 — Profil Ketinggian Pipa, Titik Maks (Air-Lock) & Pasang Node

- [Langkah 1/10 — Pilih pipa di tabel untuk memeriksa profil](public/assets/help/modul-4-elevation-profile/01-pilih-pipa-perbukitan.png) (`1280×720`)
- [Langkah 2/10 — Bagian KONEKSI & tombol Profil Ketinggian](public/assets/help/modul-4-elevation-profile/02-buka-profil-dari-inspector.png) (`1280×720`)
- [Langkah 3/10 — Panel Profil Ketinggian pipa P-TR terbuka](public/assets/help/modul-4-elevation-profile/03-panel-profil-elevasi.png) (`1280×720`)
- [Langkah 4/10 — Statistik panjang, elevasi min/maks & kelandaian](public/assets/help/modul-4-elevation-profile/04-ringkasan-statistik-elevasi.png) (`1280×720`)
- [Langkah 5/10 — Grafik kontur elevasi tanah sepanjang pipa](public/assets/help/modul-4-elevation-profile/05-grafik-kontur-svg.png) (`1280×720`)
- [Langkah 6/10 — Tooltip interaktif jarak, elevasi & koordinat UTM](public/assets/help/modul-4-elevation-profile/06-tooltip-jarak-elevasi.png) (`1280×720`)
- [Langkah 7/10 — Tombol Sinkron DEM & Sinkron UTM di header panel](public/assets/help/modul-4-elevation-profile/07-sinkron-dem-utm.png) (`1280×720`)
- [Langkah 8/10 — Deteksi Titik Maks (potensi air-lock)](public/assets/help/modul-4-elevation-profile/08-deteksi-titik-maks-airlock.png) (`1280×720`)
- [Langkah 9/10 — Rekomendasi aksesoris (WO/AV) & info node ujung](public/assets/help/modul-4-elevation-profile/09-perlengkapan-dan-footer.png) (`1280×720`)
- [Langkah 10/10 — Tombol Pasang Node di jalur & tutup panel](public/assets/help/modul-4-elevation-profile/10-pasang-node-dan-tutup.png) (`1280×720`)

#### Modul 05 — Data Operasional: Pola, Kurva, Pustaka, Kontrol & Aturan

- [Langkah 1/10 — Dropdown 8 pilihan menu Data Operasional](public/assets/help/modul-5-data-operasional/01-menu-data-operasional.png) (`1280×720`)
- [Langkah 2/10 — Editor Pola Waktu (Patterns) kebutuhan 24 jam](public/assets/help/modul-5-data-operasional/02-pola-kebutuhan-24jam.png) (`1280×720`)
- [Langkah 3/10 — Editor Kurva Karakteristik Pompa & Tangki](public/assets/help/modul-5-data-operasional/03-kurva-pompa-dan-tangki.png) (`1280×720`)
- [Langkah 4/10 — Pustaka Pompa standar siap pakai ulang](public/assets/help/modul-5-data-operasional/04-pustaka-pompa.png) (`1280×720`)
- [Langkah 5/10 — Pustaka Material & Pipa (PVC, HDPE, GI, DI)](public/assets/help/modul-5-data-operasional/05-pustaka-pipa.png) (`1280×720`)
- [Langkah 6/10 — Kontrol Sederhana dalam mode visual](public/assets/help/modul-5-data-operasional/06-kontrol-sederhana-visual.png) (`1280×720`)
- [Langkah 7/10 — Kontrol Sederhana dalam mode teks EPANET](public/assets/help/modul-5-data-operasional/07-kontrol-sederhana-teks.png) (`1280×720`)
- [Langkah 8/10 — Editor Aturan logika IF–THEN–ELSE ([RULES])](public/assets/help/modul-5-data-operasional/08-aturan-logika-rules.png) (`1280×720`)
- [Langkah 9/10 — Atribut Kustom tambahan untuk node & pipa](public/assets/help/modul-5-data-operasional/09-atribut-kustom-aset.png) (`1280×720`)
- [Langkah 10/10 — Simulasi pompa & tangki aktif mengikuti aturan](public/assets/help/modul-5-data-operasional/10-hasil-kontrol-simulasi-eps.png) (`1280×720`)

#### Modul 06 — Pengaturan Simulasi, 15 Demo & Laporan 5 Tab

- [Langkah 1/10 — Modal 15 Demo Simulasi Belajar lintas zona UTM](public/assets/help/modul-6-simulation-eps-report/01-modal-15-demo-simulasi.png) (`1280×720`)
- [Langkah 2/10 — Pengaturan Simulasi: 14 sub-bagian Umum & Waktu](public/assets/help/modul-6-simulation-eps-report/02-pengaturan-umum-waktu.png) (`1280×720`)
- [Langkah 3/10 — Pengaturan Kebutuhan: pilihan model DDA / PDA](public/assets/help/modul-6-simulation-eps-report/03-pengaturan-kebutuhan-dda-pda.png) (`1280×720`)
- [Langkah 4/10 — Pengaturan Hidraulika: rumus headloss & konvergensi](public/assets/help/modul-6-simulation-eps-report/04-pengaturan-hidraulika.png) (`1280×720`)
- [Langkah 5/10 — Pengaturan Energi, efisiensi pompa & tarif listrik](public/assets/help/modul-6-simulation-eps-report/05-pengaturan-energi-tarif.png) (`1280×720`)
- [Langkah 6/10 — Laporan Simulasi Tab 1: teks .rpt interaktif](public/assets/help/modul-6-simulation-eps-report/06-laporan-tab-rpt.png) (`1280×720`)
- [Langkah 7/10 — Laporan Simulasi Tab 2: Neraca Air IWA & NRW](public/assets/help/modul-6-simulation-eps-report/07-laporan-tab-iwa.png) (`1280×720`)
- [Langkah 8/10 — Laporan Simulasi Tab 3: DMA & rekomendasi sensor](public/assets/help/modul-6-simulation-eps-report/08-laporan-tab-dma-sensor.png) (`1280×720`)
- [Langkah 9/10 — Laporan Simulasi Tab 4: Energi Pompa & biaya](public/assets/help/modul-6-simulation-eps-report/09-laporan-tab-energi.png) (`1280×720`)
- [Langkah 10/10 — Laporan Simulasi Tab 5: Kualitas Air & konsentrasi](public/assets/help/modul-6-simulation-eps-report/10-laporan-tab-kualitas-air.png) (`1280×720`)

#### Modul 07 — Simbologi Peta, DEM, UTM NKRI & Layout Cetak Peta

- [Langkah 1/10 — Simbologi Node berdasarkan hasil & tema warna](public/assets/help/modul-7-peta-dem-simbologi-utm/01-simbologi-node-dan-tema.png) (`1280×720`)
- [Langkah 2/10 — Simbologi Tautan pipa & legenda aktif di peta](public/assets/help/modul-7-peta-dem-simbologi-utm/02-simbologi-tautan-dan-legenda.png) (`1280×720`)
- [Langkah 3/10 — Heatmap & garis kontur IDW di atas kanvas](public/assets/help/modul-7-peta-dem-simbologi-utm/03-heatmap-kontur-idw.png) (`1280×720`)
- [Langkah 4/10 — Anotasi Label Peta bebas di koordinat nyata](public/assets/help/modul-7-peta-dem-simbologi-utm/04-label-anotasi-peta.png) (`1280×720`)
- [Langkah 5/10 — Filter kondisi Map Query (tekanan/kecepatan)](public/assets/help/modul-7-peta-dem-simbologi-utm/05-filter-map-query.png) (`1280×720`)
- [Langkah 6/10 — Sinkron CRS tampilan & 17 zona UTM Indonesia](public/assets/help/modul-7-peta-dem-simbologi-utm/06-proyeksi-utm-nkri.png) (`1280×720`)
- [Langkah 7/10 — Menu 7 basemap dengan over-zoom maxZoom: 24](public/assets/help/modul-7-peta-dem-simbologi-utm/07-basemap-satelit-overzoom.png) (`1280×720`)
- [Langkah 8/10 — Pratinjau Layout Cetak Peta A3 Lanskap WYSIWYG](public/assets/help/modul-7-peta-dem-simbologi-utm/08-layout-cetak-peta.png) (`1280×720`)
- [Langkah 9/10 — Ganti orientasi kertas Potret & pengaturan kop](public/assets/help/modul-7-peta-dem-simbologi-utm/09-pengaturan-kop-dan-ukuran.png) (`1280×720`)
- [Langkah 10/10 — Tombol cetak peta cepat & hasil peta siap lapor](public/assets/help/modul-7-peta-dem-simbologi-utm/10-tombol-cetak-dan-peta-final.png) (`1280×720`)

#### Modul 08 — Panel Bawah 10 Tab (HGL, Grafik, Fire Flow, Katup, Kalibrasi, Darurat AI, Skenario & RAB/BoQ)

- [Langkah 1/10 — Panel Bawah Tab Tabel Data Pipa & Saran Ø](public/assets/help/modul-8-bottom-analysis-scenarios/01-tabel-data-pipa-autosizing.png) (`1280×720`)
- [Langkah 2/10 — Tab Profil HGL (garis energi & elevasi tanah)](public/assets/help/modul-8-bottom-analysis-scenarios/02-tab-profil-hgl.png) (`1280×720`)
- [Langkah 3/10 — Tab Grafik Waktu (Time-Series 24 jam EPS)](public/assets/help/modul-8-bottom-analysis-scenarios/03-tab-grafik-waktu-eps.png) (`1280×720`)
- [Langkah 4/10 — Mode Distribusi Frekuensi pada Grafik Waktu](public/assets/help/modul-8-bottom-analysis-scenarios/04-grafik-distribusi-frekuensi.png) (`1280×720`)
- [Langkah 5/10 — Tab Aliran Pemadam (Fire Flow)](public/assets/help/modul-8-bottom-analysis-scenarios/05-tab-aliran-pemadam.png) (`1280×720`)
- [Langkah 6/10 — Tab Kekritisan Katup (Valve Criticality)](public/assets/help/modul-8-bottom-analysis-scenarios/06-tab-kekritisan-katup.png) (`1280×720`)
- [Langkah 7/10 — Tab Kalibrasi model vs data lapangan](public/assets/help/modul-8-bottom-analysis-scenarios/07-tab-kalibrasi-lapangan.png) (`1280×720`)
- [Langkah 8/10 — Tab Darurat AI (simulasi skenario gangguan)](public/assets/help/modul-8-bottom-analysis-scenarios/08-tab-darurat-ai.png) (`1280×720`)
- [Langkah 9/10 — Tab Skenario topologi & kebutuhan air](public/assets/help/modul-8-bottom-analysis-scenarios/09-tab-skenario-perbandingan.png) (`1280×720`)
- [Langkah 10/10 — Tab RAB / BoQ & estimasi biaya pipa](public/assets/help/modul-8-bottom-analysis-scenarios/10-tab-rab-boq-biaya.png) (`1280×720`)

#### Modul 09 — Panel Kiri: Tinjauan Jaringan, Audit SPAM, Koleksi & Skrip

- [Langkah 1/10 — Panel Kiri: Tinjauan Jaringan & audit topologi](public/assets/help/modul-9-left-review-collections-scripts/01-panel-tinjauan-jaringan.png) (`1280×720`)
- [Langkah 2/10 — Rincian hasil Audit Teknis SPAM](public/assets/help/modul-9-left-review-collections-scripts/02-audit-teknis-spam.png) (`1280×720`)
- [Langkah 3/10 — Pratinjau Skeletonisasi jaringan & konservasi demand](public/assets/help/modul-9-left-review-collections-scripts/03-penyederhanaan-skeletonisasi.png) (`1280×720`)
- [Langkah 4/10 — Tab Koleksi, ringkasan zona DMA & bookmark](public/assets/help/modul-9-left-review-collections-scripts/04-tab-koleksi-zona-pelanggan.png) (`1280×720`)
- [Langkah 5/10 — Tab Skrip dengan editor JavaScript bawaan](public/assets/help/modul-9-left-review-collections-scripts/05-tab-skrip-otomasi.png) (`1280×720`)
- [Langkah 6/10 — Memilih skrip contoh siap pakai](public/assets/help/modul-9-left-review-collections-scripts/06-pilih-contoh-skrip.png) (`1280×720`)
- [Langkah 7/10 — Asisten Skrip Bahasa Natural di atas editor](public/assets/help/modul-9-left-review-collections-scripts/07-asisten-skrip-bahasa-natural.png) (`1280×720`)
- [Langkah 8/10 — Output eksekusi skrip di Panel Bawah](public/assets/help/modul-9-left-review-collections-scripts/08-hasil-eksekusi-output-skrip.png) (`1280×720`)
- [Langkah 9/10 — Modal Eksekusi Skrip layar penuh](public/assets/help/modul-9-left-review-collections-scripts/09-modal-eksekusi-skrip.png) (`1280×720`)
- [Langkah 10/10 — Rel aktivitas kiri saat panel ditutup rapi](public/assets/help/modul-9-left-review-collections-scripts/10-kembali-ke-kanvas-utama.png) (`1280×720`)

#### Modul 10 — Impor GIS (Model Builder), Pelanggan SR, Zona DMA & Georeferensi .INP

- [Langkah 1/10 — Menu Impor data GIS, pelanggan, zona & georef](public/assets/help/modul-10-gis-customer-georef/01-menu-impor-gis-dan-dma.png) (`1280×720`)
- [Langkah 2/10 — Wizard Pembangunan Model GIS (4 langkah)](public/assets/help/modul-10-gis-customer-georef/02-model-builder-sumber-data.png) (`1280×720`)
- [Langkah 3/10 — Wizard Impor Titik Pelanggan (SR)](public/assets/help/modul-10-gis-customer-georef/03-impor-titik-pelanggan-sr.png) (`1280×720`)
- [Langkah 4/10 — Wizard Impor Poligon Zona / Blok DMA](public/assets/help/modul-10-gis-customer-georef/04-impor-poligon-zona-dma.png) (`1280×720`)
- [Langkah 5/10 — Alokasi otomatis titik pelanggan ke pipa](public/assets/help/modul-10-gis-customer-georef/05-alokasi-pelanggan-ke-pipa.png) (`1280×720`)
- [Langkah 6/10 — Georeferensi koordinat .inp ke WGS84](public/assets/help/modul-10-gis-customer-georef/06-georeferensi-inp-wgs84.png) (`1280×720`)
- [Langkah 7/10 — Mode kalibrasi 2-Titik Kontrol pada Georeferensi](public/assets/help/modul-10-gis-customer-georef/07-georeferensi-titik-kontrol.png) (`1280×720`)
- [Langkah 8/10 — Kanvas Demo 15 dengan titik pelanggan terhubung](public/assets/help/modul-10-gis-customer-georef/08-kanvas-pelanggan-terhubung.png) (`1280×720`)
- [Langkah 9/10 — Tabel Data Pelanggan (SR) pada Panel Bawah](public/assets/help/modul-10-gis-customer-georef/09-tabel-titik-pelanggan.png) (`1280×720`)
- [Langkah 10/10 — Tabel Ringkasan Zona DMA pada Panel Bawah](public/assets/help/modul-10-gis-customer-georef/10-tabel-zona-dma.png) (`1280×720`)

#### Modul 11 — Indopanet AI Agent, Maskot & 100 Tips

- [Langkah 1/10 — Tombol Indopanet AI Agent di bilah atas](public/assets/help/modul-11-ai-agent-indopanet/01-tombol-ai-agent-header.png) (`1280×720`)
- [Langkah 2/10 — Laci AI Agent & indikator penyedia model aktif](public/assets/help/modul-11-ai-agent-indopanet/02-laci-ai-agent-dan-model.png) (`1280×720`)
- [Langkah 3/10 — Kolom perintah & Maskot Indopanet (100 tips)](public/assets/help/modul-11-ai-agent-indopanet/03-maskot-dan-100-tips.png) (`1280×720`)
- [Langkah 4/10 — Mengetik perintah analisis untuk jaringan aktif](public/assets/help/modul-11-ai-agent-indopanet/04-ketik-perintah-analisis.png) (`1280×720`)
- [Langkah 5/10 — Status pemrosesan analisis jaringan oleh AI Agent](public/assets/help/modul-11-ai-agent-indopanet/05-proses-analisis-ai.png) (`1280×720`)
- [Langkah 6/10 — Hasil jawaban nyata berdasarkan simulasi EPANET](public/assets/help/modul-11-ai-agent-indopanet/06-hasil-jawaban-ai.png) (`1280×720`)
- [Langkah 7/10 — Tombol umpan balik 👍/👎 & Maskot 100 tips aktif](public/assets/help/modul-11-ai-agent-indopanet/07-umpan-balik-jawaban.png) (`1280×720`)
- [Langkah 8/10 — Menulis pertanyaan lanjutan tanpa mengulang konteks](public/assets/help/modul-11-ai-agent-indopanet/08-tanya-lanjut-jaringan.png) (`1280×720`)
- [Langkah 9/10 — AI Agent dalam Mode Gelap berdampingan dengan peta](public/assets/help/modul-11-ai-agent-indopanet/09-ai-agent-mode-gelap.png) (`1280×720`)
- [Langkah 10/10 — Kontrol bersihkan riwayat percakapan & tutup laci](public/assets/help/modul-11-ai-agent-indopanet/10-hapus-chat-dan-tutup.png) (`1280×720`)
</details>

---

## Fitur Lengkap

### 1. Pemodelan & Simulasi Hidraulik / Kualitas Air
- Mesin simulasi **EPANET 2.2 WebAssembly** (`epanet-js`) langsung di browser serta endpoint opsional `POST /api/simulate`.
- Elemen jaringan lengkap: **Junction**, **Reservoir**, **Tank**, **Pipe**, **Pump**, **Valve** (`PRV`, `PSV`, `PBV`, `FCV`, `TCV`, `GPV`), dan **Titik Pelanggan (Customer Points)**.
- Simulasi *steady-state* dan *Extended Period Simulation (EPS)* dengan kontrol waktu (`FloatingEpsTimeline`, putar/jeda, kecepatan pemutaran).
- Pilihan rumus *headloss* (**Hazen-Williams**, **Darcy-Weisbach**, **Chezy-Manning**), model kebutuhan (**DDA** / **PDA**), serta analisis kualitas air (`NONE`, `CHEMICAL`, `AGE`, `TRACE`).
- **15 Demo Simulasi** siap dijalankan dengan konteks wilayah dan zona UTM Indonesia.
- **Laporan Simulasi 5 Tab**: teks resmi **`.rpt`** (klik ID untuk fokus ke peta), **Neraca Air IWA & NRW**, **DMA & Sensor**, **Energi Pompa** (termasuk Penjadwal Pompa), dan **Kualitas Air** (termasuk *Reaction Report* & Auto-Flushing).

### 2. Sistem Geospasial, GIS & Proyeksi Indonesia
- **7 Pilihan Basemap** (*Monochrome*, *OpenStreetMap*, *Dark Canvas*, *Satellite*, *Satellite Hybrid*, *Topography*, *CAD Grid*) dengan dukungan *over-zoom* hingga `maxZoom: 24`, plus overlay GeoJSON dan XYZ tile kustom.
- **Sistem Proyeksi Lengkap**: **17 zona UTM Indonesia (`46N–54S`, `EPSG:32646–32653` & `32746–32754`)**, **16 zona TM-3° DGN95 (`EPSG:23830–23845`)**, **WGS84 (`EPSG:4326`)**, dan **Web Mercator (`EPSG:3857`)**.
- **Pencarian Wilayah BPS Indonesia** offline: **34 provinsi**, **514 kabupaten/kota**, **7.215 kecamatan**, dan **80.500 desa/kelurahan**.
- **DEM / Elevasi Otomatis** dengan **Profil Ketinggian Pipa** dan deteksi titik puncak (*air-lock*), sinkronisasi elevasi node, serta unggah berkas DEM lokal.
- **Alat Gambar & Tata Letak Peta**: 10 alat seleksi/gambar, editor titik belok (`[VERTICES]`), label peta (`[LABELS]`), tag (`[TAGS]`), *heatmap* kontur IDW, filter kondisi (*Map Query*), salin koordinat WGS84 via klik kanan, dan **Model Builder** / wizard impor pelanggan & zona DMA.
- **Georeferensi `.inp`** (termasuk mode *2-Titik Kontrol*) untuk memetakan koordinat lokal ke WGS84.
- **Layout Cetak Peta (WYSIWYG)**: pilihan ukuran kertas A4/A3/A2, orientasi lanskap/potret, posisi kop gambar, grid koordinat UTM, skala grafis, serta ekspor PNG/PDF.

### 3. Impor, Ekspor & Format Data
- Format proyek lokal: **`.idpnet.json`** (dukungan buka `.indopanet` di pemilih berkas).
- Impor & ekspor standar industri: **EPANET `.inp`** (*round-trip* `[VERTICES]`, `[LABELS]`, `[TAGS]`, `[CONTROLS]`, `[RULES]`, `[REACTIONS]`, `[SOURCES]`), **GeoJSON**, **DXF**, **KML/KMZ**, **Shapefile (`.zip`)**, **CSV**, **Excel (`.xlsx`)**, **PDF Eksekutif**, laporan teks **`.rpt`**, serta **PNG/PDF Cetak Peta**.

### 4. Analisis, Diagnostik & Data Operasional
- **Panel Bawah 10 Tab**: *Tabel Data* (edit *inline*, Undo/Redo, *Auto-Sizing*), *Profil HGL*, *Grafik Waktu* (*Time-Series*, *Frequency*, *Flow Balance*), *Aliran Pemadam (Fire Flow)*, *Kekritisan Katup (Valve Criticality)*, *Kalibrasi* (*Scatter Plot*, RMSE, *auto-calibration*, polling SCADA/IoT & *SCADA Replay*), *Darurat AI*, *Output Skrip*, *Skenario*, dan *RAB / BoQ*.
- **Panel Kiri**: *Peta & Layer*, *Tinjauan Jaringan* (audit topologi, **Audit Teknis SPAM**, dan **Skeletonisasi**), *Koleksi* (zona/pelanggan), dan *Skrip*.
- **Data Operasional (8 menu)**: *Pola Waktu (Patterns)*, *Kurva Pompa & Tangki (Curves)*, *Pustaka Pompa*, *Pustaka Pipa*, *Kontrol Sederhana* (mode visual & teks), *Aturan Berbasis Rule (`[RULES]`)*, *Atribut Kustom*, dan *Georeferensi Koordinat (`.inp`)*.
- Modul tambahan terintegrasi: **Pipe Optimizer**, **Water Hammer**, **Pump Scheduler**, **Auto-Flushing Planner**, dan **Demand Scenarios**.

### 5. Scripting & Otomasi
- Sandbox skrip JavaScript bawaan untuk inspeksi dan modifikasi jaringan secara terprogram.
- Koleksi contoh skrip (ID/EN), **Asisten Skrip Bahasa Natural**, panel output, dan **Modal Eksekusi Skrip**.

### 6. Indopanet AI Agent & Multi-Model Router
- Laci asisten terintegrasi dengan perutean sisi server `POST /api/agent/chat`.
- Rantai model yang dikonfigurasi: **Google Gemini** (`gemini-4-hydrogen`, `gemini-3.5-flash-lite`), fallback opsional **Groq** (`llama-3.3-70b-versatile`, `llama-3.1-8b-instant`) dan **OpenRouter** (`google/gemma-3-27b-it:free`, `meta-llama/llama-3.3-70b-instruct:free`), serta fallback lokal deterministik **`indopanet-local-core`**.
- **Maskot Indopanet** dengan animasi status (`idle`, `loading`, `success`, `error`, refleksi umpan balik) dan **100 tips** bergilir otomatis setiap 10 detik.
- *Catatan privasi:* tidak ada kolom input API key di UI browser; kunci penyedia hanya dibaca dari environment server.

### 7. Kolaborasi Cloud & Penyimpanan Lokal-First
- Mode *local-first* aktif secara default (draf lokal, ekspor/impor file tanpa perlu login).
- Integrasi opsional **Kolaborasi Cloud** menggunakan Firebase Authentication dan Cloud Firestore (`firebase-applet-config.json` & `firestore.rules`) dengan peran *Owner / Editor / Viewer*, antrean *retry* FIFO, log aktivitas, komentar spasial, serta penyimpanan revisi/*rollback*.
- Batas keamanan proyek cloud: **≤ 800 KB** per snapshot model, **≤ 200 KB** untuk bundel extras GIS/skenario, dan **≤ 10 anggota** per proyek.

### 8. Antarmuka, PWA, Desktop & Dokumentasi
- **Dwibahasa 1:1 (ID / EN)** untuk antarmuka, demo, pesan tinjauan jaringan, skrip contoh, tips maskot, dan kontrol `help.indopanet`.
- **Mode Terang & Gelap** dengan peralihan otomatis basemap ke *Dark Canvas*.
- **Responsif & Mode Sentuh**: mendukung desktop, tablet, dan ponsel dengan deteksi input sentuh dan bilah *Multi pilih* otomatis (sembunyi setelah 15 detik diam).
- **20 pintasan keyboard** (termasuk `Ctrl+K`, `Ctrl+Z`, `Ctrl+Y` / `Ctrl+Shift+Z`, `F5`, `1–8`, `M`, `B`).
- **Dokumentasi interaktif `help.indopanet`**: **11 modul × 10 tangkapan layar nyata = 110 PNG** dengan **142 kotak merah presisi** berbasis koordinat DOM, strip 10 thumbnail, navigasi keyboard, *zoom lightbox*, dan ekspor **buku panduan PDF** (`>100` halaman).
- **PWA** (`public/manifest.webmanifest` + `public/sw.js`) dan dukungan paket desktop Windows melalui **Electron** (`npm run build:exe`).

---

## Arsitektur, Engine & Tech Stack

| Komponen | Engine / Library | Peran |
| :--- | :--- | :--- |
| **Antarmuka & State** | React 19, TypeScript 7, Tailwind CSS 4 | Komponen modular SPA, *strict typing*, tema terang/gelap, dan tata letak responsif |
| **Build & Dev Server** | Vite 8, Express 4, `tsx` | Bundling produksi, dev middleware port `3000`, dan route backend `/api/*` |
| **Simulasi Hidrolika** | `epanet-js` (EPANET 2.2 WASM) + Web Worker | Eksekusi hidrolika & kualitas air di browser serta dukungan worker |
| **Peta & Indeks Spasial** | Leaflet 1.9, RBush 4 | Render kanvas GIS, 7 basemap, layer kustom, dan indeks spasial cepat |
| **Ekspor Dokumen** | jsPDF 4, generator internal DXF/KML/Shapefile/XLSX | Pembuatan PDF eksekutif, buku panduan `help.indopanet`, cetak peta, dan file CAD/GIS/Excel |
| **Ikon & Animasi** | Lucide React, Transisi CSS / Tailwind | Sistem ikon UI konsisten dan transisi interaktif ringan |
| **AI Agent Backend** | `@google/genai` + router multi-provider | Route server `/api/agent/chat` (Gemini, opsional Groq/OpenRouter, fallback lokal) |
| **Kolaborasi Cloud** | Firebase SDK 13 (Auth & Firestore) | Sinkronisasi tim real-time opsional, komentar spasial, revisi, dan `firestore.rules` |
| **PWA & Desktop** | Web App Manifest, Service Worker, Electron Builder | Instalasi offline PWA dan pengemasan aplikasi desktop Windows |

---

## Instalasi & Menjalankan Secara Lokal

### Prasyarat
- **Node.js** `>= 20`
- **npm** (atau **Bun** untuk menjalankan suite unit test)

### Langkah Setup

```bash
# 1. Clone repositori
git clone https://github.com/ZikrilR/indopanet.git
cd indopanet

# 2. Pasang dependensi
npm install

# 3. Salin template environment (opsional, untuk AI Agent sisi server)
cp .env.example .env
```

Variabel pada `.env.example` (semua opsional; jangan commit kredensial asli):

```env
GEMINI_API_KEY="MY_GEMINI_API_KEY"
APP_URL="MY_APP_URL"

# Opsional fallback multi-model sisi server
# GROQ_API_KEY="MY_GROQ_API_KEY"
# OPENROUTER_API_KEY="MY_OPENROUTER_API_KEY"
```

> **Catatan Firebase & Vercel:** Secara default konfigurasi kolaborasi cloud dimuat dari `firebase-applet-config.json`, dan dapat di-override melalui variabel `VITE_FIREBASE_*` pada Environment Variables Vercel. Untuk mengaktifkan **Login Google** pada domain Vercel (`*.vercel.app` atau domain kustom), pastikan domain deployment Anda sudah ditambahkan pada daftar **Authorized domains** di **Firebase Console → Authentication → Settings → Authorized domains** (atau gunakan proyek Firebase sendiri beserta `firestore.rules`).

### Deployment ke Vercel

Repositori ini menyertakan `vercel.json` dan Vercel Serverless Functions pada folder `api/`:

1. Hubungkan repositori ke Vercel (*Framework Preset:* `Vite`, *Build Command:* `npm run build`, *Output Directory:* `dist`).
2. *(Opsional)* Tambahkan `GEMINI_API_KEY` (serta `GROQ_API_KEY` / `OPENROUTER_API_KEY`) pada **Project Settings → Environment Variables** di Vercel untuk mengaktifkan AI Agent sisi server.
3. Agar **Login Google (Kolaborasi Tim)** berjalan tanpa galat `auth/unauthorized-domain`, salin hostname deployment Vercel (mis. `nama-proyek.vercel.app`) lalu tambahkan ke **Firebase Console → Authentication → Settings → Authorized domains**. Header `Cross-Origin-Opener-Policy: same-origin-allow-popups`, reverse-proxy `/__/auth/*`, serta fallback redirect otomatis sudah dikonfigurasi di `vercel.json`.

### Skrip & Pengujian

| Perintah | Fungsi |
| :--- | :--- |
| `npm run dev` | Menjalankan server Express + Vite middleware pada port `3000` |
| `npm run lint` | Validasi tipe TypeScript (`tsc --noEmit`) |
| `npm run build` | Build bundel produksi ke `dist/` |
| `npm run start` | Menjalankan server produksi (`NODE_ENV=production node server.ts`) |
| `npm run preview` | Pratinjau lokal hasil build Vite |
| `npm run build:exe` | Build paket desktop Windows menggunakan Electron Builder |
| `bun test` | Menjalankan seluruh unit test di `src/**/*.test.ts` |

Endpoint server aktif (`server.ts` untuk Node lokal & `api/*` untuk Vercel Serverless):
- `GET /api/health` — pemeriksaan status server
- `GET /api/simulate/health` — pemeriksaan kesiapan endpoint simulasi
- `POST /api/simulate` — eksekusi simulasi sisi server
- `POST /api/agent/chat` — router multi-model Indopanet AI Agent
- `GET /robots.txt` & `GET /sitemap.xml` — metadata SEO

---

## Struktur Proyek

```text
indopanet/
├── api/                   # Vercel Serverless Functions (/api/health, /api/simulate, /api/agent/chat)
├── docs/                  # Berkas dokumentasi historis repositori
├── electron/              # Entry point & konfigurasi desktop Electron
├── public/
│   ├── assets/help/       # 110 tangkapan layar panduan (modul-1 s.d. modul-11)
│   ├── assets/mascot/     # Aset SVG ekspresi Maskot Indopanet
│   ├── data/              # Dataset wilayah BPS Indonesia (bps-villages-id.json)
│   ├── icons/             # Ikon PWA & Apple Touch Icon
│   ├── images/            # Aset OpenGraph (og-indopanet.jpg)
│   ├── manifest.webmanifest
│   └── sw.js
├── scripts/               # Skrip otomasi tangkapan layar & pembangun data bantuan
├── src/
│   ├── ai/                # Router AI multi-model & konteks inti Indopanet
│   ├── components/        # Antarmuka kanvas, toolbar, panel, modal, & help.indopanet
│   ├── data/              # Dokumentasi 11 modul, anotasi 110 slide, 100 tips, pintasan
│   ├── engine/            # Solver EPANET 2.2 WASM, GIS, IWA, energi, BoQ, optimizer, dll.
│   ├── hooks/             # Custom React hooks (input mode, resize panel, PWA, sync)
│   ├── i18n/              # Kamus dwibahasa ID/EN paritas 1:1
│   ├── services/          # AI client/server, BPS search, DEM, Firebase, PDF/print export
│   ├── utils/             # Utilitas murni (warna, validasi anotasi, zip, waktu, inline edit)
│   ├── App.tsx
│   └── main.tsx
├── server.ts              # Entry point Express & middleware Vite
├── vercel.json            # Konfigurasi build, header COOP, proxy auth & SPA rewrite Vercel
├── firestore.rules        # Aturan keamanan Cloud Firestore
├── firebase-blueprint.json
├── firebase-applet-config.json
├── .env.example
├── LICENSE
└── package.json
```

---

## Dokumentasi, Pelaporan Bug & Dukungan

- **Panduan dalam aplikasi:** Klik menu bantuan untuk membuka **`help.indopanet`** (11 modul, 110 tangkapan layar beranotasi, serta unduhan PDF).
- **Lapor bug & saran:** Gunakan tombol **Lapor & Saran** di aplikasi atau kirim email ke [indopanet@gmail.com](mailto:indopanet@gmail.com).
- **Dukung pengembangan:** Tersedia melalui tombol **Donasi** di dalam aplikasi atau halaman [SocioBuzz Tribe · ZeecDev](https://sociabuzz.com/zeecdev/tribe).

---

## Lisensi & Atribusi

Hak cipta © 2025–2026 **ZeecDev**. Proyek ini dirilis di bawah **[Lisensi MIT](LICENSE)** beserta 7 paragraf pemberitahuan tambahan (*Supplemental Notices and Clarifications*).

Komponen pihak ketiga utama tunduk pada lisensi masing-masing:
- **EPANET 2.2** — U.S. EPA Public Domain / Open Water Analytics (melalui `epanet-js`, lisensi MIT)
- **React / React DOM**, **Vite**, **Tailwind CSS**, **Express**, **RBush**, **jsPDF** — lisensi MIT
- **Leaflet** — lisensi BSD-2-Clause
- **Lucide Icons** — lisensi ISC
- **Firebase SDK** dan **`@google/genai`** — lisensi Apache License 2.0
- Data peta dasar, elevasi DEM, dan wilayah administratif BPS mengikuti ketentuan atribusi penyedia sumber masing-masing.
