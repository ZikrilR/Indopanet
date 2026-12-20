# DESIGN.md — Sistem Desain & Gerak Resmi INDOPANET

INDOPANET adalah studio rekayasa hidrolika dan jaringan air minum **local-first** yang berjalan langsung di browser/PWA dengan mesin simulasi EPANET 2.2 WASM. Dokumen ini menjadi satu-satunya acuan visual, pelapisan (`z-index`), gerak antarmuka (*motion system*), dan prinsip anti-slop untuk seluruh komponen aplikasi.

---

## 1. Prinsip Desain & Identitas Visual

- **Tenang, Presisi, Rekayasa:** Permukaan biru muda sejuk (`#EEF3F8` / `#F4F7FB`) pada mode terang dan biru-hitam terkontrol (`#070D17` / `#0D1524`) pada mode gelap. Tidak ada neon menyilaukan, gradien berlebihan, atau kartu bersarang (*nested boxes*) tanpa fungsi struktural.
- **Tiga Tingkat Permukaan:**
  1. `canvas` (`--surface-canvas`) — latar area kerja dan peta.
  2. `chrome` (`--surface-chrome`) — bilah atas, toolbar, dan rel navigasi.
  3. `panel` (`--surface-panel`) — inspector, tabel data, dan dialog modal.
- **Aksen Merek Tunggal:** Hydro-Teal `--indopanet-brand` (`#0B6E8C` terang / `#22D3EE` gelap) untuk aksi utama, fokus keyboard, dan indikator aktif. Warna semantik hanya digunakan untuk status teknis nyata (merah = tekanan negatif/error, kuning = peringatan, hijau = sesuai kriteria layanan).
- **Tipografi Teknis:**
  - Display / Judul Panel: `Bricolage Grotesque` (`--font-display`)
  - UI & Teks Narasi: `Plus Jakarta Sans` (`--font-sans`)
  - Angka & Data Hidrolika: `JetBrains Mono` (`--font-mono`, `font-variant-numeric: tabular-nums`) agar kolom angka selalu lurus sejajar.
- **Anti-Slop & Aksesibilitas:**
  - Tidak ada kontrol pajangan (`placebo controls`), tombol tanpa aksi, atau teks pengisi bombastis.
  - Kontras teks minimal WCAG AA pada kedua tema.
  - Fokus keyboard (`focus-visible`) selalu terlihat jelas.
  - Target sentuh mobile minimal `44×44px` saat mode sentuh aktif dan nol horizontal overflow.
  - Deskripsi kriteria teknis ditulis secara umum/fungsional (misalnya *standar teknis tekanan layanan*, *batas kecepatan aliran yang direkomendasikan*, *kriteria sisa disinfektan*) tanpa sitasi regulasi bernomor/tahun di teks antarmuka.

---

## 2. Skala Pelapisan / Z-Index Terpusat (`--ipn-z-*`)

Semua komponen UI wajib mengikuti satu urutan lapisan berikut agar tidak pernah saling menimpa atau menutup klik:

| Token CSS | Nilai | Lapisan / Komponen |
| --- | ---: | --- |
| `--ipn-z-map-base` | `0` | Kontainer peta Leaflet & basemap |
| `--ipn-z-map-overlay` | `240` | Overlay raster heatmap / kontur IDW (`indopanetHeatmapPane`) |
| `--ipn-z-map-canvas` | `400` | Kanvas vektor pipa, simpul, panah aliran (`pointer-events: none`) |
| `--ipn-z-map-labels` | `450` | Anotasi `[LABELS]` & kontrol HUD peta ringan (`495`–`500`) |
| `--ipn-z-sidebar` | `520` | Rel aktivitas kiri & panel samping (`530` drawer mobile) |
| `--ipn-z-toolbar` | `610` | `ActionToolbar` (`610`) & `MenuBar` (`620`) |
| `--ipn-z-drawer` | `640` | Panel `IndopanetAgentDrawer`, maskot & balon tips kontekstual |
| `--ipn-z-dropdown` | `720` | Dropdown menu `MenuBar`/`ActionToolbar` & flyout submenu (`740`) |
| `--ipn-z-modal` | `900` | Modal/dialog kerja (`900`–`960`), modal bertumpuk (`1000`–`1250`) |
| `--ipn-z-toast` | `1400` | Notifikasi toast (`NotificationCenter`) agar selalu terbaca di atas modal |
| `--ipn-z-loading` | `2000` | Layar muat awal (`AppLoadingScreen`) |

> Catatan: Tidak diperbolehkan memakai angka liar seperti `z-[9999]` pada menu/flyout agar tidak menimpa modal atau layar muat.

---

## 3. Sistem Gerak (`ipn-` Motion System)

Seluruh animasi menggunakan prefix `ipn-` agar terisolasi dari Tailwind dan pustaka pihak ketiga, serta hanya menganimasikan properti GPU (`transform`, `opacity`) untuk performa 60fps tanpa *Cumulative Layout Shift* (CLS).

### Token Gerak
- `--ipn-ease-out-snappy`: `cubic-bezier(0.2, 0.8, 0.2, 1)` — respons ikon, tombol, tooltip, dan menu.
- `--ipn-ease-in-out-smooth`: `cubic-bezier(0.22, 1, 0.36, 1)` — panel, drawer, accordion, dan modal.
- `--ipn-ease-spring-subtle`: `cubic-bezier(0.34, 1.32, 0.64, 1)` — pantulan halus ringan pada ikon/tombol tekan tanpa memantul berlebihan.
- `--ipn-dur-micro`: `130ms` — interaksi hover/click ikon dan tombol.
- `--ipn-dur-ui`: `190ms` — dropdown, flyout, toast, tooltip, dan perpindahan tab.
- `--ipn-dur-panel`: `260ms` — drawer, modal, dan accordion.

### Kelas Utilitas Resmi
- `.ipn-icon-btn` — hover scale halus + umpan balik tekan taktil tanpa *layout shift*.
- `.ipn-btn` — umpan balik tekan ringan pada tombol utama/sekunder.
- `.ipn-menu-enter` — muncul `scale(0.97) + translateY(-4px) -> identity` dari `transform-origin` pemicu.
- `.ipn-panel-fade` — transisi fade + `translateY(5px)` saat konten tab/panel berganti.
- `.ipn-drawer-right-enter` — slide + fade halus dari kanan untuk panel samping / AI Agent.
- `.ipn-modal-backdrop-enter` & `.ipn-modal-enter` — fade backdrop tenang dan `scale(0.98)` dialog.
- `.ipn-accordion` / `.ipn-accordion-inner` — buka/tutup mulus berbasis `grid-template-rows: 0fr -> 1fr` + `.ipn-chevron` rotasi 180°.
- `.ipn-shimmer` — indikator muat ringan untuk skeleton/progres.
- `.ipn-highlight-pulse` — denyut sorotan singkat saat simpul/pipa terhubung peta ↔ tabel.
- `.mascot-anim-*` — animasi idle, berpikir, berhasil, dan peringatan maskot berbasis `transform`.

### Kepatuhan `prefers-reduced-motion`
Seluruh kelas `ipn-*`, animasi toast, dan animasi maskot otomatis dimatikan atau diperpendek ke transisi instan pada `@media (prefers-reduced-motion: reduce)`.

---

## 4. Arsitektur Informasi (6 Kelompok Fitur Utama)

1. **Proyek & Berkas** — Buat Baru, Buka `.inp`, Proyek Lokal, Simpan, Simpan Sebagai, Ekspor (`.inp`, `.dxf`, GeoJSON, CSV, Excel 9 sheet, Laporan Eksekutif PDF), 15 Jaringan Demo, & Instalasi PWA.
2. **Pemodelan & Aset** — Alat gambar peta (node, pipa, pompa, katup, titik pelanggan, polyline survei), Inspector Aset, Tabel Inline Editing, Validasi Topologi, & Skeletonisasi Jaringan.
3. **Simulasi & Skenario** — Jalankan EPANET 2.2 WASM, Pengaturan Hidrolika & Kualitas Air, Data Operasional (Pola, Kurva, Pompa, Aturan & Kontrol Visual), Skenario Demand, & Auto-Kalibrasi/SCADA.
4. **Analisis & Laporan** — Simbologi/Legenda, Heatmap/Kontur IDW, Grafik Analisis & HGL, Laporan Simulasi `.rpt` (Ringkasan, Neraca Air IWA, Energi Pompa, Kualitas Air & Laporan Reaksi), Auto-Sizing Pipa, RAB/BoQ & Umur Pipa, Water Hammer, dan Isolasi Katup.
5. **Peta & Spasial** — Basemap, Layer GIS/GeoJSON/XYZ, Georeferensi, Zona Layanan, Proyeksi UTM/WGS84, Elevasi DEM, Filter Kondisi (`Map Query`), Label Peta (`[LABELS]`), & Layout Cetak Peta.
6. **Otomasi & Bantuan** — Konsol Scripting JS, AI Agent (`IndopanetAgentDrawer`), `help.Indopanet`, & Panduan PDF.
