import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Download,
  FileCode2,
  FilePlus,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  GitBranch,
  Globe,
  History,
  Home,
  LineChart,
  MapPin,
  PanelBottom,
  PanelLeft,
  PanelRight,
  Pause,
  Play,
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
  onImportZonesFile: (file: File) => void;
  onImportSensorFiles: (files: File[]) => void;
  onOpenGeoreference: () => void;
  onExportInp: () => void;
  onExportScenarioAsProject: () => void;
  onExportGeoJson: () => void;
  onExportCsv: () => void;
  onExportXlsx: () => void;
  onAllocateCustomers: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenOperational: (tab: OperationalTab) => void;
  onOpenDataTables: () => void;
  onOpenHglProfile: () => void;
  onRunSimulation: () => void;
  onStopSimulation: () => void;
  onOpenSimSettings: () => void;
  onOpenReport: () => void;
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
}

type FileSubmenu = 'new' | 'import' | 'export' | 'recents' | null;

export const ActionToolbar: React.FC<ActionToolbarProps> = ({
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
  onImportZonesFile,
  onImportSensorFiles,
  onOpenGeoreference,
  onExportInp,
  onExportScenarioAsProject,
  onExportGeoJson,
  onExportCsv,
  onExportXlsx,
  onAllocateCustomers,
  onUndo,
  onRedo,
  onOpenOperational,
  onOpenDataTables,
  onOpenHglProfile,
  onRunSimulation,
  onStopSimulation,
  onOpenSimSettings,
  onOpenReport,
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
}) => {
  const [fileMenuOpen, setFileMenuOpen] = useState(false);
  const [fileSubmenu, setFileSubmenu] = useState<FileSubmenu>(null);
  const [opMenuOpen, setOpMenuOpen] = useState(false);

  const fileWrapRef = useRef<HTMLDivElement | null>(null);
  const opWrapRef = useRef<HTMLDivElement | null>(null);

  const inpRef = useRef<HTMLInputElement | null>(null);
  const geoRef = useRef<HTMLInputElement | null>(null);
  const zoneGeoRef = useRef<HTMLInputElement | null>(null);
  const sensorRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (fileWrapRef.current && !fileWrapRef.current.contains(target)) {
        setFileMenuOpen(false);
        setFileSubmenu(null);
      }
      if (opWrapRef.current && !opWrapRef.current.contains(target)) {
        setOpMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocDown);
    return () => document.removeEventListener('mousedown', onDocDown);
  }, []);

  const currentTs = timesteps[timestepIndex] ?? timesteps[0];

  return (
    <div className="min-h-10 sm:h-10 shrink-0 bg-sky-50/90 dark:bg-slate-900/95 backdrop-blur-md border-b border-sky-200/80 dark:border-sky-900/60 px-2 sm:px-3 py-1 sm:py-0 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2 z-[610] select-none overflow-visible">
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
        accept=".geojson,.json,.indopanet.json,.ejsdb"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImportGeoJsonFile(f);
          e.target.value = '';
        }}
      />
      <input
        ref={zoneGeoRef}
        type="file"
        accept=".geojson,.json"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onImportZonesFile(f);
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
      <div className="flex flex-wrap items-center gap-0.5 sm:gap-1 min-w-0">
        {/* File Dropdown (1:1 epanet-js nested submenus + 100% local disk) */}
        <div ref={fileWrapRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setFileMenuOpen((v) => !v);
              setFileSubmenu(null);
              setOpMenuOpen(false);
            }}
            aria-label={lang === 'id' ? 'Menu Berkas' : 'File menu'}
            className={`flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded transition-colors ${
              fileMenuOpen
                ? 'bg-sky-100 dark:bg-slate-800 text-sky-900 dark:text-white'
                : 'text-slate-700 dark:text-slate-200 hover:bg-sky-100/70 dark:hover:bg-slate-800'
            }`}
          >
            <FolderOpen className="w-4 h-4 text-sky-700 dark:text-cyan-400" />
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {fileMenuOpen && (
            <div className="absolute left-0 top-full mt-1 w-56 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200 dark:border-slate-700 rounded-lg shadow-xl py-1.5 z-[750]">
              {/* Proyek baru > */}
              <div className="relative" onMouseEnter={() => setFileSubmenu('new')}>
                <button
                  type="button"
                  onClick={() => setFileSubmenu('new')}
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
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {fileSubmenu === 'new' && (
                  <div className="sm:absolute sm:left-full sm:top-0 sm:ml-1 sm:w-52 max-sm:mx-2 max-sm:my-1 max-sm:bg-sky-50 max-sm:dark:bg-slate-800/60 bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 rounded-lg sm:shadow-xl py-1.5 z-[760]">
                    <button
                      type="button"
                      onClick={() => {
                        onNewProject();
                        setFileMenuOpen(false);
                        setFileSubmenu(null);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <FileText className="w-3.5 h-3.5 text-slate-500" />
                      <span>{lang === 'id' ? 'Proyek kosong' : 'Blank project'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenModelBuilder();
                        setFileMenuOpen(false);
                        setFileSubmenu(null);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <Globe className="w-3.5 h-3.5 text-slate-500" />
                      <span>{lang === 'id' ? 'Dari data GIS' : 'From GIS data'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        inpRef.current?.click();
                        setFileMenuOpen(false);
                        setFileSubmenu(null);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <FileCode2 className="w-3.5 h-3.5 text-slate-500" />
                      <span>{lang === 'id' ? 'Dari EPANET INP' : 'From EPANET INP'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Buka dari Disk / Manajer Lokal */}
              <button
                type="button"
                onMouseEnter={() => setFileSubmenu(null)}
                onClick={() => {
                  onPickFromDisk();
                  setFileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
              >
                <FolderOpen className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                <span>{lang === 'id' ? 'Buka File Lokal...' : 'Open local file...'}</span>
              </button>

              <button
                type="button"
                onMouseEnter={() => setFileSubmenu(null)}
                onClick={() => {
                  onOpenLocalProjects();
                  setFileMenuOpen(false);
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
                onMouseEnter={() => setFileSubmenu(null)}
                onClick={() => {
                  onSaveProject();
                  setFileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
              >
                <Save className="w-3.5 h-3.5 text-slate-500" />
                <span>{lang === 'id' ? 'Simpan' : 'Save'}</span>
              </button>
              <button
                type="button"
                onMouseEnter={() => setFileSubmenu(null)}
                onClick={() => {
                  onSaveAsProject();
                  setFileMenuOpen(false);
                }}
                className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
              >
                <SaveAll className="w-3.5 h-3.5 text-slate-500" />
                <span>{lang === 'id' ? 'Simpan sebagai...' : 'Save as...'}</span>
              </button>

              <div className="my-1 border-t border-sky-100 dark:border-slate-800" />

              {/* Impor > */}
              <div className="relative" onMouseEnter={() => setFileSubmenu('import')}>
                <button
                  type="button"
                  onClick={() => setFileSubmenu('import')}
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
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {fileSubmenu === 'import' && (
                  <div className="sm:absolute sm:left-full sm:top-0 sm:ml-1 sm:w-52 max-sm:mx-2 max-sm:my-1 max-sm:bg-sky-50 max-sm:dark:bg-slate-800/60 bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 rounded-lg sm:shadow-xl py-1.5 z-[760]">
                    <button
                      type="button"
                      onClick={() => {
                        onOpenCustomerImportWizard();
                        setFileMenuOpen(false);
                        setFileSubmenu(null);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <Home className="w-3.5 h-3.5 text-slate-500" />
                      <span>{lang === 'id' ? 'Titik pelanggan' : 'Customer points'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        zoneGeoRef.current?.click();
                        setFileMenuOpen(false);
                        setFileSubmenu(null);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <MapPin className="w-3.5 h-3.5 text-slate-500" />
                      <span>{lang === 'id' ? 'Zona' : 'Zones'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sensorRef.current?.click();
                        setFileMenuOpen(false);
                        setFileSubmenu(null);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <Radio className="w-3.5 h-3.5 text-slate-500" />
                      <span>{lang === 'id' ? 'Data sensor (.csv/.json/.zip)' : 'Sensor data (.csv/.json/.zip)'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenGeoreference();
                        setFileMenuOpen(false);
                        setFileSubmenu(null);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <Compass className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400" />
                      <span>{lang === 'id' ? 'Georeferensi (.inp → WGS84)' : 'Georeference (.inp → WGS84)'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Ekspor > */}
              <div className="relative" onMouseEnter={() => setFileSubmenu('export')}>
                <button
                  type="button"
                  onClick={() => setFileSubmenu('export')}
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
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {fileSubmenu === 'export' && (
                  <div className="sm:absolute sm:left-full sm:top-0 sm:ml-1 sm:w-56 max-sm:mx-2 max-sm:my-1 max-sm:bg-sky-50 max-sm:dark:bg-slate-800/60 bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 rounded-lg sm:shadow-xl py-1.5 z-[760]">
                    <button
                      type="button"
                      onClick={() => {
                        onExportInp();
                        setFileMenuOpen(false);
                        setFileSubmenu(null);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <FileCode2 className="w-3.5 h-3.5 text-slate-500" />
                      <span>EPANET INP</span>
                    </button>
                    <button
                      type="button"
                      disabled={!hasActiveScenario}
                      onClick={() => {
                        onExportScenarioAsProject();
                        setFileMenuOpen(false);
                        setFileSubmenu(null);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-2.5"
                    >
                      <GitBranch className="w-3.5 h-3.5 text-slate-500" />
                      <span>{lang === 'id' ? 'Skenario sebagai proyek' : 'Scenario as project'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onExportGeoJson();
                        setFileMenuOpen(false);
                        setFileSubmenu(null);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <FileText className="w-3.5 h-3.5 text-slate-500" />
                      <span>{lang === 'id' ? 'Data aset GeoJSON...' : 'Asset data GeoJSON...'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!hasSimulation}
                      onClick={() => {
                        onExportCsv();
                        setFileMenuOpen(false);
                        setFileSubmenu(null);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-2.5"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-slate-500" />
                      <span>{lang === 'id' ? 'Hasil simulasi CSV' : 'Simulation results CSV'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={!hasSimulation}
                      onClick={() => {
                        onExportXlsx();
                        setFileMenuOpen(false);
                        setFileSubmenu(null);
                      }}
                      className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 disabled:opacity-40 flex items-center gap-2.5"
                    >
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                      <span>{lang === 'id' ? 'Workbook Excel (.xlsx)' : 'Excel Workbook (.xlsx)'}</span>
                    </button>
                  </div>
                )}
              </div>

              <div className="my-1 border-t border-sky-100 dark:border-slate-800" />

              {/* Terbaru > */}
              <div className="relative" onMouseEnter={() => setFileSubmenu('recents')}>
                <button
                  type="button"
                  onClick={() => setFileSubmenu('recents')}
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
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {fileSubmenu === 'recents' && (
                  <div className="sm:absolute sm:left-full sm:top-0 sm:ml-1 sm:w-60 max-sm:mx-2 max-sm:my-1 max-sm:bg-sky-50 max-sm:dark:bg-slate-800/60 bg-white dark:bg-slate-900 border border-sky-200 dark:border-slate-700 rounded-lg sm:shadow-xl py-1.5 z-[760]">
                    {recentProjects.length === 0 ? (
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
                            setFileMenuOpen(false);
                            setFileSubmenu(null);
                          }}
                          className="w-full text-left px-3 py-1.5 text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-50 dark:hover:bg-slate-800 truncate"
                        >
                          {rec.name}.indopanet.json
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Save Button */}
        <button
          type="button"
          onClick={onSaveProject}
          title={lang === 'id' ? 'Simpan Proyek ke Lokal' : 'Save Project Locally'}
          aria-label={lang === 'id' ? 'Simpan' : 'Save'}
          className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded"
        >
          <Save className="w-4 h-4" />
        </button>

        {/* Allocate Customer Points */}
        <button
          type="button"
          onClick={onAllocateCustomers}
          title={lang === 'id' ? 'Alokasikan Titik Pelanggan ke Jaringan' : 'Allocate customer points'}
          aria-label={lang === 'id' ? 'Alokasikan titik pelanggan' : 'Allocate customer points'}
          className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded"
        >
          <Crosshair className="w-4 h-4" />
        </button>

        <div className="h-4 w-px bg-sky-200/80 dark:bg-slate-700 mx-0.5 hidden sm:block" />

        {/* Undo / Redo */}
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded disabled:opacity-35"
        >
          <Undo2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Y)"
          aria-label="Redo"
          className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded disabled:opacity-35"
        >
          <Redo2 className="w-4 h-4" />
        </button>

        <div className="h-4 w-px bg-sky-200/80 dark:bg-slate-700 mx-0.5 hidden sm:block" />

        {/* Operational Data Dropdown */}
        <div ref={opWrapRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setOpMenuOpen((v) => !v);
              setFileMenuOpen(false);
            }}
            title={lang === 'id' ? 'Data Operasional & Pustaka' : 'Operational Data'}
            aria-label={lang === 'id' ? 'Data Operasional' : 'Operational Data'}
            className="flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded"
          >
            <Sliders className="w-4 h-4 text-sky-700 dark:text-cyan-400" />
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>

          {opMenuOpen && (
            <div className="absolute left-0 top-full mt-1 w-56 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-sky-200 dark:border-slate-700 rounded-lg shadow-xl py-1 z-[750]">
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
          className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded"
        >
          <Table2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenHglProfile}
          title={lang === 'id' ? 'Profil Garis Energi (HGL)' : 'HGL profile'}
          aria-label={lang === 'id' ? 'Profil HGL' : 'HGL profile'}
          className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded"
        >
          <LineChart className="w-4 h-4" />
        </button>

        <div className="h-4 w-px bg-sky-200/80 dark:bg-slate-700 mx-0.5 hidden sm:block" />

        {/* Primary Simulasikan & Stop Simulation Controls */}
        {isSimulating ? (
          <div className="flex items-center gap-2 px-2 py-1 bg-sky-100/90 dark:bg-sky-950/70 border border-sky-300 dark:border-sky-700 rounded-md">
            <div className="flex items-center gap-2 text-[11px] font-mono text-sky-900 dark:text-cyan-200 tabular-nums whitespace-nowrap">
              <div className="w-14 sm:w-16 h-1.5 bg-sky-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-sky-500 to-cyan-400 transition-all duration-150"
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
              className="flex items-center gap-1 px-2 py-0.5 text-[11px] font-semibold bg-rose-600 hover:bg-rose-700 text-white rounded transition-colors whitespace-nowrap"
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
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-sky-900 dark:text-cyan-100 bg-sky-100/80 dark:bg-sky-950/50 hover:bg-sky-200/80 dark:hover:bg-sky-900/60 border border-sky-300/80 dark:border-sky-800/70 rounded transition-colors whitespace-nowrap shrink-0"
          >
            <Zap className="w-3.5 h-3.5 text-sky-600 dark:text-cyan-400 fill-cyan-400/40" />
            <span>{lang === 'id' ? 'Simulasikan' : 'Simulate'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSimSettings}
          title={lang === 'id' ? 'Pengaturan Simulasi' : 'Simulation settings'}
          aria-label={lang === 'id' ? 'Pengaturan Simulasi' : 'Simulation settings'}
          className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded"
        >
          <Settings className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onOpenReport}
          disabled={!hasSimulation}
          title={lang === 'id' ? 'Laporan Simulasi' : 'View report'}
          aria-label={lang === 'id' ? 'Laporan Simulasi' : 'View report'}
          className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded disabled:opacity-35"
        >
          <FileText className="w-4 h-4" />
        </button>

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
            className={`flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded border transition-colors whitespace-nowrap shrink-0 ${
              aiAgentOpen
                ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                : 'text-sky-900 dark:text-cyan-100 bg-sky-100/70 dark:bg-sky-950/50 hover:bg-sky-200/80 dark:hover:bg-sky-900/60 border-sky-300/80 dark:border-sky-800/70'
            }`}
          >
            <Bot className="w-3.5 h-3.5 text-current shrink-0" />
            <span>AI Agent</span>
          </button>
        )}

        {/* Inline EPS Time Browser */}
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
          </>
        )}
      </div>

      {/* Right Toolbar Group: Search + Panel Toggles */}
      <div className="flex items-center gap-1 shrink-0 ml-auto">
        <button
          type="button"
          onClick={onOpenSearch}
          title={lang === 'id' ? 'Cari aset (Ctrl+K)' : 'Search assets (Ctrl+K)'}
          aria-label={lang === 'id' ? 'Cari aset' : 'Search assets'}
          className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800 rounded"
        >
          <Search className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={onToggleLeftPanel}
          title={lang === 'id' ? 'Tampilkan/sembunyikan panel kiri' : 'Toggle left panel'}
          aria-label={lang === 'id' ? 'Panel kiri' : 'Toggle left panel'}
          aria-pressed={leftPanelOpen}
          className={`p-1.5 rounded transition-colors ${
            leftPanelOpen
              ? 'bg-sky-200/80 dark:bg-sky-900/50 text-sky-800 dark:text-cyan-300'
              : 'text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800'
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
          className={`p-1.5 rounded transition-colors ${
            bottomPanelOpen
              ? 'bg-sky-200/80 dark:bg-sky-900/50 text-sky-800 dark:text-cyan-300'
              : 'text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800'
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
          className={`p-1.5 rounded transition-colors ${
            rightPanelOpen
              ? 'bg-sky-200/80 dark:bg-sky-900/50 text-sky-800 dark:text-cyan-300'
              : 'text-slate-600 dark:text-slate-300 hover:bg-sky-100/70 dark:hover:bg-slate-800'
          }`}
        >
          <PanelRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
