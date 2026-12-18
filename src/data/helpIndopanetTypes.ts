export type HelpInputStatus =
  | 'Wajib diisi'
  | 'Opsional'
  | 'Tombol Aksi'
  | 'Otomatis / Baca Saja';

export type HelpIconKey =
  | 'toc'
  | 'compass'
  | 'mapPin'
  | 'sliders'
  | 'mountain'
  | 'wrench'
  | 'cpu'
  | 'layers'
  | 'table'
  | 'folderTree'
  | 'fileSpreadsheet'
  | 'bot';

export interface HelpSlideAnnotation {
  /** Nomor urut sorotan (1, 2, 3...) yang tampil di sudut kotak sorot merah */
  stepNum: number;
  /** Posisi kiri kotak sorot dalam persen (0-100) relatif terhadap gambar 1280x800 */
  xPct: number;
  /** Posisi atas kotak sorot dalam persen (0-100) relatif terhadap gambar 1280x800 */
  yPct: number;
  /** Lebar kotak sorot dalam persen (1-100) */
  wPct: number;
  /** Tinggi kotak sorot dalam persen (1-100) */
  hPct: number;
  /** Label singkat elemen tepat di samping kotak sorot / panah */
  label: string;
  /** Arah datangnya panah penunjuk menuju kotak merah */
  arrowFrom?: 'top' | 'bottom' | 'left' | 'right';
}

export interface HelpCarouselSlide {
  id: string;
  stepBadge: string;
  src: string;
  alt: string;
  /** Area layar utama yang sedang ditampilkan pada slide */
  screenArea: string;
  /** Penanda kotak sorot merah + panah + badge angka yang dirender langsung di atas gambar */
  annotations: HelpSlideAnnotation[];
  /** Teks keterangan singkat dan jelas langsung di bawah gambar */
  caption: string;
}

export interface HelpScreenshotCarouselSpec {
  markerLabel: string;
  title: string;
  slides: HelpCarouselSlide[];
}

export interface HelpWorkflowStep {
  stepNumber: number;
  title: string;
  /** Urutan klik persis sesuai teks tombol/menu di layar */
  exactClickAction: string;
  /** Respons nyata sistem setelah aksi diklik/diubah */
  systemResponse: string;
}

export interface HelpDropdownOptionDetail {
  optionName: string;
  /** Arti dan efek nyata bila opsi ini dipilih */
  meaningAndBehavior: string;
  /** Kapan sebaiknya memilih opsi ini vs opsi lainnya */
  whenToChoose: string;
}

export interface HelpControlSpec {
  /** Nama Field / Pilihan / Tombol persis seperti label di layar */
  name: string;
  /** Jenis Input (Teks, Angka, Dropdown, Checkbox, Toggle, Radio, File Upload, Tombol Aksi, dll.) */
  inputType: string;
  status: HelpInputStatus;
  /** Contoh pengisian realistis sesuai pekerjaan SPAM/PDAM sehari-hari */
  realisticExample: string;
  /** Efek nyata di UI maupun hitungan EPANET bila diubah, dipilih, atau dibiarkan kosong */
  effectIfChangedOrEmpty: string;
  /** Khusus Dropdown / Radio Button / Pilihan Ganda: bedah arti & perbedaan tiap opsi */
  optionsComparison?: HelpDropdownOptionDetail[];
}

export interface HelpControlGroup {
  groupTitle: string;
  groupSubtitle?: string;
  items: HelpControlSpec[];
}

export interface HelpTroubleshootItem {
  mistake: string;
  whyItHappens: string;
  quickFix: string;
}

export interface HelpFieldTip {
  title: string;
  detail: string;
}

export interface HelpModuleDoc {
  id: string;
  moduleNumber: number;
  icon: HelpIconKey;
  title: string;
  menuPath: string;
  /** Ringkasan 1-2 kalimat lugas tanpa basa-basi */
  shortHook: string;
  /** Bagian 1: Fungsi Nyata Fitur */
  realFunction: {
    whenToOpen: string;
    problemSolved: string;
    finalResult: string;
  };
  /** Bagian 2: Langkah Pemakaian (Step-by-Step + Carousel Visual Beranotasi) */
  steps: HelpWorkflowStep[];
  carousel: HelpScreenshotCarouselSpec;
  /** Bagian 3: Bedah Tuntas Semua Inputan, Pilihan & Tombol */
  controlGroups: HelpControlGroup[];
  /** Bagian 4: Kesalahan Umum Pemula & Solusinya (+ catatan praktis lapangan) */
  troubleshooting: HelpTroubleshootItem[];
  fieldTips?: HelpFieldTip[];
  tocSubItems: string[];
}
