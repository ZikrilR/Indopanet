import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  Droplets,
  FileText,
  FileUp,
  FlaskConical,
  FolderOpen,
  Globe,
  Maximize2,
  Minimize2,
  Printer,
  Radar,
  Search,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { WaterBalanceIwaContent } from './WaterBalanceIwaContent';
import { PumpEnergyReportContent } from './PumpEnergyReportContent';
import { WaterQualityReportContent } from './WaterQualityReportContent';
import { DmaSensorReportContent } from './DmaSensorReportContent';
import {
  IwaBalanceSettings,
  createDefaultIwaSettings,
} from '../engine/waterBalanceIwa';
import { IndopanetLogo } from './IndopanetLogo';
import { HydraulicAssetIcon, type HydraulicSymbolType } from './HydraulicSymbols';
import {
  ElevationUnit,
  HydraulicNetwork,
  SimulationResult,
} from '../engine/types';
import { getUnitConversion } from '../engine/units';
import {
  buildReportAssetLookup,
  ReportOperationalTab,
  tokenizeReportLine,
} from '../engine/reportTokenizer';
import { getTranslations } from '../i18n/translations';
export { OperationalDataModal } from './OperationalDataModal';
export type { OperationalDataModalProps } from './OperationalDataModal';
export { SimulationSettingsModal } from './SimulationSettingsModal';
export type { SimulationSettingsModalProps } from './SimulationSettingsModal';

/* =========================================================
   1. Welcome Modal (Indopanet Studio Launch, 100% Local)
   ========================================================= */
export interface WelcomeModalProps {
  isOpen: boolean;
  lang: 'id' | 'en';
  onClose: () => void;
  onStartNewProject: () => void;
  onImportInpFile: (file: File) => void;
  onImportGeoJsonFile: (file: File) => void;
  onOpenModelBuilder: () => void;
  onOpenLocalProjects: () => void;
  onToggleLang: () => void;
}

export const WelcomeModal: React.FC<WelcomeModalProps> = ({
  isOpen,
  lang,
  onClose,
  onStartNewProject,
  onImportInpFile,
  onImportGeoJsonFile: _onImportGeoJsonFile,
  onOpenModelBuilder,
  onOpenLocalProjects,
  onToggleLang,
}) => {
  const inpRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={lang === 'id' ? 'Selamat datang di Indopanet' : 'Welcome to Indopanet'}
      className="ipn-modal-backdrop-enter fixed inset-0 z-[900] bg-slate-950/55 flex items-center justify-center p-2.5 sm:p-4"
    >
      <input
        ref={inpRef}
        type="file"
        accept=".inp,.net,.txt"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            onImportInpFile(f);
            onClose();
          }
          e.target.value = '';
        }}
      />

      <div className="ipn-modal-enter bg-white dark:bg-[#0D131F] border border-slate-200/95 dark:border-slate-800 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] w-full max-w-[780px] max-h-[92dvh] overflow-y-auto sm:overflow-hidden flex flex-col sm:flex-row">
        {/* Left Architectural Navigation Rail */}
        <div className="sm:w-64 shrink-0 bg-[#F4F7FA] dark:bg-[#090E17] indopanet-blueprint-grid border-b sm:border-b-0 sm:border-r border-slate-200/90 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between gap-4 sm:gap-5">
          <div className="space-y-5">
            <div className="flex items-center gap-2.5">
              <IndopanetLogo className="w-6 h-7 shrink-0" />
              <div>
                <div className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                  Indopanet
                </div>
                <div className="font-mono text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                  EPANET 2.2 · IDN GIS
                </div>
              </div>
            </div>
            <nav className="space-y-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => {
                  onStartNewProject();
                  onClose();
                }}
                className="w-full text-left px-3 py-2 rounded-md text-slate-800 dark:text-slate-100 hover:bg-white dark:hover:bg-[#121B2C] border border-transparent hover:border-slate-200 dark:hover:border-slate-700/80 flex items-center gap-2.5 whitespace-nowrap transition-colors duration-150"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
                <span>{lang === 'id' ? 'Mulai proyek kosong' : 'New blank project'}</span>
              </button>
              <button
                type="button"
                onClick={() => inpRef.current?.click()}
                className="w-full text-left px-3 py-2 rounded-md text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#121B2C] border border-transparent hover:border-slate-200 dark:hover:border-slate-700/80 flex items-center gap-2.5 whitespace-nowrap transition-colors duration-150"
              >
                <FileUp className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <span>{lang === 'id' ? 'Buka model (.inp / .net)' : 'Open model (.inp / .net)'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenLocalProjects();
                }}
                className="w-full text-left px-3 py-2 rounded-md text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#121B2C] border border-transparent hover:border-slate-200 dark:hover:border-slate-700/80 flex items-center gap-2.5 whitespace-nowrap transition-colors duration-150"
              >
                <FolderOpen className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <span>{lang === 'id' ? 'Berkas & Draf Lokal' : 'Local Files & Drafts'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenModelBuilder();
                }}
                className="w-full text-left px-3 py-2 rounded-md text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#121B2C] border border-transparent hover:border-slate-200 dark:hover:border-slate-700/80 flex items-center gap-2.5 whitespace-nowrap transition-colors duration-150"
              >
                <Globe className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                <span>{lang === 'id' ? 'Impor dari GIS' : 'Import from GIS'}</span>
              </button>
            </nav>
          </div>

          <button
            type="button"
            onClick={onToggleLang}
            className="text-left px-3 py-1.5 text-[11px] font-mono whitespace-nowrap text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200 hover:bg-white/80 dark:hover:bg-[#121B2C] border border-slate-200/80 dark:border-slate-800 rounded-md transition-colors"
          >
            {lang === 'id' ? 'Bahasa: Indonesia' : 'Language: English'}
          </button>
        </div>

        {/* Right Primary Action Canvas */}
        <div className="flex-1 p-4 sm:p-6 flex flex-col justify-between gap-5 sm:gap-6">
          <div>
            <div className="flex items-start justify-between gap-3 mb-5">
              <div>
                <h2 className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white leading-snug">
                  {lang === 'id'
                    ? 'Pemodelan Hidrolika EPANET 2.2 · Wilayah Indonesia'
                    : 'EPANET 2.2 Hydraulic Modeling · Indonesia'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {lang === 'id'
                    ? 'Simulasi jaringan pipa presisi dengan DEM SRTM, proyeksi UTM 46–54, dan penyimpanan 100% lokal.'
                    : 'Precision pipe network simulation with SRTM DEM, UTM 46–54 projection, and 100% local storage.'}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={lang === 'id' ? 'Tutup' : 'Close'}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <button
                type="button"
                onClick={() => {
                  onStartNewProject();
                  onClose();
                }}
                className="group text-left p-4 rounded-lg bg-[#F8FAFC] dark:bg-[#111929] border border-slate-200 dark:border-slate-700/80 hover:border-[#0B6E8C] dark:hover:border-cyan-400/80 hover:bg-white dark:hover:bg-[#152035] transition-colors duration-150"
              >
                <div className="font-display font-semibold text-[13.5px] text-slate-900 dark:text-white group-hover:text-[#0B6E8C] dark:group-hover:text-cyan-300 transition-colors">
                  {lang === 'id' ? 'Gambar Jaringan Baru' : 'Draw Blank Network'}
                </div>
                <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {lang === 'id'
                    ? 'Mulai dari peta penuh Indonesia dengan elevasi DEM otomatis.'
                    : 'Start on the full Indonesia map with automatic DEM elevation.'}
                </div>
              </button>
              <button
                type="button"
                onClick={() => inpRef.current?.click()}
                className="group text-left p-4 rounded-lg bg-[#F8FAFC] dark:bg-[#111929] border border-slate-200 dark:border-slate-700/80 hover:border-[#0B6E8C] dark:hover:border-cyan-400/80 hover:bg-white dark:hover:bg-[#152035] transition-colors duration-150"
              >
                <div className="font-display font-semibold text-[13.5px] text-slate-900 dark:text-white group-hover:text-[#0B6E8C] dark:group-hover:text-cyan-300 transition-colors">
                  {lang === 'id' ? 'Impor Berkas .INP / .NET' : 'Import .INP / .NET File'}
                </div>
                <div className="text-[11.5px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                  {lang === 'id'
                    ? 'Muat model EPANET 2.0/2.2 (.inp maupun proyek .net) lengkap dengan Georeference.'
                    : 'Load EPANET 2.0/2.2 models (.inp or .net project files) with built-in Georeference.'}
                </div>
              </button>
            </div>

            <details className="mt-3 rounded-lg border border-slate-200/80 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#111929]/70 px-3 py-2 text-[11px] text-slate-600 dark:text-slate-400">
              <summary className="cursor-pointer select-none font-medium text-slate-700 dark:text-slate-300 hover:text-[#0B6E8C] dark:hover:text-cyan-300 transition-colors">
                {lang === 'id'
                  ? 'Info & FAQ: Alternatif epanet.js, EPANET Web & Dukungan File .inp'
                  : 'Info & FAQ: epanet.js Alternative, EPANET Web & .inp Support'}
              </summary>
              <div className="mt-2 space-y-1.5 leading-relaxed border-t border-slate-200/70 dark:border-slate-800 pt-2">
                <p>
                  {lang === 'id' ? (
                    <>
                      <strong className="text-slate-800 dark:text-slate-200">INDOPANET vs epanet.js &amp; EPANET Desktop:</strong>{' '}
                      Jika <em>epanet.js</em> adalah pustaka JavaScript untuk developer dan EPANET desktop butuh instalasi Windows, INDOPANET hadir sebagai aplikasi <strong>EPANET web</strong> siap pakai langsung di browser.
                    </>
                  ) : (
                    <>
                      <strong className="text-slate-800 dark:text-slate-200">INDOPANET vs epanet.js &amp; EPANET Desktop:</strong>{' '}
                      While <em>epanet.js</em> is a developer JavaScript library and EPANET desktop requires Windows installation, INDOPANET is a ready-to-use <strong>EPANET web</strong> studio in your browser.
                    </>
                  )}
                </p>
                <p>
                  {lang === 'id' ? (
                    <>
                      <strong className="text-slate-800 dark:text-slate-200">Dukungan .inp &amp; EPANET 2.2 WASM:</strong>{' '}
                      Buka dan ekspor file <code>.inp</code> serta jalankan simulasi hidrolika dan kualitas air berbasis EPANET 2.2 WASM 100% lokal di browser tanpa unggah data ke server.
                    </>
                  ) : (
                    <>
                      <strong className="text-slate-800 dark:text-slate-200">.inp &amp; EPANET 2.2 WASM Support:</strong>{' '}
                      Import/export <code>.inp</code> models and run EPANET 2.2 WASM hydraulic &amp; water quality simulations 100% locally in your browser.
                    </>
                  )}
                </p>
              </div>
            </details>
          </div>

          <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-3">
            <span className="font-mono text-[10.5px]">
              EPANET 2.2 WASM · Scenarios · Network Review · MIT © ZeecDev
            </span>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 bg-[#0B6E8C] hover:bg-[#155E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-semibold text-xs rounded-md transition-colors duration-150 shrink-0 ml-auto"
            >
              {lang === 'id' ? 'Lanjutkan ke Peta' : 'Continue to map'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};



/* =========================================================
   2B. Export GIS Data Modal (GeoJSON & Shapefile .zip)
   ========================================================= */
export interface ExportGeoJsonModalProps {
  isOpen: boolean;
  lang: 'id' | 'en';
  hasSimulation: boolean;
  selectedCount: number;
  customerCount: number;
  defaultUtmZone?: string;
  onClose: () => void;
  onExport: (opts: {
    format?: 'geojson' | 'shapefile';
    crsCode?: string;
    includeResults: boolean;
    selectedOnly: boolean;
    includeCustomerPoints: boolean;
  }) => void;
}

export const ExportGeoJsonModal: React.FC<ExportGeoJsonModalProps> = ({
  isOpen,
  lang,
  hasSimulation,
  selectedCount,
  customerCount,
  defaultUtmZone = '48S',
  onClose,
  onExport,
}) => {
  const isEn = lang === 'en';
  const [format, setFormat] = useState<'geojson' | 'shapefile'>('geojson');
  const [crsCode, setCrsCode] = useState<string>('wgs84');
  const [includeResults, setIncludeResults] = useState(hasSimulation);
  const [selectedOnly, setSelectedOnly] = useState(false);
  const [includeCustomerPoints, setIncludeCustomerPoints] = useState(true);

  React.useEffect(() => {
    if (isOpen) {
      setIncludeResults(hasSimulation);
    }
  }, [isOpen, hasSimulation]);

  if (!isOpen) return null;

  const utmFallback = defaultUtmZone && defaultUtmZone !== 'auto' ? defaultUtmZone : '48S';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Export GIS Asset Data' : 'Ekspor Data Aset GIS'}
      data-testid="export-gis-modal"
      className="ipn-modal-backdrop-enter fixed inset-0 z-[910] bg-slate-950/55 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="ipn-modal-enter bg-white dark:bg-[#0D1524] border border-slate-200 dark:border-slate-700 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] w-full max-w-md max-h-[92dvh] flex flex-col overflow-hidden text-xs">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 bg-sky-50/75 dark:bg-slate-950/70 flex items-center justify-between shrink-0">
          <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {isEn ? 'Export Asset Data (GIS)' : 'Ekspor Data Aset (GIS)'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Tutup'}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3.5 overflow-y-auto">
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
              {isEn ? 'Export format' : 'Format berkas'}
            </div>
            <div className="grid grid-cols-2 gap-1 rounded-lg border border-slate-200 dark:border-slate-700 p-1 bg-slate-100 dark:bg-slate-950">
              <button
                type="button"
                aria-pressed={format === 'geojson'}
                data-testid="export-format-geojson"
                onClick={() => setFormat('geojson')}
                className={`py-1.5 px-2 rounded-md font-semibold transition-colors duration-75 ${
                  format === 'geojson'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-white/70 dark:hover:bg-slate-900'
                }`}
              >
                GeoJSON (.geojson)
              </button>
              <button
                type="button"
                aria-pressed={format === 'shapefile'}
                data-testid="export-format-shapefile"
                onClick={() => setFormat('shapefile')}
                className={`py-1.5 px-2 rounded-md font-semibold transition-colors duration-75 ${
                  format === 'shapefile'
                    ? 'bg-sky-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-white/70 dark:hover:bg-slate-900'
                }`}
              >
                Shapefile (.zip)
              </button>
            </div>
          </div>

          {format === 'shapefile' && (
            <div className="space-y-1">
              <label
                htmlFor="export-shp-crs"
                className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300"
              >
                {isEn ? 'Target projection (.prj)' : 'Sistem koordinat target (.prj)'}
              </label>
              <select
                id="export-shp-crs"
                data-testid="export-shp-crs"
                value={crsCode}
                onChange={(e) => setCrsCode(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-xs"
              >
                <option value="wgs84">WGS84 Geografis (EPSG:4326)</option>
                <option value={`utm:${utmFallback}`}>
                  {isEn
                    ? `UTM ${utmFallback} (Active project zone)`
                    : `UTM ${utmFallback} (Zona proyek aktif)`}
                </option>
                <optgroup label={isEn ? 'Indonesian UTM (WGS84)' : 'UTM Indonesia (WGS84)'}>
                  {['46N', '47N', '47S', '48N', '48S', '49S', '50S', '51N', '51S', '52S', '53S', '54S'].map((z) => (
                    <option key={`utm:${z}`} value={`utm:${z}`}>
                      UTM {z} (EPSG:{(z.endsWith('N') ? 32600 : 32700) + Number.parseInt(z, 10)})
                    </option>
                  ))}
                </optgroup>
                <optgroup label="TM-3° DGN95 (BPN / PUPR)">
                  {['47.2', '48.1', '48.2', '49.1', '49.2', '50.1', '50.2', '51.2', '54.1'].map((z) => (
                    <option key={`tm3:${z}`} value={`tm3:${z}`}>
                      TM-3° Zona {z}
                    </option>
                  ))}
                </optgroup>
                <option value="3857">Web Mercator (EPSG:3857)</option>
              </select>
              <p className="text-[10px] text-slate-500">
                {isEn
                  ? 'Bundles .shp, .shx, .dbf, .prj & UTF-8 .cpg for nodes, links, customers & DMA zones.'
                  : 'Berisi .shp, .shx, .dbf, .prj & .cpg UTF-8 terpisah untuk node, pipa, SR, dan zona DMA.'}
              </p>
            </div>
          )}

          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              disabled={!hasSimulation}
              checked={includeResults && hasSimulation}
              onChange={(e) => setIncludeResults(e.target.checked)}
              className="mt-0.5"
            />
            <div>
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {isEn ? 'Include simulation results' : 'Sertakan hasil simulasi aktif'}
              </div>
              <div className="text-[11px] text-slate-500">
                {hasSimulation
                  ? isEn
                    ? 'Attaches pressure, head, flow, velocity, and water age attributes.'
                    : 'Menyertakan tekanan, head, debit, kecepatan, dan umur air pada tiap fitur.'
                  : isEn
                    ? 'Run a simulation first to enable result attributes.'
                    : 'Jalankan simulasi terlebih dahulu untuk menyertakan nilai hasil.'}
              </div>
            </div>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              disabled={selectedCount === 0}
              checked={selectedOnly && selectedCount > 0}
              onChange={(e) => setSelectedOnly(e.target.checked)}
              className="mt-0.5"
            />
            <div>
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {isEn
                  ? `Export selected assets only (${selectedCount})`
                  : `Ekspor aset terpilih saja (${selectedCount} dipilih)`}
              </div>
              <div className="text-[11px] text-slate-500">
                {selectedCount > 0
                  ? isEn
                    ? 'Filters exported features to the current map selection.'
                    : 'Hanya mengekspor node/pipa/pelanggan yang sedang dipilih di peta.'
                  : isEn
                    ? 'No active selection — exports entire network.'
                    : 'Tidak ada aset terpilih — seluruh jaringan akan diekspor.'}
              </div>
            </div>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer select-none">
            <input
              type="checkbox"
              disabled={customerCount === 0}
              checked={includeCustomerPoints && customerCount > 0}
              onChange={(e) => setIncludeCustomerPoints(e.target.checked)}
              className="mt-0.5"
            />
            <div>
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {isEn
                  ? `Include Customer Points (${customerCount})`
                  : `Sertakan Titik Pelanggan / SR (${customerCount})`}
              </div>
              <div className="text-[11px] text-slate-500">
                {isEn
                  ? 'Outputs customer Point features with demand & allocated pipe metadata.'
                  : 'Mengekspor fitur Point sambungan rumah beserta relasi alokasi pipa.'}
              </div>
            </div>
          </label>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {isEn ? 'Cancel' : 'Batal'}
          </button>
          <button
            type="button"
            data-testid="export-gis-confirm-btn"
            onClick={() => {
              onExport({
                format,
                crsCode,
                includeResults: includeResults && hasSimulation,
                selectedOnly: selectedOnly && selectedCount > 0,
                includeCustomerPoints: includeCustomerPoints && customerCount > 0,
              });
              onClose();
            }}
            className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-md"
          >
            {format === 'shapefile'
              ? isEn
                ? 'Export .zip (SHP)'
                : 'Unduh Shapefile (.zip)'
              : isEn
                ? 'Export .geojson'
                : 'Unduh .geojson'}
          </button>
        </div>
      </div>
    </div>
  );
};

/* OperationalDataModal moved to ./OperationalDataModal.tsx */

/* =========================================================
   4. Simulation Complete & Report Modal (Indopanet EPANET 2.2 dialog)
   ========================================================= */
export interface SimulationReportModalProps {
  isOpen: boolean;
  lang?: 'id' | 'en';
  simResult: SimulationResult | null;
  network: HydraulicNetwork;
  displayLengthUnit?: ElevationUnit;
  onClose: () => void;
  onOpenTables: () => void;
  onOpenMapPrint?: () => void;
  onSelectAsset?: (kind: 'node' | 'link' | 'customer', id: string) => void;
  onOpenOperational?: (tab: ReportOperationalTab) => void;
  iwaSettings?: IwaBalanceSettings;
  onChangeIwaSettings?: (next: IwaBalanceSettings) => void;
  onUpdateNetwork?: (updater: (prev: HydraulicNetwork) => HydraulicNetwork) => void;
  onExportDxf?: () => void;
  onExportExecutivePdf?: () => void;
}

function getDefaultReportModalSize(): { width: number; height: number } {
  if (typeof window === 'undefined') {
    return { width: 920, height: 680 };
  }
  return {
    width: Math.min(980, Math.max(280, window.innerWidth - 16)),
    height: Math.min(720, Math.max(360, window.innerHeight - 24)),
  };
}

export const SimulationReportModal: React.FC<SimulationReportModalProps> = ({
  isOpen,
  lang = 'id',
  simResult,
  network,
  displayLengthUnit,
  onClose,
  onOpenTables,
  onOpenMapPrint,
  onSelectAsset,
  onOpenOperational,
  iwaSettings,
  onChangeIwaSettings,
  onUpdateNetwork,
  onExportDxf,
  onExportExecutivePdf,
}) => {
  const [copiedRpt, setCopiedRpt] = useState(false);
  const [rptExpanded, setRptExpanded] = useState(true);
  const [reportViewTab, setReportViewTab] = useState<'rpt' | 'iwa' | 'dma' | 'energy' | 'quality'>('rpt');
  const [localIwaSettings, setLocalIwaSettings] = useState<IwaBalanceSettings>(() =>
    createDefaultIwaSettings()
  );
  const effectiveIwaSettings = iwaSettings ?? localIwaSettings;
  const handleChangeIwaSettings = onChangeIwaSettings ?? setLocalIwaSettings;
  const [isMaximized, setIsMaximized] = useState(false);
  const [modalSize, setModalSize] = useState<{ width: number; height: number }>(
    getDefaultReportModalSize
  );
  const resizeDragRef = useRef<{
    axis: 'e' | 's' | 'se';
    startX: number;
    startY: number;
    startW: number;
    startH: number;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setRptExpanded(true);
    setReportViewTab('rpt');
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const syncMax = () => {
      if (typeof window === 'undefined') return;
      const maxW = Math.max(280, window.innerWidth - 16);
      const maxH = Math.max(320, window.innerHeight - 16);
      setModalSize((prev) => ({
        width: Math.min(prev.width, maxW),
        height: Math.min(prev.height, maxH),
      }));
    };
    syncMax();
    window.addEventListener('resize', syncMax);
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', syncMax);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    const onPointerMove = (ev: PointerEvent) => {
      const drag = resizeDragRef.current;
      if (!drag) return;
      const maxW = Math.max(280, window.innerWidth - 16);
      const maxH = Math.max(320, window.innerHeight - 16);
      const dx = ev.clientX - drag.startX;
      const dy = ev.clientY - drag.startY;
      setModalSize({
        width:
          drag.axis === 'e' || drag.axis === 'se'
            ? Math.min(maxW, Math.max(280, Math.round(drag.startW + dx * 2)))
            : drag.startW,
        height:
          drag.axis === 's' || drag.axis === 'se'
            ? Math.min(maxH, Math.max(320, Math.round(drag.startH + dy * 2)))
            : drag.startH,
      });
    };
    const onPointerUp = () => {
      resizeDragRef.current = null;
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const assetLookup = useMemo(() => buildReportAssetLookup(network), [network]);

  const rptData = useMemo(() => {
    if (!simResult?.reportText) {
      return {
        totalLines: 0,
        tokenizedLines: [] as Array<{ raw: string; tokens: ReturnType<typeof tokenizeReportLine> }>,
        tailText: '',
      };
    }
    const allLines = simResult.reportText.split(/\r?\n/);
    const MAX_TOKENIZED_LINES = 3500;
    const head = allLines.slice(0, MAX_TOKENIZED_LINES).map((line) => ({
      raw: line,
      tokens: tokenizeReportLine(line, assetLookup),
    }));
    const tailText = allLines.length > MAX_TOKENIZED_LINES ? allLines.slice(MAX_TOKENIZED_LINES).join('\n') : '';
    return {
      totalLines: allLines.length,
      tokenizedLines: head,
      tailText,
    };
  }, [simResult?.reportText, assetLookup]);

  if (!isOpen || !simResult) return null;

  const tr = getTranslations(lang).simulation;
  const isId = lang === 'id';
  const hasErrors =
    Boolean(simResult.hasErrors) ||
    (simResult.diagnostics ?? []).some((d) => d.severity === 'error');
  const isFailedRun = hasErrors && simResult.timesteps.length === 0;
  const conv = getUnitConversion(network.options.flowUnits, network.options.specificGravity);
  const activeLenUnit: ElevationUnit = displayLengthUnit ?? (conv.isSI ? 'm' : 'ft');

  const jumpToAsset = (kind: 'node' | 'link' | 'customer', id: string) => {
    if (!onSelectAsset) return;
    onSelectAsset(kind, id);
    onClose();
  };

  const jumpToAssetById = (id: string) => {
    if (!onSelectAsset) return;
    if (network.links[id]) {
      jumpToAsset('link', id);
    } else if (network.nodes[id]) {
      jumpToAsset('node', id);
    } else if (network.customerPoints?.[id]) {
      jumpToAsset('customer', id);
    }
  };

  const handleCopyRpt = async () => {
    const textToCopy = simResult.reportText || simResult.warnings.join('\n');
    if (!textToCopy) return;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopiedRpt(true);
      window.setTimeout(() => setCopiedRpt(false), 1800);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  const handleDownloadRpt = () => {
    const textToSave = simResult.reportText || simResult.warnings.join('\n');
    if (!textToSave) return;
    const baseName = (network.name || 'indopanet-report')
      .replace(/\.(ejsdb|idpnet\.json|indopanet\.json|json|inp)$/i, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'indopanet-report';
    const blob = new Blob([textToSave], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${baseName}.rpt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const startResize = (axis: 'e' | 's' | 'se', e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const curW = isMaximized ? Math.max(520, window.innerWidth - 24) : modalSize.width;
    const curH = isMaximized ? Math.max(400, window.innerHeight - 24) : modalSize.height;
    setIsMaximized(false);
    resizeDragRef.current = {
      axis,
      startX: e.clientX,
      startY: e.clientY,
      startW: curW,
      startH: curH,
    };
  };

  const renderInteractiveRptBody = () => (
    <pre
      data-testid="interactive-rpt-content"
      className="w-full min-w-0 flex-1 min-h-[240px] p-3.5 text-[11px] leading-relaxed font-mono text-slate-800 dark:text-slate-200 overflow-x-auto overflow-y-auto whitespace-pre select-text"
    >
      {rptData.tokenizedLines.map((lineObj, lineIdx) => (
        <React.Fragment key={lineIdx}>
          {lineObj.tokens.map((tok, tokIdx) => {
            if (tok.kind === 'asset' && onSelectAsset) {
              const kindLabel =
                tok.assetKind === 'link'
                  ? isId
                    ? 'Tautan'
                    : 'Link'
                  : tok.assetKind === 'customer'
                    ? isId
                      ? 'Pelanggan'
                      : 'Customer'
                    : isId
                      ? 'Simpul'
                      : 'Node';
              return (
                <button
                  key={`${lineIdx}-${tokIdx}`}
                  type="button"
                  data-testid={`rpt-asset-link-${tok.assetId}`}
                  onClick={() => jumpToAsset(tok.assetKind, tok.assetId)}
                  title={
                    isId
                      ? `Klik untuk langsung menuju ${kindLabel} ${tok.assetId} di peta`
                      : `Click to jump directly to ${kindLabel} ${tok.assetId} on the map`
                  }
                  className="inline font-mono font-semibold text-[#0B6E8C] dark:text-cyan-400 underline decoration-[#0B6E8C]/80 dark:decoration-cyan-400/90 decoration-[1.5px] underline-offset-2 hover:bg-cyan-100/80 dark:hover:bg-cyan-950/80 rounded-xs px-0.5 cursor-pointer transition-colors"
                >
                  {tok.text}
                </button>
              );
            }
            if (tok.kind === 'section' && onOpenOperational) {
              return (
                <button
                  key={`${lineIdx}-${tokIdx}`}
                  type="button"
                  data-testid={`rpt-section-link-${tok.operationalTab}`}
                  onClick={() => {
                    onClose();
                    onOpenOperational(tok.operationalTab);
                  }}
                  title={
                    isId
                      ? `Klik untuk membuka editor ${tok.text}`
                      : `Click to open ${tok.text} editor`
                  }
                  className="inline font-mono font-semibold text-sky-700 dark:text-sky-300 underline decoration-sky-500/80 underline-offset-2 hover:bg-slate-200/70 dark:hover:bg-sky-950/80 rounded-xs px-0.5 cursor-pointer transition-colors"
                >
                  {tok.text}
                </button>
              );
            }
            return <React.Fragment key={`${lineIdx}-${tokIdx}`}>{tok.text}</React.Fragment>;
          })}
          {lineIdx < rptData.tokenizedLines.length - 1 || rptData.tailText ? '\n' : null}
        </React.Fragment>
      ))}
      {rptData.tailText}
    </pre>
  );

  const effectiveStyle = isMaximized
    ? { width: 'calc(100vw - 16px)', height: 'calc(100dvh - 16px)' }
    : {
        width: `${modalSize.width}px`,
        height: `${modalSize.height}px`,
        maxWidth: 'calc(100vw - 16px)',
        maxHeight: 'calc(100dvh - 16px)',
      };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={tr.reportTitle}
      className="ipn-modal-backdrop-enter fixed inset-0 z-[900] bg-slate-950/55 flex items-center justify-center p-2 sm:p-4"
    >
      <div
        data-testid="simulation-report-dialog"
        style={effectiveStyle}
        className="ipn-modal-enter relative min-w-0 bg-white dark:bg-[#0D131F] border border-slate-200 dark:border-slate-800 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] flex flex-col overflow-hidden text-xs"
      >
        {/* Sticky Top Modal Header */}
        <div
          data-testid="report-modal-header"
          className="px-4 sm:px-5 py-3 border-b border-slate-100 dark:border-slate-800 bg-[#F4F7FA] dark:bg-[#090E17] flex items-center justify-between gap-2 shrink-0"
        >
          <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2 min-w-0 truncate">
            {hasErrors ? (
              <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            )}
            <span className="truncate">{tr.reportTitle}</span>
          </h2>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="report-modal-maximize-btn"
              onClick={() => setIsMaximized((v) => !v)}
              aria-label={
                isMaximized
                  ? isId
                    ? 'Pulihkan ukuran'
                    : 'Restore size'
                  : isId
                    ? 'Perbesar dialog'
                    : 'Maximize dialog'
              }
              title={
                isMaximized
                  ? isId
                    ? 'Pulihkan ukuran'
                    : 'Restore size'
                  : isId
                    ? 'Perbesar dialog'
                    : 'Maximize dialog'
              }
              className="p-1.5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            >
              {isMaximized ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={isId ? 'Tutup' : 'Close'}
              className="p-1.5 text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 rounded-md hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Middle Workspace */}
        <div className="flex-1 min-h-0 min-w-0 overflow-y-auto p-3.5 sm:p-5 flex flex-col gap-3">
          {!isFailedRun && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
                <p className="text-slate-700 dark:text-slate-300">
                  {isId ? 'Selesai dalam' : 'Completed in'}{' '}
                  <strong className="font-mono">{(simResult.computeTimeMs / 1000).toFixed(2)}s</strong>{' '}
                  ({simResult.timesteps.length} {isId ? 'langkah waktu' : 'timesteps'} ·{' '}
                  {network.options.headlossFormula} · {network.options.demandModel || 'DDA'} ·{' '}
                  <span className="font-mono">{activeLenUnit}</span>).
                </p>
                <span className="px-2 py-0.5 rounded font-mono text-[10px] font-semibold border bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-cyan-300 border-slate-200 dark:border-slate-700">
                  {tr.engineLabel}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 p-2.5 sm:p-3 rounded-lg bg-[#F4F7FA] dark:bg-[#090E17] border border-slate-200/90 dark:border-slate-800 font-mono shrink-0">
                <div className="min-w-0">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {isId ? 'Tekanan Min' : 'Min Pressure'}
                  </div>
                  <div className="text-xs sm:text-sm font-bold flex items-center gap-1 flex-wrap">
                    <span>{simResult.summary.minPressure.toFixed(2)}</span>
                    {network.nodes[simResult.summary.minPressureNodeId] && onSelectAsset ? (
                      <button
                        type="button"
                        onClick={() => jumpToAsset('node', simResult.summary.minPressureNodeId)}
                        className="text-[#0B6E8C] dark:text-cyan-400 underline hover:opacity-80 cursor-pointer"
                      >
                        ({simResult.summary.minPressureNodeId})
                      </button>
                    ) : (
                      <span>({simResult.summary.minPressureNodeId})</span>
                    )}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {isId ? 'Tekanan Maks' : 'Max Pressure'}
                  </div>
                  <div className="text-xs sm:text-sm font-bold flex items-center gap-1 flex-wrap">
                    <span>{simResult.summary.maxPressure.toFixed(2)}</span>
                    {network.nodes[simResult.summary.maxPressureNodeId] && onSelectAsset ? (
                      <button
                        type="button"
                        onClick={() => jumpToAsset('node', simResult.summary.maxPressureNodeId)}
                        className="text-[#0B6E8C] dark:text-cyan-400 underline hover:opacity-80 cursor-pointer"
                      >
                        ({simResult.summary.maxPressureNodeId})
                      </button>
                    ) : (
                      <span>({simResult.summary.maxPressureNodeId})</span>
                    )}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {isId ? 'Kecepatan Maks' : 'Max Velocity'}
                  </div>
                  <div className="text-xs sm:text-sm font-bold flex items-center gap-1 flex-wrap">
                    <span>{simResult.summary.maxVelocity.toFixed(2)}</span>
                    {network.links[simResult.summary.maxVelocityLinkId] && onSelectAsset ? (
                      <button
                        type="button"
                        onClick={() => jumpToAsset('link', simResult.summary.maxVelocityLinkId)}
                        className="text-[#0B6E8C] dark:text-cyan-400 underline hover:opacity-80 cursor-pointer"
                      >
                        ({simResult.summary.maxVelocityLinkId})
                      </button>
                    ) : (
                      <span>({simResult.summary.maxVelocityLinkId})</span>
                    )}
                  </div>
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {isId ? 'Energi Pompa' : 'Pump Energy'}
                  </div>
                  <div className="text-xs sm:text-sm font-bold">
                    {simResult.summary.totalPumpEnergyKwh.toFixed(1)} kWh
                  </div>
                </div>
              </div>

              <div
                role="tablist"
                aria-label={isId ? 'Bagian Laporan Simulasi' : 'Simulation Report Sections'}
                className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 shrink-0 overflow-x-auto"
              >
                <button
                  type="button"
                  role="tab"
                  data-testid="report-tab-rpt"
                  aria-selected={reportViewTab === 'rpt'}
                  onClick={() => setReportViewTab('rpt')}
                  className={`ipn-tab-btn flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-semibold border-b-2 whitespace-nowrap shrink-0 ${
                    reportViewTab === 'rpt'
                      ? 'border-[#0B6E8C] dark:border-cyan-400 text-[#0B6E8C] dark:text-cyan-300'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{isId ? 'Laporan .rpt & Diagnostik' : 'Report .rpt & Diagnostics'}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  data-testid="report-tab-iwa"
                  aria-selected={reportViewTab === 'iwa'}
                  onClick={() => setReportViewTab('iwa')}
                  className={`ipn-tab-btn flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-semibold border-b-2 whitespace-nowrap shrink-0 ${
                    reportViewTab === 'iwa'
                      ? 'border-[#0B6E8C] dark:border-cyan-400 text-[#0B6E8C] dark:text-cyan-300'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Droplets className="w-3.5 h-3.5" />
                  <span>{isId ? 'Neraca Air IWA & NRW' : 'IWA Water Balance & NRW'}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  data-testid="report-tab-dma"
                  aria-selected={reportViewTab === 'dma'}
                  onClick={() => setReportViewTab('dma')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    reportViewTab === 'dma'
                      ? 'border-[#0B6E8C] dark:border-cyan-400 text-[#0B6E8C] dark:text-cyan-300'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Radar className="w-3.5 h-3.5" />
                  <span>{isId ? 'DMA & Sensor' : 'DMA & Sensors'}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  data-testid="report-tab-energy"
                  aria-selected={reportViewTab === 'energy'}
                  onClick={() => setReportViewTab('energy')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    reportViewTab === 'energy'
                      ? 'border-[#0B6E8C] dark:border-cyan-400 text-[#0B6E8C] dark:text-cyan-300'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{isId ? 'Energi Pompa' : 'Pump Energy'}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  data-testid="report-tab-quality"
                  aria-selected={reportViewTab === 'quality'}
                  onClick={() => setReportViewTab('quality')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                    reportViewTab === 'quality'
                      ? 'border-[#0B6E8C] dark:border-cyan-400 text-[#0B6E8C] dark:text-cyan-300'
                      : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  <span>{isId ? 'Kualitas Air' : 'Water Quality'}</span>
                </button>
              </div>
            </>
          )}

          {!isFailedRun && reportViewTab === 'iwa' && (
            <WaterBalanceIwaContent
              network={network}
              simResult={simResult}
              lang={lang}
              settings={effectiveIwaSettings}
              onChangeSettings={handleChangeIwaSettings}
              onUpdateNetwork={onUpdateNetwork}
            />
          )}

          {!isFailedRun && reportViewTab === 'dma' && (
            <DmaSensorReportContent
              network={network}
              simResult={simResult}
              lang={lang}
              onUpdateNetwork={onUpdateNetwork}
              onJumpToAsset={onSelectAsset ? (kind, id) => jumpToAsset(kind, id) : undefined}
            />
          )}

          {!isFailedRun && reportViewTab === 'energy' && (
            <PumpEnergyReportContent
              network={network}
              simResult={simResult}
              lang={lang}
              onUpdateNetwork={onUpdateNetwork}
            />
          )}

          {!isFailedRun && reportViewTab === 'quality' && (
            <WaterQualityReportContent
              network={network}
              simResult={simResult}
              lang={lang}
              onUpdateNetwork={onUpdateNetwork}
              onJumpToNode={
                onSelectAsset ? (nodeId) => jumpToAsset('node', nodeId) : undefined
              }
            />
          )}

          {/* Direct prominent clickable .rpt view when simulation failed with EPANET error */}
          {isFailedRun && simResult.reportText && (
            <div
              data-testid="rpt-report-container"
              className="rounded-lg border border-rose-200 dark:border-rose-900/70 bg-slate-50/90 dark:bg-slate-950/80 flex-1 min-h-[280px] min-w-0 flex flex-col overflow-hidden shrink-0"
            >
              <div
                data-testid="rpt-sticky-header"
                className="sticky top-0 z-10 px-3.5 py-2 bg-rose-50/95 dark:bg-rose-950/60 border-b border-rose-200/80 dark:border-rose-900/60 flex flex-wrap items-center justify-between gap-2 text-[11px] shrink-0"
              >
                <span className="font-semibold text-rose-800 dark:text-rose-200 flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>{tr.rawReportSection}</span>
                  <span className="font-mono text-[10px] font-normal px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-200">
                    {rptData.totalLines} {isId ? 'baris' : 'lines'}
                  </span>
                </span>
                <span className="text-[10px] text-rose-700/90 dark:text-rose-300/90">
                  {isId
                    ? 'Klik ID aset (misal J-1, P-1) atau [CONTROLS] untuk langsung menuju lokasi bermasalah'
                    : 'Click any asset ID (e.g. J-1, P-1) or [CONTROLS] to jump straight to the issue'}
                </span>
              </div>
              {renderInteractiveRptBody()}
            </div>
          )}

          {(isFailedRun || reportViewTab === 'rpt') && simResult.diagnostics && simResult.diagnostics.length > 0 && (
            <div className="space-y-2 shrink-0 max-h-44 overflow-y-auto pr-0.5">
              <div className="font-semibold text-slate-800 dark:text-slate-200">
                {tr.diagnosticsSection}
              </div>
              {simResult.diagnostics.map((d, idx) => (
                <div
                  key={`${d.code}-${idx}`}
                  className={`p-2.5 rounded-lg border space-y-1.5 ${
                    d.severity === 'error'
                      ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
                      : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                  }`}
                >
                  <div className="font-bold flex flex-wrap items-center justify-between gap-2">
                    <span>
                      [{d.code}] {d.title}
                    </span>
                    {d.assetIds && d.assetIds.length > 0 && onSelectAsset && (
                      <div className="flex flex-wrap items-center gap-1">
                        {d.assetIds.slice(0, 6).map((aid) => (
                          <button
                            key={aid}
                            type="button"
                            onClick={() => jumpToAssetById(aid)}
                            className="px-2 py-0.5 rounded bg-white/90 dark:bg-slate-900/90 border border-current text-[10px] font-mono underline hover:opacity-80 cursor-pointer"
                          >
                            {aid}
                          </button>
                        ))}
                        {d.assetIds.length > 6 && (
                          <span className="text-[10px] opacity-80">+{d.assetIds.length - 6}</span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="text-[11px]">{d.message}</div>
                  <div className="text-[11px] font-medium opacity-90">
                    {isId ? 'Saran: ' : 'Suggestion: '}
                    {d.suggestion}
                  </div>
                </div>
              ))}
            </div>
          )}

          {(isFailedRun || reportViewTab === 'rpt') && simResult.warnings.length > 0 && (!simResult.diagnostics || simResult.diagnostics.length === 0) && (
            <div className="p-2.5 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200 max-h-28 overflow-y-auto shrink-0">
              {simResult.warnings.map((w, i) => (
                <div key={i}>• {w}</div>
              ))}
            </div>
          )}

          {!isFailedRun && reportViewTab === 'rpt' && simResult.reportText && (
            <div
              data-testid="rpt-report-container"
              className={`rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/85 dark:bg-slate-950/80 min-w-0 flex flex-col overflow-hidden shrink-0 ${
                rptExpanded ? 'flex-1 min-h-[280px]' : ''
              }`}
            >
              <div
                data-testid="rpt-sticky-header"
                className="sticky top-0 z-10 px-3 py-2 bg-[#F4F7FA] dark:bg-[#090E17] border-b border-slate-200/90 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 shrink-0"
              >
                <button
                  type="button"
                  aria-expanded={rptExpanded}
                  onClick={() => setRptExpanded((v) => !v)}
                  className="flex items-center gap-1.5 font-semibold text-[#0B6E8C] dark:text-cyan-300 hover:opacity-85 text-left"
                >
                  {rptExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  <span>{tr.rawReportSection}</span>
                  <span className="font-mono text-[10px] font-normal px-1.5 py-0.5 rounded bg-slate-200/75 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {rptData.totalLines} {isId ? 'baris' : 'lines'}
                  </span>
                </button>
                <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                  {isId ? 'Klik ID di .rpt untuk fokus di peta' : 'Click IDs in .rpt to focus on map'}
                </span>
              </div>
              {rptExpanded && renderInteractiveRptBody()}
            </div>
          )}
        </div>

        {/* Sticky Bottom Action Bar */}
        <div
          data-testid="report-modal-footer"
          className="px-4 sm:px-5 py-2.5 sm:py-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 bg-[#F4F7FA] dark:bg-[#090E17] shrink-0"
        >
          {simResult.reportText ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                data-testid="copy-rpt-btn"
                onClick={handleCopyRpt}
                className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 font-medium flex items-center gap-1.5 text-slate-700 dark:text-slate-200"
              >
                {copiedRpt ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{isId ? 'Tersalin' : 'Copied'}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{isId ? 'Salin .rpt' : 'Copy .rpt'}</span>
                  </>
                )}
              </button>
              <button
                type="button"
                data-testid="download-rpt-btn"
                onClick={handleDownloadRpt}
                className="px-3 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 font-medium flex items-center gap-1.5 text-slate-700 dark:text-slate-200"
              >
                <Download className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
                <span>{isId ? 'Unduh .rpt' : 'Download .rpt'}</span>
              </button>
              {!isFailedRun && onExportDxf && (
                <button
                  type="button"
                  data-testid="report-export-dxf-btn"
                  onClick={onExportDxf}
                  className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 font-medium flex items-center gap-1.5 text-slate-700 dark:text-slate-200 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400" />
                  <span>{isId ? 'CAD .dxf' : 'CAD .dxf'}</span>
                </button>
              )}
              {!isFailedRun && onExportExecutivePdf && (
                <button
                  type="button"
                  data-testid="report-export-exec-pdf-btn"
                  onClick={onExportExecutivePdf}
                  className="px-2.5 py-1.5 border border-rose-300/80 dark:border-rose-800/80 bg-rose-50/70 dark:bg-rose-950/30 rounded-md hover:bg-rose-100/80 dark:hover:bg-rose-900/40 font-medium flex items-center gap-1.5 text-rose-800 dark:text-rose-200 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{isId ? 'Laporan PDF' : 'Executive PDF'}</span>
                </button>
              )}
            </div>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            {!isFailedRun && onOpenMapPrint && (
              <button
                type="button"
                data-testid="report-open-map-print-btn"
                onClick={() => {
                  onClose();
                  onOpenMapPrint();
                }}
                className="px-3.5 py-1.5 border border-[#0B6E8C]/40 dark:border-cyan-500/40 bg-[#0B6E8C]/5 dark:bg-cyan-500/10 rounded-md hover:bg-[#0B6E8C]/12 dark:hover:bg-cyan-500/20 font-medium text-[#0B6E8C] dark:text-cyan-300 flex items-center gap-1.5"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>{isId ? 'Cetak Layout Peta' : 'Print Map Layout'}</span>
              </button>
            )}
            {!isFailedRun && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenTables();
                }}
                className="px-3.5 py-1.5 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 font-medium text-slate-700 dark:text-slate-200"
              >
                {getTranslations(lang).bottomPanel.tables}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 bg-[#0B6E8C] hover:bg-[#0B5E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-semibold rounded-md"
            >
              {isFailedRun ? (isId ? 'Dimengerti' : 'Got it') : 'OK'}
            </button>
          </div>
        </div>
        {/* Edge & Corner Resize Handles */}
        <div
          onPointerDown={(e) => startResize('e', e)}
          title={isId ? 'Seret untuk ubah lebar' : 'Drag to resize width'}
          className="hidden sm:block absolute top-10 right-0 bottom-4 w-1.5 cursor-ew-resize hover:bg-sky-400/40 transition-colors"
        />
        <div
          onPointerDown={(e) => startResize('s', e)}
          title={isId ? 'Seret untuk ubah tinggi' : 'Drag to resize height'}
          className="hidden sm:block absolute left-4 right-4 bottom-0 h-1.5 cursor-ns-resize hover:bg-sky-400/40 transition-colors"
        />
        <div
          data-testid="report-modal-resize-handle"
          onPointerDown={(e) => startResize('se', e)}
          title={isId ? 'Seret sudut untuk ubah ukuran dialog' : 'Drag corner to resize dialog'}
          className="hidden sm:flex absolute right-0.5 bottom-0.5 w-4 h-4 cursor-nwse-resize items-end justify-end p-0.5 text-slate-400 hover:text-sky-600 dark:hover:text-cyan-400"
        >
          <svg viewBox="0 0 12 12" className="w-3 h-3 fill-none stroke-current" strokeWidth="1.5">
            <path d="M11 3L3 11M11 7L7 11" />
          </svg>
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   5. Asset Search Modal (Ctrl+K)
   ========================================================= */
export interface AssetSearchModalProps {
  isOpen: boolean;
  lang?: 'id' | 'en';
  network: HydraulicNetwork;
  onClose: () => void;
  onSelectAsset: (kind: 'node' | 'link' | 'customer', id: string) => void;
}

export const AssetSearchModal: React.FC<AssetSearchModalProps> = ({
  isOpen,
  lang = 'id',
  network,
  onClose,
  onSelectAsset,
}) => {
  const [query, setQuery] = useState('');
  const isEn = lang === 'en';

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    const res: Array<{
      kind: 'node' | 'link' | 'customer';
      symbol?: HydraulicSymbolType;
      id: string;
      sub: string;
    }> = [];
    Object.values(network.nodes).forEach((n) => {
      if (!q || n.id.toLowerCase().includes(q) || (n.description || '').toLowerCase().includes(q)) {
        res.push({
          kind: 'node',
          symbol: n.type,
          id: n.id,
          sub: `${n.type} · ${n.tag || (isEn ? 'No zone' : 'Tanpa zona')}`,
        });
      }
    });
    Object.values(network.links).forEach((l) => {
      if (!q || l.id.toLowerCase().includes(q) || l.fromNode.toLowerCase().includes(q) || l.toNode.toLowerCase().includes(q)) {
        res.push({
          kind: 'link',
          symbol: l.type,
          id: l.id,
          sub: `${l.type} · ${l.fromNode} → ${l.toNode}`,
        });
      }
    });
    Object.values(network.customerPoints ?? {}).forEach((cp) => {
      if (
        !q ||
        cp.id.toLowerCase().includes(q) ||
        cp.label.toLowerCase().includes(q) ||
        (cp.customerNumber || '').toLowerCase().includes(q)
      ) {
        res.push({
          kind: 'customer',
          id: cp.id,
          sub: `${isEn ? 'customer' : 'pelanggan'} · ${cp.label}`,
        });
      }
    });
    return res.slice(0, 24);
  }, [network, query, isEn]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Search Assets' : 'Cari Aset'}
      className="ipn-modal-backdrop-enter fixed inset-0 z-[920] bg-slate-950/50 flex items-start justify-center pt-10 sm:pt-20 p-2.5 sm:p-4"
    >
      <div className="ipn-modal-enter bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] w-full max-w-md max-h-[82dvh] flex flex-col overflow-hidden">
        <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
          <Search className="w-4 h-4 text-slate-400 shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isEn
                ? 'Search Junction, Pipe, Pump, Valve, Customer...'
                : 'Cari Junction, Pipa, Pompa, Katup, Pelanggan...'
            }
            className="flex-1 min-w-0 bg-transparent text-xs text-slate-900 dark:text-slate-100 focus:outline-none"
          />
          <button type="button" onClick={onClose} aria-label={isEn ? 'Close' : 'Tutup'}>
            <X className="w-4 h-4 text-slate-400" />
          </button>
        </div>
        <div className="max-h-72 flex-1 overflow-y-auto p-1.5 space-y-0.5">
          {matches.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-slate-400">
              {isEn ? 'No matching assets found.' : 'Tidak ada aset yang cocok.'}
            </div>
          ) : (
            matches.map((m) => (
              <button
                key={`${m.kind}-${m.id}`}
                type="button"
                onClick={() => {
                  onSelectAsset(m.kind, m.id);
                  onClose();
                }}
                className="w-full text-left px-3 py-2 rounded-md hover:bg-slate-100/80 dark:hover:bg-sky-950/40 flex items-center justify-between text-xs"
              >
                <span className="inline-flex items-center gap-2 font-mono font-semibold text-slate-900 dark:text-slate-100">
                  {m.symbol && (
                    <HydraulicAssetIcon
                      assetType={m.symbol}
                      className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0"
                    />
                  )}
                  <span>{m.id}</span>
                </span>
                <span className="text-[11px] text-slate-500">{m.sub}</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

/* =========================================================
   6. About & MIT License Modal (Copyright © ZeecDev)
   ========================================================= */
export const AboutLicenseModal: React.FC<{
  isOpen: boolean;
  lang?: 'id' | 'en';
  onClose: () => void;
}> = ({ isOpen, lang = 'id', onClose }) => {
  if (!isOpen) return null;
  const isEn = lang === 'en';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'About Indopanet & MIT License' : 'Tentang Indopanet & Lisensi MIT'}
      className="ipn-modal-backdrop-enter fixed inset-0 z-[920] bg-slate-950/60 flex items-center justify-center p-2.5 sm:p-4"
    >
      <div className="ipn-modal-enter bg-white dark:bg-[#0D131F] border border-slate-200 dark:border-slate-800 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] w-full max-w-lg max-h-[92dvh] flex flex-col overflow-hidden text-xs">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-[#F4F7FA] dark:bg-[#090E17] indopanet-blueprint-grid flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <IndopanetLogo className="w-5 h-6" />
            <h2 className="font-display text-sm font-bold tracking-tight text-slate-900 dark:text-white">
              Indopanet · Open Source Edition
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isEn ? 'Close' : 'Tutup'}
            className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-3.5 text-slate-700 dark:text-slate-300 leading-relaxed overflow-y-auto flex-1">
          <p>
            {isEn ? (
              <>
                <strong>Indopanet</strong> is an open-source water distribution network hydraulics &amp;
                water quality modeling tool tailored for <strong>Indonesia</strong> (94.5°–141.5° E,
                -11.5°–6.5° S), powered by the official <strong>US EPA EPANET 2.2 WebAssembly</strong> engine.
              </>
            ) : (
              <>
                <strong>Indopanet</strong> adalah perangkat lunak pemodelan hidrolika &amp; kualitas air jaringan
                distribusi air minum khusus wilayah <strong>Indonesia</strong> (94.5°–141.5° BT, -11.5°–6.5° LS),
                ditenagai mesin resmi <strong>US EPA EPANET 2.2 WebAssembly</strong>.
              </>
            )}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-[11px] p-3.5 rounded-lg bg-[#F4F7FA] dark:bg-[#090E17] border border-slate-200 dark:border-slate-800">
            <div>
              <div className="text-slate-500 dark:text-slate-400">{isEn ? 'Hydraulic Engine' : 'Mesin Hidrolik'}</div>
              <div className="font-semibold text-[#0B6E8C] dark:text-cyan-300 mt-0.5">
                {isEn ? 'EPANET 2.2 WASM (Official OWA)' : 'EPANET 2.2 WASM (OWA Resmi)'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">{isEn ? 'Data Storage' : 'Penyimpanan Data'}</div>
              <div className="font-semibold text-emerald-700 dark:text-emerald-400 mt-0.5">
                {isEn ? '100% Local (No Cloud)' : '100% Lokal (Tanpa Cloud)'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">{isEn ? 'Topography Elevation' : 'Elevasi Topografi'}</div>
              <div className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                {isEn ? 'Indonesian SRTM DEM' : 'DEM SRTM Indonesia'}
              </div>
            </div>
            <div>
              <div className="text-slate-500 dark:text-slate-400">{isEn ? 'All Features & Desktop' : 'Fitur Lengkap & Desktop'}</div>
              <div className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">
                {isEn ? '100% Free & Open' : 'Terbuka 100% Gratis'}
              </div>
            </div>
          </div>
          <div className="p-3.5 rounded-lg bg-[#F4F7FA] dark:bg-[#090E17] border border-slate-200 dark:border-slate-800 space-y-2.5 text-[11px]">
            <div className="font-semibold text-slate-900 dark:text-slate-100">
              {isEn ? 'FAQ: INDOPANET Web, epanet.js & .inp Files' : 'FAQ: INDOPANET Web, epanet.js & Berkas .inp'}
            </div>
            <div>
              <div className="font-medium text-slate-800 dark:text-slate-200">
                {isEn
                  ? 'How does INDOPANET differ from epanet.js and EPANET desktop?'
                  : 'Apa perbedaan INDOPANET dengan epanet.js maupun EPANET desktop?'}
              </div>
              <p className="text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                {isEn
                  ? 'epanet.js is a JavaScript library for developers, and EPANET desktop requires a Windows install. INDOPANET is a complete EPANET 2.2 browser application with GIS mapping, SRTM elevation, CAD editing, and SPAM/PDAM reports ready to use without setup.'
                  : 'epanet.js adalah pustaka pemrograman JavaScript untuk developer, sedangkan EPANET desktop memerlukan instalasi di Windows. INDOPANET adalah aplikasi web EPANET 2.2 siap pakai dengan peta GIS, elevasi DEM SRTM, editor jaringan pipa, dan laporan SPAM/PDAM langsung di browser tanpa instalasi.'}
              </p>
            </div>
            <div>
              <div className="font-medium text-slate-800 dark:text-slate-200">
                {isEn
                  ? 'Does it support .inp files and local EPANET 2.2 WASM simulation?'
                  : 'Apakah mendukung file .inp dan simulasi EPANET 2.2 WASM di browser?'}
              </div>
              <p className="text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                {isEn
                  ? 'Yes. INDOPANET supports importing and exporting standard EPANET .inp files and executes full hydraulic (pressure, flow, headloss, DDA/PDA, HGL) and water quality (chlorine, water age, trace) simulations locally in your browser via WebAssembly (WASM).'
                  : 'Ya. INDOPANET mendukung penuh impor dan ekspor berkas standar .inp EPANET 2.2 serta menjalankan simulasi hidrolika (tekanan, debit, headloss, DDA/PDA, HGL) dan kualitas air (sisa klorin, umur air, trace) 100% lokal di browser menggunakan WebAssembly (WASM).'}
              </p>
            </div>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#090E17] border border-slate-200 dark:border-slate-800 font-mono text-[10px] space-y-1 text-slate-600 dark:text-slate-400">
            <div className="font-bold text-slate-800 dark:text-slate-200">
              MIT License — Copyright (c) 2025-2026 ZeecDev
            </div>
            <div>
              Permission is hereby granted, free of charge, to any person obtaining a copy of this software and
              associated documentation files (the &quot;Software&quot;), to deal in the Software without restriction, including without
              limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
              copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to
              the following conditions: The above copyright notice and this permission notice shall be included in all
              copies or substantial portions of the Software. Includes support for optional Cloud Collaboration &amp; team sync.
            </div>
          </div>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded-md"
          >
            {isEn ? 'Close' : 'Tutup'}
          </button>
        </div>
      </div>
    </div>
  );
};
