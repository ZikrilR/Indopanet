import { HelpModuleDoc } from '../helpIndopanetTypes';

export const HELP_MODULES_1_TO_4: HelpModuleDoc[] = [
  /* =========================================================================
     MODUL 01: BERANDA PROYEK, MENU BERKAS, PENYIMPANAN LOKAL & STATUS BAR
     ========================================================================= */
  {
    id: 'modul-1-beranda-berkas-navigasi',
    moduleNumber: 1,
    icon: 'compass',
    title: 'Beranda Proyek, Menu Berkas (.idpnet.json) & Status Bar',
    menuPath: 'Welcome Modal → Header → Menu Berkas → Draf Lokal → Status Bar',
    shortHook:
      'Semua urusan membuat proyek baru, membuka file jaringan lama, menyimpan ke format .idpnet.json, sampai membaca indikator unit dan skenario di bagian bawah layar diatur dari sini.',
    realFunction: {
      whenToOpen:
        'Buka layar awal (Welcome Modal) saat baru memulai Indopanet dengan kanvas kosong, atau buka Menu Berkas di pojok kiri atas kapan saja Anda mau menyimpan, mengganti nama proyek, membuka draf browser, maupun mengekspor file ke aplikasi lain.',
      problemSolved:
        'Pekerjaan SPAM sering terhenti atau berisiko hilang kalau belum tahu cara menyimpan ke file lokal (.idpnet.json), salah membedakan format proyek Indopanet dengan file standar EPANET (.inp), atau lupa mengecek unit debit yang sedang aktif di Status Bar.',
      finalResult:
        'Anda punya file proyek yang tersimpan aman di komputer (.idpnet.json) lengkap dengan elevasi geografis, zona, titik pelanggan, tema peta, dan skenario, sekaligus siap mengekspor ke .inp atau GeoJSON kapan pun dibutuhkan.',
    },
    steps: [
      {
        stepNumber: 1,
        title: 'Pilih cara memulai di Layar Pembuka (Welcome Modal)',
        exactClickAction:
          'Saat Indopanet pertama terbuka tanpa proyek aktif, klik Gambar Jaringan Baru atau Impor Berkas .INP. Anda juga bisa klik Berkas & Draf Lokal atau Impor dari GIS di sisi kiri.',
        systemResponse:
          'Jika memilih Gambar Jaringan Baru, peta Indonesia langsung terbuka siap digambar. Jika memilih Impor Berkas .INP, jendela pilih file muncul; sementara Impor dari GIS membuka wizard 4 langkah.',
      },
      {
        stepNumber: 2,
        title: 'Atur nama proyek dan kenali Header Atas',
        exactClickAction:
          'Di baris paling atas layar, klik nama proyek di samping tombol logo Indopanet, ketik nama baru misalnya SPAM_Lembang.idpnet.json, lalu tekan Enter.',
        systemResponse:
          'Judul proyek di header langsung berubah, dan nama itulah yang dipakai saat Anda menekan tombol Simpan atau melihat daftar Proyek Terbaru.',
      },
      {
        stepNumber: 3,
        title: 'Simpan proyek ke komputer dan ke Draf Browser',
        exactClickAction:
          'Klik ikon Menu Berkas (ikon folder di kiri atas tepat di bawah logo), lalu pilih Simpan (atau Simpan sebagai...). Untuk menyimpan salinan cepat di browser, klik Draf & Templat Lokal.',
        systemResponse:
          'Browser mengunduh file berakhiran .idpnet.json ke folder Downloads Anda. Catatan penting: tombol Ctrl+S tidak dipakai di Indopanet supaya tidak bentrok dengan pintasan browser, jadi selalu klik Simpan atau ikon disket.',
      },
      {
        stepNumber: 4,
        title: 'Pantau unit, headloss, skenario, dan status simulasi di Status Bar',
        exactClickAction:
          'Arahkan pandangan ke bilah paling bawah layar (Status Bar). Klik langsung bagian LPS · m untuk mengecek unit, atau klik badge hijau/merah Simulasi berhasil di kanan bawah untuk membuka laporan .rpt.',
        systemResponse:
          'Status Bar menampilkan informasi real-time tanpa perlu membuka menu pengaturan, dan klik pada status simulasi langsung memunculkan rincian diagnostik EPANET.',
      },
    ],
    carousel: {
      markerLabel: '[CAROUSEL SCREENSHOT: Langkah 1 - 4]',
      title: 'Alur Mulai Proyek, Menu Berkas (.idpnet.json), Draf Lokal & Status Bar',
      slides: [
        {
          id: 'm1-s1',
          stepBadge: 'Langkah 1',
          src: './assets/help/help-welcome.png',
          alt: 'Layar awal Indopanet Welcome Modal',
          screenArea: 'Jendela Pembuka (Welcome Modal) di tengah layar',
          annotations: [
            {
              stepNum: 1,
              xPct: 21.2,
              yPct: 37.8,
              wPct: 16.8,
              hPct: 18.5,
              label: 'Menu kiri: Baru, .INP, Draf, GIS',
              arrowFrom: 'left',
            },
            {
              stepNum: 2,
              xPct: 41.5,
              yPct: 44.6,
              wPct: 18.0,
              hPct: 11.9,
              label: 'Gambar Jaringan Baru',
              arrowFrom: 'top',
            },
            {
              stepNum: 3,
              xPct: 60.5,
              yPct: 44.6,
              wPct: 18.0,
              hPct: 11.9,
              label: 'Impor Berkas .INP',
              arrowFrom: 'top',
            },
            {
              stepNum: 4,
              xPct: 68.1,
              yPct: 65.1,
              wPct: 10.4,
              hPct: 3.5,
              label: 'Lanjutkan ke Peta',
              arrowFrom: 'bottom',
            },
          ],
          caption:
            'Jendela awal muncul otomatis saat belum ada proyek yang dibuka. Pilih Gambar Jaringan Baru untuk menggambar di peta Indonesia atau Impor Berkas .INP untuk membuka model lama.',
        },
        {
          id: 'm1-s2',
          stepBadge: 'Langkah 2',
          src: './assets/help/help-header-filemenu.png',
          alt: 'Header atas dan dropdown Menu Berkas beserta submenu Impor',
          screenArea: 'Header atas dan dropdown Menu Berkas > Impor terbuka',
          annotations: [
            {
              stepNum: 1,
              xPct: 0.9,
              yPct: 1.1,
              wPct: 30.3,
              hPct: 3.0,
              label: 'Logo Beranda & Nama File .idpnet.json',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 2,
              xPct: 0.9,
              yPct: 10.1,
              wPct: 18.1,
              hPct: 33.1,
              label: 'Daftar Menu Berkas & Simpan',
              arrowFrom: 'right',
            },
            {
              stepNum: 3,
              xPct: 18.8,
              yPct: 30.7,
              wPct: 16.7,
              hPct: 17.8,
              label: 'Submenu Impor: Titik pelanggan, Zona, Sensor, Georeferensi',
              arrowFrom: 'right',
            },
            {
              stepNum: 4,
              xPct: 75.8,
              yPct: 0.9,
              wPct: 23.3,
              hPct: 3.3,
              label: 'Bantuan, Bahasa, Tema & Instal Aplikasi (PWA)',
              arrowFrom: 'bottom',
            },
          ],
          caption:
            'Menu Berkas (flyout ke kanan di desktop, akordeon di HP) menampung aksi file proyek (.idpnet.json), submenu Impor (Titik pelanggan, Zona, Data sensor, Georeferensi .inp -> WGS84), dan Ekspor hasil. Di sisi kanan header tersedia tombol Bantuan, ID/EN, Tema Gelap/Terang, dan Instal Aplikasi (PWA).',
        },
        {
          id: 'm1-s3',
          stepBadge: 'Langkah 3',
          src: './assets/help/help-local-projects.png',
          alt: 'Manajer Proyek Lokal & Berkas Perangkat',
          screenArea: 'Dialog Draf & Templat Lokal (LocalProjectsModal)',
          annotations: [
            {
              stepNum: 1,
              xPct: 21.6,
              yPct: 35.0,
              wPct: 27.7,
              hPct: 20.0,
              label: 'Ganti nama & Simpan Draf Lokal',
              arrowFrom: 'left',
            },
            {
              stepNum: 2,
              xPct: 50.6,
              yPct: 35.0,
              wPct: 27.7,
              hPct: 20.0,
              label: 'Buka .idpnet.json / Impor .INP',
              arrowFrom: 'right',
            },
            {
              stepNum: 3,
              xPct: 21.6,
              yPct: 60.7,
              wPct: 56.7,
              hPct: 8.3,
              label: 'Daftar draf tersimpan di browser',
              arrowFrom: 'bottom',
            },
          ],
          caption:
            'Manajer Proyek Lokal menyimpan draf ke memori browser secara instan maupun mengunduh/membuka file .idpnet.json langsung dari hard disk komputer Anda.',
        },
        {
          id: 'm1-s4',
          stepBadge: 'Langkah 4',
          src: './assets/help/help-sim-canvas.png',
          alt: 'Status Bar aktif setelah simulasi Demo 15 berhasil dijalankan',
          screenArea: 'Bilah Status Bar di sepanjang tepi bawah kanvas peta setelah simulasi berjalan',
          annotations: [
            {
              stepNum: 1,
              xPct: 0.4,
              yPct: 96.6,
              wPct: 10.1,
              hPct: 3.0,
              label: 'Kontrol Skenario Aktif',
              arrowFrom: 'top',
            },
            {
              stepNum: 2,
              xPct: 10.5,
              yPct: 96.6,
              wPct: 48.7,
              hPct: 3.0,
              label: 'Unit Debit, Panjang, Headloss, Demand & CRS UTM',
              arrowFrom: 'top',
            },
            {
              stepNum: 3,
              xPct: 59.5,
              yPct: 96.6,
              wPct: 27.6,
              hPct: 3.0,
              label: 'Badge Simulasi berhasil (klik -> .rpt)',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Status Bar memberi tahu skenario yang sedang aktif, unit debit & panjang, rumus headloss, sistem koordinat (WGS84/UTM), serta status simulasi EPANET 2.2 WASM terakhir.',
        },
      ],
    },
    controlGroups: [
      {
        groupTitle: 'A. Layar Pembuka (Welcome Modal) & Header Atas',
        items: [
          {
            name: 'Mulai proyek kosong / Gambar Jaringan Baru',
            inputType: 'Tombol Aksi',
            status: 'Tombol Aksi',
            realisticExample: 'Klik saat ingin merencanakan jaringan pipa baru di Kecamatan Lembang dari nol.',
            effectIfChangedOrEmpty:
              'Menghapus model sementara dan membuka peta Indonesia kosong berelevasi DEM otomatis dengan nama Proyek_Baru.idpnet.json.',
          },
          {
            name: 'Buka model (.inp) / Impor Berkas .INP',
            inputType: 'File Upload (.inp)',
            status: 'Tombol Aksi',
            realisticExample: 'Pilih file jaringan lama seperti "PDAM_Subang_2024.inp".',
            effectIfChangedOrEmpty:
              'Membaca struktur EPANET 2.2 (.inp). Jika koordinat masih angka meter/lokal atau non-WGS84, wizard Georeferensi atau pilihan proyeksi UTM otomatis ditawarkan.',
          },
          {
            name: 'Berkas & Draf Lokal',
            inputType: 'Tombol Aksi',
            status: 'Tombol Aksi',
            realisticExample: 'Klik untuk membuka proyek "SPAM_Cibaduyut" yang kemarin sempat disimpan di browser.',
            effectIfChangedOrEmpty:
              'Membuka jendela Manajer Proyek Lokal & Berkas Perangkat untuk mengganti nama, memuat draf browser, atau membuka file .idpnet.json.',
          },
          {
            name: 'Impor dari GIS',
            inputType: 'Tombol Aksi',
            status: 'Tombol Aksi',
            realisticExample: 'Klik kalau Anda punya peta pipa dalam bentuk Shapefile (.shp/.zip) atau GeoJSON.',
            effectIfChangedOrEmpty:
              'Langsung membuka modal Pembangunan model (4 langkah) agar data garis & titik GIS diubah menjadi pipa dan junction.',
          },
          {
            name: 'Nama File Proyek di Header (.idpnet.json)',
            inputType: 'Teks Klik-Ubah',
            status: 'Opsional',
            realisticExample: 'Ubah menjadi "Zona_Selatan_2026".',
            effectIfChangedOrEmpty:
              'Ekstensi .idpnet.json otomatis ditambahkan saat menyimpan. Jika dibiarkan standar, file tersimpan sebagai Proyek_Baru.idpnet.json.',
          },
          {
            name: 'Bahasa (ID / EN) & Tema (Gelap / Terang)',
            inputType: 'Tombol Toggle',
            status: 'Opsional',
            realisticExample: 'Pilih ID untuk bekerja sehari-hari atau EN saat membuat laporan berbahasa Inggris.',
            effectIfChangedOrEmpty:
              'Langsung mengganti seluruh label tombol, menu, dan grafik tanpa me-reload proyek. Mode Gelap/Terang ikut mengubah kontras kanvas.',
          },
          {
            name: 'Bantuan, Instal Aplikasi (PWA), Kolaborasi Cloud, Info Lisensi, Donasi, Lapor & Saran',
            inputType: 'Tombol Ikon Header & Toolbar',
            status: 'Tombol Aksi',
            realisticExample: 'Klik Instal Aplikasi untuk memasang PWA, Kolaborasi Cloud untuk berbagi proyek tim, atau Lapor & Saran untuk mengirim masukan ke indopanet@gmail.com.',
            effectIfChangedOrEmpty:
              'Membuka Pusat Bantuan (help.indopanet) lengkap dengan tombol Unduh Panduan PDF (100+ halaman), memicu instalasi PWA native Chrome/Edge, membuka jendela Kolaborasi Cloud (CloudCollabModal) bila ingin berbagi proyek lintas perangkat, serta menampilkan lisensi MIT © ZeecDev, Donasi, dan Pelaporan & Saran ke indopanet@gmail.com. Saat pertama dibuka, Indopanet menampilkan animasi logo GIF resmi selama inisialisasi mesin hidrolika. Untuk simulasi 24 jam (EPS), kontrol Play, kecepatan (1x), dan pilihan jam otomatis tampil di toolbar atas tepat sebelum tombol AI Agent.',
          },
        ],
      },
      {
        groupTitle: 'B. Menu Berkas (File Menu) & Manajer Proyek Lokal',
        items: [
          {
            name: 'Simpan & Simpan sebagai...',
            inputType: 'Tombol Aksi',
            status: 'Tombol Aksi',
            realisticExample: 'Klik Menu Berkas > Simpan setelah selesai menggambar pipa distribusi baru.',
            effectIfChangedOrEmpty:
              'Menyimpan paket proyek utuh berformat .idpnet.json (isi jaringan, elevasi, koordinat WGS84, pelanggan, zona, simbologi, skenario, hingga log simulasi).',
          },
          {
            name: 'Menu Berkas > Impor (Submenu Lengkap)',
            inputType: 'Submenu Pilihan',
            status: 'Tombol Aksi',
            realisticExample: 'Pilih Impor > Titik pelanggan (.geojson/.csv/.shp) untuk memasukkan 500 data SR.',
            effectIfChangedOrEmpty:
              'Setiap opsi memicu parser khusus sesuai jenis berkasnya.',
            optionsComparison: [
              {
                optionName: 'Model EPANET (.inp / .idpnet.json)',
                meaningAndBehavior: 'Membuka file teks EPANET standar (.inp) atau file proyek asli Indopanet (.idpnet.json).',
                whenToChoose: 'Pilih saat membuka proyek hasil kiriman rekan kerja atau lanjutan pekerjaan sebelumnya.',
              },
              {
                optionName: 'Pembangunan model (GIS: GeoJSON/SHP/DXF/CSV)',
                meaningAndBehavior: 'Membuka wizard 4 langkah untuk mengubah garis/titik CAD & GIS menjadi aset hidrolika.',
                whenToChoose: 'Pilih saat baru punya gambar as-built CAD (.dxf) atau peta pipa QGIS/ArcGIS (.shp/.geojson).',
              },
              {
                optionName: 'Titik pelanggan (CSV/SHP/DXF/GeoJSON)',
                meaningAndBehavior: 'Memasukkan data lokasi sambungan rumah (SR) dan rekening pemakaian air.',
                whenToChoose: 'Pilih saat ingin menempelkan beban debit pelanggan dari billing PDAM ke jaringan pipa.',
              },
              {
                optionName: 'Zona / DMA (GeoJSON/SHP/DXF)',
                meaningAndBehavior: 'Mengimpor batas poligon blok pelayanan (District Metered Area) sekaligus menandai node di dalamnya.',
                whenToChoose: 'Pilih saat proyek sudah dibagi menjadi beberapa blok DMA atau kelurahan.',
              },
              {
                optionName: 'Data sensor (.csv/.json/.zip) & Georeferensi (.inp → WGS84)',
                meaningAndBehavior: 'Mengunggah rekaman manometer/flowmeter lapangan untuk tab Kalibrasi, atau menyelaraskan koordinat .inp lokal/UTM ke peta WGS84.',
                whenToChoose: 'Pilih saat ingin mengkalibrasi model ke data ukur lapangan atau membetulkan posisi .inp yang bergeser.',
              },
            ],
          },
          {
            name: 'Menu Berkas > Ekspor (10 Format & Layanan Lengkap)',
            inputType: 'Submenu Pilihan',
            status: 'Tombol Aksi',
            realisticExample: 'Pilih Ekspor > Workbook Excel (.xlsx), Gambar CAD AutoCAD (.dxf), Google Earth (.kml / .kmz), atau Laporan Eksekutif (.pdf).',
            effectIfChangedOrEmpty:
              'Menghasilkan file keluar sesuai format yang dipilih tanpa mengubah proyek yang sedang terbuka.',
            optionsComparison: [
              {
                optionName: 'EPANET INP & Skenario sebagai proyek',
                meaningAndBehavior: 'Menulis berkas standar EPANET 2.2 (.inp) atau mengekspor cabang skenario aktif menjadi berkas proyek mandiri (.idpnet.json).',
                whenToChoose: 'Pilih saat harus menyerahkan model ke konsultan/dinas atau memisahkan satu alternatif skenario menjadi proyek baru.',
              },
              {
                optionName: 'Data aset (GeoJSON / SHP)...',
                meaningAndBehavior: 'Mengekspor geometri node, pipa, dan titik pelanggan + atribut tekanan/aliran dalam koordinat WGS84/UTM untuk QGIS/ArcGIS.',
                whenToChoose: 'Pilih untuk pembuatan peta cetak atau analisis spasial lanjutan di perangkat lunak GIS.',
              },
              {
                optionName: 'Hasil simulasi CSV & Workbook Excel (.xlsx)',
                meaningAndBehavior: 'Mengunduh ringkasan hasil simulasi per node dan pipa ke CSV atau buku kerja multi-sheet Excel (.xlsx).',
                whenToChoose: 'Pilih untuk penyusunan lampiran tabel laporan teknik dan rekapitulasi evaluasi SPAM.',
              },
              {
                optionName: 'Gambar CAD AutoCAD (.dxf), Google Earth (.kml & .kmz)',
                meaningAndBehavior: 'Menghasilkan gambar vektor CAD (.dxf) siap buka di AutoCAD/Civil 3D serta arsip Google Earth (.kml/.kmz) lengkap dengan elevasi dan gaya warna pipa.',
                whenToChoose: 'Pilih saat berkoordinasi dengan drafter CAD atau menampilkan rute jaringan di Google Earth untuk survei lapangan.',
              },
              {
                optionName: 'Laporan Eksekutif (.pdf) & Layout Cetak Peta (PDF/PNG)...',
                meaningAndBehavior: 'Mencetak ringkasan eksekutif hasil simulasi (.pdf) atau membuka editor tata letak peta WYSIWYG (A4/A3/A2, graticule UTM, kop gambar) untuk unduhan PNG/PDF.',
                whenToChoose: 'Pilih saat menyerahkan laporan resmi, bahan paparan pimpinan, atau lampiran gambar kerja.',
              },
            ],
          },
          {
            name: 'Draf & Templat Lokal + Daftar Proyek Terbaru',
            inputType: 'Daftar Interaktif',
            status: 'Tombol Aksi',
            realisticExample: 'Klik "Simpan ke Draf Lokal" sebelum mencoba skenario ekstrem.',
            effectIfChangedOrEmpty:
              'Menyimpan salinan ke localStorage browser agar langsung muncul lagi ketika halaman direfresh atau dibuka ulang.',
          },
        ],
      },
      {
        groupTitle: 'C. Bilah Status Bar (Bawah Layar) & Notifikasi Toast',
        items: [
          {
            name: 'Kontrol Skenario (Aktifkan skenario / Dropdown Cabang / + / Bandingkan)',
            inputType: 'Tombol & Dropdown',
            status: 'Tombol Aksi',
            realisticExample: 'Pilih cabang "Skenario_Pompa_Cadangan" lalu klik Bandingkan (2).',
            effectIfChangedOrEmpty:
              'Jika skenario belum diaktifkan, semua edit langsung mengubah jaringan Utama (Base). Setelah aktif, perubahan tersimpan terpisah per cabang tanpa merusak desain awal.',
          },
          {
            name: 'Skenario Kebutuhan Air (Semua kebutuhan / Kebutuhan dasar / Kustom) & Indikator Unit',
            inputType: 'Tombol Modal & Unit Cepat',
            status: 'Tombol Aksi',
            realisticExample: 'Klik "Semua kebutuhan" di Status Bar untuk membuka Skenario Demand dan beralih ke "Jam Puncak (×1.25)".',
            effectIfChangedOrEmpty:
              'Tombol tetesan air membuka jendela Kebutuhan Air & Skenario Demand untuk mengatur mode Base/All/Custom serta pengali per kategori. Klik badge panjang (m/ft) untuk mengganti satuan tampilan, atau klik unit aliran (LPS · m) untuk membuka Pengaturan Simulasi.',
          },
          {
            name: 'Badge Status Simulasi (Siap dijalankan / Simulasi berhasil / Simulasi gagal)',
            inputType: 'Tombol Diagnostik',
            status: 'Tombol Aksi',
            realisticExample: 'Klik badge merah saat simulasi gagal agar langsung melihat baris error EPANET.',
            effectIfChangedOrEmpty:
              'Membuka Laporan Simulasi & Diagnostik EPANET 2.2 (.rpt) beserta posisi ID node/pipa yang bermasalah.',
          },
          {
            name: 'Notifikasi Toast (Pojok Kanan Atas Peta)',
            inputType: 'Pop-up Otomatis',
            status: 'Otomatis / Baca Saja',
            realisticExample: 'Arahkan kursor ke kotak toast jika ingin membaca pesan sukses impor dengan tenang.',
            effectIfChangedOrEmpty:
              'Menghitung mundur otomatis sekitar 4 detik lalu menutup sendiri, dan otomatis menjeda timer begitu kursor diarahkan ke atas kartu notifikasi.',
          },
        ],
      },
    ],
    troubleshooting: [
      {
        mistake: 'Menekan Ctrl+S berkali-kali tapi file .idpnet.json tidak terunduh',
        whyItHappens:
          'Indopanet sengaja tidak membajak pintasan Ctrl+S milik browser (yang memicu Save Page HTML), sehingga Ctrl+S membuka dialog simpan halaman web standar.',
        quickFix:
          'Klik Menu Berkas (ikon folder di kiri atas) > Simpan, atau buka Draf & Templat Lokal untuk menyimpan salinan proyek dalam format .idpnet.json.',
      },
      {
        mistake: 'Membuka file .inp lama lalu posisinya nyasar ke tengah laut Afrika (koordinat 0,0)',
        whyItHappens:
          'File .inp dari EPANET desktop sering memakai koordinat lokal (misalnya X=5000, Y=10000) atau koordinat UTM dalam meter, bukan derajat lintang/bujur WGS84.',
        quickFix:
          'Setelah impor, buka menu Georeferensi (lihat Modul 10) untuk memetakan koordinat meter UTM atau titik jangkar peta kembali ke lokasi asli di Indonesia.',
      },
      {
        mistake: 'Layar pembuka tidak muncul setelah reload, malah kembali ke proyek terakhir',
        whyItHappens:
          'Indopanet otomatis memulihkan sesi kerja terakhir yang belum ditutup supaya pekerjaan tidak hilang kalau browser tidak sengaja tertutup.',
        quickFix:
          'Bila ingin mulai baru dari layar kosong, klik Menu Berkas > Proyek baru, atau klik logo Indopanet di pojok kiri atas untuk kembali ke Beranda.',
      },
    ],
    fieldTips: [
      {
        title: 'Selalu simpan ganda: .idpnet.json + .inp',
        detail:
          'Gunakan .idpnet.json sebagai file master proyek Anda (karena menyimpan tema warna, zona, profil pelanggan, dan skenario), lalu ekspor .inp hanya saat perlu diserahkan ke pihak yang meminta format teks EPANET klasik.',
      },
    ],
    tocSubItems: [
      'Welcome Modal: Gambar Jaringan Baru, Impor .INP, Draf Lokal, Impor GIS',
      'Menu Berkas: Flyout Desktop / Akordeon HP, Simpan (.idpnet.json), Impor & Ekspor (.xlsx/.inp/.geojson)',
      'Manajer Draf & Templat Lokal serta Proyek Terbaru (Lokal)',
      'Status Bar: Skenario Cabang, Skenario Kebutuhan Air, Unit Aliran/Panjang, Headloss, CRS, Laporan',
      'Header: Bantuan (help.indopanet), ID/EN, Tema Gelap/Terang, Instal Aplikasi (PWA)',
    ],
  },

  /* =========================================================================
     MODUL 02: KANVAS PETA INTERAKTIF, ALAT GAMBAR, CARI WILAYAH & EDITOR VERTICES
     ========================================================================= */
  {
    id: 'modul-2-canvas-gis-vertex',
    moduleNumber: 2,
    icon: 'mapPin',
    title: 'Kanvas Peta, 10 Alat Menggambar, Cari Wilayah & Editor Vertices',
    menuPath: 'Dock Alat Atas → Bilah Pencarian Wilayah / Ctrl+K → Klik Kanan Pipa → Vertices',
    shortHook:
      'Semua pekerjaan menggambar jaringan di atas peta—mulai dari menaruh reservoir, menarik pipa berkelok mengikuti jalan (Vertices), mencari nama desa BPS, sampai memblok banyak aset sekaligus—dilakukan langsung di kanvas ini.',
    realFunction: {
      whenToOpen:
        'Langsung dipakai setiap kali Anda masuk ke peta untuk menggambar jaringan baru, merapikan belokan pipa yang memotong rumah warga, atau mencari lokasi proyek di desa/kecamatan tertentu.',
      problemSolved:
        'Menggambar jaringan pipa lurus kaku dari titik A ke B sering menghasilkan panjang pipa yang meleset jauh dari rute jalan sebenarnya dan sulit menelusuri lokasi pipa tertentu di jaringan yang luas.',
      finalResult:
        'Topologi jaringan tersambung rapi di lokasi geografis yang presisi lengkap dengan belokan pipa (vertices) mengikuti tikungan jalan, elevasi DEM otomatis, dan kemudahan memilih aset tunggal maupun massal.',
    },
    steps: [
      {
        stepNumber: 1,
        title: 'Lompat cepat ke lokasi proyek lewat Cari Lokasi / Wilayah',
        exactClickAction:
          'Klik kotak Cari Lokasi / Wilayah di kanan dok alat atas, ketik nama kelurahan/kecamatan seperti "Dago", atau tempel koordinat "-6.885, 107.613" atau UTM "48S 788600 9238000", lalu klik hasil yang muncul.',
        systemResponse:
          'Daftar wilayah administrasi BPS langsung tampil beserta kode wilayah; begitu diklik, peta langsung terbang dan melakukan zoom ke area tersebut.',
      },
      {
        stepNumber: 2,
        title: 'Pasang node (Reservoir, Tank, Junction) dan tarik Pipa dengan pintasan 1–8',
        exactClickAction:
          'Tekan angka 3 untuk Reservoir lalu klik di posisi sumber air. Tekan angka 2 lalu klik beberapa titik Junction di jalan. Tekan angka 5 untuk alat Pipa, klik node awal lalu klik node tujuan (atau klik di peta kosong sambil menggambar berantai). Toolbar atas memakai simbol SVG hidrolika kustom untuk Junction, Reservoir, Tank, Pipe, Pump, dan Valve agar mudah dikenali standar EPANET.',
        systemResponse:
          'Node langsung terbuat lengkap dengan elevasi DEM tanah secara otomatis. Saat menarik pipa, panjang pipa dihitung otomatis sesuai kelokan garis geografis di peta.',
      },
      {
        stepNumber: 3,
        title: 'Belokkan jalur pipa mengikuti tikungan jalan dengan Editor Simpul (Vertices)',
        exactClickAction:
          'Tekan 1 (Pilih), klik kanan tepat di garis pipa yang ingin dibelokkan, lalu pilih Simpul Pipa (Vertices). Di peta, klik kanan lagi di ruas pipa dan pilih Tambah Simpul (atau klik tombol Tambah Simpul di bilah atas) lalu seret titik belok kuning.',
        systemResponse:
          'Toolbar Simpul · P-1 (jumlah belokan) dan kotak instruksi bawah langsung aktif. Setiap simpul baru otomatis memperbarui panjang pipa saat Anda klik Selesai Ubah (atau Escape).',
      },
      {
        stepNumber: 4,
        title: 'Gunakan Pilih Area [M], Telusuri [B], dan Cari Aset [Ctrl+K]',
        exactClickAction:
          'Tekan M untuk menggambar poligon area guna menyeleksi banyak aset sekaligus, tekan B untuk menelusuri sambungan pipa yang terhubung, atau tekan Ctrl+K untuk mencari ID aset tertentu.',
        systemResponse:
          'Aset terpilih tersorot terang di peta dan membuka menu Edit Massal di Panel Kanan.',
      },
    ],
    carousel: {
      markerLabel: '[CAROUSEL SCREENSHOT: Langkah 1 - 4]',
      title: 'Navigasi Wilayah BPS, Dock Alat Gambar 1–8, Klik Kanan Pipa & Editor Vertices',
      slides: [
        {
          id: 'm2-s1',
          stepBadge: 'Langkah 1',
          src: './assets/help/help-canvas-bps.png',
          alt: 'Dock alat gambar atas dan pencarian wilayah administrasi BPS Indonesia',
          screenArea: 'Kanvas peta utama dengan dock 10 alat gambar dan dropdown hasil cari "Dago"',
          annotations: [
            {
              stepNum: 1,
              xPct: 15.2,
              yPct: 11.5,
              wPct: 27.5,
              hPct: 5.3,
              label: 'Dock 10 Alat Menggambar (1-8, M, B)',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 2,
              xPct: 38.5,
              yPct: 12.1,
              wPct: 24.7,
              hPct: 41.2,
              label: 'Cari Wilayah BPS / Koordinat LatLng / UTM',
              arrowFrom: 'right',
            },
            {
              stepNum: 3,
              xPct: 4.4,
              yPct: 88.5,
              wPct: 6.1,
              hPct: 6.0,
              label: 'Ganti Peta Dasar Cepat',
              arrowFrom: 'right',
            },
            {
              stepNum: 4,
              xPct: 48.2,
              yPct: 89.1,
              wPct: 25.9,
              hPct: 3.9,
              label: 'Elevasi Tanah & Koordinat + Zona UTM Live',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Ketik nama kelurahan/desa (data BPS se-Indonesia) atau koordinat UTM untuk lompat instan ke lokasi proyek. Di pojok kiri bawah tersedia pengganti peta dasar cepat dan HUD koordinat di kanan bawah.',
        },
        {
          id: 'm2-s2',
          stepBadge: 'Langkah 2',
          src: './assets/help/help-pipe-context.png',
          alt: 'Menu klik kanan pada garis pipa menampilkan Profil Ketinggian dan Vertices',
          screenArea: 'Menu konteks klik-kanan tepat di atas garis pipa P-01',
          annotations: [
            {
              stepNum: 1,
              xPct: 39.1,
              yPct: 56.5,
              wPct: 17.3,
              hPct: 4.0,
              label: 'Tampilkan Profil Ketinggian Pipa',
              arrowFrom: 'right',
            },
            {
              stepNum: 2,
              xPct: 39.1,
              yPct: 60.5,
              wPct: 17.3,
              hPct: 4.0,
              label: 'Masuk Editor Vertices (Kelokan Pipa)',
              arrowFrom: 'right',
            },
            {
              stepNum: 3,
              xPct: 39.1,
              yPct: 64.5,
              wPct: 17.3,
              hPct: 3.5,
              label: 'Pilih Pipa di Panel Inspector',
              arrowFrom: 'right',
            },
          ],
          caption:
            'Klik kanan tepat di atas badan pipa (saat alat Pilih aktif) untuk langsung membuka Profil Ketinggian memanjang atau masuk ke mode edit kelokan pipa (Vertices).',
        },
        {
          id: 'm2-s3',
          stepBadge: 'Langkah 3',
          src: './assets/help/help-vertex-editor.png',
          alt: 'Editor Vertices aktif dengan toolbar mengambang atas dan menu klik kanan',
          screenArea: 'Toolbar Vertex di atas, menu klik-kanan Add/Delete/Quit, dan banner instruksi bawah',
          annotations: [
            {
              stepNum: 1,
              xPct: 21.3,
              yPct: 17.0,
              wPct: 35.8,
              hPct: 8.5,
              label: 'Toolbar Simpul · Tambah Simpul · Hapus · Selesai Ubah',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 2,
              xPct: 42.9,
              yPct: 50.8,
              wPct: 13.8,
              hPct: 14.2,
              label: 'Klik kanan simpul: Tambah / Hapus / Selesai Ubah',
              arrowFrom: 'right',
            },
            {
              stepNum: 3,
              xPct: 21.3,
              yPct: 81.8,
              wPct: 35.8,
              hPct: 5.7,
              label: 'Petunjuk aktif & panjang pipa otomatis terhitung',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Saat mode Simpul (Vertices) aktif, klik di ruas pipa untuk menambah titik belok baru (Tambah Simpul / Add Vertex), seret titik kuning mengikuti belokan jalan, hapus titik yang salah (Hapus Simpul), lalu klik Selesai Ubah.',
        },
        {
          id: 'm2-s4',
          stepBadge: 'Langkah 4',
          src: './assets/help/help-touch-mode.png',
          alt: 'Mode Sentuh otomatis pada tablet/iPad/HP dengan bilah Multi pilih lembut yang muncul 15 detik',
          screenArea: 'Kanvas peta mode layar sentuh (Tablet/iPad/HP) dengan bilah Multi pilih otomatis',
          annotations: [
            {
              stepNum: 1,
              xPct: 35.7,
              yPct: 82.0,
              wPct: 7.1,
              hPct: 6.0,
              label: 'Bilah lembut Multi pilih (hilang setelah 15 detik)',
              arrowFrom: 'top',
            },
            {
              stepNum: 2,
              xPct: 46.9,
              yPct: 89.1,
              wPct: 27.2,
              hPct: 3.9,
              label: 'Elevasi tanah & Koordinat UTM tetap jelas',
              arrowFrom: 'left',
            },
          ],
          caption:
            'Pada tablet, iPad, maupun HP, Indopanet otomatis berpindah ke Mode Sentuh sehingga seluruh fitur tetap nyaman tanpa mouse. Bilah lembut Multi pilih muncul saat layar disentuh dan menghilang otomatis setelah 15 detik tidak ada sentuhan; saat kembali ke laptop/PC mode normal aktif otomatis.',
        },
      ],
    },
    controlGroups: [
      {
        groupTitle: 'A. 10 Alat Menggambar & Seleksi (Dock Kanvas Atas + Pintasan Keyboard)',
        items: [
          {
            name: 'Pilih [1] & Pilih Area [M] & Telusuri Pilihan [B]',
            inputType: 'Alat Mode Kanvas',
            status: 'Tombol Aksi',
            realisticExample: 'Tekan M lalu gambar kotak/poligon mengelilingi satu komplek perumahan.',
            effectIfChangedOrEmpty:
              'Mengganti mode kursor antara memilih satu aset (1), memilih banyak aset dalam poligon (M), dan menelusuri semua aset terhubung dari satu titik (B).',
            optionsComparison: [
              {
                optionName: 'Pilih [1]',
                meaningAndBehavior: 'Klik 1 aset untuk inspect/edit; tahan Ctrl/Cmd + klik untuk menambah ke pilihan; seret node untuk menggeser lokasi.',
                whenToChoose: 'Mode utama saat mengedit detail aset, klik kanan pipa, atau merapikan posisi node.',
              },
              {
                optionName: 'Pilih area [M]',
                meaningAndBehavior: 'Klik beberapa titik membentuk poligon tertutup (tutup dengan double-klik atau klik titik awal) untuk menyeleksi seluruh aset di dalamnya.',
                whenToChoose: 'Pilih saat ingin mengganti diameter atau elevasi puluhan pipa/node sekaligus dalam satu blok.',
              },
              {
                optionName: 'Telusuri pilihan [B]',
                meaningAndBehavior: 'Klik node/pipa lalu otomatis menyorot komponen jaringan yang tersambung secara topologis.',
                whenToChoose: 'Pilih saat memeriksa apakah cabang pipa benar-benar nyambung ke sumber reservoir atau terputus.',
              },
            ],
          },
          {
            name: 'Junction [2] · Reservoir [3] · Tangki [4] · Titik Pelanggan [8]',
            inputType: 'Alat Penempatan Titik',
            status: 'Tombol Aksi',
            realisticExample: 'Tekan 3 lalu klik mata air di bukit, lalu tekan 2 untuk titik cabang di desa.',
            effectIfChangedOrEmpty:
              'Setiap klik di peta langsung membuat aset titik baru dan mengambil elevasi DEM tanah secara otomatis (bila fitur Auto-DEM aktif).',
          },
          {
            name: 'Pipa [5] · Pompa [6] · Katup [7]',
            inputType: 'Alat Penarikan Garis Penghubung',
            status: 'Tombol Aksi',
            realisticExample: 'Tekan 5, klik R-1, lalu klik J-1 dan J-2 secara berurutan.',
            effectIfChangedOrEmpty:
              'Menghubungkan 2 node. Khusus Pipa, Anda bisa klik di peta kosong untuk membengkokkan rute jalan sebelum mengakhiri di node tujuan.',
          },
          {
            name: 'Undo [Ctrl+Z] · Redo [Ctrl+Y] · Hapus Terpilih [Delete / Backspace]',
            inputType: 'Tombol Riwayat & Hapus',
            status: 'Tombol Aksi',
            realisticExample: 'Salah hapus pipa? Tekan Ctrl+Z untuk langsung memulihkannya.',
            effectIfChangedOrEmpty:
              'Membatalkan atau mengulang langkah pengeditan terakhir (termasuk penggeseran vertex maupun hapus massal).',
          },
        ],
      },
      {
        groupTitle: 'B. Pencarian Lokasi Wilayah BPS & Pencarian Aset (Ctrl+K)',
        items: [
          {
            name: 'Cari Lokasi / Wilayah (Kota, Desa/Kelurahan BPS, LatLng, UTM)',
            inputType: 'Teks Pencarian Otomatis',
            status: 'Opsional',
            realisticExample: 'Ketik "Cimahi", "Dago", "-6.917, 107.619", atau "48S 789500 9234200".',
            effectIfChangedOrEmpty:
              'Memfilter daftar wilayah administrasi BPS Nusantara atau langsung menerjemahkan koordinat WGS84/UTM menjadi titik fokus kamera peta.',
          },
          {
            name: 'Cari Aset Cepat (Ctrl+K / Cmd+K)',
            inputType: 'Modal Pencarian Cepat',
            status: 'Tombol Aksi',
            realisticExample: 'Tekan Ctrl+K, ketik "P-14", lalu tekan Enter.',
            effectIfChangedOrEmpty:
              'Mencari node, pipa, pompa, katup, maupun titik pelanggan berdasarkan ID/label/tag, lalu langsung men-zoom peta ke aset tersebut dan membukanya di Inspector.',
          },
        ],
      },
      {
        groupTitle: 'C. Menu Klik Kanan Pipa & Editor Vertices (EPANET Style)',
        items: [
          {
            name: 'Tampilkan Profil Ketinggian (Menu Klik Kanan Pipa)',
            inputType: 'Tombol Konteks',
            status: 'Tombol Aksi',
            realisticExample: 'Klik kanan Pipa Transmisi Utama > Tampilkan Profil Ketinggian.',
            effectIfChangedOrEmpty:
              'Membuka grafik elevasi tanah + elevasi ujung pipa beserta garis HGL/tekanan (detail lengkap di Modul 4).',
          },
          {
            name: 'Simpul Pipa (Vertices) > Tambah Simpul (Add Vertex) / Hapus Simpul / Selesai Ubah',
            inputType: 'Toolbar & Menu Konteks Simpul',
            status: 'Tombol Aksi',
            realisticExample: 'Klik kanan ruas pipa P-1 > Simpul Pipa (Vertices) > Tambah Simpul pada 3 titik tikungan jalan.',
            effectIfChangedOrEmpty:
              'Tambah Simpul (Add Vertex) menambah titik belokan baru (berwarna kuning saat dipilih). Hapus Simpul (Delete Vertex) menghapus titik kuning yang disorot. Selesai Ubah (Quit Editing / Escape) mengunci geometri dan otomatis menyinkronkan panjang pipa (m).',
          },
          {
            name: '20 Pintasan Keyboard Lengkap (Alat 1–8/M/B, Aksi & Modifikator Kanvas)',
            inputType: 'Referensi Pintasan Keyboard',
            status: 'Tombol Aksi',
            realisticExample: 'Tahan Ctrl+Klik saat menggambar pipa untuk menyambung ruas berantai tanpa memutus ujung, atau Shift+Klik untuk melewati potong pipa.',
            effectIfChangedOrEmpty:
              'Daftar lengkap 20 pintasan (1, M, B, 2–8, Ctrl+K, Ctrl+Z, Ctrl+Y, F5, Del/⌫, Esc, Enter, Shift+Klik, Ctrl+Klik, 2× Klik) dapat dilihat di Bantuan > Pintasan Keyboard maupun panel kanan saat belum ada aset dipilih.',
          },
        ],
      },
    ],
    troubleshooting: [
      {
        mistake: 'Klik kanan pipa tetapi menu Simpul Pipa (Vertices) dan Profil Ketinggian tidak muncul',
        whyItHappens:
          'Alat gambar yang aktif masih mode Tambah Pipa [5] atau Tambah Junction [2], atau kursor sedikit meleset dari badan garis pipa.',
        quickFix:
          'Tekan angka 1 (atau klik ikon kursor Pilih) dulu, zoom sedikit lebih dekat ke garis pipa, lalu klik kanan tepat di atas badan pipa.',
      },
      {
        mistake: 'Saat menarik Pipa atau Pompa, garis tidak mau berhenti di tujuan',
        whyItHappens:
          'Node akhir belum benar-benar kena titik snap node, atau masih berada di tengah proses penarikan polyline pipa.',
        quickFix:
          'Arahkan kursor tepat ke pusat lingkaran node tujuan sampai tersorot sebelum mengklik, atau tekan Escape untuk membatalkan tarikan yang menggantung.',
      },
      {
        mistake: 'Sudah menambah Simpul (Vertex) tapi panjang pipa di Inspector belum terhitung ulang di simulasi lama',
        whyItHappens:
          'Panjang pipa langsung dihitung saat klik Selesai Ubah (Quit Editing), tetapi hasil aliran/tekanan baru berubah setelah simulasi dijalankan ulang.',
        quickFix:
          'Klik Selesai Ubah terlebih dulu untuk mengunci belokan pipa, lalu tekan F5 (Simulasikan) agar hasil EPANET 2.2 menghitung rugi gesek sesuai panjang terbaru.',
      },
    ],
    tocSubItems: [
      'Dock 10 Alat Gambar (1–8, M, B), 20 Pintasan Keyboard & Undo/Redo (Ctrl+Z / Ctrl+Y)',
      'Cari Lokasi Wilayah BPS Indonesia, Koordinat Desimal & UTM',
      'Cari Aset Cepat (Ctrl+K) berdasarkan ID, Tag, atau Label Pelanggan',
      'Klik Kanan Pipa: Profil Ketinggian, Pilih Inspector & Editor Simpul (Vertices)',
      'Kontrol Zoom, Fit to Network, Basemap Cepat & HUD Elevasi/Koordinat',
    ],
  },

  /* =========================================================================
     MODUL 03: INSPECTOR ASET TUNGGAL & EDIT MASSAL (PANEL KANAN TAB ASET)
     ========================================================================= */
  {
    id: 'modul-3-asset-inspector',
    moduleNumber: 3,
    icon: 'sliders',
    title: 'Inspector Aset & Edit Massal (Junction, Pipa, Pompa, Katup, Tangki)',
    menuPath: 'Panel Kanan → Tab Aset (Klik 1 Aset atau Banyak Aset)',
    shortHook:
      'Semua angka teknis hidraulika—mulai dari elevasi node, diameter & material pipa, tipe kurva pompa, setelan katup PRV/PSV/FCV, hingga edit puluhan aset serentak—diatur dan dicek hasilnya di panel ini.',
    realFunction: {
      whenToOpen:
        'Buka Tab Aset di Panel Kanan begitu Anda ingin mengisi diameter pipa, kebutuhan air (demand) junction, tinggi air reservoir/tangki, daya pompa, maupun melihat angka hasil simulasi persis pada aset terpilih.',
      problemSolved:
        'Kesalahan mengisi diameter (misalnya tertukar inci dengan mm), salah memilih rumus pompa, atau lupa menyelaraskan elevasi node dengan permukaan tanah DEM bisa langsung dideteksi dan dikoreksi dari satu panel.',
      finalResult:
        'Seluruh atribut aset terisi akurat sesuai standar EPANET 2.2 dan kondisi lapangan PDAM, sehingga simulasi berjalan mulus dan angka Tekanan, Aliran, Kecepatan, serta Headloss tampil di baris paling bawah Inspector.',
    },
    steps: [
      {
        stepNumber: 1,
        title: 'Pilih satu aset untuk membuka kartu properti lengkapnya',
        exactClickAction:
          'Aktifkan alat Pilih [1], lalu klik salah satu Junction, Reservoir, Tangki, Pipa, Pompa, Katup, atau Titik Pelanggan di peta (atau pilih dari Ctrl+K). Pastikan tab Aset di Panel Kanan aktif.',
        systemResponse:
          'Panel Kanan langsung menampilkan ID dan tipe aset di bagian atas beserta deretan ikon aksi (Zoom, Balik Arah Pipa, Belah Pipa, Gambar Ulang, Sambung Ulang, Grafik, Hapus).',
      },
      {
        stepNumber: 2,
        title: 'Periksa grup Koneksi, Topologi Aktif, lalu isi Atribut Model',
        exactClickAction:
          'Klik judul grup Koneksi bila ingin melihat Node awal / Node akhir dan selisih elevasi (ΔZ) beserta tombol Sinkron DEM & Profil Ketinggian. Isi angka utama di grup Atribut model seperti Diameter (mm), Panjang (m), atau Kebutuhan langsung.',
        systemResponse:
          'Setiap angka yang diubah langsung tersimpan ke model jaringan secara real-time tanpa perlu menekan tombol Save per baris. Memilih Material Pipa otomatis mengisi nilai Kekasaran (C) sesuai standar.',
      },
      {
        stepNumber: 3,
        title: 'Cek angka Tekanan, Aliran & Kecepatan di Hasil Simulasi',
        exactClickAction:
          'Setelah menekan F5 (Simulasikan), gulir ke bagian paling bawah Tab Aset pada grup Hasil simulasi.',
        systemResponse:
          'Untuk Node tampil Tekanan, Hydraulic Head, Demand Aktual, dan Umur Air/Kualitas. Untuk Pipa tampil Aliran, Kecepatan, Kehilangan tekanan unit, Headloss, Kebocoran, Status aktual, dan Faktor gesekan.',
      },
      {
        stepNumber: 4,
        title: 'Edit banyak aset sekaligus atau gabung 2 Junction',
        exactClickAction:
          'Pilih minimal 2 aset memakai Pilih Area [M] atau Ctrl + klik. Klik tombol filter tipe (misal Pipa: 12) bila ingin mengerucutkan jenis aset, isi angka baru lalu klik Set Diameter / Set Kekasaran / Buka Semua Link.',
        systemResponse:
          'Seluruh aset yang dipilih diperbarui serentak. Jika yang dipilih tepat 2 Junction, tombol Gabungkan dua sambungan muncul untuk melebur keduanya.',
      },
    ],
    carousel: {
      markerLabel: '[CAROUSEL SCREENSHOT: Langkah 1 - 4]',
      title: 'Tampilan Inspector Aset Pipa, Hasil Simulasi & Koneksi Multi-Aset',
      slides: [
        {
          id: 'm3-s1',
          stepBadge: 'Langkah 1',
          src: './assets/help/help-inspector.png',
          alt: 'Panel Kanan Tab Aset menampilkan detail pipa P-01 lengkap',
          screenArea: 'Panel Kanan > Tab Aset dengan grup Koneksi, Atribut model, Kebocoran & Hasil simulasi',
          annotations: [
            {
              stepNum: 1,
              xPct: 76.0,
              yPct: 10.0,
              wPct: 7.9,
              hPct: 4.8,
              label: 'Pindah Tab Aset / Peta',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 2,
              xPct: 83.8,
              yPct: 16.6,
              wPct: 15.2,
              hPct: 3.3,
              label: 'Ikon Aksi: Zoom, Balik, Belah, Grafik, Hapus',
              arrowFrom: 'left',
            },
            {
              stepNum: 3,
              xPct: 76.2,
              yPct: 38.2,
              wPct: 22.7,
              hPct: 33.9,
              label: 'Atribut Pipa (Status, Diameter, Material, C)',
              arrowFrom: 'left',
            },
          ],
          caption:
            'Saat 1 pipa dipilih, seluruh tombol aksi geometri tampil di header panel dan kolom isian utama tersusun rapi dari Status awal hingga Kekasaran.',
        },
        {
          id: 'm3-s2',
          stepBadge: 'Langkah 2',
          src: './assets/help/help-elevation-profile.png',
          alt: 'Grup Koneksi di Inspector menampilkan Sinkron DEM dan tombol Profil Ketinggian',
          screenArea: 'Bagian kanan layar memperlihatkan panel Koneksi Pipa P-01 yang dibuka',
          annotations: [
            {
              stepNum: 1,
              xPct: 76.2,
              yPct: 23.4,
              wPct: 22.7,
              hPct: 23.5,
              label: 'Info ΔZ, Kelandaian %, Sinkron DEM & Profil Ketinggian',
              arrowFrom: 'left',
            },
          ],
          caption:
            'Grup Koneksi menampilkan node awal-akhir, selisih tinggi ujung pipa (ΔZ), kelandaian (%), tombol cepat Sinkron DEM, serta tombol merah Profil Ketinggian.',
        },
        {
          id: 'm3-s3',
          stepBadge: 'Langkah 3',
          src: './assets/help/help-inspector-bottom.png',
          alt: 'Bagian bawah Asset Inspector menampilkan Kebocoran, Kualitas, dan Hasil simulasi',
          screenArea: 'Panel Kanan Tab Aset digulir ke bawah menampilkan Kebocoran, Kualitas & Hasil simulasi',
          annotations: [
            {
              stepNum: 1,
              xPct: 76.2,
              yPct: 37.8,
              wPct: 22.7,
              hPct: 18.1,
              label: 'Input Kebocoran & Kualitas Air per Pipa',
              arrowFrom: 'left',
            },
            {
              stepNum: 2,
              xPct: 76.2,
              yPct: 57.1,
              wPct: 22.7,
              hPct: 31.5,
              label: 'Hasil Simulasi: Aliran, Kecepatan, Headloss, Status',
              arrowFrom: 'left',
            },
          ],
          caption:
            'Kolom Kebocoran dan Kualitas Air berada tepat di atas Hasil Simulasi. Setelah simulasi berjalan, angka Aliran (10.50 l/s), Kecepatan (0.59 m/s), dan Kehilangan Head otomatis terisi.',
        },
        {
          id: 'm3-s4',
          stepBadge: 'Langkah 4',
          src: './assets/help/help-sim-canvas.png',
          alt: 'Dock alat seleksi Pilih, Pilih Area, dan Telusuri di kanvas hasil simulasi',
          screenArea: 'Dock alat gambar atas untuk alat Pilih [1], Pilih Area [M], dan Telusuri [B]',
          annotations: [
            {
              stepNum: 1,
              xPct: 15.7,
              yPct: 12.1,
              wPct: 7.8,
              hPct: 4.0,
              label: 'Pilih [1], Pilih Area [M] & Telusuri [B]',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 2,
              xPct: 4.4,
              yPct: 18.0,
              wPct: 11.3,
              hPct: 43.0,
              label: 'Legenda Tekanan & Aliran live di peta',
              arrowFrom: 'right',
            },
          ],
          caption:
            'Gunakan alat Pilih Area [M] atau Ctrl + klik beberapa aset sekaligus untuk memunculkan panel Edit Massal atau tombol Gabungkan dua sambungan.',
        },
      ],
    },
    controlGroups: [
      {
        groupTitle: 'A. Tombol Aksi Cepat di Header Inspector (Saat 1 Aset Dipilih)',
        items: [
          {
            name: 'Zoom ke Aset / Balik Arah Pipa (Reverse) / Belah Pipa (Split)',
            inputType: 'Tombol Ikon Header',
            status: 'Tombol Aksi',
            realisticExample: 'Klik Belah Pipa pada pipa sepanjang 400 m untuk menyisipkan junction cabang baru tepat di tengah.',
            effectIfChangedOrEmpty:
              'Balik Arah menukar node awal ↔ node akhir (berguna bila aliran atau Check Valve terbalik). Belah Pipa membagi 1 pipa jadi 2 ruas dengan junction baru dan elevasi DEM otomatis.',
          },
          {
            name: 'Gambar Ulang Pipa (Redraw) / Sambung Ulang (Reconnect) / Buka Grafik / Hapus',
            inputType: 'Tombol Ikon Header',
            status: 'Tombol Aksi',
            realisticExample: 'Klik Sambung Ulang jika ujung pipa perlu dipindahkan dari J-4 ke J-5 tanpa menggambar ulang.',
            effectIfChangedOrEmpty:
              'Buka Grafik membuka grafik waktu aset di panel bawah. Hapus menghapus node sekaligus link yang menempel padanya.',
          },
        ],
      },
      {
        groupTitle: 'B. Atribut Pipa (Pipe), Kebocoran & Kualitas',
        items: [
          {
            name: 'Status awal (Pipa)',
            inputType: 'Dropdown Pilihan',
            status: 'Wajib diisi',
            realisticExample: 'Biarkan Open untuk pipa normal; pilih CV bila pipa keluar dari rumah pompa.',
            effectIfChangedOrEmpty:
              'Menentukan apakah pipa boleh mengalir dua arah, tertutup total, atau hanya searah.',
            optionsComparison: [
              {
                optionName: 'Open (Terbuka)',
                meaningAndBehavior: 'Air bebas mengalir dua arah mengikuti selisih hydraulic head.',
                whenToChoose: 'Pilihan standar untuk hampir seluruh pipa distribusi & transmisi.',
              },
              {
                optionName: 'Closed (Tertutup)',
                meaningAndBehavior: 'Menutup aliran pipa secara penuh pada jam ke-0 (seperti gate valve ditutup).',
                whenToChoose: 'Pilih untuk simulasi isolasi zona, perbaikan pipa bocor, atau pipa cadangan.',
              },
              {
                optionName: 'CV (Check Valve)',
                meaningAndBehavior: 'Air hanya diizinkan mengalir dari Node awal menuju Node akhir; jika tekanan balik lebih tinggi, pipa otomatis menutup.',
                whenToChoose: 'Wajib dipakai tepat di pipa keluaran pompa atau batas agar air kota tidak tersedot balik.',
              },
            ],
          },
          {
            name: 'Diameter (mm) · Panjang (m) · tombol m↔ft · Kekasaran · Koef. rugi',
            inputType: 'Angka + Toggle Satuan',
            status: 'Wajib diisi',
            realisticExample: 'Diameter 150 mm, Panjang 240 m, Kekasaran 140 (H-W), Koef. rugi minor 0.5.',
            effectIfChangedOrEmpty:
              'Diameter terlalu kecil membuat kecepatan melonjak (>2.5 m/s) dan tekanan ujung anjlok. Klik tombol m↔ft bila ingin mengetik panjang dalam satuan kaki tanpa mengubah setting global.',
          },
          {
            name: 'Material Pipa & Tahun pemasangan',
            inputType: 'Dropdown Preset + Angka Tahun',
            status: 'Opsional',
            realisticExample: 'Pilih "PVC SNI (C=140)" dengan Tahun pemasangan "2018".',
            effectIfChangedOrEmpty:
              'Memilih material otomatis menyarankan dan memperbarui nilai Kekasaran (C/k/n). Mengisi Tahun pemasangan membantu kalkulasi faktor usia pipa dan tombol Terapkan saran kekasaran.',
          },
          {
            name: 'Area kebocoran (mm²/100 m) & Perluasan kebocoran (mm²/m)',
            inputType: 'Angka',
            status: 'Opsional',
            realisticExample: 'Isi 12 mm²/100 m untuk mensimulasikan jaringan pipa tua dengan tingkat kehilangan air tinggi.',
            effectIfChangedOrEmpty:
              'Jika diisi > 0, Indopanet menghitung kebocoran fisik berbasis tekanan (FAVAD) di node ujung pipa sehingga debit kehilangan air muncul terpisah di Hasil Simulasi.',
          },
        ],
      },
      {
        groupTitle: 'C. Atribut Node (Junction, Reservoir, Tangki)',
        items: [
          {
            name: 'Elevasi (m / ft) · tombol Ambil DEM · Koef. emiter',
            inputType: 'Angka + Tombol Aksi',
            status: 'Wajib diisi',
            realisticExample: 'Klik Ambil DEM untuk mengisi elevasi 742.5 m pada junction puncak bukit.',
            effectIfChangedOrEmpty:
              'Tekanan = Head - Elevasi. Bila elevasi salah 10 meter saja, hasil tekanan langsung meleset 10 m (1 bar). Koef. emiter dipakai untuk memodelkan hidran/kebocoran titik (Q = K·P^exp).',
          },
          {
            name: 'Kebutuhan langsung (Demand) & Pola kebutuhan + "+ Tambah kebutuhan langsung"',
            inputType: 'Angka + Dropdown Pattern',
            status: 'Opsional',
            realisticExample: 'Isi Kebutuhan langsung "1.8" LPS dengan Pola "PAT_DOMESTIK".',
            effectIfChangedOrEmpty:
              'Dikalikan dengan nilai jam pada Pattern dan Pengali Global. Klik "+ Tambah kebutuhan langsung" bila satu simpul melayani lebih dari satu jenis konsumen (misal Domestik + Industri).',
          },
          {
            name: 'Reservoir: Total Head & Pola Head',
            inputType: 'Angka + Dropdown Pattern',
            status: 'Wajib diisi',
            realisticExample: 'Isi Total Head "765" m jika muka air kolam reservoir berada 5 m di atas elevasi tanah 760 m.',
            effectIfChangedOrEmpty:
              'Reservoir dianggap sumber tak terbatas dengan muka air tetap sebesar Total Head (atau berfluktuasi mengikuti Pola Head).',
          },
          {
            name: 'Tangki (Tank): Level awal, Diameter, Level min, Level maks, Volume min, Kurva volume',
            inputType: 'Angka + Dropdown Kurva',
            status: 'Wajib diisi',
            realisticExample: 'Diameter 12 m, Level min 0.5 m, Level awal 3.0 m, Level maks 5.0 m.',
            effectIfChangedOrEmpty:
              'Saat simulasi EPS multi-jam, elevasi muka air tangki naik saat terisi dan turun saat dipakai warga. Jika menyentuh Level min atau maks, pipa masuk/keluar otomatis terkunci kecuali Dapat Meluap dicentang.',
          },
          {
            name: 'Model Tangki: Dapat Meluap & Model Pencampuran (Mixing Model)',
            inputType: 'Checkbox + Dropdown + Angka',
            status: 'Opsional',
            realisticExample: 'Biarkan MIXED untuk analisis standar, atau pilih FIFO untuk menelusuri umur air pertama masuk-pertama keluar.',
            effectIfChangedOrEmpty:
              'Hanya mempengaruhi simulasi kualitas air (Usia Air / Klorin) serta perilaku penuhnya tangki.',
            optionsComparison: [
              {
                optionName: 'MIXED (Tercampur Sempurna)',
                meaningAndBehavior: 'Semua air masuk langsung tercampur rata di seluruh isi tangki.',
                whenToChoose: 'Pilihan standar untuk tangki beton/baja berukuran sedang.',
              },
              {
                optionName: '2COMP (Dua Kompartemen)',
                meaningAndBehavior: 'Tangki dibagi dua zona (zona aktif masuk-keluar & zona mati) menggunakan Mixing Fraction (0–1).',
                whenToChoose: 'Pilih untuk tangki besar yang sering terjadi zona mengendap (stagnasi) di sudut tangki.',
              },
              {
                optionName: 'FIFO (First In First Out)',
                meaningAndBehavior: 'Air mengalir seperti aliran sumbat: air yang masuk paling awal keluar paling awal.',
                whenToChoose: 'Pilih untuk tangki panjang bersekat/baffle.',
              },
              {
                optionName: 'LIFO (Last In First Out)',
                meaningAndBehavior: 'Air baru masuk di atas langsung keluar lagi di siklus pakai berikutnya.',
                whenToChoose: 'Pilih untuk tangki tinggi dengan satu pipa masuk-keluar di bagian dasar.',
              },
            ],
          },
        ],
      },
      {
        groupTitle: 'D. Atribut Pompa (Pump) & Katup (Valve)',
        items: [
          {
            name: 'Mode Kurva Pompa (Tipe Pompa) & Pustaka Pompa',
            inputType: 'Dropdown Pilihan',
            status: 'Wajib diisi',
            realisticExample: 'Pilih "Kurva 3-Titik" dengan Shutoff Head 60 m, Design Flow 40 LPS, Design Head 45 m, Max Flow 80 LPS.',
            effectIfChangedOrEmpty:
              'Mengatur bagaimana head dorong pompa turun seiring naiknya debit aliran.',
            optionsComparison: [
              {
                optionName: 'Kurva 1-Titik (1-point)',
                meaningAndBehavior: 'Cukup masukkan 1 titik operasi (Design Flow & Design Head); EPANET otomatis membentuk kurva parabola (shutoff 1.33×Head, max flow 2×Flow).',
                whenToChoose: 'Pilih saat baru punya spek brosur singkat pompa "kapasitas X LPS, head Y meter".',
              },
              {
                optionName: 'Kurva 3-Titik (3-point)',
                meaningAndBehavior: 'Memakai 3 titik presisi: Shutoff Head (Q=0), Titik Desain (Q,H), dan Aliran Maksimum.',
                whenToChoose: 'Pilih saat punya grafik H-Q dari pabrikan pompa.',
              },
              {
                optionName: 'Daya Konstan (constant-power)',
                meaningAndBehavior: 'Menyalurkan daya kW konstan sehingga bila debit membesar, head mengecil.',
                whenToChoose: 'Cocok untuk analisis awal kapasitas pompa atau studi kelayakan daya motor.',
              },
              {
                optionName: 'Kurva Kustom (custom-curve)',
                meaningAndBehavior: 'Menggunakan ID Kurva PUMP multi-titik yang dibuat di menu Data Operasional > Kurva.',
                whenToChoose: 'Pilihan paling akurat untuk pompa nyata dengan banyak titik pengujian.',
              },
            ],
          },
          {
            name: 'Tipe Katup (Valve Type) · Status awal · Setting · Koef. rugi',
            inputType: 'Dropdown Pilihan + Angka',
            status: 'Wajib diisi',
            realisticExample: 'Pilih "PRV", Status "Active", Diameter 150 mm, Setting "25" (meter tekanan hilir).',
            effectIfChangedOrEmpty:
              'Memilih jenis katup menentukan arti angka di kolom Setting (apakah meter tekanan, debit LPS, atau koefisien rugi).',
            optionsComparison: [
              {
                optionName: 'PRV (Pressure Reducing Valve)',
                meaningAndBehavior: 'Menurunkan dan membatasi tekanan di hilir agar tidak melebihi nilai Setting (meter/psi/kPa).',
                whenToChoose: 'Wajib dipasang pada zona lembah curam supaya pipa rumah warga tidak pecah bertekanan >60 m.',
              },
              {
                optionName: 'PSV (Pressure Sustaining Valve)',
                meaningAndBehavior: 'Menahan tekanan di hulu katup supaya tidak drop di bawah nilai Setting.',
                whenToChoose: 'Pilih sebelum percabangan kampung bukit agar pengguna dataran tinggi tidak kehilangan air saat lembah membuka penuh.',
              },
              {
                optionName: 'PBV (Pressure Breaker Valve)',
                meaningAndBehavior: 'Memaksa kehilangan tekanan tetap sebesar angka Setting melintasi katup.',
                whenToChoose: 'Pilih bila ada alat pemecah tekanan dengan selisih head tetap.',
              },
              {
                optionName: 'FCV (Flow Control Valve)',
                meaningAndBehavior: 'Membatasi aliran maksimal yang lewat sebesar nilai Setting (dalam unit aliran aktif, misal LPS).',
                whenToChoose: 'Pilih pada jalur transfer antar-wilayah untuk membatasi jatah debit maksimal.',
              },
              {
                optionName: 'TCV (Throttle Control Valve)',
                meaningAndBehavior: 'Mensimulasikan katup yang dibuka sebagian dengan nilai Setting sebagai koefisien rugi minor K.',
                whenToChoose: 'Pilih saat memodelkan gate valve / butterfly valve yang sengaja dicekik sebagian.',
              },
              {
                optionName: 'GPV (General Purpose Valve)',
                meaningAndBehavior: 'Memakai kurva HEADLOSS dari Data Operasional untuk hubungan aliran-kerugian khusus.',
                whenToChoose: 'Dipakai untuk sumur dalam, backflow preventer, atau turbin pembangkit mini.',
              },
            ],
          },
        ],
      },
      {
        groupTitle: 'E. Edit Massal Multi-Aset & Gabung Junction',
        items: [
          {
            name: 'Filter Tipe Aset & Gabungkan 2 Junction (Merge)',
            inputType: 'Tombol Filter + Aksi',
            status: 'Tombol Aksi',
            realisticExample: 'Klik 2 junction yang berimpitan berjarak 0.2 m > klik Gabungkan dua sambungan.',
            effectIfChangedOrEmpty:
              'Menggabungkan dua titik menjadi satu, menjumlahkan demand keduanya, serta menyambung ulang semua pipa terkait otomatis.',
          },
          {
            name: 'Aktifkan/Nonaktifkan Topologi · Set Elevasi · Diameter · Kekasaran · Zone/Tag · Buka/Tutup Semua',
            inputType: 'Input Angka + Tombol Set Massal',
            status: 'Tombol Aksi',
            realisticExample: 'Isi 100 di kolom diameter massal lalu klik Set Diameter (mm) untuk 25 pipa tersier terpilih.',
            effectIfChangedOrEmpty:
              'Langsung menimpa properti seluruh aset bertipe sesuai yang sedang terseleksi sekaligus.',
          },
        ],
      },
    ],
    troubleshooting: [
      {
        mistake: 'Simulasi berhasil, tetapi nilai di bagian Hasil simulasi tetap tertulis "Tidak tersedia"',
        whyItHappens:
          'Aset tersebut berada dalam status Nonaktif (kotak centang Diaktifkan di Topologi Aktif belum dicentang), atau Anda baru menggambar aset baru sesudah simulasi terakhir.',
        quickFix:
          'Pastikan kotak Diaktifkan tercentang, lalu tekan F5 (Simulasikan) sekali lagi untuk menghitung aset baru.',
      },
      {
        mistake: 'Tekanan di PRV atau pompa memunculkan nilai aneh / error saat simulasi',
        whyItHappens:
          'Arah node awal → node akhir pada Katup atau Pompa terpasang terbalik, atau nilai Setting PRV lebih tinggi dari tekanan sumber.',
        quickFix:
          'Lihat panah aliran / Node awal-akhir di Inspector, lalu klik ikon Balik Arah Pipa (Reverse) di header Tab Aset jika terbalik.',
      },
    ],
    tocSubItems: [
      'Aksi Header Inspector: Zoom, Reverse/Balik, Split/Belah, Redraw, Reconnect, Grafik',
      'Atribut Pipa: Status (Open/Closed/CV), Diameter, Material Preset, Kebocoran & Kualitas',
      'Atribut Node: Junction, Reservoir, Tangki (Mixing Model MIXED/2COMP/FIFO/LIFO)',
      'Pompa (1-Point, 3-Point, Daya Konstan, Kurva Kustom) & Katup (PRV/PSV/PBV/FCV/TCV/GPV)',
      'Edit Massal Multi-Aset & Penggabungan Dua Junction Berdekatan',
    ],
  },

  /* =========================================================================
     MODUL 04: PROFIL KETINGGIAN PIPA, SINKRON DEM/UTM & PASANG NODE INTERAKTIF
     ========================================================================= */
  {
    id: 'modul-4-elevation-profile',
    moduleNumber: 4,
    icon: 'mountain',
    title: 'Profil Ketinggian Pipa, Titik Maks (Air-Lock) & Pasang Node',
    menuPath: 'Klik Kanan Pipa → Tampilkan Profil Ketinggian (atau Inspector → Koneksi → Profil Ketinggian)',
    shortHook:
      'Sebelum membeli pipa atau memasang Air Valve di lapangan, lihat dulu potongan memanjang tanah di sepanjang pipa, cari titik puncak bukit (Titik Maks), dan belah pipa tepat di puncaknya langsung dari grafik.',
    realFunction: {
      whenToOpen:
        'Buka fitur ini setiap kali Anda merencanakan pipa transmisi dari sumber ke bak penampung, melewati perbukitan atau lembah, atau ingin memastikan air masih mampu naik melewati puncak bukit.',
      problemSolved:
        'Pipa yang terlihat mulus dari peta 2D sering ternyata melewati bukit tinggi di tengah ruas sehingga memicu kantong udara (air-lock) atau tekanan negatif jika tidak dipecah dengan node baru atau diberi Air Valve.',
      finalResult:
        'Anda memperoleh grafik penampang memanjang elevasi tanah vs garis HGL hidrolik lengkap dengan kemiringan (%), elevasi tertinggi (Titik Maks), dan kemampuan membelah pipa menjadi dua ruas ber-elevasi DEM instan.',
    },
    steps: [
      {
        stepNumber: 1,
        title: 'Buka jendela Profil Ketinggian untuk pipa yang dipilih',
        exactClickAction:
          'Klik kanan pada pipa di peta lalu klik Tampilkan Profil Ketinggian, atau pilih pipa lalu buka grup Koneksi di Panel Kanan dan klik tombol merah Profil Ketinggian.',
        systemResponse:
          'Jendela mengambang Profil Ketinggian muncul di atas peta dengan judul ID pipa (misal P-1 (R-1 -> J-1)) menampilkan garis profil tanah DEM di sepanjang jalur pipa.',
      },
      {
        stepNumber: 2,
        title: 'Selaraskan elevasi node dan proyeksi UTM lokal',
        exactClickAction:
          'Klik tombol biru Sinkron DEM bila tombol menunjukkan elevasi ujung belum cocok dengan DEM aktif. Klik Sinkron UTM untuk memastikan jarak dan koordinat Easting/Northing memakai zona UTM wilayah tersebut.',
        systemResponse:
          'Elevasi Node awal dan Node akhir otomatis diperbarui mengikuti ketinggian DEM tanah dan garis profil langsung menyesuaikan.',
      },
      {
        stepNumber: 3,
        title: 'Temukan puncak bukit dengan Titik Maks atau pasang Junction dengan Pasang Node',
        exactClickAction:
          'Arahkan kursor di sepanjang kurva untuk membaca detail elevasi & kelandaian di tooltip hitam. Klik Titik Maks untuk mengunci titik tertinggi, atau klik Pasang Node lalu klik titik mana pun di kurva profil.',
        systemResponse:
          'Mode Titik Maks menyorot lokasi puncak bukit beserta marker di peta. Mode Pasang Node langsung membelah pipa asli menjadi 2 ruas dengan Junction baru terpasang tepat di titik koordinat & elevasi yang Anda klik.',
      },
    ],
    carousel: {
      markerLabel: '[CAROUSEL SCREENSHOT: Langkah 1 - 4]',
      title: 'Profil Ketinggian Memanjang, Sinkron DEM/UTM, Titik Maks & Pasang Node',
      slides: [
        {
          id: 'm4-s1',
          stepBadge: 'Langkah 1',
          src: './assets/help/help-pipe-context.png',
          alt: 'Membuka Profil Ketinggian lewat klik kanan di atas pipa',
          screenArea: 'Menu klik-kanan di atas garis pipa P-1',
          annotations: [
            {
              stepNum: 1,
              xPct: 39.1,
              yPct: 56.5,
              wPct: 17.3,
              hPct: 4.0,
              label: 'Klik Tampilkan Profil Ketinggian',
              arrowFrom: 'right',
            },
          ],
          caption:
            'Cara tercepat melihat penampang elevasi suatu ruas pipa: klik kanan pipa di kanvas peta lalu pilih Tampilkan Profil Ketinggian.',
        },
        {
          id: 'm4-s2',
          stepBadge: 'Langkah 2',
          src: './assets/help/help-elevation-profile.png',
          alt: 'Tombol Sinkron DEM, Sinkron UTM, Titik Maks, dan Pasang Node pada dialog Profil Ketinggian',
          screenArea: 'Baris kontrol atas di dalam jendela Profil Ketinggian',
          annotations: [
            {
              stepNum: 1,
              xPct: 10.4,
              yPct: 47.0,
              wPct: 14.0,
              hPct: 2.8,
              label: 'Sinkron DEM / Selaras',
              arrowFrom: 'top',
            },
            {
              stepNum: 2,
              xPct: 24.8,
              yPct: 46.9,
              wPct: 9.5,
              hPct: 3.1,
              label: 'UTM 48S Selaras (Sinkron UTM)',
              arrowFrom: 'top',
            },
            {
              stepNum: 3,
              xPct: 34.8,
              yPct: 47.0,
              wPct: 14.0,
              hPct: 2.8,
              label: 'Titik Maks (Puncak Bukit)',
              arrowFrom: 'top',
            },
            {
              stepNum: 4,
              xPct: 49.2,
              yPct: 47.0,
              wPct: 7.9,
              hPct: 2.8,
              label: 'Pasang Node (Belah Pipa)',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Empat tombol utama di bagian atas grafik: Sinkron DEM untuk menyamakan elevasi ujung, Sinkron UTM untuk kalibrasi proyeksi, Titik Maks untuk mencari puncak, dan Pasang Node untuk menyisipkan junction baru.',
        },
        {
          id: 'm4-s3',
          stepBadge: 'Langkah 3',
          src: './assets/help/help-elevation-profile.png',
          alt: 'Grafik SVG Profil Ketinggian dengan tooltip elevasi, jarak, kelandaian, dan koordinat UTM',
          screenArea: 'Area kurva SVG dengan kartu tooltip gelap saat hover',
          annotations: [
            {
              stepNum: 1,
              xPct: 10.2,
              yPct: 58.9,
              wPct: 58.0,
              hPct: 20.0,
              label: 'Kurva Elevasi Tanah vs Profil Ujung Pipa & Tooltip UTM',
              arrowFrom: 'top',
            },
            {
              stepNum: 2,
              xPct: 87.9,
              yPct: 43.1,
              wPct: 10.3,
              hPct: 2.8,
              label: 'Atau buka dari tombol di Inspector Koneksi',
              arrowFrom: 'left',
            },
          ],
          caption:
            'Gerakkan kursor di sepanjang kurva untuk melihat tinggi elevasi tanah (m), jarak dari awal pipa, persentase kelandaian, serta koordinat Lat/Lng & UTM Easting/Northing secara real-time.',
        },
        {
          id: 'm4-s4',
          stepBadge: 'Langkah 4',
          src: './assets/help/help-elevation-profile.png',
          alt: 'Kartu ringkasan statistik di bagian bawah Profil Ketinggian',
          screenArea: 'Kartu metrik dasar jendela (Jarak, Elevasi Awal-Akhir, Maks, Min) dan tombol tutup',
          annotations: [
            {
              stepNum: 1,
              xPct: 57.6,
              yPct: 47.0,
              wPct: 1.9,
              hPct: 3.0,
              label: 'Tutup Dialog Profil',
              arrowFrom: 'right',
            },
            {
              stepNum: 2,
              xPct: 10.2,
              yPct: 82.4,
              wPct: 58.0,
              hPct: 5.0,
              label: 'Ringkasan Koordinat Mulai-Akhir & UTM',
              arrowFrom: 'bottom',
            },
          ],
          caption:
            'Anda juga dapat memperbesar jendela profil ke ukuran penuh lewat ikon pojok kanan atas panel agar pembacaan puncak bukit dan penempatan node lebih presisi.',
        },
      ],
    },
    controlGroups: [
      {
        groupTitle: 'Semua Kontrol di Jendela Profil Ketinggian',
        items: [
          {
            name: 'Sinkron DEM (DEM Selaras)',
            inputType: 'Tombol Aksi Status',
            status: 'Tombol Aksi',
            realisticExample: 'Klik saat tombol masih berwarna kuning/biru karena elevasi node lama berbeda dengan kontur DEM baru.',
            effectIfChangedOrEmpty:
              'Mengambil elevasi tanah dari sumber DEM aktif untuk node awal dan node akhir pipa lalu memperbarui titik sambungan garis profil.',
          },
          {
            name: 'Sinkron UTM',
            inputType: 'Tombol Aksi',
            status: 'Tombol Aksi',
            realisticExample: 'Klik saat sedang bekerja di proyek Kalimantan Timur agar zona UTM terkunci ke 50S / 50N.',
            effectIfChangedOrEmpty:
              'Menghitung ulang proyeksi zona UTM alami dari lokasi pipa dan menyimpannya ke pengaturan koordinat proyek.',
          },
          {
            name: 'Titik Maks',
            inputType: 'Tombol Mode Sorot',
            status: 'Tombol Aksi',
            realisticExample: 'Klik Titik Maks pada pipa transmisi berbukit untuk menandai lokasi calon pemasangan Air Valve.',
            effectIfChangedOrEmpty:
              'Memindahkan penanda aktif ke titik dengan elevasi tertinggi sepanjang ruas pipa dan menampilkan ringkasan tinggi + koordinatnya.',
          },
          {
            name: 'Pasang Node',
            inputType: 'Tombol Mode Interaktif',
            status: 'Tombol Aksi',
            realisticExample: 'Aktifkan Pasang Node, klik titik di puncak bukit pada jarak 185 m, maka P-1 langsung terbelah menjadi P-1 dan P-2.',
            effectIfChangedOrEmpty:
              'Saat aktif (berwarna oranye/merah menyala), klik di mana saja pada grafik langsung memecah pipa menjadi dua ruas dan menanam satu Junction baru lengkap dengan elevasi DEM tepat di koordinat titik klik.',
          },
          {
            name: 'Kurva SVG Interaktif & Tooltip Geospasial',
            inputType: 'Grafik Interaktif',
            status: 'Otomatis / Baca Saja',
            realisticExample: 'Arahkan mouse ke jarak 120 m untuk mengecek kemiringan jalan (+8.4%).',
            effectIfChangedOrEmpty:
              'Menggerakkan pin penanda di peta utama secara sinkron dengan posisi kursor pada grafik profil.',
          },
          {
            name: 'Ikon Perbesar (Expand) & Tutup (X)',
            inputType: 'Tombol Jendela',
            status: 'Tombol Aksi',
            realisticExample: 'Klik ikon panah menyebar untuk melebarkannya pada pipa transmisi jarak jauh (>2 km).',
            effectIfChangedOrEmpty:
              'Mengubah ukuran jendela Profil Ketinggian antara mode ringkas di bawah atau panel lebar penuh.',
          },
        ],
      },
    ],
    troubleshooting: [
      {
        mistake: 'Kurva profil terlihat datar lurus meskipun di peta wilayahnya berbukit',
        whyItHappens:
          'Panjang pipa masih sangat pendek (<20 m) dalam resolusi DEM 30m, atau Anda memakai peta tanpa data DEM lokal dan belum mengganti sumber DEM.',
        quickFix:
          'Buka Panel Kanan > Tab Peta > Elevasi & DEM, coba ganti sumber ke Copernicus DEM 30m (Daring) atau unggah file DEM lokal (.asc/.xyz/.tif) proyek Anda, lalu klik Sinkron DEM.',
      },
      {
        mistake: 'Sudah mengklik di grafik tapi tidak ada node baru yang terpasang',
        whyItHappens:
          'Tombol mode Pasang Node di bagian atas jendela Profil Ketinggian belum diklik hingga menyala aktif.',
        quickFix:
          'Klik tombol Pasang Node terlebih dahulu sampai statusnya aktif, baru klik pada titik kurva yang ingin dipasangi junction.',
      },
    ],
    tocSubItems: [
      'Membuka Profil Ketinggian dari Klik Kanan Pipa atau Inspector Koneksi',
      'Menyelaraskan Elevasi Ujung Pipa dengan Sinkron DEM & Sinkron UTM',
      'Mencari Titik Puncak Bukit (Potensi Air-Lock) memakai Titik Maks',
      'Membelah Pipa & Menanam Junction Otomatis lewat Mode Pasang Node',
    ],
  },
];
