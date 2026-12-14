import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  Bot,
  ChevronRight,
  Compass,
  Cpu,
  FileSpreadsheet,
  GitCompare,
  Layers,
  MapPin,
  Search,
  Sparkles,
  Wrench,
  X,
  ZoomIn,
} from 'lucide-react';

export interface HelpIndopanetModalProps {
  isOpen: boolean;
  lang: 'id' | 'en';
  isDesktopRuntime: boolean;
  onClose: () => void;
}

interface HelpFeatureItem {
  titleId: string;
  titleEn: string;
  descId: string;
  descEn: string;
  shortcut?: string;
}

interface HelpSection {
  id: string;
  icon: React.ReactNode;
  titleId: string;
  titleEn: string;
  subtitleId: string;
  subtitleEn: string;
  screenshotSrc: string;
  screenshotCaptionId: string;
  screenshotCaptionEn: string;
  introId: string;
  introEn: string;
  features: HelpFeatureItem[];
  tipsId: string[];
  tipsEn: string[];
}

const HELP_SECTIONS: HelpSection[] = [
  {
    id: 'workspace',
    icon: <Compass className="w-4 h-4 shrink-0" />,
    titleId: '1. Pengenalan & Ruang Kerja Indopanet',
    titleEn: '1. Overview & Indopanet Workspace',
    subtitleId: '100% Lokal, Tanpa Login, Tanpa Cloud & Siap Desktop .exe',
    subtitleEn: '100% Local, No Login, No Cloud & Desktop .exe Ready',
    screenshotSrc: './assets/help/help-workspace.png',
    screenshotCaptionId: 'Tampilan ruang kerja utama Indopanet (Header Bar, Action Toolbar, Floating Canvas Tools, Pencarian Kota Indonesia & Panel Inspeksi).',
    screenshotCaptionEn: 'Main Indopanet workspace overview (Header Bar, Action Toolbar, Floating Canvas Tools, Indonesia City Search & Inspection Panel).',
    introId:
      'Indopanet adalah sistem pemodelan hidrolika & kualitas air jaringan perpipaan berbasis engine resmi OWA EPANET 2.2 WASM yang dioptimalkan untuk topografi dan kebutuhan SPAM/PDAM seluruh Indonesia.',
    introEn:
      'Indopanet is a hydraulic & water quality distribution modeling suite powered by the official OWA EPANET 2.2 WASM engine, tailored for Indonesian topography and water utilities.',
    features: [
      {
        titleId: 'Penyimpanan 100% Lokal (.indopanet.json & .inp)',
        titleEn: '100% Local Storage (.indopanet.json & .inp)',
        descId: 'Proyek disimpan langsung ke folder lokal pengguna via File System Access API atau unduhan disk. Tidak ada upload cloud maupun akun berbayar.',
        descEn: 'Projects are saved directly to your local device via the File System Access API or disk download. Zero cloud storage and zero paywalls.',
        shortcut: 'Ctrl+S',
      },
      {
        titleId: 'Baris Toolbar & Kontrol Panel',
        titleEn: 'Action Toolbar & Panel Toggles',
        descId: 'Akses Proyek Baru, Buka/Simpan, Undo/Redo, Model Builder GIS, Pelanggan (SR), Impor/Ekspor, Data Operasional, Simulasi, Pengaturan, Laporan Simulasi, AI Agent (Web), serta tombol buka/tutup panel kiri, bawah, dan kanan.',
        descEn: 'Access New Project, Open/Save, Undo/Redo, GIS Model Builder, Customer Points, Import/Export, Operational Data, Simulate, Settings, Simulation Report, AI Agent (Web), and left/bottom/right panel toggles.',
      },
      {
        titleId: 'Paket Desktop Windows (.exe)',
        titleEn: 'Windows Desktop Package (.exe)',
        descId: 'Klik tombol "Unduh .exe" di pojok kanan atas untuk mengunduh kit build Electron Desktop yang sinkron fitur penuh (offline-first, tanpa ketergantungan cloud).',
        descEn: 'Click "Download .exe" in the top-right header to download the Electron Desktop installer/build kit with full offline feature parity.',
      },
      {
        titleId: 'Bahasa ID/EN & Mode Terang/Gelap',
        titleEn: 'Bilingual ID/EN & Light/Dark Theme',
        descId: 'Gunakan tombol Globe (ID/EN) dan Ikon Bulan/Matahari di header atas untuk beralih bahasa dan tema antarmuka kapan saja.',
        descEn: 'Use the Globe toggle (ID/EN) and Sun/Moon icon in the header bar to switch language and UI theme anytime.',
      },
    ],
    tipsId: [
      'Saat membuka proyek baru di kanvas kosong Indonesia, gunakan kotak "Cari kota/wilayah..." di kanan atas toolbar kanvas untuk langsung terbang ke lokasi kota/kabupaten SPAM Anda.',
      'Semua perubahan tersimpan otomatis sementara di autosave browser, namun biasakan tekan Simpan untuk menulis file permanen .indopanet.json atau .inp ke disk Anda.',
    ],
    tipsEn: [
      'When starting on an empty Indonesia canvas, use the "Search city/region..." box next to the canvas toolbar to fly directly to your target city or regency.',
      'Draft changes autosave locally in the browser, but always press Save to write permanent .indopanet.json or .inp files to disk.',
    ],
  },
  {
    id: 'modeling',
    icon: <MapPin className="w-4 h-4 shrink-0" />,
    titleId: '2. Gambar Jaringan, Properti & Simulasi EPANET 2.2',
    titleEn: '2. Network Drawing, Properties & EPANET 2.2 Simulation',
    subtitleId: 'Alat Gambar Kanvas, Auto-Split, Properti Lengkap & Pemutar EPS',
    subtitleEn: 'Canvas Tools, Auto-Split, Full Properties & EPS Playback',
    screenshotSrc: './assets/help/help-modeling-sim.png',
    screenshotCaptionId: 'Jaringan distribusi tergambar dan tersimulasi di Bandung lengkap dengan pewarnaan tekanan/aliran serta label nilai hidrolika di peta.',
    screenshotCaptionEn: 'Simulated distribution network in Bandung showing pressure/flow symbology and live hydraulic labels directly on the map.',
    introId:
      'Gunakan 10 alat di toolbar mengambang kiri atas peta untuk menggambar node dan pipa secara presisi. Setiap aset baru otomatis mengambil elevasi dari DEM aktif Indonesia.',
    introEn:
      'Use the floating canvas toolbar at the top-left of the map to draw nodes and links accurately. Every new asset automatically samples elevation from the active Indonesian DEM.',
    features: [
      {
        titleId: 'Alat Gambar Node & Link (Junction, Reservoir, Tank, Pipe, Pump, Valve, SR)',
        titleEn: 'Node & Link Drawing Tools (Junction, Reservoir, Tank, Pipe, Pump, Valve, Customer)',
        descId: 'Klik peta untuk menempatkan Junction (2), Reservoir (3), Tank (4), atau Titik Pelanggan (8). Untuk Pipe (5), Pump (6), atau Valve (7), klik node awal lalu node akhir (klik ganda untuk akhiri polilin berbelok).',
        descEn: 'Click the map to place Junction (2), Reservoir (3), Tank (4), or Customer Point (8). For Pipe (5), Pump (6), or Valve (7), click start node then end node (or vertices).',
        shortcut: '1-8',
      },
      {
        titleId: 'Auto-Split Pipa, Reverse, Redraw & Drag-Reconnect',
        titleEn: 'Pipe Auto-Split, Reverse, Redraw & Drag-Reconnect',
        descId: 'Menempatkan Junction/Valve tepat di atas pipa otomatis membelah pipa tersebut. Gunakan panel kanan aset untuk Reverse arah, Redraw belokan, Split manual, Merge junction, atau Reconnect titik ujung.',
        descEn: 'Placing a node onto an existing pipe automatically splits it. Use the right-side Asset inspector to Reverse flow direction, Redraw geometry, Split, Merge junctions, or Reconnect endpoints.',
      },
      {
        titleId: 'Seleksi Area & Telusur Topologi (Trace)',
        titleEn: 'Area Selection & Topology Trace',
        descId: 'Alat Select Area (M) mendukung Persegi, Poligon, dan Garis Potong. Alat Trace (B) menelusuri jaringan Boundary (isolasi katup), Upstream, atau Downstream dari aset pilihan.',
        descEn: 'Select Area (M) supports Rectangle, Polygon, and Crossing Line. Trace (B) walks Boundary (valve isolation), Upstream, or Downstream subgraphs.',
        shortcut: 'M / B',
      },
      {
        titleId: 'Solver Resmi OWA EPANET 2.2 WASM + Pemutar EPS',
        titleEn: 'Official OWA EPANET 2.2 WASM Solver + EPS Player',
        descId: 'Klik "Simulasikan" (F5) untuk menjalankan simulasi hidrolika steady-state atau Extended Period (EPS), mode DDA atau Pressure-Driven Analysis (PDA), dan Kualitas Air. Gunakan tombol Play/Next/Speed (1x/2x/5x) untuk meninjau tiap jam.',
        descEn: 'Click "Simulate" (F5) to solve steady-state or Extended Period (EPS), DDA or PDA pressure-driven demand, and Water Quality. Step or animate hours with Play/Next/Speed (1x/2x/5x).',
        shortcut: 'F5',
      },
      {
        titleId: 'Data Operasional (Patterns, Curves, Controls, Rules, Demands)',
        titleEn: 'Operational Data (Patterns, Curves, Controls, Rules, Demands)',
        descId: 'Buka menu Data Operasional di toolbar untuk mengelola pola jam pemakaian (fluktuasi 24 jam), kurva karakteristik pompa/efisiensi/volume tangki, serta Simple Controls & Rule-Based Controls EPANET.',
        descEn: 'Open Operational Data in the toolbar to configure 24-hour diurnal patterns, pump/efficiency/volume curves, Simple Controls, and Rule-Based Controls.',
      },
    ],
    tipsId: [
      'Tekan Alt+Klik atau Drag-Reconnect untuk menyambung ulang pangkal/ujung pipa ke node lain tanpa menghapus pipa.',
      'Periksa modal Laporan Simulasi setelah F5: pesan error atau warning EPANET (seperti tekanan negatif atau pompa keluar kurva) disertai panduan diagnostik berbahasa Indonesia/Inggris.',
    ],
    tipsEn: [
      'Use Reconnect in the pipe actions menu to re-attach start/end nodes without recreating the pipe.',
      'Check the Simulation Report modal after pressing F5: EPANET warnings and errors include localized engineering explanations.',
    ],
  },
  {
    id: 'symbology',
    icon: <Layers className="w-4 h-4 shrink-0" />,
    titleId: '3. Simbologi Peta, DEM Nusantara & Proyeksi UTM',
    titleEn: '3. Map Symbology, Indonesian DEM & UTM Projection',
    subtitleId: 'Klasifikasi Warna, Label Nilai Presisi, DEM SRTM/GeoTIFF & Zona UTM 46N–54S',
    subtitleEn: 'Color Classification, Precision Value Labels, DEM Layers & UTM Zones 46N–54S',
    screenshotSrc: './assets/help/help-symbology-utm.png',
    screenshotCaptionId: 'Panel kanan tab Peta: pengaturan simbologi node/pipa, label nilai di peta, layer DEM Indonesia, dan pemilih zona koordinat UTM NKRI.',
    screenshotCaptionEn: 'Right side Map tab: node/link symbology ramps, map value labels, Indonesian DEM elevation source, and UTM zone selector.',
    introId:
      'Tab "Peta" di panel kanan memungkinkan visualisasi teknik penuh terhadap hasil simulasi maupun properti fisik pipa/node serta pengaturan referensi geospasial.',
    introEn:
      'The right-hand "Map" tab controls thematic visualization of hydraulic results and physical attributes, custom GIS layers, DEM elevation sources, and CRS/UTM projections.',
    features: [
      {
        titleId: 'Pewarnaan Node & Link + Ukuran Node Dinamis',
        titleEn: 'Node & Link Color Ramps + Proportional Sizing',
        descId: 'Warnai node berdasarkan Pressure, Head, Elevation, Demand, atau Water Age; warnai link berdasarkan Flow, Velocity, Unit Headloss, Diameter, atau Status. Mendukung mode Quantile, Equal Interval, Pretty Breaks, dan Manual.',
        descEn: 'Color nodes by Pressure, Head, Elevation, Demand, or Water Age; color links by Flow, Velocity, Unit Headloss, Diameter, or Status using Quantile, Equal Interval, Pretty Breaks, or Manual breaks.',
      },
      {
        titleId: 'Label Nilai Langsung di Peta & Panah Arah Aliran',
        titleEn: 'Direct Map Value Labels & Flow Direction Arrows',
        descId: 'Aktifkan label angka langsung pada node/pipa (misalnya Tekanan dalam m atau Debit dalam L/s) serta panah arah aliran yang otomatis membalik arah bila debit negatif.',
        descEn: 'Toggle numeric labels directly over nodes and pipes (e.g., Pressure in m, Flow in L/s) plus directional flow arrows.',
      },
      {
        titleId: 'DEM Indonesia Real-Time & GeoTIFF / XYZ Custom',
        titleEn: 'Real-Time Indonesian DEM & Custom GeoTIFF / XYZ',
        descId: 'Indikator elevasi di kanan bawah kanvas membaca kontur DEM secara real-time saat kursor bergerak. Anda dapat mengunggah file DEM GeoTIFF/ASC/CSV lokal atau menempelkan tile URL XYZ/WMS PDAM.',
        descEn: 'The bottom-right terrain readout shows live DEM elevation at the cursor. Upload local GeoTIFF/ASC/CSV elevation grids or attach custom XYZ map tile layers.',
      },
      {
        titleId: 'Sistem Koordinat WGS84 & Zona UTM Indonesia (46N–54S)',
        titleEn: 'WGS84 & Indonesian UTM Zones (46N–54S)',
        descId: 'Beralih antara tampilan koordinat WGS84 (EPSG:4326) dan UTM (meter Easting/Northing) di status kanan bawah peta, atau jalankan alat Georeference untuk mengonversi file .inp berkoordinat lokal/UTM ke peta Indonesia.',
        descEn: 'Toggle between WGS84 degrees and UTM meters on the map status overlay, or use the Georeference wizard to project local/UTM .inp coordinates onto Indonesia.',
      },
    ],
    tipsId: [
      'Simpan kombinasi simbologi favorit Anda sebagai "Tema Simbologi" agar bisa dipanggil ulang dengan satu klik pada proyek lain.',
      'Aktifkan "Global Scale (All Steps)" pada Scope Simbologi agar rentang warna tidak berubah-ubah saat memutar animasi EPS 24 jam.',
    ],
    tipsEn: [
      'Save custom color ramps and breaks as reusable Symbology Themes.',
      'Choose Global Scale (All Steps) in Symbology Scope to keep legend thresholds consistent while playing 24-hour EPS animations.',
    ],
  },
  {
    id: 'analysis',
    icon: <Wrench className="w-4 h-4 shrink-0" />,
    titleId: '4. Tabel Data, Profil HGL, Fire Flow, Criticality & Skenario',
    titleEn: '4. Data Tables, HGL Profile, Fire Flow, Criticality & Scenarios',
    subtitleId: 'Panel Bawah Analisis Teknik, Review Topologi & Pembanding Skenario',
    subtitleEn: 'Bottom Engineering Analytics, Topology Audit & Scenario Comparison',
    screenshotSrc: './assets/help/help-tables-hgl.png',
    screenshotCaptionId: 'Panel bawah Workspace menampilkan Profil Garis Tenaga Hidrolik (HGL & Elevasi Tanah), Tabel Data multi-kategori, dan analitik lanjutan.',
    screenshotCaptionEn: 'Bottom Workspace Panel showing Hydraulic Grade Line (HGL & Terrain Elevation) profiles, sortable Data Tables, and engineering analytics.',
    introId:
      'Panel Bawah dan Panel Kiri menyediakan alat audit teknik yang biasa digunakan konsultan perencana SPAM untuk memverifikasi keandalan jaringan.',
    introEn:
      'The Bottom and Left panels provide professional engineering audit workflows used by water utility planners to validate network resilience.',
    features: [
      {
        titleId: 'Tabel Data Interaktif & Edit Inline',
        titleEn: 'Interactive Data Tables & Inline Inspector',
        descId: 'Filter dan urutkan tabel Junction, Pipe, Pump, Valve, Reservoir, Tank, dan Customer Points. Klik baris mana saja untuk langsung menyorot & zoom ke elemen tersebut di peta.',
        descEn: 'Filter and sort Junctions, Pipes, Pumps, Valves, Reservoirs, Tanks, and Customer Points. Click any row to zoom directly to the asset on the map.',
      },
      {
        titleId: 'Profil HGL (Hydraulic Grade Line)',
        titleEn: 'HGL Profile (Hydraulic Grade Line)',
        descId: 'Pilih node awal dan node akhir jalur distribusi untuk menggambar grafik Elevasi Tanah vs Head Hidrolik (HGL) beserta sisa tekanan di setiap titik jalur.',
        descEn: 'Select start and end nodes to plot Ground Elevation vs. Hydraulic Grade Line head and residual pressure along the shortest hydraulic path.',
      },
      {
        titleId: 'Fire Flow (Hidran Kebakaran) & Valve Criticality',
        titleEn: 'Fire Flow & Valve Criticality Analysis',
        descId: 'Uji ketahanan tekanan minimum saat debit hidran kebakaran bekerja di tiap junction, serta simulasikan penutupan tiap segmen pipa untuk menghitung jumlah pelanggan yang terdampak pemadaman air.',
        descEn: 'Test residual pressure across junctions under fire flow demand, and evaluate segment isolation impact to identify critical shutdown valves/pipes.',
      },
      {
        titleId: 'Kalibrasi Sensor SCADA, Scenarios & Network Review',
        titleEn: 'SCADA Calibration, Scenarios & Network Review',
        descId: 'Impor CSV/JSON/ZIP sensor lapangan untuk kalibrasi kekasaran pipa C-Hazen Williams, bandingkan beberapa skenario desain sekaligus, serta audit otomatis node yatim (orphan), pipa bersilangan, dan sub-jaringan terputus.',
        descEn: 'Import field sensor CSV/JSON/ZIP logs for roughness calibration, compare design scenarios side-by-side, and run automated Network Review audits for orphans, crossing pipes, and disconnected subnets.',
      },
      {
        titleId: 'Scripting API JavaScript',
        titleEn: 'JavaScript Scripting API',
        descId: 'Otomasi perubahan diameter/demand massal atau ekstrak statistik khusus langsung dari tab Scripts di panel kiri menggunakan sintaks `api.getNodes()`, `api.updateLink()`, dan `api.log()`.',
        descEn: 'Automate bulk diameter/demand edits or compute custom reports from the Left Panel Scripts tab using `api.getNodes()`, `api.updateLink()`, and `api.log()`.',
      },
    ],
    tipsId: [
      'Jalankan Network Review sebelum simulasi bila jaringan baru digambar atau diimpor dari GIS untuk memastikan tidak ada pipa bersilangan yang belum di-split.',
    ],
    tipsEn: [
      'Run Network Review before simulating freshly drawn or GIS-imported pipes to detect unsplit crossings or disconnected nodes.',
    ],
  },
  {
    id: 'gis-export',
    icon: <FileSpreadsheet className="w-4 h-4 shrink-0" />,
    titleId: '5. GIS Model Builder, Pelanggan (SR) & Ekspor Multi-Format',
    titleEn: '5. GIS Model Builder, Customer Points & Multi-Format Export',
    subtitleId: 'Konversi GeoJSON/CSV Menjadi Jaringan Hidrolika & Ekspor Laporan Excel/INP',
    subtitleEn: 'Convert GeoJSON/CSV to Hydraulic Models & Export Excel/INP/GIS',
    screenshotSrc: './assets/help/help-model-builder.png',
    screenshotCaptionId: 'Wizard GIS Model Builder & pemetaan atribut untuk mengonversi layer garis/titik peta GIS langsung menjadi pipa & junction EPANET siap simulasi.',
    screenshotCaptionEn: 'GIS Model Builder & attribute mapping wizard converting vector map lines/points into simulation-ready EPANET pipes and junctions.',
    introId:
      'Bangun model dari arsip peta PDAM secara cepat tanpa menggambar ulang dari nol, lalu distribusikan kebutuhan sambungan rumah (SR) otomatis ke pipa terdekat.',
    introEn:
      'Convert existing utility GIS maps into ready-to-run EPANET models without redrawing from scratch, then automatically allocate customer service connections to nearby pipes.',
    features: [
      {
        titleId: 'GIS Model Builder (4 Langkah)',
        titleEn: '4-Step GIS Model Builder',
        descId: 'Unggah file GeoJSON/JSON berisi jaringan pipa, tetapkan tipe aset, petakan atribut kolom (Diameter, Material, Tahun, Kekasaran, Elevasi), atur toleransi snap vertex, dan hasilkan jaringan lengkap ber-DEM otomatis.',
        descEn: 'Upload GeoJSON lines/points, assign asset types, map attribute columns (Diameter, Material, Year, Roughness, Elevation), configure snap tolerance, and generate a connected network with DEM elevations.',
      },
      {
        titleId: 'Impor & Alokasi Titik Pelanggan (Sambungan Rumah / SR)',
        titleEn: 'Customer Point Import & Auto-Allocation',
        descId: 'Impor titik rumah pelanggan beserta nomor sambungan & pemakaian m³/bulan, lalu jalankan Alokasi Pelanggan berdasarkan jarak maksimum dan batas diameter pipa distribusi (bukan pipa transmisi utama).',
        descEn: 'Import customer meters with account numbers and monthly consumption, then allocate demands to distribution pipes within configurable max distance and max diameter rules.',
      },
      {
        titleId: 'Ekspor Lengkap (.inp, .geojson, .csv, .xlsx 6-Sheet, .indopanet.json)',
        titleEn: 'Complete Local Exports (.inp, .geojson, .csv, .xlsx 6-Sheet, .indopanet.json)',
        descId: 'Ekspor model kompatibel EPANET 2.2 Desktop (.inp), GIS GeoJSON (dengan opsi hasil simulasi & SR), CSV hasil simulasi, dan Workbook Excel (.xlsx) berisi 6 lembar laporan terstruktur.',
        descEn: 'Export standard EPANET 2.2 (.inp), GIS GeoJSON (optionally including simulation attributes & customers), CSV reports, and 6-sheet Excel (.xlsx) workbooks.',
      },
    ],
    tipsId: [
      'Gunakan batas "Diameter Maksimum Pipa" (misalnya <= 250 mm) saat mengalokasikan pelanggan agar SR tidak menempel ke pipa transmisi induk.',
    ],
    tipsEn: [
      'Set a max pipe diameter rule (such as <= 250 mm) during customer allocation so household demands attach to distribution mains rather than trunk mains.',
    ],
  },
  {
    id: 'ai-agent',
    icon: <Bot className="w-4 h-4 shrink-0" />,
    titleId: '6. Indopanet AI Agent (Khusus Web) & Perbandingan epanet-js',
    titleEn: '6. Indopanet AI Agent (Web Only) & Comparison vs epanet-js',
    subtitleId: 'Asisten AI Gratis Berbasis Gemini & Analisis Perbandingan Lengkap',
    subtitleEn: 'Free-Tier Gemini Assistant & Indopanet vs epanet-js Comparison',
    screenshotSrc: './assets/help/help-ai-agent.png',
    screenshotCaptionId: 'Panel Indopanet AI Agent di sebelah kanan layar (khusus versi Web), diakses dari tombol AI Agent tepat di sebelah tombol Laporan Simulasi.',
    screenshotCaptionEn: 'Indopanet AI Agent drawer (Web version only), toggled from the AI Agent button located right next to the View Report button.',
    introId:
      'Khusus pada versi Web Indopanet, tersedia asisten Indopanet AI Agent yang terhubung ke seluruh tools aplikasi menggunakan API Gemini gratis melalui rute server internal (tanpa form API key di UI). Fitur AI Agent dinonaktifkan sepenuhnya pada paket Desktop (.exe).',
    introEn:
      'Exclusively on the Indopanet Web edition, the built-in Indopanet AI Agent connects directly to all application tools via the free-tier Gemini API on the server (with zero client API key UI). It is excluded from the offline Desktop (.exe) app.',
    features: [
      {
        titleId: 'Cara Mengakses & Batasan Ruang Lingkup AI Agent',
        titleEn: 'How to Use & Strict Domain Guardrails',
        descId: 'Klik tombol "AI Agent" di sebelah tombol "Laporan Simulasi" pada toolbar atas. Agent hanya menerima perintah dan diskusi seputar hidrolika EPANET, fitur Indopanet, serta perbandingan Indopanet vs epanet-js.',
        descEn: 'Click "AI Agent" right next to "View report" in the top toolbar. The agent focuses strictly on EPANET hydraulics, Indopanet workflows, and comparing Indopanet with epanet-js.',
      },
      {
        titleId: 'Eksekusi Otomatis Semua Fitur Indopanet',
        titleEn: 'End-to-End Execution Across All Features',
        descId: 'Anda bisa memerintahkan Agent membuat reservoir/junction/pipa/pompa/katup di kota tertentu, mengubah diameter/demand/pola, menjalankan simulasi EPANET 2.2 WASM, Network Review, Fire Flow, Criticality, profil HGL, alokasi SR, mengubah simbologi/UTM, hingga ekspor file.',
        descEn: 'Instruct the agent to place reservoirs/junctions/pipes/pumps/valves in Indonesian cities, edit attributes or patterns, run EPANET 2.2 WASM simulation, Network Review, Fire Flow, Criticality, HGL, customer allocation, map symbology/UTM, or exports.',
      },
      {
        titleId: 'Tanya Jawab Analisis Indopanet vs epanet-js',
        titleEn: 'Indopanet vs epanet-js Engineering Comparison',
        descId: 'Tanyakan kelebihan, kekurangan, arsitektur solver, fitur Pro gratis, penyimpanan lokal vs cloud, serta kebutuhan khusus wilayah Indonesia dibandingkan repositori epanet-js asli.',
        descEn: 'Ask about trade-offs, solver parity, unlocked Pro workflows, local-first storage, and Indonesian DEM/UTM capabilities compared to upstream epanet-js.',
      },
    ],
    tipsId: [
      'Tombol AI Agent otomatis disembunyikan saat aplikasi berjalan di Electron Desktop (.exe) agar versi Desktop tetap 100% offline tanpa ketergantungan server API eksternal.',
    ],
    tipsEn: [
      'The AI Agent button is automatically hidden inside the Electron Desktop (.exe) runtime so the desktop executable stays purely offline.',
    ],
  },
];

const COMPARISON_ROWS: Array<{
  aspectId: string;
  aspectEn: string;
  indopanetId: string;
  indopanetEn: string;
  epanetJsId: string;
  epanetJsEn: string;
}> = [
  {
    aspectId: 'Model Lisensi & Fitur Pro',
    aspectEn: 'Licensing & Pro Features',
    indopanetId: '100% Gratis (MIT / ZeecDev), tanpa login/langganan; Model Builder, HGL, Fire Flow, Criticality, Custom Attributes terbuka.',
    indopanetEn: '100% Free (MIT / ZeecDev), no login/paywall; Model Builder, HGL, Fire Flow, Criticality, Custom Attributes unlocked.',
    epanetJsId: 'Versi dasar open-source, beberapa fitur Pro komersial memerlukan akun & langganan berbayar.',
    epanetJsEn: 'Core app is open-source, while commercial Pro capabilities require accounts and paid tiers.',
  },
  {
    aspectId: 'Konteks Topografi Indonesia',
    aspectEn: 'Indonesian GIS & DEM Context',
    indopanetId: 'Peta awal Nusantara, pencarian kota/kabupaten Indonesia, zona UTM 46N–54S, DEM regional + GeoTIFF lokal.',
    indopanetEn: 'Indonesia default extent, local city/regency search, native UTM zones 46N–54S, regional DEM + local GeoTIFF.',
    epanetJsId: 'Konfigurasi geografis global generik tanpa preset zona UTM & direktori wilayah Indonesia.',
    epanetJsEn: 'Generic global map defaults without built-in Indonesian UTM zones or regional directories.',
  },
  {
    aspectId: 'Penyimpanan & Privasi Data',
    aspectEn: 'Storage & Data Privacy',
    indopanetId: '100% lokal ke perangkat (.indopanet.json / .inp / .xlsx), tanpa cloud storage.',
    indopanetEn: '100% local disk storage (.indopanet.json / .inp / .xlsx), zero cloud lock-in.',
    epanetJsId: 'Berbasis browser lokal & integrasi sinkronisasi cloud pada paket tertentu.',
    epanetJsEn: 'Browser local state with optional cloud sync workflows on hosted tiers.',
  },
  {
    aspectId: 'Asisten AI Terintegrasi',
    aspectEn: 'Built-in AI Agent',
    indopanetId: 'Tersedia AI Agent gratis khusus versi Web yang bisa mengeksekusi tool langsung; dinonaktifkan di Desktop .exe.',
    epanetJsId: 'Tidak memiliki agen AI terintegrasi bawaan yang mengontrol kanvas dan simulasi.',
    indopanetEn: 'Includes a Web-only free Gemini AI Agent capable of executing canvas & simulation tools (disabled in Desktop .exe).',
    epanetJsIdEn: '',
  } as unknown as never,
];

const CLEAN_COMPARISON_ROWS = [
  {
    aspectId: 'Lisensi, Akun & Biaya',
    aspectEn: 'License, Accounts & Cost',
    indopanetId: '100% gratis tanpa login/langganan (MIT © ZeecDev); seluruh fitur analitik terbuka.',
    indopanetEn: '100% free with zero login/subscription (MIT © ZeecDev); all analytical features unlocked.',
    epanetJsId: 'Versi inti open-source; fitur lanjutan/tim komersial memakai akun & langganan Pro.',
    epanetJsEn: 'Open-source core; commercial Pro capabilities use accounts and paid subscriptions.',
  },
  {
    aspectId: 'Engine Hidrolika',
    aspectEn: 'Hydraulic Solver Engine',
    indopanetId: 'OWA EPANET 2.2 WASM resmi (hasil hidrolika identik & terstandar EPA).',
    indopanetEn: 'Official OWA EPANET 2.2 WASM engine (identical EPA hydraulic results).',
    epanetJsId: 'OWA EPANET 2.2 WASM resmi yang dikelola tim @IteratingInc.',
    epanetJsEn: 'Official OWA EPANET 2.2 WASM maintained by @IteratingInc.',
  },
  {
    aspectId: 'Topografi & UTM Indonesia',
    aspectEn: 'Indonesian DEM & UTM',
    indopanetId: 'Direktori kota Indonesia, DEM Nusantara real-time, Georeference & pemilih UTM 46N–54S.',
    indopanetEn: 'Indonesian city directory, live regional DEM readout, Georeference & UTM 46N–54S zones.',
    epanetJsId: 'Sistem proyeksi global umum tanpa preset wilayah dan zona UTM khusus Indonesia.',
    epanetJsEn: 'General global projection support without Indonesian city or UTM presets.',
  },
  {
    aspectId: 'Penyimpanan Proyek',
    aspectEn: 'Project Persistence',
    indopanetId: '100% file lokal (.indopanet.json, .inp, .xlsx 6-sheet, .geojson) tanpa cloud.',
    indopanetEn: '100% local files (.indopanet.json, .inp, .xlsx 6-sheet, .geojson) with no cloud.',
    epanetJsId: 'Lokal browser + penyimpanan proyek awan pada paket web berbayar.',
    epanetJsEn: 'Local browser files plus cloud storage on hosted plans.',
  },
  {
    aspectId: 'AI Agent & Versi Desktop',
    aspectEn: 'AI Agent & Desktop Parity',
    indopanetId: 'AI Agent khusus Web (API gratis) yang mengeksekusi tools langsung; Desktop .exe offline penuh.',
    indopanetEn: 'Web-only AI Agent (free API) executing live tools; Desktop .exe stays fully offline.',
    epanetJsId: 'Tidak memiliki AI Agent bawaan di aplikasi, tersedia varian desktop/web standar.',
    epanetJsEn: 'No built-in AI Agent inside the editor; standard web and desktop builds.',
  },
];

// Keep tsc happy without unused variable warning
void COMPARISON_ROWS;

interface ScreenshotViewerProps {
  src: string;
  alt: string;
  caption: string;
  fallbackLabel: string;
  onZoom: () => void;
}

const HelpScreenshotFrame: React.FC<ScreenshotViewerProps> = ({
  src,
  alt,
  caption,
  fallbackLabel,
  onZoom,
}) => {
  const [errored, setErrored] = useState(false);

  return (
    <figure className="rounded-xl border border-sky-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 overflow-hidden shadow-xs">
      {errored ? (
        <div className="h-48 flex flex-col items-center justify-center gap-2 p-6 text-center bg-gradient-to-br from-sky-50 to-cyan-100 dark:from-slate-900 dark:to-sky-950 text-slate-600 dark:text-slate-300">
          <Sparkles className="w-6 h-6 text-sky-600 dark:text-cyan-400" />
          <div className="text-xs font-semibold">{fallbackLabel}</div>
          <div className="text-[11px] opacity-80 max-w-md">{caption}</div>
        </div>
      ) : (
        <div className="relative group bg-slate-100 dark:bg-slate-900">
          <img
            src={src}
            alt={alt}
            onError={() => setErrored(true)}
            className="w-full max-h-[340px] object-contain object-top block mx-auto"
          />
          <button
            type="button"
            onClick={onZoom}
            aria-label={alt}
            className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-900/80 hover:bg-slate-900 text-white text-[11px] font-medium shadow-md backdrop-blur-xs opacity-90 group-hover:opacity-100 transition-opacity"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            <span>Zoom</span>
          </button>
        </div>
      )}
      <figcaption className="px-3.5 py-2 text-[11px] text-slate-600 dark:text-slate-400 border-t border-sky-100 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80">
        {caption}
      </figcaption>
    </figure>
  );
};

export const HelpIndopanetModal: React.FC<HelpIndopanetModalProps> = ({
  isOpen,
  lang,
  isDesktopRuntime,
  onClose,
}) => {
  const isEn = lang === 'en';
  const [activeId, setActiveId] = useState<string>('workspace');
  const [query, setQuery] = useState('');
  const [lightbox, setLightbox] = useState<{ src: string; caption: string } | null>(null);

  const filteredSections = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return HELP_SECTIONS;
    return HELP_SECTIONS.filter((sec) => {
      const haystack = [
        sec.titleId,
        sec.titleEn,
        sec.subtitleId,
        sec.subtitleEn,
        sec.introId,
        sec.introEn,
        ...sec.features.flatMap((f) => [f.titleId, f.titleEn, f.descId, f.descEn]),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [query]);

  const activeSection =
    filteredSections.find((s) => s.id === activeId) ?? filteredSections[0] ?? HELP_SECTIONS[0];

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="help.indopanet"
      className="fixed inset-0 z-[920] bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4"
    >
      <div className="bg-white/98 dark:bg-slate-900/98 backdrop-blur-md border border-sky-200 dark:border-sky-800 rounded-xl shadow-2xl w-full max-w-6xl h-[90vh] flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="px-4 py-3 border-b border-sky-100 dark:border-slate-800 bg-sky-50/90 dark:bg-slate-950/90 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BookMarked className="w-5 h-5 text-sky-600 dark:text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                help.indopanet — {isEn ? 'Complete Feature Guide' : 'Panduan Lengkap Semua Fitur'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {isEn
                  ? 'Indopanet Hydraulic & Water Quality Modeling Documentation (© ZeecDev · MIT Free Edition)'
                  : 'Dokumentasi Resmi Sistem Pemodelan Hidrolika & Kualitas Air Indonesia (© ZeecDev · Gratis Penuh)'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="relative hidden sm:block">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={isEn ? 'Search feature or keyword...' : 'Cari fitur atau kata kunci...'}
                className="w-56 pl-8 pr-3 py-1.5 text-xs rounded-lg border border-sky-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={isEn ? 'Close help.indopanet' : 'Tutup help.indopanet'}
              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-sky-100/70 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="p-2.5 border-b border-sky-100 dark:border-slate-800 sm:hidden">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isEn ? 'Search feature...' : 'Cari fitur...'}
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-sky-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100"
            />
          </div>
        </div>

        {/* Main 2-Column Content */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left Chapter Navigation */}
          <nav
            aria-label={isEn ? 'Documentation chapters' : 'Daftar Bab Panduan'}
            className="md:w-72 shrink-0 border-b md:border-b-0 md:border-r border-sky-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-2.5 overflow-x-auto md:overflow-y-auto flex md:flex-col gap-1.5"
          >
            {filteredSections.map((sec) => {
              const selected = sec.id === activeSection.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  onClick={() => setActiveId(sec.id)}
                  className={`shrink-0 md:w-full text-left px-3 py-2 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 ${
                    selected
                      ? 'bg-sky-600 text-white font-semibold shadow-xs'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-sky-100/70 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {sec.icon}
                    <span className="truncate">{isEn ? sec.titleEn : sec.titleId}</span>
                  </span>
                  <ChevronRight className={`w-3.5 h-3.5 shrink-0 hidden md:block ${selected ? 'opacity-100' : 'opacity-40'}`} />
                </button>
              );
            })}

            <div className="hidden md:block mt-auto pt-3 border-t border-sky-100 dark:border-slate-800 px-2 text-[11px] text-slate-500 dark:text-slate-400 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-slate-700 dark:text-slate-300">
                <Cpu className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                <span>{isDesktopRuntime ? 'Desktop Runtime (.exe)' : 'Web Edition (AI Enabled)'}</span>
              </div>
              <p className="leading-relaxed">
                {isEn
                  ? 'Engine: OWA EPANET 2.2 WASM. Local storage only.'
                  : 'Solver: OWA EPANET 2.2 WASM. Penyimpanan 100% lokal.'}
              </p>
            </div>
          </nav>

          {/* Right Rich Guide Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 text-xs text-slate-700 dark:text-slate-300">
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100">
                {isEn ? activeSection.titleEn : activeSection.titleId}
              </h3>
              <p className="text-xs font-medium text-sky-700 dark:text-cyan-400 mt-0.5">
                {isEn ? activeSection.subtitleEn : activeSection.subtitleId}
              </p>
              <p className="mt-2.5 leading-relaxed text-slate-600 dark:text-slate-300">
                {isEn ? activeSection.introEn : activeSection.introId}
              </p>
            </div>

            {/* Real Screenshot Preview */}
            <HelpScreenshotFrame
              src={activeSection.screenshotSrc}
              alt={isEn ? activeSection.titleEn : activeSection.titleId}
              caption={isEn ? activeSection.screenshotCaptionEn : activeSection.screenshotCaptionId}
              fallbackLabel={isEn ? activeSection.titleEn : activeSection.titleId}
              onZoom={() =>
                setLightbox({
                  src: activeSection.screenshotSrc,
                  caption: isEn ? activeSection.screenshotCaptionEn : activeSection.screenshotCaptionId,
                })
              }
            />

            {/* Feature Breakdown */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                {isEn ? 'Features & Usage Instructions' : 'Penjelasan Kegunaan Fitur'}
              </h4>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {activeSection.features.map((feat) => (
                  <div
                    key={feat.titleEn}
                    className="p-3.5 rounded-xl border border-sky-100 dark:border-slate-800 bg-sky-50/40 dark:bg-slate-800/40 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {isEn ? feat.titleEn : feat.titleId}
                      </span>
                      {feat.shortcut && (
                        <kbd className="px-1.5 py-0.5 font-mono text-[10px] bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 rounded text-sky-700 dark:text-cyan-300 shrink-0">
                          {feat.shortcut}
                        </kbd>
                      )}
                    </div>
                    <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                      {isEn ? feat.descEn : feat.descId}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Practical Tips */}
            <div className="p-3.5 rounded-xl border border-sky-200/80 dark:border-sky-900/60 bg-sky-50/70 dark:bg-sky-950/30 space-y-1.5">
              <div className="font-semibold text-sky-800 dark:text-cyan-300">
                {isEn ? 'Engineering Workflow Tips' : 'Tips Penggunaan Lapangan'}
              </div>
              <ul className="list-disc pl-5 space-y-1 text-slate-700 dark:text-slate-300">
                {(isEn ? activeSection.tipsEn : activeSection.tipsId).map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>

            {/* Extra Comparison Matrix on AI Agent / Comparison Chapter */}
            {activeSection.id === 'ai-agent' && (
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 font-bold text-slate-900 dark:text-slate-100">
                  <GitCompare className="w-4 h-4 text-sky-600 dark:text-cyan-400" />
                  <span>
                    {isEn
                      ? 'Indopanet vs epanet-js Comparison Matrix'
                      : 'Matriks Perbandingan Indopanet vs epanet-js'}
                  </span>
                </div>
                <div className="overflow-x-auto rounded-xl border border-sky-200 dark:border-slate-800">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-sky-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-100 border-b border-sky-200 dark:border-slate-700">
                        <th className="py-2 px-3 font-semibold">{isEn ? 'Aspect' : 'Aspek'}</th>
                        <th className="py-2 px-3 font-semibold text-sky-700 dark:text-cyan-300">Indopanet (ZeecDev)</th>
                        <th className="py-2 px-3 font-semibold">epanet-js (@IteratingInc)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-sky-100 dark:divide-slate-800">
                      {CLEAN_COMPARISON_ROWS.map((row) => (
                        <tr key={row.aspectEn} className="bg-white dark:bg-slate-900/50">
                          <td className="py-2 px-3 font-medium text-slate-900 dark:text-slate-100">
                            {isEn ? row.aspectEn : row.aspectId}
                          </td>
                          <td className="py-2 px-3 text-slate-700 dark:text-slate-200">
                            {isEn ? row.indopanetEn : row.indopanetId}
                          </td>
                          <td className="py-2 px-3 text-slate-600 dark:text-slate-300">
                            {isEn ? row.epanetJsEn : row.epanetJsId}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Screenshot Lightbox */}
      {lightbox && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightbox(null)}
          className="fixed inset-0 z-[960] bg-slate-950/85 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-5xl w-full bg-white dark:bg-slate-900 rounded-xl border border-sky-300 dark:border-slate-700 overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                {lightbox.caption}
              </span>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                aria-label={isEn ? 'Close zoom' : 'Tutup perbesaran'}
                className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <img
              src={lightbox.src}
              alt={lightbox.caption}
              className="w-full max-h-[82vh] object-contain bg-slate-100 dark:bg-slate-950"
            />
          </div>
        </div>
      )}
    </div>
  );
};
