<div align="center">
  <img
    src="public/assets/aistudio/Gemini_Generated_Image_spnpykspnpykspnp_cb552498.png"
    alt="Logo Indopanet"
    width="112"
  />

  <h1>Indopanet</h1>

  <p>
    <strong>Platform Pemodelan &amp; Simulasi Hidrolika Jaringan Air Minum Indonesia</strong><br />
    Berbasis <strong>EPANET 2.2 WebAssembly (WASM)</strong> · DEM SRTM Indonesia · UTM 46N–54S · <em>100% Local-First</em> &amp; <strong>Cloud Collaboration</strong>
  </p>

  <p>
    <a href="#fitur-utama">Fitur Utama</a> ·
    <a href="#kolaborasi-cloud--sinkronisasi-tim">Kolaborasi Cloud</a> ·
    <a href="#tangkapan-layar">Tangkapan Layar</a> ·
    <a href="#tutorial-singkat">Tutorial Singkat</a> ·
    <a href="#instalasi--pengembangan-lokal">Instalasi Lokal</a> ·
    <a href="#pelaporan-bug--saran">Lapor &amp; Saran</a>
  </p>

  <p>
    <img src="https://img.shields.io/badge/EPANET-2.2_WASM-0E7490?style=flat-square" alt="EPANET 2.2 WASM" />
    <img src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=0A0A0A" alt="React 19" />
    <img src="https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
    <img src="https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white" alt="Vite" />
    <img src="https://img.shields.io/badge/Firebase-Firestore_%26_Auth-FFCA28?style=flat-square&logo=firebase&logoColor=black" alt="Firebase Cloud" />
    <img src="https://img.shields.io/badge/PWA-Installable-0F766E?style=flat-square" alt="PWA Ready" />
    <img src="https://img.shields.io/badge/License-MIT-emerald?style=flat-square" alt="MIT License" />
  </p>
</div>

---

## Tentang Indopanet

**Indopanet** adalah aplikasi pemodelan jaringan distribusi air minum (*water distribution network*) dan kualitas air berbasis browser yang dirancang khusus untuk kebutuhan engineer, staf teknis PDAM/Perumda Air Minum, konsultan SPAM, mahasiswa, dan operator lapangan di Indonesia.

Seluruh proses perhitungan hidrolika dijalankan langsung di sisi klien menggunakan mesin resmi **EPANET 2.2 WebAssembly** (US EPA Public Domain / OWA) dengan pendekatan **100% Local-First**. Aplikasi ini juga dilengkapi fitur opsional **Kolaborasi Cloud & Sinkronisasi Tim** berbasis Google Cloud Firestore dan Google Authentication untuk kerja tim jarak jauh. Proyek dapat disimpan dan diekspor secara lokal ke format standar industri (`.idpnet.json`, `.inp`, `.geojson`, `.csv`, `.xlsx`) serta dapat dipasang sebagai aplikasi mandiri (**PWA**) melalui tombol **Instal Aplikasi**.

---

## Fitur Utama

### 1. Pemodelan Hidrolika & Kualitas Air (EPANET 2.2 WASM)
- Mendukung elemen lengkap: **Junction**, **Reservoir**, **Tank**, **Pipe**, **Pump**, **Valve** (`PRV`, `PSV`, `PBV`, `FCV`, `TCV`, `GPV`), dan **Titik Pelanggan (Customer Points)**.
- Mendukung simulasi *steady-state* maupun *Extended Period Simulation (EPS)* lengkap dengan kontrol waktu (`Play/Pause`, kecepatan `1x/2x/5x`).
- Pilihan rumus *headloss* (**Hazen-Williams**, **Darcy-Weisbach**, **Chezy-Manning**), model kebutuhan (**DDA** / **PDA**), serta analisis kualitas air (`NONE`, `CHEMICAL`, `AGE`, `TRACE`).
- Laporan simulasi **4 tab**: teks resmi **EPANET (`.rpt`)** yang dapat disalin/diunduh dan diklik ID asetnya untuk fokus otomatis di peta, **Neraca Air IWA & NRW**, **Energi Pompa**, dan **Kualitas Air** beserta *Reaction Report*, dilengkapi **Ekspor PDF Eksekutif**.

### 2. Kolaborasi Cloud & Sinkronisasi Tim (Opsional)
- **Multi-User Real-Time Sync:** Masuk dengan akun Google untuk mempublikasikan proyek, mengundang kolaborator dengan hak akses **Pemilik (Owner)**, **Editor**, atau **Viewer**.
- **Antrean *Retry* Otomatis & Status Offline:** Indikator status sinkronisasi real-time (`idle`, `syncing`, `synced`, `offline`, `error`) dengan antrean FIFO otomatis saat jaringan pulih.
- **Manajemen Anggota Tim & Batas Proyek:** Batas maksimal 10 anggota per proyek dengan peringatan batas kuota otomatis, penyalinan tautan undangan (*Copy Link*), serta sinkronisasi foto profil Google akun.
- **Log Aktivitas & Komentar Spasial:** Umpan kronologis patch perubahan tim, penandaan komentar spasial pada titik peta/aset dengan filter **Semua / Terbuka / Selesai**, serta lompatan fokus peta langsung ke komentar terkait.
- **Revisi & Rollback:** Penyimpanan *snapshot* revisi manual dengan catatan pengembang, pemulihan versi (*rollback*), serta sinkronisasi bundel data tambahan GIS (*customer points*, *zones*, *bookmarks*, *scenarios* hingga 200 KB).

### 3. GIS, Georeferensi & Konteks Wilayah Indonesia
- **7 Pilihan Basemap:** *Monochrome (Carto Light)*, *OpenStreetMap*, *Carto Dark*, *Satellite*, *Satellite Hybrid*, *Topo*, dan *CAD Grid*, plus overlay GeoJSON & XYZ tile kustom.
- **18 Zona UTM Indonesia (46N–54S):** Deteksi otomatis EPSG `32646–32654` dan `32746–32754`, konversi koordinat lokal `.inp` ke WGS84 (*Georeference*).
- **Pencarian Wilayah BPS Indonesia:** Pencarian cepat **80.500+** Desa/Kelurahan, Kecamatan, dan Kabupaten/Kota di Indonesia.
- **DEM / Elevasi Otomatis:** Sumber elevasi SRTM/DEMNAS regional offline, Copernicus 30m online, atau unggah DEM lokal (`.asc`, `.xyz`, `.csv`, `.tif`), dilengkapi **Profil Ketinggian Pipa** & deteksi titik puncak (*air-lock*).
- **Editor Geometri, `[VERTICES]`, `[LABELS]`, `[TAGS]` & Cetak Peta:** Gambar pipa dengan snap node otomatis, tambah/geser/hapus titik belok (*vertex*) mengikuti jalan, label peta interaktif yang dapat digeser (`[LABELS]`) & `[TAGS]` (*round-trip* `.inp`), **Filter Kondisi (*Map Query*)**, serta **Cetak Peta** (*Print Layout*).

### 4. Analisis, Otomasi & Produktivitas
- **15 Demo Simulasi Siap Jalan:** Studi kasus bertahap mulai dari jaringan gravitasi cabang, pemompaan, tangki, katup pengatur tekanan hingga kualitas air — lengkap dengan metadata Zona UTM Indonesia & panduan belajar.
- **Tabel Data Inline Edit & Auto-Size:** Ubah elevasi, kebutuhan, diameter, pola waktu, atau zona/tag langsung di dalam tabel dengan dukungan **Undo/Redo** serta **Auto-Size (Saran Ø Otomatis)** pasca-simulasi.
- **Panel Analisis Bawah 9 Tab:** *Tabel Data*, *Profil HGL*, *Grafik Waktu*, *Aliran Pemadam (Fire Flow)*, *Kekritisan Katup (Valve Criticality)*, *Kalibrasi* (*Scatter Plot* + RMSE), *Output Skrip*, *Skenario*, dan **RAB / BoQ**; ditambah **Tinjauan Jaringan** (*5 audit topologi*, **Audit Teknis SPAM**, dan **Skeletonisasi Jaringan**) serta **Skenario Kebutuhan Air (*Demand Scenarios*)**.
- **Built-in Scripting Engine:** Sandbox JavaScript terintegrasi untuk otomasi inspeksi dan manipulasi jaringan beserta jendela hasil eksekusi.
- **Data Operasional Lengkap:** *Pola Waktu (Patterns)*, *Kurva Pompa & Tangki (Curves)*, *Pustaka Pompa*, *Pustaka Pipa* (PVC SNI, HDPE PN10, Ductile Iron, Steel, dll.), `[CONTROLS]`, `[RULES]`, dan *Atribut Kustom*.

### 5. Asisten AI, Tema & Lokalisasi
- **Indopanet AI Agent (Web):** Asisten khusus hidrolika & GIS Indopanet dengan maskot interaktif dan dukungan multi-provider (Gemini, serta opsi fallback Groq/OpenRouter di sisi server).
- **Dwibahasa 1:1 (ID / EN):** Seluruh antarmuka, demo, dokumentasi `help.indopanet`, dan pesan status sinkron penuh antara Bahasa Indonesia dan Bahasa Inggris.
- **Mode Terang & Gelap (Light / Dark):** Desain responsif untuk layar ponsel, tablet, laptop, maupun desktop lebar.
- **Dokumentasi `help.indopanet`:** 11 modul panduan interaktif langsung di dalam aplikasi.

---

## Tangkapan Layar

| Halaman Selamat Datang | Workspace Simulasi (Mode Terang) |
| :---: | :---: |
| <img src="docs/screenshots/01-welcome.png" alt="Halaman Selamat Datang Indopanet" width="100%" /> | <img src="docs/screenshots/02-workspace-light.png" alt="Workspace Simulasi Indopanet Mode Terang" width="100%" /> |

| Tabel Data & Kolaborasi Cloud | Perpustakaan 15 Demo Simulasi |
| :---: | :---: |
| <img src="docs/screenshots/03-workspace-dark.png" alt="Tabel Data & Kolaborasi Cloud Indopanet" width="100%" /> | <img src="docs/screenshots/04-demo-library.png" alt="15 Demo Simulasi Indopanet" width="100%" /> |

| Indopanet AI Agent & Maskot | Laporan Resmi EPANET (`.rpt`) |
| :---: | :---: |
| <img src="docs/screenshots/05-ai-agent.png" alt="Indopanet AI Agent dan Maskot" width="100%" /> | <img src="docs/screenshots/06-report-rpt.png" alt="Laporan Simulasi EPANET .rpt" width="100%" /> |

---

## Tutorial Singkat

Ikuti 5 langkah sederhana berikut untuk menjalankan simulasi jaringan pertama Anda:

1. **Mulai Proyek atau Muat Demo**
   - Pada layar selamat datang, pilih **Gambar Jaringan Baru** untuk kanvas kosong, **Impor Berkas .INP** untuk membuka model EPANET yang sudah ada, atau klik **Lanjutkan ke Peta**.
   - Untuk belajar cepat, klik tombol **Demo** di toolbar atas, pilih salah satu dari **15 contoh simulasi**, lalu tekan **Muat & Simulasikan**.

2. **Cari Lokasi & Tambahkan Aset Jaringan**
   - Gunakan kotak **Cari Lokasi / Wilayah** di atas peta untuk berpindah ke desa/kecamatan/kota di Indonesia.
   - Pilih alat gambar pada toolbar peta: **Reservoir (`3`)**, **Junction (`2`)**, **Tangki (`4`)**, **Pipa (`5`)**, **Pompa (`6`)**, **Katup (`7`)**, atau **Titik Pelanggan (`8`)**.
   - Klik di sepanjang koridor jalan untuk membentuk titik belok (*vertices*) pipa agar geometri sesuai jalur nyata.

3. **Atur Properti & Elevasi**
   - Klik node atau pipa di peta untuk mengedit parameter pada panel kanan tab **Aset** (elevasi, diameter, kekasaran, kebutuhan dasar, pola waktu, dll.).
   - Gunakan tombol **Ambil DEM** pada node atau **Sinkronkan Elevasi DEM Semua Node** di tab **Peta** untuk mengisi elevasi tanah secara otomatis.
   - Untuk edit cepat banyak aset sekaligus, buka **Tabel Data** di panel bawah dan ubah nilainya langsung di sel tabel.

4. **Jalankan Simulasi & Periksa Hasil**
   - Klik **Simulasikan** (atau tekan **`F5`**).
   - Amati legenda **Tekanan (m)** dan **Aliran (l/s)** di kiri peta, buka **Laporan Simulasi (`.rpt`)** untuk rincian resmi EPANET, atau buka tab **Profil HGL** dan **Grafik Waktu** di panel bawah.
   - Jika terdapat anomali, buka tab **Tinjauan Jaringan** di panel kiri untuk memeriksa node terisolasi, konektivitas, atau pipa bersilangan.

5. **Kolaborasi Tim & Ekspor Proyek**
   - Gunakan tombol **Kolaborasi Cloud** (`Cloud`) di toolbar atas untuk masuk dengan Google, mempublikasikan proyek, dan berkolaborasi secara real-time dengan tim Anda.
   - Klik **Simpan** untuk menyimpan proyek secara lokal (`.idpnet.json`).
   - Buka **Menu Berkas → Ekspor** untuk mengekspor ke **EPANET `.inp`** (lengkap dengan `[VERTICES]`, `[LABELS]`, dan `[TAGS]`), **GeoJSON**, **CSV**, **Excel (`.xlsx`)**, **PDF Eksekutif**, atau gunakan **Cetak Peta**.

---

## Pintasan Keyboard

| Pintasan | Fungsi |
| :---: | :--- |
| `1` | Pilih & sunting properti aset di peta |
| `M` | Pilih Area (seleksi banyak aset & edit massal) |
| `B` | Telusuri jaringan (hulu / hilir / terhubung) |
| `2` / `3` / `4` | Tambah **Junction** / **Reservoir** / **Tank** |
| `5` / `6` / `7` | Gambar **Pipe** / **Pump** / **Valve** |
| `8` | Tambah **Titik Pelanggan** |
| `F5` | Jalankan simulasi hidrolika EPANET 2.2 |
| `Ctrl + K` | Pencarian cepat aset berdasarkan ID atau label |
| `Ctrl + Z` / `Ctrl + Y` | Urungkan (*Undo*) / Ulangi (*Redo*) perubahan |
| `Del` / `Backspace` | Hapus aset yang dipilih |
| `Esc` | Batalkan alat gambar, mode vertex, atau tutup popup |
| `Enter` | Selesaikan seleksi poligon pada mode Pilih Area |

---

## Instalasi & Pengembangan Lokal

### Prasyarat
- **Node.js** `>= 20`
- **npm** (atau `bun`)

### Langkah Menjalankan

```bash
# 1. Clone repositori
git clone https://github.com/zeecdev/indopanet.git
cd indopanet

# 2. Pasang dependensi
npm install

# 3. Salin konfigurasi environment (opsional, untuk AI Agent & Cloud sync)
cp .env.example .env
```

Isi variabel di `.env` jika Anda ingin mengaktifkan **Indopanet AI Agent** di sisi server dan integrasi Firebase:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
APP_URL="http://localhost:3000"

# Firebase Cloud Config (opsional untuk pengembangan cloud lokal)
VITE_FIREBASE_API_KEY="..."
VITE_FIREBASE_AUTH_DOMAIN="..."
VITE_FIREBASE_PROJECT_ID="..."
VITE_FIREBASE_STORAGE_BUCKET="..."
VITE_FIREBASE_MESSAGING_SENDER_ID="..."
VITE_FIREBASE_APP_ID="..."
VITE_FIREBASE_FIRESTORE_DATABASE_ID="..."
```

```bash
# 4. Jalankan server pengembangan (port 3000)
npm run dev

# 5. Pemeriksaan tipe TypeScript
npm run lint

# 6. Build produksi
npm run build
```

### Menjalankan Pengujian Unit

```bash
npx --yes tsx --test src/i18n/translations.test.ts
npx --yes tsx --test src/services/indopanetAgent.test.ts
npx --yes tsx --test src/engine/tahap6Collab.test.ts
npx --yes tsx --test src/engine/tahap7Polish.test.ts
```

### Skrip Tersedia

| Perintah | Deskripsi |
| :--- | :--- |
| `npm run dev` | Menjalankan server Express + Vite dev middleware di port `3000` |
| `npm run build` | Membangun bundle produksi ke direktori `dist/` |
| `npm run start` | Menjalankan server produksi (`NODE_ENV=production node server.ts`) |
| `npm run lint` | Menjalankan validasi TypeScript (`tsc --noEmit`) |
| `npm run preview` | Pratinjau lokal hasil build Vite |
| `npm run build:exe` | Membangun paket desktop Windows via Electron Builder |

---

## Struktur Proyek

```text
indopanet/
├── docs/
│   └── screenshots/          # Tangkapan layar dokumentasi GitHub
├── electron/                 # Konfigurasi runtime desktop Electron
├── public/
│   ├── assets/               # Logo resmi, maskot, & aset panduan
│   ├── data/                 # Data pendukung lokal (wilayah BPS, dll.)
│   ├── icons/                # Ikon PWA
│   ├── manifest.webmanifest  # Web App Manifest (PWA)
│   └── sw.js                 # Service Worker
├── src/
│   ├── ai/                   # Context & prompt resmi Indopanet AI Agent
│   ├── components/           # Komponen UI (Canvas GIS, Toolbar, Modal, Tabel, AI, Cloud)
│   ├── data/                 # Modul panduan help.indopanet
│   ├── engine/               # Solver EPANET 2.2 WASM, 15 demo, parser .inp, DEM, review, sync
│   ├── hooks/                # Custom React hooks (PWA, dll.)
│   ├── i18n/                 # Kamus lokalisasi EN–ID (paritas 1:1) & unit test
│   ├── services/             # Router AI, pencarian lokasi BPS, Firebase collab service, file lokal
│   ├── utils/                # Utilitas murni & helper
│   ├── App.tsx               # Orkestrasi workspace utama
│   └── main.tsx              # Entry point React
├── server.ts                 # Backend Express (dev middleware & API AI proxy)
├── firestore.rules           # Aturan keamanan Cloud Firestore (The Eight Pillars)
├── firebase-blueprint.json   # Skema blueprint Firebase
├── .env.example              # Template variabel environment
└── package.json
```

---

## Pelaporan Bug & Saran

Menemukan *bug*, *error*, ketidaksesuaian fitur, atau memiliki saran pengembangan fitur baru?

- Gunakan tombol **Lapor & Saran** tepat di samping tombol **Donasi** pada toolbar aplikasi, **atau**
- Kirim email langsung ke **[indopanet@gmail.com](mailto:indopanet@gmail.com)** dengan menyertakan tangkapan layar atau langkah kejadian jika tersedia.

---

## Dukung Pengembangan

Indopanet dikembangkan secara mandiri dan terbuka untuk mendukung ekosistem perencanaan air minum di Indonesia. Anda dapat mendukung pengembangan berkelanjutan melalui tombol **Donasi** di dalam aplikasi atau halaman resmi [SocioBuzz Tribe · ZeecDev](https://sociabuzz.com/zeecdev/tribe).

---

## Lisensi

Hak cipta © 2025–2026 **ZeecDev**. Dirilis di bawah **[Lisensi MIT](LICENSE)** — bebas digunakan, dimodifikasi, dan didistribusikan dengan mencantumkan pemberitahuan hak cipta dan izin yang sesuai, termasuk ketentuan pemanfaatan layanan Kolaborasi Cloud.
