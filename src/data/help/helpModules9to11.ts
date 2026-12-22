import { HelpModuleDoc } from '../helpIndopanetTypes';

export const HELP_MODULES_9_TO_11: HelpModuleDoc[] = [
  /* =========================================================================
     MODUL 09: PANEL KIRI (TINJAUAN JARINGAN, KOLEKSI & SKRIP OTOMASI)
     ========================================================================= */
  {
    id: 'modul-9-left-review-collections-scripts',
    moduleNumber: 9,
    icon: 'folderTree',
    title: 'Panel Kiri: Tinjauan Jaringan (Audit Topologi), Koleksi & Skrip',
    menuPath: 'Bilah Ikon Kiri → Tinjauan Jaringan / Koleksi / Skrip',
    shortHook:
      'Sebelum menekan tombol Simulasikan atau mencetak laporan, bersihkan dulu cacat gambar (pipa nyaris nyambung, simpul terputus, pipa bersilangan tanpa node, diameter nol) dan simpan daftar blok pilihan atau skrip audit otomatis lewat 3 panel kiri ini.',
    realFunction: {
      whenToOpen:
        'Buka Tinjauan Jaringan setiap kali selesai menggambar jaringan baru atau baru mengimpor peta CAD/GIS dari luar. Buka Koleksi jika sering bekerja berulang kali di beberapa blok wilayah, dan buka Skrip untuk mengotomatiskan pengecekan atau edit atribut massal.',
      problemSolved:
        'Sebagian besar penyebab simulasi EPANET gagal atau hasilnya aneh pada pemula berasal dari pipa yang ujungnya meleset 1–2 meter tidak menempel pada junction, persimpangan T tanpa titik hubung, atau pipa dengan diameter/panjang masih kosong.',
      finalResult:
        'Topologi jaringan teraudit bersih dari node yatim (orphan) dan pipa putus, blok wilayah tersimpan rapi sebagai Koleksi sekali-klik, dan pekerjaan audit standar bisa dijalankan dalam 1 tombol Skrip.',
    },
    steps: [
      {
        stepNumber: 1,
        title: 'Buka Panel Kiri pada menu Tinjauan Jaringan dan jalankan Periksa',
        exactClickAction:
          'Klik ikon pertama di rel kiri (Tinjauan Jaringan), atur angka Toleransi kedekatan (m) misalnya "5", lalu klik tombol biru Periksa di kanan atas panel.',
        systemResponse:
          'Lima kategori pemeriksaan langsung dihitung real-time dan menampilkan angka jumlah temuan di setiap baris.',
      },
      {
        stepNumber: 2,
        title: 'Klik temuan untuk langsung men-zoom peta atau memperbaiki otomatis',
        exactClickAction:
          'Klik judul kategori yang angkanya > 0 (misal Aset Terisolasi, Cek Kedekatan, atau Pipa Bersilangan), lalu klik salah satu ID masalah yang tercantum.',
        systemResponse:
          'Peta langsung mengarah ke titik lokasi masalah yang disorot sehingga Anda bisa menyambungkan pipa, membelah persimpangan, atau membetulkan angka atributnya.',
      },
      {
        stepNumber: 3,
        title: 'Simpan grup aset berulang di tab Koleksi',
        exactClickAction:
          'Pilih beberapa pipa/node di kanvas (misal seluruh aset DMA Timur), klik ikon kedua di rel kiri (Koleksi), klik + Simpan Pilihan sebagai Koleksi, lalu beri nama.',
        systemResponse:
          'Koleksi tersimpan di proyek. Kapan pun diklik lagi di kemudian hari, aset-aset tersebut langsung terseleksi serentak tanpa perlu menggambar ulang area seleksi [M].',
      },
      {
        stepNumber: 4,
        title: 'Buat & jalankan Skrip JS audit/otomasi atau pakai Asisten Bahasa Natural',
        exactClickAction:
          'Klik ikon ketiga di rel kiri (Skrip). Ketik permintaan di kotak Asisten Skrip Bahasa Natural (misal "cari pipa kecepatan > 1.5 m/s") lalu klik Buat, atau pilih salah satu dari 17 Contoh Skrip di bawah, atau sunting langsung Editor JS lalu klik Jalankan.',
        systemResponse:
          'Kode dieksekusi di sandbox aman atas jaringan aktif memakai API network.trace, selection.set, ui.attachFile, commit, table, dan log. Hasilnya langsung tampil di Panel Bawah > Output Skrip serta tombol Modal untuk membuka Modal Eksekusi Skrip berlayar lebar.',
      },
    ],
    carousel: {
      markerLabel: '[CAROUSEL SCREENSHOT: Langkah 1 - 4]',
      title: 'Tinjauan Jaringan (5 Audit Topologi), Koleksi Seleksi & Skrip Otomasi',
      slides: [
        {
          id: 'm9-s1',
          stepBadge: 'Langkah 1',
          src: './assets/help/help-left-panel.png',
          alt: 'Panel Kiri menampilkan rel 3 ikon dan Tinjauan Jaringan beserta tombol Periksa',
          screenArea: 'Rel ikon kiri dan laci Tinjauan Jaringan dengan input Toleransi kedekatan & tombol Periksa',
          annotations: [
            {
              stepNum: 1,
              xPct: 0.4,
              yPct: 10.9,
              wPct: 2.6,
              hPct: 13.6,
              label: '3 Ikon Rel Kiri: Tinjauan, Koleksi, Skrip',
              arrowFrom: 'right',
            },
            {
              stepNum: 2,
              xPct: 19.2,
              yPct: 11.3,
              wPct: 5.5,
              hPct: 3.1,
              label: 'Tombol Periksa (Jalankan Audit)',
              arrowFrom: 'left',
            },
            {
              stepNum: 3,
              xPct: 19.8,
              yPct: 26.3,
              wPct: 5.0,
              hPct: 2.8,
              label: 'Atur Toleransi Kedekatan (meter)',
              arrowFrom: 'left',
            },
          ],
          caption:
            'Gunakan rel paling kiri untuk berpindah antara Tinjauan Jaringan, Koleksi, dan Skrip. Klik Periksa di pojok kanan atas panel untuk memindai seluruh kesalahan topologi.',
        },
        {
          id: 'm9-s2',
          stepBadge: 'Langkah 2',
          src: './assets/help/help-left-panel.png',
          alt: 'Lima kategori pemeriksaan pada Tinjauan Jaringan',
          screenArea: 'Daftar 5 cek audit topologi pada Tinjauan Jaringan',
          annotations: [
            {
              stepNum: 1,
              xPct: 4.5,
              yPct: 31.7,
              wPct: 20.2,
              hPct: 39.3,
              label: '7 Audit: Terisolasi, Kedekatan, Bersilangan, Konektivitas, Validasi, SPAM, Skeletonisasi',
              arrowFrom: 'right',
            },
          ],
          caption:
            'Kelima pemeriksaan mendeteksi: node menggantung tanpa pipa (Terisolasi), ujung pipa nyaris menyentuh node lain (Kedekatan), pipa bersilangan tanpa node, pulau jaringan tanpa sumber, serta atribut tidak wajar.',
        },
        {
          id: 'm9-s3',
          stepBadge: 'Langkah 3',
          src: './assets/help/help-left-scripts.png',
          alt: 'Panel Skrip Otomasi menampilkan Asisten Bahasa Natural, Editor JS, dan 17 Contoh Skrip',
          screenArea: 'Panel Kiri > Tab Skrip Otomasi lengkap dengan tombol Jalankan & 17 Contoh Skrip',
          annotations: [
            {
              stepNum: 1,
              xPct: 18.6,
              yPct: 11.3,
              wPct: 6.2,
              hPct: 3.1,
              label: 'Tombol Jalankan Skrip',
              arrowFrom: 'left',
            },
            {
              stepNum: 2,
              xPct: 4.4,
              yPct: 20.0,
              wPct: 20.5,
              hPct: 3.3,
              label: 'Asisten Skrip Bahasa Natural + Buat',
              arrowFrom: 'right',
            },
            {
              stepNum: 3,
              xPct: 4.4,
              yPct: 31.1,
              wPct: 20.5,
              hPct: 14.6,
              label: 'Editor JS (network.trace, ui.attachFile, table)',
              arrowFrom: 'right',
            },
            {
              stepNum: 4,
              xPct: 3.4,
              yPct: 48.1,
              wPct: 22.4,
              hPct: 48.4,
              label: '17 Contoh Skrip siap klik',
              arrowFrom: 'right',
            },
          ],
          caption:
            'Tab Skrip Otomasi menyediakan Asisten Bahasa Natural, Editor JavaScript sandbox aman, dan 17 contoh skrip siap klik untuk mengaudit maupun memperbarui aset secara massal.',
        },
        {
          id: 'm9-s4',
          stepBadge: 'Langkah 4',
          src: './assets/help/help-script-output.png',
          alt: 'Modal Output Eksekusi Skrip JS menampilkan log konsol dan tabel rekap panjang pipa',
          screenArea: 'Modal Skrip JS Kustom menampilkan LOG KONSOL, TABEL OUTPUT, dan ekspor CSV',
          annotations: [
            {
              stepNum: 1,
              xPct: 21.3,
              yPct: 37.1,
              wPct: 57.3,
              hPct: 8.2,
              label: 'Log Konsol hasil eksekusi sandbox lokal',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 2,
              xPct: 21.3,
              yPct: 50.2,
              wPct: 57.3,
              hPct: 14.0,
              label: 'Tabel Output (rekap panjang per diameter) + Salin/Unduh CSV',
              arrowFrom: 'top',
            },
            {
              stepNum: 3,
              xPct: 64.0,
              yPct: 67.6,
              wPct: 14.7,
              hPct: 3.1,
              label: 'Lihat di Panel Bawah / Tutup',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Setelah menekan Jalankan pada tab Skrip, Modal Eksekusi Skrip langsung menampilkan log konsol, tabel hasil yang bisa disalin/diunduh ke CSV, serta tombol pintas menuju tab Output Skrip di Panel Bawah.',
        },
      ],
    },
    controlGroups: [
      {
        groupTitle: 'A. Panel Tinjauan Jaringan (5 Kategori Audit Topologi)',
        items: [
          {
            name: 'Toleransi kedekatan (m) & Tombol Periksa',
            inputType: 'Angka (meter) + Tombol Aksi',
            status: 'Tombol Aksi',
            realisticExample: 'Isi toleransi "3" meter jika mengimpor gambar CAD jalan yang garisnya sedikit meleset saat digambar manual.',
            effectIfChangedOrEmpty:
              'Semakin besar angkanya, semakin banyak node berdekatan atau ujung pipa yang tertangkap sebagai kandidat untuk digabung/disambungkan.',
          },
          {
            name: '1. Aset Terisolasi · 2. Cek Kedekatan · 3. Pipa Bersilangan',
            inputType: 'Daftar Temuan Klik-Zoom',
            status: 'Otomatis / Baca Saja',
            realisticExample: 'Temuan Pipa Bersilangan pada P-12 × P-19 berarti kedua pipa bersilangan di peta tanpa simpul hubung.',
            effectIfChangedOrEmpty:
              'Mengklik item temuan langsung men-zoom kanvas ke koordinat persimpangan/masalah tersebut agar mudah Anda belah atau hubungkan.',
          },
          {
            name: '4. Telusuri Konektivitas (Pulau Tanpa Sumber) · 5. Validasi Atribut Model',
            inputType: 'Daftar Temuan Klik-Zoom',
            status: 'Otomatis / Baca Saja',
            realisticExample: 'Validasi Atribut menandai pipa berdiameter <= 0 mm atau Tangki dengan Level Min > Level Maks.',
            effectIfChangedOrEmpty:
              'Menemukan sub-jaringan yang terputus dari Reservoir maupun angka fisik mustahil sebelum dilempar ke solver EPANET 2.2.',
          },
        ],
      },
      {
        groupTitle: 'B. Panel Koleksi (Selection Sets) & Panel Skrip (Automation)',
        items: [
          {
            name: 'Simpan Pilihan ke Koleksi · Pilih di Peta · Hapus Koleksi',
            inputType: 'Teks Nama + Tombol Aksi',
            status: 'Opsional',
            realisticExample: 'Simpan 42 pipa distribusi komplek dengan nama "Blok_Melati_Ø75".',
            effectIfChangedOrEmpty:
              'Mengklik nama koleksi di panel langsung menyeleksi seluruh anggota asetnya di peta sekaligus.',
          },
          {
            name: 'Asisten Skrip Bahasa Natural · Editor JS · 17 Contoh Skrip · Modal Eksekusi Skrip',
            inputType: 'Prompt NL + Editor JS + Daftar Contoh + Tombol Eksekusi',
            status: 'Opsional',
            realisticExample: 'Ketik "cari pipa kecepatan > 1.5 m/s" di Asisten Skrip lalu klik Buat, atau klik Contoh Skrip "Panjang pipa per diameter".',
            effectIfChangedOrEmpty:
              'Menjalankan kode JavaScript di sandbox aman memakai API network.trace(), selection.set(), ui.attachFile(), commit(), table(), dan log(). Hasilnya tampil di Panel Bawah > Output Skrip maupun Modal Eksekusi Skrip lengkap dengan pencarian/pengurutan tabel dan ekspor CSV.',
          },
        ],
      },
    ],
    troubleshooting: [
      {
        mistake: 'Saat simulasi selalu muncul error "System unbalanced / disconnected node" padahal di peta pipa terlihat tersambung',
        whyItHappens:
          'Pada zoom jauh, ujung pipa terlihat menempel di node, padahal di koordinat asli meleset 0.5–2 meter (tidak men-snap ke node) atau dua pipa hanya berpotongan silang.',
        quickFix:
          'Buka Panel Kiri > Tinjauan Jaringan > isi Toleransi kedekatan "5" m > klik Periksa, lalu bereskan semua temuan di Cek Kedekatan, Pipa Bersilangan, dan Telusuri Konektivitas.',
      },
      {
        mistake: 'Tombol Simpan Pilihan di tab Koleksi tidak aktif (abu-abu)',
        whyItHappens:
          'Saat ini belum ada aset apa pun yang sedang dipilih di peta.',
        quickFix:
          'Klik minimal 1 aset atau gunakan Pilih Area [M] dulu di peta, baru buka tab Koleksi untuk menyimpannya.',
      },
    ],
    tocSubItems: [
      'Tinjauan Jaringan: Atur Toleransi Kedekatan (m) & Tombol Periksa',
      '5 Kategori Audit: Aset Terisolasi, Cek Kedekatan, Pipa Bersilangan, Konektivitas, Validasi Atribut',
      'Koleksi: Menyimpan & Memanggil Ulang Grup Seleksi Aset Lintas Sesi',
      'Skrip: Asisten Bahasa Natural, Editor JS (network.trace / ui.attachFile), 17 Contoh & Modal Eksekusi',
    ],
  },

  /* =========================================================================
     MODUL 10: IMPOR GIS MODEL BUILDER, TITIK PELANGGAN (SR), ZONA DMA & GEOREFERENSI
     ========================================================================= */
  {
    id: 'modul-10-gis-customer-georef',
    moduleNumber: 10,
    icon: 'fileSpreadsheet',
    title: 'Impor GIS (Model Builder), Titik Pelanggan, Zona DMA & Georeferensi .INP',
    menuPath: 'Menu Berkas → Impor (Model GIS / Titik Pelanggan / Zona) & Toolbar → Georeferensi',
    shortHook:
      'Punya peta as-built DXF/Shapefile/GeoJSON, data ribuan pelanggan CSV rekening air PDAM, batas poligon zona DMA, atau file .inp lawas yang nyasar koordinatnya? Semua alat konversi dan penggabungannya ke topologi peta ada di modul ini.',
    realFunction: {
      whenToOpen:
        'Buka Pembangunan Model (GIS) saat ingin mengubah garis dan titik peta QGIS/CAD langsung menjadi jaringan pipa utuh. Buka Wizard Titik Pelanggan + Alokasi SR saat hendak memasukkan daftar sambungan rumah PDAM. Buka Impor Zona untuk batas blok DMA, dan Georeferensi saat koordinat .inp belum berada di posisi WGS84 Indonesia.',
      problemSolved:
        'Menggambar ulang ribuan meter jaringan pipa dan memasukkan satu per satu debit ratusan pelanggan secara manual sangat memakan waktu dan rentan salah ketik.',
      finalResult:
        'Garis GIS terhubung otomatis menjadi pipa dan junction dengan elevasi DEM, ratusan titik SR tertempel otomatis ke pipa terdekat (alokasi debit ke junction ujungnya), batas zona mewarnai seluruh aset di dalamnya, dan file .inp lawas mendarat persis di jalanan kota proyek Anda.',
    },
    steps: [
      {
        stepNumber: 1,
        title: 'Bangun jaringan dari data GIS via 4 langkah Pembangunan Model',
        exactClickAction:
          'Klik Menu Berkas > Proyek baru > Dari data GIS (atau tombol Impor dari GIS di Layar Pembuka). Isi Langkah 1 (Pengaturan nama, SI/US, LPS, H-W), unggah berkas .geojson/.shp/.zip/.dxf/.csv di Langkah 2 (pilih Zona UTM jika terdeteksi koordinat meter), tetapkan tipe aset & filter di Langkah 3, lalu petakan kolom atribut & DEM di Langkah 4 dan klik Bangun model.',
        systemResponse:
          'Seluruh garis otomatis menjadi pipa (atau pompa/katup), ujung-ujung berdekatan (1.5 m) disambungkan otomatis ke node, elevasi disampling dari DEM, dan pratinjau tabel membedakan data asli vs nilai default (teks miring).',
      },
      {
        stepNumber: 2,
        title: 'Impor & Alokasikan Titik Pelanggan (SR) dari CSV/GeoJSON/SHP/DXF',
        exactClickAction:
          'Klik Menu Berkas > Impor > Titik pelanggan. Jatuhkan berkas di Langkah 1, petakan kolom ID/Label/Lat/Lng/Demand/Zona/No. SR/Tarif di Langkah 2, pilih Satuan Nilai Demand (l/d, m³/bulan, l/s, atau satuan proyek) di Langkah 3, lalu klik Impor.',
        systemResponse:
          'Dialog Alokasi Titik Pelanggan langsung terbuka (jika dicentang). Atur aturan berurutan (Maks Diameter Pipa & Maks Jarak Cari dalam meter) lalu klik Jalankan Alokasi agar garis putus-putus menyambungkan setiap rumah ke pipa terdekat dan debit otomatis terjumlah ke junction ujung pipa.',
      },
      {
        stepNumber: 3,
        title: 'Impor Poligon Zona / Blok DMA',
        exactClickAction:
          'Klik Menu Berkas > Impor > Zona (.geojson/.shp/.dxf). Pilih zona UTM bawaan jika koordinat meter di Langkah 1, petakan kolom Label & Atribut Kustom di Langkah 2, lalu klik Berikutnya.',
        systemResponse:
          'Poligon DMA tergambar di peta dan ringkasan Langkah 3 menampilkan berapa banyak node, pipa, dan titik pelanggan yang otomatis tertandai masuk ke masing-masing zona.',
      },
      {
        stepNumber: 4,
        title: 'Luruskan file .INP berkoordinat lokal atau UTM dengan Georeferensi',
        exactClickAction:
          'Jika file .inp yang dibuka posisinya meleset atau berkoordinat lokal, klik tombol Georeferensi. Pilih salah satu dari 4 tab mode: Konversi UTM Wilayah, 1-Titik Jangkar (Geser/Skala), 2-Titik Kontrol (Affin penuh), atau Manual, cek pratinjau Sebelum/Sesudah, lalu klik Terapkan Georeferensi.',
        systemResponse:
          'Seluruh koordinat node, belokan pipa (vertices), dan batas model langsung bergeser ke koordinat WGS84 Indonesia yang akurat di atas citra peta.',
      },
    ],
    carousel: {
      markerLabel: '[CAROUSEL SCREENSHOT: Langkah 1 - 4]',
      title: 'Pembangunan Model GIS 4 Langkah, Impor Zona/Pelanggan & Georeferensi .INP',
      slides: [
        {
          id: 'm10-s1',
          stepBadge: 'Langkah 1',
          src: './assets/help/help-model-builder.png',
          alt: 'Wizard Pembangunan model GIS 4 langkah di Indopanet',
          screenArea: 'Langkah 1 Pembangunan model menampilkan stepper 1-4 di atas dan Pengaturan Model',
          annotations: [
            {
              stepNum: 1,
              xPct: 57.7,
              yPct: 1.7,
              wPct: 25.5,
              hPct: 2.6,
              label: '4 Tahap: Pengaturan -> Sumber data -> Lapisan -> Atribut',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 2,
              xPct: 17.5,
              yPct: 9.2,
              wPct: 30.2,
              hPct: 29.0,
              label: 'Isi Nama Proyek, Sistem Satuan SI/US, Aliran & Headloss',
              arrowFrom: 'right',
            },
            {
              stepNum: 3,
              xPct: 88.6,
              yPct: 94.6,
              wPct: 9.8,
              hPct: 4.0,
              label: 'Lanjut ke Sumber data >',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Pembangunan Model memandu pemula mengubah data mentah GIS/CAD (GeoJSON, Shapefile, DXF, CSV) menjadi jaringan hidrolika utuh dalam 4 langkah terstruktur.',
        },
        {
          id: 'm10-s2',
          stepBadge: 'Langkah 2',
          src: './assets/help/help-header-filemenu.png',
          alt: 'Lokasi menu Impor Titik Pelanggan, Zona, Data Sensor & Georeferensi di Menu Berkas',
          screenArea: 'Dropdown Menu Berkas > Submenu Impor',
          annotations: [
            {
              stepNum: 1,
              xPct: 18.8,
              yPct: 30.7,
              wPct: 16.7,
              hPct: 17.8,
              label: 'Impor: Titik pelanggan, Zona, Data sensor, Georeferensi',
              arrowFrom: 'right',
            },
          ],
          caption:
            'Wizard impor—mulai dari Titik pelanggan (SR), Zona/DMA, Data sensor (.csv/.json/.zip), sampai Georeferensi (.inp -> WGS84)—berada langsung di submenu Impor pada Menu Berkas.',
        },
        {
          id: 'm10-s3',
          stepBadge: 'Langkah 3',
          src: './assets/help/help-georeference.png',
          alt: 'Modal Georeferensi Koordinat Model dengan 4 mode kalibrasi',
          screenArea: 'Dialog Georeferensi Koordinat Model (.inp -> WGS84)',
          annotations: [
            {
              stepNum: 1,
              xPct: 25.0,
              yPct: 28.5,
              wPct: 50.0,
              hPct: 4.5,
              label: '4 Mode: Konversi UTM, 1-Titik Jangkar, 2-Titik Kontrol, Manual',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 2,
              xPct: 25.0,
              yPct: 34.4,
              wPct: 50.0,
              hPct: 23.6,
              label: 'Pilih Wilayah / Node Acuan & Input Koordinat Jangkar',
              arrowFrom: 'left',
            },
            {
              stepNum: 3,
              xPct: 25.0,
              yPct: 59.5,
              wPct: 50.0,
              hPct: 19.2,
              label: 'Pratinjau Sebelum vs Sesudah & Terapkan Georeferensi',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Jika file .inp dari konsultan masih berkoordinat lokal atau meter UTM, gunakan dialog Georeferensi untuk memindahkannya persis ke lokasi jalan aslinya di Indonesia.',
        },
        {
          id: 'm10-s4',
          stepBadge: 'Langkah 4',
          src: './assets/help/help-sim-canvas.png',
          alt: 'Hasil jaringan tergeoreferensi tampil rapi di atas basemap peta',
          screenArea: 'Jaringan menempati lokasi geografis asli lengkap dengan DEM & koordinat UTM',
          annotations: [
            {
              stepNum: 1,
              xPct: 29.0,
              yPct: 36.0,
              wPct: 23.2,
              hPct: 33.5,
              label: 'Jaringan terkalibrasi tepat di atas jalan & wilayah target',
              arrowFrom: 'right',
            },
            {
              stepNum: 2,
              xPct: 48.2,
              yPct: 89.1,
              wPct: 25.9,
              hPct: 3.9,
              label: 'Elevasi DEM & Koordinat UTM 46N terverifikasi',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Begitu Terapkan Georeferensi diklik, seluruh jaringan langsung tampil tepat di peta Indonesia dan siap diambil elevasi DEM-nya.',
        },
      ],
    },
    controlGroups: [
      {
        groupTitle: 'A. Pembangunan Model (GIS Model Builder 4 Langkah)',
        items: [
          {
            name: 'Langkah 1 & 2: Sistem Satuan (Metrik SI vs Adat AS) + Unggah Berkas & Zona UTM Sumber',
            inputType: 'Toggle + File Upload + Dropdown UTM',
            status: 'Wajib diisi',
            realisticExample: 'Pilih Metrik SI · LPS · Hazen-Williams, lalu unggah arsip ZIP berisi pipa.shp & pipa.dbf.',
            effectIfChangedOrEmpty:
              'Jika file SHP/DXF menggunakan koordinat meter proyeksi tanpa file .prj, pemilih Zona UTM sumber langsung muncul agar tidak salah belahan bumi.',
          },
          {
            name: 'Langkah 3: Tetapkan ke (9 target) & Filter Atribut (Tambah filter)',
            inputType: 'Dropdown Target + Rule Builder Filter',
            status: 'Wajib diisi',
            realisticExample: 'Tetapkan layer Garis ke "Pipa", lalu tambah filter "DIAMETER > 0" supaya garis tepi jalan CAD ikut tersaring.',
            effectIfChangedOrEmpty:
              'Target pilihan meliputi: Pipa, Pompa, Katup, Sambungan (Junction), Reservoir, Tangki, Titik Pelanggan, Zona/DMA, dan Jangan impor. Fitur yang gagal filter langsung hilang dari pratinjau peta kanan.',
          },
          {
            name: 'Langkah 4: Pemetaan Atribut (Buat otomatis / Kosong / Nilai default / Ambil dari DEM / Saran Material / Kolom GIS) & Atribut Kustom',
            inputType: 'Dropdown Pemetaan per Atribut + Preview Tabel',
            status: 'Wajib diisi',
            realisticExample: 'Pada Junction Elevasi pilih "Ambil dari DEM (SRTM)", pada Diameter pilih kolom GIS "DIA_MM", pada Kekasaran pilih "Saran Material/Tahun".',
            effectIfChangedOrEmpty:
              'Tabel preview kanan menandai nilai asli GIS dengan teks normal dan nilai isian default dengan teks miring supaya mudah diaudit sebelum klik Bangun model.',
          },
        ],
      },
      {
        groupTitle: 'B. Wizard Titik Pelanggan (SR) & Alokasi Otomatis ke Pipa',
        items: [
          {
            name: 'Langkah 2 Mapping: ID · Label · Demand · Zona/DMA · No. Sambungan (SR) · Golongan Tarif · Lat/Lng (CSV)',
            inputType: 'Dropdown Kolom Otomatis',
            status: 'Opsional',
            realisticExample: 'Untuk CSV billing PDAM, petakan "NO_SR" ke No. Sambungan, "PAKAI_M3" ke Kolom Demand, "Y" ke Latitude.',
            effectIfChangedOrEmpty:
              'Jika kolom sudah standar (id/nama/lat/lng/debit), sistem langsung mendeteksinya otomatis tanpa perlu Anda pilih ulang.',
          },
          {
            name: 'Langkah 3 Konversi Demand: Satuan Nilai Demand (4 pilihan) · Fallback Demand · Jumlah Hari/Bulan · Demand Pattern · Langsung Buka Alokasi',
            inputType: 'Dropdown + Angka + Checkbox',
            status: 'Wajib diisi',
            realisticExample: 'Pilih "m³/bulan (Rekening Air PDAM)", Jumlah Hari = 30, Nilai Default = 15 m³/bln, centang buka Alokasi setelah impor.',
            effectIfChangedOrEmpty:
              'Mengonversi tagihan bulanan m³/bulan ke unit proyek (LPS/LPM/dll.) secara presisi dan langsung melampirkan Demand Pattern.',
            optionsComparison: [
              {
                optionName: 'l/d (Liter / Hari)',
                meaningAndBehavior: 'Standar pemakaian harian rumah tangga (misal rata-rata 600 l/d per SR).',
                whenToChoose: 'Pilih jika data survei Anda memakai satuan liter per orang/rumah per hari.',
              },
              {
                optionName: 'm³/bulan (Rekening Air PDAM)',
                meaningAndBehavior: 'Otomatis membagi angka kubik rekening bulanan dengan Jumlah Hari per Bulan lalu mengubahnya ke debit detik.',
                whenToChoose: 'Pilihan terbaik saat langsung mengolah data eksport tagihan billing PDAM.',
              },
              {
                optionName: 'l/s (Liter / Detik) vs Satuan Aktif Proyek',
                meaningAndBehavior: 'Memasukkan angka langsung sebagai liter/detik atau mengikuti unit aliran yang sedang aktif di Status Bar.',
                whenToChoose: 'Pilih untuk pelanggan industri besar yang sudah tercatat debit detiknya.',
              },
            ],
          },
          {
            name: 'Modal Alokasi Titik Pelanggan: Lingkup (Semua / Belum Teralokasi / Terpilih) & Aturan Berurutan (Maks Diameter mm & Maks Jarak m)',
            inputType: 'Radio + Daftar Aturan Prioritas + Dry Run',
            status: 'Tombol Aksi',
            realisticExample: 'Aturan #1: Maks Diameter 200 mm, Maks Jarak 50 m (sambung dulu ke pipa distribusi terdekat, hindari pipa transmisi induk >200 mm).',
            effectIfChangedOrEmpty:
              'Menampilkan pratinjau langsung berapa SR yang berhasil tersambung vs Tidak Terjangkau sebelum Anda menekan Jalankan Alokasi.',
          },
        ],
      },
      {
        groupTitle: 'C. Impor Zona DMA & Georeferensi Koordinat .INP',
        items: [
          {
            name: 'Wizard Impor Zona (Zona UTM Bawaan, Label, Atribut Kustom)',
            inputType: 'File Upload + Dropdown + Multi-Checkbox',
            status: 'Wajib diisi',
            realisticExample: 'Unggah batas_dma.geojson > pilih kolom "NAMA_DMA" sebagai Label > pilih "KECAMATAN" & "TARGET_NRW" di Atribut kustom.',
            effectIfChangedOrEmpty:
              'Otomatis menandai seluruh node, pipa, dan titik pelanggan yang berada di dalam poligon batas dengan Tag zona tersebut.',
          },
          {
            name: '4 Mode Georeferensi Koordinat (.inp → WGS84)',
            inputType: '4 Tab Mode + Preview Sebelum/Sesudah',
            status: 'Wajib diisi',
            realisticExample: 'Pilih Konversi UTM Wilayah > Zona 48S bila koordinat .inp bernilai ~788000, 9238000.',
            effectIfChangedOrEmpty:
              'Mengkalibrasi ulang seluruh koordinat node & belokan pipa ke sistem WGS84 GPS nyata.',
            optionsComparison: [
              {
                optionName: 'Konversi UTM Wilayah',
                meaningAndBehavior: 'Langsung mengubah koordinat Easting/Northing (meter) ke lintang-bujur WGS84 menggunakan zona UTM Indonesia (46N–54S).',
                whenToChoose: 'Pilihan paling akurat apabila file .inp asli digambar di AutoCAD/QGIS berbasis koordinat UTM.',
              },
              {
                optionName: '1-Titik Jangkar (Geser & Skala)',
                meaningAndBehavior: 'Menancapkan 1 titik node acuan ke koordinat GPS/nama kota target beserta faktor skala meter/unit.',
                whenToChoose: 'Pilih bila file .inp hanya memakai koordinat lokal (0,0) atau tanpa proyeksi resmi dan skala perlu disesuaikan.',
              },
              {
                optionName: '2-Titik Kontrol (Affin Penuh)',
                meaningAndBehavior: 'Memakai 2 node berbeda di jaringan sebagai jangkar GPS sehingga sekaligus menghitung pergeseran, skala, dan rotasi sudut.',
                whenToChoose: 'Pilih jika gambar peta miring/berputar dan butuh kalibrasi dua titik pojok peta.',
              },
              {
                optionName: 'Manual',
                meaningAndBehavior: 'Mengetik langsung offset koordinat, rotasi derajat, atau batas kotak koordinat (bounding box).',
                whenToChoose: 'Dipakai oleh pengguna tingkat lanjut yang sudah tahu parameter pergeseran eksaknya.',
              },
            ],
          },
        ],
      },
    ],
    troubleshooting: [
      {
        mistake: 'Impor Shapefile gagal membaca nama jalan atau koordinat tampak kosong',
        whyItHappens:
          'Pengguna hanya memilih file .shp saja tanpa menyertakan file pendampingnya (.dbf atau arsip .zip).',
        quickFix:
          'Seleksi sekaligus file .shp + .dbf + .prj saat mengunggah, atau kompres folder shapefile ke format .zip sebelum diunggah.',
      },
      {
        mistake: 'Titik Pelanggan sudah diimpor tetapi beban demand di junction tidak ikut bertambah',
        whyItHappens:
          'Titik Pelanggan berjarak lebih jauh dari batas Maks Jarak di aturan Alokasi, atau Anda mengimpornya tanpa menjalankan Alokasi.',
        quickFix:
          'Buka Menu Pelanggan > Alokasi Titik Pelanggan, naikkan angka Maks Jarak (m) atau tambah aturan baru dengan Maks Diameter lebih besar, lalu klik Jalankan Alokasi.',
      },
    ],
    tocSubItems: [
      'Pembangunan Model GIS 4 Langkah (GeoJSON, SHP/ZIP, DXF, CSV → Topologi Pipa)',
      'Wizard Impor Titik Pelanggan (SR) + Konversi Rekening Air m³/bulan PDAM',
      'Alokasi Titik Pelanggan ke Pipa Terdekat dengan Aturan Diameter & Jarak',
      'Impor Poligon Zona/DMA + Penandaan Otomatis Node/Link/Pelanggan',
      'Georeferensi .INP: Mode UTM, 1-Titik Jangkar, 2-Titik Kontrol & Manual',
    ],
  },

  /* =========================================================================
     MODUL 11: INDOPANET AI AGENT (ROUTER GRATIS, MASKOT & VERTICES JALAN)
     ========================================================================= */
  {
    id: 'modul-11-ai-agent-indopanet',
    moduleNumber: 11,
    icon: 'bot',
    title: 'Indopanet AI Agent: Router Multi-Model, Maskot & Jaringan Ikut Jalan',
    menuPath: 'Toolbar Aksi Atas → Ikon AI Agent (/api/agent/chat + Inti Lokal)',
    shortHook:
      'Butuh asisten cepat untuk merangkai jaringan rapi bebas silang mengikuti jalan nyata (vertices) lengkap dengan titik pelanggan (SR) 100% terhubung, menganalisis tekanan drop, atau mencari panduan fitur? Indopanet AI Agent terhubung melalui router /api/agent/chat dengan cadangan inti lokal (indopanet-local-core) dan 50 tips Maskot interaktif.',
    realFunction: {
      whenToOpen:
        'Buka Indopanet AI Agent saat ingin membuat contoh jaringan distribusi rapi mengikuti jalan di kota mana pun (tanpa pipa bertumpuk atau pelanggan mengambang), mengatur Demand Scenarios, meminta diagnosa tekanan/kecepatan dari simulasi terakhir, atau menanyakan cara pakai setiap fitur Indopanet.',
      problemSolved:
        'Menyusun jaringan awal latihan yang benar-benar mengikuti koridor jalan, menyambungkan setiap pipa dan titik pelanggan (SR) tanpa error topologi, maupun mencari alternatif jawaban ketika penjelasan awal belum memuaskan.',
      finalResult:
        'AI Agent merangkai jaringan jalan nyata bebas silang (memakai routing jalan & vertices otomatis, jarak antar-node proporsional, serta 100% titik SR terhubung ke pipa dengan tap junction), menjalankan EPANET 2.2 WASM, memantau Tinjauan Jaringan hingga 0 error, serta memberi tombol umpan balik (jempol atas/bawah) agar sistem otomatis menyusun penjelasan alternatif bila pengguna kurang puas.',
    },
    steps: [
      {
        stepNumber: 1,
        title: 'Buka laci Indopanet AI Agent dan kenali Maskot Indopanet (50 Tips)',
        exactClickAction:
          'Di bagian kanan grup aksi utama pada Toolbar Atas (tepat setelah tombol Play/Waktu EPS bila aktif), klik tombol AI Agent. Perhatikan label model aktif serta Maskot Indopanet yang menampilkan 50 tips berganti otomatis setiap 10 detik tepat di atas kotak ketik.',
        systemResponse:
          'Laci Indopanet AI Agent terbuka di sisi kanan layar menampilkan 4 tombol perintah cepat, Maskot Indopanet interaktif dengan indikator tips (1/50 · TIPS), dan kotak input prompt di bagian bawah.',
      },
      {
        stepNumber: 2,
        title: 'Perintahkan pembuatan jaringan rapi mengikuti jalan nyata + pelanggan SR',
        exactClickAction:
          'Klik contoh perintah cepat atau ketik misalnya: "Buatkan jaringan distribusi di Medan dengan 1 reservoir, 4 junction, 5 pipa, dan 6 pelanggan lalu simulasikan", lalu klik Kirim.',
        systemResponse:
          'Maskot berubah ke animasi berpikir, asisten mengambil koordinat kota, membangun jalur pipa ber-vertices mengikuti jalan nyata (bebas silang/tumpang tindih, jarak antar-node rapi), menghubungkan 100% titik pelanggan ke pipa terdekat, menjalankan EPANET 2.2 WASM, lalu memvalidasi topologi dan menampilkan hasil simulasi serta daftar Aksi dijalankan.',
      },
      {
        stepNumber: 3,
        title: 'Beri umpan balik & dapatkan jawaban alternatif otomatis',
        exactClickAction:
          'Jika jawaban atas pertanyaan seputar Indopanet atau simulasi dirasa kurang cocok, tekan tombol jempol bawah (kurang puas) di bawah balasan asisten.',
        systemResponse:
          'Ekspresi Maskot berubah menyesuaikan mood (sedikit kecewa lalu bersemangat mencari solusi), dan asisten mengobservasi ulang seluruh tool serta fitur Indopanet untuk menyajikan jawaban alternatif yang lebih rinci dan relevan.',
      },
    ],
    carousel: {
      markerLabel: '[CAROUSEL SCREENSHOT: Langkah 1 - 4]',
      title: 'Menggunakan Indopanet AI Agent, Maskot Interaktif & Jaringan Ber-Vertices',
      slides: [
        {
          id: 'm11-s1',
          stepBadge: 'Langkah 1',
          src: './assets/help/help-ai-agent.png',
          alt: 'Laci Indopanet AI Agent terbuka di sisi kanan kanvas peta',
          screenArea: 'Header, model aktif & kartu ringkasan cakupan pada panel Indopanet AI Agent',
          annotations: [
            {
              stepNum: 1,
              xPct: 67.1,
              yPct: 10.9,
              wPct: 31.9,
              hPct: 7.8,
              label: 'Header AI Agent & Model Aktif (/api/agent/chat atau indopanet-local-core)',
              arrowFrom: 'left',
            },
            {
              stepNum: 2,
              xPct: 68.4,
              yPct: 20.7,
              wPct: 29.4,
              hPct: 21.3,
              label: 'Kartu Cakupan Khusus Indopanet & EPANET 2.2',
              arrowFrom: 'left',
            },
          ],
          caption:
            'Indopanet AI Agent berfokus penuh pada pemodelan hidrolika EPANET 2.2 serta alat GIS di Indopanet melalui router /api/agent/chat (Gemini, Groq, OpenRouter) dan cadangan inti lokal (indopanet-local-core).',
        },
        {
          id: 'm11-s2',
          stepBadge: 'Langkah 2',
          src: './assets/help/help-ai-agent.png',
          alt: 'Empat tombol saran perintah cepat di dalam Indopanet AI Agent',
          screenArea: 'Daftar 4 tombol perintah siap klik pada panel Indopanet AI Agent',
          annotations: [
            {
              stepNum: 1,
              xPct: 68.4,
              yPct: 46.1,
              wPct: 29.4,
              hPct: 23.3,
              label: '4 Perintah Cepat: Bandung (Vertices), Analisis, Fitur, Audit',
              arrowFrom: 'left',
            },
          ],
          caption:
            'Klik langsung tombol saran pertama untuk melihat AI Agent menyusun reservoir, junction, serta pipa ber-vertices di Bandung dan langsung mensimulasikannya.',
        },
        {
          id: 'm11-s3',
          stepBadge: 'Langkah 3',
          src: './assets/help/help-ai-agent.png',
          alt: 'Maskot Indopanet dan kotak input pesan di bagian bawah panel AI Agent',
          screenArea: 'Maskot Indopanet (tetesan air dinamis) dan bar input instruksi di bawah drawer',
          annotations: [
            {
              stepNum: 1,
              xPct: 67.1,
              yPct: 76.8,
              wPct: 31.9,
              hPct: 9.5,
              label: 'Maskot Indopanet (1/50 · TIPS bergilir 10 detik)',
              arrowFrom: 'top',
            },
            {
              stepNum: 2,
              xPct: 67.1,
              yPct: 86.3,
              wPct: 31.9,
              hPct: 9.4,
              label: 'Kotak Input Prompt & Tombol Kirim',
              arrowFrom: 'bottom',
            },
          ],
          caption:
            'Maskot Indopanet memberi umpan balik visual secara langsung (diam/tips, berpikir, berhasil, peringatan, atau refleksi saat jempol bawah ditekan), sementara kotak ketik di bawahnya menerima instruksi Bahasa Indonesia maupun Inggris.',
        },
        {
          id: 'm11-s4',
          stepBadge: 'Langkah 4',
          src: './assets/help/help-ai-agent-result.png',
          alt: 'Hasil jaringan gravitasi Bandung buatan AI Agent mengikuti jalan dengan vertices dan simulasi berhasil',
          screenArea: 'Kanvas peta hasil perintah AI Agent di Bandung lengkap dengan label tekanan & debit',
          annotations: [
            {
              stepNum: 1,
              xPct: 33.8,
              yPct: 21.8,
              wPct: 15.8,
              hPct: 66.2,
              label: 'Jaringan gravitasi Bandung mengikuti jalan (vertices)',
              arrowFrom: 'right',
            },
            {
              stepNum: 2,
              xPct: 57.5,
              yPct: 96.8,
              wPct: 28.0,
              hPct: 2.8,
              label: 'Simulasi berhasil · EPANET 2.2 WASM',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Seluruh pipa dan simpul buatan AI Agent adalah aset jaringan nyata ber-vertices yang mengikuti Jalan Ir. H. Juanda / Dago Bandung dan langsung tersimulasi tanpa error.',
        },
      ],
    },
    controlGroups: [
      {
        groupTitle: 'A. Kontrol Laci Indopanet AI Agent, Router Gratis & Maskot',
        items: [
          {
            name: 'Kartu Saran Perintah Cepat (Suggested Commands)',
            inputType: 'Tombol Eksekusi Cepat',
            status: 'Tombol Aksi',
            realisticExample: 'Klik "Buat jaringan gravitasi di Bandung (1 reservoir + 3 junction) lalu simulasikan" atau "Analisis masalah tekanan & kecepatan".',
            effectIfChangedOrEmpty:
              'Langsung menjalankan prompt teruji untuk membangun contoh jaringan mengikuti koridor jalan, mengaudit tekanan, maupun menyalakan simbologi peta.',
          },
          {
            name: 'Maskot Indopanet (50 Tips Bergilir 10 Detik & 6 Animasi Mood)',
            inputType: 'Indikator Visual Interaktif',
            status: 'Otomatis / Baca Saja',
            realisticExample: 'Setiap 10 detik Maskot menampilkan tips baru (1/50 s.d. 50/50), seperti contoh perintah membuat jaringan, analisis tekanan, atau fitur lanjutan.',
            effectIfChangedOrEmpty:
              'Berpindah otomatis antar 6 mood (idle, loading, thinking, success, error, sad) sesuai status proses maupun saat tombol jempol bawah ditekan. Mengklik Maskot langsung mengganti tips aktif.',
          },
          {
            name: 'Router Multi-Model (/api/agent/chat) · Kolom Prompt · Stop · Bersihkan',
            inputType: 'Router Backend + Teks Multi-Baris + Tombol Aksi',
            status: 'Wajib diisi',
            realisticExample: 'Ketik: "Buatkan jaringan distribusi di Malang (1 reservoir, 4 junction) mengikuti jalan lalu jalankan EPANET".',
            effectIfChangedOrEmpty:
              'Mengirim permintaan melalui endpoint /api/agent/chat yang otomatis beralih antar model free-tier: Gemini (gemini-4-hydrogen, gemini-3.5-flash-lite), Groq (llama-3.3-70b-versatile, llama-3.1-8b-instant), dan OpenRouter (google/gemma-3-27b-it:free, meta-llama/llama-3.3-70b-instruct:free). Bila tidak tersedia atau offline, agen beralih otomatis ke inti lokal (indopanet-local-core) tanpa panel kunci API di browser.',
          },
          {
            name: 'Cakupan Ketat & Operasi Online vs Mode Luring (PWA Offline)',
            inputType: 'Ruang Lingkup Pengetahuan & Runtime',
            status: 'Otomatis / Baca Saja',
            realisticExample: 'Saat survei tanpa internet, seluruh perhitungan EPANET 2.2 WASM, DEM luring, Skrip, dan simpan .idpnet.json tetap berjalan penuh.',
            effectIfChangedOrEmpty:
              'AI Agent menguasai penuh 17 zona UTM NKRI (46N–54S), pencarian wilayah BPS, Profil Ketinggian + Pasang Node, Editor Simpul (Add Vertex), 15 demo ber-vertices, DDA/PDA, Demand Scenarios, Scripting Engine, alokasi SR, serta .idpnet.json—dan menolak sopan pertanyaan non-Indopanet.',
          },
        ],
      },
    ],
    troubleshooting: [
      {
        mistake: 'AI Agent menampilkan status peringatan atau beralih ke mode inti lokal',
        whyItHappens:
          'Koneksi internet sedang terputus atau kuota penyedia pada endpoint /api/agent/chat sedang padat sementara.',
        quickFix:
          'Kirim ulang pesan saat koneksi stabil agar router mencoba cadangan Gemini, Groq, atau OpenRouter, atau tetap gunakan perintah cepat yang langsung menjalankan tool jaringan lokal melalui indopanet-local-core. Tanpa internet sekalipun, seluruh alat peta, EPANET 2.2 WASM, dan .idpnet.json tetap bekerja penuh.',
      },
      {
        mistake: 'AI Agent menolak menjawab pertanyaan di luar topik Indopanet',
        whyItHappens:
          'Indopanet AI Agent menerapkan cakupan ketat (strict scope) khusus pemodelan jaringan air minum EPANET 2.2 dan pengoperasian fitur Indopanet agar respons selalu tepat sasaran.',
        quickFix:
          'Ajukan instruksi seputar pembuatan jaringan ber-vertices di suatu kota, pengisian diameter/elevasi/DEM, simulasi EPANET 2.2, Demand Scenarios, Tinjauan Jaringan, UTM, atau panduan help.indopanet.',
      },
    ],
    tocSubItems: [
      'Membuka Laci Indopanet AI Agent & Router Multi-Model (/api/agent/chat + Inti Lokal)',
      'Maskot Indopanet: 6 Mood Dinamis (Idle, Loading, Thinking, Success, Error, Sad) & 50 Tips',
      'Perintah Bangun Jaringan Mengikuti Jalan (Vertices) & 4 Saran Cepat',
      'Cakupan Ketat, Tool Aset EPANET 2.2 & Operasi Luring PWA',
    ],
  },
];
