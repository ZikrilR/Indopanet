import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  FileImage,
  FileText,
  Layers,
  Loader2,
  Maximize2,
  Printer,
  RotateCcw,
  SlidersHorizontal,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { HydraulicNetwork, TimestepResult } from '../engine/types';
import {
  createDefaultPrintConfig,
  formatScaleRatio,
  GeoBounds,
  getPaperDimensionsMm,
  MapPrintConfig,
  PrintBackgroundMode,
  PrintDpi,
  PrintGridMode,
  PrintOrientation,
  PrintPaperSize,
  PrintTitleBlockStyle,
} from '../engine/mapPrintLayout';
import {
  exportMapPrintPdf,
  exportMapPrintPng,
  MapPrintSymbology,
  renderMapPrintSheet,
} from '../services/mapPrintExporter';

const SAVED_KOP_DEFAULTS_KEY = 'indopanet_map_print_kop_v1';

type SavedKopDefaults = Pick<
  MapPrintConfig,
  | 'organization'
  | 'drawnBy'
  | 'checkedBy'
  | 'approvedBy'
  | 'docNumber'
  | 'revision'
  | 'notes'
  | 'paperSize'
  | 'orientation'
  | 'titleBlockStyle'
>;

function loadSavedKopDefaults(): Partial<SavedKopDefaults> {
  try {
    const raw = localStorage.getItem(SAVED_KOP_DEFAULTS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<SavedKopDefaults>) : {};
  } catch {
    return {};
  }
}

function saveKopDefaults(cfg: MapPrintConfig): void {
  try {
    const payload: SavedKopDefaults = {
      organization: cfg.organization,
      drawnBy: cfg.drawnBy,
      checkedBy: cfg.checkedBy,
      approvedBy: cfg.approvedBy,
      docNumber: cfg.docNumber,
      revision: cfg.revision,
      notes: cfg.notes,
      paperSize: cfg.paperSize,
      orientation: cfg.orientation,
      titleBlockStyle: cfg.titleBlockStyle,
    };
    localStorage.setItem(SAVED_KOP_DEFAULTS_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export interface MapPrintLayoutModalProps {
  isOpen: boolean;
  lang: 'id' | 'en';
  network: HydraulicNetwork;
  timestep: TimestepResult | null;
  symbology: MapPrintSymbology;
  viewportBounds?: GeoBounds | null;
  onClose: () => void;
  onToast?: (msg: string, tone?: 'info' | 'success' | 'error') => void;
}

type StudioTab = 'layout' | 'titleblock' | 'layers';

export const MapPrintLayoutModal: React.FC<MapPrintLayoutModalProps> = ({
  isOpen,
  lang,
  network,
  timestep,
  symbology,
  viewportBounds,
  onClose,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('layout');
  const [config, setConfig] = useState<MapPrintConfig>(() =>
    createDefaultPrintConfig(network, lang)
  );
  const [isRendering, setIsRendering] = useState(false);
  const [isExporting, setIsExporting] = useState<'png' | 'pdf' | null>(null);
  const [previewZoom, setPreviewZoom] = useState<number>(1);
  const [sheetMeta, setSheetMeta] = useState<{
    scaleDenominator: number;
    utmZoneLabel: string;
    paperWidthMm: number;
    paperHeightMm: number;
  }>({
    scaleDenominator: 0,
    utmZoneLabel: '',
    paperWidthMm: 420,
    paperHeightMm: 297,
  });
  const [renderError, setRenderError] = useState<string | null>(null);
  const [lastExportLabel, setLastExportLabel] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const renderSeqRef = useRef(0);

  // Initialize fresh config with saved organization/author defaults each time modal opens
  useEffect(() => {
    if (!isOpen) return;
    const base = createDefaultPrintConfig(network, lang);
    const saved = loadSavedKopDefaults();
    setConfig({
      ...base,
      ...saved,
      title: base.title,
      dateText: base.dateText,
      useCurrentTimestep: timestep !== null,
    });
    setPreviewZoom(1);
    setRenderError(null);
    setLastExportLabel(null);
  }, [isOpen, network.id, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  // Escape closes dialog
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isExporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isExporting, onClose]);

  const updateConfig = useCallback(<K extends keyof MapPrintConfig>(key: K, val: MapPrintConfig[K]) => {
    setConfig((prev) => {
      const next = { ...prev, [key]: val };
      saveKopDefaults(next);
      return next;
    });
  }, []);

  const symbologyKey = useMemo(() => JSON.stringify(symbology), [symbology]);
  const viewportKey = useMemo(
    () => (viewportBounds ? JSON.stringify(viewportBounds) : ''),
    [viewportBounds]
  );

  // Live debounced WYSIWYG canvas preview
  useEffect(() => {
    if (!isOpen || !canvasRef.current) return;
    const seq = ++renderSeqRef.current;
    setIsRendering(true);
    setRenderError(null);

    const timer = window.setTimeout(async () => {
      try {
        const res = await renderMapPrintSheet({
          network,
          timestep,
          config,
          symbology,
          lang,
          viewportBounds,
          targetCanvas: canvasRef.current!,
          previewMaxEdgePx: 1400,
        });
        if (renderSeqRef.current !== seq) return;
        setSheetMeta((prev) => {
          if (
            prev.scaleDenominator === res.scaleDenominator &&
            prev.utmZoneLabel === res.utmZoneLabel &&
            prev.paperWidthMm === res.paperWidthMm &&
            prev.paperHeightMm === res.paperHeightMm
          ) {
            return prev;
          }
          return {
            scaleDenominator: res.scaleDenominator,
            utmZoneLabel: res.utmZoneLabel,
            paperWidthMm: res.paperWidthMm,
            paperHeightMm: res.paperHeightMm,
          };
        });
      } catch (err) {
        if (renderSeqRef.current !== seq) return;
        setRenderError(
          err instanceof Error
            ? err.message
            : lang === 'id'
              ? 'Gagal merender pratinjau peta.'
              : 'Failed to render map preview.'
        );
      } finally {
        if (renderSeqRef.current === seq) {
          setIsRendering(false);
        }
      }
    }, 100);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, network, timestep, config, symbologyKey, lang, viewportKey]);

  const paperDims = useMemo(
    () => getPaperDimensionsMm(config.paperSize, config.orientation),
    [config.paperSize, config.orientation]
  );

  const handleExport = useCallback(
    async (format: 'png' | 'pdf') => {
      if (isExporting) return;
      setIsExporting(format);
      setRenderError(null);
      try {
        if (format === 'png') {
          const out = await exportMapPrintPng({
            network,
            timestep,
            config,
            symbology,
            lang,
            viewportBounds,
          });
          setLastExportLabel(out.filename);
          onToast?.(
            lang === 'id'
              ? `Layout peta PNG "${out.filename}" (${out.widthPx}×${out.heightPx} px) berhasil diunduh.`
              : `PNG map layout "${out.filename}" exported.`,
            'success'
          );
        } else {
          const out = await exportMapPrintPdf({
            network,
            timestep,
            config,
            symbology,
            lang,
            viewportBounds,
          });
          setLastExportLabel(out.filename);
          onToast?.(
            lang === 'id'
              ? `Layout peta PDF "${out.filename}" (${out.paperSize}) berhasil diunduh.`
              : `PDF map layout "${out.filename}" exported.`,
            'success'
          );
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : lang === 'id'
              ? `Gagal mengekspor ${format.toUpperCase()}.`
              : `Failed to export ${format.toUpperCase()}.`;
        setRenderError(msg);
        onToast?.(msg, 'error');
      } finally {
        setIsExporting(null);
      }
    },
    [isExporting, network, timestep, config, symbology, lang, viewportBounds, onToast]
  );

  const handleResetDefaults = useCallback(() => {
    const base = createDefaultPrintConfig(network, lang);
    setConfig({ ...base, useCurrentTimestep: timestep !== null });
    saveKopDefaults(base);
  }, [network, lang, timestep]);

  if (!isOpen) return null;

  const orientationLabel =
    config.orientation === 'landscape'
      ? lang === 'id'
        ? 'Lanskap'
        : 'Landscape'
      : lang === 'id'
        ? 'Potret'
        : 'Portrait';

  const inputClass =
    'w-full px-2.5 py-1.5 text-xs bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#0B6E8C] dark:focus:ring-cyan-400';

  const labelClass = 'block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'id' ? 'Layout Cetak Peta' : 'Map Print Layout'}
      data-testid="map-print-modal"
      data-rendering={isRendering ? 'true' : 'false'}
      className="fixed inset-0 z-[940] bg-slate-950/70 flex items-center justify-center p-2 sm:p-4"
    >
      <div className="bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-slate-800 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] w-full max-w-[1320px] h-[94dvh] max-h-[880px] flex flex-col overflow-hidden text-xs">
        {/* Top Modal Header */}
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#09101C] flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0 flex items-center gap-2.5">
            <Printer className="w-4 h-4 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-sm sm:text-[15px] font-bold text-slate-900 dark:text-slate-50 tracking-tight truncate">
                {lang === 'id' ? 'Layout Cetak Peta' : 'Map Print Layout'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                {config.paperSize} {orientationLabel}
                <span aria-hidden="true" className="mx-1.5">·</span>
                {paperDims.widthMm} × {paperDims.heightMm} mm
                {sheetMeta.scaleDenominator > 0 && (
                  <>
                    <span aria-hidden="true" className="mx-1.5">·</span>
                    {lang === 'id' ? 'Skala' : 'Scale'} {formatScaleRatio(sheetMeta.scaleDenominator)}
                  </>
                )}
                {sheetMeta.utmZoneLabel && (
                  <>
                    <span aria-hidden="true" className="mx-1.5 hidden sm:inline">·</span>
                    <span className="hidden sm:inline">{sheetMeta.utmZoneLabel}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleExport('png')}
              disabled={isExporting !== null}
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#131C2E] hover:bg-slate-50 dark:hover:bg-[#1A2640] border border-slate-300 dark:border-slate-700 rounded-md transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {isExporting === 'png' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileImage className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
              )}
              <span className="hidden sm:inline">{lang === 'id' ? 'Unduh PNG' : 'Export PNG'}</span>
              <span className="sm:hidden">PNG</span>
            </button>

            <button
              type="button"
              onClick={() => handleExport('pdf')}
              disabled={isExporting !== null}
              className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white dark:text-slate-950 bg-[#0B6E8C] hover:bg-[#0B5E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 rounded-md transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              {isExporting === 'pdf' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span className="hidden sm:inline">{lang === 'id' ? 'Unduh PDF' : 'Export PDF'}</span>
              <span className="sm:hidden">PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'id' ? 'Tutup Layout Cetak Peta' : 'Close Map Print Layout'}
              className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Split Body: Left Settings Sidebar + Right Live WYSIWYG Preview */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left Configuration Panel */}
          <aside className="w-full md:w-[320px] lg:w-[340px] shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1422] flex flex-col max-h-[42%] md:max-h-none overflow-hidden">
            {/* Segmented Tab Bar */}
            <div className="p-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 dark:bg-slate-800/70 rounded-lg">
                {(
                  [
                    {
                      id: 'layout' as StudioTab,
                      label: lang === 'id' ? 'Tata Letak' : 'Layout',
                      icon: SlidersHorizontal,
                    },
                    {
                      id: 'titleblock' as StudioTab,
                      label: lang === 'id' ? 'Kop Gambar' : 'Title Block',
                      icon: FileText,
                    },
                    {
                      id: 'layers' as StudioTab,
                      label: lang === 'id' ? 'Elemen' : 'Elements',
                      icon: Layers,
                    },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex items-center justify-center gap-1.5 px-2 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white dark:bg-[#0D1422] text-slate-950 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab Content */}
            <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
              {activeTab === 'layout' && (
                <>
                  {/* Paper Size */}
                  <div>
                    <span className={labelClass}>{lang === 'id' ? 'Ukuran Kertas' : 'Paper Size'}</span>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(['A4', 'A3', 'A2'] as PrintPaperSize[]).map((sz) => (
                        <button
                          key={sz}
                          type="button"
                          onClick={() => updateConfig('paperSize', sz)}
                          className={`py-1.5 text-xs font-semibold rounded-md border transition-colors ${
                            config.paperSize === sz
                              ? 'bg-[#0B6E8C]/10 dark:bg-cyan-500/15 border-[#0B6E8C] dark:border-cyan-400 text-[#0B6E8C] dark:text-cyan-300'
                              : 'bg-white dark:bg-[#0B1220] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          {sz}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Orientation */}
                  <div>
                    <span className={labelClass}>{lang === 'id' ? 'Orientasi' : 'Orientation'}</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'landscape' as PrintOrientation, label: lang === 'id' ? 'Lanskap' : 'Landscape' },
                          { id: 'portrait' as PrintOrientation, label: lang === 'id' ? 'Potret' : 'Portrait' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateConfig('orientation', opt.id)}
                          className={`py-1.5 text-xs font-medium rounded-md border transition-colors ${
                            config.orientation === opt.id
                              ? 'bg-[#0B6E8C]/10 dark:bg-cyan-500/15 border-[#0B6E8C] dark:border-cyan-400 text-[#0B6E8C] dark:text-cyan-300'
                              : 'bg-white dark:bg-[#0B1220] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Title Block Style */}
                  <div>
                    <span className={labelClass}>{lang === 'id' ? 'Posisi Kop Gambar' : 'Title Block Style'}</span>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(
                        [
                          { id: 'sidebar' as PrintTitleBlockStyle, label: lang === 'id' ? 'Kop Samping' : 'Right Sidebar' },
                          { id: 'bottom' as PrintTitleBlockStyle, label: lang === 'id' ? 'Kop Bawah' : 'Bottom Strip' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => updateConfig('titleBlockStyle', opt.id)}
                          className={`py-1.5 text-xs font-medium rounded-md border transition-colors ${
                            config.titleBlockStyle === opt.id
                              ? 'bg-[#0B6E8C]/10 dark:bg-cyan-500/15 border-[#0B6E8C] dark:border-cyan-400 text-[#0B6E8C] dark:text-cyan-300'
                              : 'bg-white dark:bg-[#0B1220] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-3">
                    {/* Background Mode */}
                    <div>
                      <label htmlFor="print-bg-mode" className={labelClass}>
                        {lang === 'id' ? 'Latar Peta' : 'Map Background'}
                      </label>
                      <select
                        id="print-bg-mode"
                        value={config.backgroundMode}
                        onChange={(e) => updateConfig('backgroundMode', e.target.value as PrintBackgroundMode)}
                        className={inputClass}
                      >
                        <option value="basemap">
                          {lang === 'id' ? 'Sesuai Basemap Aktif' : 'Active Basemap'}
                        </option>
                        <option value="blueprint">
                          {lang === 'id' ? 'Grid Teknik (CAD Blueprint)' : 'Engineering CAD Grid'}
                        </option>
                        <option value="white">
                          {lang === 'id' ? 'Putih Bersih (Hemat Tinta)' : 'Plain White (Ink Saver)'}
                        </option>
                      </select>
                    </div>

                    {/* Grid Coordinate Mode */}
                    <div>
                      <label htmlFor="print-grid-mode" className={labelClass}>
                        {lang === 'id' ? 'Grid Koordinat (Graticule)' : 'Coordinate Grid'}
                      </label>
                      <select
                        id="print-grid-mode"
                        value={config.showGrid}
                        onChange={(e) => updateConfig('showGrid', e.target.value as PrintGridMode)}
                        className={inputClass}
                      >
                        <option value="utm">
                          {lang === 'id' ? 'UTM Meter (Standar Sistem Koordinat)' : 'UTM Meters (Standard)'}
                        </option>
                        <option value="wgs84">
                          {lang === 'id' ? 'Geografis WGS 84 (Lintang/Bujur)' : 'WGS 84 Geographic (Lat/Lon)'}
                        </option>
                        <option value="none">
                          {lang === 'id' ? 'Tanpa Grid Koordinat' : 'No Coordinate Grid'}
                        </option>
                      </select>
                    </div>

                    {/* Extent Fit Mode */}
                    <div>
                      <label htmlFor="print-fit-mode" className={labelClass}>
                        {lang === 'id' ? 'Cakupan Area Peta' : 'Map Extent'}
                      </label>
                      <select
                        id="print-fit-mode"
                        value={config.fitMode}
                        onChange={(e) =>
                          updateConfig('fitMode', e.target.value as 'network' | 'viewport')
                        }
                        className={inputClass}
                      >
                        <option value="network">
                          {lang === 'id' ? 'Seluruh Jaringan Otomatis' : 'Fit Entire Network'}
                        </option>
                        <option value="viewport" disabled={!viewportBounds}>
                          {lang === 'id' ? 'Sesuai Tampilan Layar Saat Ini' : 'Current Map View'}
                        </option>
                      </select>
                    </div>

                    {/* DPI */}
                    <div>
                      <label htmlFor="print-dpi" className={labelClass}>
                        {lang === 'id' ? 'Resolusi Ekspor' : 'Export Resolution'}
                      </label>
                      <select
                        id="print-dpi"
                        value={config.dpi}
                        onChange={(e) => updateConfig('dpi', Number(e.target.value) as PrintDpi)}
                        className={inputClass}
                      >
                        <option value={150}>150 DPI ({lang === 'id' ? 'Ringan & Cepat' : 'Fast / Draft'})</option>
                        <option value={200}>200 DPI ({lang === 'id' ? 'Standar Laporan' : 'Standard Report'})</option>
                        <option value={300}>300 DPI ({lang === 'id' ? 'Cetak Tajam' : 'High-Res Print'})</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'titleblock' && (
                <div className="space-y-3">
                  <div>
                    <label htmlFor="kop-title" className={labelClass}>
                      {lang === 'id' ? 'Judul Gambar' : 'Drawing Title'}
                    </label>
                    <input
                      id="kop-title"
                      type="text"
                      value={config.title}
                      onChange={(e) => updateConfig('title', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="kop-subtitle" className={labelClass}>
                      {lang === 'id' ? 'Subjudul' : 'Subtitle'}
                    </label>
                    <input
                      id="kop-subtitle"
                      type="text"
                      value={config.subtitle}
                      onChange={(e) => updateConfig('subtitle', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="kop-org" className={labelClass}>
                      {lang === 'id' ? 'Instansi / Klien' : 'Organization / Client'}
                    </label>
                    <input
                      id="kop-org"
                      type="text"
                      value={config.organization}
                      onChange={(e) => updateConfig('organization', e.target.value)}
                      placeholder={lang === 'id' ? 'mis. Perumda Air Minum / Konsultan' : 'e.g. Water Utility / Consultant'}
                      className={inputClass}
                    />
                  </div>
                  <div>
                    <label htmlFor="kop-location" className={labelClass}>
                      {lang === 'id' ? 'Lokasi Proyek' : 'Project Location'}
                    </label>
                    <input
                      id="kop-location"
                      type="text"
                      value={config.location}
                      onChange={(e) => updateConfig('location', e.target.value)}
                      placeholder={lang === 'id' ? 'mis. Kec. Coblong, Kota Bandung' : 'e.g. District, City'}
                      className={inputClass}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label htmlFor="kop-docno" className={labelClass}>
                        {lang === 'id' ? 'No. Dokumen' : 'Doc. No.'}
                      </label>
                      <input
                        id="kop-docno"
                        type="text"
                        value={config.docNumber}
                        onChange={(e) => updateConfig('docNumber', e.target.value)}
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                    <div>
                      <label htmlFor="kop-rev" className={labelClass}>
                        {lang === 'id' ? 'Revisi' : 'Revision'}
                      </label>
                      <input
                        id="kop-rev"
                        type="text"
                        value={config.revision}
                        onChange={(e) => updateConfig('revision', e.target.value)}
                        className={`${inputClass} font-mono`}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="kop-date" className={labelClass}>
                      {lang === 'id' ? 'Tanggal' : 'Date'}
                    </label>
                    <input
                      id="kop-date"
                      type="text"
                      value={config.dateText}
                      onChange={(e) => updateConfig('dateText', e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="grid grid-cols-1 gap-2 border-t border-slate-100 dark:border-slate-800 pt-3">
                    <div>
                      <label htmlFor="kop-drawn" className={labelClass}>
                        {lang === 'id' ? 'Digambar Oleh' : 'Drawn By'}
                      </label>
                      <input
                        id="kop-drawn"
                        type="text"
                        value={config.drawnBy}
                        onChange={(e) => updateConfig('drawnBy', e.target.value)}
                        placeholder={lang === 'id' ? 'Nama juru gambar / engineer' : 'Drafter / engineer name'}
                        className={inputClass}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="kop-checked" className={labelClass}>
                          {lang === 'id' ? 'Diperiksa' : 'Checked By'}
                        </label>
                        <input
                          id="kop-checked"
                          type="text"
                          value={config.checkedBy}
                          onChange={(e) => updateConfig('checkedBy', e.target.value)}
                          className={inputClass}
                        />
                      </div>
                      <div>
                        <label htmlFor="kop-approved" className={labelClass}>
                          {lang === 'id' ? 'Disetujui' : 'Approved By'}
                        </label>
                        <input
                          id="kop-approved"
                          type="text"
                          value={config.approvedBy}
                          onChange={(e) => updateConfig('approvedBy', e.target.value)}
                          className={inputClass}
                        />
                      </div>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="kop-notes" className={labelClass}>
                      {lang === 'id' ? 'Catatan Gambar' : 'Notes'}
                    </label>
                    <textarea
                      id="kop-notes"
                      rows={2}
                      value={config.notes}
                      onChange={(e) => updateConfig('notes', e.target.value)}
                      className={`${inputClass} resize-none`}
                    />
                  </div>
                </div>
              )}

              {activeTab === 'layers' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                      {lang === 'id' ? 'Atribut Peta & Kop' : 'Map & Frame Elements'}
                    </div>
                    {(
                      [
                        ['showNorthArrow', lang === 'id' ? 'Panah arah utara (U)' : 'North arrow'],
                        ['showScaleBar', lang === 'id' ? 'Skala batang & rasio 1:N' : 'Scale bar & ratio'],
                        ['showLegend', lang === 'id' ? 'Legenda simbol & warna' : 'Legend & color scale'],
                        ['showSummary', lang === 'id' ? 'Ringkasan metrik hidrolika' : 'Hydraulic summary'],
                        ['showAssetCounts', lang === 'id' ? 'Jumlah node, pipa & panjang' : 'Asset counts & length'],
                        ['showLogo', lang === 'id' ? 'Logo resmi Indopanet' : 'Official Indopanet logo'],
                      ] as const
                    ).map(([key, text]) => (
                      <label key={key} className="flex items-center gap-2.5 cursor-pointer py-0.5 text-xs text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={config[key]}
                          onChange={(e) => updateConfig(key, e.target.checked)}
                          className="rounded border-slate-300 text-[#0B6E8C] focus:ring-[#0B6E8C]"
                        />
                        <span>{text}</span>
                      </label>
                    ))}
                  </div>

                  <div className="border-t border-slate-100 dark:border-slate-800 pt-3 space-y-2">
                    <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100">
                      {lang === 'id' ? 'Konten Jaringan' : 'Network Content'}
                    </div>
                    {(
                      [
                        ['showNodeLabels', lang === 'id' ? 'Label node (ID / nilai aktif)' : 'Node labels'],
                        ['showLinkLabels', lang === 'id' ? 'Label pipa (ID / diameter / debit)' : 'Pipe labels'],
                        ['showFlowArrows', lang === 'id' ? 'Panah arah aliran pipa' : 'Flow direction arrows'],
                        ['showCustomerPoints', lang === 'id' ? 'Titik pelanggan (SR)' : 'Customer points (SR)'],
                        ['showZones', lang === 'id' ? 'Poligon zona / DMA' : 'Zone / DMA polygons'],
                      ] as const
                    ).map(([key, text]) => (
                      <label key={key} className="flex items-center gap-2.5 cursor-pointer py-0.5 text-xs text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={config[key]}
                          onChange={(e) => updateConfig(key, e.target.checked)}
                          className="rounded border-slate-300 text-[#0B6E8C] focus:ring-[#0B6E8C]"
                        />
                        <span>{text}</span>
                      </label>
                    ))}
                    {timestep && (
                      <label className="flex items-center gap-2.5 cursor-pointer py-0.5 text-xs text-slate-700 dark:text-slate-300">
                        <input
                          type="checkbox"
                          checked={config.useCurrentTimestep}
                          onChange={(e) => updateConfig('useCurrentTimestep', e.target.checked)}
                          className="rounded border-slate-300 text-[#0B6E8C] focus:ring-[#0B6E8C]"
                        />
                        <span>
                          {lang === 'id'
                            ? `Tampilkan hasil jam ${timestep.timeLabel}`
                            : `Include simulation step ${timestep.timeLabel}`}
                        </span>
                      </label>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Sidebar Footer Reset */}
            <div className="px-3.5 py-2.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-[#F8FAFC] dark:bg-[#09101C]">
              <button
                type="button"
                onClick={handleResetDefaults}
                className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{lang === 'id' ? 'Atur Ulang' : 'Reset'}</span>
              </button>
              <span className="text-[11px] text-slate-400 dark:text-slate-500 truncate">
                {lastExportLabel ? (
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    <Check className="w-3 h-3" />
                    {lang === 'id' ? 'Tersimpan' : 'Saved'}
                  </span>
                ) : lang === 'id' ? (
                  'Kop tersimpan otomatis'
                ) : (
                  'Auto-saved'
                )}
              </span>
            </div>
          </aside>

          {/* Right Live Preview Viewport */}
          <div className="flex-1 min-w-0 min-h-0 flex flex-col bg-slate-200/80 dark:bg-[#070B12] relative">
            {/* Preview Toolbar */}
            <div className="px-3 py-1.5 border-b border-slate-300/70 dark:border-slate-800/90 bg-slate-100/90 dark:bg-[#0A111D] flex items-center justify-between gap-2 shrink-0">
              <div className="text-[11px] text-slate-600 dark:text-slate-400 flex items-center gap-2 min-w-0">
                <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                  {lang === 'id' ? 'Pratinjau Cetak (WYSIWYG)' : 'Print Preview (WYSIWYG)'}
                </span>
                {isRendering && (
                  <span className="inline-flex items-center gap-1 text-[#0B6E8C] dark:text-cyan-400 shrink-0">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    <span>{lang === 'id' ? 'Merender…' : 'Rendering…'}</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.max(0.5, Number((z - 0.15).toFixed(2))))}
                  aria-label={lang === 'id' ? 'Perkecil pratinjau' : 'Zoom out preview'}
                  className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="font-mono text-[11px] text-slate-700 dark:text-slate-200 tabular-nums w-11 text-center">
                  {Math.round(previewZoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setPreviewZoom((z) => Math.min(2.2, Number((z + 0.15).toFixed(2))))}
                  aria-label={lang === 'id' ? 'Perbesar pratinjau' : 'Zoom in preview'}
                  className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewZoom(1)}
                  title={lang === 'id' ? 'Pas Layar' : 'Fit to screen'}
                  aria-label={lang === 'id' ? 'Pas Layar' : 'Fit to screen'}
                  className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Canvas Stage */}
            <div className="flex-1 min-h-0 overflow-auto flex items-center justify-center p-4 sm:p-6">
              {renderError ? (
                <div className="max-w-sm text-center p-4 bg-white dark:bg-[#0D1422] border border-rose-200 dark:border-rose-900/60 rounded-lg text-rose-700 dark:text-rose-300">
                  {renderError}
                </div>
              ) : (
                <div
                  className="bg-white shadow-[0_18px_48px_-16px_rgba(15,23,42,0.42)] dark:shadow-[0_24px_60px_-16px_rgba(0,0,0,0.85)] transition-transform duration-150 origin-center"
                  style={{
                    transform: `scale(${previewZoom})`,
                  }}
                >
                  <canvas
                    ref={canvasRef}
                    data-testid="map-print-preview-canvas"
                    className="block max-w-full max-h-[68dvh] w-auto h-auto"
                    aria-label={lang === 'id' ? 'Pratinjau lembar cetak peta' : 'Map print sheet preview'}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
