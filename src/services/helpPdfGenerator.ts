import { HELP_INDOPANET_MODULES } from '../data/helpIndopanetDocs';
import { HelpSlideAnnotation } from '../data/helpIndopanetTypes';
import {
  PDF_AI_AGENT_PROMPTS,
  PDF_ERROR_CODES,
  PDF_EXERCISES,
  PDF_FAQS,
  PDF_GLOSSARY,
  PDF_HYDRAULICS_FUNDAMENTALS,
  PDF_NEW_FEATURES_SECTIONS,
  PDF_PREFACE_SECTIONS,
  PDF_QC_CHECKLIST,
  PdfSectionBlock,
  PdfTableBlock,
} from '../data/help/indopanetPdfContent';
import demoSnapshotsRaw from '../data/help/demoSimulationSnapshots.json';
import { MASCOT_TIPS_ID } from '../data/mascotTips';
import { KEYBOARD_SHORTCUT_GROUPS } from '../data/keyboardShortcuts';
import { downloadBlobFile } from './localFileService';

export const OFFICIAL_LOGO_PATH =
  './assets/aistudio/Gemini_Generated_Image_spnpykspnpykspnp_cb552498.png';

export const PDF_OUTPUT_FILENAME = 'Panduan-Lengkap-Indopanet.pdf';

interface DemoSnapshot {
  id: string;
  number: number;
  category: string;
  difficulty: string;
  utmZone: string;
  epsg: number;
  titleId: string;
  location: string;
  systemTypeId: string;
  durationLabelId: string;
  summaryId: string;
  learningPointsId: string[];
  flowUnits: string;
  headlossFormula: string;
  durationHours: number;
  qualityType: string;
  nodeCount: number;
  linkCount: number;
  customerCount: number;
  timestepCount: number;
  activeStepLabel: string;
  computeTimeMs: number;
  summary: {
    minPressure: number;
    minPressureNodeId: string;
    maxPressure: number;
    maxPressureNodeId: string;
    maxVelocity: number;
    maxVelocityLinkId: string;
    totalDemandPeak: number;
    totalPumpEnergyKwh: number;
    dailyEnergyCost: number;
    negativeCount: number;
    convergedAllSteps: boolean;
  };
  sampleNodes: Array<{
    id: string;
    type: string;
    elev: number;
    demand: number;
    head: number;
    pressure: number;
    quality: number;
  }>;
  sampleLinks: Array<{
    id: string;
    type: string;
    from: string;
    to: string;
    diameter: number;
    length: number;
    flow: number;
    velocity: number;
    unitHeadloss: number;
    status: string;
  }>;
  epsSample: Array<{
    time: string;
    minP: number;
    maxP: number;
    totalDemand: number;
    tankLevel: number | null;
  }>;
}

const DEMO_SNAPSHOTS: DemoSnapshot[] = demoSnapshotsRaw as DemoSnapshot[];

interface EncodedImage {
  dataUrl: string;
  format: 'JPEG' | 'PNG';
  aspect: number; // height / width
}

interface TocEntry {
  level: 0 | 1;
  code: string;
  title: string;
  page: number;
}

export interface GeneratePdfOptions {
  onProgress?: (percent: number, stage: string) => void;
  skipDownload?: boolean;
}

export interface GeneratePdfResult {
  pageCount: number;
  byteSize: number;
  filename: string;
  tocCount: number;
}

// Color palette (Indopanet Hydro-Teal & Deep Oceanic Slate)
const C = {
  navy: [7, 24, 36] as [number, number, number],
  deepTeal: [11, 63, 86] as [number, number, number],
  teal: [14, 116, 144] as [number, number, number],
  cyan: [34, 211, 238] as [number, number, number],
  softTealBg: [236, 248, 252] as [number, number, number],
  softTealBorder: [186, 228, 238] as [number, number, number],
  slate900: [15, 23, 42] as [number, number, number],
  slate700: [51, 65, 85] as [number, number, number],
  slate500: [100, 116, 139] as [number, number, number],
  slate300: [203, 213, 225] as [number, number, number],
  slate200: [226, 232, 240] as [number, number, number],
  slate100: [241, 245, 249] as [number, number, number],
  slate50: [248, 250, 252] as [number, number, number],
  amberBg: [255, 251, 235] as [number, number, number],
  amberBorder: [245, 198, 102] as [number, number, number],
  amberText: [146, 64, 14] as [number, number, number],
  roseBg: [255, 241, 242] as [number, number, number],
  roseText: [159, 18, 57] as [number, number, number],
  emeraldBg: [236, 253, 245] as [number, number, number],
  emeraldText: [6, 95, 70] as [number, number, number],
  white: [255, 255, 255] as [number, number, number],
};

/**
 * Normalizes non-WinAnsi Unicode glyphs so jsPDF standard Helvetica never renders garbled boxes.
 */
export function pdfSafeText(raw: string): string {
  return String(raw ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2192/g, '->')
    .replace(/\u2190/g, '<-')
    .replace(/\u2194/g, '<->')
    .replace(/\u00D7/g, 'x')
    .replace(/\u2264/g, '<=')
    .replace(/\u2265/g, '>=')
    .replace(/\u2248/g, '~')
    .replace(/\u0394/g, 'Delta ')
    .replace(/\u03B5/g, 'e')
    .replace(/\u03C0/g, 'pi')
    .replace(/\u00D8/g, 'Dia.')
    .replace(/\u232B/g, 'Bksp')
    .replace(/\u2022/g, '-')
    .replace(/\u00A0/g, ' ')
    .replace(/\u2713|\u2714/g, 'OK')
    .replace(/\u26A0/g, '!')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA1-\xFF]/g, '');
}

async function loadEncodedImage(
  src: string,
  preferPng = false,
  maxWidth = 1200
): Promise<EncodedImage | null> {
  if (typeof window === 'undefined' || typeof document === 'undefined' || typeof Image === 'undefined') {
    return null;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const scale = img.naturalWidth > maxWidth ? maxWidth / img.naturalWidth : 1;
        const w = Math.max(1, Math.round(img.naturalWidth * scale));
        const h = Math.max(1, Math.round(img.naturalHeight * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        if (!preferPng) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = preferPng
          ? canvas.toDataURL('image/png')
          : canvas.toDataURL('image/jpeg', 0.78);
        resolve({
          dataUrl,
          format: preferPng ? 'PNG' : 'JPEG',
          aspect: h / w,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

async function preloadAllImages(
  onProgress?: (percent: number, stage: string) => void
): Promise<Map<string, EncodedImage>> {
  const uniquePaths = new Set<string>([
    OFFICIAL_LOGO_PATH,
    './assets/help/help-dark-canvas.png',
    './assets/help/help-touch-mode.png',
    './assets/help/help-utm-sync.png',
    './assets/help/help-ai-agent.png',
    './assets/help/help-demo-modal.png',
    './assets/help/help-demo-report.png',
    './assets/help/help-report-iwa.png',
    './assets/help/help-report-energy.png',
    './assets/help/help-report-quality.png',
    './assets/help/help-boq-panel.png',
    './assets/help/help-calibration-plot.png',
    './assets/help/help-audit-spam.png',
    './assets/help/help-map-query.png',
    './assets/help/help-map-print.png',
  ]);

  for (const mod of HELP_INDOPANET_MODULES) {
    for (const slide of mod.carousel.slides) {
      uniquePaths.add(slide.src);
    }
  }

  const list = Array.from(uniquePaths);
  const cache = new Map<string, EncodedImage>();
  for (let i = 0; i < list.length; i++) {
    const src = list[i];
    const isLogo = src === OFFICIAL_LOGO_PATH;
    const encoded = await loadEncodedImage(src, isLogo, isLogo ? 512 : 1160);
    if (encoded) cache.set(src, encoded);
    onProgress?.(
      5 + Math.round(((i + 1) / list.length) * 20),
      `Memuat aset visual (${i + 1}/${list.length})...`
    );
  }
  return cache;
}

function getSlideAnnotations(slideId: string): HelpSlideAnnotation[] {
  for (const mod of HELP_INDOPANET_MODULES) {
    const found = mod.carousel.slides.find((s) => s.id === slideId);
    if (found) return found.annotations;
  }
  return [];
}

export async function generateIndopanetHelpPdf(
  options: GeneratePdfOptions = {}
): Promise<GeneratePdfResult> {
  const { onProgress, skipDownload = false } = options;
  onProgress?.(2, 'Menyiapkan mesin PDF...');

  const { jsPDF } = await import('jspdf');
  const images = await preloadAllImages(onProgress);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const PW = 210;
  const PH = 297;
  const ML = 16;
  const MR = 16;
  const CW = PW - ML - MR; // 178 mm content width
  const TOP_Y = 21;
  const BOT_Y = 278;

  let y = TOP_Y;
  let currentChapterLabel = 'Panduan Lengkap Indopanet';
  const pageLabels = new Map<number, string>();
  const setPageLabel = (label: string) => {
    currentChapterLabel = label;
    pageLabels.set(doc.getCurrentPageInfo().pageNumber, label);
  };
  const tocEntries: TocEntry[] = [];

  const setColor = (rgb: [number, number, number]) => doc.setTextColor(rgb[0], rgb[1], rgb[2]);
  const setFill = (rgb: [number, number, number]) => doc.setFillColor(rgb[0], rgb[1], rgb[2]);
  const setDraw = (rgb: [number, number, number]) => doc.setDrawColor(rgb[0], rgb[1], rgb[2]);

  const drawCoverPage = () => {
    // Deep oceanic gradient-inspired background bands
    setFill(C.navy);
    doc.rect(0, 0, PW, PH, 'F');
    setFill(C.deepTeal);
    doc.rect(0, 0, PW, 132, 'F');
    setFill([10, 82, 108]);
    doc.triangle(0, 118, PW, 78, PW, 146, 'F');
    setFill(C.navy);
    doc.triangle(0, 118, PW, 146, 0, 175, 'F');

    // Subtle hydraulic network schematic vector linework in background
    setDraw([28, 128, 158]);
    doc.setLineWidth(0.35);
    const nodes: Array<[number, number]> = [
      [18, 22], [58, 42], [112, 26], [164, 52], [194, 30],
      [34, 88], [86, 76], [142, 96], [186, 108],
      [22, 212], [68, 228], [134, 214], [184, 236],
    ];
    const edges: Array<[number, number]> = [
      [0, 1], [1, 2], [2, 3], [3, 4], [1, 6], [2, 6], [3, 7],
      [5, 6], [6, 7], [7, 8], [9, 10], [10, 11], [11, 12],
    ];
    edges.forEach(([a, b]) => {
      doc.line(nodes[a][0], nodes[a][1], nodes[b][0], nodes[b][1]);
    });
    nodes.forEach(([nx, ny], idx) => {
      setFill(idx % 3 === 0 ? C.cyan : [20, 108, 134]);
      doc.circle(nx, ny, idx % 3 === 0 ? 1.7 : 1.1, 'F');
    });

    // Top accent bar
    setFill(C.cyan);
    doc.rect(0, 0, PW, 3.5, 'F');

    // Edition badge
    setFill([14, 116, 144]);
    doc.roundedRect(ML, 26, 92, 8.5, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    setColor(C.white);
    doc.text(pdfSafeText('EDISI LENGKAP  ·  PEMULA HINGGA MAHIR'), ML + 46, 31.6, { align: 'center' });

    // Official Indopanet Logo inside clean emblem card
    const logo = images.get(OFFICIAL_LOGO_PATH);
    setFill(C.white);
    doc.roundedRect(ML, 48, 34, 34, 5, 5, 'F');
    setDraw(C.cyan);
    doc.setLineWidth(0.7);
    doc.roundedRect(ML, 48, 34, 34, 5, 5, 'S');
    if (logo) {
      const box = 26;
      const lw = logo.aspect >= 1 ? box / logo.aspect : box;
      const lh = logo.aspect >= 1 ? box : box * logo.aspect;
      doc.addImage(
        logo.dataUrl,
        logo.format,
        ML + (34 - lw) / 2,
        48 + (34 - lh) / 2,
        lw,
        lh
      );
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      setColor(C.teal);
      doc.text('IP', ML + 17, 68, { align: 'center' });
    }

    // Wordmark beside logo
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    setColor(C.cyan);
    doc.text('INDOPANET', ML + 41, 61);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    setColor([203, 229, 238]);
    doc.text(pdfSafeText('Pemodelan & Simulasi Hidrolika Air Minum'), ML + 41, 68);
    doc.text(pdfSafeText('US EPA EPANET 2.2 WebAssembly  ·  GIS Nusantara'), ML + 41, 74);

    // Main Cover Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(34);
    setColor(C.white);
    doc.text('Buku Panduan', ML, 114);
    doc.text('Lengkap Indopanet', ML, 128);

    // Cyan rule
    setFill(C.cyan);
    doc.rect(ML, 136, 42, 2.2, 'F');

    // Subtitle paragraph
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    setColor([215, 234, 242]);
    const subLines = doc.splitTextToSize(
      pdfSafeText(
        'Pegangan praktis dari gambar jaringan pertama sampai evaluasi multi-zona: ulasan lengkap 11 modul, tiap tombol dan kolom input, screenshot asli berpenanda kotak merah, 15 hasil simulasi EPANET 2.2, 12 latihan kerja, 50 tips Maskot AI, dan catatan teknis lapangan SPAM/PDAM.'
      ),
      CW - 14
    );
    doc.text(subLines, ML, 148);

    // 4 Highlight Feature Cards
    const highlights = [
      { k: '11 MODUL', v: 'Bahasan Tuntas', d: 'Setiap menu, tombol, dropdown & perbaikan error pemula.' },
      { k: '15 DEMO NYATA', v: 'Hasil EPANET 2.2', d: 'Angka asli tekanan, debit, kecepatan, EPS & listrik.' },
      { k: '12 LATIHAN', v: 'Kerja Langsung', d: 'Langkah klik urut, cek hasil & kunci jawaban ringkas.' },
      { k: '50 TIPS AI', v: 'Maskot & Rute Jalan', d: 'Pipa ikut jalan bebas silang + SR 100% tersambung.' },
    ];
    const cardGap = 4;
    const cardW = (CW - cardGap * 3) / 4;
    highlights.forEach((h, idx) => {
      const cx = ML + idx * (cardW + cardGap);
      setFill([13, 41, 58]);
      doc.roundedRect(cx, 182, cardW, 31, 2.5, 2.5, 'F');
      setDraw([34, 136, 165]);
      doc.setLineWidth(0.35);
      doc.roundedRect(cx, 182, cardW, 31, 2.5, 2.5, 'S');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      setColor(C.cyan);
      doc.text(pdfSafeText(h.k), cx + 3.5, 190);
      doc.setFontSize(9.5);
      setColor(C.white);
      doc.text(pdfSafeText(h.v), cx + 3.5, 196.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      setColor([186, 210, 222]);
      const dLines = doc.splitTextToSize(pdfSafeText(h.d), cardW - 7);
      doc.text(dLines, cx + 3.5, 202.5);
    });

    // Metadata strip at bottom of cover
    setFill([5, 17, 26]);
    doc.rect(0, 248, PW, 49, 'F');
    setDraw([28, 120, 148]);
    doc.setLineWidth(0.4);
    doc.line(ML, 248, PW - MR, 248);

    const metaCols = [
      { label: 'DOKUMEN', val: 'help.indopanet Official Handbook' },
      { label: 'ENGINE SIMULASI', val: 'US EPA EPANET 2.2 WASM' },
      { label: 'CAKUPAN PROYEKSI', val: 'WGS84 & 18 Zona UTM NKRI (46N-54S)' },
      { label: 'LISENSI & PENERBIT', val: 'MIT Open Source · (c) ZeecDev' },
    ];
    metaCols.forEach((m, i) => {
      const mx = ML + (i % 2) * 90;
      const my = i < 2 ? 260 : 274;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      setColor(C.cyan);
      doc.text(pdfSafeText(m.label), mx, my);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      setColor(C.white);
      doc.text(pdfSafeText(m.val), mx, my + 5);
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    setColor([148, 179, 194]);
    doc.text(
      pdfSafeText('Format proyek .idpnet.json · Dukungan Offline PWA · Mode Desktop & Sentuh Otomatis · indopanet@gmail.com'),
      ML,
      289
    );
  };

  const newPage = () => {
    doc.addPage();
    y = TOP_Y;
    pageLabels.set(doc.getCurrentPageInfo().pageNumber, currentChapterLabel);
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > BOT_Y) {
      newPage();
    }
  };

  const registerToc = (level: 0 | 1, code: string, title: string) => {
    tocEntries.push({
      level,
      code,
      title,
      page: doc.getCurrentPageInfo().pageNumber,
    });
  };

  const drawChapterOpener = (
    partCode: string,
    title: string,
    subtitle: string,
    topics: string[]
  ) => {
    newPage();
    setPageLabel(`${partCode} · ${title}`);
    registerToc(0, partCode, title);

    // Big elegant oceanic header block
    setFill(C.navy);
    doc.roundedRect(ML, 34, CW, 62, 4, 4, 'F');
    setFill(C.cyan);
    doc.rect(ML, 34, 4, 62, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    setColor(C.cyan);
    doc.text(pdfSafeText(partCode), ML + 12, 49);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    setColor(C.white);
    const tLines = doc.splitTextToSize(pdfSafeText(title), CW - 24);
    doc.text(tLines, ML + 12, 60);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    setColor([203, 229, 238]);
    const sLines = doc.splitTextToSize(pdfSafeText(subtitle), CW - 24);
    doc.text(sLines, ML + 12, 60 + tLines.length * 8.5 + 3);

    y = 110;

    // Contents box on opener page
    setFill(C.softTealBg);
    setDraw(C.softTealBorder);
    doc.setLineWidth(0.35);
    const boxH = 18 + topics.length * 8;
    doc.roundedRect(ML, y, CW, Math.min(boxH, 130), 3, 3, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    setColor(C.teal);
    doc.text(pdfSafeText('POKOK BAHASAN DALAM BAGIAN INI'), ML + 7, y + 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    setColor(C.slate900);
    let ty = y + 18;
    topics.forEach((tp, idx) => {
      if (ty > 235) return;
      doc.setFont('helvetica', 'bold');
      setColor(C.teal);
      doc.text(String(idx + 1).padStart(2, '0'), ML + 7, ty);
      doc.setFont('helvetica', 'normal');
      setColor(C.slate700);
      const lns = doc.splitTextToSize(pdfSafeText(tp), CW - 24);
      doc.text(lns[0], ML + 16, ty);
      ty += 8;
    });

    y = Math.min(y + boxH + 14, 246);

    // Visual footer note
    setDraw(C.slate200);
    doc.setLineWidth(0.3);
    doc.line(ML, y, PW - MR, y);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8.5);
    setColor(C.slate500);
    doc.text(
      pdfSafeText('Saran praktis: buka Indopanet di layar sebelah agar tiap tombol yang dibaca bisa langsung Anda klik sendiri.'),
      ML,
      y + 7
    );
  };

  const drawEyebrowHeading = (eyebrow: string, title: string, size = 14) => {
    ensureSpace(22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    setColor(C.teal);
    doc.text(pdfSafeText(eyebrow.toUpperCase()), ML, y + 4);
    y += 7;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(size);
    setColor(C.slate900);
    const lines = doc.splitTextToSize(pdfSafeText(title), CW);
    doc.text(lines, ML, y + 4);
    y += lines.length * (size * 0.44) + 3.5;
    setFill(C.teal);
    doc.rect(ML, y, 22, 0.9, 'F');
    y += 5;
  };

  const drawParagraph = (text: string, fontSize = 9.2, color = C.slate700, afterGap = 3.5) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(fontSize);
    setColor(color);
    const lines = doc.splitTextToSize(pdfSafeText(text), CW);
    const lh = fontSize * 0.46;
    for (let i = 0; i < lines.length; i++) {
      ensureSpace(lh + 2);
      doc.text(lines[i], ML, y + lh * 0.8);
      y += lh;
    }
    y += afterGap;
  };

  const drawCallout = (title: string, body: string, tone: 'teal' | 'amber' | 'emerald' = 'teal') => {
    const bg = tone === 'amber' ? C.amberBg : tone === 'emerald' ? C.emeraldBg : C.softTealBg;
    const brd = tone === 'amber' ? C.amberBorder : tone === 'emerald' ? [110, 231, 183] as [number, number, number] : C.softTealBorder;
    const ttl = tone === 'amber' ? C.amberText : tone === 'emerald' ? C.emeraldText : C.teal;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.7);
    const bLines = doc.splitTextToSize(pdfSafeText(body), CW - 12);
    const boxH = 11 + bLines.length * 4.1;
    ensureSpace(boxH + 4);

    setFill(bg);
    setDraw(brd);
    doc.setLineWidth(0.35);
    doc.roundedRect(ML, y, CW, boxH, 2, 2, 'FD');
    setFill(ttl);
    doc.rect(ML, y, 1.8, boxH, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    setColor(ttl);
    doc.text(pdfSafeText(title), ML + 6, y + 6);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.6);
    setColor(C.slate700);
    doc.text(bLines, ML + 6, y + 10.6);

    y += boxH + 5;
  };

  const drawTable = (table: PdfTableBlock, fontSize = 7.7) => {
    const colCount = table.headers.length;
    const widths =
      table.colWidths && table.colWidths.length === colCount
        ? table.colWidths
        : Array.from({ length: colCount }, (_, i) => {
            if (colCount === 2) return i === 0 ? CW * 0.30 : CW * 0.70;
            if (colCount === 3) return [CW * 0.24, CW * 0.36, CW * 0.40][i];
            if (colCount === 4) return [CW * 0.20, CW * 0.24, CW * 0.28, CW * 0.28][i];
            return CW / colCount;
          });

    const drawHeader = () => {
      setFill(C.navy);
      doc.rect(ML, y, CW, 7.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(fontSize);
      setColor(C.white);
      let cx = ML;
      table.headers.forEach((h, i) => {
        const hl = doc.splitTextToSize(pdfSafeText(h), widths[i] - 3);
        doc.text(hl[0] || '', cx + 1.8, y + 4.9);
        cx += widths[i];
      });
      y += 7.2;
    };

    ensureSpace(22);
    if (table.title) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      setColor(C.slate900);
      doc.text(pdfSafeText(table.title), ML, y + 4);
      y += 6;
    }
    drawHeader();

    table.rows.forEach((row, rIdx) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(fontSize);
      const cellLines = row.map((cell, cIdx) =>
        doc.splitTextToSize(pdfSafeText(String(cell ?? '')), widths[cIdx] - 3.2)
      );
      const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
      const rowH = Math.max(6.2, maxLines * (fontSize * 0.45) + 3.2);

      if (y + rowH > BOT_Y) {
        newPage();
        drawHeader();
      }

      setFill(rIdx % 2 === 0 ? C.white : C.slate50);
      doc.rect(ML, y, CW, rowH, 'F');
      setDraw(C.slate200);
      doc.setLineWidth(0.18);
      doc.line(ML, y + rowH, ML + CW, y + rowH);

      let cx = ML;
      cellLines.forEach((lines, cIdx) => {
        doc.setFont('helvetica', cIdx === 0 ? 'bold' : 'normal');
        setColor(cIdx === 0 ? C.slate900 : C.slate700);
        doc.text(lines, cx + 1.8, y + 4.1);
        cx += widths[cIdx];
      });

      y += rowH;
    });
    y += 5;
  };

  const drawAnnotationBoxOverlay = (
    ix: number,
    iy: number,
    imgW: number,
    imgH: number,
    ann: HelpSlideAnnotation
  ) => {
    const bx = ix + (Math.max(0, Math.min(100, ann.xPct)) / 100) * imgW;
    const by = iy + (Math.max(0, Math.min(100, ann.yPct)) / 100) * imgH;
    const bw = Math.max(2.6, Math.min(imgW - (bx - ix), (ann.wPct / 100) * imgW));
    const bh = Math.max(2.6, Math.min(imgH - (by - iy), (ann.hPct / 100) * imgH));
    const crimson: [number, number, number] = [225, 29, 72];
    const r = Math.min(0.8, bw * 0.15, bh * 0.15);

    // Crisp white outer halo so the red rectangle stays unmistakable on dark & light maps
    setDraw(C.white);
    doc.setLineWidth(1.0);
    doc.roundedRect(bx, by, bw, bh, r, r, 'S');

    // Primary red bounding rectangle
    setDraw(crimson);
    doc.setLineWidth(0.55);
    doc.roundedRect(bx, by, bw, bh, r, r, 'S');

    // Directional pointer arrow matching HelpIndopanetModal
    const dir = ann.arrowFrom ?? 'top';
    const arrowLen = 3.2;
    const head = 1.25;
    const midX = bx + bw / 2;
    const midY = by + bh / 2;
    const drawArrowSegment = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      lx: number,
      ly: number,
      rx: number,
      ry: number
    ) => {
      setDraw(C.white);
      doc.setLineWidth(0.95);
      doc.line(x1, y1, x2, y2);
      doc.line(lx, ly, x2, y2);
      doc.line(rx, ry, x2, y2);

      setDraw(crimson);
      doc.setLineWidth(0.48);
      doc.line(x1, y1, x2, y2);
      doc.line(lx, ly, x2, y2);
      doc.line(rx, ry, x2, y2);
    };

    if (dir === 'top' && by - arrowLen - 1 > iy) {
      const tipY = by - 0.5;
      const tailY = tipY - arrowLen;
      drawArrowSegment(midX, tailY, midX, tipY, midX - head, tipY - head, midX + head, tipY - head);
    } else if (dir === 'bottom' && by + bh + arrowLen + 1 < iy + imgH) {
      const tipY = by + bh + 0.5;
      const tailY = tipY + arrowLen;
      drawArrowSegment(midX, tailY, midX, tipY, midX - head, tipY + head, midX + head, tipY + head);
    } else if (dir === 'left' && bx - arrowLen - 1 > ix) {
      const tipX = bx - 0.5;
      const tailX = tipX - arrowLen;
      drawArrowSegment(tailX, midY, tipX, midY, tipX - head, midY - head, tipX - head, midY + head);
    } else if (dir === 'right' && bx + bw + arrowLen + 1 < ix + imgW) {
      const tipX = bx + bw + 0.5;
      const tailX = tipX + arrowLen;
      drawArrowSegment(tailX, midY, tipX, midY, tipX + head, midY - head, tipX + head, midY + head);
    }

    // Numbered crimson circle badge with crisp white outline (clamped inside screenshot)
    const badgeR = 2.15;
    const rawCx = bx - 0.3;
    const rawCy = ann.yPct < 6 ? by + bh + 0.3 : by - 0.3;
    const cx = Math.max(ix + badgeR + 0.4, Math.min(ix + imgW - badgeR - 0.4, rawCx));
    const cy = Math.max(iy + badgeR + 0.4, Math.min(iy + imgH - badgeR - 0.4, rawCy));

    setFill(crimson);
    setDraw(C.white);
    doc.setLineWidth(0.55);
    doc.circle(cx, cy, badgeR, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.6);
    setColor(C.white);
    doc.text(String(ann.stepNum), cx, cy + 0.78, { align: 'center' });
  };

  const drawScreenshotCard = (
    src: string,
    badge: string,
    caption: string,
    annotations: HelpSlideAnnotation[] = [],
    maxHeightMm = 94
  ) => {
    const img = images.get(src);
    const aspect = img ? img.aspect : 0.625;
    let imgW = CW - 6;
    let imgH = imgW * aspect;
    if (imgH > maxHeightMm) {
      imgH = maxHeightMm;
      imgW = imgH / aspect;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const capLines = doc.splitTextToSize(pdfSafeText(`[${badge}] ${caption}`), CW - 8);

    // Pre-measure wrapped 2-column legend rows so long annotation labels never truncate
    const colW = (CW - 12) / 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    const annWrapped = annotations.map((ann) =>
      doc.splitTextToSize(pdfSafeText(ann.label), colW - 6.5)
    );
    const annRowCount = Math.ceil(annotations.length / 2);
    const annRowHeights: number[] = [];
    for (let r = 0; r < annRowCount; r++) {
      const l1 = annWrapped[r * 2]?.length ?? 1;
      const l2 = annWrapped[r * 2 + 1]?.length ?? 0;
      annRowHeights.push(Math.max(4.8, Math.max(l1, l2) * 3.15 + 1.8));
    }
    const annH =
      annotations.length > 0
        ? annRowHeights.reduce((sum, h) => sum + h, 0) + 2.5
        : 0;

    const totalH = imgH + capLines.length * 3.75 + annH + 10.5;

    ensureSpace(Math.min(totalH, 140));

    // Outer frame
    setFill(C.slate50);
    setDraw(C.slate300);
    doc.setLineWidth(0.35);
    doc.roundedRect(ML, y, CW, totalH, 2.2, 2.2, 'FD');

    const ix = ML + (CW - imgW) / 2;
    const iy = y + 3;
    if (img) {
      doc.addImage(img.dataUrl, img.format, ix, iy, imgW, imgH);
      setDraw(C.slate200);
      doc.setLineWidth(0.25);
      doc.rect(ix, iy, imgW, imgH, 'S');
    } else {
      // Graceful schematic frame when generated without DOM (e.g. node:test)
      setFill(C.slate100);
      doc.rect(ix, iy, imgW, imgH, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      setColor(C.teal);
      doc.text(pdfSafeText(`Screenshot: ${badge} (${src})`), ix + imgW / 2, iy + imgH / 2, {
        align: 'center',
      });
    }

    // Draw red annotation callout boxes directly ON TOP of the screenshot
    annotations.forEach((ann) => {
      drawAnnotationBoxOverlay(ix, iy, imgW, imgH, ann);
    });

    let cy = iy + imgH + 4.8;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    setColor(C.slate900);
    doc.text(capLines, ML + 4, cy);
    cy += capLines.length * 3.75 + 2.2;

    if (annotations.length > 0) {
      let rowY = cy;
      for (let r = 0; r < annRowCount; r++) {
        for (let col = 0; col < 2; col++) {
          const idx = r * 2 + col;
          const ann = annotations[idx];
          if (!ann) continue;
          const ax = ML + 4 + col * (colW + 4);
          setFill([225, 29, 72]);
          doc.circle(ax + 1.8, rowY - 0.85, 1.8, 'F');
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(6.5);
          setColor(C.white);
          doc.text(String(ann.stepNum), ax + 1.8, rowY - 0.08, { align: 'center' });
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.1);
          setColor(C.slate700);
          doc.text(annWrapped[idx], ax + 5, rowY);
        }
        rowY += annRowHeights[r];
      }
    }

    y += totalH + 5;
  };

  const renderSectionBlock = (sec: PdfSectionBlock) => {
    drawEyebrowHeading(sec.eyebrow, sec.title, 13.5);
    sec.paragraphs.forEach((p) => drawParagraph(p));
    if (sec.bullets) {
      sec.bullets.forEach((b) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        setColor(C.slate700);
        const ls = doc.splitTextToSize(pdfSafeText(`- ${b}`), CW - 6);
        ensureSpace(ls.length * 4 + 2);
        doc.text(ls, ML + 3, y + 3.2);
        y += ls.length * 4 + 1.2;
      });
      y += 2;
    }
    if (sec.callout) drawCallout(sec.callout.title, sec.callout.body, 'teal');
    if (sec.table) drawTable(sec.table, 7.6);
    if (sec.tables) sec.tables.forEach((t) => drawTable(t, 7.3));
  };

  /* =========================================================================
     PAGE 1: COVER PAGE
     ========================================================================= */
  drawCoverPage();
  onProgress?.(28, 'Menyusun sampul & daftar isi...');

  /* =========================================================================
     PAGES 2-4: RESERVED TABLE OF CONTENTS (filled dynamically at the end!)
     ========================================================================= */
  const TOC_PAGE_START = 2;
  const TOC_PAGES_COUNT = 3;
  for (let i = 0; i < TOC_PAGES_COUNT; i++) {
    newPage();
  }

  /* =========================================================================
     PART 0: PREFACE & HYDRAULIC FUNDAMENTALS
     ========================================================================= */
  drawChapterOpener(
    'BAGIAN 00',
    'Pengantar & Dasar Hidrolika Air Minum',
    'Bekal singkat sebelum mulai menggambar pipa: pahami elevasi, tekanan, debit, rumus gesekan, dan zona UTM Indonesia dengan bahasa sehari-hari.',
    [
      'Kata Pengantar & Rencana Belajar 7 Hari',
      'Elevasi, Total Head, dan Tekanan Air (Konversi m / bar / kPa / psi)',
      'Debit, Kecepatan & Kriteria Desain SPAM/PDAM Indonesia',
      'Rumus Headloss (H-W / D-W / C-M) & Tabel Kekasaran Pipa',
      'DDA vs PDA, Simulasi EPS 24 Jam & Kualitas Air',
      '18 Zona UTM Wilayah NKRI (46N-54S) & Kode EPSG',
    ]
  );

  PDF_PREFACE_SECTIONS.forEach((sec) => {
    newPage();
    renderSectionBlock(sec);
  });

  PDF_HYDRAULICS_FUNDAMENTALS.forEach((sec) => {
    newPage();
    registerToc(1, sec.eyebrow, sec.title);
    renderSectionBlock(sec);
  });

  onProgress?.(40, 'Menyusun 11 modul panduan lengkap...');

  /* =========================================================================
     PART 1: ALL 11 HELP.INDOPANET MODULES (COMPLETE + SCREENSHOTS + CONTROLS)
     ========================================================================= */
  drawChapterOpener(
    'BAGIAN 01',
    '11 Modul Kerja Indopanet Lengkap',
    'Ulasan urut tiap menu, panel, tombol, dropdown, screenshot asli berpenanda kotak merah, contoh angka lapangan, plus solusi error yang paling sering muncul.',
    HELP_INDOPANET_MODULES.map((m) => `Modul ${String(m.moduleNumber).padStart(2, '0')} — ${m.title}`)
  );

  HELP_INDOPANET_MODULES.forEach((mod, modIdx) => {
    newPage();
    setPageLabel(`Modul ${String(mod.moduleNumber).padStart(2, '0')} · ${mod.title}`);
    registerToc(1, `MODUL ${String(mod.moduleNumber).padStart(2, '0')}`, mod.title);

    // Module Title Card
    setFill(C.deepTeal);
    doc.roundedRect(ML, y, CW, 24, 3, 3, 'F');
    setFill(C.cyan);
    doc.rect(ML, y, 2.5, 24, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    setColor(C.cyan);
    doc.text(pdfSafeText(`MODUL ${String(mod.moduleNumber).padStart(2, '0')}  ·  ${mod.menuPath}`), ML + 7, y + 7.5);
    doc.setFontSize(13.5);
    setColor(C.white);
    const mtLines = doc.splitTextToSize(pdfSafeText(mod.title), CW - 14);
    doc.text(mtLines.slice(0, 2), ML + 7, y + 14.5);
    y += 29;

    drawParagraph(mod.shortHook, 9.4, C.slate900, 4);

    // Part 1: Real Function Table
    drawTable(
      {
        title: '1. Fungsi Nyata Fitur dalam Pekerjaan Lapangan',
        headers: ['Aspek', 'Penjelasan Praktis'],
        rows: [
          ['Kapan Harus Dibuka', mod.realFunction.whenToOpen],
          ['Masalah yang Diselesaikan', mod.realFunction.problemSolved],
          ['Hasil Akhir yang Didapat', mod.realFunction.finalResult],
        ],
        colWidths: [48, CW - 48],
      },
      8.1
    );

    // Part 2: Steps
    drawEyebrowHeading('Langkah Kerja', '2. Alur Pemakaian Berurutan (Step-by-Step)', 11.5);
    mod.steps.forEach((step) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.4);
      const actLines = doc.splitTextToSize(pdfSafeText(`Aksi: ${step.exactClickAction}`), CW - 16);
      const resLines = doc.splitTextToSize(pdfSafeText(`Respons Sistem: ${step.systemResponse}`), CW - 16);
      const sh = 10 + (actLines.length + resLines.length) * 3.8;
      ensureSpace(sh + 3);

      setFill(C.slate50);
      setDraw(C.slate200);
      doc.setLineWidth(0.25);
      doc.roundedRect(ML, y, CW, sh, 2, 2, 'FD');

      setFill(C.teal);
      doc.circle(ML + 6.5, y + 6.5, 3.3, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      setColor(C.white);
      doc.text(String(step.stepNumber), ML + 6.5, y + 7.5, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      setColor(C.slate900);
      doc.text(pdfSafeText(step.title), ML + 12.5, y + 7.5);

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      setColor(C.slate700);
      doc.text(actLines, ML + 12.5, y + 12.5);
      setColor(C.teal);
      doc.text(resLines, ML + 12.5, y + 12.5 + actLines.length * 3.8 + 1);

      y += sh + 3;
    });

    // Dedicated Visual Slides page(s) for each module
    newPage();
    drawEyebrowHeading(
      `Panduan Visual · Modul ${String(mod.moduleNumber).padStart(2, '0')}`,
      mod.carousel.title,
      12
    );
    mod.carousel.slides.forEach((slide, sIdx) => {
      if (sIdx === 2) newPage();
      drawScreenshotCard(
        slide.src,
        `${slide.stepBadge} · ${slide.screenArea}`,
        slide.caption,
        slide.annotations,
        84
      );
    });

    // Part 3: Full Control & Dropdown Reference
    newPage();
    drawEyebrowHeading(
      `Referensi Input · Modul ${String(mod.moduleNumber).padStart(2, '0')}`,
      '3. Bedah Tuntas Semua Input, Pilihan Dropdown & Tombol',
      12
    );
    mod.controlGroups.forEach((grp) => {
      const rows: string[][] = grp.items.map((item) => [
        item.name,
        `${item.inputType}\n[${item.status}]`,
        `Contoh: ${item.realisticExample}\nEfek: ${item.effectIfChangedOrEmpty}`,
      ]);
      drawTable(
        {
          title: grp.groupTitle,
          headers: ['Nama Input / Tombol', 'Jenis & Status', 'Contoh Nyata & Efek ke Sistem'],
          rows,
          colWidths: [48, 32, CW - 80],
        },
        7.4
      );

      // Detailed dropdown comparison sub-tables
      grp.items.forEach((item) => {
        if (item.optionsComparison && item.optionsComparison.length >= 2) {
          drawTable(
            {
              title: `Perbandingan Opsi: ${item.name}`,
              headers: ['Opsi Pilihan', 'Arti & Perilaku Sistem', 'Kapan Harus Dipilih'],
              rows: item.optionsComparison.map((o) => [
                o.optionName,
                o.meaningAndBehavior,
                o.whenToChoose,
              ]),
              colWidths: [42, 74, CW - 116],
            },
            7.2
          );
        }
      });
    });

    // Part 4: Troubleshooting & Field Tips
    drawEyebrowHeading(
      `Solusi Cepat · Modul ${String(mod.moduleNumber).padStart(2, '0')}`,
      '4. Kesalahan Umum Pemula & Catatan Lapangan',
      11.5
    );
    mod.troubleshooting.forEach((tr) => {
      drawCallout(
        `Masalah: ${tr.mistake}`,
        `Penyebab: ${tr.whyItHappens}\nSolusi Cepat: ${tr.quickFix}`,
        'amber'
      );
    });
    if (mod.fieldTips && mod.fieldTips.length > 0) {
      mod.fieldTips.forEach((ft) => {
        drawCallout(`Catatan Lapangan: ${ft.title}`, ft.detail, 'emerald');
      });
    }

    onProgress?.(
      40 + Math.round(((modIdx + 1) / HELP_INDOPANET_MODULES.length) * 20),
      `Menyusun Modul ${mod.moduleNumber}/11...`
    );
  });

  /* =========================================================================
     PART 2: LATEST FEATURES (DARK CANVAS, SYNC BUTTONS, TOUCH MODE)
     ========================================================================= */
  drawChapterOpener(
    'BAGIAN 02',
    'Fitur Terbaru: Analisis, Laporan, Cetak & Mode Perangkat',
    'Dokumentasi visual seluruh fitur baru di Indopanet edisi mutakhir—mulai dari Neraca Air IWA & NRW, Energi Pompa, Kualitas Air, Cetak Peta, RAB/BoQ, Audit Teknis SPAM, hingga Mode Gelap dan Mode Sentuh.',
    [
      'Sinkron Mandiri Koordinat/UTM, Mode Gelap Otomatis & Mode Sentuh 15 Detik',
      'Laporan 4 Tab: Neraca Air IWA & NRW + Energi Pompa + Kualitas Air (Klorin)',
      'Layout Cetak Peta WYSIWYG (A4/A3/A2, Kop Gambar, Graticule UTM, PNG/PDF)',
      'Panel Bawah 9 Tab: RAB / BoQ (Excel 9 Sheet) & Kalibrasi Sensor Lapangan',
      'Audit Teknis SPAM (Skor %, Auto-Sizing), Skeletonisasi & Filter Kondisi (Query)',
    ]
  );

  newPage();
  PDF_NEW_FEATURES_SECTIONS.forEach((sec) => renderSectionBlock(sec));

  newPage();
  registerToc(1, 'FITUR BARU 1', 'Sinkron Mandiri UTM & Mode Gelap Otomatis');
  drawEyebrowHeading('Galeri Fitur Terbaru (1/5)', 'Sinkron Mandiri Koordinat/UTM & Dark Canvas Otomatis', 12.5);
  drawScreenshotCard(
    './assets/help/help-utm-sync.png',
    'Sinkron Mandiri Koordinat & UTM',
    'Baris Sistem Tampilan Koordinat dan Zona UTM Wilayah NKRI kini punya tombol Sinkron masing-masing. Saat diklik, ikon berputar lalu muncul notifikasi konfirmasi.',
    getSlideAnnotations('m7-s4'),
    80
  );
  drawScreenshotCard(
    './assets/help/help-dark-canvas.png',
    'Esri Dark Canvas Otomatis',
    'Begitu Mode Gelap dinyalakan, peta dasar ikut pindah ke Dark Canvas tanpa perlu kunci API supaya warna tekanan pipa tetap kontras dan nyaman dilihat.',
    getSlideAnnotations('m7-s3'),
    80
  );

  newPage();
  registerToc(1, 'FITUR BARU 2', 'Laporan: Neraca Air IWA/NRW & Energi Pompa');
  drawEyebrowHeading('Galeri Fitur Terbaru (2/5)', 'Tab Neraca Air IWA & NRW serta Tab Energi Pompa', 12.5);
  drawScreenshotCard(
    './assets/help/help-report-iwa.png',
    'Laporan Simulasi > Tab Neraca Air IWA & NRW',
    'Menghitung matriks Volume Input Sistem (SIV), Air Berekening (RW), NRW komersial/fisik, CARL/UARL, indeks kebocoran ILI, proyeksi kerugian 30 hari, serta rincian per Zona DMA lengkap dengan tombol Uji Emitter dan ekspor CSV.',
    [
      { stepNum: 1, xPct: 28.5, yPct: 27.1, wPct: 13.2, hPct: 3.7, label: 'Tab Neraca Air IWA & NRW', arrowFrom: 'top' },
      { stepNum: 2, xPct: 13.4, yPct: 32.0, wPct: 73.2, hPct: 12.2, label: 'KPI SIV, NRW %, ILI, Rugi 30hr & Rasio Asumsi', arrowFrom: 'left' },
      { stepNum: 3, xPct: 13.4, yPct: 45.2, wPct: 73.2, hPct: 24.5, label: 'Matriks Neraca Air IWA (RW vs NRW)', arrowFrom: 'right' },
      { stepNum: 4, xPct: 13.4, yPct: 70.6, wPct: 73.2, hPct: 16.5, label: 'Rincian NRW per Zona DMA & Ekspor CSV', arrowFrom: 'bottom' },
    ],
    80
  );
  drawScreenshotCard(
    './assets/help/help-report-energy.png',
    'Laporan Simulasi > Tab Energi Pompa',
    'Menampilkan total konsumsi energi (kWh), energi spesifik (kWh/m3), daya puncak (kW), grafik profil daya pompa 24 jam, serta tabel utilisasi, efisiensi rata-rata, biaya energi, beban puncak, dan proyeksi bulanan.',
    [
      { stepNum: 1, xPct: 42.0, yPct: 27.1, wPct: 9.6, hPct: 3.7, label: 'Tab Energi Pompa', arrowFrom: 'top' },
      { stepNum: 2, xPct: 13.4, yPct: 35.8, wPct: 73.2, hPct: 9.5, label: 'Total kWh, kWh/m3, Daya Puncak & Proyeksi', arrowFrom: 'left' },
      { stepNum: 3, xPct: 13.4, yPct: 46.8, wPct: 73.2, hPct: 17.5, label: 'Grafik Profil Daya Pompa Total (24 jam)', arrowFrom: 'right' },
      { stepNum: 4, xPct: 13.4, yPct: 65.5, wPct: 73.2, hPct: 15.5, label: 'Tabel Utilisasi, Efisiensi %, Biaya & Status', arrowFrom: 'bottom' },
    ],
    80
  );

  newPage();
  registerToc(1, 'FITUR BARU 3', 'Kualitas Air Klorin & Layout Cetak Peta');
  drawEyebrowHeading('Galeri Fitur Terbaru (3/5)', 'Audit Kualitas Air (Demo #13 Klorin) & Cetak Peta WYSIWYG', 12.5);
  drawScreenshotCard(
    './assets/help/help-report-quality.png',
    'Laporan Simulasi > Tab Kualitas Air (Demo #13)',
    'Memantau kepatuhan sisa klorin bebas (0,20-0,50 mg/L), nilai min/rata-rata/maks, porsi laju peluruhan massa Bulk/Dinding/Tangki (Reaction Report), editor koefisien [REACTIONS] Kb/Kw, serta booster klorin [SOURCES].',
    [
      { stepNum: 1, xPct: 52.0, yPct: 27.1, wPct: 8.4, hPct: 3.7, label: 'Tab Kualitas Air (Demo #13 Klorin)', arrowFrom: 'top' },
      { stepNum: 2, xPct: 13.4, yPct: 36.2, wPct: 73.2, hPct: 10.5, label: 'Kepatuhan Node, Min/Rata2/Maks & Booster', arrowFrom: 'left' },
      { stepNum: 3, xPct: 13.4, yPct: 47.4, wPct: 73.2, hPct: 7.5, label: 'Laporan Reaksi: Bulk vs Dinding vs Tangki', arrowFrom: 'right' },
      { stepNum: 4, xPct: 13.4, yPct: 56.0, wPct: 73.2, hPct: 18.5, label: 'Editor [REACTIONS] Kb/Kw & Booster [SOURCES]', arrowFrom: 'bottom' },
    ],
    80
  );
  drawScreenshotCard(
    './assets/help/help-map-print.png',
    'Layout Cetak Peta (WYSIWYG)',
    'Menyiapkan peta cetak siap laporan dengan pilihan ukuran A4/A3/A2, orientasi lanskap/potret, posisi kop gambar samping/bawah, grid koordinat (graticule) UTM, skala grafis, serta ekspor PNG/PDF 200 DPI.',
    [
      { stepNum: 1, xPct: 1.5, yPct: 12.0, wPct: 25.0, hPct: 5.0, label: '3 Tab: Tata Letak, Kop Gambar & Elemen', arrowFrom: 'bottom' },
      { stepNum: 2, xPct: 1.5, yPct: 19.0, wPct: 25.0, hPct: 56.5, label: 'Ukuran A4/A3/A2, Graticule UTM & Resolusi DPI', arrowFrom: 'right' },
      { stepNum: 3, xPct: 33.0, yPct: 22.0, wPct: 60.0, hPct: 66.0, label: 'Pratinjau WYSIWYG Peta, Legenda & Kop', arrowFrom: 'left' },
      { stepNum: 4, xPct: 77.0, yPct: 4.8, wPct: 18.0, hPct: 4.2, label: 'Unduh PNG / PDF Beresolusi Tinggi', arrowFrom: 'bottom' },
    ],
    80
  );

  newPage();
  registerToc(1, 'FITUR BARU 4', 'Tab RAB / BoQ & Kalibrasi Sensor Lapangan');
  drawEyebrowHeading('Galeri Fitur Terbaru (4/5)', 'Estimasi RAB / BoQ (Excel 9 Sheet) & Kalibrasi Lapangan', 12.5);
  drawScreenshotCard(
    './assets/help/help-boq-panel.png',
    'Panel Bawah > Tab RAB / BoQ',
    'Menyusun rekap anggaran pipa dan aset secara otomatis dari model aktif dalam 5 sub-tab (Rekap BoQ, Rincian Pipa, Per Zona DMA, Harga Satuan, Umur & Penggantian), lengkap dengan centang galian/aksesori/tak terduga/PPN serta ekspor CSV & Excel 9 sheet.',
    [
      { stepNum: 1, xPct: 64.5, yPct: 57.3, wPct: 6.7, hPct: 3.1, label: 'Tab RAB / BoQ di Panel Bawah', arrowFrom: 'top' },
      { stepNum: 2, xPct: 4.2, yPct: 62.0, wPct: 70.0, hPct: 4.2, label: 'KPI Total RAB, Panjang Pipa, Biaya/m & /SR', arrowFrom: 'left' },
      { stepNum: 3, xPct: 4.2, yPct: 66.8, wPct: 70.0, hPct: 7.5, label: '5 Sub-tab, Opsi PPN & Excel (9 Sheet)', arrowFrom: 'right' },
      { stepNum: 4, xPct: 4.2, yPct: 77.5, wPct: 70.0, hPct: 17.5, label: 'Edit Harga Satuan Langsung (Live Subtotal)', arrowFrom: 'top' },
    ],
    80
  );
  drawScreenshotCard(
    './assets/help/help-calibration-plot.png',
    'Panel Bawah > Tab Kalibrasi',
    'Pintu masuk impor data sensor manometer/flowmeter lapangan (.csv/.json/.zip), auto-kalibrasi kekasaran C & pengali demand, serta koneksi polling SCADA/IoT untuk membangun grafik pencar (scatter plot) dan skor RMSE.',
    [
      { stepNum: 1, xPct: 43.3, yPct: 57.3, wPct: 5.9, hPct: 3.1, label: 'Tab Kalibrasi di Panel Bawah', arrowFrom: 'top' },
      { stepNum: 2, xPct: 4.2, yPct: 62.5, wPct: 17.8, hPct: 3.8, label: 'Impor Data Sensor (.csv / .json / .zip)', arrowFrom: 'right' },
      { stepNum: 3, xPct: 22.6, yPct: 62.5, wPct: 34.5, hPct: 3.8, label: 'Auto-Kalibrasi (C & Demand) & SCADA/IoT', arrowFrom: 'top' },
    ],
    80
  );

  newPage();
  registerToc(1, 'FITUR BARU 5', 'Audit Teknis SPAM, Skeletonisasi & Filter Query');
  drawEyebrowHeading('Galeri Fitur Terbaru (5/5)', 'Audit Teknis SPAM, Auto-Sizing, Skeletonisasi & Map Query', 12.5);
  drawScreenshotCard(
    './assets/help/help-audit-spam.png',
    'Panel Kiri > Audit Teknis SPAM (Diperluas)',
    'Menilai jaringan berdasarkan batas tekanan min/maks, kecepatan maks, dan diameter minimum. Menampilkan skor kepatuhan (%), pintasan Buka Auto-Sizing di Tabel Pipa, serta daftar peringatan tiap ruas pipa bermasalah.',
    [
      { stepNum: 1, xPct: 4.4, yPct: 43.2, wPct: 20.2, hPct: 4.2, label: 'Header Audit Teknis SPAM (Skor % & Temuan)', arrowFrom: 'right' },
      { stepNum: 2, xPct: 4.4, yPct: 48.0, wPct: 20.2, hPct: 13.0, label: 'Batas P/V/Dia. Min & Auto-Sizing', arrowFrom: 'right' },
      { stepNum: 3, xPct: 4.4, yPct: 62.0, wPct: 20.2, hPct: 28.0, label: 'Daftar Peringatan Kecepatan per Pipa', arrowFrom: 'right' },
    ],
    80
  );
  drawScreenshotCard(
    './assets/help/help-map-query.png',
    'Panel Kanan > Filter Kondisi (Query) & Skeletonisasi',
    'Di panel kanan bagian bawah tab Peta tersedia Filter Kondisi (Map Query) untuk menyorot Node/Simpul atau Pipa/Link menurut syarat nilai tertentu (beserta Label Peta [LABELS]), sedangkan di panel kiri bawah tersedia Skeletonisasi Jaringan.',
    [
      { stepNum: 1, xPct: 76.0, yPct: 83.8, wPct: 23.0, hPct: 12.2, label: 'Filter Kondisi (Query): Node/Pipa & Kriteria', arrowFrom: 'left' },
      { stepNum: 2, xPct: 4.4, yPct: 89.2, wPct: 20.2, hPct: 6.4, label: 'Skeletonisasi Jaringan (Panel Kiri)', arrowFrom: 'right' },
      { stepNum: 3, xPct: 76.0, yPct: 56.5, wPct: 23.0, hPct: 22.0, label: 'Proyeksi UTM 46N-54S & Validasi NKRI', arrowFrom: 'left' },
    ],
    80
  );

  newPage();
  drawEyebrowHeading('Mode Tablet, iPad & Ponsel', 'Deteksi Otomatis Mode Sentuh & Bilah Multi pilih 15 Detik', 13);
  drawScreenshotCard(
    './assets/help/help-touch-mode.png',
    'Tablet 768x1024 · Mode Sentuh',
    'Di tablet, iPad, atau HP tanpa mouse, tombol lembut Multi pilih muncul waktu layar disentuh lalu menghilang sendiri setelah 15 detik tidak ada sentuhan lanjutan.',
    getSlideAnnotations('m2-s4'),
    120
  );
  drawCallout(
    'Balik ke Mode Desktop Tanpa Sakelar',
    'Tidak perlu repot mengubah setelan. Begitu Indopanet dibuka lagi di laptop atau PC pakai mouse/trackpad, tampilannya langsung balik ke mode desktop biasa.',
    'emerald'
  );

  /* =========================================================================
     PART 3: AI AGENT MASTER GUIDE & ALL 50 MASCOT TIPS
     ========================================================================= */
  drawChapterOpener(
    'BAGIAN 03',
    'Indopanet AI Agent & 50 Tips Maskot',
    'Cara ngobrol dengan asisten bawaan Indopanet untuk merangkai jaringan ikut jalan yang bebas silang, menghubungkan semua SR, mengulas umpan balik, plus daftar lengkap 50 tips Maskot.',
    [
      'Cara Kerja Router AI Gratis & Mode Inti Lokal Indopanet',
      'Jaringan Rapi Mengikuti Jalan Nyata (Vertices & 0 Persilangan)',
      'Animasi Mood Maskot & Tombol Umpan Balik Jawaban Alternatif',
      'Pustaka 18 Contoh Prompt Siap Pakai',
      'Daftar Lengkap 50 Tips Maskot Indopanet (Bergilir Setiap 10 Detik)',
    ]
  );

  newPage();
  drawEyebrowHeading('AI Agent Indopanet', 'Asisten Hidrolika Siap Diajak Ngobrol & Langsung Eksekusi', 13);
  drawScreenshotCard(
    './assets/help/help-ai-agent.png',
    'Laci Indopanet AI Agent',
    'Panel kanan AI Agent berisi tombol saran cepat, info model aktif, dan Maskot Indopanet yang memutar 50 tips kerja berganti tiap 10 detik.',
    [
      { ...getSlideAnnotations('m11-s2')[0], stepNum: 1 },
      { ...getSlideAnnotations('m11-s3')[0], stepNum: 2 },
    ],
    92
  );
  drawTable(
    {
      title: 'Arti Animasi & Ekspresi Mood Maskot Indopanet',
      headers: ['Mood / Status', 'Kapan Muncul', 'Apa yang Terjadi'],
      rows: [
        ['Siap / Tips', 'Kondisi diam sebelum pesan dikirim', 'Memutar 50 tips praktis berganti tiap 10 detik'],
        ['Berpikir (Loading)', 'Sedang merangkai pipa, vertices, atau hitung EPANET', 'Animasi proses jalan; tombol Stop siap diklik kapan saja'],
        ['Berhasil (Success)', 'Jaringan, simulasi, atau audit selesai tanpa error', 'Ekspresi ceria & daftar aksi tampil di gelembung chat'],
        ['Peringatan (Error)', 'Koneksi putus atau ada catatan kritis di jaringan', 'Pindah ke inti lokal atau kasih saran perbaikan'],
        ['Refleksi (Jempol Bawah)', 'Pengguna menekan jempol bawah pada jawaban', 'Mood maskot berubah lalu cari jawaban alternatif lain'],
      ],
      colWidths: [38, 66, CW - 104],
    },
    7.8
  );

  newPage();
  registerToc(1, 'PROMPT AI', '18 Contoh Prompt Siap Pakai AI Agent');
  drawTable(PDF_AI_AGENT_PROMPTS, 7.3);

  newPage();
  registerToc(1, '50 TIPS', 'Daftar Lengkap 50 Tips Maskot Indopanet');
  drawEyebrowHeading('Tips Harian Maskot', '50 Tips Resmi Indopanet AI Agent (Berganti Tiap 10 Detik)', 13);
  drawTable(
    {
      title: 'Tips 01 - 25',
      headers: ['No', 'Isi Tips Maskot Indopanet'],
      rows: MASCOT_TIPS_ID.slice(0, 25).map((tip, i) => [String(i + 1).padStart(2, '0'), tip]),
      colWidths: [14, CW - 14],
    },
    7.8
  );
  newPage();
  drawEyebrowHeading('Tips Harian Maskot (Lanjutan)', 'Tips 26 - 50 Resmi Indopanet AI Agent', 13);
  drawTable(
    {
      title: 'Tips 26 - 50',
      headers: ['No', 'Isi Tips Maskot Indopanet'],
      rows: MASCOT_TIPS_ID.slice(25, 50).map((tip, i) => [String(i + 26).padStart(2, '0'), tip]),
      colWidths: [14, CW - 14],
    },
    7.8
  );

  onProgress?.(68, 'Menyusun 15 contoh hasil simulasi EPANET 2.2 nyata...');

  /* =========================================================================
     PART 4: 15 REAL SIMULATION RESULT DOSSIERS (EPANET 2.2 WASM)
     ========================================================================= */
  drawChapterOpener(
    'BAGIAN 04',
    'Katalog 15 Contoh Hasil Simulasi Nyata',
    'Angka asli hasil eksekusi EPANET 2.2 WebAssembly pada ke-15 demo bawaan Indopanet: KPI utama, tabel tekanan node, tabel debit pipa, sampai tren EPS 24 jam.',
    DEMO_SNAPSHOTS.map((d) => `Demo #${String(d.number).padStart(2, '0')} - ${d.titleId} (${d.utmZone})`)
  );

  newPage();
  drawEyebrowHeading('Galeri Simulasi', 'Antarmuka Pemilih 15 Demo & Laporan Diagnostik .rpt', 13);
  drawScreenshotCard(
    './assets/help/help-demo-modal.png',
    'Jendela Demo Simulasi (#01 - #15)',
    'Tinggal pilih kasus gravitasi, pompa, tangki, katup PRV/FCV, kualitas air, atau SPAM terpadu lengkap dengan badge zona UTM Indonesia (46N-54S) dan kode EPSG.',
    getSlideAnnotations('m6-s1'),
    84
  );
  drawScreenshotCard(
    './assets/help/help-demo-report.png',
    'Laporan Simulasi 4 Tab (EPANET 2.2)',
    'Empat kartu KPI utama di atas dan 4 tab laporan lengkap: Teks .rpt Resmi (klik ID untuk zoom ke peta), Neraca Air IWA & NRW, Energi Pompa, serta Kualitas Air & Reaction Report.',
    getSlideAnnotations('m6-s4'),
    84
  );

  // One rich dossier page per Demo Snapshot (15 dedicated pages!)
  DEMO_SNAPSHOTS.forEach((d) => {
    newPage();
    setPageLabel(`Demo #${String(d.number).padStart(2, '0')} · ${d.titleId}`);
    registerToc(1, `DEMO #${String(d.number).padStart(2, '0')}`, d.titleId);

    setFill(C.deepTeal);
    doc.roundedRect(ML, y, CW, 21, 2.5, 2.5, 'F');
    setFill(C.cyan);
    doc.rect(ML, y, 2.2, 21, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    setColor(C.cyan);
    doc.text(
      pdfSafeText(`DEMO #${String(d.number).padStart(2, '0')}  ·  ${d.location}  ·  UTM ${d.utmZone} (EPSG:${d.epsg})  ·  ${d.difficulty.toUpperCase()}`),
      ML + 6,
      y + 6.8
    );
    doc.setFontSize(12.2);
    setColor(C.white);
    doc.text(pdfSafeText(d.titleId), ML + 6, y + 14.8);
    y += 25;

    drawParagraph(d.summaryId, 8.7, C.slate700, 3);

    // KPI Cards Row
    const kpis = [
      { l: 'TEKANAN MIN', v: `${d.summary.minPressure.toFixed(2)} m`, s: `Node ${d.summary.minPressureNodeId}` },
      { l: 'TEKANAN MAKS', v: `${d.summary.maxPressure.toFixed(2)} m`, s: `Node ${d.summary.maxPressureNodeId}` },
      { l: 'KECEPATAN MAKS', v: `${d.summary.maxVelocity.toFixed(3)} m/s`, s: `Link ${d.summary.maxVelocityLinkId}` },
      { l: 'DEBIT PUNCAK', v: `${d.summary.totalDemandPeak.toFixed(2)} ${d.flowUnits}`, s: `${d.nodeCount}N · ${d.linkCount}L · ${d.customerCount}SR` },
    ];
    const kw = (CW - 9) / 4;
    kpis.forEach((k, i) => {
      const kx = ML + i * (kw + 3);
      setFill(C.softTealBg);
      setDraw(C.softTealBorder);
      doc.setLineWidth(0.3);
      doc.roundedRect(kx, y, kw, 16, 2, 2, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      setColor(C.teal);
      doc.text(pdfSafeText(k.l), kx + 3, y + 4.8);
      doc.setFontSize(10.5);
      setColor(C.slate900);
      doc.text(pdfSafeText(k.v), kx + 3, y + 10.5);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.6);
      setColor(C.slate500);
      doc.text(pdfSafeText(k.s), kx + 3, y + 14.3);
    });
    y += 19.5;

    // Extra metadata line
    drawCallout(
      'Parameter & Konvergensi Simulasi Nyata',
      `Rumus: ${d.headlossFormula} · Durasi: ${d.durationLabelId} (${d.timestepCount} langkah) · Kualitas: ${d.qualityType} · Langkah ditampilkan: ${d.activeStepLabel} · Energi Pompa: ${d.summary.totalPumpEnergyKwh.toFixed(2)} kWh/hari (Est. Rp ${d.summary.dailyEnergyCost.toLocaleString('id-ID')}) · Waktu hitung: ${d.computeTimeMs} ms · Status: ${d.summary.convergedAllSteps ? 'KONVERGEN PENUH' : 'CEK CATATAN'} (${d.summary.negativeCount} node tekanan negatif).`,
      d.summary.negativeCount > 0 ? 'amber' : 'emerald'
    );

    // Sample Node Table
    drawTable(
      {
        title: `Sampel Hasil Simulasi Node (${d.activeStepLabel})`,
        headers: ['ID', 'Tipe', 'Elevasi (m)', `Demand (${d.flowUnits})`, 'Head (m)', 'Tekanan (m)', 'Kualitas'],
        rows: d.sampleNodes.map((n) => [
          n.id,
          n.type,
          n.elev.toFixed(2),
          n.demand.toFixed(2),
          n.head.toFixed(2),
          n.pressure.toFixed(2),
          n.quality.toFixed(2),
        ]),
        colWidths: [19, 25, 24, 28, 25, 28, CW - 149],
      },
      7.1
    );

    // Sample Link Table
    drawTable(
      {
        title: `Sampel Hasil Simulasi Pipa / Pompa / Katup (${d.activeStepLabel})`,
        headers: ['ID', 'Dari -> Ke', 'Dia. (mm)', 'Pjg (m)', `Aliran (${d.flowUnits})`, 'Kecep. (m/s)', 'HL (m/km)'],
        rows: d.sampleLinks.map((l) => [
          l.id,
          `${l.from}->${l.to}`,
          String(l.diameter),
          String(l.length),
          l.flow.toFixed(2),
          l.velocity.toFixed(3),
          l.unitHeadloss.toFixed(2),
        ]),
        colWidths: [18, 34, 21, 18, 29, 29, CW - 149],
      },
      7.0
    );

    // EPS Table if multi-hour
    if (d.epsSample && d.epsSample.length > 0) {
      drawTable(
        {
          title: 'Evolusi Simulasi Waktu Berjalan (EPS)',
          headers: ['Jam', 'Tekanan Min (m)', 'Tekanan Maks (m)', `Total Demand (${d.flowUnits})`, 'Level Tangki (m)'],
          rows: d.epsSample.map((ep) => [
            ep.time,
            ep.minP.toFixed(2),
            ep.maxP.toFixed(2),
            ep.totalDemand.toFixed(2),
            ep.tankLevel !== null ? ep.tankLevel.toFixed(2) : '-',
          ]),
        },
        7.0
      );
    }

    // Learning points
    if (d.learningPointsId.length > 0) {
      ensureSpace(24);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      setColor(C.teal);
      doc.text('POIN PEMBELAJARAN UTAMA:', ML, y + 3.5);
      y += 5;
      d.learningPointsId.forEach((lp) => {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.8);
        setColor(C.slate700);
        const lns = doc.splitTextToSize(pdfSafeText(`- ${lp}`), CW - 4);
        ensureSpace(lns.length * 3.5 + 1);
        doc.text(lns, ML + 2, y + 2.8);
        y += lns.length * 3.5 + 0.6;
      });
    }
  });

  onProgress?.(82, 'Menyusun 12 latihan praktik pemula...');

  /* =========================================================================
     PART 5: 12 COMPLETE BEGINNER-TO-ADVANCED PRACTICE EXERCISES
     ========================================================================= */
  drawChapterOpener(
    'BAGIAN 05',
    'Buku Kerja: 12 Latihan Praktik Indopanet',
    'Dua belas latihan dari proyek kosong sampai audit SPAM yang mengajak Anda memakai sendiri tiap panel, tombol, dan kolom input di Indopanet.',
    PDF_EXERCISES.map((ex) => `Latihan ${String(ex.number).padStart(2, '0')} [${ex.level}] — ${ex.title}`)
  );

  PDF_EXERCISES.forEach((ex) => {
    newPage();
    setPageLabel(`Latihan ${String(ex.number).padStart(2, '0')} · ${ex.title}`);
    registerToc(1, `LATIHAN ${String(ex.number).padStart(2, '0')}`, ex.title);

    // Header bar
    setFill(ex.level === 'Pemula' ? C.teal : ex.level === 'Menengah' ? C.deepTeal : C.navy);
    doc.roundedRect(ML, y, CW, 24, 3, 3, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    setColor(C.cyan);
    doc.text(
      pdfSafeText(`LATIHAN PRAKTIK ${String(ex.number).padStart(2, '0')}  ·  TINGKAT: ${ex.level.toUpperCase()}  ·  ESTIMASI: ${ex.estimatedMinutes} MENIT`),
      ML + 7,
      y + 7.5
    );
    doc.setFontSize(13);
    setColor(C.white);
    doc.text(pdfSafeText(ex.title), ML + 7, y + 15.5);
    y += 28;

    drawParagraph(`Tujuan Latihan: ${ex.objective}`, 9.1, C.slate900, 2);
    drawParagraph(`Prasyarat: ${ex.prerequisite}`, 8.4, C.slate500, 2);
    drawParagraph(`Fitur yang Dilatih: ${ex.targetFeatures.join(' · ')}`, 8.3, C.teal, 4);

    drawTable(ex.inputTable, 7.6);

    drawEyebrowHeading('Langkah Praktik', 'Instruksi Pengerjaan Langkah-demi-Langkah', 11);
    ex.steps.forEach((st, i) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      const dLines = doc.splitTextToSize(pdfSafeText(st.detail), CW - 14);
      const sh = 8.5 + dLines.length * 3.9;
      ensureSpace(sh + 2);
      setFill(C.slate50);
      setDraw(C.slate200);
      doc.setLineWidth(0.2);
      doc.roundedRect(ML, y, CW, sh, 1.5, 1.5, 'FD');
      setFill(C.teal);
      doc.circle(ML + 5.5, y + 5.5, 2.7, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      setColor(C.white);
      doc.text(String(i + 1), ML + 5.5, y + 6.4, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
      setColor(C.slate900);
      doc.text(pdfSafeText(st.title), ML + 11, y + 6.3);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      setColor(C.slate700);
      doc.text(dLines, ML + 11, y + 10.8);
      y += sh + 2.5;
    });

    // Verification & Evaluation
    drawTable(
      {
        title: 'Hasil yang Diharapkan (Cek Mandiri)',
        headers: ['Cek', 'Indikator Keberhasilan Latihan'],
        rows: ex.expectedResults.map((er) => ['[  ]', er]),
        colWidths: [14, CW - 14],
      },
      7.9
    );

    drawTable(
      {
        title: 'Pertanyaan Evaluasi & Kunci Jawaban Ringkas',
        headers: ['Pertanyaan Pemahaman', 'Kunci Jawaban'],
        rows: ex.evaluationQuestions.map((qa) => [qa.q, qa.a]),
        colWidths: [CW * 0.45, CW * 0.55],
      },
      7.7
    );

    drawCallout('Jebakan Umum Pemula', ex.commonPitfall, 'amber');
  });

  /* =========================================================================
     PART 6: QUICK REFERENCE (SHORTCUTS, QC CHECKLIST, ERRORS, GLOSSARY, FAQ)
     ========================================================================= */
  drawChapterOpener(
    'BAGIAN 06',
    'Referensi Cepat, Checklist QC, Glosarium & FAQ',
    'Lembar contekan kerja harian yang enak dicetak atau disimpan: pintasan keyboard, ceklis QC PDAM, arti kode error EPANET, glosarium istilah, dan tanya jawab pemula.',
    [
      '20 Pintasan Keyboard Resmi Indopanet',
      'Checklist QC 25 Poin Sebelum Penyerahan Model SPAM/PDAM',
      'Referensi Kode Error & Peringatan Resmi EPANET 2.2 (.rpt)',
      'Glosarium Lengkap A-Z (60+ Istilah Hidrolika, GIS & Indopanet)',
      '20 Pertanyaan Paling Sering Ditanyakan Pemula (FAQ)',
    ]
  );

  // 20 Keyboard Shortcuts
  newPage();
  registerToc(1, 'PINTASAN', '20 Pintasan Keyboard Resmi Indopanet');
  drawEyebrowHeading('Lembar Cepat', '20 Pintasan Keyboard Resmi Indopanet', 13);
  KEYBOARD_SHORTCUT_GROUPS.forEach((grp) => {
    drawTable(
      {
        title: grp.titleId,
        headers: ['Tombol', 'Fungsi di Kanvas Indopanet'],
        rows: grp.items.map((it) => [it.keyId, it.descId]),
        colWidths: [36, CW - 36],
      },
      8.1
    );
  });

  // QC Checklist
  newPage();
  registerToc(1, 'QC PDAM', 'Checklist QC 25 Poin Model SPAM/PDAM');
  drawEyebrowHeading('Standar Kualitas', 'Checklist QC 25 Poin Sebelum Penyerahan Model', 13);
  drawTable(PDF_QC_CHECKLIST, 7.6);

  // Error Codes
  newPage();
  registerToc(1, 'ERROR .RPT', 'Referensi Kode Error & Peringatan EPANET 2.2');
  drawEyebrowHeading('Diagnostik Cepat', 'Daftar Kode Error & Warning Resmi EPANET 2.2', 13);
  drawTable(PDF_ERROR_CODES, 7.7);

  // Glossary A-Z (splits cleanly over 2-3 pages)
  newPage();
  registerToc(1, 'GLOSARIUM', 'Glosarium A-Z Istilah Hidrolika & Indopanet');
  drawEyebrowHeading('Kamus Istilah', 'Glosarium A-Z Hidrolika, EPANET 2.2, GIS & Indopanet', 13);
  drawTable(
    {
      title: `Daftar Lengkap ${PDF_GLOSSARY.length} Istilah Kunci`,
      headers: ['Istilah', 'Bidang', 'Penjelasan Bahasa Mudah'],
      rows: PDF_GLOSSARY.map((g) => [g.term, g.category, g.definition]),
      colWidths: [44, 24, CW - 68],
    },
    7.6
  );

  // FAQ
  newPage();
  registerToc(1, 'FAQ', '20 Pertanyaan Umum Pemula (FAQ)');
  drawEyebrowHeading('Tanya Jawab', '20 Pertanyaan Paling Sering Ditanyakan Pemula', 13);
  PDF_FAQS.forEach((f, idx) => {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.3);
    const aLines = doc.splitTextToSize(pdfSafeText(f.answer), CW - 10);
    const fh = 9.5 + aLines.length * 3.8;
    ensureSpace(fh + 3);
    setFill(idx % 2 === 0 ? C.white : C.slate50);
    setDraw(C.slate200);
    doc.setLineWidth(0.2);
    doc.roundedRect(ML, y, CW, fh, 1.5, 1.5, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.6);
    setColor(C.teal);
    doc.text(pdfSafeText(`Q${String(idx + 1).padStart(2, '0')}. ${f.question}`), ML + 4, y + 5.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    setColor(C.slate700);
    doc.text(aLines, ML + 4, y + 10);
    y += fh + 2.5;
  });

  // Back Cover / Closing Note Page
  newPage();
  setPageLabel('Penutup');
  setFill(C.navy);
  doc.roundedRect(ML, 54, CW, 118, 4, 4, 'F');
  setFill(C.cyan);
  doc.rect(ML, 54, CW, 2.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  setColor(C.cyan);
  doc.text('TERIMA KASIH TELAH MEMBACA', PW / 2, 78, { align: 'center' });
  doc.setFontSize(22);
  setColor(C.white);
  doc.text('Selamat Memodelkan', PW / 2, 93, { align: 'center' });
  doc.text('Jaringan Air Minum Indonesia', PW / 2, 103, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  setColor([203, 229, 238]);
  const endLines = doc.splitTextToSize(
    pdfSafeText(
      'Terima kasih sudah membaca sampai halaman terakhir. Cara paling cepat untuk lancar memakai Indopanet memang satu: buka petanya, muat satu demo, coba ubah diameter atau elevasinya, lalu tekan F5 dan lihat apa yang berubah. Kalau ketemu bug atau ada ide fitur yang bikin kerja lapangan lebih enak, kabari lewat tombol Lapor & Saran di toolbar atas.'
    ),
    CW - 32
  );
  doc.text(endLines, PW / 2, 120, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  setColor(C.cyan);
  doc.text('indopanet@gmail.com  ·  MIT Open Source  ·  Copyright (c) ZeecDev', PW / 2, 154, { align: 'center' });

  /* =========================================================================
     PASS 2: FILL DYNAMIC TABLE OF CONTENTS ON PAGES 2-4
     ========================================================================= */
  onProgress?.(90, 'Menyusun nomor halaman daftar isi...');
  let tocPageIdx = 0;
  let tocY = 36;
  const drawTocHeader = (pageNo: number, cont: boolean) => {
    doc.setPage(pageNo);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    setColor(C.teal);
    doc.text(pdfSafeText('HELP.INDOPANET  ·  DAFTAR ISI LENGKAP'), ML, 23);
    doc.setFontSize(16);
    setColor(C.slate900);
    doc.text(pdfSafeText(cont ? 'Daftar Isi (Lanjutan)' : 'Daftar Isi'), ML, 31);
    setFill(C.teal);
    doc.rect(ML, 33.5, 28, 1, 'F');
    tocY = 40;
  };
  drawTocHeader(TOC_PAGE_START, false);

  tocEntries.forEach((entry) => {
    const rowH = entry.level === 0 ? 6.4 : 4.7;
    if (tocY + rowH > 276 && tocPageIdx < TOC_PAGES_COUNT - 1) {
      tocPageIdx++;
      drawTocHeader(TOC_PAGE_START + tocPageIdx, true);
    }
    if (tocY + rowH > 276) return;

    if (entry.level === 0) {
      setFill(C.softTealBg);
      doc.rect(ML, tocY - 3.6, CW, 5.6, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      setColor(C.deepTeal);
      doc.text(pdfSafeText(`${entry.code} — ${entry.title}`), ML + 2, tocY + 0.4);
      doc.text(String(entry.page), PW - MR - 2, tocY + 0.4, { align: 'right' });
    } else {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.6);
      setColor(C.slate500);
      doc.text(pdfSafeText(entry.code), ML + 4, tocY);
      setColor(C.slate700);
      const tShort = pdfSafeText(entry.title).slice(0, 74);
      doc.text(tShort, ML + 28, tocY);
      doc.setFont('helvetica', 'bold');
      setColor(C.teal);
      doc.text(String(entry.page), PW - MR - 2, tocY, { align: 'right' });
      setDraw(C.slate100);
      doc.setLineWidth(0.15);
      doc.line(ML + 4, tocY + 1.2, PW - MR - 2, tocY + 1.2);
    }
    tocY += rowH;
  });

  /* =========================================================================
     PASS 3: RUNNING HEADERS & FOOTERS WITH EXACT "Halaman X dari Y"
     ========================================================================= */
  const totalPages = doc.getNumberOfPages();
  for (let p = 2; p <= totalPages; p++) {
    doc.setPage(p);
    // Header
    setDraw(C.slate200);
    doc.setLineWidth(0.25);
    doc.line(ML, 14, PW - MR, 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    setColor(C.slate500);
    doc.text(
      pdfSafeText(
        p <= TOC_PAGE_START + TOC_PAGES_COUNT - 1
          ? 'Daftar Isi Lengkap'
          : (pageLabels.get(p) || 'Buku Panduan Lengkap Indopanet').slice(0, 68)
      ),
      ML,
      11.5
    );
    doc.setFont('helvetica', 'bold');
    setColor(C.teal);
    doc.text('INDOPANET', PW - MR, 11.5, { align: 'right' });

    // Footer
    setDraw(C.slate200);
    doc.setLineWidth(0.25);
    doc.line(ML, 283, PW - MR, 283);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    setColor(C.slate500);
    doc.text(pdfSafeText('help.indopanet  ·  Buku Panduan Lengkap Indopanet  ·  (c) ZeecDev'), ML, 288);
    doc.setFont('helvetica', 'bold');
    setColor(C.slate700);
    doc.text(pdfSafeText(`Halaman ${p} dari ${totalPages}`), PW - MR, 288, { align: 'right' });
  }

  onProgress?.(96, 'Menyimpan berkas PDF...');
  const arrayBuffer = doc.output('arraybuffer');
  const byteSize = arrayBuffer.byteLength;

  if (!skipDownload && typeof document !== 'undefined') {
    const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
    downloadBlobFile(PDF_OUTPUT_FILENAME, blob);
  }

  onProgress?.(100, 'Selesai!');
  return {
    pageCount: totalPages,
    byteSize,
    filename: PDF_OUTPUT_FILENAME,
    tocCount: tocEntries.length,
  };
}
