import { HelpModuleDoc } from '../helpIndopanetTypes';

export const HELP_MODULES_5_TO_8: HelpModuleDoc[] = [
  /* =========================================================================
     MODUL 05: DATA OPERASIONAL (POLA, KURVA, PUSTAKA, KONTROL, ATURAN, ATRIBUT)
     ========================================================================= */
  {
    id: 'modul-5-data-operasional',
    moduleNumber: 5,
    icon: 'wrench',
    title: 'Data Operasional: Pola 24 Jam, Kurva, Pustaka, Kontrol & Aturan',
    menuPath: 'Toolbar Aksi Atas → Ikon Data Operasional (Pola, Kurva, Pompa, Pipa, Kontrol, Aturan, Atribut)',
    shortHook:
      'Semua data pendukung simulasi dinamis—mulai dari fluktuasi pemakaian air jam-jaman (Pattern), grafik pompa (Curve), standar pipa & pompa kantor (Pustaka), sampai skenario otomatis buka-tutup pompa (Controls & Rules)—berkumpul dalam satu modal 7 tab ini.',
    realFunction: {
      whenToOpen:
        'Buka jendela Data Operasional sebelum menjalankan simulasi 24 jam (EPS), saat memasukkan grafik uji pompa (H-Q), ketika ingin membuat standar pipa baru di kantor Anda, atau saat mengatur pompa menyala/mati otomatis mengikuti tinggi air tangki.',
      problemSolved:
        'Tanpa Pola waktu dan Kurva pompa yang benar, simulasi hanya menganggap konsumsi air warga rata selama 24 jam dan tekanan pompa tidak realistis saat debit berubah.',
      finalResult:
        'Anda memiliki daftar Pola, Kurva, Pustaka Pipa/Pompa, Kontrol Sederhana, Aturan Logika, serta Atribut Kustom yang siap dipilih langsung dari Inspector Aset maupun Pengaturan Simulasi.',
    },
    steps: [
      {
        stepNumber: 1,
        title: 'Buka jendela Data Operasional lewat Toolbar Atas',
        exactClickAction:
          'Di baris toolbar di bawah header atas, klik ikon Pola (jam/grafik), Kurva, Pustaka Pipa, Pustaka Pompa, Kontrol, Aturan, atau Atribut Kustom sesuai kebutuhan.',
        systemResponse:
          'Jendela Data Operasional langsung terbuka dan melompat otomatis ke tab yang Anda pilih. Anda dapat berpindah ke 6 tab lain kapan saja dari bilah tab bagian atas.',
      },
      {
        stepNumber: 2,
        title: 'Buat Pola waktu 24 jam atau grafik Kurva H-Q baru',
        exactClickAction:
          'Di tab Pola, klik + Tambah Pattern, pilih kategorinya (misalnya Kebutuhan / Demand), lalu ketik angka pengali untuk setiap jam (#1 s.d. #24). Di tab Kurva, klik + Tambah Kurva lalu isi pasangan angka X dan Y.',
        systemResponse:
          'Grafik batang pada Pola dan garis kurva SVG pada Kurva langsung bergerak mengikuti angka yang Anda ketik. Jika titik kurva pompa tidak menurun (monoton), kotak peringatan kuning otomatis muncul.',
      },
      {
        stepNumber: 3,
        title: 'Tambahkan standar di Pustaka Pipa/Pompa atau tulis Kontrol/Aturan otomatis',
        exactClickAction:
          'Di tab Pustaka Pipa atau Pustaka Pompa, isi spesifikasi lalu klik Simpan ke Pustaka dan terapkan ke aset terpilih. Untuk otomatisasi jam/tangki, buka tab Kontrol atau Aturan lalu tambahkan aturan logika.',
        systemResponse:
          'Pustaka langsung muncul di dropdown Inspector Pipa/Pompa. Kontrol dan Aturan ikut dieksekusi oleh mesin EPANET 2.2 pada setiap langkah waktu simulasi.',
      },
      {
        stepNumber: 4,
        title: 'Tambahkan kolom data kantor pada tab Atribut Kustom',
        exactClickAction:
          'Buka tab Atribut Kustom, isi nama kolom (misal "No_Inventaris" atau "Kontraktor"), pilih target aset, pilih tipe Teks/Angka, lalu klik Tambah.',
        systemResponse:
          'Kolom kustom baru otomatis muncul di bagian paling bawah Inspector Aset serta di Tabel Data sesuai target asetnya.',
      },
    ],
    carousel: {
      markerLabel: '[CAROUSEL SCREENSHOT: Langkah 1 - 4]',
      title: 'Mengelola 7 Tab Data Operasional: Pola, Kurva, Pustaka, Kontrol, Aturan & Atribut',
      slides: [
        {
          id: 'm5-s1',
          stepBadge: 'Langkah 1',
          src: './assets/help/help-operational.png',
          alt: 'Bilah 7 tab Data Operasional beserta filter kategori dan tombol Tambah Pattern',
          screenArea: 'Header 7 Tab pada jendela Data Operasional',
          annotations: [
            {
              stepNum: 1,
              xPct: 15.1,
              yPct: 15.0,
              wPct: 69.8,
              hPct: 5.9,
              label: '7 Tab: Pola, Kurva, Pustaka Pompa/Pipa, Kontrol, Aturan, Atribut',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 2,
              xPct: 16.3,
              yPct: 27.5,
              wPct: 22.5,
              hPct: 3.9,
              label: 'Filter Kategori & + Tambah Pattern',
              arrowFrom: 'right',
            },
          ],
          caption:
            'Ketujuh tab berada dalam satu jendela. Di tab Pola Waktu, Anda bisa menyaring pola berdasarkan kategori (Semua, Demand, Reservoir, Pompa, Energi, Sumber) dan menambah pola baru.',
        },
        {
          id: 'm5-s2',
          stepBadge: 'Langkah 2',
          src: './assets/help/help-operational.png',
          alt: 'Grafik batang pengali 24 jam dan grid kotak angka pengali pada PAT-HARIAN',
          screenArea: 'Kartu Pattern PAT-HARIAN menampilkan kategori, bar chart live, dan input #1-#24',
          annotations: [
            {
              stepNum: 1,
              xPct: 16.3,
              yPct: 32.9,
              wPct: 67.3,
              hPct: 24.3,
              label: 'PAT-HARIAN: Grafik Batang Live & Input Angka #1 s.d. #24',
              arrowFrom: 'top',
            },
            {
              stepNum: 2,
              xPct: 16.3,
              yPct: 58.7,
              wPct: 67.3,
              hPct: 24.3,
              label: 'PAT-NIAGA: Pola pemakaian niaga/industri 24 jam',
              arrowFrom: 'bottom',
            },
          ],
          caption:
            'Setiap angka pengali (#1 hingga #24) langsung digambar sebagai grafik batang biru agar pemula mudah mengecek jam beban puncak pagi dan sore.',
        },
        {
          id: 'm5-s3',
          stepBadge: 'Langkah 3',
          src: './assets/help/help-inspector.png',
          alt: 'Dropdown Material dan Kekasaran pada Inspector terhubung dengan Data Operasional',
          screenArea: 'Panel Kanan Inspector memperlihatkan daftar Material, Kekasaran, dan Pola',
          annotations: [
            {
              stepNum: 1,
              xPct: 76.2,
              yPct: 38.2,
              wPct: 22.7,
              hPct: 33.9,
              label: 'Data dari Pustaka & Pola dipilih langsung di Inspector',
              arrowFrom: 'left',
            },
          ],
          caption:
            'Semua Pola, Kurva, Pustaka Pompa, dan Pustaka Pipa yang dibuat di Data Operasional otomatis muncul di dropdown Inspector Aset maupun Pengaturan Simulasi.',
        },
        {
          id: 'm5-s4',
          stepBadge: 'Langkah 4',
          src: './assets/help/help-bottom-panel.png',
          alt: 'Kolom atribut tersinkron ke Tabel Data di panel bawah',
          screenArea: 'Tabel Data pada panel bawah yang ikut menampilkan data aset & atribut kustom',
          annotations: [
            {
              stepNum: 1,
              xPct: 4.1,
              yPct: 71.2,
              wPct: 70.2,
              hPct: 24.2,
              label: 'Atribut & kolom Pola ikut tampil di Tabel Data',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Kolom tambahan dari tab Atribut Kustom maupun penetapan Pola (PAT-HARIAN / PAT-NIAGA) langsung masuk ke kartu properti aset dan Tabel Data.',
        },
      ],
    },
    controlGroups: [
      {
        groupTitle: 'A. Tab 1: Pola Waktu (Patterns) & Tab 2: Kurva (Curves)',
        items: [
          {
            name: 'Filter Kategori Pola & + Tambah Pattern',
            inputType: 'Dropdown Filter + Tombol Aksi',
            status: 'Opsional',
            realisticExample: 'Pilih filter "Kebutuhan" lalu buat PAT_RUMAH dengan puncak 1.6 pada jam #7 dan jam #18.',
            effectIfChangedOrEmpty:
              'Mengubah jumlah atau angka pengali (#1..#24) langsung mengubah debit jam-jaman pada junction yang memakai ID pola tersebut. Tombol + Langkah menambah jam ke-25, tombol Salin menggandakan pola.',
            optionsComparison: [
              {
                optionName: 'Kebutuhan (demand)',
                meaningAndBehavior: 'Pengali fluktuasi konsumsi air harian pada Junction dan Titik Pelanggan.',
                whenToChoose: 'Pilih untuk jam pemakaian warga, pasar, rumah sakit, atau industri.',
              },
              {
                optionName: 'Reservoir (reservoir)',
                meaningAndBehavior: 'Pengali variasi tinggi muka air Total Head pada Reservoir.',
                whenToChoose: 'Pilih bila tinggi muka air sungai/intake pasang-surut sepanjang hari.',
              },
              {
                optionName: 'Pompa (pump)',
                meaningAndBehavior: 'Pengali kecepatan putar relatif pompa (1.0 = normal, 0 = berhenti, 1.1 = lebih cepat).',
                whenToChoose: 'Pilih untuk memodelkan pompa ber-inverter (VFD) yang berputar sesuai jadwal jam.',
              },
              {
                optionName: 'Energi (energy)',
                meaningAndBehavior: 'Pengali tarif listrik kWh sesuai jam PLN (misal tarif WBP malam lebih mahal).',
                whenToChoose: 'Pilih di Pengaturan Simulasi > Energi atau per pompa untuk menghitung biaya rupiah/kWh akurat.',
              },
              {
                optionName: 'Sumber Kualitas (source)',
                meaningAndBehavior: 'Pengali konsentrasi zat kimia (misal dosis injeksi klorin) per jam.',
                whenToChoose: 'Pilih saat memodelkan injeksi klorinator yang berbeda dosis pagi dan malam.',
              },
            ],
          },
          {
            name: 'Tipe Kurva (+ Tambah Kurva, Tabel X/Y & Validasi Kurva)',
            inputType: 'Dropdown + Tabel Koordinat + Grafik SVG',
            status: 'Opsional',
            realisticExample: 'Buat CRV_POMPA bertipe PUMP dengan titik (0, 60), (40, 48), dan (90, 15).',
            effectIfChangedOrEmpty:
              'Sistem langsung memvalidasi urutan titik. Jika grafik Pump tidak menurun dari debit kecil ke besar, muncul banner peringatan agar EPANET tidak gagal membaca kurva.',
            optionsComparison: [
              {
                optionName: 'PUMP (H vs Q)',
                meaningAndBehavior: 'Menghubungkan Debit Flow (X) dengan Head Tekanan Pompa (Y). Syarat EPANET: nilai Y harus menurun saat X naik.',
                whenToChoose: 'Dipasang pada Pompa bermode Kurva Kustom.',
              },
              {
                optionName: 'EFFICIENCY (% vs Q)',
                meaningAndBehavior: 'Menghubungkan Debit Flow (X) dengan Efisiensi Motor-Pompa % (Y).',
                whenToChoose: 'Dipasang pada bagian Energi di Inspector Pompa untuk hitungan kWh yang lebih realistis.',
              },
              {
                optionName: 'VOLUME (V vs Level)',
                meaningAndBehavior: 'Menghubungkan ketinggian air tangki (X) dengan volume air aktual (Y).',
                whenToChoose: 'Wajib dipilih bila bentuk tangki bukan silinder rata (misal menara air kerucut/bola).',
              },
              {
                optionName: 'HEADLOSS (HL vs Q)',
                meaningAndBehavior: 'Menghubungkan Debit (X) dengan Kehilangan Tekanan (Y).',
                whenToChoose: 'Dipasang khusus untuk katup bertipe GPV (General Purpose Valve).',
              },
            ],
          },
        ],
      },
      {
        groupTitle: 'B. Tab 3 & Tab 4: Pustaka Pompa & Pustaka Pipa (Templat Aset)',
        items: [
          {
            name: 'Pustaka Pompa (Nama, Mode 1-point/3-point/constant-power/custom-curve, Eff %)',
            inputType: 'Form Preset + Tombol Terapkan',
            status: 'Opsional',
            realisticExample: 'Simpan preset "Grundfos CR-32 (30 kW, Eff 78%)" lalu klik Terapkan ke Pompa Terpilih.',
            effectIfChangedOrEmpty:
              'Membantu Anda menerapkan spesifikasi teknis pompa standar perusahaan ke banyak unit pompa sekaligus tanpa mengetik ulang angka satu per satu.',
          },
          {
            name: 'Pustaka Pipa (Nama, Material, Diameter mm, Kekasaran, Tahun, Area Kebocoran)',
            inputType: 'Form Preset + Tombol Terapkan',
            status: 'Opsional',
            realisticExample: 'Simpan preset "HDPE PN10 Ø110 mm" (Kekasaran 145) dan terapkan ke seluruh pipa tersier.',
            effectIfChangedOrEmpty:
              'Mengisi otomatis diameter, material, tahun, kekasaran, dan parameter kebocoran pipa yang dipilih di peta serta tampil di dropdown Inspector Pipa.',
          },
        ],
      },
      {
        groupTitle: 'C. Tab 5 & 6: Kontrol Sederhana & Aturan Berbasis Kondisi + Tab 7: Atribut Kustom',
        items: [
          {
            name: 'Kontrol Sederhana (Simple Controls)',
            inputType: 'Teks Sintaks EPANET 1 Baris',
            status: 'Opsional',
            realisticExample: 'LINK PMP-1 OPEN IF NODE T-1 BELOW 2.0 (Nyalakan pompa bila air tangki T-1 turun di bawah 2 m).',
            effectIfChangedOrEmpty:
              'Dievaluasi EPANET 2.2 pada setiap jam simulasi EPS untuk menyalakan/mematikan pompa atau membuka/menutup pipa/katup otomatis.',
          },
          {
            name: 'Aturan (Rule-Based Controls)',
            inputType: 'Editor Teks Multi-Baris',
            status: 'Opsional',
            realisticExample: 'RULE PompaMalam / IF SYSTEM CLOCKTIME >= 22:00 / AND NODE T-1 LEVEL < 4.5 / THEN PUMP PMP-1 STATUS IS OPEN',
            effectIfChangedOrEmpty:
              'Mendukung kondisi gabungan (AND / OR) berbasis jam sistem, level tangki, tekanan junction, maupun debit pipa.',
          },
          {
            name: 'Atribut Kustom (Nama, Target Aset, Tipe Teks/Angka, Satuan, Nilai Default, Izinkan Null)',
            inputType: 'Form Skema Tabel',
            status: 'Opsional',
            realisticExample: 'Nama: "Tahun_Rehab", Target: "Pipa (Pipe)", Tipe: "number", Izinkan Null: dicentang.',
            effectIfChangedOrEmpty:
              'Menambahkan field ekstra di Inspector Aset dan Tabel Data; kotak Izinkan Null menentukan boleh tidaknya kolom dikosongkan tanpa memaksa nilai default.',
          },
        ],
      },
    ],
    troubleshooting: [
      {
        mistake: 'Sudah mengisi 24 angka pada Pola, tetapi saat simulasi debit air tidak berubah sama sekali',
        whyItHappens:
          'Pola tersebut baru dibuat di Data Operasional, belum dihubungkan ke Junction (atau Pengaturan Simulasi masih memakai mode Periode tetap 0:00 jam).',
        quickFix:
          'Pilih Junction di peta > isi Pola kebutuhan dengan nama pola Anda > lalu buka Pengaturan Simulasi dan ubah Mode analisis waktu menjadi Periode diperpanjang (misal 24:00).',
      },
      {
        mistake: 'Simulasi error dengan pesan kurva pompa tidak valid (Illegal pump curve)',
        whyItHappens:
          'Di tab Kurva, urutan angka Flow (X) tidak menanjak naik atau nilai Head (Y) malah ikut naik saat Flow bertambah.',
        quickFix:
          'Buka tab Kurva, perhatikan banner kuning, dan pastikan semakin besar Flow (X), semakin kecil nilai Head (Y).',
      },
    ],
    tocSubItems: [
      'Tab 1: Pola Waktu (Demand, Reservoir, Pompa, Energi, Sumber) + Bar Chart 24 Jam',
      'Tab 2: Kurva (PUMP, EFFICIENCY, VOLUME, HEADLOSS) + Validasi Otomatis',
      'Tab 3 & 4: Pustaka Pompa & Pustaka Pipa (Simpan & Terapkan Preset)',
      'Tab 5 & 6: Kontrol Sederhana & Aturan Logika Multi-Baris (Rules)',
      'Tab 7: Atribut Kustom (Skema Data Tambahan per Jenis Aset)',
    ],
  },

  /* =========================================================================
     MODUL 06: PENGATURAN SIMULASI, 15 DEMO BELAJAR, JALANKAN EPS & LAPORAN .RPT
     ========================================================================= */
  {
    id: 'modul-6-simulation-eps-report',
    moduleNumber: 6,
    icon: 'cpu',
    title: 'Pengaturan Simulasi, 15 Demo Belajar, TimeScrubber EPS & Laporan .RPT',
    menuPath: 'Toolbar Atas → Pengaturan Simulasi / Demo Simulasi (15 Contoh) / Simulasikan (F5)',
    shortHook:
      'Semua parameter mesin hidraulika EPANET 2.2—dari satuan debit LPS/GPM, rumus Hazen-Williams/Darcy-Weisbach, durasi 24 jam, analisis DDA vs PDA, kualitas air/klorin, biaya kWh, hingga 15 model demo siap belajar—ada di modul ini.',
    realFunction: {
      whenToOpen:
        'Buka Pengaturan Simulasi sebelum menjalankan kalkulasi jika ingin mengganti unit debit, mengaktifkan simulasi 24 jam (EPS), beralih ke Pressure-Driven Analysis (PDA), atau menghitung umur air & sisa klorin. Buka Demo Simulasi bila pemula ingin langsung belajar dari contoh jaringan jadi.',
      problemSolved:
        'Kesalahan memilih unit (misal LPS dikira LPM) atau membiarkan durasi 0:00 membuat simulasi tidak menggambarkan fluktuasi tangki 24 jam atau salah membaca tekanan saat kekurangan air.',
      finalResult:
        'Simulasi EPANET 2.2 WebAssembly tereksekusi dalam hitungan milidetik, menghasilkan TimeScrubber jam-ke-jam di atas peta, serta Laporan Diagnostik (.rpt) lengkap dengan ID aset bermasalah yang bisa diklik.',
    },
    steps: [
      {
        stepNumber: 1,
        title: 'Mulai cepat belajar lewat 15 Demo Simulasi (opsional untuk latihan)',
        exactClickAction:
          'Klik tombol Demo di toolbar atas, pakai panah < > atau dropdown untuk memilih dari #01 Gravitasi Murni Cabang hingga #15 SPAM Terpadu Multi-Zona (Pompa + Tangki + PRV + SR), perhatikan badge zona UTM (46N–54S) serta kode EPSG, lalu klik Muat & Simulasikan.',
        systemResponse:
          'Jaringan contoh lengkap dengan belokan pipa (vertices) mengikuti koridor jalan nyata dan panjang pipa metrik UTM langsung termuat ke peta Indonesia, simulasi otomatis berjalan, dan Laporan Diagnostik terbuka untuk dipelajari.',
      },
      {
        stepNumber: 2,
        title: 'Atur Unit, Headloss, Waktu (EPS), DDA/PDA & Kualitas di Pengaturan Simulasi',
        exactClickAction:
          'Klik ikon roda gigi Pengaturan Simulasi di toolbar atas. Gunakan daftar 14 sub-bagian di sisi kiri (Umum, Waktu, Kebutuhan, Hidraulika, Kualitas air, Energi) lalu klik Simpan pengaturan.',
        systemResponse:
          'Seluruh unit konversi di Inspector, Legenda peta, Status Bar, serta mesin EPANET 2.2 langsung menyesuaikan setelan baru.',
      },
      {
        stepNumber: 3,
        title: 'Jalankan Simulasi [F5] dan geser TimeScrubber (jika durasi > 0:00)',
        exactClickAction:
          'Tekan F5 atau klik tombol Simulasikan di toolbar atas. Jika durasi > 0:00 (EPS), gunakan tombol Play/Pause, kecepatan (1x), panah jam, atau dropdown waktu yang tampil tepat sebelum tombol AI Agent di toolbar atas.',
        systemResponse:
          'Warna node dan pipa serta panah aliran langsung beranimasi dari jam ke jam sesuai perubahan konsumsi air dan naik-turunnya muka air tangki.',
      },
      {
        stepNumber: 4,
        title: 'Baca KPI dan laporan utuh (.rpt) dengan ID aset & seksi yang bisa diklik',
        exactClickAction:
          'Klik badge status di Status Bar atau ikon Laporan untuk membuka Laporan Simulasi & Diagnostik EPANET 2.2. Gulir laporan .rpt utuh ke bawah/samping, klik ID aset (misal J-3, P-1) atau tag seksi seperti [CONTROLS], lalu gunakan Salin .rpt atau Unduh .rpt bila diperlukan.',
        systemResponse:
          'Peta otomatis men-zoom dan memilih node/pipa yang Anda klik. Jendela laporan menyediakan 5 tab utama (Laporan .rpt utuh, Neraca Air IWA & NRW, DMA & Sensor, Energi Pompa beserta Penjadwal Pompa, serta Kualitas Air & Reaction Report beserta Perencana Auto-Flushing), dapat diubah ukurannya lewat pegangan sudut/tepi di desktop, serta menyediakan tombol Salin .rpt, Unduh .rpt, Ekspor PDF Eksekutif, dan Tabel Data.',
      },
    ],
    carousel: {
      markerLabel: '[CAROUSEL SCREENSHOT: Langkah 1 - 4]',
      title: '15 Demo Simulasi, Pengaturan Simulasi 14 Sub-Bagian & Laporan Diagnostik .RPT',
      slides: [
        {
          id: 'm6-s1',
          stepBadge: 'Langkah 1',
          src: './assets/help/help-demo-modal.png',
          alt: 'Dialog Demo Simulasi Hidrolika dengan 15 Contoh Belajar',
          screenArea: 'Jendela Demo Simulasi menampilkan pemilih #01–#15, panduan konsep, dan 2 tombol muat',
          annotations: [
            {
              stepNum: 1,
              xPct: 25.4,
              yPct: 22.3,
              wPct: 49.2,
              hPct: 5.0,
              label: 'Pilih Demo #01 s.d. #15 dengan Dropdown / Panah < >',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 2,
              xPct: 26.4,
              yPct: 33.1,
              wPct: 38.2,
              hPct: 3.4,
              label: 'Badge Zona UTM (46N-54S) & Kode EPSG',
              arrowFrom: 'right',
            },
            {
              stepNum: 3,
              xPct: 26.7,
              yPct: 57.5,
              wPct: 46.6,
              hPct: 14.3,
              label: 'Panduan Konsep & Parameter Demo Terpilih',
              arrowFrom: 'top',
            },
            {
              stepNum: 4,
              xPct: 61.9,
              yPct: 86.7,
              wPct: 12.7,
              hPct: 4.0,
              label: 'Muat & Simulasikan (atau Muat Jaringan Saja)',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Pemula dapat mencoba 15 kasus hidrolika nyata (#01 Gravitasi Murni Cabang sampai #15 SPAM Terpadu Multi-Zona (Pompa + Tangki + PRV + SR)). Seluruh 15 demo dibekali geometri belokan pipa (vertices) mengikuti koridor jalan, zona UTM eksplisit Indonesia (46N–54S) beserta badge EPSG, dan panjang pipa metrik UTM.',
        },
        {
          id: 'm6-s2',
          stepBadge: 'Langkah 2',
          src: './assets/help/help-sim-settings.png',
          alt: 'Pengaturan simulasi dengan navigasi 6 kategori / 14 sub-bagian',
          screenArea: 'Modal Pengaturan Simulasi: navigasi kiri dan kolom formulir di kanan',
          annotations: [
            {
              stepNum: 1,
              xPct: 21.2,
              yPct: 14.3,
              wPct: 15.0,
              hPct: 71.3,
              label: 'Navigasi 6 Grup / 14 Sub-bagian Pengaturan',
              arrowFrom: 'right',
            },
            {
              stepNum: 2,
              xPct: 36.2,
              yPct: 14.3,
              wPct: 42.7,
              hPct: 71.3,
              label: 'Unit Debit, Tekanan, Rumus Headloss & Opsi',
              arrowFrom: 'left',
            },
            {
              stepNum: 3,
              xPct: 65.9,
              yPct: 87.3,
              wPct: 11.3,
              hPct: 3.5,
              label: 'Simpan Pengaturan',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Pengaturan Simulasi memuat seluruh opsi resmi EPANET 2.2. Gunakan menu kiri untuk melompat cepat ke Waktu, Kebutuhan (DDA/PDA), Konvergensi, Kualitas Air, atau Energi.',
        },
        {
          id: 'm6-s3',
          stepBadge: 'Langkah 3',
          src: './assets/help/help-sim-canvas.png',
          alt: 'Hasil simulasi Demo 15 aktif di peta dengan legenda warna, kontrol EPS 24 jam, dan Status Bar hijau',
          screenArea: 'Kanvas peta setelah simulasi berjalan dengan legenda Tekanan & Aliran serta kontrol EPS',
          annotations: [
            {
              stepNum: 1,
              xPct: 4.4,
              yPct: 18.0,
              wPct: 11.3,
              hPct: 43.0,
              label: 'Legenda Tekanan & Aliran terhitung otomatis',
              arrowFrom: 'right',
            },
            {
              stepNum: 2,
              xPct: 50.0,
              yPct: 5.8,
              wPct: 13.7,
              hPct: 3.3,
              label: 'Kontrol Play/Pause, Kecepatan (1x) & Jam EPS',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 3,
              xPct: 59.5,
              yPct: 96.6,
              wPct: 27.6,
              hPct: 3.0,
              label: 'Badge Simulasi berhasil (klik untuk .rpt)',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Setelah menekan F5 atau Simulasikan, node dan pipa diwarnai sesuai tekanan dan debitnya. Untuk durasi EPS > 0:00, kontrol pemutar waktu muncul di atas peta tepat sebelum tombol AI Agent.',
        },
        {
          id: 'm6-s4',
          stepBadge: 'Langkah 4',
          src: './assets/help/help-demo-report.png',
          alt: 'Laporan Simulasi & Diagnostik EPANET 2.2 dengan ringkasan KPI dan teks .rpt',
          screenArea: 'Modal Laporan Simulasi menampilkan 4 kartu KPI atas dan teks .rpt di bawahnya',
          annotations: [
            {
              stepNum: 1,
              xPct: 13.4,
              yPct: 18.2,
              wPct: 73.3,
              hPct: 7.4,
              label: 'Ringkasan KPI: Tekanan Min/Maks, Kecepatan Maks, Energi Pompa',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 2,
              xPct: 13.4,
              yPct: 27.1,
              wPct: 47.0,
              hPct: 3.7,
              label: '5 Tab: .rpt, Neraca Air IWA & NRW, DMA & Sensor, Energi Pompa, Kualitas Air',
              arrowFrom: 'top',
            },
            {
              stepNum: 3,
              xPct: 13.4,
              yPct: 36.8,
              wPct: 73.1,
              hPct: 48.6,
              label: 'Teks Resmi .rpt (Klik ID biru/aset untuk Zoom ke peta)',
              arrowFrom: 'top',
            },
            {
              stepNum: 4,
              xPct: 13.4,
              yPct: 89.2,
              wPct: 73.3,
              hPct: 4.5,
              label: 'Salin .rpt · Unduh .rpt · CAD .dxf · Laporan PDF · Cetak Layout · OK',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Laporan Simulasi kini memuat 5 tab lengkap (.rpt & Diagnostik, Neraca Air IWA & NRW, DMA & Sensor, Energi Pompa + Penjadwal Pompa, serta Kualitas Air & Reaction Report + Perencana Auto-Flushing). Tombol aksi bawah mendukung Salin/Unduh .rpt, CAD .dxf, Ekspor Laporan PDF, dan Cetak Layout Peta.',
        },
      ],
    },
    controlGroups: [
      {
        groupTitle: 'A. Bagian Umum (Satuan Aliran, Tekanan, Rumus Headloss & Laporan Status)',
        items: [
          {
            name: 'Unit aliran (Flow units) — 10 Pilihan Lengkap',
            inputType: 'Dropdown Pilihan',
            status: 'Wajib diisi',
            realisticExample: 'Pilih "LPS (Liter per detik)" untuk proyek SPAM/PDAM standar di Indonesia.',
            effectIfChangedOrEmpty:
              'Menentukan satuan seluruh debit pipa dan demand junction, serta otomatis mengarahkan sistem satuan panjang SI (m, mm) atau US (ft, in).',
            optionsComparison: [
              {
                optionName: 'SI Metrik: LPS · LPM · MLD · CMH · CMD',
                meaningAndBehavior: 'LPS (Liter/detik), LPM (Liter/menit), MLD (Juta liter/hari), CMH (m³/jam), CMD (m³/hari). Panjang otomatis meter & diameter milimeter.',
                whenToChoose: 'LPS paling umum untuk desain teknis SPAM di Indonesia; CMH/CMD sering dipakai untuk neraca air IPA/produksi.',
              },
              {
                optionName: 'US Customary: CFS · GPM · MGD · IMGD · AFD',
                meaningAndBehavior: 'CFS (ft³/dtk), GPM (Galon/menit), MGD/IMGD (Juta galon/hari), AFD (Acre-feet/hari). Panjang memakai feet & diameter inci.',
                whenToChoose: 'Pilih hanya bila mengerjakan proyek/standar spesifikasi Amerika atau membuka file .inp berunit GPM.',
              },
            ],
          },
          {
            name: 'Unit tekanan (Pressure units)',
            inputType: 'Dropdown Pilihan',
            status: 'Wajib diisi',
            realisticExample: 'Pilih "Meter (m)" agar mudah dibandingkan langsung dengan elevasi tanah.',
            effectIfChangedOrEmpty:
              'Mengubah tampilan seluruh angka Tekanan pada peta, grafik, dan Inspector (10 m ≈ 1 bar ≈ 98.1 kPa ≈ 14.2 psi).',
            optionsComparison: [
              {
                optionName: 'Meter (m)',
                meaningAndBehavior: 'Mengukur tekanan sebagai tinggi kolom air (meter head). Paling mudah dibandingkan langsung dengan elevasi tanah.',
                whenToChoose: 'Pilihan utama untuk proyek SPAM/PDAM di Indonesia (10 m ≈ 1 bar).',
              },
              {
                optionName: 'Kilopascal (kPa)',
                meaningAndBehavior: 'Satuan SI metrik tekanan pipa (1 meter kolom air ≈ 9.81 kPa, sehingga 15 m ≈ 147 kPa).',
                whenToChoose: 'Pilih jika spesifikasi teknis pipa atau laporan proyek mensyaratkan satuan kPa.',
              },
              {
                optionName: 'PSI (psi)',
                meaningAndBehavior: 'Satuan imperial Inggris (pounds per square inch; 10 m ≈ 14.22 psi).',
                whenToChoose: 'Pilih hanya bila sedang membaca data pompa atau manometer berskala PSI.',
              },
            ],
          },
          {
            name: 'Formula kehilangan head (Headloss formula)',
            inputType: 'Dropdown Pilihan',
            status: 'Wajib diisi',
            realisticExample: 'Pilih "Hazen-Williams (H-W)" dengan nilai C = 130–145 untuk pipa air bersih PVC/HDPE.',
            effectIfChangedOrEmpty:
              'Menentukan rumus matematika gesekan pipa sekaligus arti angka Kekasaran pada seluruh pipa!',
            optionsComparison: [
              {
                optionName: 'Hazen-Williams (H-W)',
                meaningAndBehavior: 'Paling populer untuk air bersih bersuhu normal. Koefisien C besar (130–150) berarti pipa licin; C kecil (80–100) berarti pipa kasar/kerak.',
                whenToChoose: 'Pilihan utama proyek PDAM & SPAM air bersih di Indonesia.',
              },
              {
                optionName: 'Darcy-Weisbach (D-W)',
                meaningAndBehavior: 'Rumus fisika universal memakai kekasaran absolut dalam milimeter (misal 0.0015 mm untuk PVC, 0.25 mm untuk besi).',
                whenToChoose: 'Pilih untuk pipa non-air, variasi suhu/viskositas tinggi, atau studi akademik presisi aliran laminar-turbulen.',
              },
              {
                optionName: 'Chezy-Manning (C-M)',
                meaningAndBehavior: 'Memakai koefisien Manning n kecil (misal 0.010–0.015). Semakin besar n semakin kasar.',
                whenToChoose: 'Lebih sering dipakai pada pipa berdiameter sangat besar atau saluran aliran penuh mendekati saluran terbuka.',
              },
            ],
          },
          {
            name: 'Laporan status (Status report)',
            inputType: 'Dropdown Pilihan',
            status: 'Opsional',
            realisticExample: 'Pilih "Penuh (Full)" saat mencari penyebab kenapa simulasi gagal konvergen.',
            effectIfChangedOrEmpty:
              'Tidak mempengaruhi hasil hitungan, hanya menentukan seberapa rinci isi teks di Laporan .rpt.',
            optionsComparison: [
              {
                optionName: 'Tidak (NO)',
                meaningAndBehavior: 'Laporan .rpt hanya mencatat ringkasan singkat hasil akhir tanpa log pergantian status pompa atau katup.',
                whenToChoose: 'Pilih jika jaringan sudah stabil dan Anda hanya butuh laporan teks yang ringkas.',
              },
              {
                optionName: 'Ya (YES)',
                meaningAndBehavior: 'Mencatat setiap pompa, katup, dan tangki yang berubah status (buka/tutup/penuh) di tiap langkah waktu simulasi.',
                whenToChoose: 'Pilihan seimbang untuk memantau jam kapan pompa hidup-mati dalam simulasi 24 jam.',
              },
              {
                optionName: 'Penuh (FULL)',
                meaningAndBehavior: 'Menambahkan log error konvergensi tiap iterasi matriks hidraulik ke dalam laporan .rpt.',
                whenToChoose: 'Pilih saat melakukan troubleshooting kenapa simulasi gagal atau muncul Error 200.',
              },
            ],
          },
        ],
      },
      {
        groupTitle: 'B. Bagian Waktu (Mode Analisis & 7 Interval Waktu EPS)',
        items: [
          {
            name: 'Mode analisis waktu & Total durasi',
            inputType: 'Dropdown + Jam:Menit',
            status: 'Wajib diisi',
            realisticExample: 'Pilih "Periode diperpanjang" dengan Total durasi "24:00" dan Waktu mulai "12:00 AM".',
            effectIfChangedOrEmpty:
              'Memilih Periode tetap mengatur Total durasi ke 0:00 (memotret jaringan pada 1 kondisi tetap). Mengisi 24:00 mengaktifkan simulasi 24 jam dan TimeScrubber.',
          },
          {
            name: 'Langkah waktu hidrolik · Pelaporan · Pola · Kualitas · Aturan · Mulai laporan · Waktu mulai',
            inputType: 'Input Durasi HH:MM & Teks Jam',
            status: 'Opsional',
            realisticExample: 'Hidrolik 1:00, Pelaporan 1:00, Pola 1:00, Kualitas 0:05, Aturan 0:06, Mulai laporan 0:00.',
            effectIfChangedOrEmpty:
              'Langkah hidrolik menentukan seberapa sering EPANET menghitung ulang tekanan & level tangki. Langkah kualitas disarankan ~1/10 langkah hidrolik agar pelacakan klorin tidak melompat.',
          },
        ],
      },
      {
        groupTitle: 'C. Bagian Kebutuhan (DDA vs PDA & Emitor) serta Hidraulika (Konvergensi, Kontrol, Fluida)',
        items: [
          {
            name: 'Pengali kebutuhan global (Global demand multiplier)',
            inputType: 'Angka Pengali',
            status: 'Opsional',
            realisticExample: 'Isi "1.0" untuk hari normal, "1.25" untuk proyeksi kenaikan pelanggan 5 tahun lagi, atau "1.5" untuk puncak jam sibuk.',
            effectIfChangedOrEmpty:
              'Mengalikan seluruh demand di semua junction tanpa mengubah angka aslinya satu per satu.',
          },
          {
            name: 'Model kebutuhan: DDA vs PDA (+ Tekanan minimum, Tekanan yang diperlukan, Eksponen tekanan)',
            inputType: 'Dropdown + 3 Parameter Angka',
            status: 'Wajib diisi',
            realisticExample: 'Pilih PDA dengan Tekanan minimum = 0 m, Tekanan yang diperlukan = 10 m, Eksponen = 0.5.',
            effectIfChangedOrEmpty:
              'Sangat menentukan apakah jaringan kekurangan air masih memaksa mengambil debit penuh atau berkurang secara realistis!',
            optionsComparison: [
              {
                optionName: 'DDA (Analisis Berbasis Kebutuhan / Demand Driven)',
                meaningAndBehavior: 'Memaksa 100% permintaan debit warga tetap keluar meski tekanan pipa jatuh sampai negatif (minus).',
                whenToChoose: 'Cocok untuk tahap desain awal saat memeriksa di mana saja titik yang tekanannya tidak memenuhi syarat.',
              },
              {
                optionName: 'PDA (Analisis Berbasis Tekanan / Pressure Driven)',
                meaningAndBehavior: 'Air keluar sesuai tekanan nyata: 0% jika P ≤ Tekanan minimum, naik bertahap hingga 100% jika P ≥ Tekanan yang diperlukan (min +0.1 lebih tinggi dari Tekanan min).',
                whenToChoose: 'Wajib dipilih untuk mengevaluasi jaringan eksisting yang sering kekurangan air, analisis krisis kekeringan, atau pemodelan kebocoran.',
              },
            ],
          },
          {
            name: 'Emitor (Eksponen emitor, Arus balik diizinkan)',
            inputType: 'Angka + Dropdown Ya/Tidak',
            status: 'Opsional',
            realisticExample: 'Eksponen standar 0.5 (rumus orifis), Arus balik diizinkan = Tidak.',
            effectIfChangedOrEmpty:
              'Jika Arus balik diizinkan = Tidak, node bertekanan negatif yang punya koefisien emiter tidak akan menyedot udara/air masuk kembali ke dalam jaringan.',
          },
          {
            name: 'Konvergensi (Percobaan maks, Akurasi, Jika tidak seimbang: Continue vs Stop, Iterasi tambahan, Kesalahan head/aliran maks)',
            inputType: 'Angka + Dropdown',
            status: 'Opsional',
            realisticExample: 'Percobaan maks 40–200, Akurasi 0.001, Jika tidak seimbang = Lanjutkan, Iterasi tambahan = 10.',
            effectIfChangedOrEmpty:
              'Jika Akurasi diperkecil (misal 0.0001) namun jaringan rumit banyak PRV, naikkan Percobaan maks supaya tidak berhenti prematur. Pilih Stop bila ingin simulasi langsung gagal keras saat iterasi tak seimbang.',
          },
          {
            name: 'Kontrol sehari (Frekuensi pemeriksaan, Pemeriksaan maks, Batas kedalaman) & Properti Fluida (Viskositas relatif, Berat jenis)',
            inputType: 'Angka Parameter',
            status: 'Opsional',
            realisticExample: 'Biarkan Viskositas relatif = 1.0 dan Berat jenis = 1.0 untuk air bersih PDAM suhu 20°C.',
            effectIfChangedOrEmpty:
              'Frekuensi cek status & Batas kedalaman (damping limit) dipakai menstabilkan PRV/PSV yang sering berosilasi buka-tutup. Viskositas & berat jenis diubah hanya jika fluida bukan air bersih.',
          },
        ],
      },
      {
        groupTitle: 'D. Bagian Kualitas Air (Analisis, Reaksi, Dinding) & Bagian Energi',
        items: [
          {
            name: 'Analisis Kualitas Air (+ Nama kimia, Satuan massa, ID simpul sumber, Toleransi)',
            inputType: 'Dropdown + Teks/Angka',
            status: 'Opsional',
            realisticExample: 'Pilih "Kimia" dengan Nama "Chlorine" (mg/L), atau pilih "Usia air" untuk mencari pipa buntu yang airnya mengendap >24 jam.',
            effectIfChangedOrEmpty:
              'Untuk Kimia/Usia air/Jejak, pastikan Total durasi waktu diatur ke EPS (misal 24:00 atau 72:00) agar pergerakan paket air terlihat.',
            optionsComparison: [
              {
                optionName: 'Tidak ada (NONE)',
                meaningAndBehavior: 'Hanya menjalankan simulasi hidraulika (debit & tekanan) tanpa melacak kualitas air.',
                whenToChoose: 'Pilihan tercepat bila baru mengecek kecukupan tekanan dan ukuran pipa.',
              },
              {
                optionName: 'Kimia (CHEMICAL)',
                meaningAndBehavior: 'Melacak konsentrasi zat kimia (seperti sisa klorin mg/L atau ug/L) beserta peluruhan di aliran utama (bulk) & dinding pipa (wall).',
                whenToChoose: 'Pilih untuk memastikan sisa klorin bebas masih terjaga ≥0.2 mg/L hingga pelanggan terjauh.',
              },
              {
                optionName: 'Usia air (AGE)',
                meaningAndBehavior: 'Menghitung berapa jam rata-rata air berada sejak keluar dari sumber reservoir hingga sampai ke tiap rumah.',
                whenToChoose: 'Sangat efektif untuk mendeteksi titik stagnasi (dead-end) pada jaringan distribusi.',
              },
              {
                optionName: 'Jejak (TRACE)',
                meaningAndBehavior: 'Menunjukkan persentase (%) air yang berasal dari satu ID simpul sumber tertentu (wajib isi ID simpul sumber, misal R-1).',
                whenToChoose: 'Pilih bila kota memiliki 2–3 IPA/Reservoir yang bercampur di jaringan dan Anda ingin melihat batas jangkauan masing-masing sumber.',
              },
            ],
          },
          {
            name: 'Konstanta reaksi (Urutan bulk/dinding/tangki, Koefisien bulk & dinding global) & Interaksi dinding (Potensi pembatas, Korelasi kekasaran, Difusivitas)',
            inputType: 'Angka Parameter Kimia',
            status: 'Opsional',
            realisticExample: 'Koefisien massal global = -0.5 /hari, Koefisien dinding global = -0.2 m/hari (tanda minus = peluruhan klorin).',
            effectIfChangedOrEmpty:
              'Nilai positif menandakan pertumbuhan konsentrasi, nilai negatif menandakan peluruhan (seperti habisnya klorin di pipa besi tua), dan 0 berarti zat konservatif tidak bereaksi.',
          },
          {
            name: 'Energi (Laporan penggunaan energi, Efisiensi pompa global %, Harga energi global/kWh, Pola harga energi, Biaya kebutuhan/kW)',
            inputType: 'Dropdown + Angka Tarif',
            status: 'Opsional',
            realisticExample: 'Efisiensi 75%, Harga energi 1444.7 (Rp/kWh), atau pilih Pola harga PLN untuk jam puncak.',
            effectIfChangedOrEmpty:
              'Hasil perhitungan total energi harian (kWh) dan estimasi biaya operasional pompa langsung muncul di ringkasan Laporan Simulasi.',
          },
        ],
      },
    ],
    troubleshooting: [
      {
        mistake: 'Simulasi Kualitas Air (Usia Air / Klorin) dijalankan, tapi angkanya semua 0',
        whyItHappens:
          'Mode analisis waktu masih dibiarkan pada Periode tetap (0:00 jam), padahal pergerakan partikel air dan reaksi kimia hanya dihitung pada simulasi waktu berjalan (EPS).',
        quickFix:
          'Buka Pengaturan Simulasi > Waktu > pilih Periode diperpanjang dan isi Total durasi misalnya 48:00 atau 72:00, lalu tekan F5.',
      },
      {
        mistake: 'Saat memilih PDA, hasil demand aktual jadi 0 di semua junction',
        whyItHappens:
          'Angka Tekanan yang diperlukan diisi terlalu tinggi (misal 50 m padahal sumber hanya memberi 25 m) atau Tekanan yang diperlukan disamakan dengan Tekanan minimum.',
        quickFix:
          'Buka Pengaturan Simulasi > Kebutuhan, pastikan Tekanan yang diperlukan minimal 0.1 lebih besar dari Tekanan minimum (standar PDAM: min 0 m, diperlukan 10 m).',
      },
    ],
    tocSubItems: [
      '15 Demo Simulasi Siap Belajar (#01 Gravitasi Murni Cabang s.d. #15 SPAM Terpadu Multi-Zona · Vertices Jalan & UTM 46N–54S / EPSG)',
      'Pengaturan Umum: 10 Unit Aliran, 3 Unit Tekanan, H-W / D-W / C-M, Status Report',
      'Waktu & EPS: Single vs Extended Period, 7 Interval Timestep & TimeScrubber',
      'Kebutuhan (DDA vs PDA & Emitor), Hidraulika (Konvergensi, Kontrol, Fluida)',
      'Kualitas Air (Kimia, Usia Air, Jejak + Konstanta Reaksi) & Analisis Energi Pompa',
    ],
  },

  /* =========================================================================
     MODUL 07: PETA DASAR, ELEVASI DEM, SIMBOLOGI PETA & PROYEKSI UTM INDONESIA
     ========================================================================= */
  {
    id: 'modul-7-peta-dem-simbologi-utm',
    moduleNumber: 7,
    icon: 'layers',
    title: 'Simbologi Peta, 4 Sumber Elevasi DEM, 7 Basemap & Proyeksi UTM NKRI',
    menuPath: 'Panel Kanan → Tab Peta (Simbologi, Elevasi & DEM, Lapisan Peta, Proyeksi & UTM)',
    shortHook:
      'Semua urusan visualisasi warna tekanan/kecepatan di peta, menyimpan tema peta presentasi, mengambil elevasi tanah SRTM/DEM raster lokal, mengganti citra satelit, hingga menyelaraskan zona UTM 46N–54S di Indonesia diatur lewat Panel Kanan Tab Peta.',
    realFunction: {
      whenToOpen:
        'Buka Tab Peta di Panel Kanan saat ingin mewarnai node/pipa agar titik tekanan kritis merah mencolok, memunculkan angka di atas pipa, menyinkronkan elevasi semua node ke DEM, mengganti basemap ke citra satelit, atau mengonversi tampilan koordinat ke meter UTM.',
      problemSolved:
        'Peta biru polos tanpa warna gradasi atau label membuat rapat evaluasi sulit menemukan di mana pipa berkecepatan macet atau rumah bertekanan di bawah 10 meter.',
      finalResult:
        'Peta jaringan tampil informatif lengkap dengan gradasi warna terklasifikasi, ukuran dinamis, panah arah aliran, overlay batas wilayah GeoJSON/XYZ, elevasi DEM yang seragam, dan koordinat UTM wilayah Indonesia yang tepat.',
    },
    steps: [
      {
        stepNumber: 1,
        title: 'Pilih atribut dan cara pengelompokan warna di Simbologi Node & Tautan',
        exactClickAction:
          'Buka Panel Kanan > klik tab Peta. Pada Simbologi node, ubah Warna berdasarkan ke Tekanan (m), pilih mode Rentang (misal Jeda cantik atau Jeda Manual), pilih Ramp warna, dan atur Label berdasarkan jika ingin menampilkan angka di kanvas.',
        systemResponse:
          'Warna lingkaran node, ketebalan garis pipa, panah aliran, serta kartu Legenda di kiri peta langsung berubah seketika.',
      },
      {
        stepNumber: 2,
        title: 'Simpan kombinasi warna sebagai Tema Simbologi',
        exactClickAction:
          'Atur Skala Rentang (Langkah waktu aktif vs Semua langkah waktu EPS), lalu klik ikon Save di sebelah dropdown Tema, beri nama misalnya "Audit Tekanan Jam Puncak", dan klik OK.',
        systemResponse:
          'Tema tersimpan dan bisa dipilih kembali dalam 1 klik kapan pun Anda membuka proyek.',
      },
      {
        stepNumber: 3,
        title: 'Sinkronkan elevasi seluruh node atau unggah DEM lokal Anda',
        exactClickAction:
          'Gulir ke grup Elevasi & DEM. Pilih Sumber DEM Elevasi, atur Offset Datum bila perlu, centang Auto-elevasi DEM saat tambah node, lalu klik Sinkronkan Elevasi DEM Semua Node (atau tombol Sinkron di header grup).',
        systemResponse:
          'Seluruh node di jaringan otomatis mengambil nilai ketinggian tanah dari sumber DEM aktif atau dari file .asc/.xyz/.csv/.tif yang Anda unggah.',
      },
      {
        stepNumber: 4,
        title: 'Ganti Lapisan Peta (Basemap), tambah GeoJSON/XYZ & atur Zona UTM',
        exactClickAction:
          'Di Lapisan Peta, pilih salah satu dari 7 basemap (misal Satellite Hybrid) atau unggah batas/rencana tata ruang GeoJSON. Di Proyeksi & Zona UTM, klik Sinkron atau pilih zona wilayah Indonesia (46N–54S).',
        systemResponse:
          'Latar peta langsung berganti dan indikator proyeksi menampilkan kode EPSG yang sesuai wilayah NKRI (misal UTM 48S · EPSG:32748 untuk Jawa Barat).',
      },
    ],
    carousel: {
      markerLabel: '[CAROUSEL SCREENSHOT: Langkah 1 - 4]',
      title: 'Mengatur Tema Simbologi, Kelas Warna, Elevasi DEM, Basemap & Zona UTM',
      slides: [
        {
          id: 'm7-s1',
          stepBadge: 'Langkah 1',
          src: './assets/help/help-symbology-utm.png',
          alt: 'Panel Kanan Tab Peta menampilkan Tema, Skala Rentang, Simbologi Node & Tautan',
          screenArea: 'Panel Kanan Tab Peta dan Legenda warna hasil simbologi di kanvas kiri',
          annotations: [
            {
              stepNum: 1,
              xPct: 75.8,
              yPct: 16.4,
              wPct: 23.2,
              hPct: 12.6,
              label: 'Tema Simbologi & Skala Rentang (Aktif vs All EPS)',
              arrowFrom: 'left',
            },
            {
              stepNum: 2,
              xPct: 75.8,
              yPct: 31.6,
              wPct: 23.2,
              hPct: 38.6,
              label: 'Simbologi Node: Warna, Rentang, Kelas, Palet, Ramp, Ukuran, Label',
              arrowFrom: 'left',
            },
            {
              stepNum: 3,
              xPct: 4.4,
              yPct: 18.0,
              wPct: 11.3,
              hPct: 43.0,
              label: 'Legenda langsung memperbarui batas warna kelas',
              arrowFrom: 'right',
            },
          ],
          caption:
            'Ubah atribut pewarnaan node dan link, jumlah kelas (3–7 kelas), hingga jeda manual langsung di Tab Peta sambil melihat perubahan legenda secara instan.',
        },
        {
          id: 'm7-s2',
          stepBadge: 'Langkah 2',
          src: './assets/help/help-symbology-links.png',
          alt: 'Simbol Tautan pada Tab Peta beserta centang Panah Aliran, Simbologi Zona & Titik Pelanggan',
          screenArea: 'Bagian bawah Tab Peta menampilkan Simbol Tautan, Panah Aliran, Zona & Titik Pelanggan',
          annotations: [
            {
              stepNum: 1,
              xPct: 76.2,
              yPct: 16.9,
              wPct: 22.7,
              hPct: 34.4,
              label: 'Simbol Tautan: Warna, Rentang, Palet, Label',
              arrowFrom: 'left',
            },
            {
              stepNum: 2,
              xPct: 76.2,
              yPct: 52.0,
              wPct: 22.7,
              hPct: 2.6,
              label: 'Centang Panah aliran (Flow arrows)',
              arrowFrom: 'left',
            },
            {
              stepNum: 3,
              xPct: 76.2,
              yPct: 55.9,
              wPct: 22.7,
              hPct: 28.8,
              label: 'Simbologi zona & visibilitas Titik pelanggan',
              arrowFrom: 'left',
            },
          ],
          caption:
            'Pada Simbol tautan, Anda dapat mewarnai pipa berdasarkan Aliran/Kecepatan untuk mendeteksi pipa lambat atau terlalu cepat, menyalakan Panah aliran, serta mengatur tampilan Zona & Titik pelanggan.',
        },
        {
          id: 'm7-s3',
          stepBadge: 'Langkah 3',
          src: './assets/help/help-dark-canvas.png',
          alt: 'Mode Gelap otomatis beralih ke peta dasar Dark Canvas secara gratis',
          screenArea: 'Kanvas peta dalam Mode Gelap menggunakan basemap Esri Dark Canvas otomatis',
          annotations: [
            {
              stepNum: 1,
              xPct: 4.4,
              yPct: 88.5,
              wPct: 6.1,
              hPct: 6.0,
              label: 'Dark Canvas aktif otomatis saat Mode Gelap',
              arrowFrom: 'right',
            },
            {
              stepNum: 2,
              xPct: 50.0,
              yPct: 5.8,
              wPct: 13.7,
              hPct: 3.3,
              label: 'Kontrol Play/24h tepat sebelum AI Agent',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 3,
              xPct: 76.0,
              yPct: 39.5,
              wPct: 23.0,
              hPct: 6.8,
              label: 'Lapisan Peta: Kanvas Gelap (pilihan manual tetap aman)',
              arrowFrom: 'left',
            },
          ],
          caption:
            'Saat Anda menekan tombol Mode Gelap, peta dasar otomatis beralih ke Dark Canvas secara otomatis. Saat kembali ke Mode Terang, peta otomatis kembali ke Monochrome sehingga kontras warna jaringan tetap tajam.',
        },
        {
          id: 'm7-s4',
          stepBadge: 'Langkah 4',
          src: './assets/help/help-utm-sync.png',
          alt: 'Tombol Sinkron individual pada Sistem Tampilan Koordinat dan Zona UTM Wilayah NKRI',
          screenArea: 'Panel Kanan Tab Peta bagian Proyeksi & Zona UTM dengan dua tombol Sinkron mandiri',
          annotations: [
            {
              stepNum: 1,
              xPct: 75.8,
              yPct: 67.2,
              wPct: 23.2,
              hPct: 6.8,
              label: 'Tombol Sinkron Sistem Tampilan Koordinat',
              arrowFrom: 'left',
            },
            {
              stepNum: 2,
              xPct: 75.8,
              yPct: 74.5,
              wPct: 23.2,
              hPct: 6.8,
              label: 'Tombol Sinkron Zona UTM Wilayah NKRI (46N-54S)',
              arrowFrom: 'left',
            },
          ],
          caption:
            'Baik Sistem Tampilan Koordinat maupun Zona UTM Wilayah NKRI kini memiliki tombol Sinkron masing-masing tanpa badge biru berlebih di atasnya. Setiap klik memicu animasi ikon berputar dan memunculkan notifikasi toast konfirmasi.',
        },
      ],
    },
    controlGroups: [
      {
        groupTitle: 'A. Tema Simbologi, Simbologi Node, Tautan & Zona',
        items: [
          {
            name: 'Tema Simbologi (Dropdown + Simpan + Bersihkan) & Skala Rentang',
            inputType: 'Dropdown + Tombol Aksi',
            status: 'Opsional',
            realisticExample: 'Pilih Skala Rentang "Semua langkah waktu (EPS)" supaya warna skala merah-biru konsisten saat video EPS diputar 24 jam.',
            effectIfChangedOrEmpty:
              'Menyimpan/memulihkan kombinasi warna node & link. Skala Rentang "Langkah waktu aktif" mengkalibrasi ulang rentang warna di tiap jam, sedangkan "Semua langkah waktu (EPS)" mengunci batas min-maks global.',
          },
          {
            name: 'Simbologi Node: Warna berdasarkan (8 pilihan) · Ukuran (4 pilihan) · Label berdasarkan (8 pilihan)',
            inputType: 'Dropdown Atribut',
            status: 'Opsional',
            realisticExample: 'Warna = Tekanan (m), Ukuran = 2px → 14px, Label = Tekanan (m).',
            effectIfChangedOrEmpty:
              'Mengubah cara node ditampilkan: bisa diwarnai berdasar Tekanan, Hydraulic Head, Elevasi, Demand, Demand Aktual, Umur Air, Kualitas, atau Seragam.',
          },
          {
            name: 'Rentang Klasifikasi (6 Metode) · Jumlah kelas (3–7) · Mode palet · Skala Warna & Balik warna',
            inputType: 'Dropdown Statistik + Color Picker',
            status: 'Opsional',
            realisticExample: 'Pilih Rentang "Jeda Manual" 4 kelas lalu isi batas B1=10, B2=20, B3=60 m (kriteria teknis tekanan air minum).',
            effectIfChangedOrEmpty:
              'Mengatur pembagian rentang nilai antar warna serta jumlah kelas (3–7 kelas).',
            optionsComparison: [
              {
                optionName: 'Jeda cantik (Pretty) vs Interval sama (Equal)',
                meaningAndBehavior: 'Pretty otomatis membulatkan batas kelas menjadi kelipatan angka rapi (misal 0, 10, 20, 30). Equal membagi selisih min-maks menjadi potongan sama lebar.',
                whenToChoose: 'Pretty paling enak dibaca masyarakat/rapat; Equal cocok untuk distribusi nilai merata.',
              },
              {
                optionName: 'Kuantil (Equal count) vs Natural Breaks (Jenks)',
                meaningAndBehavior: 'Kuantil menempatkan jumlah aset yang sama di setiap warna. Jenks mengelompokkan data berdasarkan celah alami antarkelompok angka.',
                whenToChoose: 'Pilih Kuantil bila banyak data numpuk di satu kisaran; pilih Jenks untuk data geografis nyata.',
              },
              {
                optionName: 'Jeda Manual vs Gradasi Berlanjut (Continuous)',
                meaningAndBehavior: 'Jeda Manual memunculkan editor angka batas B1..Bn serta color picker tiap kelas. Gradasi Berlanjut melukis transisi halus tanpa kotak kelas.',
                whenToChoose: 'Jeda Manual wajib dipilih saat mengaudit aturan baku (misal batas kecepatan 0.3–2.5 m/s atau tekanan 10–60 m).',
              },
              {
                optionName: 'Mode palet: Continuous vs Diverging',
                meaningAndBehavior: 'Continuous berubah searah (terang→gelap); Diverging memuncak di tengah (misal Merah–Putih–Biru).',
                whenToChoose: 'Diverging sangat bagus untuk melihat area terlalu rendah vs pas vs terlalu tinggi.',
              },
            ],
          },
          {
            name: 'Simbol Tautan: Warna berdasarkan (7 pilihan) · Label (9 pilihan) · Panah aliran (Flow arrows)',
            inputType: 'Dropdown + Checkbox',
            status: 'Opsional',
            realisticExample: 'Warna = Kecepatan (m/s), Label = Diameter (mm), Centang Panah aliran.',
            effectIfChangedOrEmpty:
              'Menampilkan arah gerak air di sepanjang pipa dengan animasi panah putih/gelap yang otomatis berbalik arah jika aliran berbalik.',
          },
          {
            name: 'Simbologi Zona: Terlihat · Warna berdasarkan · Palet / Warna standar',
            inputType: 'Checkbox + Dropdown',
            status: 'Opsional',
            realisticExample: 'Centang Terlihat dan warnai berdasarkan "Label" memakai palet spectrum-10.',
            effectIfChangedOrEmpty:
              'Memunculkan/menyembunyikan blok poligon DMA atau kelurahan beserta warna pembeda per atribut zona.',
          },
        ],
      },
      {
        groupTitle: 'B. Elevasi & DEM + Lapisan Peta (7 Basemap & Overlay)',
        items: [
          {
            name: 'Sumber DEM Elevasi (4 Sumber) + Tombol Hapus/Pulihkan DEM + DEM Pengguna (.asc/.xyz/.csv/.tif)',
            inputType: 'Dropdown Khusus + File Upload + Satuan + Offset',
            status: 'Opsional',
            realisticExample: 'Unggah "Kontur_Lembang.asc" (Satuan m, Offset 0) atau gunakan "Copernicus / SRTM DEM 30m (Daring)".',
            effectIfChangedOrEmpty:
              'Mengambil elevasi tanah tiap titik node. Jika Anda menghapus item DEM dari dropdown, minimal 1 sumber harus tersisa dan tombol Pulihkan semua sumber DEM siap mengembalikannya.',
            optionsComparison: [
              {
                optionName: 'DEMNAS / SRTM Indonesia 30m (Luring)',
                meaningAndBehavior: 'Estimator elevasi Nusantara cepat tanpa membutuhkan koneksi internet.',
                whenToChoose: 'Pilih saat bekerja di lapangan atau tanpa koneksi internet.',
              },
              {
                optionName: 'Copernicus / SRTM DEM 30m (Daring)',
                meaningAndBehavior: 'Mengunduh data kontur global presisi 30m melalui internet (otomatis fallback ke luring bila offline).',
                whenToChoose: 'Pilihan utama saat tersambung internet untuk akurasi kontur topografi sebenarnya.',
              },
              {
                optionName: 'DEM Raster Pengguna (.asc / .xyz / .csv / .tif)',
                meaningAndBehavior: 'Memakai file survei drone LiDAR / Total Station / GeoTIFF milik sendiri lengkap dengan pilihan satuan (m/ft) dan Offset.',
                whenToChoose: 'Wajib dipilih jika punya data DEM resolusi tinggi dari hasil ukur tim topografi.',
              },
              {
                optionName: 'Datum Benchmark Lapangan (+Offset)',
                meaningAndBehavior: 'Menambahkan angka Offset Datum (m) konstan ke seluruh sampling DEM agar selaras dengan patok BM survei.',
                whenToChoose: 'Pilih bila tinggi nol referensi peta survei selisih beberapa meter dari tinggi geoid SRTM.',
              },
            ],
          },
          {
            name: 'Satuan Elevasi/Panjang (m / ft) · Offset Datum (m) · Checkbox Auto-elevasi DEM · Sinkronkan Semua Node',
            inputType: 'Toggle + Angka + Checkbox + Tombol Aksi',
            status: 'Tombol Aksi',
            realisticExample: 'Centang Auto-elevasi DEM saat tambah node supaya tiap titik baru langsung punya elevasi.',
            effectIfChangedOrEmpty:
              'Mengklik Sinkronkan Elevasi DEM Semua Node memperbarui elevasi seluruh node yang sudah tergambar sekaligus.',
          },
          {
            name: 'Lapisan Peta Dasar (7 Basemap) + Visibilitas (Mata) + GeoJSON Kustom + Layer XYZ Tile Kustom',
            inputType: 'Dropdown + Tombol Mata + Form URL/File',
            status: 'Opsional',
            realisticExample: 'Masukkan URL XYZ server drone/orto lokal atau pilih "CAD Blank Grid" untuk presentasi bersih tanpa peta.',
            effectIfChangedOrEmpty:
              'Mendukung 7 gaya peta dengan dukungan over-zoom hingga level 24 (maxZoom: 24): Monochrome (Light), OpenStreetMap, Dark Canvas, Satellite Imagery, Satellite Hybrid, Topography, dan CAD Blank Grid. Saat mode terang aktif peta otomatis memakai Monochrome, dan saat mode gelap aktif otomatis berpindah ke Dark Canvas. Jika Anda memilih peta lain secara manual (misalnya Satellite atau Satellite Hybrid), pilihan tersebut akan tetap dipertahankan.',
          },
        ],
      },
      {
        groupTitle: 'C. Proyeksi & Zona UTM Wilayah Indonesia',
        items: [
          {
            name: 'Sistem Tampilan Koordinat (WGS84 vs UTM) & Zona UTM Wilayah NKRI — Tombol Sinkron Mandiri',
            inputType: 'Dropdown + 2 Tombol Sinkron Beranimasi',
            status: 'Opsional',
            realisticExample: 'Klik Sinkron pada Sistem Tampilan Koordinat atau Zona UTM Wilayah NKRI setelah mengganti lokasi proyek ke Makassar (50S) atau Jayapura (54S).',
            effectIfChangedOrEmpty:
              'Setiap baris memiliki tombol Sinkron tersendiri (ikon berputar saat ditekan + notifikasi toast konfirmasi). Format pembacaan koordinat di HUD dan Inspector langsung berubah antara Lat/Lng desimal (EPSG:4326) dan Easting/Northing meter sesuai 17 zona UTM Indonesia (46N–54S) lengkap dengan validasi batas wilayah NKRI.',
          },
        ],
      },
    ],
    troubleshooting: [
      {
        mistake: 'Basemap citra satelit terlihat putih polos atau gagal tampil saat diperbesar sangat dekat',
        whyItHappens:
          'Beberapa server tile satelit membatasi zoom maksimal bawaan pada level 18–19 atau butuh akses internet aktif.',
        quickFix:
          'Gunakan kontrol zoom sedikit keluar, pindah ke OpenStreetMap / Monochrome, atau pilih CAD Blank Grid saat bekerja offline.',
      },
      {
        mistake: 'Simbologi sudah diatur ke Tekanan, tetapi semua node warnanya masih seragam biru',
        whyItHappens:
          'Simulasi EPANET belum pernah dijalankan untuk model tersebut (nilai tekanan belum ada), atau di dropdown masih terpilih Seragam.',
        quickFix:
          'Tekan F5 (Simulasikan) dulu, lalu pastikan di Panel Kanan > Tab Peta > Simbologi node > Warna berdasarkan terpilih Tekanan.',
      },
    ],
    tocSubItems: [
      'Tema Simbologi & Skala Rentang (Langkah Aktif vs Semua Langkah EPS)',
      'Simbologi Node & Tautan: 6 Metode Klasifikasi, Jeda Manual, Warna & Panah Aliran',
      'Elevasi & DEM: 4 Sumber DEM, Unggah Raster (.asc/.xyz/.csv/.tif) & Offset Datum',
      'Lapisan Peta: 7 Basemap, Overlay GeoJSON Kustom & XYZ Tile Server',
      'Proyeksi & Zona UTM Indonesia (46N–54S) + Validasi Batas Koordinat NKRI',
    ],
  },

  /* =========================================================================
     MODUL 08: PANEL ANALISIS BAWAH (9 TAB), FIRE FLOW, VALVE CRITICALITY, SKENARIO & RAB / BOQ
     ========================================================================= */
  {
    id: 'modul-8-bottom-analysis-scenarios',
    moduleNumber: 8,
    icon: 'table',
    title: 'Panel Bawah 10 Tab: Tabel, HGL, Grafik, Fire Flow, Katup, Kalibrasi, Darurat AI, Skenario & RAB / BoQ',
    menuPath: 'Panel Bawah → Tabel Data / Profil HGL / Grafik Waktu / Aliran Pemadam / Kekritisan Katup / Kalibrasi / Darurat AI / Output Skrip / Skenario / RAB / BoQ',
    shortHook:
      'Semua evaluasi teknik lanjutan—mulai dari menyaring tabel ratusan pipa, memantau profil Head vs Elevasi (HGL), mengecek hidran kebakaran (Fire Flow), simulasi pipa putus/penutupan katup (Valve Criticality), uji kalibrasi manometer lapangan, hingga membandingkan Skenario A vs B—dilakukan di laci bawah layar ini.',
    realFunction: {
      whenToOpen:
        'Buka Panel Bawah setelah simulasi selesai untuk menganalisis angka hasil secara massal, menggambar grafik fluktuasi 24 jam, menguji kesiapan hidran kebakaran, atau membandingkan dua alternatif desain pipa dalam cabang skenario.',
      problemSolved:
        'Mengklik node satu per satu di peta terlalu lambat untuk proyek besar; sementara tanpa Valve Criticality dan Perbandingan Skenario, insinyur kesulitan menghitung dampak perbaikan pipa terhadap pelanggan.',
      finalResult:
        'Anda memperoleh tabel aset lengkap (bisa disaring), grafik HGL & time-series interaktif, peta hidran lulus/gagal, daftar pelanggan terdampak isolasi katup, skor RMSE kalibrasi lapangan, dan tabel perbandingan selisih dua skenario.',
    },
    steps: [
      {
        stepNumber: 1,
        title: 'Buka Panel Bawah, edit langsung di Tabel Data, & cek Mini-Peta Detail',
        exactClickAction:
          'Klik tombol Panel bawah di pojok kanan atas atau bilah tab bawah. Di tab Tabel Data, pindah antar sub-tab (Junctions, Pipa, Pelanggan, Zona, Detail), gunakan Cari ID, klik sel angka/status untuk mengedit langsung (inline edit), atau klik tombol Kolom SR.',
        systemResponse:
          'Tabel menampilkan properti beserta hasil simulasi. Klik salah satu baris untuk langsung menyorot & men-zoom peta ke aset tersebut; perubahan sel langsung tersimpan dengan dukungan Undo/Redo.',
      },
      {
        stepNumber: 2,
        title: 'Plot Profil HGL dan Grafik Waktu 24 jam (EPS)',
        exactClickAction:
          'Buka tab Profil HGL, pilih node asal & tujuan lalu klik garis jalurnya. Pindah ke tab Grafik Waktu untuk membandingkan tren tekanan atau aliran sepanjang 24 jam pada aset terpilih.',
        systemResponse:
          'Profil HGL menampilkan garis Hydraulic Grade Line di atas garis elevasi tanah (bila garis HGL menyentuh/di bawah tanah, daerah tersebut mengalami tekanan negatif).',
      },
      {
        stepNumber: 3,
        title: 'Jalankan analisis Fire Flow, Valve Criticality, dan Kalibrasi',
        exactClickAction:
          'Di tab Fire Flow, isi Debit Target & Tekanan Min lalu jalankan pemindaian hidran. Di tab Valve Criticality, klik uji isolasi segmen. Di tab Kalibrasi, masukkan angka ukur manometer lapangan terhadap ID node.',
        systemResponse:
          'Sistem menguji masing-masing skenario otomatis, menampilkan jumlah SR terdampak saat pipa ditutup, dan menghitung error RMSE antara model vs kenyataan di lapangan.',
      },
      {
        stepNumber: 4,
        title: 'Kelola cabang Skenario Topologi dan Skenario Kebutuhan Air (Demand Scenarios)',
        exactClickAction:
          'Untuk membandingkan perubahan pipa/pompa, buka tab Skenario, klik Aktifkan skenario, buat cabang baru lalu klik Bandingkan. Untuk menguji beban jam puncak atau kategori demand, klik tombol "Semua kebutuhan" (ikon tetesan air) di Status Bar untuk membuka jendela Kebutuhan Air & Skenario Demand.',
        systemResponse:
          'Tab Skenario menampilkan selisih Δ Tekanan dan Δ Kecepatan antar cabang. Sementara jendela Demand Scenarios memungkinkan pergantian instan antara Kebutuhan dasar, Semua kebutuhan, dan Skenario Kustom (termasuk pengali per kategori) lengkap dengan pratinjau total debit dan tombol Terapkan & Simulasikan.',
      },
    ],
    carousel: {
      markerLabel: '[CAROUSEL SCREENSHOT: Langkah 1 - 4]',
      title: 'Panel Bawah 10 Tab: Tabel Data, HGL, Grafik, Fire Flow, Criticality, Kalibrasi, Darurat AI, Skenario & RAB / BoQ',
      slides: [
        {
          id: 'm8-s1',
          stepBadge: 'Langkah 1',
          src: './assets/help/help-bottom-panel.png',
          alt: 'Panel Bawah terbuka menampilkan 10 tab analisis dan Tabel Data',
          screenArea: 'Laci Panel Bawah lengkap dengan 10 tab utama, sub-tab aset, dan filter kanan atas',
          annotations: [
            {
              stepNum: 1,
              xPct: 4.1,
              yPct: 57.3,
              wPct: 67.1,
              hPct: 3.1,
              label: '10 Tab: Tabel, HGL, Grafik, Pemadam, Katup, Kalibrasi, Darurat AI, Skrip, Skenario, RAB/BoQ',
              arrowFrom: 'top',
            },
            {
              stepNum: 2,
              xPct: 4.4,
              yPct: 62.6,
              wPct: 57.9,
              hPct: 3.1,
              label: 'Sub-tab: Sambungan, Pipa, Pompa, Katup, Reservoir, Tangki, Pelanggan, Zona',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 3,
              xPct: 4.4,
              yPct: 66.7,
              wPct: 18.5,
              hPct: 3.5,
              label: 'Undo/Redo tabel & Cari ID cepat',
              arrowFrom: 'right',
            },
          ],
          caption:
            'Panel Bawah menyatukan seluruh tabulasi aset, analitik lanjutan (Fire Flow, Valve Criticality, Kalibrasi), keluaran skrip, dan manajer skenario di satu tempat.',
        },
        {
          id: 'm8-s2',
          stepBadge: 'Langkah 2',
          src: './assets/help/help-bottom-panel.png',
          alt: 'Area tabel data interaktif dengan status tekanan dan kualitas air',
          screenArea: 'Area daftar baris Tabel Data pada Panel Bawah',
          annotations: [
            {
              stepNum: 1,
              xPct: 4.1,
              yPct: 71.2,
              wPct: 70.2,
              hPct: 24.2,
              label: 'Klik sel angka/status untuk Edit Langsung atau Detail untuk Zoom ke peta',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Klik sembarang baris di Tabel Data untuk langsung melompat ke lokasinya di peta, atau aktifkan Hanya yang dipilih saat sedang memblok wilayah tertentu.',
        },
        {
          id: 'm8-s3',
          stepBadge: 'Langkah 3',
          src: './assets/help/help-hgl-profile.png',
          alt: 'Tab Profil HGL terbuka di Panel Bawah menampilkan kurva HGL vs elevasi tanah',
          screenArea: 'Panel Bawah > Tab Profil HGL (Node Awal -> Node Akhir & grafik HGL vs elevasi)',
          annotations: [
            {
              stepNum: 1,
              xPct: 10.8,
              yPct: 57.3,
              wPct: 6.5,
              hPct: 3.1,
              label: 'Tab Profil HGL di Panel Bawah',
              arrowFrom: 'top',
            },
            {
              stepNum: 2,
              xPct: 4.1,
              yPct: 62.6,
              wPct: 53.0,
              hPct: 3.4,
              label: 'Pilih Node Awal, Node Tujuan & lihat urutan Jalur',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 3,
              xPct: 4.1,
              yPct: 67.5,
              wPct: 69.8,
              hPct: 21.5,
              label: 'Garis biru HGL di atas garis elevasi tanah (aman)',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Di tab Profil HGL, pilih node hulu (J-08) sampai tujuan (J-PRV2) untuk memastikan Garis Kemiringan Hidrolik (HGL biru) tetap aman berada di atas elevasi tanah.',
        },
        {
          id: 'm8-s4',
          stepBadge: 'Langkah 4',
          src: './assets/help/help-scenarios.png',
          alt: 'Tab Skenario terbuka di Panel Bawah beserta bilah Skenario Aktif di Status Bar',
          screenArea: 'Panel Bawah > Tab Skenario (0) dan kontrol cabang Skenario di Status Bar bawah',
          annotations: [
            {
              stepNum: 1,
              xPct: 57.0,
              yPct: 57.3,
              wPct: 7.3,
              hPct: 3.1,
              label: 'Tab Skenario (kelola cabang desain)',
              arrowFrom: 'top',
            },
            {
              stepNum: 2,
              xPct: 4.1,
              yPct: 62.6,
              wPct: 40.0,
              hPct: 3.6,
              label: 'Nama skenario, pengali demand & + Simpan Cabang',
              arrowFrom: 'bottom',
            },
            {
              stepNum: 3,
              xPct: 0.2,
              yPct: 96.4,
              wPct: 26.0,
              hPct: 3.4,
              label: 'Skenario Aktif, dropdown cabang & Bandingkan',
              arrowFrom: 'top',
            },
          ],
          caption:
            'Buat dan bandingkan cabang skenario langsung dari tab Skenario di Panel Bawah maupun tombol cepat Skenario Aktif di pojok kiri bawah Status Bar.',
        },
      ],
    },
    controlGroups: [
      {
        groupTitle: 'A. Tab Tabel Data, Profil HGL & Grafik Waktu',
        items: [
          {
            name: 'Sub-tab Tabel Data (9 kategori) · Edit Langsung (Inline) · Auto-Size / Saran Ø Otomatis · Hanya yang dipilih · Cari ID · Kolom SR',
            inputType: 'Tabel Interaktif + Checkbox + Input Cari + Modal Kolom',
            status: 'Tombol Aksi',
            realisticExample: 'Klik sel Diameter pada P-1 langsung di tabel untuk mengganti dari 100 ke 150 mm, gunakan Auto-Size untuk menerapkan saran diameter optimal pasca-simulasi, atau buka sub-tab Pelanggan > Kolom SR.',
            effectIfChangedOrEmpty:
              'Perubahan angka/status di sel tabel langsung memperbarui model dan mendukung Undo/Redo. Sub-tab Detail memunculkan ringkasan + mini-peta lokasi aset yang dipilih.',
          },
          {
            name: 'Tab Profil HGL (Node Awal → Node Akhir / Jalur Terpilih)',
            inputType: 'Pemilih Jalur + Grafik SVG',
            status: 'Tombol Aksi',
            realisticExample: 'Pilih R-1 menuju J-8 untuk melihat drop tekanan di sepanjang jalur utama.',
            effectIfChangedOrEmpty:
              'Menggambar dua kurva sekaligus: garis elevasi tanah dan garis Hydraulic Grade Line (HGL) berdasarkan hasil simulasi EPANET.',
          },
          {
            name: 'Tab Grafik Waktu (EPS Time-Series)',
            inputType: 'Grafik Multi-Jam',
            status: 'Otomatis / Baca Saja',
            realisticExample: 'Pilih T-1 untuk melihat grafik kenaikan pengisian tangki pada malam hari dan pengurasan pagi hari.',
            effectIfChangedOrEmpty:
              'Menampilkan grafik jam ke-0 hingga durasi akhir (memerlukan simulasi EPS berdurasi > 0:00).',
          },
        ],
      },
      {
        groupTitle: 'B. Tab Fire Flow, Valve Criticality & Kalibrasi Lapangan',
        items: [
          {
            name: 'Fire Flow: Debit Target (LPS) · Tekanan Min (m) · Tekanan Sisa Kritis · Tombol Jalankan',
            inputType: 'Angka Kriteria + Tombol Pemindaian',
            status: 'Wajib diisi',
            realisticExample: 'Debit Target = 15 LPS (54 m³/jam), Tekanan Minimum di titik hidran = 10 m.',
            effectIfChangedOrEmpty:
              'Menguji setiap junction satu per satu dengan menyuntikkan beban kebakaran, lalu menandai mana simpul yang LULUS dan mana yang GAGAL (tekanan sisa jaringan drop di bawah batas aman).',
          },
          {
            name: 'Valve Criticality: Mode Isolasi (Per Pipa / Blok Segmen) · Tombol Analisis',
            inputType: 'Pemilih Mode + Tombol Analisis',
            status: 'Tombol Aksi',
            realisticExample: 'Jalankan analisis untuk mengetahui pipa mana yang jika ditutup perbaikan menyebabkan rumah terbanyak mati air.',
            effectIfChangedOrEmpty:
              'Menghitung otomatis jumlah node/SR terdampak dan persentase total debit yang terputus akibat isolasi masing-masing ruas pipa.',
          },
          {
            name: 'Kalibrasi (termasuk SCADA Replay): Daftar Titik Pengukuran Lapangan (ID Aset, Parameter, Nilai Ukur, Jam)',
            inputType: 'Tabel Input Data Lapangan + Statistik Error + Replay',
            status: 'Opsional',
            realisticExample: 'Masukkan hasil bacaan manometer di J-5 jam 07:00 sebesar "18.5 m" sementara hasil simulasi "21.2 m", atau putar ulang log sensor dengan SCADA Replay.',
            effectIfChangedOrEmpty:
              'Langsung menghitung selisih (Residual), Mean Error, dan RMSE beserta grafik pencar (Calibration Scatter Plot) observasi vs simulasi serta panel putar ulang SCADA (ScadaReplayPanel) agar mudah mengevaluasi penyesuaian kekasaran pipa C.',
          },
          {
            name: 'Tab Darurat AI (Asisten Krisis & Skenario Gangguan)',
            inputType: 'Panel Simulasi Krisis Interaktif',
            status: 'Tombol Aksi',
            realisticExample: 'Pilih skenario kebocoran pipa utama, pompa padam, atau lonjakan kebutuhan mendadak untuk melihat node terdampak.',
            effectIfChangedOrEmpty:
              'Menghitung area tekanan kritis, daftar pelanggan terdampak, serta rekomendasi tindakan mitigasi cepat (penutupan katup isolasi dan penyeimbangan pompa).',
          },
        ],
      },
      {
        groupTitle: 'C. Tab Output Skrip & Tab Skenario (Branching + Compare)',
        items: [
          {
            name: 'Tab Output Skrip (Tabel Interaktif, Cari/Urutkan, Ekspor CSV & Berkas Lampiran)',
            inputType: 'Panel & Modal Hasil Skrip',
            status: 'Otomatis / Baca Saja',
            realisticExample: 'Cek daftar pipa berkecepatan >2.5 m/s yang dicetak oleh Skrip Audit dari Panel Kiri, lalu klik Ekspor CSV atau buka Modal Eksekusi Skrip.',
            effectIfChangedOrEmpty:
              'Menampilkan hasil tabel terurut, log teks, berkas lampiran unduhan dari ui.attachFile(), serta ringkasan waktu eksekusi skrip terakhir.',
          },
          {
            name: 'Tab Skenario: Aktifkan Skenario · Tambah Cabang (+) · Pilih Cabang · Bandingkan (Base vs Target)',
            inputType: 'Tombol Manajemen Cabang + Tabel Perbandingan',
            status: 'Tombol Aksi',
            realisticExample: 'Aktifkan Skenario > Buat "Opsi_B_Pompa_Booster" > Bandingkan dengan "Utama (Base)".',
            effectIfChangedOrEmpty:
              'Menyimpan salinan terpisah per cabang skenario dalam satu file proyek .idpnet.json tanpa merusak desain awal.',
          },
          {
            name: 'Skenario Kebutuhan Air / Demand Scenarios (Status Bar → Semua kebutuhan)',
            inputType: 'Modal Kebutuhan Air & Skenario Demand',
            status: 'Tombol Aksi',
            realisticExample: 'Buat skenario "Jam Puncak (+30%)" dengan Pengali 1.30 atau nonaktifkan kategori cadangan lalu klik Terapkan & Simulasikan.',
            effectIfChangedOrEmpty:
              'Memungkinkan perpindahan cepat antara Kebutuhan dasar, Semua kebutuhan, dan Skenario Kustom (dengan pengaturan kategori tambahan, titik pelanggan SR, serta pengali per kategori) beserta pratinjau total kebutuhan efektif sebelum disimulasikan.',
          },
          {
            name: 'Tab RAB / BoQ & Optimasi Pipa (PipeOptimizerPanel)',
            inputType: 'Tabel Rekap Volume + Form Harga Satuan + Optimasi Diameter',
            status: 'Otomatis / Baca Saja',
            realisticExample: 'Buka tab RAB / BoQ setelah menggambar atau mengimpor jaringan untuk melihat rekap panjang pipa per diameter/material, jumlah node/pompa/katup, serta jalankan optimasi diameter ekonomis.',
            effectIfChangedOrEmpty:
              'Menghitung volume langsung dari model jaringan aktif, mendukung penyesuaian harga satuan lokal, ekspor Excel multi-sheet, serta rekomendasi ukuran pipa optimal (PipeOptimizerPanel) berdasarkan target tekanan dan biaya.',
          },
        ],
      },
    ],
    troubleshooting: [
      {
        mistake: 'Saat membuka tab Grafik Waktu atau Profil HGL, grafik terlihat kosong atau hanya 1 titik',
        whyItHappens:
          'Untuk Grafik Waktu, simulasi masih memakai Periode tetap 0:00 (bukan EPS 24 jam). Untuk Profil HGL, Anda belum memilih aset/jalur atau belum menekan F5.',
        quickFix:
          'Untuk kurva jam-jaman, ubah Total durasi simulasi menjadi 24:00 lalu tekan F5. Untuk Profil HGL, klik beberapa node berurutan atau pilih node asal dan akhir lalu tekan F5.',
      },
      {
        mistake: 'Semua simpul di hasil Fire Flow berstatus Gagal',
        whyItHappens:
          'Beban hidran kebakaran (misal 25 LPS) dimasukkan pada jaringan pipa tersier kecil Ø50–75 mm tanpa mengubah sumber air/pompa.',
        quickFix:
          'Periksa kapasitas pipa induk dan tekanan sumber, atau sesuaikan Debit Target & Tekanan Minimum di tab Fire Flow sesuai kategori kawasan (perumahan vs komersial).',
      },
    ],
    tocSubItems: [
      'Tab Tabel Data: Sub-Tab Aset, Edit Sel Langsung (Inline), Auto-Size (Saran Ø), Kolom SR & Mini-Peta Detail',
      'Tab Profil HGL (Hydraulic Grade Line) & Grafik Waktu (Time-Series EPS)',
      'Tab Fire Flow (Uji Kapasitas Hidran) & Valve Criticality (Dampak Isolasi Segmen)',
      'Tab Kalibrasi (Scatter Plot, RMSE & SCADA Replay) & Tab Darurat AI (Asisten Krisis)',
      'Tab Output Skrip, Cabang Skenario Desain, Skenario Kebutuhan Air, RAB / BoQ & Optimasi Pipa',
    ],
  },
];
