import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Bot,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Crosshair,
  Download,
  FileCode2,
  FilePlus,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  GitBranch,
  Globe,
  GraduationCap,
  History,
  Home,
  LineChart,
  MapPin,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Pause,
  Play,
  Printer,
  Radio,
  Redo2,
  Save,
  SaveAll,
  Search,
  Settings,
  Sliders,
  Square,
  Table2,
  Undo2,
  Upload,
  Zap,
  Compass,
} from 'lucide-react';
import { LocalProjectRecord, TimestepResult } from '../engine/types';
import { CloudSyncState } from '../engine/cloudCollabSync';

export type OperationalTab =
  | 'patterns'
  | 'curves'
  | 'pumps'
  | 'pipes'
  | 'controls'
  | 'rules'
  | 'attributes';

export interface ActionToolbarProps {
  lang: 'id' | 'en';
  canUndo: boolean;
  canRedo: boolean;
  hasSimulation: boolean;
  isSimulating: boolean;
  simProgressPct: number;
  simProgressLabel: string;
  hasActiveScenario: boolean;
  recentProjects: LocalProjectRecord[];
  leftPanelOpen: boolean;
  bottomPanelOpen: boolean;
  rightPanelOpen: boolean;
  timesteps: TimestepResult[];
  timestepIndex: number;
  isPlayingEps: boolean;
  playSpeed: 1 | 2 | 5;
  onNewProject: () => void;
  onOpenLocalProjects: () => void;
  onPickFromDisk: () => void;
  onLoadRecentProject: (rec: LocalProjectRecord) => void;
  onSaveProject: () => void;
  onSaveAsProject: () => void;
  onImportInpFile: (file: File) => void;
  onImportGeoJsonFile: (file: File) => void;
  onOpenModelBuilder: () => void;
  onOpenCustomerImportWizard: () => void;
  onOpenZoneImportWizard: () => void;
  onImportSensorFiles: (files: File[]) => void;
  onOpenGeoreference: () => void;
  onExportInp: () => void;
  onExportScenarioAsProject: () => void;
  onExportGeoJson: () => void;
  onExportCsv: () => void;
  onExportXlsx: () => void;
  onExportDxf?: () => void;
  onExportKml?: () => void;
  onExportKmz?: () => void;
  onExportExecutivePdf?: () => void;
  onAllocateCustomers: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenOperational: (tab: OperationalTab) => void;
  onOpenDataTables: () => void;
  onOpenHglProfile: () => void;
  onOpenDemoModal: () => void;
  onRunSimulation: () => void;
  onStopSimulation: () => void;
  onOpenSimSettings: () => void;
  onOpenReport: () => void;
  onOpenMapPrint: () => void;
  onTogglePlayEps: () => void;
  onCyclePlaySpeed: () => void;
  onChangeTimestepIndex: (idx: number) => void;
  onOpenSearch: () => void;
  onToggleLeftPanel: () => void;
  onToggleBottomPanel: () => void;
  onToggleRightPanel: () => void;
  showAiAgent?: boolean;
  aiAgentOpen?: boolean;
  onToggleAiAgent?: () => void;
  onOpenCloudCollab?: () => void;
  cloudConnected?: boolean;
  cloudPeerCount?: number;
  cloudSyncState?: CloudSyncState;
  cloudPendingCount?: number;
}

type FileSubmenu = 'new' | 'import' | 'export' | 'recents' | null;

export const ActionToolbar: React.FC<ActionToolbarProps> = React.memo(({
  lang,
  canUndo,
  canRedo,
  hasSimulation,
  isSimulating,
  simProgressPct,
  simProgressLabel,
  hasActiveScenario,
  recentProjects,
  leftPanelOpen,
  bottomPanelOpen,
  rightPanelOpen,
  timesteps,
  timestepIndex,
  isPlayingEps,
  playSpeed,
  onNewProject,
  onOpenLocalProjects,
  onPickFromDisk,
  onLoadRecentProject,
  onSaveProject,
  onSaveAsProject,
  onImportInpFile,
  onImportGeoJsonFile,
  onOpenModelBuilder,
  onOpenCustomerImportWizard,
  onOpenZoneImportWizard,
  onImportSensorFiles,
  onOpenGeoreference,
  onExportInp,
  onExportScenarioAsProject,
  onExportGeoJson,
  onExportCsv,
  onExportXlsx,
  onExportDxf,
  onExportKml,
  onExportKmz,
  onExportExecutivePdf,
  onAllocateCustomers,
  onUndo,
  onRedo,
  onOpenOperational,
  onOpenDataTables,
  onOpenHglProfile,
  onOpenDemoModal,
  onRunSimulation,
  onStopSimulation,
  onOpenSimSettings,
  onOpenReport,
  onOpenMapPrint,
  onTogglePlayEps,
  onCyclePlaySpeed,
  onChangeTimestepIndex,
  onOpenSearch,
  onToggleLeftPanel,
  onToggleBottomPanel,
  onToggleRightPanel,
  showAiAgent = false,
  aiAgentOpen = false,
  onToggleAiAgent,
  onOpenCloudCollab,
  cloudConnected = false,
  cloudPeerCount = 0,
  cloudSyncState = 'idle',
  cloudPendingCount = 0,
}) => {
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [fileSubmenu, setFileSubmenu] = useState<FileSubmenu>(null);
  const [submenuPos, setSubmenuPos] = useState<{ top: number; left: number } | null>(null);
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const [opMenuOpen, setOpMenuOpen] = useState(false);
  const [opMenuShiftPx, setOpMenuShiftPx] = useState(0);

  const fileWrapRef = useRef<HTMLDivElement | null>(null);
  const flyoutPortalRef = useRef<HTMLDivElement | null>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const opWrapRef = useRef<HTMLDivElement | null>(null);

  const inpRef = useRef<HTMLInputElement | null>(null);
  const geoRef = useRef<HTMLInputElement | null>(null);
  const sensorRef = useRef<HTMLInputElement | null>(null);

  const clearHoverCloseTimer = useCallback(() => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
  }, []);

  const scheduleCloseSubmenu = useCallback(() => {
    clearHoverCloseTimer();
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setFileSubmenu(null);
      setSubmenuPos(null);
    }, 150);
  }, [clearHoverCloseTimer]);

  const openDesktopSubmenu = useCallback(
    (kind: Exclude<FileSubmenu, null>, anchorEl: HTMLElement | null) => {
      clearHoverCloseTimer();
      setFileSubmenu(kind);
      if (anchorEl && typeof window !== 'undefined' && window.innerWidth >= 768) {
        const rect = anchorEl.getBoundingClientRect();
        const estimatedWidth = kind === 'export' || kind === 'recents' ? 236 : 220;
        const maxLeft = Math.max(8, window.innerWidth - estimatedWidth - 8);
        const left = Math.min(rect.right, maxLeft);
        const maxTop = Math.max(8, window.innerHeight - 230);
        const top = Math.min(rect.top, maxTop);
        setSubmenuPos({ top, left });
      }
    },
    [clearHoverCloseTimer]
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const syncViewport = () => setIsDesktopViewport(mq.matches);
    syncViewport();
    mq.addEventListener?.('change', syncViewport);
    return () => mq.removeEventListener?.('change', syncViewport);
  }, []);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const insideFile = fileWrapRef.current?.contains(target) ?? false;
      const insideFlyout = flyoutPortalRef.current?.contains(target) ?? false;
      if (!insideFile && !insideFlyout) {
        clearHoverCloseTimer();
        setFileMenuOpen(false);
        setFileSubmenu(null);
        setSubmenuPos(null);
      }
      if (opWrapRef.current && !opWrapRef.current.contains(target)) {
        setOpMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        clearHoverCloseTimer();
        setFileMenuOpen(false);
        setFileSubmenu(null);
        setSubmenuPos(null);
        setOpMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocDown);
      window.removeEventListener('keydown', onKeyDown);
      clearHoverCloseTimer();
    };
  }, [clearHoverCloseTimer]);

  const currentTs = timesteps[timestepIndex] ?? timesteps[0];

  return (
    <div className="min-h-10 xl:h-10 shrink-0 bg-[#EEF3F8] dark:bg-[#0B1422] border-b border-slate-200/95 dark:border-slate-800/95 px-1.5 sm:px-2 lg:px-3 py-1 xl:py-0 flex flex-wrap items-center justify-between gap-1 lg:gap-2 z-[610] select-none overflow-visible">
      {/* Hidden file inputs */}
      <input
        ref={inpRef}
        type="file"
        accept=".inp,.txt"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImportInpFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={geoRef}
        type="file"
        accept=".geojson,.json,.idpnet.json,.indopanet.json,.ejsdb"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImportGeoJsonFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={sensorRef}
        type="file"
        accept=".csv,.json,.txt,.zip"
        multiple
        className="hidden"
        onChange={(e) => {
          const files = e.target.files ? Array.from(e.target.files) : [];
          if (files.length > 0) onImportSensorFiles(files);
          e.target.value = '';
        }}
      />

      {/* Left Toolbar Group */}
      <div className="flex flex-wrap items-center gap-0.5 lg:gap-1 min-w-0">
        {/* File Dropdown (Indopanet nested submenus + 100% local disk) */}
        <div ref={fileWrapRef} className="relative">
          <button
            type="button"
            onClick={() => {
              clearHoverCloseTimer();
              setFileMenuOpen((v) => !v);
              setFileSubmenu(null);
              setSubmenuPos(null);
              setOpMenuOpen(false);
            }}
            aria-label={lang === 'id' ? 'Menu Berkas' : 'File menu'}
            aria-expanded={fileMenuOpen}
            className={`flex items-center gap-0.5 lg:gap-1 px-1.5 lg:px-2 py-1 lg:py-1.5 text-xs font-medium rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400 ${
              fileMenuOpen
                ? 'bg-white dark:bg-[#162033] text-slate-950 dark:text-white border border-slate-200 dark:border-slate-700'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800/80'
            }`}
          >
            <FolderOpen className="w-4 h-4 text-[#0E7490] dark:text-cyan-400" />
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {fileMenuOpen && (() => {
            const renderSubmenuContent = (kind: Exclude<FileSubmenu, null>) => {
              const closeAll = () => {
                clearHoverCloseTimer();
                setFileMenuOpen(false);
                setFileSubmenu(null);
                setSubmenuPos(null);
              };

              if (kind === 'new') {
                return (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onNewProject();
                        closeAll();
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>{lang === 'id' ? 'Proyek kosong' : 'Blank project'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenModelBuilder();
                        closeAll();
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <Globe className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>{lang === 'id' ? 'Dari data GIS' : 'From GIS data'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        inpRef.current?.click();
                        closeAll();
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <FileCode2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>{lang === 'id' ? 'Dari EPANET INP' : 'From EPANET INP'}</span>
                    </button>
                  </>
                );
              }

              if (kind === 'import') {
                return (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenCustomerImportWizard();
                        closeAll();
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <Home className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>{lang === 'id' ? 'Titik pelanggan' : 'Customer points'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenZoneImportWizard();
                        closeAll();
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>{lang === 'id' ? 'Zona' : 'Zones'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sensorRef.current?.click();
                        closeAll();
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <Radio className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>{lang === 'id' ? 'Data sensor (.csv/.json/.zip)' : 'Sensor data (.csv/.json/.zip)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenGeoreference();
                        closeAll();
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <Compass className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 shrink-0" />
                      <span>{lang === 'id' ? 'Georeferensi (.inp → WGS84)' : 'Georeference (.inp → WGS84)'}</span>
                    </button>
                  </>
                );
              }

              if (kind === 'export') {
                return (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onExportInp();
                        closeAll();
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <FileCode2 className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>EPANET INP</span>
                    </button>
                    <button
                      type="button"
                      disabled={!hasActiveScenario}
                      onClick={() => {
                        onExportScenarioAsProject();
                        closeAll();
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-2.5"
                    >
                      <GitBranch className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>{lang === 'id' ? 'Skenario sebagai proyek' : 'Scenario as project'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onExportGeoJson();
                        closeAll();
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <FileText className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>{lang === 'id' ? 'Data aset (GeoJSON / SHP)...' : 'Asset data (GeoJSON / SHP)...'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!hasSimulation}
                      onClick={() => {
                        onExportCsv();
                        closeAll();
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-2.5"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>{lang === 'id' ? 'Hasil simulasi CSV' : 'Simulation results CSV'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!hasSimulation}
                      onClick={() => {
                        onExportXlsx();
                        closeAll();
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-2.5"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      <span>{lang === 'id' ? 'Workbook Excel (.xlsx)' : 'Excel Workbook (.xlsx)'}</span>
                    </button>
                    {onExportDxf && (
                      <button
                        type="button"
                        data-testid="menu-export-dxf"
                        onClick={() => {
                          onExportDxf();
                          closeAll();
                        }}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                      >
                        <FileCode2 className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                        <span>{lang === 'id' ? 'Gambar CAD AutoCAD (.dxf)' : 'AutoCAD Drawing (.dxf)'}</span>
                      </button>
                    )}
                    {onExportKml && (
                      <button
                        type="button"
                        data-testid="menu-export-kml"
                        onClick={() => {
                          onExportKml();
                          closeAll();
                        }}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                      >
                        <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                        <span>{lang === 'id' ? 'Google Earth (.kml)' : 'Google Earth (.kml)'}</span>
                      </button>
                    )}
                    {onExportKmz && (
                      <button
                        type="button"
                        data-testid="menu-export-kmz"
                        onClick={() => {
                          onExportKmz();
                          closeAll();
                        }}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                      >
                        <Globe className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                        <span>{lang === 'id' ? 'Google Earth Terkompresi (.kmz)' : 'Google Earth Archive (.kmz)'}</span>
                      </button>
                    )}
                    {onExportExecutivePdf && (
                      <button
                        type="button"
                        data-testid="menu-export-exec-pdf"
                        disabled={!hasSimulation}
                        onClick={() => {
                          onExportExecutivePdf();
                          closeAll();
                        }}
                        className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-2.5"
                      >
                        <FileText className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                        <span>{lang === 'id' ? 'Laporan Eksekutif (.pdf)' : 'Executive Report (.pdf)'}</span>
                      </button>
                    )}
                    <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                    <button
                      type="button"
                      onClick={() => {
                        onOpenMapPrint();
                        closeAll();
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs font-medium text-[#0E7490] dark:text-cyan-300 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <Printer className="w-3.5 h-3.5 text-[#0E7490] dark:text-cyan-400 shrink-0" />
                      <span>{lang === 'id' ? 'Layout Cetak Peta (PDF/PNG)...' : 'Map Print Layout (PDF/PNG)...'}</span>
                    </button>
                  </>
                );
              }

              return recentProjects.length === 0 ? (
                <div className="px-3 py-2 text-[11px] text-slate-400">
                  {lang === 'id' ? 'Belum ada riwayat tersimpan' : 'No recent files'}
                </div>
              ) : (
                recentProjects.slice(0, 6).map((rec) => (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => {
                      onLoadRecentProject(rec);
                      closeAll();
                    }}
                    className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 truncate"
                  >
                    {rec.name}.idpnet.json
                  </button>
                ))
              );
            };

            return (
              <div
                data-testid="file-dropdown-menu"
                onMouseLeave={() => {
                  if (isDesktopViewport) scheduleCloseSubmenu();
                }}
                className="ipn-menu-enter absolute left-0 top-full mt-1.5 w-[min(14.5rem,calc(100vw-1rem))] max-md:max-h-[calc(100dvh-6rem)] max-md:overflow-y-auto md:overflow-visible bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-slate-700/80 rounded-lg shadow-[0_14px_32px_-10px_rgba(15,23,42,0.22)] dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.78)] py-1.5 z-[720]"
              >
                {/* Proyek baru > */}
                <div
                  className="relative"
                  onMouseEnter={(e) => {
                    if (isDesktopViewport) openDesktopSubmenu('new', e.currentTarget);
                  }}
                >
                  <button
                    type="button"
                    data-testid="file-trigger-new"
                    aria-expanded={fileSubmenu === 'new'}
                    onClick={(e) => {
                      if (isDesktopViewport) {
                        openDesktopSubmenu('new', e.currentTarget.parentElement);
                      } else {
                        setFileSubmenu((cur) => (cur === 'new' ? null : 'new'));
                      }
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between ${
                      fileSubmenu === 'new'
                        ? 'bg-sky-50 dark:bg-slate-800 text-sky-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <FilePlus className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                      <span>{lang === 'id' ? 'Proyek baru' : 'New project'}</span>
                    </span>
                    <ChevronRight
                      className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                        !isDesktopViewport && fileSubmenu === 'new' ? 'rotate-90' : ''
                      }`}
                    />
                  </button>

                  {!isDesktopViewport && fileSubmenu === 'new' && (
                    <div className="mx-2 my-1 bg-sky-50/90 dark:bg-slate-800/70 border border-sky-200 dark:border-slate-700 rounded-lg py-1">
                      {renderSubmenuContent('new')}
                    </div>
                  )}
                </div>

                {/* Buka dari Disk / Manajer Lokal */}
                <button
                  type="button"
                  onMouseEnter={() => {
                    if (isDesktopViewport) {
                      clearHoverCloseTimer();
                      setFileSubmenu(null);
                      setSubmenuPos(null);
                    }
                  }}
                  onClick={() => {
                    onPickFromDisk();
                    setFileMenuOpen(false);
                    setFileSubmenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <FolderOpen className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                  <span>{lang === 'id' ? 'Buka File Lokal...' : 'Open local file...'}</span>
                </button>

                <button
                  type="button"
                  onMouseEnter={() => {
                    if (isDesktopViewport) {
                      clearHoverCloseTimer();
                      setFileSubmenu(null);
                      setSubmenuPos(null);
                    }
                  }}
                  onClick={() => {
                    onOpenLocalProjects();
                    setFileMenuOpen(false);
                    setFileSubmenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <History className="w-3.5 h-3.5 text-slate-500" />
                  <span>{lang === 'id' ? 'Draf & Templat Lokal' : 'Local drafts & templates'}</span>
                </button>

                <div className="my-1 border-t border-sky-100 dark:border-slate-800" />

                {/* Simpan & Simpan sebagai... */}
                <button
                  type="button"
                  onMouseEnter={() => {
                    if (isDesktopViewport) {
                      clearHoverCloseTimer();
                      setFileSubmenu(null);
                      setSubmenuPos(null);
                    }
                  }}
                  onClick={() => {
                    onSaveProject();
                    setFileMenuOpen(false);
                    setFileSubmenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <Save className="w-3.5 h-3.5 text-slate-500" />
                  <span>{lang === 'id' ? 'Simpan' : 'Save'}</span>
                </button>
                <button
                  type="button"
                  onMouseEnter={() => {
                    if (isDesktopViewport) {
                      clearHoverCloseTimer();
                      setFileSubmenu(null);
                      setSubmenuPos(null);
                    }
                  }}
                  onClick={() => {
                    onSaveAsProject();
                    setFileMenuOpen(false);
                    setFileSubmenu(null);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                >
                  <SaveAll className="w-3.5 h-3.5 text-slate-500" />
                  <span>{lang === 'id' ? 'Simpan sebagai...' : 'Save as...'}</span>
                </button>

                <div className="my-1 border-t border-sky-100 dark:border-slate-800" />

                {/* Impor > */}
                <div
                  className="relative"
                  onMouseEnter={(e) => {
                    if (isDesktopViewport) openDesktopSubmenu('import', e.currentTarget);
                  }}
                >
                  <button
                    type="button"
                    data-testid="file-trigger-import"
                    aria-expanded={fileSubmenu === 'import'}
                    onClick={(e) => {
                      if (isDesktopViewport) {
                        openDesktopSubmenu('import', e.currentTarget.parentElement);
                      } else {
                        setFileSubmenu((cur) => (cur === 'import' ? null : 'import'));
                      }
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between ${
                      fileSubmenu === 'import'
                        ? 'bg-sky-50 dark:bg-slate-800 text-sky-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Download className="w-3.5 h-3.5 text-slate-500" />
                      <span>{lang === 'id' ? 'Impor' : 'Import'}</span>
                    </span>
                    <ChevronRight
                      className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                        !isDesktopViewport && fileSubmenu === 'import' ? 'rotate-90' : ''
                      }`}
                    />
                  </button>

                  {!isDesktopViewport && fileSubmenu === 'import' && (
                    <div className="mx-2 my-1 bg-sky-50/90 dark:bg-slate-800/70 border border-sky-200 dark:border-slate-700 rounded-lg py-1">
                      {renderSubmenuContent('import')}
                    </div>
                  )}
                </div>

                {/* Ekspor > */}
                <div
                  className="relative"
                  onMouseEnter={(e) => {
                    if (isDesktopViewport) openDesktopSubmenu('export', e.currentTarget);
                  }}
                >
                  <button
                    type="button"
                    data-testid="file-trigger-export"
                    aria-expanded={fileSubmenu === 'export'}
                    onClick={(e) => {
                      if (isDesktopViewport) {
                        openDesktopSubmenu('export', e.currentTarget.parentElement);
                      } else {
                        setFileSubmenu((cur) => (cur === 'export' ? null : 'export'));
                      }
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between ${
                      fileSubmenu === 'export'
                        ? 'bg-sky-50 dark:bg-slate-800 text-sky-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Upload className="w-3.5 h-3.5 text-slate-500" />
                      <span>{lang === 'id' ? 'Ekspor' : 'Export'}</span>
                    </span>
                    <ChevronRight
                      className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                        !isDesktopViewport && fileSubmenu === 'export' ? 'rotate-90' : ''
                      }`}
                    />
                  </button>

                  {!isDesktopViewport && fileSubmenu === 'export' && (
                    <div className="mx-2 my-1 bg-sky-50/90 dark:bg-slate-800/70 border border-sky-200 dark:border-slate-700 rounded-lg py-1">
                      {renderSubmenuContent('export')}
                    </div>
                  )}
                </div>

                <div className="my-1 border-t border-sky-100 dark:border-slate-800" />

                {/* Terbaru > */}
                <div
                  className="relative"
                  onMouseEnter={(e) => {
                    if (isDesktopViewport) openDesktopSubmenu('recents', e.currentTarget);
                  }}
                >
                  <button
                    type="button"
                    data-testid="file-trigger-recents"
                    aria-expanded={fileSubmenu === 'recents'}
                    onClick={(e) => {
                      if (isDesktopViewport) {
                        openDesktopSubmenu('recents', e.currentTarget.parentElement);
                      } else {
                        setFileSubmenu((cur) => (cur === 'recents' ? null : 'recents'));
                      }
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between ${
                      fileSubmenu === 'recents'
                        ? 'bg-sky-50 dark:bg-slate-800 text-sky-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <History className="w-3.5 h-3.5 text-slate-500" />
                      <span>{lang === 'id' ? 'Terbaru (Lokal)' : 'Recents (Local)'}</span>
                    </span>
                    <ChevronRight
                      className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                        !isDesktopViewport && fileSubmenu === 'recents' ? 'rotate-90' : ''
                      }`}
                    />
                  </button>

                  {!isDesktopViewport && fileSubmenu === 'recents' && (
                    <div className="mx-2 my-1 bg-sky-50/90 dark:bg-slate-800/70 border border-sky-200 dark:border-slate-700 rounded-lg py-1">
                      {renderSubmenuContent('recents')}
                    </div>
                  )}
                </div>

                {/* Desktop (>= 768px) Right-Side Flyout via Portal with Invisible Hover Bridge */}
                {isDesktopViewport &&
                  fileSubmenu &&
                  submenuPos &&
                  typeof document !== 'undefined' &&
                  createPortal(
                    <div
                      ref={flyoutPortalRef}
                      data-testid="file-submenu-flyout"
                      onMouseEnter={clearHoverCloseTimer}
                      onMouseLeave={scheduleCloseSubmenu}
                      style={{
                        position: 'fixed',
                        top: `${submenuPos.top}px`,
                        left: `${submenuPos.left}px`,
                        zIndex: 740,
                      }}
                      className="pl-1.5 -ml-0.5"
                    >
                      <div
                        className={`ipn-menu-enter ${
                          fileSubmenu === 'export' || fileSubmenu === 'recents' ? 'w-56' : 'w-52'
                        } bg-white dark:bg-[#0D1422] border border-slate-200 dark:border-slate-700/80 rounded-lg shadow-[0_14px_32px_-10px_rgba(15,23,42,0.24)] dark:shadow-[0_18px_40px_-10px_rgba(0,0,0,0.82)] py-1.5`}
                      >
                        {renderSubmenuContent(fileSubmenu)}
                      </div>
                    </div>,
                    document.body
                  )}
              </div>
            );
          })()}
        </div>

        {/* Save Button */}
        <button
          type="button"
          onClick={onSaveProject}
          title={lang === 'id' ? 'Simpan Proyek ke Lokal' : 'Save Project Locally'}
          aria-label={lang === 'id' ? 'Simpan' : 'Save'}
          className="p-1 lg:p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded"
        >
          <Save className="w-4 h-4" />
        </button>

        {/* Allocate Customer Points */}
        <button
          type="button"
          onClick={onAllocateCustomers}
          title={lang === 'id' ? 'Alokasikan Titik Pelanggan ke Jaringan' : 'Allocate customer points'}
          aria-label={lang === 'id' ? 'Alokasikan titik pelanggan' : 'Allocate customer points'}
          className="p-1 lg:p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded"
        >
          <Crosshair className="w-4 h-4" />
        </button>

        <div className="h-4 w-px bg-sky-200/80 dark:bg-slate-700 mx-0.5 hidden lg:block" />

        {/* Undo / Redo */}
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title={lang === 'id' ? 'Urungkan (Ctrl+Z)' : 'Undo (Ctrl+Z)'}
          aria-label={lang === 'id' ? 'Urungkan' : 'Undo'}
          className="p-1 lg:p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded disabled:opacity-35"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title={lang === 'id' ? 'Ulangi (Ctrl+Y)' : 'Redo (Ctrl+Y)'}
          aria-label={lang === 'id' ? 'Ulangi' : 'Redo'}
          className="p-1 lg:p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded disabled:opacity-35"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <div className="h-4 w-px bg-sky-200/80 dark:bg-slate-700 mx-0.5 hidden lg:block" />

        {/* Operational Data Dropdown */}
        <div ref={opWrapRef} className="relative">
          <button
            type="button"
            onClick={() => {
              const nextOpen = !opMenuOpen;
              if (nextOpen && opWrapRef.current && typeof window !== 'undefined') {
                const rect = opWrapRef.current.getBoundingClientRect();
                const menuW = Math.min(224, window.innerWidth - 16);
                const overflowRight = rect.left + menuW - (window.innerWidth - 8);
                setOpMenuShiftPx(overflowRight > 0 ? -overflowRight : 0);
              }
              setOpMenuOpen(nextOpen);
              setFileMenuOpen(false);
            }}
            title={lang === 'id' ? 'Data Operasional & Pustaka' : 'Operational Data'}
            aria-label={lang === 'id' ? 'Data Operasional' : 'Operational Data'}
            className="flex items-center gap-0.5 lg:gap-1 px-1.5 lg:px-2 py-1 lg:py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded"
          >
            <Sliders className="w-4 h-4 text-sky-700 dark:text-cyan-400" />
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {opMenuOpen && (
            <div
              style={opMenuShiftPx !== 0 ? { transform: `translateX(${opMenuShiftPx}px)` } : undefined}
              className="ipn-menu-enter absolute left-0 top-full mt-1 w-[min(14rem,calc(100vw-1rem))] max-h-[calc(100dvh-6rem)] overflow-y-auto bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200 dark:border-slate-700 rounded-lg shadow-xl py-1 z-[720]"
            >
              {(
                [
                  { id: 'patterns', label: lang === 'id' ? 'Pola Waktu (Patterns)' : 'Patterns' },
                  { id: 'curves', label: lang === 'id' ? 'Kurva Pompa & Tangki' : 'Curves' },
                  { id: 'pumps', label: lang === 'id' ? 'Pustaka Pompa' : 'Pump Library' },
                  { id: 'pipes', label: lang === 'id' ? 'Pustaka Pipa' : 'Pipe Library' },
                  { id: 'controls', label: lang === 'id' ? 'Kontrol Sederhana' : 'Simple Controls' },
                  { id: 'rules', label: lang === 'id' ? 'Aturan Berbasis Rule ([RULES])' : 'Rule-Based Controls' },
                  { id: 'attributes', label: lang === 'id' ? 'Atribut Kustom' : 'Custom attributes' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onOpenOperational(item.id);
                    setOpMenuOpen(false);
                  }}
                  className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800"
                >
                  {item.label}
                </button>
              ))}
              <div className="my-1 border-t border-sky-100 dark:border-slate-800" />
              <button
                type="button"
                onClick={() => {
                  onOpenGeoreference();
                  setOpMenuOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-sky-700 dark:text-cyan-300 font-medium hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>{lang === 'id' ? 'Georeferensi Koordinat (.inp)' : 'Georeference Coordinates'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Data Tables & HGL Profile */}
        <button
          type="button"
          onClick={onOpenDataTables}
          title={lang === 'id' ? 'Tabel Data Aset' : 'Data tables'}
          aria-label={lang === 'id' ? 'Tabel Data' : 'Data tables'}
          className="p-1 lg:p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded"
        >
          <Table2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenHglProfile}
          title={lang === 'id' ? 'Profil Garis Energi (HGL)' : 'HGL profile'}
          aria-label={lang === 'id' ? 'Profil HGL' : 'HGL profile'}
          className="p-1 lg:p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded"
        >
          <LineChart className="w-4 h-4" />
        </button>

        <div className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 lg:mx-1 hidden lg:block" />

        {/* Demo Menu Button (Immediately Before Simulasikan) */}
        <button
          type="button"
          onClick={onOpenDemoModal}
          title={
            lang === 'id'
              ? 'Buka 15 Contoh Simulasi Belajar (Gravitasi, Pompa, Katup, Kualitas Air)'
              : 'Open 15 Learning Simulation Demos (Gravity, Pump, Valve, Water Quality)'
          }
          aria-label={lang === 'id' ? 'Demo' : 'Demo'}
          className="flex items-center gap-1 lg:gap-1.5 px-1.5 lg:px-2.5 py-1 text-[11px] lg:text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#131C2E] hover:bg-slate-50 dark:hover:bg-[#19243A] border border-slate-200/95 dark:border-slate-700/80 rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400"
        >
          <GraduationCap className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
          <span>Demo</span>
        </button>

        {/* Primary Simulasikan & Stop Simulation Controls */}
        {isSimulating ? (
          <div className="flex items-center gap-2 px-2 py-1 bg-white dark:bg-[#131C2E] border border-[#0E7490]/40 dark:border-cyan-500/40 rounded-md">
            <div className="flex items-center gap-2 text-[11px] font-mono text-slate-800 dark:text-cyan-200 tabular-nums whitespace-nowrap">
              <div className="w-14 sm:w-16 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-[#0E7490] to-cyan-400 transition-[width] duration-150"
                  style={{ width: `${Math.max(5, Math.min(100, simProgressPct))}%` }}
                />
              </div>
              <span className="font-semibold">{simProgressPct}%</span>
              <span className="hidden lg:inline text-slate-600 dark:text-slate-300 font-sans truncate max-w-[150px]">
                {simProgressLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={onStopSimulation}
              aria-label={lang === 'id' ? 'Hentikan Simulasi' : 'Stop Simulation'}
              className="flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded-md transition-colors duration-150 whitespace-nowrap"
            >
              <Square className="w-3 h-3 fill-current" />
              <span>{lang === 'id' ? 'Hentikan' : 'Stop'}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onRunSimulation}
            aria-label={lang === 'id' ? 'Simulasikan' : 'Simulate'}
            className="flex items-center gap-1 lg:gap-1.5 px-2 lg:px-2.5 py-1 text-[11px] lg:text-xs font-semibold text-white dark:text-slate-950 bg-[#0E7490] hover:bg-[#0B5E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 border border-[#0E7490] dark:border-cyan-400 rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400 focus-visible:ring-offset-1"
          >
            <Zap className="w-3.5 h-3.5 fill-current" />
            <span>{lang === 'id' ? 'Simulasikan' : 'Simulate'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSimSettings}
          title={lang === 'id' ? 'Pengaturan Simulasi' : 'Simulation settings'}
          aria-label={lang === 'id' ? 'Pengaturan Simulasi' : 'Simulation settings'}
          className="p-1 lg:p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/80 rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400"
        >
          <Settings className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenReport}
          disabled={!hasSimulation}
          title={lang === 'id' ? 'Laporan Simulasi' : 'View report'}
          aria-label={lang === 'id' ? 'Laporan Simulasi' : 'View report'}
          className="p-1 lg:p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/80 rounded-md transition-colors duration-150 disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400"
        >
          <FileText className="w-4 h-4" />
        </button>

        <button
          type="button"
          data-testid="toolbar-map-print-btn"
          onClick={onOpenMapPrint}
          title={lang === 'id' ? 'Layout Cetak Peta (PDF/PNG A4–A2)' : 'Map Print Layout (PDF/PNG A4–A2)'}
          aria-label={lang === 'id' ? 'Cetak Peta' : 'Print Map'}
          className="p-1 lg:p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0E7490] dark:hover:text-cyan-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/80 rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400"
        >
          <Printer className="w-4 h-4" />
        </button>

        {/* Inline EPS Time Browser (before AI Agent when 24h/EPS simulation is active) */}
        {timesteps.length > 1 && currentTs && (
          <>
            <div className="h-4 w-px bg-sky-200/80 dark:bg-slate-700 mx-0.5 hidden sm:block" />
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={onTogglePlayEps}
                aria-label={
                  isPlayingEps
                    ? lang === 'id'
                      ? 'Jeda'
                      : 'Pause'
                    : lang === 'id'
                      ? 'Putar EPS'
                      : 'Play EPS'
                }
                className="p-1.5 text-slate-700 dark:text-slate-200 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded"
              >
                {isPlayingEps ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={onCyclePlaySpeed}
                title={lang === 'id' ? 'Kecepatan pemutaran' : 'Playback speed'}
                className="px-1.5 py-1 text-[11px] font-mono text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded"
              >
                {playSpeed}x
              </button>
              <button
                type="button"
                disabled={timestepIndex <= 0}
                onClick={() => onChangeTimestepIndex(Math.max(0, timestepIndex - 1))}
                aria-label={lang === 'id' ? 'Langkah waktu sebelumnya' : 'Previous timestep'}
                className="p-1 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded disabled:opacity-35"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onChangeTimestepIndex((timestepIndex + 1) % timesteps.length)}
                aria-label={lang === 'id' ? 'Langkah waktu berikutnya' : 'Next timestep'}
                className="p-1 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <select
                aria-label={lang === 'id' ? 'Pilih jam simulasi' : 'Select simulation timestep'}
                value={timestepIndex}
                onChange={(e) => onChangeTimestepIndex(Number(e.target.value))}
                className="ml-0.5 px-1.5 py-0.5 text-xs font-mono bg-white dark:bg-slate-800 border border-sky-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-200"
              >
                {timesteps.map((t, i) => (
                  <option key={t.timeLabel} value={i}>
                    {t.timeLabel}
                  </option>
                ))}
              </select>
            </div>
            <div className="h-4 w-px bg-sky-200/80 dark:bg-slate-700 mx-0.5 hidden sm:block" />
          </>
        )}

        {showAiAgent && onToggleAiAgent && (
          <button
            type="button"
            onClick={onToggleAiAgent}
            aria-pressed={aiAgentOpen}
            title={
              lang === 'id'
                ? 'Indopanet AI Agent (Khusus Web)'
                : 'Indopanet AI Agent (Web Only)'
            }
            aria-label={lang === 'id' ? 'AI Agent' : 'AI Agent'}
            className={`flex items-center gap-1 lg:gap-1.5 px-1.5 lg:px-2.5 py-1 text-[11px] lg:text-xs font-medium rounded-md border transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400 ${
              aiAgentOpen
                ? 'bg-slate-900 dark:bg-cyan-500/20 text-white dark:text-cyan-200 border-slate-900 dark:border-cyan-400/60'
                : 'text-slate-700 dark:text-slate-200 bg-white dark:bg-[#131C2E] hover:bg-slate-50 dark:hover:bg-[#19243A] border-slate-200/95 dark:border-slate-700/80'
            }`}
          >
            <Bot className={`w-3.5 h-3.5 shrink-0 ${aiAgentOpen ? 'text-cyan-400' : 'text-[#0E7490] dark:text-cyan-400'}`} />
            <span>AI Agent</span>
          </button>
        )}

        {onOpenCloudCollab && (
          <button
            type="button"
            data-testid="toolbar-cloud-collab-btn"
            onClick={onOpenCloudCollab}
            title={
              cloudConnected && cloudSyncState === 'error'
                ? lang === 'id'
                  ? `Gagal sinkronisasi${cloudPendingCount > 0 ? ` (${cloudPendingCount} tertunda)` : ''} — klik untuk coba lagi`
                  : `Sync failed${cloudPendingCount > 0 ? ` (${cloudPendingCount} pending)` : ''} — click to retry`
                : cloudConnected && cloudSyncState === 'offline'
                  ? lang === 'id'
                    ? `Offline — ${cloudPendingCount} perubahan menunggu koneksi`
                    : `Offline — ${cloudPendingCount} change(s) waiting for connection`
                  : cloudConnected && cloudSyncState === 'syncing'
                    ? lang === 'id'
                      ? 'Menyinkronkan ke cloud...'
                      : 'Syncing to cloud...'
                    : lang === 'id'
                      ? 'Kolaborasi Cloud & Sinkronisasi Tim (Opsional — Local-First tetap default)'
                      : 'Cloud Collaboration & Team Sync (Optional — Local-First remains default)'
            }
            aria-label={lang === 'id' ? 'Kolaborasi Cloud' : 'Cloud Collaboration'}
            className={`flex items-center gap-1 lg:gap-1.5 px-1.5 lg:px-2.5 py-1 text-[11px] lg:text-xs font-medium rounded-md border transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400 ${
              cloudConnected && cloudSyncState === 'error'
                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-300 dark:border-rose-800/70'
                : cloudConnected && cloudSyncState === 'offline'
                  ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-300 dark:border-amber-800/70'
                  : cloudConnected
                    ? 'bg-sky-50 dark:bg-cyan-500/15 text-[#0E7490] dark:text-cyan-300 border-[#0E7490]/50 dark:border-cyan-400/50'
                    : 'text-slate-700 dark:text-slate-200 bg-white dark:bg-[#131C2E] hover:bg-slate-50 dark:hover:bg-[#19243A] border-slate-200/95 dark:border-slate-700/80'
            }`}
          >
            <Cloud
              className={`w-3.5 h-3.5 shrink-0 ${
                cloudConnected && cloudSyncState === 'error'
                  ? 'text-rose-600 dark:text-rose-400'
                  : cloudConnected && cloudSyncState === 'offline'
                    ? 'text-amber-600 dark:text-amber-400'
                    : cloudConnected
                      ? 'text-[#0E7490] dark:text-cyan-400'
                      : 'text-slate-500 dark:text-slate-400'
              }`}
            />
            <span className="hidden sm:inline">Cloud</span>
            {cloudConnected && (
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                  cloudSyncState === 'error'
                    ? 'bg-rose-500'
                    : cloudSyncState === 'offline'
                      ? 'bg-amber-500'
                      : cloudSyncState === 'syncing'
                        ? 'bg-cyan-500'
                        : 'bg-emerald-500'
                }`}
              />
            )}
            {cloudConnected && cloudPendingCount > 0 ? (
              <span className="text-[10px] font-mono tabular-nums">{cloudPendingCount}</span>
            ) : (
              cloudConnected &&
              cloudPeerCount > 0 && (
                <span className="text-[10px] font-mono tabular-nums">{cloudPeerCount}</span>
              )
            )}
          </button>
        )}
      </div>

      {/* Right Toolbar Group: Search + Panel Toggles */}
      <div className="flex items-center gap-0.5 lg:gap-1 shrink-0 ml-auto">
        <button
          type="button"
          onClick={onOpenSearch}
          title={lang === 'id' ? 'Cari aset (Ctrl+K)' : 'Search assets (Ctrl+K)'}
          aria-label={lang === 'id' ? 'Cari aset' : 'Search assets'}
          className="p-1 lg:p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/80 rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400"
        >
          <Search className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleLeftPanel}
          title={lang === 'id' ? 'Tampilkan/sembunyikan panel kiri' : 'Toggle left panel'}
          aria-label={lang === 'id' ? 'Panel kiri' : 'Toggle left panel'}
          aria-pressed={leftPanelOpen}
          className={`p-1 lg:p-1.5 rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400 ${
            leftPanelOpen
              ? 'bg-white dark:bg-[#162235] text-[#0E7490] dark:text-cyan-400 border border-slate-200 dark:border-slate-700'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/80'
          }`}
        >
          <PanelLeft className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleBottomPanel}
          title={lang === 'id' ? 'Tampilkan/sembunyikan panel bawah' : 'Toggle bottom panel'}
          aria-label={lang === 'id' ? 'Panel bawah' : 'Toggle bottom panel'}
          aria-pressed={bottomPanelOpen}
          className={`p-1 lg:p-1.5 rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400 ${
            bottomPanelOpen
              ? 'bg-white dark:bg-[#162235] text-[#0E7490] dark:text-cyan-400 border border-slate-200 dark:border-slate-700'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/80'
          }`}
        >
          <PanelBottom className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleRightPanel}
          title={lang === 'id' ? 'Tampilkan/sembunyikan panel kanan' : 'Toggle side panel'}
          aria-label={lang === 'id' ? 'Panel kanan' : 'Toggle side panel'}
          aria-pressed={rightPanelOpen}
          className={`p-1 lg:p-1.5 rounded-md transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E7490] dark:focus-visible:ring-cyan-400 ${
            rightPanelOpen
              ? 'bg-white dark:bg-[#162235] text-[#0E7490] dark:text-cyan-400 border border-slate-200 dark:border-slate-700'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800/80'
          }`}
        >
          <PanelRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
});
