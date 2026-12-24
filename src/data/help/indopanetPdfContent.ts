export interface PdfTableBlock {
  title: string;
  headers: string[];
  rows: string[][];
  colWidths?: number[];
}

export interface PdfSectionBlock {
  eyebrow: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
  callout?: { title: string; body: string };
  table?: PdfTableBlock;
  tables?: PdfTableBlock[];
}

export interface PdfExercise {
  number: number;
  level: 'Pemula' | 'Menengah' | 'Lanjutan';
  title: string;
  estimatedMinutes: number;
  targetFeatures: string[];
  objective: string;
  prerequisite: string;
  inputTable: PdfTableBlock;
  steps: { title: string; detail: string }[];
  expectedResults: string[];
  evaluationQuestions: { q: string; a: string }[];
  commonPitfall: string;
}

export interface PdfGlossaryEntry {
  term: string;
  category: string;
  definition: string;
}

export interface PdfFaqEntry {
  question: string;
  answer: string;
}

export const PDF_PREFACE_SECTIONS: PdfSectionBlock[] = [
  {
    eyebrow: 'KATA PENGANTAR',
    title: 'Selamat Datang di Buku Panduan Lengkap Indopanet',
    paragraphs: [
      'Indopanet adalah aplikasi web dan PWA untuk menggambar serta mensimulasikan jaringan distribusi air minum (SPAM/PDAM). Mesin hitungnya memakai US EPA EPANET 2.2 WebAssembly yang jalan langsung di browser. Anda tidak perlu install software desktop yang berat, dan data jaringan tidak pernah dikirim ke server luar.',
      'Buku ini saya tulis buat pemula yang baru pertama kali menyentuh model pipa, tapi tetap enak dipakai teman-teman teknis PDAM, konsultan, mahasiswa, maupun operator lapangan. Bahasanya sengaja dibuat lurus saja—dari menggambar jaringan pertama di peta Indonesia sampai membaca laporan multi-zona.',
      'Semua screenshot, angka hasil simulasi EPANET 2.2, daftar pintasan keyboard, dan 100 tips Maskot AI di sini diambil langsung dari Indopanet versi terbaru. Jadi tombol dan menu yang Anda baca sama persis dengan yang muncul di layar.',
    ],
    callout: {
      title: 'Cara Enak Mulai Belajar',
      body: 'Tidak perlu menghafal rumus di awal. Baca santai bagian pengantar, lalu buka Indopanet di layar sebelah sambil mengikuti 11 modul kerja. Setelah lihat 15 contoh hasil simulasi nyata, kerjakan 12 latihan dari proyek kosong supaya tangan terbiasa.',
    },
    table: {
      title: 'Ringkasan Isi Buku Panduan Lengkap Indopanet',
      headers: ['Bagian', 'Topik Utama', 'Manfaat bagi Pembaca'],
      rows: [
        ['Bagian 0', 'Pengantar & Dasar Hidrolika Air Minum', 'Memahami Head, Tekanan, Debit, Kecepatan, Rumus Gesekan, DDA vs PDA, EPS & UTM NKRI'],
        ['Bagian 1', '11 Modul Kerja Indopanet Lengkap', 'Bahas habis tiap menu, inputan, dropdown, screenshot berpenanda kotak merah & solusi error'],
        ['Bagian 2', 'Fitur Terbaru & Mode Perangkat', 'Mode Gelap/Terang otomatis, tombol Sinkron mandiri, layar animasi GIF & Mode Sentuh Tablet/HP'],
        ['Bagian 3', 'Indopanet AI Agent & 100 Tips Maskot', 'Cara memberi perintah yang jelas, pipa ikut jalan bebas silang, SR 100% & animasi mood'],
        ['Bagian 4', '15 Contoh Hasil Simulasi Nyata', 'Data aktual EPANET 2.2 WASM (#01 s.d. #15) lengkap dengan KPI, tabel node/pipa & EPS'],
        ['Bagian 5', '12 Latihan Praktik Pemula–Lanjutan', 'Buku kerja urut yang melatih seluruh fitur dan setiap input di Indopanet'],
        ['Bagian 6', 'Referensi Cepat, Checklist & Glosarium', '20 pintasan keyboard, kode error EPANET, 25 cek QC PDAM, 20 FAQ & glosarium A–Z'],
      ],
    },
  },
  {
    eyebrow: 'CARA MEMBACA BUKU INI',
    title: 'Rencana Belajar 7 Hari untuk Pemula',
    paragraphs: [
      'Kalau baru pertama kali pegang aplikasi simulasi air minum, jangan dikebut sekali duduk. Bagi saja jadi 7 hari santai seperti tabel di bawah—cukup 30 sampai 45 menit sehari supaya langsung nempel di tangan.',
      'Setiap modul memakai pola yang sama biar gampang dicari: (1) Buat apa fitur ini di pekerjaan nyata, (2) Langkah klik urut beserta screenshot asli berpenanda kotak merah, (3) Penjelasan tiap kolom input, dropdown, dan tombol dengan contoh angka Indonesia, plus (4) Kesalahan pemula yang paling sering kejadian dan cara membereskannya.',
    ],
    table: {
      title: 'Rekomendasi Rencana Belajar (7 Hari)',
      headers: ['Hari', 'Fokus Materi', 'Target Praktik Mandiri'],
      rows: [
        ['Hari 1', 'Bagian 0 + Modul 01', 'Buka Indopanet, pahami Head vs Tekanan, simpan proyek .idpnet.json pertama'],
        ['Hari 2', 'Modul 02 + Modul 03', 'Cari kelurahan lewat BPS, gambar 1 Reservoir + 4 Junction + pipa ber-vertices'],
        ['Hari 3', 'Modul 04 + Modul 06', 'Cek Profil Ketinggian (air-lock), pasang node di puncak, jalankan F5 & baca .rpt'],
        ['Hari 4', 'Modul 05 + Demo #03–#08', 'Buat Pola 24 jam, kurva pompa H-Q, kontrol tangki otomatis & putar Play EPS'],
        ['Hari 5', 'Modul 07 + Modul 08', 'Atur simbologi Jeda Manual (10–60 m), DEM, UTM, HGL, Fire Flow & Valve Criticality'],
        ['Hari 6', 'Modul 09 + Modul 10', 'Jalankan Tinjauan Jaringan (0 error), impor Titik Pelanggan SR & Georeferensi .inp'],
        ['Hari 7', 'Modul 11 + Latihan 11–12', 'Minta AI Agent merangkai jaringan ikut jalan, coba skrip JS & ceklist QC PDAM'],
      ],
    },
  },
];

export const PDF_HYDRAULICS_FUNDAMENTALS: PdfSectionBlock[] = [
  {
    eyebrow: 'DASAR HIDROLIKA 01',
    title: 'Konsep Inti: Elevasi, Total Head, dan Tekanan Air',
    paragraphs: [
      'Di jaringan pipa air minum, cukup pegang dulu tiga angka: Elevasi Tanah (Elevation), Tinggi Tekan Hidrolik (Hydraulic Head), dan Tekanan (Pressure). Rumus penghubungnya gampang sekali:',
      'Tekanan (m) = Hydraulic Head (m) - Elevasi Tanah (m). Misal muka air di Reservoir ada di 765 mdpl (Total Head = 765 m) dan keran warga masih tertutup, maka rumah di ketinggian 735 m kebagian tekanan statis 765 - 735 = 30 meter kolom air (kurang lebih 3 bar).',
      'Begitu warga mulai buka keran, air bergesekan dengan dinding dalam pipa. Sebagian energi hilang jadi Headloss. Jadi makin jauh dari sumber dan makin besar debitnya, tekanan di ujung pipa pasti turun.',
    ],
    callout: {
      title: 'Elevasi Meleset 10 m = Tekanan Meleset 1 Bar',
      body: 'Salah isi elevasi 10 meter saja sudah bikin hasil simulasi meleset 1 bar. Makanya selalu cek pakai Auto-elevasi DEM, atau unggah hasil ukur drone/topografi (.asc/.xyz/.csv/.tif) di Tab Peta.',
    },
    table: {
      title: 'Hubungan Cepat Tinggi Kolom Air, Bar, kPa, dan PSI',
      headers: ['Tekanan (Meter Kolom Air)', 'Bar', 'Kilopascal (kPa)', 'PSI', 'Arti Praktis di Rumah Pelanggan'],
      rows: [
        ['0 m', '0,00 bar', '0,0 kPa', '0,0 psi', 'Air tidak mengalir keluar keran (berpotensi vakum jika minus)'],
        ['5 m', '0,49 bar', '49,0 kPa', '7,1 psi', 'Aliran sangat lemah, hanya cukup mengisi bak lantai dasar'],
        ['10 m', '0,98 bar', '98,1 kPa', '14,2 psi', 'Batas minimum desain layanan SPAM perkotaan (lantai 1–2)'],
        ['15 m', '1,47 bar', '147,1 kPa', '21,3 psi', 'Nyaman untuk keran, shower, dan mesin cuci rumah tangga'],
        ['25 m', '2,45 bar', '245,2 kPa', '35,6 psi', 'Tekanan ideal distribusi perumahan 1–3 lantai'],
        ['40 m', '3,92 bar', '392,3 kPa', '56,9 psi', 'Sangat kuat; pantau sambungan rumah & kebocoran fisik'],
        ['60 m', '5,88 bar', '588,4 kPa', '85,3 psi', 'Batas atas lazim; pertimbangkan katup PRV bila lebih tinggi'],
        ['80 m', '7,85 bar', '784,5 kPa', '113,8 psi', 'Berisiko memecahkan pipa tersier PN6 & meningkatkan NRW'],
      ],
    },
  },
  {
    eyebrow: 'DASAR HIDROLIKA 02',
    title: 'Debit (Flow), Kecepatan (Velocity), dan Pemilihan Diameter Pipa',
    paragraphs: [
      'Debit (Q) adalah volume air yang lewat tiap detik—di Indonesia hampir selalu pakai Liter per detik (LPS). Kecepatan (V) adalah laju air di dalam pipa (m/s). Keduanya terkait oleh Q = V × A, dengan A = π × D² / 4.',
      'Kalau pipa kekecilan untuk debitnya, kecepatan air langsung ngebut. Di atas 2,5 m/s, kehilangan tekan (headloss) membengkak cepat, pipa bisa bergetar/bising, dan risiko pukulan air (water hammer) naik saat pompa atau katup mendadak mati.',
      'Sebaliknya, kalau pipa kebesaran, air cuma merayap (< 0,3 m/s). Lumpur halus gampang mengendap di dasar pipa, usia air jadi terlalu lama, dan sisa klorin habis sebelum sampai ke rumah ujung.',
    ],
    table: {
      title: 'Panduan Kriteria Teknis Desain SPAM/PDAM Indonesia',
      headers: ['Parameter Hidrolika', 'Rentang Ideal / Standar', 'Dampak Jika Terlalu Rendah', 'Dampak Jika Terlalu Tinggi'],
      rows: [
        ['Tekanan Minimum Node', '≥ 10 m (1 bar) · Distribusi', 'Aliran kecil / pelanggan atas tidak terlayani', 'Pemborosan energi pompa (jika akibat head berlebih)'],
        ['Tekanan Maksimum Node', '≤ 60 m (6 bar) · Pipa Distribusi', 'Kurang daya dorong ke lantai atas & hidran', 'Pipa/SR rawan pecah & kehilangan air (NRW) naik'],
        ['Kecepatan Pipa Distribusi', '0,3 – 2,5 m/s (ideal 0,6 – 1,5)', 'Pengendapan lumpur & klorin cepat habis', 'Headloss besar, bising, risiko water hammer'],
        ['Unit Headloss (J)', '≤ 10 m/km (distribusi) · ≤ 5 m/km (transmisi)', 'Diameter pipa terlalu boros biaya', 'Tekanan cepat habis sebelum ujung jaringan'],
        ['Sisa Klorin Bebas', '0,2 – 0,5 mg/L di titik terjauh', 'Risiko pertumbuhan bakteri & bio-film', 'Bau kaporit menyengat & keluhan rasa air'],
        ['Usia Air (Water Age)', '≤ 24 jam (maks 48 jam di dead-end)', 'Sirkulasi air sangat segar', 'Penurunan mutu air, warna keruh & bau'],
      ],
    },
  },
  {
    eyebrow: 'DASAR HIDROLIKA 03',
    title: 'Rumus Kehilangan Tekanan (Headloss) & Kekasaran Pipa',
    paragraphs: [
      'EPANET 2.2 di Indopanet punya tiga rumus gesekan pipa: Hazen-Williams (H-W), Darcy-Weisbach (D-W), dan Chezy-Manning (C-M). Sebelum mengisi angka Kekasaran, pastikan dulu rumus mana yang aktif di Pengaturan Simulasi, karena arah angkanya terbalik!',
      'Di Hazen-Williams (paling lazim dipakai PDAM), nilai C BESAR (140–150) berarti pipa licin seperti PVC/HDPE baru. Di Darcy-Weisbach (ε dalam mm) dan Chezy-Manning (n), justru nilai KECIL yang berarti licin—kalau Anda terlanjur isi 0,0015 saat rumus masih H-W, hasilnya bakal kacau.',
    ],
    table: {
      title: 'Perbandingan Lengkap Tiga Rumus Headloss EPANET 2.2',
      headers: ['Rumus', 'Rumus Umum / Bentuk', 'Arti Nilai Kekasaran', 'Kapan Dipilih'],
      rows: [
        ['Hazen-Williams (H-W)', 'hf = 10,67 · L · Q^1,852 / (C^1,852 · D^4,87)', 'Koefisien C (100–150). Makin besar = makin licin', 'Pilihan utama jaringan air bersih PDAM/SPAM suhu normal'],
        ['Darcy-Weisbach (D-W)', 'hf = f · (L/D) · (V² / 2g)', 'Kekasaran absolut ε (mm; SI) / millifeet (US). Makin kecil = makin licin', 'Riset akademik, variasi suhu/viskositas, pipa non-air'],
        ['Chezy-Manning (C-M)', 'hf = 10,29 · n² · L · Q² / D^5,333', 'Koefisien Manning n (0,009–0,017). Makin kecil = makin licin', 'Pipa sangat besar atau aliran mendekati saluran terbuka'],
      ],
    },
    tables: [
      {
        title: 'Tabel Referensi Kekasaran Berdasarkan Material Pipa',
        headers: ['Material Pipa', 'H-W (C Baru)', 'H-W (C 15–20 Thn)', 'D-W (ε mm)', 'Manning (n)', 'Keterangan Lapangan'],
        rows: [
          ['HDPE (PE 100 / PN10–16)', '145 – 150', '135 – 145', '0,0015 – 0,007', '0,009', 'Sangat licin, lentur, sambungan butt-fusion minim bocor'],
          ['PVC / uPVC SNI', '140 – 150', '130 – 140', '0,0015 – 0,005', '0,009 – 0,010', 'Paling umum di pipa sekunder & tersier perumahan'],
          ['GRP / Fiberglass', '140 – 150', '130 – 140', '0,005 – 0,01', '0,009 – 0,010', 'Tahan korosi untuk transmisi diameter besar'],
          ['Ductile Iron (Berlapis Semen)', '130 – 140', '110 – 125', '0,03 – 0,12', '0,011 – 0,012', 'Kuat tekanan tinggi; umum di pipa induk & jembatan pipa'],
          ['Baja (Steel / Welded)', '120 – 130', '95 – 110', '0,045 – 0,15', '0,012', 'Tahan tekanan tinggi, perlu proteksi katodik/coating'],
          ['GI (Galvanized Iron)', '110 – 120', '70 – 95', '0,15 – 0,50', '0,013 – 0,015', 'Rentan kerak & karat bila sudah berusia > 15 tahun'],
          ['Asbes Semen (ACP Lama)', '120 – 130', '85 – 105', '0,05 – 0,20', '0,012 – 0,013', 'Banyak ditemukan pada jaringan eksisting era 1970–1990'],
          ['Beton (Concrete / RCP)', '110 – 130', '95 – 115', '0,30 – 1,50', '0,012 – 0,015', 'Digunakan pada transmisi berdiameter sangat besar'],
        ],
      },
    ],
  },
  {
    eyebrow: 'DASAR HIDROLIKA 04',
    title: 'DDA vs PDA, Simulasi EPS 24 Jam & Kualitas Air',
    paragraphs: [
      'Bedanya DDA dan PDA gampang dirasakan kalau jaringan sedang kekurangan tekanan. Mode DDA (Demand-Driven Analysis) memaksa 100% permintaan air tetap keluar di tiap node, walaupun tekanannya sampai minus (-15 m). Enaknya untuk desain awal: titik bermasalah langsung kelihatan merah.',
      'Kalau memodelkan jaringan lama yang memang sering ngadat air, pilih PDA (Pressure-Driven Analysis). Debit yang keluar disesuaikan tekanan nyata: nol di bawah Minimum Pressure, naik bertahap (eksponen umumnya 0,5), dan baru penuh 100% ketika tekanan tembus Required Pressure (misal 10 m).',
      'Untuk melihat perubahan selama sehari penuh, pakai EPS (Extended Period Simulation) dengan Total Durasi = 24:00 (atau 48:00–72:00 untuk simulasi klorin dan usia air). Dari sini kelihatan kapan puncak pagi/sore menekan pipa, kapan tangki naik-turun, dan jam berapa pompa hidup-mati.',
    ],
    table: {
      title: 'Konversi Cepat Satuan Aliran (Flow Units) di Indopanet',
      headers: ['Kode Unit', 'Nama Lengkap', 'Sistem Satuan', 'Faktor Konversi ke LPS', 'Contoh Penggunaan Umum'],
      rows: [
        ['LPS', 'Liter per detik', 'SI (m, mm)', '1,0000 LPS', 'Standar utama perencanaan SPAM/PDAM Indonesia'],
        ['LPM', 'Liter per menit', 'SI (m, mm)', '0,0167 LPS', 'Uji kapasitas keran, hidran kecil & pompa domestik'],
        ['CMH', 'Meter kubik per jam (m³/jam)', 'SI (m, mm)', '0,2778 LPS', 'Katalog pompa sentrifugal & pencatatan flowmeter IPA'],
        ['CMD', 'Meter kubik per hari (m³/hari)', 'SI (m, mm)', '0,0116 LPS', 'Neraca produksi harian & rekening pelanggan besar'],
        ['MLD', 'Juta liter per hari', 'SI (m, mm)', '11,574 LPS', 'Kapasitas pelayanan kota metropolitan / regional'],
        ['CFS', 'Cubic feet per second', 'US (ft, in)', '28,317 LPS', 'File .inp standar akademik/konsultan Amerika'],
        ['GPM', 'Gallons per minute (US)', 'US (ft, in)', '0,0631 LPS', 'Katalog pompa pemadam NFPA & proyek impor US'],
        ['MGD', 'Million gallons per day (US)', 'US (ft, in)', '43,813 LPS', 'Perencanaan induk kota besar berstandar US'],
        ['IMGD', 'Imperial MGD (UK)', 'US (ft, in)', '52,617 LPS', 'Model warisan berbasis standar Inggris/Commonwealth'],
        ['AFD', 'Acre-feet per day', 'US (ft, in)', '14,276 LPS', 'Evaluasi pasokan baku skala bendungan/irigasi'],
      ],
    },
  },
  {
    eyebrow: 'DASAR HIDROLIKA 05',
    title: 'Referensi Lengkap 17 Zona UTM Wilayah NKRI (46N–54S)',
    paragraphs: [
      'Indonesia terbentang dari Sabang (95° BT) sampai Merauke (141° BT) dan dilalui khatulistiwa. Supaya jarak meter (Easting/Northing) tetap pas untuk AutoCAD maupun QGIS, wilayah aktif Indopanet dibagi menjadi 17 zona UTM resmi (46N–53N di utara khatulistiwa dan 46S–54S di selatan).',
      'Indopanet menghitung zona UTM sesuai titik node Anda dan memakai panjang metrik UTM. Kalau pindah kota, cukup klik dua tombol Sinkron mandiri di Panel Kanan > Tab Peta untuk menyamakan Sistem Tampilan Koordinat dan Zona UTM Wilayah NKRI.',
    ],
    table: {
      title: 'Daftar 17 Zona UTM Resmi Wilayah Indonesia & Kode EPSG',
      headers: ['Zona', 'Kode EPSG', 'Meridian Tengah', 'Cakupan Wilayah Utama'],
      rows: [
        ['46N', 'EPSG:32646', '93° BT', 'Sabang, Aceh Utara–Barat, Simeulue (LU)'],
        ['47N', 'EPSG:32647', '99° BT', 'Medan, Deli Serdang, Riau Utara, Kep. Riau (LU)'],
        ['48N', 'EPSG:32648', '105° BT', 'Batam, Bintan, Natuna, Kep. Anambas (LU)'],
        ['49N', 'EPSG:32649', '111° BT', 'Kalimantan Barat Utara, Singkawang, Sambas (LU)'],
        ['50N', 'EPSG:32650', '117° BT', 'Kalimantan Utara, Tarakan, Nunukan, Berau Utara (LU)'],
        ['51N', 'EPSG:32651', '123° BT', 'Sulawesi Utara, Manado, Bitung, Gorontalo Utara (LU)'],
        ['52N', 'EPSG:32652', '129° BT', 'Maluku Utara, Ternate, Tidore, Halmahera Utara (LU)'],
        ['53N', 'EPSG:32653', '135° BT', 'Pulau Biak, Raja Ampat Utara (LU)'],
        ['46S', 'EPSG:32746', '93° BT', 'Kep. Simeulue & Perairan Barat Sumatra Bagian Selatan (LS)'],
        ['47S', 'EPSG:32747', '99° BT', 'Padang, Sumbar, Bengkulu, Jambi Barat, Riau Selatan (LS)'],
        ['48S', 'EPSG:32748', '105° BT', 'Palembang, Lampung, Banten, DKI Jakarta, Jawa Barat (LS)'],
        ['49S', 'EPSG:32749', '111° BT', 'Jawa Tengah, DIY, Jawa Timur Barat, Kalteng–Kalbar (LS)'],
        ['50S', 'EPSG:32750', '117° BT', 'Surabaya Timur, Bali, Lombok, Balikpapan, Makassar (LS)'],
        ['51S', 'EPSG:32751', '123° BT', 'NTT, Kupang, Sulawesi Tenggara, Kendari, Palu Selatan (LS)'],
        ['52S', 'EPSG:32752', '129° BT', 'Ambon, Maluku Tengah/Tenggara, Pulau Buru, Seram (LS)'],
        ['53S', 'EPSG:32753', '135° BT', 'Sorong, Manokwari, Nabire, Timika, Papua Barat (LS)'],
        ['54S', 'EPSG:32754', '141° BT', 'Jayapura, Wamena, Merauke, Papua Pegunungan & Selatan (LS)'],
      ],
    },
  },
];

export const PDF_NEW_FEATURES_SECTIONS: PdfSectionBlock[] = [
  {
    eyebrow: 'PEMBARUAN ANTARMUKA TERBARU',
    title: 'Sinkron Mandiri Koordinat & UTM, Mode Gelap Otomatis & Mode Sentuh',
    paragraphs: [
      'Ada enam pembaruan praktis di Indopanet edisi terbaru yang lahir dari masukan pemakaian harian di kantor maupun saat cek lapangan:',
      '1. Tombol Sinkron Mandiri (Koordinat & Zona UTM): Di Panel Kanan > Tab Peta > Proyeksi & Zona UTM, baris "Sistem Tampilan Koordinat" dan "Zona UTM Wilayah NKRI" masing-masing punya tombol Sinkron sendiri. Saat diklik, ikon berputar dan muncul notifikasi konfirmasi. Badge biru neon lama di atasnya sudah dibuang biar panel lebih lega.',
      '2. Posisi Kontrol Play & Waktu EPS 24 Jam: Saat simulasi multi-jam aktif, tombol Play/Pause, pengali kecepatan (1x), tombol mundur/maju jam, dan dropdown 00:00 selalu duduk manis di toolbar atas tepat sebelum tombol AI Agent.',
      '3. Peta Dasar Otomatis dengan Over-Zoom (maxZoom: 24): Di Mode Terang, peta memakai Esri Monochrome yang bersih supaya warna tekanan pipa gampang dibaca. Pindah ke Mode Gelap, peta ikut beralih ke Esri Dark Canvas. Kalau Anda pilih peta lain sendiri (misal Satellite Hybrid), Indopanet tidak akan menimpanya.',
      '4. Layar Pembuka Animasi GIF Resmi: Saat Indopanet baru dibuka, logo animasi tetesan air pipa biru berputar dengan ukuran proporsional sampai mesin EPANET 2.2 WASM siap dipakai.',
      '5. Mode Sentuh Otomatis (Tablet/iPad/HP) + Bilah Multi pilih 15 Detik: Begitu layar disentuh di tablet, iPad, atau ponsel, fitur langsung masuk Mode Sentuh sehingga bisa dipakai penuh tanpa mouse. Tombol lembut "Multi pilih" muncul saat disentuh, tidak menutupi bacaan elevasi DEM, dan menghilang sendiri sesudah 15 detik diam. Balik ke laptop/PC? Mode desktop aktif lagi tanpa perlu atur apa-apa.',
      '6. Paket Analisis, Label & Laporan Terpadu: Tersedia Filter Kondisi (Map Query), label peta interaktif yang bisa digeser ([LABELS]) dan [TAGS] bolak-balik file .inp, Cetak Peta, Panel Bawah 10 tab (termasuk Auto-Size / Saran Ø Otomatis, Calibration Scatter Plot, SCADA Replay, Darurat AI, RAB / BoQ, dan Optimasi Pipa), Laporan Simulasi 5 tab (.rpt, Neraca Air IWA & NRW, DMA & Sensor, Energi Pompa + Penjadwal Pompa, serta Kualitas Air & Reaction Report + Auto-Flushing), Audit Teknis SPAM, Skeletonisasi Jaringan, dan ekspor .dxf/.kml/.kmz/PDF Eksekutif.',
    ],
    tables: [
      {
        title: 'Ringkasan Adaptasi Mode Desktop vs Mode Sentuh',
        headers: ['Fitur / Interaksi', 'Laptop / PC (Mouse)', 'Tablet / iPad / HP (Layar Sentuh)'],
        rows: [
          ['Aktivasi Mode', 'Otomatis saat menggunakan mouse/trackpad', 'Otomatis saat layar menerima sentuhan / perangkat sentuh'],
          ['Multi-pilih Aset', 'Tahan Shift + Klik aset satu per satu', 'Ketuk tombol lembut "Multi pilih" di bilah bawah kanvas'],
          ['Tampilan Bilah Multi pilih', 'Tidak tampil (kanvas 100% bersih)', 'Muncul saat layar disentuh, hilang otomatis setelah 15 detik'],
          ['Sambung Pipa Berantai', 'Tahan Ctrl + Klik node berikutnya', 'Aktifkan opsi rantai dari bilah sentuh saat alat Pipa aktif'],
          ['Buka Menu Konteks Pipa', 'Klik kanan garis pipa di peta', 'Ketuk lama (long press) garis pipa atau lewat Inspector'],
          ['Peta Dasar Terang/Gelap', 'Esri Monochrome <-> Dark Canvas otomatis', 'Esri Monochrome <-> Dark Canvas otomatis (ringan & tajam)'],
        ],
      },
      {
        title: 'Daftar Fitur Baru Terintegrasi (Ditampilkan di Galeri Bagian 02)',
        headers: ['Fitur Baru', 'Lokasi Akses di Layar', 'Fungsi & Keluaran Utama'],
        rows: [
          ['Neraca Air IWA & NRW', 'Laporan Simulasi > Tab Neraca Air', 'Matriks SIV, RW vs NRW komersial/fisik, CARL/UARL, ILI, rugi per zona DMA & CSV'],
          ['Energi Pompa', 'Laporan Simulasi > Tab Energi Pompa', 'Profil daya 24 jam, kWh/m3, utilisasi, efisiensi %, proyeksi biaya bulanan & CSV'],
          ['Kualitas Air & Reaction Report', 'Laporan Simulasi > Tab Kualitas Air', 'Audit sisa klorin (mg/L), porsi peluruhan Bulk/Dinding/Tangki, editor [REACTIONS] & [SOURCES]'],
          ['Layout Cetak Peta (WYSIWYG)', 'Toolbar Atas > Cetak Peta', 'Ukuran A4/A3/A2, kop gambar samping/bawah, graticule UTM, ekspor PNG & PDF 200 DPI'],
          ['RAB / BoQ Estimasi Biaya', 'Panel Bawah > Tab RAB / BoQ', '5 sub-tab, opsi galian/aksesori/PPN, edit harga satuan langsung, ekspor CSV & Excel 9 sheet'],
          ['Kalibrasi Lapangan & SCADA', 'Panel Bawah > Tab Kalibrasi', 'Impor data sensor .csv/.json/.zip, auto-kalibrasi C & demand, scatter plot & RMSE'],
          ['Audit Teknis SPAM & Auto-Sizing', 'Panel Kiri > Tinjauan Jaringan', 'Skor kepatuhan %, ambang batas tekanan/kecepatan/diameter min & saran ukuran pipa otomatis'],
          ['Skeletonisasi Jaringan', 'Panel Kiri > Tinjauan Jaringan', 'Penyederhanaan topologi pipa seri/cabang buntu agar analisis model skala besar lebih ringkas'],
          ['Filter Kondisi & [LABELS]/[TAGS]', 'Panel Kanan > Tab Peta', 'Sorot aset sesuai syarat nilai (Map Query), kelola label peta geser & round-trip file .inp'],
          ['Ekspor PDF Eksekutif & DXF', 'Laporan Simulasi (Baris Bawah)', 'Unduh ringkasan eksekutif PDF siap rapat serta gambar jaringan CAD .dxf dalam satu klik'],
        ],
      },
    ],
  },
];

export const PDF_AI_AGENT_PROMPTS: PdfTableBlock = {
  title: 'Pustaka 18 Contoh Perintah (Prompt) Siap Pakai Indopanet AI Agent',
  headers: ['Kategori', 'Contoh Perintah yang Dapat Langsung Diketik', 'Hasil yang Dikerjakan AI Agent'],
  rows: [
    ['Bangun Jaringan', 'Buatkan jaringan distribusi di Medan dengan 1 reservoir, 4 junction, 5 pipa, dan 6 pelanggan lalu simulasikan', 'Rangkai jaringan ikut jalan bebas silang, 6/6 SR terhubung, run EPANET'],
    ['Bangun Jaringan', 'Buat jaringan gravitasi di Bandung (1 reservoir + 3 junction) lalu simulasikan', 'Pasang R-1 + 3 J di koridor jalan Bandung + vertices + run F5'],
    ['Bangun Jaringan', 'Buat jaringan pompa + PRV di Makassar dengan 1 reservoir, 1 pompa, 1 PRV, 4 junction, dan 8 pelanggan', 'Rangkai sistem pompa-katup multi-zona rapi + SR 100% terhubung'],
    ['Bangun Jaringan', 'Buat jaringan berloop di Yogyakarta dengan 1 reservoir, 5 junction, 6 pipa mengikuti jalan', 'Membentuk jaringan tertutup (loop) andal di jalan nyata Yogyakarta'],
    ['Bangun Jaringan', 'Buatkan sistem tangki mengambang di Semarang dengan 1 reservoir, 1 pompa, 1 tangki, 4 junction', 'Menyiapkan elevasi DEM, pipa transmisi, pompa, dan tangki'],
    ['Audit & Diagnosa', 'Analisis masalah tekanan dan kecepatan di jaringan saya saat ini', 'Membaca node tekanan rendah/negatif & pipa kecepatan > 2,5 m/s'],
    ['Audit & Diagnosa', 'Jalankan Tinjauan Jaringan dan tampilkan label tekanan di peta', 'Memindai 5 audit topologi, Audit Teknis SPAM, & Skeletonisasi + menyalakan label tekanan'],
    ['Audit & Diagnosa', 'Periksa apakah ada titik pelanggan (SR) yang belum terhubung ke pipa', 'Melaporkan status alokasi SR dan solusi jarak/diameter'],
    ['Skenario Demand', 'Buat skenario demand Jam Puncak 1.3x lalu simulasikan', 'Menambah Demand Scenario pengali 1,30 dan menghitung ulang'],
    ['Skenario Demand', 'Bandingkan tekanan saat beban normal 1.0x vs beban malam 0.5x', 'Mengubah pengali demand & merangkum selisih tekanan'],
    ['Visual & Peta', 'Ganti peta dasar ke Citra Satelit dan aktifkan panah aliran', 'Berpindah basemap Satellite & menampilkan animasi arah aliran'],
    ['Visual & Peta', 'Warnai pipa berdasarkan kecepatan dan tampilkan label diameter', 'Mengatur simbologi tautan ke Kecepatan (m/s) + label Diameter'],
    ['Koordinat & DEM', 'Sinkronkan elevasi DEM semua node dan zona UTM wilayah aktif', 'Memanggil auto-DEM + mengunci zona UTM NKRI 46N–54S'],
    ['Panduan Fitur', 'Jelaskan perbedaan DDA dan PDA serta kapan masing-masing dipakai', 'Penjelasan praktis lengkap sesuai kondisi PDAM Indonesia'],
    ['Panduan Fitur', 'Bagaimana cara memakai Editor Vertices agar pipa mengikuti jalan?', 'Panduan klik-demi-klik dari klik kanan sampai Selesai Ubah'],
    ['Panduan Fitur', 'Apa fungsi Profil Ketinggian dan tombol Titik Maks (Air-Lock)?', 'Menjelaskan deteksi bukit & cara belah pipa dengan Pasang Node'],
    ['Panduan Fitur', 'Jelaskan seluruh fitur dan keunggulan Indopanet untuk pemula', 'Rangkuman lengkap 11 modul Indopanet'],
    ['Ekspor & Laporan', 'Bagaimana cara ekspor hasil simulasi ke Excel (.xlsx) dan EPANET (.inp)?', 'Langkah tepat dari Menu Berkas > Ekspor'],
  ],
};

export const PDF_EXERCISES: PdfExercise[] = [
  {
    number: 1,
    level: 'Pemula',
    title: 'Proyek Baru, Pencarian Wilayah BPS, Sinkron DEM & UTM NKRI',
    estimatedMinutes: 15,
    targetFeatures: ['Welcome Modal', 'Menu Berkas', 'Pencarian BPS', 'DEM', 'Sinkron Koordinat & UTM', 'Simpan .idpnet.json'],
    objective: 'Memulai proyek dari nol, berpindah ke lokasi kelurahan nyata di Indonesia, mengaktifkan tampilan koordinat UTM dengan tombol Sinkron mandiri, dan menyimpan berkas proyek lokal.',
    prerequisite: 'Tidak ada (mulai dari Indopanet kosong).',
    inputTable: {
      title: 'Data Input Latihan 01',
      headers: ['Parameter / Kolom', 'Nilai yang Dimasukkan', 'Lokasi Input'],
      rows: [
        ['Nama Proyek', 'Latihan01_SPAM_Dago.idpnet.json', 'Klik judul di Header Atas'],
        ['Pencarian Wilayah', 'Dago (Kota Bandung, Jawa Barat)', 'Kotak "Cari Lokasi / Wilayah"'],
        ['Sistem Tampilan Koordinat', 'UTM Terproyeksi (Meter — Easting/Northing)', 'Panel Kanan > Tab Peta > Proyeksi & UTM'],
        ['Zona UTM Wilayah NKRI', '48S (EPSG:32748)', 'Klik tombol Sinkron di samping dropdown UTM'],
        ['Auto-elevasi DEM', 'Dicentang (Aktif)', 'Panel Kanan > Tab Peta > Elevasi & DEM'],
        ['Peta Dasar (Basemap)', 'Coba Monochrome → Dark Canvas (Mode Gelap)', 'Tombol Tema di Header Atas'],
      ],
    },
    steps: [
      { title: 'Buat proyek kosong', detail: 'Pada layar Welcome Modal, klik "Gambar Jaringan Baru". Ganti nama proyek di header atas menjadi "Latihan01_SPAM_Dago.idpnet.json" lalu tekan Enter.' },
      { title: 'Cari lokasi proyek', detail: 'Klik kotak "Cari Lokasi / Wilayah", ketik "Dago", lalu klik hasil BPS Kelurahan Dago, Coblong, Bandung. Peta langsung melakukan zoom ke wilayah tersebut.' },
      { title: 'Atur & sinkronkan koordinat UTM', detail: 'Buka Panel Kanan > Tab Peta > gulir ke "Proyeksi & Zona UTM". Pilih UTM Terproyeksi lalu klik tombol Sinkron (amati ikon berputar & notifikasi toast). Klik juga Sinkron pada baris "Zona UTM Wilayah NKRI" hingga tampil 48S (EPSG:32748).' },
      { title: 'Uji Mode Gelap otomatis', detail: 'Klik ikon bulan (Mode Gelap) di header kanan atas. Amati peta dasar otomatis beralih dari Monochrome ke Dark Canvas. Kembalikan ke Mode Terang.' },
      { title: 'Simpan proyek lokal', detail: 'Klik Menu Berkas (ikon folder kiri atas) > Simpan. Pastikan file Latihan01_SPAM_Dago.idpnet.json tersimpan di folder Downloads Anda.' },
    ],
    expectedResults: [
      'Judul header menampilkan "Latihan01_SPAM_Dago.idpnet.json".',
      'Status Bar bawah dan HUD kanan bawah menampilkan koordinat UTM 48S dalam satuan meter (Easting/Northing).',
      'Notifikasi toast muncul setiap kali tombol Sinkron ditekan.',
      'Berkas .idpnet.json berhasil terunduh ke perangkat.',
    ],
    evaluationQuestions: [
      { q: 'Mengapa tombol Ctrl+S tidak mengunduh berkas proyek di Indopanet?', a: 'Agar tidak bentrok dengan perintah "Save Page" bawaan browser. Gunakan Menu Berkas > Simpan atau ikon disket.' },
      { q: 'Zona UTM manakah yang digunakan untuk Kota Bandung dan Kota Makassar?', a: 'Bandung memakai UTM 48S (EPSG:32748), sedangkan Makassar memakai UTM 50S (EPSG:32750).' },
    ],
    commonPitfall: 'Jangan lupa mengecek Status Bar untuk memastikan satuan panjang berada pada m (SI) sebelum mulai menggambar.',
  },
  {
    number: 2,
    level: 'Pemula',
    title: 'Menggambar Jaringan Gravitasi Pertama & Editor Simpul (Vertices)',
    estimatedMinutes: 20,
    targetFeatures: ['Alat 1–8', 'Junction', 'Reservoir', 'Pipa', 'Editor Vertices', 'Undo/Redo'],
    objective: 'Menggambar jaringan gravitasi sederhana (1 Reservoir + 4 Junction + 4 Pipa) dan membelokkan jalur pipa mengikuti tikungan jalan menggunakan Editor Simpul (Vertices).',
    prerequisite: 'Melanjutkan proyek dari Latihan 01 (area Dago, Bandung).',
    inputTable: {
      title: 'Data Input Latihan 02',
      headers: ['ID Aset', 'Tipe', 'Atribut Utama', 'Catatan Penempatan'],
      rows: [
        ['R-1', 'Reservoir', 'Total Head = Elevasi tanah + 15 m', 'Letakkan di area jalan lebih tinggi (utara)'],
        ['J-1', 'Junction', 'Demand = 2,0 LPS', '± 150 m di selatan R-1'],
        ['J-2', 'Junction', 'Demand = 2,5 LPS', '± 180 m dari J-1 mengikuti jalan utama'],
        ['J-3', 'Junction', 'Demand = 1,8 LPS', 'Cabang timur dari J-1 (± 150 m)'],
        ['J-4', 'Junction', 'Demand = 1,5 LPS', 'Ujung selatan dari J-2 (± 160 m)'],
        ['P-1 s.d. P-4', 'Pipa', 'PVC Ø150 mm (P-1), Ø100 mm (lainnya), C = 140', 'Ikuti lekukan jalan dengan Add Vertex'],
      ],
    },
    steps: [
      { title: 'Pasang sumber Reservoir [3]', detail: 'Tekan angka 3 pada keyboard lalu klik titik jalan di bagian utara (lebih tinggi). Amati elevasi DEM terisi otomatis.' },
      { title: 'Pasang empat Junction [2]', detail: 'Tekan angka 2, lalu klik 4 lokasi persimpangan jalan untuk membentuk J-1, J-2, J-3, dan J-4.' },
      { title: 'Tarik pipa penghubung [5]', detail: 'Tekan angka 5. Klik R-1 lalu klik J-1 untuk membuat P-1. Lanjutkan R-1/J-1 → J-2, J-1 → J-3, dan J-2 → J-4.' },
      { title: 'Belokkan pipa mengikuti jalan', detail: 'Tekan angka 1 (Pilih). Klik kanan garis P-1 di peta lalu pilih "Simpul Pipa (Vertices)". Klik kanan di tengah ruas P-1 > "Tambah Simpul (Add Vertex)", seret titik kuning tepat ke tengah tikungan jalan, lalu klik "Selesai Ubah".' },
      { title: 'Uji Undo/Redo', detail: 'Geser satu junction secara sengaja, tekan Ctrl+Z untuk membatalkan, lalu Ctrl+Y untuk mengulangi kembali.' },
    ],
    expectedResults: [
      'Total terdapat 5 node (1 Reservoir, 4 Junction) dan 4 pipa terhubung tanpa titik menggantung.',
      'Panjang pipa pada Inspector otomatis diperbarui mengikuti lekukan simpul (vertices) jalan.',
    ],
    evaluationQuestions: [
      { q: 'Apa keuntungan menambah vertices pada pipa dibandingkan menarik garis lurus?', a: 'Panjang pipa menjadi akurat sesuai jarak galian di jalan nyata sehingga perhitungan rugi gesek (headloss) tidak meleset.' },
      { q: 'Alat apa yang harus aktif agar menu klik-kanan "Simpul Pipa (Vertices)" muncul?', a: 'Alat Pilih [1] harus aktif.' },
    ],
    commonPitfall: 'Pastikan ujung pipa benar-benar menempel (snap) pada lingkaran node hingga tersorot agar tidak muncul node yatim.',
  },
  {
    number: 3,
    level: 'Pemula',
    title: 'Mengisi Seluruh Atribut Aset & Simulasi Steady-State (F5)',
    estimatedMinutes: 20,
    targetFeatures: ['Tab Aset Inspector', 'Pengaturan Simulasi', 'F5 Run', 'Simbologi', 'Laporan .rpt'],
    objective: 'Mengisi diameter, material, kekasaran, koefisien rugi minor, serta menjalankan simulasi hidrolika steady-state EPANET 2.2 dan membaca hasilnya.',
    prerequisite: 'Jaringan gravitasi dari Latihan 02.',
    inputTable: {
      title: 'Data Input Latihan 03',
      headers: ['Lokasi Pengaturan', 'Parameter', 'Nilai Input'],
      rows: [
        ['Pengaturan Simulasi > Umum', 'Unit Aliran / Tekanan / Headloss', 'LPS / Meter (m) / Hazen-Williams (H-W)'],
        ['Pengaturan Simulasi > Waktu', 'Mode Analisis Waktu', 'Periode Tetap (0:00)'],
        ['Inspector Pipa P-1', 'Diameter / Material / Kekasaran / Rugi Minor', '150 mm / PVC SNI / 140 / 0,5'],
        ['Inspector Pipa P-2, P-3, P-4', 'Diameter / Material / Status', '100 mm / HDPE / Open'],
        ['Panel Kanan > Tab Peta', 'Warna Node / Rentang / Kelas', 'Tekanan (m) / Jeda Manual / 4 kelas (10–20–60 m)'],
        ['Panel Kanan > Tab Peta', 'Warna Pipa / Panah Aliran', 'Kecepatan (m/s) / Panah aliran dicentang'],
      ],
    },
    steps: [
      { title: 'Atur opsi simulasi dasar', detail: 'Klik ikon Pengaturan Simulasi, pastikan Unit = LPS, Tekanan = m, Headloss = H-W, Durasi = 0:00, lalu klik Simpan Pengaturan.' },
      { title: 'Lengkapi properti pipa', detail: 'Pilih P-1 lewat peta atau Ctrl+K. Di Panel Kanan > Tab Aset isi Diameter 150 mm, Material PVC SNI (C otomatis 140), dan Koefisien rugi minor 0,5. Gunakan Pilih Area [M] untuk mengubah P-2 s.d. P-4 serentak ke Ø100 mm.' },
      { title: 'Jalankan simulasi [F5]', detail: 'Tekan F5 atau klik tombol "Simulasikan". Periksa badge hijau "Simulasi berhasil" di Status Bar bawah.' },
      { title: 'Nyalakan simbologi evaluasi', detail: 'Buka Panel Kanan > Tab Peta. Atur Warna Node = Tekanan (m) dengan metode Jeda Manual batas 10, 20, dan 60 m. Nyalakan Label Node = Tekanan dan centang Panah Aliran pada Tautan.' },
      { title: 'Baca laporan resmi .rpt', detail: 'Klik badge hijau di Status Bar atau ikon Laporan Simulasi. Coba klik salah satu ID aset (misal J-4) di dalam teks .rpt untuk langsung memfokuskan peta ke node tersebut.' },
    ],
    expectedResults: [
      'Simulasi konvergen 100% tanpa error atau peringatan tekanan negatif.',
      'Setiap pipa menampilkan panah aliran bergerak dari R-1 menuju seluruh junction.',
      'Nilai Tekanan, Head, Aliran, Kecepatan, dan Unit Headloss terisi di bagian bawah Tab Aset.',
    ],
    evaluationQuestions: [
      { q: 'Berapa kecepatan ideal pipa distribusi air minum?', a: 'Antara 0,3 hingga 2,5 m/s (paling nyaman 0,6 hingga 1,5 m/s).' },
      { q: 'Jika warna pipa P-2 terlalu merah dengan kecepatan > 3 m/s, tindakan apa yang paling tepat?', a: 'Naikkan diameter pipa P-2 (misal dari 100 mm menjadi 150 mm) lalu tekan F5 kembali.' },
    ],
    commonPitfall: 'Jangan mencampurkan angka kekasaran Darcy-Weisbach (0,0015) ketika rumus aktif masih Hazen-Williams (C = 140).',
  },
  {
    number: 4,
    level: 'Pemula',
    title: 'Profil Ketinggian Pipa, Deteksi Titik Maks (Air-Lock) & Pasang Node',
    estimatedMinutes: 15,
    targetFeatures: ['Klik Kanan Pipa', 'Profil Ketinggian', 'Sinkron DEM', 'Titik Maks', 'Pasang Node'],
    objective: 'Mencari puncak bukit di jalur pipa transmisi, mengecek elevasi ujung pipa, lalu membelah pipa di titik tertinggi untuk calon posisi Air Valve.',
    prerequisite: 'Minimal 1 pipa panjang (> 200 m) pada area berbukit.',
    inputTable: {
      title: 'Data Input Latihan 04',
      headers: ['Aksi / Tombol', 'Target', 'Tujuan Teknis'],
      rows: [
        ['Profil Ketinggian', 'Pipa transmisi utama P-1', 'Melihat kontur tanah sepanjang jalur pipa'],
        ['Sinkron DEM', 'Node awal & akhir P-1', 'Menyelaraskan elevasi dengan DEM aktif'],
        ['Titik Maks', 'Sepanjang kurva elevasi', 'Mencari potensi kantong udara (air-lock)'],
        ['Pasang Node', 'Puncak elevasi tertinggi', 'Membelah P-1 menjadi 2 ruas + Junction baru'],
      ],
    },
    steps: [
      { title: 'Buka Profil Ketinggian', detail: 'Aktifkan alat Pilih [1], klik kanan pipa P-1 lalu pilih "Tampilkan Profil Ketinggian" (atau klik tombol merah di Inspector > Koneksi).' },
      { title: 'Selaraskan DEM dan UTM', detail: 'Klik "Sinkron DEM" dan "Sinkron UTM" di bagian atas jendela profil agar jarak dan elevasi benar-benar selaras.' },
      { title: 'Amati kontur dan cari puncak', detail: 'Arahkan kursor sepanjang kurva untuk membaca tinggi tanah, jarak, dan kemiringan (%). Klik tombol "Titik Maks" untuk mengunci elevasi tertinggi.' },
      { title: 'Pasang junction baru di puncak', detail: 'Klik tombol "Pasang Node" hingga menyala aktif, lalu klik titik puncak pada grafik. Amati P-1 terbelah otomatis menjadi dua pipa terhubung dengan node baru berelevasi DEM tepat di koordinat puncak.' },
      { title: 'Hitung ulang simulasi', detail: 'Tekan F5 untuk memastikan tekanan di puncak bukit tidak jatuh menjadi negatif (rawan vakum / udara terjebak).' },
    ],
    expectedResults: [
      'Satu junction baru tercipta persis pada lokasi elevasi tertinggi pipa.',
      'Dua ruas pipa baru langsung terhubung tanpa error topologi.',
    ],
    evaluationQuestions: [
      { q: 'Apa bahaya utama apabila pipa melewati puncak bukit dengan tekanan negatif?', a: 'Terbentuk kantong udara (air-lock) yang menyumbat aliran dan berisiko menyedot air tanah kotor bila terjadi kebocoran.' },
    ],
    commonPitfall: 'Banyak pemula langsung mengklik grafik tanpa menyalakan tombol mode "Pasang Node" terlebih dahulu.',
  },
  {
    number: 5,
    level: 'Menengah',
    title: 'Simulasi 24 Jam (EPS), Pola Pemakaian & Kontrol Play Toolbar',
    estimatedMinutes: 25,
    targetFeatures: ['Data Operasional > Pola', 'Pengaturan EPS 24:00', 'Play/Waktu Toolbar', 'Grafik Waktu'],
    objective: 'Membuat pola konsumsi air domestik 24 jam, mengaktifkan EPS, dan memutar animasi perubahan tekanan serta aliran jam-ke-jam dari toolbar atas.',
    prerequisite: 'Jaringan gravitasi aktif (Latihan 03).',
    inputTable: {
      title: 'Data Input Pola PAT_RUMAH (24 Jam)',
      headers: ['Rentang Jam', 'Pengali (Multiplier)', 'Penjelasan Kondisi Pemakaian'],
      rows: [
        ['00:00 – 04:00 (#1–#5)', '0,45 · 0,35 · 0,30 · 0,35 · 0,55', 'Pemakaian malam sangat rendah (minimum night flow)'],
        ['05:00 – 09:00 (#6–#10)', '0,95 · 1,35 · 1,45 · 1,25 · 1,05', 'Puncak pagi mandi, masak & aktivitas sekolah/kantor'],
        ['10:00 – 15:00 (#11–#16)', '0,95 · 0,90 · 0,95 · 0,90 · 0,85 · 0,95', 'Beban siang hari relatif stabil sedang'],
        ['16:00 – 20:00 (#17–#21)', '1,20 · 1,40 · 1,30 · 1,15 · 0,95', 'Puncak sore saat warga pulang kerja'],
        ['21:00 – 23:00 (#22–#24)', '0,80 · 0,65 · 0,55', 'Transisi menuju jam istirahat malam'],
      ],
    },
    steps: [
      { title: 'Buat pola 24 jam', detail: 'Buka Toolbar > Data Operasional > tab Pola. Klik "+ Tambah Pattern", beri ID "PAT_RUMAH", kategori "Kebutuhan", lalu isi 24 pengali sesuai tabel di atas.' },
      { title: 'Pasang pola ke Junction', detail: 'Pilih seluruh Junction di peta (gunakan Pilih Area [M]), lalu di Inspector isi Pola Kebutuhan = "PAT_RUMAH".' },
      { title: 'Aktifkan durasi 24:00', detail: 'Buka Pengaturan Simulasi > Waktu. Ubah Mode menjadi "Periode diperpanjang", Total Durasi = 24:00, Langkah Hidrolik = 1:00, Langkah Pola = 1:00, Simpan.' },
      { title: 'Jalankan & putar animasi EPS', detail: 'Tekan F5. Amati kontrol Play, kecepatan (1x), panah jam, dan dropdown 00:00 kini tampil tepat sebelum tombol AI Agent di toolbar atas. Tekan Play untuk menonton perubahan tekanan selama 24 jam.' },
      { title: 'Evaluasi Grafik Waktu', detail: 'Buka Panel Bawah > tab Grafik Waktu, pilih J-4, dan catat pada jam berapa tekanan mencapai titik terendah dan tertinggi.' },
    ],
    expectedResults: [
      'Tekanan terendah terjadi pada puncak pagi (07:00) dan puncak sore (18:00).',
      'Skala warna legenda tetap konsisten bila Skala Rentang di Tab Peta disetel ke "Semua langkah waktu (EPS)".',
    ],
    evaluationQuestions: [
      { q: 'Mengapa tekanan minimum justru muncul pada jam 07:00 bukan jam 02:00?', a: 'Karena pada jam 07:00 pengali debit mencapai 1,45 sehingga debit total dan headloss pipa berada pada titik tertinggi.' },
    ],
    commonPitfall: 'Membuat pola di Data Operasional tetapi lupa menghubungkannya ke Junction atau lupa mengubah durasi dari 0:00 menjadi 24:00.',
  },
  {
    number: 6,
    level: 'Menengah',
    title: 'Pemodelan Pompa (1-Point, 3-Point, Daya Konstan) & Biaya Energi kWh',
    estimatedMinutes: 25,
    targetFeatures: ['Alat Pompa [6]', 'Kurva PUMP', 'Pustaka Pompa', 'Efisiensi & Tarif PLN'],
    objective: 'Memasang pompa pendorong dari reservoir bawah ke jaringan, membandingkan mode kurva 1-titik vs 3-titik vs kurva kustom, dan menghitung biaya listrik harian.',
    prerequisite: 'Buka Demo #05 atau jaringan baru dengan reservoir rendah.',
    inputTable: {
      title: 'Data Input Latihan 06',
      headers: ['Parameter', 'Nilai Input', 'Keterangan'],
      rows: [
        ['Shutoff Head (Q = 0)', '60 m', 'Tinggi dorong maksimum saat katup keluar tertutup'],
        ['Design Flow / Design Head', '35 LPS / 45 m', 'Titik operasi efisiensi puncak (BEP)'],
        ['Max Flow (Q max)', '70 LPS', 'Debit maksimum di kurva pompa'],
        ['Efisiensi Global / Tarif PLN', '75 % / Rp 1.445 / kWh', 'Pengaturan Simulasi > Energi'],
        ['Status Pipa Keluar Pompa', 'CV (Check Valve)', 'Mencegah arus balik saat pompa mati'],
      ],
    },
    steps: [
      { title: 'Pasang pompa [6]', detail: 'Tekan angka 6, klik node isap (R-1) lalu klik node tekan (J-1). Pastikan arah panah dari hulu ke hilir benar.' },
      { title: 'Buat kurva H-Q pompa', detail: 'Buka Data Operasional > tab Kurva > "+ Tambah Kurva", beri nama "CRV_PMP1", tipe PUMP. Isi titik (0, 60), (35, 45), dan (70, 15). Pastikan tidak muncul peringatan kuning monoton.' },
      { title: 'Atur mode pompa & tarif energi', detail: 'Pilih PMP-1 di peta, ubah Mode Kurva Pompa ke "Kurva Kustom" = CRV_PMP1. Buka Pengaturan Simulasi > Energi, isi Efisiensi 75% dan Harga Energi 1445.' },
      { title: 'Simulasikan & baca biaya', detail: 'Tekan F5, buka Laporan Simulasi (.rpt), dan catat total energi harian (kWh) serta estimasi biaya listrik per hari (Rp).' },
      { title: 'Uji perbandingan 1-Point', detail: 'Ganti mode pompa menjadi 1-Point (Flow 35 LPS, Head 45 m), jalankan F5 lagi, dan bandingkan perbedaannya dengan kurva 3-titik.' },
    ],
    expectedResults: [
      'Arah aliran pompa positif dari reservoir menuju jaringan dengan tekanan meningkat tajam tepat setelah pompa.',
      'Laporan .rpt menampilkan pemakaian kWh dan biaya listrik harian yang realistis.',
    ],
    evaluationQuestions: [
      { q: 'Apa syarat matematis kurva pompa (PUMP) agar diterima oleh EPANET 2.2?', a: 'Nilai Flow (X) harus menanjak naik dan nilai Head (Y) harus terus menurun (monoton turun).' },
    ],
    commonPitfall: 'Memasang pompa terbalik (node tekan ke node isap) membuat pompa gagal mendorong air atau menghasilkan tekanan negatif.',
  },
  {
    number: 7,
    level: 'Menengah',
    title: 'Tangki Mengambang, Mixing Model & Kontrol Otomatis Pompa',
    estimatedMinutes: 25,
    targetFeatures: ['Alat Tangki [4]', 'Kurva VOLUME', 'Kontrol Sederhana', 'Aturan (Rules)', 'EPS 24 Jam'],
    objective: 'Merancang siklus pengisian dan pengurasan tangki selama 24 jam menggunakan Kontrol Sederhana (Controls) maupun Aturan Logika (Rules) berdasarkan tinggi air tangki.',
    prerequisite: 'Muat Demo #06 (Pompa + Tangki Kontrol) atau lanjutkan Latihan 06.',
    inputTable: {
      title: 'Data Input Tangki & Kontrol Otomatis',
      headers: ['Komponen', 'Parameter', 'Nilai Input'],
      rows: [
        ['Tangki T-1', 'Diameter / Min / Awal / Maks', '12 m / 0,5 m / 3,0 m / 5,0 m'],
        ['Dapat Meluap (Can Overflow)', 'Tidak dicentang', 'Tangki otomatis menutup saat penuh 5,0 m'],
        ['Mixing Model', 'MIXED (uji juga FIFO & 2COMP)', 'Mempengaruhi simulasi usia air & klorin'],
        ['Kontrol Sederhana #1', 'LINK PMP-01 OPEN IF NODE T-01 BELOW 1.8', 'Pompa hidup otomatis saat air rendah'],
        ['Kontrol Sederhana #2', 'LINK PMP-01 CLOSED IF NODE T-01 ABOVE 4.6', 'Pompa mati otomatis sebelum meluap'],
      ],
    },
    steps: [
      { title: 'Pasang & atur Tangki [4]', detail: 'Tekan angka 4, letakkan T-1 di dataran tinggi. Isi Diameter 12 m, Min 0,5 m, Awal 3,0 m, Maks 5,0 m.' },
      { title: 'Tulis Kontrol Sederhana', detail: 'Buka Data Operasional > tab Kontrol. Tambahkan dua baris kontrol pompa hidup di bawah 1,8 m dan mati di atas 4,6 m.' },
      { title: 'Coba Aturan Berbasis Jam (Rules)', detail: 'Buka tab Aturan. Buat aturan tambahan agar pompa memprioritaskan pengisian saat jam listrik murah (22:00 – 05:00).' },
      { title: 'Simulasikan 24 jam & pantau', detail: 'Jalankan F5 (EPS 24:00). Buka Grafik Waktu untuk T-1 dan PMP-01 sekaligus untuk melihat pola gergaji pengisian–pengurasan.' },
    ],
    expectedResults: [
      'Level air tangki bergerak naik-turun aman di antara 1,8 m hingga 4,6 m tanpa pernah kosong maupun meluap.',
      'Di Laporan .rpt tercantum jam tepat kapan pompa menyala dan berhenti.',
    ],
    evaluationQuestions: [
      { q: 'Kapan sebaiknya menggunakan tab Aturan (Rules) dibanding Kontrol Sederhana?', a: 'Saat kondisi melibatkan lebih dari satu syarat (AND/OR), misalnya jam sistem sekaligus tinggi muka air tangki.' },
    ],
    commonPitfall: 'Level Awal tangki wajib berada di antara Level Minimum dan Level Maksimum (Min ≤ Awal ≤ Maks).',
  },
  {
    number: 8,
    level: 'Menengah',
    title: 'Katup Pengatur Tekanan & Debit (PRV, PSV, FCV, PBV, TCV, GPV)',
    estimatedMinutes: 25,
    targetFeatures: ['Alat Katup [7]', '6 Tipe Valve', 'Multi-Zona Tekanan', 'Profil HGL'],
    objective: 'Mengendalikan tekanan tinggi di zona lembah menggunakan PRV, membatasi debit antar wilayah dengan FCV, dan mengevaluasi penurunan Head melalui Profil HGL.',
    prerequisite: 'Muat Demo #10 (Zona Tekanan PRV) atau jaringan 2 zona beda elevasi > 40 m.',
    inputTable: {
      title: 'Data Input Latihan 08',
      headers: ['Tipe Katup', 'Setting Contoh', 'Status Awal', 'Fungsi yang Diuji'],
      rows: [
        ['PRV', '25 m', 'Active', 'Menjaga tekanan hilir zona lembah tidak lebih dari 25 m'],
        ['PSV', '20 m', 'Active', 'Menahan tekanan hulu agar warga bukit tidak mati air'],
        ['FCV', '12 LPS', 'Active', 'Membatasi suplai maksimum ke zona cabang'],
        ['PBV', '15 m', 'Active', 'Memotong head tetap sebesar 15 m'],
        ['TCV', '8,0 (K rugi)', 'Active', 'Katup yang sengaja dicekik sebagian'],
        ['GPV', 'Kurva HEADLOSS', 'Active', 'Rugi tekan khusus berdasarkan tabel Q vs HL'],
      ],
    },
    steps: [
      { title: 'Pasang PRV di jalur turun bukit', detail: 'Tekan angka 7, pasang PRV-1 di pipa penghubung zona atas ke zona lembah. Pastikan Node Awal di sisi hulu (atas) dan Node Akhir di hilir (lembah).' },
      { title: 'Uji perubahan Setting PRV', detail: 'Isi Setting = 25 m, jalankan F5, catat tekanan zona bawah. Naikkan ke 35 m lalu F5 ulang untuk melihat lonjakan tekanan hilir.' },
      { title: 'Bandingkan dengan Profil HGL', detail: 'Buka Panel Bawah > tab Profil HGL, pilih jalur dari reservoir ke ujung lembah. Amati "anak tangga turun" tajam tepat pada lokasi PRV-1.' },
      { title: 'Uji FCV sebagai pembatas debit', detail: 'Ganti tipe katup ke FCV dengan Setting = 12 LPS, jalankan F5, dan verifikasi debit yang lewat tertahan tepat di 12 LPS.' },
    ],
    expectedResults: [
      'Tekanan hilir PRV terkunci rapi pada angka Setting selama tekanan hulu lebih besar dari Setting.',
      'Profil HGL memperlihatkan penurunan drastis (head drop) di titik PRV.',
    ],
    evaluationQuestions: [
      { q: 'Apa yang terjadi bila arah Node Awal dan Node Akhir pada PRV terbalik?', a: 'PRV bekerja berlawanan arah atau gagal mengatur tekanan sehingga muncul error/warning di laporan .rpt.' },
    ],
    commonPitfall: 'PRV tidak dapat menaikkan tekanan; jika tekanan hulu sudah di bawah Setting, PRV akan terbuka penuh.',
  },
  {
    number: 9,
    level: 'Menengah',
    title: 'Kualitas Air (Klorin mg/L, Usia Air, Jejak) & DDA vs PDA',
    estimatedMinutes: 25,
    targetFeatures: ['Kualitas Air', 'Peluruhan Bulk/Wall', 'DDA vs PDA', 'Emitor', 'Kebocoran FAVAD'],
    objective: 'Melacak sisa klorin bebas di ujung jaringan, mendeteksi titik stagnasi lewat Usia Air, serta membandingkan hasil debit aktual DDA vs PDA saat tekanan drop.',
    prerequisite: 'Muat Demo #13 (Peluruhan Klorin) atau Demo #14 (Usia Air Tangki).',
    inputTable: {
      title: 'Data Input Latihan 09',
      headers: ['Pengaturan', 'Skenario Klorin', 'Skenario Usia Air', 'Skenario Krisis PDA'],
      rows: [
        ['Total Durasi EPS', '48:00 jam', '72:00 jam', '24:00 jam'],
        ['Langkah Kualitas', '0:05 (5 menit)', '0:05 (5 menit)', '—'],
        ['Analisis Kualitas', 'Kimia (Chlorine, mg/L)', 'Usia air (AGE)', 'Tidak ada'],
        ['Bulk / Wall Coeff', '-0,5 /hari · -0,2 m/hari', '—', '—'],
        ['Kualitas Awal Sumber', '1,0 mg/L di R-1', '0 jam di R-1', '—'],
        ['Model Kebutuhan', 'DDA', 'DDA', 'PDA (Min 0 m, Req 15 m, Exp 0,5)'],
      ],
    },
    steps: [
      { title: 'Jalankan simulasi sisa klorin', detail: 'Di Pengaturan Simulasi > Kualitas Air, pilih Kimia "Chlorine" (mg/L), Koefisien bulk -0,5, dinding -0,2, dan Total Durasi 48:00. Isi Kualitas Awal sumber R-1 = 1,0 mg/L, tekan F5.' },
      { title: 'Visualisasikan di peta', detail: 'Di Tab Peta, warnai node berdasarkan "Kualitas". Periksa apakah node terjauh masih menyimpan klorin ≥ 0,2 mg/L.' },
      { title: 'Uji Usia Air (Stagnasi)', detail: 'Ganti Analisis Kualitas ke "Usia air" (durasi 72:00) lalu F5. Amati pipa buntu (dead-end) menunjukkan angka jam tertinggi.' },
      { title: 'Bandingkan DDA vs PDA', detail: 'Turunkan Head reservoir 15 m agar muncul tekanan rendah. Jalankan F5 mode DDA, catat demand keluar. Ubah ke PDA (Min 0 m, Req 15 m), jalankan F5 lagi, dan bandingkan Demand Aktual yang berkurang realistis.' },
    ],
    expectedResults: [
      'Konsentrasi klorin meluruh bertahap dari 1,0 mg/L di sumber menjadi lebih rendah di node ujung.',
      'Mode PDA menghasilkan tekanan non-negatif dan debit aktual yang berkurang sesuai ketersediaan head.',
    ],
    evaluationQuestions: [
      { q: 'Mengapa koefisien reaksi klorin diberi tanda negatif (-0,5)?', a: 'Tanda negatif menandakan peluruhan (pengurangan konsentrasi seiring waktu), sedangkan positif menandakan pertumbuhan.' },
    ],
    commonPitfall: 'Membiarkan durasi di 0:00 saat menjalankan Kualitas Air membuat seluruh nilai kualitas bernilai 0.',
  },
  {
    number: 10,
    level: 'Menengah',
    title: 'Titik Pelanggan (SR), Rekening m³/bulan, Alokasi & Zona DMA',
    estimatedMinutes: 25,
    targetFeatures: ['Alat Pelanggan [8]', 'Impor CSV SR', 'Konversi m³/bln', 'Alokasi Pipa', 'Impor Zona DMA'],
    objective: 'Memasukkan data sambungan rumah (SR) dari tagihan bulanan PDAM, mengonversinya otomatis ke debit LPS, mengalokasikan beban SR ke pipa distribusi, dan mengelompokkan blok DMA.',
    prerequisite: 'Jaringan distribusi aktif (minimal 4 pipa distribusi).',
    inputTable: {
      title: 'Contoh Struktur CSV Titik Pelanggan PDAM',
      headers: ['ID_SR', 'NAMA', 'LAT', 'LNG', 'PAKAI_M3', 'ZONA', 'TARIF'],
      rows: [
        ['SR-001', 'Pelanggan Melati 01', '-6,8851', '107,6132', '18', 'DMA-A', 'R1'],
        ['SR-002', 'Pelanggan Melati 02', '-6,8854', '107,6135', '22', 'DMA-A', 'R2'],
        ['SR-003', 'Toko Mawar 01', '-6,8859', '107,6140', '45', 'DMA-B', 'NIAGA'],
      ],
    },
    steps: [
      { title: 'Tambah SR manual [8] & impor CSV', detail: 'Coba tekan angka 8 lalu klik dekat pipa distribusi untuk menambah SR manual. Lalu buka Menu Berkas > Impor > Titik Pelanggan untuk mengunggah berkas CSV/GeoJSON/SHP.' },
      { title: 'Petakan kolom & konversi m³/bulan', detail: 'Pada Langkah 2 petakan kolom ID/Nama/Lat/Lng/Demand/Zona/Tarif. Pada Langkah 3 pilih satuan "m³/bulan (Rekening Air PDAM)", 30 hari/bulan, dan centang langsung buka Alokasi.' },
      { title: 'Jalankan Alokasi beraturan', detail: 'Tetapkan Aturan #1: Maks Diameter = 200 mm, Maks Jarak = 50 m (menghindari SR menempel ke pipa transmisi induk). Klik pratinjau Dry Run lalu klik "Jalankan Alokasi".' },
      { title: 'Cek hasil di Tabel Data & Skenario Demand', detail: 'Buka Panel Bawah > Tabel Data > sub-tab Pelanggan > tombol "Kolom SR". Klik "Semua kebutuhan" di Status Bar untuk memastikan beban SR ikut dihitung saat menekan F5.' },
    ],
    expectedResults: [
      'Garis putus-putus menghubungkan setiap titik pelanggan (SR) ke pipa distribusi terdekat lengkap dengan titik tap.',
      'Beban demand otomatis ditambahkan ke node ujung pipa yang teralokasi.',
    ],
    evaluationQuestions: [
      { q: 'Berapa kira-kira debit LPS dari satu pelanggan berpemakaian 18 m³/bulan (30 hari)?', a: '18.000 liter / (30 × 86.400 detik) = 0,00694 LPS (≈ 600 liter/hari).' },
    ],
    commonPitfall: 'Bila Maks Jarak terlalu kecil (misal 5 m), rumah di tepi gang tidak akan terjangkau pipa distribusi.',
  },
  {
    number: 11,
    level: 'Lanjutan',
    title: 'Audit Tinjauan Jaringan, Fire Flow, Valve Criticality, Kalibrasi & Skenario',
    estimatedMinutes: 35,
    targetFeatures: ['Tinjauan Jaringan', 'Koleksi', 'Fire Flow', 'Valve Criticality', 'Kalibrasi RMSE', 'Skenario Compare'],
    objective: 'Mengerjakan audit jaringan layaknya tim teknis PDAM: merapikan cacat topologi, menguji hidran kebakaran, mengecek dampak tutup pipa, kalibrasi manometer, dan membandingkan skenario desain A vs B.',
    prerequisite: 'Muat Demo #15 (SPAM Terpadu Multi-Zona) dan jalankan F5.',
    inputTable: {
      title: 'Parameter Uji Evaluasi Teknik Lanjutan',
      headers: ['Modul Analisis', 'Input yang Diisi', 'Target Evaluasi'],
      rows: [
        ['Tinjauan Jaringan', 'Toleransi kedekatan = 5 m', '0 aset terisolasi, 0 pipa bersilangan tanpa node'],
        ['Fire Flow', 'Debit Target = 15 LPS, Tekanan Min = 10 m', 'Identifikasi hidran LULUS vs GAGAL'],
        ['Valve Criticality', 'Mode Isolasi per pipa / segmen', 'Ranking pipa paling kritis (SR terdampak terbanyak)'],
        ['Kalibrasi Lapangan', 'Ukur J-05 = 30,5 m (jam 00:00)', 'Cek selisih (Residual) & skor RMSE'],
        ['Skenario Cabang', 'Utama (Base) vs "Opsi_Ø200"', 'Bandingkan Δ Tekanan & Δ Kecepatan'],
      ],
    },
    steps: [
      { title: 'Bersihkan topologi di Tinjauan Jaringan', detail: 'Buka Panel Kiri > ikon pertama (Tinjauan Jaringan), isi Toleransi = 5 m, klik "Periksa". Pastikan kelima kategori bersih (0 masalah).' },
      { title: 'Simpan blok ke Koleksi', detail: 'Blok pipa Zona Bawah memakai Pilih Area [M], buka Panel Kiri > Koleksi > "+ Simpan Pilihan sebagai Koleksi" dengan nama "Blok_Zona_Bawah".' },
      { title: 'Uji Fire Flow & Valve Criticality', detail: 'Buka Panel Bawah > tab Fire Flow > isi 15 LPS & 10 m > Jalankan. Pindah ke tab Valve Criticality lalu jalankan pemindaian dampak isolasi.' },
      { title: 'Uji Kalibrasi manometer lapangan', detail: 'Buka tab Kalibrasi, masukkan titik ukur J-05 tekanan 30,5 m. Perhatikan nilai Residual, Mean Error, dan RMSE otomatis.' },
      { title: 'Bandingkan dua Skenario desain', detail: 'Buka tab Skenario > "Aktifkan skenario", buat cabang baru "Opsi_Ø200", perbesar diameter pipa utama menjadi 200 mm, tekan F5, lalu klik "Bandingkan" terhadap Base.' },
    ],
    expectedResults: [
      'Laporan perbandingan menampilkan selisih Δ Tekanan positif di zona ujung akibat pembesaran pipa utama.',
      'Anda mengetahui ruas pipa paling kritis yang wajib dilengkapi katup isolasi cadangan.',
    ],
    evaluationQuestions: [
      { q: 'Apa arti skor RMSE yang kecil pada tab Kalibrasi?', a: 'Artinya hasil simulasi model sudah sangat mendekati hasil bacaan manometer/flowmeter nyata di lapangan.' },
    ],
    commonPitfall: 'Selalu klik "Aktifkan skenario" sebelum mengedit cabang alternatif agar desain Utama (Base) tidak ikut berubah.',
  },
  {
    number: 12,
    level: 'Lanjutan',
    title: 'GIS Model Builder, Georeferensi .INP, Skrip JS & Indopanet AI Agent',
    estimatedMinutes: 35,
    targetFeatures: ['GIS Model Builder 4 Langkah', 'Georeferensi .INP', 'Skrip JS & NL Assistant', 'AI Agent', 'Ekspor Excel/GeoJSON/INP'],
    objective: 'Mengotomasi pembangunan model dari data GIS/CAD, menyelaraskan koordinat file .inp lawas, menjalankan skrip audit otomatis, memanfaatkan Indopanet AI Agent merangkai jaringan ikut jalan bebas silang, dan mengekspor laporan akhir lengkap.',
    prerequisite: 'Koneksi internet aktif untuk pengujian AI Agent & peta satelit (opsional).',
    inputTable: {
      title: 'Daftar Aksi Otomasi & Ekspor Akhir',
      headers: ['Fitur', 'Input / Perintah Contoh', 'Output yang Dihasilkan'],
      rows: [
        ['GIS Model Builder', 'Unggah GeoJSON/SHP/ZIP/DXF + DEM', 'Topologi pipa & node siap simulasi'],
        ['Georeferensi .INP', 'Konversi UTM 48S atau 1-Titik Jangkar', 'Koordinat model tepat di peta Indonesia'],
        ['Asisten Skrip NL', '"cari pipa kecepatan > 1.5 m/s"', 'Kode JS + Tabel hasil + tombol Ekspor CSV'],
        ['AI Agent', '"Buat jaringan di Surabaya: 1 R, 5 J, 6 SR"', 'Jaringan ikut jalan bebas silang + SR 100%'],
        ['Ekspor Akhir', 'Menu Berkas > Ekspor', '.idpnet.json · .inp · .xlsx · .geojson · .rpt'],
      ],
    },
    steps: [
      { title: 'Uji Skrip Otomasi JS', detail: 'Buka Panel Kiri > ikon ketiga (Skrip). Ketik "cari pipa kecepatan > 1.0 m/s" di Asisten Bahasa Natural lalu klik "Buat", atau pilih salah satu dari 17 Contoh Skrip lalu klik "Jalankan". Periksa hasilnya di Panel Bawah > Output Skrip.' },
      { title: 'Uji Pembangunan Model GIS', detail: 'Buka Menu Berkas > Impor > Pembangunan model (GIS). Pelajari 4 tahapnya: Pengaturan → Sumber data → Lapisan & Filter → Pemetaan Atribut & DEM.' },
      { title: 'Uji Indopanet AI Agent', detail: 'Buka AI Agent di toolbar atas (perhatikan 100 tips Maskot yang berganti tiap 10 detik). Ketik: "Buatkan jaringan distribusi di Medan dengan 1 reservoir, 4 junction, 5 pipa, dan 6 pelanggan lalu simulasikan".' },
      { title: 'Beri umpan balik & cek Tinjauan Jaringan', detail: 'Klik jempol bawah pada salah satu jawaban penjelasan jika ingin melihat AI Agent mengobservasi ulang fitur Indopanet dan menyajikan alternatif jawaban. Periksa Tinjauan Jaringan untuk memverifikasi 0 error.' },
      { title: 'Ekspor paket laporan lengkap', detail: 'Buka Menu Berkas > Ekspor dan unduh Workbook Excel (.xlsx), EPANET (.inp), Data Aset GeoJSON, serta simpan master proyek (.idpnet.json).' },
    ],
    expectedResults: [
      'Jaringan buatan AI Agent tersusun rapi mengikuti jalan nyata tanpa tumpang tindih dan seluruh titik SR terhubung.',
      'Berkas Excel (.xlsx), EPANET (.inp), dan GeoJSON siap dipakai untuk laporan teknis dan QGIS.',
    ],
    evaluationQuestions: [
      { q: 'Format berkas apa yang sebaiknya dipakai sebagai arsip utama proyek Indopanet?', a: 'Format .idpnet.json karena menyimpan utuh jaringan, elevasi, tema warna, titik SR, zona DMA, dan semua skenario.' },
    ],
    commonPitfall: 'Saat mengimpor Shapefile, selalu sertakan file pendamping (.shp + .dbf + .prj) atau kompres ke dalam satu berkas .zip.',
  },
];

export const PDF_QC_CHECKLIST: PdfTableBlock = {
  title: 'Checklist QC 25 Poin Sebelum Penyerahan Model SPAM/PDAM',
  headers: ['No', 'Kategori', 'Poin Pemeriksaan Kualitas Model', 'Status'],
  rows: [
    ['01', 'Proyek', 'Nama berkas proyek rapi dengan ekstensi .idpnet.json', '[  ]'],
    ['02', 'Proyek', 'Salinan cadangan .inp dan .xlsx telah diekspor', '[  ]'],
    ['03', 'Satuan', 'Unit aliran (LPS/CMH/GPM) sesuai dokumen perencanaan', '[  ]'],
    ['04', 'Satuan', 'Unit tekanan (m/kPa/psi) konsisten pada seluruh laporan', '[  ]'],
    ['05', 'Rumus', 'Rumus headloss (H-W/D-W/C-M) selaras dengan nilai kekasaran', '[  ]'],
    ['06', 'Koordinat', 'Sistem koordinat & Zona UTM NKRI (46N–54S) sudah disinkronkan', '[  ]'],
    ['07', 'Topologi', 'Tinjauan Jaringan: 0 Aset Terisolasi (node yatim)', '[  ]'],
    ['08', 'Topologi', 'Tinjauan Jaringan: 0 Cek Kedekatan bermasalah (< 3–5 m)', '[  ]'],
    ['09', 'Topologi', 'Tinjauan Jaringan: 0 Pipa Bersilangan tanpa simpul hubung', '[  ]'],
    ['10', 'Topologi', 'Seluruh pulau jaringan tersambung ke Reservoir/Sumber aktif', '[  ]'],
    ['11', 'Elevasi', 'Seluruh node telah disinkronkan ke DEM / survei topografi', '[  ]'],
    ['12', 'Geometri', 'Belokan pipa utama memakai vertices mengikuti koridor jalan', '[  ]'],
    ['13', 'Pipa', 'Tidak ada pipa berdiameter 0 mm atau panjang 0 m', '[  ]'],
    ['14', 'Pipa', 'Pipa keluar pompa dilengkapi Check Valve (CV) atau katup searah', '[  ]'],
    ['15', 'Demand', 'Total beban kebutuhan air sesuai neraca air / data billing SR', '[  ]'],
    ['16', 'Pelanggan', 'Seluruh titik SR teralokasi ke pipa distribusi (bukan pipa induk)', '[  ]'],
    ['17', 'EPS', 'Pola pemakaian 24 jam (Pattern) terpasang pada seluruh junction', '[  ]'],
    ['18', 'Tangki', 'Level Awal berada di antara Level Min dan Level Maks', '[  ]'],
    ['19', 'Pompa', 'Kurva pompa H-Q valid dan menurun monoton (tanpa peringatan)', '[  ]'],
    ['20', 'Katup', 'Arah node awal → akhir PRV/PSV/FCV benar dan tidak terbalik', '[  ]'],
    ['21', 'Simulasi', 'EPANET 2.2 konvergen penuh di seluruh langkah waktu (0 error)', '[  ]'],
    ['22', 'Kinerja', 'Tidak ada tekanan negatif pada jam puncak pemakaian', '[  ]'],
    ['23', 'Kinerja', 'Tekanan distribusi berada di rentang aman 10–60 m (atau ber-PRV)', '[  ]'],
    ['24', 'Kinerja', 'Kecepatan pipa wajar (0,3–2,5 m/s) dan bebas air-lock', '[  ]'],
    ['25', 'Kalibrasi', 'Perbandingan model vs bacaan manometer/flowmeter lapangan terdokumentasi', '[  ]'],
  ],
};

export const PDF_ERROR_CODES: PdfTableBlock = {
  title: 'Referensi Kode Error & Peringatan Resmi EPANET 2.2 (.rpt)',
  headers: ['Kode', 'Pesan Umum', 'Penyebab Utama', 'Solusi Cepat di Indopanet'],
  rows: [
    ['Error 110', 'Cannot solve network hydraulic equations', 'Jaringan terputus dari sumber atau semua pipa ke sumber tertutup', 'Jalankan Tinjauan Jaringan > Telusuri Konektivitas'],
    ['Error 200', 'One or more errors in input file', 'Ada data kosong, ID ganda, atau nilai di luar batas fisik', 'Klik baris ID merah di Laporan .rpt lalu perbaiki'],
    ['Error 211', 'Illegal link property', 'Diameter pipa ≤ 0, panjang ≤ 0, atau kekasaran ≤ 0', 'Gunakan Validasi Atribut di Tinjauan Jaringan'],
    ['Error 212', 'Reference to undefined node', 'Pipa menunjuk ke ID node yang sudah terhapus', 'Hapus & gambar ulang pipa atau jalankan Undo'],
    ['Error 223', 'Not enough nodes in network', 'Jumlah node terlalu sedikit (< 2 node) untuk disimulasikan', 'Tambahkan minimal 1 Reservoir dan 1 Junction'],
    ['Error 224', 'No tanks or reservoirs in network', 'Seluruh node bertipe Junction tanpa sumber air', 'Ubah/tambah minimal 1 Reservoir [3]'],
    ['Error 225', 'Invalid lower/upper levels for tank', 'Level Min ≥ Level Maks atau Level Awal di luar batas', 'Perbaiki nilai Min ≤ Awal ≤ Maks di Inspector Tangki'],
    ['Error 226', 'No head curve supplied for pump', 'Pompa memakai Kurva Kustom tanpa ID kurva valid', 'Buat kurva PUMP di Data Operasional > Kurva'],
    ['Error 227', 'Invalid head curve for pump', 'Urutan Flow (X) tidak naik atau Head (Y) malah naik', 'Urutkan ulang titik agar Y turun saat X naik'],
    ['Error 233', 'Unconnected node', 'Terdapat node yang tidak terhubung ke pipa mana pun', 'Sambungkan dengan Pipa [5] atau hapus node yatim'],
    ['Warning 01', 'Negative pressures at node', 'Elevasi terlalu tinggi, head kurang, atau pipa kekecilan', 'Cek elevasi DEM, naikkan head pompa / diameter pipa'],
    ['Warning 02', 'System unbalanced', 'Iterasi PRV/PSV berosilasi atau akurasi terlalu ketat', 'Naikkan Trials maks (100–200) atau cek arah katup'],
    ['Warning 03', 'Pump cannot deliver head', 'Head sistem melebihi Shutoff Head pompa', 'Pilih pompa ber-head lebih besar atau tambah seri'],
    ['Warning 04', 'PRV cannot deliver pressure', 'Tekanan hulu lebih rendah dari Setting PRV', 'Wajar bila sumber lemah; evaluasi ulang nilai Setting'],
  ],
};

export const PDF_GLOSSARY: PdfGlossaryEntry[] = [
  { term: 'Air-Lock', category: 'Hidrolika', definition: 'Kantong udara yang terjebak di puncak bukit pipa sehingga menyumbat aliran air; dicegah dengan memasang Air Valve di Titik Maks.' },
  { term: 'Auto-DEM', category: 'GIS', definition: 'Fitur pengambilan elevasi tanah otomatis setiap kali node baru diletakkan di peta.' },
  { term: 'Basemap', category: 'GIS', definition: 'Peta latar belakang kanvas seperti Monochrome, Dark Canvas, OpenStreetMap, Satellite, Topography, atau CAD Blank Grid.' },
  { term: 'BEP (Best Efficiency Point)', category: 'Pompa', definition: 'Titik operasi debit dan head di mana motor-pompa bekerja paling hemat energi.' },
  { term: 'BPS (Wilayah)', category: 'Indonesia', definition: 'Database kode dan koordinat kelurahan/desa/kecamatan Indonesia dari Badan Pusat Statistik yang tertanam di kotak pencarian.' },
  { term: 'Check Valve (CV)', category: 'Pipa', definition: 'Katup satu arah yang mencegah air mengalir balik ke pompa atau sumber.' },
  { term: 'Chezy-Manning (C-M)', category: 'Hidrolika', definition: 'Rumus kehilangan tekanan dengan koefisien kekasaran n (semakin kecil semakin licin).' },
  { term: 'Curve (Kurva)', category: 'EPANET', definition: 'Tabel pasangan titik X-Y untuk karakteristik pompa (PUMP), efisiensi, volume tangki, atau headloss katup GPV.' },
  { term: 'Darcy-Weisbach (D-W)', category: 'Hidrolika', definition: 'Rumus gesekan pipa fisika universal memakai kekasaran absolut ε (mm) dan faktor gesekan f.' },
  { term: 'DDA (Demand-Driven)', category: 'Solver', definition: 'Mode analisis yang memaksa 100% permintaan debit keluar meski tekanan pipa jatuh negatif.' },
  { term: 'Dead-End', category: 'Jaringan', definition: 'Pipa buntu ujung jaringan tanpa koneksi loop; rentan air mengendap dan usia air tinggi.' },
  { term: 'DEM / DEMNAS', category: 'GIS', definition: 'Digital Elevation Model, data raster ketinggian permukaan tanah (resolusi 30 m daring/luring atau unggahan lokal).' },
  { term: 'Demand (Kebutuhan)', category: 'Hidrolika', definition: 'Jumlah air yang diambil pelanggan pada satu junction dalam satuan aktif (misal LPS).' },
  { term: 'Demand Scenario', category: 'Skenario', definition: 'Pengaturan variasi kebutuhan air (Base/All/Custom) lengkap dengan pengali per kategori.' },
  { term: 'DMA (District Metered Area)', category: 'PDAM', definition: 'Blok zona distribusi terisolasi dengan meter induk untuk pengendalian tekanan dan penurunan kebocoran (NRW).' },
  { term: 'Easting / Northing', category: 'Proyeksi', definition: 'Koordinat datar (meter) ke arah timur dan utara pada sistem proyeksi UTM.' },
  { term: 'Elevation (Elevasi)', category: 'Hidrolika', definition: 'Tinggi permukaan tanah di atas permukaan laut rata-rata (meter atau feet).' },
  { term: 'Emitter', category: 'Hidrolika', definition: 'Pemodelan bukaan/hidran/kebocoran titik dengan rumus Q = K × P^eksponen.' },
  { term: 'EPANET 2.2', category: 'Mesin', definition: 'Standar internasional solver hidrolika & kualitas air dari US EPA yang dijalankan via WebAssembly di Indopanet.' },
  { term: 'EPS (Extended Period)', category: 'Simulasi', definition: 'Simulasi dinamis multi-jam (misal 24 jam) yang memantau fluktuasi debit, pompa, tangki, dan kualitas air.' },
  { term: 'EPSG Code', category: 'Proyeksi', definition: 'Kode numerik resmi sistem referensi koordinat (contoh: EPSG:4326 WGS84, EPSG:32748 UTM 48S).' },
  { term: 'FAVAD', category: 'Kebocoran', definition: 'Fixed and Variable Area Discharges — metode pemodelan kebocoran pipa fisik berbasis tekanan.' },
  { term: 'FCV (Flow Control Valve)', category: 'Katup', definition: 'Katup pembatas debit aliran maksimum sesuai nilai Setting.' },
  { term: 'FIFO / LIFO', category: 'Tangki', definition: 'Model pencampuran air tangki: First-In First-Out (bersekat) atau Last-In First-Out (satu pipa masuk-keluar).' },
  { term: 'Fire Flow', category: 'Analisis', definition: 'Uji ketersediaan debit kebakaran di setiap simpul sambil menjaga tekanan sisa minimum jaringan.' },
  { term: 'Flow Arrow', category: 'Visual', definition: 'Panah bergerak di sepanjang pipa yang menunjukkan arah aliran air hasil simulasi.' },
  { term: 'GeoJSON', category: 'GIS', definition: 'Format berkas spasial berbasis JSON yang mudah dipertukarkan antara Indopanet, QGIS, dan ArcGIS.' },
  { term: 'Georeferensi', category: 'GIS', definition: 'Proses menggeser/memutar/mengonversi koordinat lokal atau UTM file .inp agar tepat di atas peta WGS84.' },
  { term: 'GPV', category: 'Katup', definition: 'General Purpose Valve — katup yang memakai kurva Headloss khusus.' },
  { term: 'Hazen-Williams (H-W)', category: 'Hidrolika', definition: 'Rumus gesekan pipa air bersih paling umum dengan koefisien C (100–150).' },
  { term: 'Headloss', category: 'Hidrolika', definition: 'Kehilangan energi/tekanan air akibat gesekan dinding pipa maupun belokan/katup (rugi minor).' },
  { term: 'HGL (Hydraulic Grade Line)', category: 'Hidrolika', definition: 'Garis tinggi energi tekanan + elevasi sepanjang jalur pipa; jika turun di bawah tanah berarti tekanan minus.' },
  { term: 'Hydraulic Head', category: 'Hidrolika', definition: 'Total energi tinggi air (Elevasi + Tekanan) pada sebuah node.' },
  { term: '.idpnet.json', category: 'Berkas', definition: 'Format proyek asli Indopanet yang menyimpan seluruh jaringan, DEM, tema, SR, zona, dan skenario.' },
  { term: '.inp', category: 'Berkas', definition: 'Format berkas teks standar resmi EPANET 2.2 untuk pertukaran antar aplikasi hidrolika.' },
  { term: 'Jenks (Natural Breaks)', category: 'Simbologi', definition: 'Metode klasifikasi warna peta yang mengelompokkan data berdasarkan celah alami.' },
  { term: 'Junction', category: 'Aset', definition: 'Simpul titik pertemuan pipa sekaligus tempat pembebanan kebutuhan air (demand).' },
  { term: 'Kalibrasi (RMSE)', category: 'Evaluasi', definition: 'Root Mean Square Error — ukuran rata-rata selisih antara tekanan simulasi vs manometer lapangan.' },
  { term: 'Koleksi (Selection Set)', category: 'Alat', definition: 'Grup aset tersimpan di Panel Kiri agar mudah diseleksi ulang dalam satu klik.' },
  { term: 'Loop (Jaringan Tertutup)', category: 'Jaringan', definition: 'Rangkaian pipa melingkar yang menyuplai node dari dua arah sehingga lebih andal saat ada perbaikan.' },
  { term: 'NRW (Non-Revenue Water)', category: 'PDAM', definition: 'Air tak berekening akibat kebocoran fisik maupun kehilangan komersial.' },
  { term: 'Pattern (Pola)', category: 'EPANET', definition: 'Deretan angka pengali jam-jaman (umumnya 24 langkah) untuk memodelkan fluktuasi konsumsi atau tarif PLN.' },
  { term: 'PBV', category: 'Katup', definition: 'Pressure Breaker Valve — memaksa penurunan tekanan tetap sebesar nilai Setting.' },
  { term: 'PDA (Pressure-Driven)', category: 'Solver', definition: 'Mode analisis realistis di mana debit keluar menyesuaikan besarnya tekanan yang tersedia.' },
  { term: 'PRV', category: 'Katup', definition: 'Pressure Reducing Valve — menurunkan dan membatasi tekanan hilir agar tidak melebihi Setting.' },
  { term: 'PSV', category: 'Katup', definition: 'Pressure Sustaining Valve — menjaga tekanan hulu agar tidak jatuh di bawah Setting.' },
  { term: 'PWA (Progressive Web App)', category: 'Aplikasi', definition: 'Aplikasi web yang bisa diinstal ke layar perangkat dan bekerja penuh secara luring (offline).' },
  { term: 'Reservoir', category: 'Aset', definition: 'Sumber air tak terbatas dengan tinggi muka air tetap (Total Head), misalnya IPA, danau, atau mata air.' },
  { term: 'Residual', category: 'Kalibrasi', definition: 'Selisih antara angka hasil ukur lapangan dan angka hasil simulasi pada node/pipa yang sama.' },
  { term: '.rpt', category: 'Laporan', definition: 'Berkas laporan diagnostik teks resmi keluaran EPANET 2.2.' },
  { term: 'Rule-Based Control', category: 'Otomasi', definition: 'Aturan multi-kondisi (IF/AND/OR/THEN) untuk mengatur status pompa atau katup saat simulasi EPS.' },
  { term: 'Shapefile (.shp)', category: 'GIS', definition: 'Format vektor GIS klasik (harus disertakan .dbf dan .prj atau dalam berkas .zip).' },
  { term: 'Shutoff Head', category: 'Pompa', definition: 'Tinggi tekanan maksimum yang dihasilkan pompa pada saat debit aliran nol (Q = 0).' },
  { term: 'SR (Sambungan Rumah)', category: 'PDAM', definition: 'Titik pelanggan individu yang terhubung ke pipa distribusi dengan garis tap dan beban rekening air.' },
  { term: 'Tank (Tangki)', category: 'Aset', definition: 'Wadah penampung berkapasitas terbatas yang muka airnya berubah naik-turun selama simulasi EPS.' },
  { term: 'TCV', category: 'Katup', definition: 'Throttle Control Valve — katup yang dicekik sebagian menggunakan koefisien rugi minor K.' },
  { term: 'TimeScrubber', category: 'Visual', definition: 'Kontrol Play/Pause, kecepatan (1x), dan pemilih jam simulasi EPS 24 jam di toolbar atas sebelum AI Agent.' },
  { term: 'Touch Mode', category: 'UI', definition: 'Mode layar sentuh otomatis untuk tablet/iPad/HP lengkap dengan bilah Multi pilih yang hilang setelah 15 detik.' },
  { term: 'UTM', category: 'Proyeksi', definition: 'Universal Transverse Mercator — proyeksi metrik global; Indonesia memakai 17 zona aktif (46N–54S).' },
  { term: 'Valve Criticality', category: 'Analisis', definition: 'Analisis dampak penutupan isolasi masing-masing ruas pipa terhadap jumlah SR/debit yang terputus.' },
  { term: 'Vertex (Simpul Pipa)', category: 'Geometri', definition: 'Titik belok perantara pada garis pipa agar jalur pipa presisi mengikuti tikungan jalan.' },
  { term: 'Water Age', category: 'Kualitas', definition: 'Lamanya waktu rata-rata air berada dalam jaringan sejak keluar dari sumber hingga sampai ke pelanggan.' },
  { term: 'WGS84', category: 'Proyeksi', definition: 'World Geodetic System 1984 (EPSG:4326) — sistem koordinat lintang-bujur GPS global.' },
];

export const PDF_FAQS: PdfFaqEntry[] = [
  { question: 'Apakah Indopanet benar-benar gratis dan tanpa batas ukuran proyek?', answer: 'Ya. Indopanet adalah proyek open-source berlisensi MIT © ZeecDev. Seluruh perhitungan berjalan lokal di perangkat Anda tanpa langganan atau paywall.' },
  { question: 'Apakah data jaringan PDAM saya diunggah ke server?', answer: 'Tidak. Berkas .idpnet.json, .inp, CSV pelanggan, dan DEM lokal diproses 100% di dalam browser Anda. Fitur online hanya dipakai bila Anda mengaktifkan peta satelit, DEM daring, atau layanan AI.' },
  { question: 'Apa perbedaan file .idpnet.json dan .inp?', answer: '.idpnet.json menyimpan keseluruhan proyek Indopanet (termasuk simbologi, tema, SR, zona, DEM, skenario, dan log), sedangkan .inp adalah format teks standar EPANET 2.2 untuk bertukar dengan software hidrolika lain.' },
  { question: 'Apakah Indopanet bisa berjalan offline tanpa internet saat survei lapangan?', answer: 'Bisa! Klik tombol "Instal Aplikasi" di header untuk memasang PWA. Setelah terpasang, solver EPANET 2.2 WASM, menggambar jaringan, DEM luring, Skrip, dan simpan proyek bekerja penuh tanpa internet.' },
  { question: 'Mengapa tombol Play dan jam 00:00 tidak muncul di toolbar?', answer: 'Tombol Play dan pemilih jam (sebelum AI Agent) hanya muncul otomatis bila proyek Anda menggunakan simulasi multi-jam (EPS, Total Durasi > 0:00) dan simulasi sudah selesai dijalankan.' },
  { question: 'Bagaimana cara memindahkan peta di Mode Sentuh (tablet/iPad/HP)?', answer: 'Gunakan satu jari untuk menggeser peta dan cubit dua jari untuk zoom. Ketuk layar untuk memunculkan bilah lembut "Multi pilih", yang otomatis hilang kembali setelah 15 detik tidak ada sentuhan.' },
  { question: 'Kenapa peta dasar otomatis berubah saat saya menekan Mode Gelap?', answer: 'Untuk menjaga kontras warna jaringan pipa tetap nyaman di mata, Mode Terang otomatis memakai Esri Monochrome dan Mode Gelap otomatis beralih ke Esri Dark Canvas (keduanya gratis).' },
  { question: 'Bagaimana jika saya ingin tetap memakai Citra Satelit saat Mode Gelap?', answer: 'Pilih manual "Satellite Imagery" atau "Satellite Hybrid" pada Tab Peta > Lapisan Peta; pilihan manual Anda tidak akan ditimpa otomatis.' },
  { question: 'Kenapa saya harus menekan tombol Sinkron di Sistem Koordinat & Zona UTM?', answer: 'Menekan tombol Sinkron (ikon berputar + toast konfirmasi) memastikan tampilan koordinat HUD, Inspector, serta perhitungan panjang metrik UTM sesuai lokasi geografis jaringan saat ini.' },
  { question: 'Apakah saya boleh memakai Ctrl+S untuk menyimpan?', answer: 'Indopanet tidak membajak Ctrl+S milik browser agar tidak bertentangan dengan perintah simpan halaman web. Selalu klik Menu Berkas > Simpan atau ikon disket.' },
  { question: 'Mengapa hasil tekanan saya semuanya minus (negatif)?', answer: 'Biasanya elevasi junction lebih tinggi dari Total Head reservoir, diameter pipa terlalu kecil sehingga headloss terlalu besar, atau belum menambahkan pompa pendorong.' },
  { question: 'Kenapa hasil kualitas air (klorin/usia air) semuanya nol?', answer: 'Pastikan Total Durasi diatur ke EPS (misal 48:00 atau 72:00 jam), Langkah Kualitas ~0:05, dan sumber air sudah diberi nilai kualitas awal.' },
  { question: 'Bagaimana cara menyambungkan 100+ data pelanggan dari Excel?', answer: 'Simpan tabel Excel sebagai CSV (berisi kolom ID, Nama, Lat, Lng, dan Pemakaian m³/bulan), lalu buka Menu Berkas > Impor > Titik Pelanggan dan jalankan Alokasi.' },
  { question: 'Apa fungsi tombol jempol bawah di Indopanet AI Agent?', answer: 'Bila jawaban dirasa kurang pas, tekan jempol bawah. Ekspresi Maskot berubah menyesuaikan mood lalu sistem mengobservasi ulang seluruh tool Indopanet untuk memberikan jawaban alternatif.' },
  { question: 'Kenapa pipa buatan AI Agent kadang terlihat berbelok mengikuti jalan?', answer: 'AI Agent menyusun titik belok (vertices) mengikuti rute jalan nyata agar pipa rapi, tidak saling menimpa, dan panjangnya sesuai jarak di lapangan.' },
  { question: 'Berapa jumlah tips pada Maskot Indopanet dan kapan berganti?', answer: 'Terdapat 100 tips praktis (1/100 s.d. 100/100) yang berganti otomatis setiap 10 detik, mencakup ide perintah gambar jaringan, analisis hidrolika, hingga fitur lanjutan.' },
  { question: 'Apakah Indopanet mendukung ekspor ke Excel dan QGIS?', answer: 'Ya! Buka Menu Berkas > Ekspor untuk mengunduh Workbook Excel multi-sheet (.xlsx), hasil CSV, Data Aset GeoJSON (untuk QGIS/ArcGIS), atau file EPANET (.inp).' },
  { question: 'File .inp lama saya muncul di tengah laut Afrika (0,0). Bagaimana memperbaikinya?', answer: 'Gunakan fitur Georeferensi (Menu Berkas > Impor > Georeferensi) dan pilih tab Konversi UTM Wilayah atau 1-Titik Jangkar untuk memindahkannya ke lokasi asli di Indonesia.' },
  { question: 'Bagaimana cara mempercepat editing 50 pipa sekaligus?', answer: 'Tekan huruf M (Pilih Area), gambar poligon mengelilingi area yang diinginkan, lalu ubah diameter, material, kekasaran, atau elevasi serentak di Panel Kanan.' },
  { question: 'Ke mana saya dapat melapor bug atau mengirim saran fitur baru?', answer: 'Klik tombol "Lapor & Saran" di toolbar atas (di samping Donasi) untuk mengirim pesan langsung ke indopanet@gmail.com.' },
];
