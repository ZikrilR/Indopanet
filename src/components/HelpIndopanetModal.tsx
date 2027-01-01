import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Compass,
  Cpu,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FolderTree,
  Layers,
  Lightbulb,
  ListTree,
  Loader2,
  MapPin,
  Mountain,
  Search,
  Sliders,
  Table2,
  Wrench,
  X,
  ZoomIn,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { IndopanetLogo } from './IndopanetLogo';
import { AnnotatedScreenshot } from './AnnotatedScreenshot';
import { resolveSlideAnnotationSpec } from '../data/helpAnnotations';
import { filterHelpModules, HELP_INDOPANET_MODULES } from '../data/helpIndopanetDocs';
import {
  HelpCarouselSlide,
  HelpIconKey,
  HelpInputStatus,
  HelpModuleDoc,
  HelpScreenshotCarouselSpec,
} from '../data/helpIndopanetTypes';
import { getTranslations } from '../i18n/translations';
import { generateIndopanetHelpPdf } from '../services/helpPdfGenerator';

type HelpChrome = ReturnType<typeof getTranslations>['helpChrome'];

export interface HelpIndopanetModalProps {
  isOpen: boolean;
  lang: 'id' | 'en';
  isDesktopRuntime: boolean;
  onClose: () => void;
}

const MODULE_ICONS: Record<HelpIconKey, React.ReactNode> = {
  toc: <ListTree className="w-4 h-4 shrink-0" />,
  compass: <Compass className="w-4 h-4 shrink-0" />,
  mapPin: <MapPin className="w-4 h-4 shrink-0" />,
  sliders: <Sliders className="w-4 h-4 shrink-0" />,
  mountain: <Mountain className="w-4 h-4 shrink-0" />,
  wrench: <Wrench className="w-4 h-4 shrink-0" />,
  cpu: <Cpu className="w-4 h-4 shrink-0" />,
  layers: <Layers className="w-4 h-4 shrink-0" />,
  table: <Table2 className="w-4 h-4 shrink-0" />,
  folderTree: <FolderTree className="w-4 h-4 shrink-0" />,
  fileSpreadsheet: <FileSpreadsheet className="w-4 h-4 shrink-0" />,
  bot: <Bot className="w-4 h-4 shrink-0" />,
};

function statusTextTone(status: HelpInputStatus): string {
  if (status === 'Wajib diisi') {
    return 'text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70 bg-rose-50/70 dark:bg-rose-950/30';
  }
  if (status === 'Tombol Aksi') {
    return 'text-[#0B6E8C] dark:text-cyan-300 border-cyan-200 dark:border-cyan-800/70 bg-cyan-50/60 dark:bg-cyan-950/30';
  }
  if (status === 'Otomatis / Baca Saja') {
    return 'text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70 bg-emerald-50/60 dark:bg-emerald-950/30';
  }
  return 'text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50';
}

function formatInputStatusLabel(status: HelpInputStatus, lang: 'id' | 'en'): string {
  if (lang !== 'en') return status;
  if (status === 'Wajib diisi') return 'Required';
  if (status === 'Opsional') return 'Optional';
  if (status === 'Tombol Aksi') return 'Action Button';
  if (status === 'Otomatis / Baca Saja') return 'Auto / Read-Only';
  return status;
}

/* =========================================================================
   INTERACTIVE SCREENSHOT CAROUSEL COMPONENT
   Groups >3 visual steps with step selector, Prev/Next, Zoom Lightbox,
   on-image red annotation markers, and synchronized numbered legend.
   ========================================================================= */
const HelpScreenshotCarousel: React.FC<{
  carousel: HelpScreenshotCarouselSpec;
  chrome: HelpChrome;
  lang: 'id' | 'en';
  onZoom: (slide: HelpCarouselSlide, index: number) => void;
}> = ({ carousel, chrome, lang, onZoom }) => {
  const [slideIdx, setSlideIdx] = useState(0);
  const [showMarkers, setShowMarkers] = useState(true);
  const thumbRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    setSlideIdx(0);
  }, [carousel.title]);

  const total = carousel.slides.length;
  const safeIdx = Math.min(slideIdx, Math.max(0, total - 1));
  const current = carousel.slides[safeIdx];

  useEffect(() => {
    const activeThumb = thumbRefs.current[safeIdx];
    if (activeThumb && typeof activeThumb.scrollIntoView === 'function') {
      activeThumb.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [safeIdx]);

  if (!current) return null;

  const prev = () => setSlideIdx((i) => (i - 1 + total) % total);
  const next = () => setSlideIdx((i) => (i + 1) % total);
  const spec = resolveSlideAnnotationSpec(current);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      prev();
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      next();
    }
  };

  return (
    <div
      data-testid="help-screenshot-carousel"
      tabIndex={-1}
      onKeyDown={handleKeyDown}
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1422] overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400"
    >
      {/* Top Control Bar */}
      <div className="px-3 sm:px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-[#F4F7FB] dark:bg-[#08101C] flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="font-mono text-[10.5px] font-semibold text-[#0B6E8C] dark:text-cyan-400 tracking-wide truncate">
            {carousel.markerLabel}
          </div>
          <div className="text-xs sm:text-[13px] font-semibold text-slate-900 dark:text-slate-100 truncate">
            {carousel.title}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 max-w-full shrink-0">
          <span
            data-testid="carousel-slide-counter"
            className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-mono tabular-nums text-slate-700 dark:text-slate-200"
          >
            {safeIdx + 1} / {total}
          </span>
          <button
            type="button"
            data-testid="carousel-prev-btn"
            onClick={prev}
            aria-label={chrome.prevSlideAria}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C]"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            data-testid="carousel-next-btn"
            onClick={next}
            aria-label={chrome.nextSlideAria}
            className="p-1.5 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C]"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowMarkers((v) => !v)}
            title={showMarkers ? chrome.hideMarkers : chrome.showMarkers}
            className="flex items-center gap-1 px-2 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {showMarkers ? <Eye className="w-3.5 h-3.5 text-[#DC2626]" /> : <EyeOff className="w-3.5 h-3.5 text-slate-400" />}
            <span className="hidden sm:inline">{showMarkers ? chrome.hideMarkers : chrome.showMarkers}</span>
          </button>
          <button
            type="button"
            data-testid="carousel-zoom-btn"
            onClick={() => onZoom(current, safeIdx)}
            aria-label={chrome.zoomSlideAria}
            className="flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-md bg-[#0B6E8C] hover:bg-[#095C75] dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 text-[11px] font-semibold transition-colors"
          >
            <ZoomIn className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">{chrome.zoomSlideAria}</span>
            <span className="lg:hidden">{lang === 'en' ? 'Zoom' : 'Perbesar'}</span>
          </button>
        </div>
      </div>

      {/* Screen Area Sub-bar */}
      <div className="px-3 sm:px-4 py-1.5 border-b border-slate-200/80 dark:border-slate-800/80 bg-white dark:bg-[#0D1422] flex items-center justify-between gap-2 text-[11px]">
        <div className="min-w-0 truncate">
          <span className="font-mono font-semibold text-[#0B6E8C] dark:text-cyan-400 mr-1.5">
            {current.stepBadge}
          </span>
          <span className="text-slate-700 dark:text-slate-200 font-medium">
            {current.screenArea}
          </span>
        </div>
        <span className="hidden sm:inline text-[10.5px] font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
          {spec.naturalWidth}×{spec.naturalHeight} px
        </span>
      </div>

      {/* Main Annotated Screenshot Stage */}
      <div className="w-full bg-slate-950/95">
        <div className="max-w-4xl mx-auto">
          <AnnotatedScreenshot
            slideId={spec.slideId}
            src={spec.src}
            alt={spec.alt}
            naturalWidth={spec.naturalWidth}
            naturalHeight={spec.naturalHeight}
            callouts={spec.callouts}
            showMarkers={showMarkers}
            compactMarkers
            stepBadge={current.stepBadge}
            caption={current.caption}
            showLegend
            previewFallbackTitle={lang === 'en' ? 'Image preview' : 'Pratinjau gambar'}
            onImageClick={() => onZoom(current, safeIdx)}
          />
        </div>
      </div>

      {/* Scrollable 10-Thumbnail Strip for Instant Jump */}
      <div
        data-testid="carousel-thumb-strip"
        className="px-3 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-[#EEF3F8] dark:bg-[#070D17] overflow-x-auto"
      >
        <div className="flex items-stretch gap-2 min-w-max">
          {carousel.slides.map((sl, idx) => {
            const active = idx === safeIdx;
            return (
              <button
                key={sl.id}
                ref={(el) => {
                  thumbRefs.current[idx] = el;
                }}
                type="button"
                data-testid={`carousel-thumb-${idx + 1}`}
                onClick={() => setSlideIdx(idx)}
                aria-label={`${sl.stepBadge}: ${sl.screenArea}`}
                aria-current={active ? 'true' : undefined}
                className={`group relative w-28 sm:w-32 shrink-0 rounded-md overflow-hidden border text-left transition-[border-color,transform,opacity] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400 ${
                  active
                    ? 'border-[#0B6E8C] dark:border-cyan-400 ring-1 ring-[#0B6E8C] dark:ring-cyan-400 bg-white dark:bg-[#0D1524] opacity-100'
                    : 'border-slate-200/90 dark:border-slate-800 bg-white/80 dark:bg-[#0D1524] opacity-75 hover:opacity-100 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-900">
                  <img
                    src={sl.src}
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover object-top"
                  />
                  <span
                    className={`absolute top-1 left-1 px-1.5 py-0.5 rounded text-[9.5px] font-mono tabular-nums font-bold leading-none ${
                      active
                        ? 'bg-[#0B6E8C] dark:bg-cyan-400 text-white dark:text-slate-950'
                        : 'bg-slate-950/75 text-white'
                    }`}
                  >
                    {idx + 1}
                  </span>
                </div>
                <div className="px-1.5 py-1 text-[10px] leading-tight text-slate-700 dark:text-slate-300 truncate">
                  {sl.screenArea}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* =========================================================================
   MAIN HELP.INDOPANET DOCUMENTATION MODAL
   ========================================================================= */
export const HelpIndopanetModal: React.FC<HelpIndopanetModalProps> = ({
  isOpen,
  lang,
  isDesktopRuntime,
  onClose,
}) => {
  const hc = useMemo(() => getTranslations(lang).helpChrome, [lang]);
  const [selectedId, setSelectedId] = useState<'toc' | string>('toc');
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [lightboxSlide, setLightboxSlide] = useState<HelpCarouselSlide | null>(null);
  const [lightboxShowMarkers, setLightboxShowMarkers] = useState(true);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfPercent, setPdfPercent] = useState(0);
  const [pdfNotice, setPdfNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const contentScrollRef = useRef<HTMLDivElement | null>(null);

  const handleDownloadPdf = async () => {
    if (pdfBusy) return;
    setPdfBusy(true);
    setPdfPercent(0);
    setPdfNotice(null);
    try {
      await generateIndopanetHelpPdf({
        onProgress: (pct) => setPdfPercent(pct),
      });
      setPdfNotice({ kind: 'ok', text: hc.pdfReadyToast });
      window.setTimeout(() => setPdfNotice(null), 5000);
    } catch {
      setPdfNotice({ kind: 'err', text: hc.pdfErrorToast });
      window.setTimeout(() => setPdfNotice(null), 5000);
    } finally {
      setPdfBusy(false);
      setPdfPercent(0);
    }
  };

  const filteredModules = useMemo(() => filterHelpModules(searchQuery), [searchQuery]);

  const activeModule: HelpModuleDoc | null = useMemo(() => {
    if (selectedId === 'toc') return null;
    return (
      filteredModules.find((m) => m.id === selectedId) ||
      HELP_INDOPANET_MODULES.find((m) => m.id === selectedId) ||
      null
    );
  }, [selectedId, filteredModules]);

  const activeIndex = activeModule
    ? HELP_INDOPANET_MODULES.findIndex((m) => m.id === activeModule.id)
    : -1;
  const prevModule = activeIndex > 0 ? HELP_INDOPANET_MODULES[activeIndex - 1] : null;
  const nextModule =
    activeIndex >= 0 && activeIndex < HELP_INDOPANET_MODULES.length - 1
      ? HELP_INDOPANET_MODULES[activeIndex + 1]
      : HELP_INDOPANET_MODULES[0];

  const lightboxSlides = activeModule?.carousel.slides ?? [];
  const lightboxIndex = lightboxSlide
    ? lightboxSlides.findIndex((s) => s.id === lightboxSlide.id)
    : -1;
  const lightboxTotal = lightboxSlides.length;

  const goLightboxPrev = () => {
    if (lightboxIndex < 0 || lightboxTotal <= 1) return;
    const prevIdx = (lightboxIndex - 1 + lightboxTotal) % lightboxTotal;
    setLightboxSlide(lightboxSlides[prevIdx]);
  };

  const goLightboxNext = () => {
    if (lightboxIndex < 0 || lightboxTotal <= 1) return;
    const nextIdx = (lightboxIndex + 1) % lightboxTotal;
    setLightboxSlide(lightboxSlides[nextIdx]);
  };

  const handleSelectView = (targetId: 'toc' | string) => {
    setSelectedId(targetId);
    setLightboxSlide(null);
    setMobileNavOpen(false);
    if (contentScrollRef.current) {
      contentScrollRef.current.scrollTop = 0;
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxSlide) {
          setLightboxSlide(null);
        } else {
          onClose();
        }
        return;
      }
      if (lightboxSlide && lightboxTotal > 1) {
        if (e.key === 'ArrowLeft') {
          e.preventDefault();
          const prevIdx = (lightboxIndex - 1 + lightboxTotal) % lightboxTotal;
          setLightboxSlide(lightboxSlides[prevIdx]);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          const nextIdx = (lightboxIndex + 1) % lightboxTotal;
          setLightboxSlide(lightboxSlides[nextIdx]);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, lightboxSlide, lightboxIndex, lightboxTotal, lightboxSlides, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={hc.ariaLabel}
      data-testid="help-indopanet-modal"
      className="ipn-modal-backdrop-enter fixed inset-0 z-[940] bg-slate-950/75 flex items-center justify-center p-2 sm:p-4"
    >
      <div className="ipn-modal-enter w-full max-w-6xl h-[92dvh] bg-white dark:bg-[#090E17] border border-slate-200 dark:border-slate-800 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] flex flex-col overflow-hidden">
        {/* Header Bar */}
        <div className="px-3.5 sm:px-5 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-[#0D1422] flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center shrink-0">
              <IndopanetLogo className="w-5 h-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="font-display text-sm sm:text-base font-bold text-slate-950 dark:text-slate-50 tracking-tight truncate">
                  {hc.title}
                </h2>
                <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                  · 11 {hc.moduleBadgePlural} · {isDesktopRuntime ? hc.pwaMode : hc.webMode}
                </span>
              </div>
              <p className="text-[11px] sm:text-[11.5px] text-slate-600 dark:text-slate-400 truncate">
                {hc.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 ml-auto">
            <button
              type="button"
              data-testid="help-download-pdf-btn"
              onClick={handleDownloadPdf}
              disabled={pdfBusy}
              className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-md text-xs font-semibold border transition-colors ${
                pdfBusy
                  ? 'bg-[#0B6E8C]/15 dark:bg-cyan-500/15 border-[#0B6E8C]/30 dark:border-cyan-400/30 text-[#0B6E8C] dark:text-cyan-300 cursor-wait'
                  : 'bg-[#0B6E8C] dark:bg-cyan-500 text-white dark:text-slate-950 border-transparent hover:bg-[#0c637a] dark:hover:bg-cyan-400'
              }`}
            >
              {pdfBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Download className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="hidden sm:inline">
                {pdfBusy ? `${hc.downloadingPdf} ${pdfPercent}%` : hc.downloadPdfBtn}
              </span>
              <span className="sm:hidden">
                {pdfBusy ? `${pdfPercent}%` : 'PDF'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectView('toc')}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                selectedId === 'toc'
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 border-transparent font-semibold'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <ListTree className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{hc.tocButton}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={hc.closeAria}
              className="p-1.5 rounded-md text-slate-500 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        {pdfNotice && (
          <div
            role="status"
            data-testid="help-pdf-notice"
            className={`px-4 py-2 text-xs font-medium border-b shrink-0 ${
              pdfNotice.kind === 'ok'
                ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-200 dark:border-emerald-800'
                : 'bg-rose-50 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-rose-200 dark:border-rose-800'
            }`}
          >
            {pdfNotice.text}
          </div>
        )}

        {/* Body Layout: Searchable Navigation Sidebar + Reading Canvas */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
          {/* Mobile & Tablet Portrait Module Drawer Toggle Strip */}
          <div className="lg:hidden px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-[#0B111D] flex items-center justify-between gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((v) => !v)}
              aria-expanded={mobileNavOpen}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 shrink-0"
            >
              <ListTree className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
              <span>{hc.toggleModulesLabel}</span>
            </button>
            <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300 truncate min-w-0">
              {activeModule
                ? `${String(activeModule.moduleNumber).padStart(2, '0')} · ${activeModule.title}`
                : hc.tocItem}
            </span>
          </div>

          {/* Left Navigation Rail */}
          <aside
            className={`${
              mobileNavOpen ? 'flex max-h-60 border-b' : 'hidden'
            } lg:flex lg:w-72 lg:max-h-none lg:border-b-0 lg:border-r shrink-0 border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0B111D] p-3 flex-col gap-2.5 overflow-y-auto`}
          >
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                data-testid="help-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={hc.searchPlaceholder}
                className="w-full pl-8 pr-7 py-1.5 text-xs bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#0B6E8C] dark:focus:ring-cyan-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label={hc.clearSearchAria}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            <nav aria-label={hc.navAria} className="space-y-1">
              <button
                type="button"
                data-testid="help-nav-toc"
                onClick={() => handleSelectView('toc')}
                className={`w-full text-left px-2.5 py-2 rounded-md text-xs flex items-center gap-2 transition-colors ${
                  selectedId === 'toc'
                    ? 'bg-[#0B6E8C] dark:bg-cyan-500 text-white dark:text-slate-950 font-semibold'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/80'
                }`}
              >
                <ListTree className="w-4 h-4 shrink-0" />
                <span className="truncate">{hc.tocItem}</span>
              </button>

              {filteredModules.length === 0 ? (
                <div className="px-2.5 py-3 text-[11.5px] text-slate-500 dark:text-slate-400 border border-dashed border-slate-300 dark:border-slate-700 rounded-md">
                  {hc.noResults} “{searchQuery}”.
                </div>
              ) : (
                filteredModules.map((mod) => {
                  const active = activeModule?.id === mod.id;
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      data-testid={`help-nav-${mod.id}`}
                      onClick={() => handleSelectView(mod.id)}
                      className={`w-full text-left px-2.5 py-2 rounded-md text-xs flex items-start gap-2 transition-colors ${
                        active
                          ? 'bg-[#0B6E8C] dark:bg-cyan-500 text-white dark:text-slate-950 font-semibold'
                          : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <span className="mt-0.5">{MODULE_ICONS[mod.icon]}</span>
                      <div className="min-w-0 flex-1">
                        <div className="leading-snug">
                          <span className="font-mono text-[10.5px] opacity-80 mr-1 tabular-nums">
                            {String(mod.moduleNumber).padStart(2, '0')}
                          </span>
                          <span>{mod.title}</span>
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </nav>
          </aside>

          {/* Main Documentation Reading Pane */}
          <div ref={contentScrollRef} className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6">
            {!activeModule ? (
              /* =======================================================
                 VIEW A: DAFTAR ISI & PETA FITUR LENGKAP (11 MODUL)
                 ======================================================= */
              <div data-testid="help-toc-view" className="max-w-4xl mx-auto space-y-6 text-xs">
                <div className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-[11px] font-mono font-semibold text-[#0B6E8C] dark:text-cyan-400 uppercase tracking-wider">
                    {hc.tocEyebrow}
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-slate-950 dark:text-white tracking-tight">
                    {hc.tocHeading}
                  </h3>
                  <p className="text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
                    {hc.tocIntro}
                  </p>
                </div>

                {searchQuery.trim() && (
                  <div className="px-3.5 py-2.5 rounded-lg border border-cyan-200 dark:border-cyan-800/70 bg-cyan-50/50 dark:bg-cyan-950/20 text-slate-700 dark:text-slate-200">
                    {hc.showingCountPrefix}{' '}
                    <strong className="font-mono tabular-nums">{filteredModules.length}</strong>{' '}
                    {hc.showingCountSuffix} <strong className="font-mono">“{searchQuery}”</strong>.
                  </div>
                )}

                <div className="grid grid-cols-1 gap-3.5">
                  {filteredModules.map((mod) => {
                    const totalFields = mod.controlGroups.reduce(
                      (sum, grp) => sum + grp.items.length,
                      0
                    );
                    return (
                      <div
                        key={mod.id}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1422] p-4 hover:border-[#0B6E8C]/60 dark:hover:border-cyan-500/60 transition-colors"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-slate-800/80">
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <div className="flex items-center gap-2 text-[#0B6E8C] dark:text-cyan-400 font-mono text-[11px] font-semibold min-w-0">
                              <span className="shrink-0">{MODULE_ICONS[mod.icon]}</span>
                              <span className="shrink-0 whitespace-nowrap tabular-nums">
                                {hc.moduleBadge} {String(mod.moduleNumber).padStart(2, '0')}
                              </span>
                              <span className="text-slate-400 dark:text-slate-500 shrink-0">·</span>
                              <span className="text-slate-500 dark:text-slate-400 truncate min-w-0">
                                {mod.menuPath}
                              </span>
                            </div>
                            <h4 className="font-display text-sm sm:text-[15px] font-bold text-slate-950 dark:text-white">
                              {mod.title}
                            </h4>
                          </div>

                          <button
                            type="button"
                            data-testid={`toc-open-${mod.id}`}
                            onClick={() => handleSelectView(mod.id)}
                            className="px-3 py-1.5 rounded-md bg-[#0B6E8C] hover:bg-[#0B5E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-semibold text-xs flex items-center gap-1 shrink-0 transition-colors"
                          >
                            <span>{hc.openGuide}</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <p className="mt-2.5 text-[12.5px] leading-relaxed text-slate-600 dark:text-slate-300">
                          {mod.shortHook}
                        </p>

                        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11.5px] text-slate-700 dark:text-slate-300">
                          {mod.tocSubItems.map((sub) => (
                            <div key={sub} className="flex items-start gap-1.5">
                              <span className="text-[#0B6E8C] dark:text-cyan-400 font-mono mt-0.5">›</span>
                              <span className="leading-snug">{sub}</span>
                            </div>
                          ))}
                        </div>

                        <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex flex-wrap items-center gap-2 sm:gap-3 text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          <span>{mod.steps.length} {hc.stepsCount}</span>
                          <span>·</span>
                          <span>{mod.carousel.slides.length} {hc.slidesCount}</span>
                          <span>·</span>
                          <span>{totalFields} {hc.entriesCount}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* =======================================================
                 VIEW B: DOKUMENTASI 4 BAGIAN WAJIB PER MODUL
                 ======================================================= */
              <article
                data-testid={`help-module-${activeModule.id}`}
                className="max-w-4xl mx-auto space-y-8 text-xs"
              >
                {/* Header Modul */}
                <header className="pb-4 border-b border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-[#0B6E8C] dark:text-cyan-400 font-semibold">
                    {MODULE_ICONS[activeModule.icon]}
                    <span className="tabular-nums">
                      {hc.moduleBadge} {String(activeModule.moduleNumber).padStart(2, '0')} / 11
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-600 dark:text-slate-400">
                      {hc.menuPathLabel} {activeModule.menuPath}
                    </span>
                  </div>
                  <h3 className="font-display text-lg sm:text-xl font-bold text-slate-950 dark:text-white tracking-tight">
                    {activeModule.title}
                  </h3>
                  <p className="text-[13px] leading-relaxed text-slate-700 dark:text-slate-300">
                    {activeModule.shortHook}
                  </p>
                </header>

                {/* BAGIAN 1: FUNGSI NYATA FITUR */}
                <section className="space-y-3" data-testid="module-part-1">
                  <h4 className="font-display text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-100">
                    {hc.part1Title}
                  </h4>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1422] space-y-1">
                      <div className="text-[11px] font-semibold text-[#0B6E8C] dark:text-cyan-400">
                        {hc.whenToOpen}
                      </div>
                      <p className="leading-relaxed text-slate-700 dark:text-slate-300">
                        {activeModule.realFunction.whenToOpen}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1422] space-y-1">
                      <div className="text-[11px] font-semibold text-[#0B6E8C] dark:text-cyan-400">
                        {hc.problemSolved}
                      </div>
                      <p className="leading-relaxed text-slate-700 dark:text-slate-300">
                        {activeModule.realFunction.problemSolved}
                      </p>
                    </div>
                    <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1422] space-y-1">
                      <div className="text-[11px] font-semibold text-[#0B6E8C] dark:text-cyan-400">
                        {hc.finalResult}
                      </div>
                      <p className="leading-relaxed text-slate-700 dark:text-slate-300">
                        {activeModule.realFunction.finalResult}
                      </p>
                    </div>
                  </div>
                </section>

                {/* BAGIAN 2: LANGKAH PEMAKAIAN (STEP-BY-STEP + CAROUSEL VISUAL BERANOTASI) */}
                <section className="space-y-4" data-testid="module-part-2">
                  <h4 className="font-display text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-100">
                    {hc.part2Title}
                  </h4>

                  <ol className="space-y-2.5">
                    {activeModule.steps.map((st) => (
                      <li
                        key={st.stepNumber}
                        className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1422] flex items-start gap-3"
                      >
                        <span className="w-6 h-6 rounded-md bg-[#0B6E8C] dark:bg-cyan-500 text-white dark:text-slate-950 font-mono font-bold text-xs flex items-center justify-center shrink-0 tabular-nums mt-0.5">
                          {st.stepNumber}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="font-semibold text-[13px] text-slate-900 dark:text-slate-100">
                            {st.title}
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[12px] leading-relaxed">
                            <div className="p-2 rounded bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-800/80 text-slate-700 dark:text-slate-300">
                              <span className="font-semibold text-slate-900 dark:text-slate-100 block text-[11px] mb-0.5">
                                {hc.clickActionLabel}
                              </span>
                              {st.exactClickAction}
                            </div>
                            <div className="p-2 rounded bg-cyan-50/40 dark:bg-cyan-950/20 border border-cyan-100 dark:border-cyan-900/40 text-slate-700 dark:text-slate-300">
                              <span className="font-semibold text-[#0B6E8C] dark:text-cyan-400 block text-[11px] mb-0.5">
                                {hc.systemResponseLabel}
                              </span>
                              {st.systemResponse}
                            </div>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>

                  <HelpScreenshotCarousel
                    carousel={activeModule.carousel}
                    chrome={hc}
                    lang={lang}
                    onZoom={(slide) => {
                      setLightboxShowMarkers(true);
                      setLightboxSlide(slide);
                    }}
                  />
                </section>

                {/* BAGIAN 3: BEDAH TUNTAS SEMUA INPUTAN, PILIHAN & TOMBOL */}
                <section className="space-y-4" data-testid="module-part-3">
                  <div>
                    <h4 className="font-display text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-100">
                      {hc.part3Title}
                    </h4>
                    <p className="text-[12px] text-slate-600 dark:text-slate-400 mt-0.5">
                      {hc.part3Subtitle}
                    </p>
                  </div>

                  {activeModule.controlGroups.map((group) => (
                    <div
                      key={group.groupTitle}
                      className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden bg-white dark:bg-[#0D1422]"
                    >
                      <div className="px-3.5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex items-center justify-between gap-2">
                        <span className="font-semibold text-xs text-slate-900 dark:text-slate-100">
                          {group.groupTitle}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {group.items.length} {hc.entriesSuffix}
                        </span>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 bg-slate-50/50 dark:bg-slate-950/30">
                              <th className="py-2 px-3 font-semibold min-w-[160px]">
                                {hc.colName}
                              </th>
                              <th className="py-2 px-3 font-semibold min-w-[110px]">
                                {hc.colTypeStatus}
                              </th>
                              <th className="py-2 px-3 font-semibold min-w-[260px]">
                                {hc.colExampleEffect}
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                            {group.items.map((item) => (
                              <tr
                                key={item.name}
                                className="align-top hover:bg-slate-50/70 dark:hover:bg-slate-900/40"
                              >
                                <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-slate-100">
                                  {item.name}
                                </td>
                                <td className="py-2.5 px-3 space-y-1.5">
                                  <div className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                                    {item.inputType}
                                  </div>
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded border text-[10.5px] font-medium whitespace-nowrap ${statusTextTone(
                                      item.status
                                    )}`}
                                  >
                                    {formatInputStatusLabel(item.status, lang)}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 leading-relaxed space-y-2">
                                  <div>
                                    <span className="font-semibold text-[#0B6E8C] dark:text-cyan-400 text-[11px]">
                                      {hc.realExampleLabel}{' '}
                                    </span>
                                    <span>{item.realisticExample}</span>
                                  </div>
                                  <div>
                                    <span className="font-semibold text-slate-900 dark:text-slate-100 text-[11px]">
                                      {hc.systemEffectLabel}{' '}
                                    </span>
                                    <span>{item.effectIfChangedOrEmpty}</span>
                                  </div>

                                  {item.optionsComparison && item.optionsComparison.length > 0 && (
                                    <div className="pt-1.5 mt-1 border-t border-slate-100 dark:border-slate-800/80 space-y-1.5">
                                      <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                                        {hc.optionsCompareLabel}
                                      </div>
                                      <div className="grid grid-cols-1 gap-1.5">
                                        {item.optionsComparison.map((opt) => (
                                          <div
                                            key={opt.optionName}
                                            className="p-2 rounded border border-slate-200/80 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 text-[11.5px] space-y-0.5"
                                          >
                                            <div className="font-semibold text-[#0B6E8C] dark:text-cyan-400">
                                              {opt.optionName}
                                            </div>
                                            <div className="text-slate-700 dark:text-slate-300">
                                              <strong className="font-medium text-slate-900 dark:text-slate-200">
                                                {hc.meaningBehaviorLabel}
                                              </strong>{' '}
                                              {opt.meaningAndBehavior}
                                            </div>
                                            <div className="text-slate-600 dark:text-slate-400">
                                              <strong className="font-medium text-slate-800 dark:text-slate-300">
                                                {hc.whenToChooseLabel}
                                              </strong>{' '}
                                              {opt.whenToChoose}
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </section>

                {/* BAGIAN 4: KESALAHAN UMUM PEMULA & SOLUSINYA (TROUBLESHOOTING) */}
                <section className="space-y-3" data-testid="module-part-4">
                  <h4 className="font-display text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
                    <span>{hc.part4Title}</span>
                  </h4>

                  <div className="space-y-2.5">
                    {activeModule.troubleshooting.map((issue) => (
                      <div
                        key={issue.mistake}
                        className="p-3.5 rounded-lg border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/35 dark:bg-rose-950/20 space-y-1.5"
                      >
                        <div className="font-semibold text-[13px] text-slate-950 dark:text-white">
                          {issue.mistake}
                        </div>
                        <p className="text-[12px] leading-relaxed text-slate-700 dark:text-slate-300">
                          <strong className="text-rose-700 dark:text-rose-300 font-semibold">
                            {hc.whyHappensLabel}{' '}
                          </strong>
                          {issue.whyItHappens}
                        </p>
                        <p className="text-[12px] leading-relaxed text-slate-800 dark:text-slate-200">
                          <strong className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            {hc.quickFixLabel}{' '}
                          </strong>
                          {issue.quickFix}
                        </p>
                      </div>
                    ))}
                  </div>

                  {activeModule.fieldTips && activeModule.fieldTips.length > 0 && (
                    <div className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#0D1422] space-y-2">
                      <div className="flex items-center gap-1.5 font-semibold text-[#0B6E8C] dark:text-cyan-400">
                        <Lightbulb className="w-4 h-4 shrink-0" />
                        <span>{hc.fieldTipsTitle}</span>
                      </div>
                      <ul className="space-y-1.5">
                        {activeModule.fieldTips.map((tip) => (
                          <li key={tip.title} className="leading-relaxed text-slate-700 dark:text-slate-300">
                            <strong className="text-slate-900 dark:text-slate-100">{tip.title}: </strong>
                            {tip.detail}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </section>

                {/* Bottom Module Navigation Bar */}
                <footer className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleSelectView(prevModule ? prevModule.id : 'toc')}
                    className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {prevModule
                        ? `${prevModule.moduleNumber}: ${prevModule.title}`
                        : hc.backToToc}
                    </span>
                  </button>

                  {nextModule && activeIndex < HELP_INDOPANET_MODULES.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => handleSelectView(nextModule.id)}
                      className="px-3 py-1.5 rounded-md bg-[#0B6E8C] hover:bg-[#0B5E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 text-xs font-semibold flex items-center gap-1.5 ml-auto"
                    >
                      <span className="truncate">
                        {nextModule.moduleNumber}: {nextModule.title}
                      </span>
                      <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleSelectView('toc')}
                      className="px-3 py-1.5 rounded-md bg-[#0B6E8C] hover:bg-[#0B5E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 text-xs font-semibold flex items-center gap-1.5 ml-auto"
                    >
                      <span>{hc.backToFullToc}</span>
                      <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  )}
                </footer>
              </article>
            )}
          </div>
        </div>
      </div>

      {/* Annotated Screenshot Zoom Lightbox */}
      {lightboxSlide && (
        <div
          role="dialog"
          aria-modal="true"
          data-testid="help-lightbox-dialog"
          onClick={() => setLightboxSlide(null)}
          className="ipn-modal-backdrop-enter fixed inset-0 z-[960] bg-slate-950/85 flex items-center justify-center p-2.5 sm:p-5"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="ipn-modal-enter max-w-5xl w-full bg-white dark:bg-[#0D1422] rounded-[8px] border border-slate-300 dark:border-slate-700 overflow-hidden shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] flex flex-col max-h-[92dvh]"
          >
            <div className="px-3.5 sm:px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="min-w-0 flex items-center gap-2">
                <span className="font-mono text-[11px] font-semibold text-[#0B6E8C] dark:text-cyan-400 shrink-0">
                  {lightboxSlide.stepBadge}
                </span>
                {lightboxIndex >= 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                    ({lightboxIndex + 1}/{lightboxTotal})
                  </span>
                )}
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                  {lightboxSlide.screenArea}
                </span>
              </div>
              <div className="flex items-center gap-1.5 shrink-0 ml-auto">
                {lightboxTotal > 1 && (
                  <div className="flex items-center gap-1 mr-1">
                    <button
                      type="button"
                      data-testid="lightbox-prev-btn"
                      onClick={goLightboxPrev}
                      aria-label={hc.prevSlideAria}
                      className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      data-testid="lightbox-next-btn"
                      onClick={goLightboxNext}
                      aria-label={hc.nextSlideAria}
                      className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxShowMarkers((v) => !v)}
                  className="flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  {lightboxShowMarkers ? (
                    <Eye className="w-3.5 h-3.5 text-rose-500" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>{lightboxShowMarkers ? hc.hideMarkers : hc.showMarkers}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxSlide(null)}
                  aria-label={hc.closeZoomAria}
                  className="p-1 text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="overflow-y-auto bg-slate-50 dark:bg-[#0A101B]">
              <div className="max-w-4xl mx-auto">
                {(() => {
                  const lbSpec = resolveSlideAnnotationSpec(lightboxSlide);
                  return (
                    <AnnotatedScreenshot
                      slideId={lbSpec.slideId}
                      src={lbSpec.src}
                      alt={lbSpec.alt}
                      naturalWidth={lbSpec.naturalWidth}
                      naturalHeight={lbSpec.naturalHeight}
                      callouts={lbSpec.callouts}
                      showMarkers={lightboxShowMarkers}
                      stepBadge={lightboxSlide.stepBadge}
                      caption={lightboxSlide.caption}
                      showLegend
                      previewFallbackTitle={lang === 'en' ? 'Image preview' : 'Pratinjau gambar'}
                    />
                  );
                })()}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
