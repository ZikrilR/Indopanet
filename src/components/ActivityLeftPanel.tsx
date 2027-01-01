import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSyncSpin } from '../hooks/useSyncSpin';
import { usePanelResize } from '../hooks/usePanelResize';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Braces,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Crosshair,
  Edit3,
  GitFork,
  Layers,
  ListChecks,
  Maximize2,
  Play,
  Plus,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Sliders,
  Sparkles,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  AssetSelectionItem,
  HydraulicNetwork,
  MapBookmark,
  NetworkReviewReport,
  ReviewIssue,
  SelectionSetRecord,
  SimulationResult,
} from '../engine/types';
import {
  createDefaultSpamCriteria,
  runSpamComplianceAudit,
  SpamAuditCriteria,
} from '../engine/spamComplianceAndSizing';
import {
  computeZoneSummaries,
  INDOPANET_EXAMPLE_SCRIPTS,
  generateScriptFromPrompt,
} from '../engine/reviewAndTools';
import { runNetworkReviewAsync } from '../engine/topologyWorkerClient';
import {
  computeConnectivitySubnetworks,
  ConnectivitySubnetwork,
} from '../engine/nodeSnapTopology';
import {
  applyNetworkSkeletonization,
  createDefaultSkeletonizationOptions,
  previewSkeletonization,
  SkeletonizationOptions,
} from '../engine/networkSkeletonization';
import { OperationalTab } from './ActionToolbar';

export type LeftActivityTab = 'map' | 'review' | 'collections' | 'scripts';

export interface ActivityLeftPanelProps {
  lang: 'id' | 'en';
  isOpen: boolean;
  activeTab: LeftActivityTab;
  onChangeTab: (tab: LeftActivityTab) => void;
  onToggleOpen: (open: boolean) => void;
  network: HydraulicNetwork;
  selectedAssets: AssetSelectionItem[];
  scriptCode: string;
  onChangeScriptCode: (code: string) => void;
  onRunScript: (code?: string, title?: string) => void;
  hasScriptOutput?: boolean;
  onOpenScriptModal?: () => void;
  onFocusIssue: (issue: ReviewIssue) => void;
  onSelectSubnetwork?: (subnet: ConnectivitySubnetwork) => void;
  onSelectZone: (zoneName: string) => void;
  onSelectAsset: (kind: 'node' | 'link', id: string) => void;
  onFocusCoords: (lat: number, lng: number, zoom?: number) => void;
  onOpenOperational: (tab: OperationalTab) => void;
  onSaveSelectionSet: (name: string) => void;
  onApplySelectionSet: (set: SelectionSetRecord) => void;
  onRenameSelectionSet: (id: string, name: string) => void;
  onDeleteSelectionSet: (id: string) => void;
  onSaveBookmark: (name: string) => void;
  onFocusBookmark: (bm: MapBookmark) => void;
  onDeleteBookmark: (id: string) => void;
  externalReviewTrigger?: number;
  onNotify?: (message: string) => void;
  simResult?: SimulationResult | null;
  timestepIndex?: number;
  spamCriteria?: SpamAuditCriteria;
  onChangeSpamCriteria?: (next: SpamAuditCriteria) => void;
  onOpenPipeAutoSizing?: () => void;
  onUpdateNetwork?: (updater: (prev: HydraulicNetwork) => HydraulicNetwork) => void;
  mapPanelContent?: React.ReactNode;
}

export const ActivityLeftPanel: React.FC<ActivityLeftPanelProps> = React.memo(({
  lang,
  isOpen,
  activeTab,
  onChangeTab,
  onToggleOpen,
  network,
  selectedAssets,
  scriptCode,
  onChangeScriptCode,
  onRunScript,
  hasScriptOutput = false,
  onOpenScriptModal,
  onFocusIssue,
  onSelectSubnetwork,
  onSelectZone,
  onSelectAsset,
  onFocusCoords,
  onOpenOperational,
  onSaveSelectionSet,
  onApplySelectionSet,
  onRenameSelectionSet,
  onDeleteSelectionSet,
  onSaveBookmark,
  onFocusBookmark,
  onDeleteBookmark,
  externalReviewTrigger = 0,
  onNotify,
  simResult = null,
  timestepIndex = 0,
  spamCriteria,
  onChangeSpamCriteria,
  onOpenPipeAutoSizing,
  onUpdateNetwork,
  mapPanelContent,
}) => {
  const [localSpamCriteria, setLocalSpamCriteria] = useState<SpamAuditCriteria>(() =>
    createDefaultSpamCriteria()
  );
  const effectiveSpamCriteria = spamCriteria ?? localSpamCriteria;
  const updateSpamCriteria = (patch: Partial<SpamAuditCriteria>) => {
    const next = { ...effectiveSpamCriteria, ...patch };
    if (onChangeSpamCriteria) onChangeSpamCriteria(next);
    else setLocalSpamCriteria(next);
  };
  const { triggerSpin, isSpinning } = useSyncSpin(700);
  const [proximityTolM, setProximityTolM] = useState(12);
  const [reviewReport, setReviewReport] = useState<NetworkReviewReport | null>(null);
  const [expandedCategory, setExpandedCategory] = useState<string | null>('orphan');
  const [connectivityDrilldown, setConnectivityDrilldown] = useState(false);
  const [activeSubnetId, setActiveSubnetId] = useState<string | null>(null);
  const [examplesExpanded, setExamplesExpanded] = useState(true);
  const [nlPrompt, setNlPrompt] = useState('');
  const [assistantNote, setAssistantNote] = useState<string | null>(null);
  const [newSelName, setNewSelName] = useState('');
  const [editingSelId, setEditingSelId] = useState<string | null>(null);
  const [editingSelName, setEditingSelName] = useState('');
  const [newBookmarkName, setNewBookmarkName] = useState('');
  const [skelOpts, setSkelOpts] = useState<SkeletonizationOptions>(() =>
    createDefaultSkeletonizationOptions()
  );

  const skelPreview = useMemo(
    () =>
      isOpen && activeTab === 'review' && expandedCategory === 'skeletonization'
        ? previewSkeletonization(network, skelOpts)
        : null,
    [isOpen, activeTab, expandedCategory, network, skelOpts]
  );

  const zones = useMemo(
    () => (isOpen && activeTab === 'collections' ? computeZoneSummaries(network) : []),
    [isOpen, activeTab, network]
  );
  const customerList = useMemo(
    () => (isOpen && activeTab === 'collections' ? Object.values(network.customerPoints ?? {}) : []),
    [isOpen, activeTab, network.customerPoints]
  );

  // Live sub-networks list that recalculates immediately whenever topology changes
  const connectivitySubnetworks = useMemo(
    () => (isOpen && activeTab === 'review' ? computeConnectivitySubnetworks(network) : []),
    [isOpen, activeTab, network]
  );

  const unsuppliedSubnetworkCount = useMemo(
    () => connectivitySubnetworks.filter((s) => !s.hasSupplySource).length,
    [connectivitySubnetworks]
  );

  const reviewReqIdRef = useRef(0);
  const leftResize = usePanelResize({
    storageKey: 'indopanet_left_panel_width',
    defaultSize: 288,
    minSize: 224,
    maxSize: 440,
    direction: 'left-to-right',
  });

  const executeReviewAsync = (
    opts?: {
      cat?: string;
      notify?: boolean;
      autoExpandFirst?: boolean;
    }
  ) => {
    const reqId = ++reviewReqIdRef.current;
    void runNetworkReviewAsync(network, proximityTolM, lang).then((rep) => {
      if (reviewReqIdRef.current !== reqId) return;
      setReviewReport(rep);
      if (opts?.cat === 'connectivity') {
        setConnectivityDrilldown(true);
      } else if (opts?.cat) {
        setExpandedCategory(opts.cat);
      }
      if (opts?.autoExpandFirst) {
        if (rep.orphans.length > 0) setExpandedCategory('orphan');
        else if (rep.disconnectedSubnets.length > 0) {
          setExpandedCategory('connectivity');
          setConnectivityDrilldown(true);
        } else if (rep.crossingPipes.length > 0) setExpandedCategory('crossing');
        else if (rep.proximity.length > 0) setExpandedCategory('proximity');
      }
      if (opts?.notify) {
        const total =
          rep.orphans.length +
          rep.proximity.length +
          rep.crossingPipes.length +
          rep.disconnectedSubnets.length +
          rep.attributeIssues.length;
        onNotify?.(
          lang === 'en'
            ? `Network review synced (${total} finding${total === 1 ? '' : 's'}).`
            : `Tinjauan jaringan diperiksa (${total} temuan).`
        );
      }
    });
  };

  const handleRunReview = (cat?: string) => {
    executeReviewAsync({ cat });
  };

  // Auto-refresh review results live in background Web Worker when network edits or locale switch occur
  useEffect(() => {
    if (!isOpen || activeTab !== 'review' || !reviewReport) return;
    const timer = window.setTimeout(() => {
      executeReviewAsync();
    }, 120);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [network, proximityTolM, isOpen, activeTab, lang]);

  useEffect(() => {
    if (externalReviewTrigger <= 0) return;
    executeReviewAsync({ autoExpandFirst: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalReviewTrigger]);

  const spamAudit = useMemo(
    () =>
      isOpen && activeTab === 'review'
        ? runSpamComplianceAudit(network, simResult, timestepIndex, effectiveSpamCriteria, lang)
        : null,
    [isOpen, activeTab, network, simResult, timestepIndex, effectiveSpamCriteria, lang]
  );

  const reviewSections = useMemo(() => {
    const r = reviewReport;
    return [
      {
        id: 'orphan',
        label: lang === 'id' ? 'Aset Terisolasi (Orphan assets)' : 'Orphan assets',
        icon: Crosshair,
        issues: r?.orphans ?? [],
      },
      {
        id: 'proximity',
        label: lang === 'id' ? 'Cek Kedekatan (Proximity check)' : 'Proximity check',
        icon: Sliders,
        issues: r?.proximity ?? [],
      },
      {
        id: 'crossing',
        label: lang === 'id' ? 'Pipa Bersilangan (Crossing pipes)' : 'Crossing pipes',
        icon: Scissors,
        issues: r?.crossingPipes ?? [],
      },
      {
        id: 'connectivity',
        label: lang === 'id' ? 'Telusur Konektivitas (Connectivity trace)' : 'Connectivity trace',
        icon: GitFork,
        issues: r?.disconnectedSubnets ?? [],
      },
      {
        id: 'attribute',
        label: lang === 'id' ? 'Validasi Atribut Model' : 'Model attributes',
        icon: AlertTriangle,
        issues: r?.attributeIssues ?? [],
      },
    ];
  }, [reviewReport, lang]);

  return (
    <div className="flex h-full shrink-0 z-[520] lg:gap-1.5">
      {/* Precision Left Activity Rail */}
      <div
        role="tablist"
        aria-label={lang === 'id' ? 'Panel Aktivitas Kiri' : 'Left Activity Bar'}
        className="w-11 shrink-0 bg-[#F3F6FA] dark:bg-[#0B1422] border-r lg:border border-slate-200 dark:border-slate-800 lg:rounded-[8px] flex flex-col items-center py-2 gap-1.5 select-none"
      >
        {mapPanelContent && (
          <button
            type="button"
            role="tab"
            data-testid="left-rail-tab-map"
            aria-selected={isOpen && activeTab === 'map'}
            aria-label={lang === 'id' ? 'Peta & Layer' : 'Map & Layers'}
            title={lang === 'id' ? 'Peta, Simbologi & Layer' : 'Map, Symbology & Layers'}
            onClick={() => {
              if (isOpen && activeTab === 'map') onToggleOpen(false);
              else {
                onChangeTab('map');
                onToggleOpen(true);
              }
            }}
            className={`ipn-icon-btn relative w-8 h-8 flex items-center justify-center rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400 ${
              isOpen && activeTab === 'map'
                ? 'bg-white dark:bg-[#121D31] text-[#0B6E8C] dark:text-cyan-300 border border-[#0B6E8C]/35 dark:border-cyan-400/45 shadow-xs'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800/80'
            }`}
          >
            <Layers className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          role="tab"
          aria-selected={isOpen && activeTab === 'review'}
          aria-label={lang === 'id' ? 'Tinjauan Jaringan' : 'Network Review'}
          title={lang === 'id' ? 'Tinjauan Jaringan' : 'Network Review'}
          onClick={() => {
            if (isOpen && activeTab === 'review') onToggleOpen(false);
            else {
              onChangeTab('review');
              onToggleOpen(true);
              if (!reviewReport) handleRunReview();
            }
          }}
          className={`ipn-icon-btn relative w-8 h-8 flex items-center justify-center rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400 ${
            isOpen && activeTab === 'review'
              ? 'bg-white dark:bg-[#121D31] text-[#0B6E8C] dark:text-cyan-300 border border-[#0B6E8C]/35 dark:border-cyan-400/45 shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800/80'
          }`}
        >
          <ListChecks className="w-4 h-4" />
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={isOpen && activeTab === 'collections'}
          aria-label={lang === 'id' ? 'Koleksi' : 'Collections'}
          title={lang === 'id' ? 'Koleksi & Zona' : 'Collections & Zones'}
          onClick={() => {
            if (isOpen && activeTab === 'collections') onToggleOpen(false);
            else {
              onChangeTab('collections');
              onToggleOpen(true);
            }
          }}
          className={`ipn-icon-btn relative w-8 h-8 flex items-center justify-center rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400 ${
            isOpen && activeTab === 'collections'
              ? 'bg-white dark:bg-[#121D31] text-[#0B6E8C] dark:text-cyan-300 border border-[#0B6E8C]/35 dark:border-cyan-400/45 shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800/80'
          }`}
        >
          <Bookmark className="w-4 h-4" />
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={isOpen && activeTab === 'scripts'}
          aria-label={lang === 'id' ? 'Skrip' : 'Scripts'}
          title={lang === 'id' ? 'Skrip Otomasi' : 'Scripts'}
          onClick={() => {
            if (isOpen && activeTab === 'scripts') onToggleOpen(false);
            else {
              onChangeTab('scripts');
              onToggleOpen(true);
            }
          }}
          className={`ipn-icon-btn relative w-8 h-8 flex items-center justify-center rounded-[6px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B6E8C] dark:focus-visible:ring-cyan-400 ${
            isOpen && activeTab === 'scripts'
              ? 'bg-white dark:bg-[#121D31] text-[#0B6E8C] dark:text-cyan-300 border border-[#0B6E8C]/35 dark:border-cyan-400/45 shadow-xs'
              : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-slate-800/80'
          }`}
        >
          <Braces className="w-4 h-4" />
        </button>
      </div>

      {/* Collapsible Left Drawer */}
      {isOpen && (
        <aside
          aria-label={
            activeTab === 'map'
              ? lang === 'id'
                ? 'Peta & Layer'
                : 'Map & Layers'
              : activeTab === 'review'
                ? lang === 'id'
                  ? 'Tinjauan Jaringan'
                  : 'Network Review'
                : activeTab === 'collections'
                  ? lang === 'id'
                    ? 'Koleksi'
                    : 'Collections'
                  : lang === 'id'
                    ? 'Skrip'
                    : 'Scripts'
          }
          style={{ '--left-panel-w': `${leftResize.size}px` } as React.CSSProperties}
          className="ipn-drawer-left-enter absolute lg:relative inset-y-0 left-11 lg:left-auto w-[min(18rem,calc(100vw-2.75rem))] lg:w-[var(--left-panel-w)] max-w-full shrink-0 bg-white dark:bg-[#0D1524] border-r lg:border border-slate-200 dark:border-slate-800 lg:rounded-[8px] flex flex-col h-full overflow-hidden shadow-lg lg:shadow-none z-[530]"
        >
          <div
            role="separator"
            aria-orientation="vertical"
            aria-label={lang === 'id' ? 'Ubah lebar panel kiri' : 'Resize left panel'}
            title={lang === 'id' ? 'Geser untuk ubah lebar (klik ganda reset)' : 'Drag to resize (double-click to reset)'}
            onPointerDown={leftResize.onPointerDown}
            onDoubleClick={leftResize.resetSize}
            className={`hidden lg:block absolute top-0 right-0 bottom-0 w-1.5 cursor-col-resize z-30 transition-colors ${
              leftResize.isDragging
                ? 'bg-[#0B6E8C]/60 dark:bg-cyan-400/60'
                : 'hover:bg-[#0B6E8C]/35 dark:hover:bg-cyan-400/35'
            }`}
          />
          {activeTab === 'map' && mapPanelContent}
          {activeTab === 'review' && (
            <div className="flex flex-col h-full overflow-y-auto">
              {connectivityDrilldown ? (
                <>
                  <div className="px-3 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={() => setConnectivityDrilldown(false)}
                        aria-label={lang === 'id' ? 'Kembali ke Tinjauan Jaringan' : 'Back to Network Review'}
                        className="p-1 -ml-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {lang === 'id' ? 'Jejak konektivitas' : 'Connectivity trace'}
                      </h2>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          triggerSpin('connectivity');
                          handleRunReview('connectivity');
                          const count = computeConnectivitySubnetworks(network).length;
                          onNotify?.(
                            lang === 'en'
                              ? `Connectivity trace refreshed (${count} sub-network${count === 1 ? '' : 's'}).`
                              : `Jejak konektivitas disinkronkan (${count} sub-jaringan).`
                          );
                        }}
                        aria-label={lang === 'id' ? 'Segarkan jejak konektivitas' : 'Refresh connectivity trace'}
                        title={lang === 'id' ? 'Segarkan' : 'Refresh'}
                        className="p-1 rounded text-slate-500 hover:text-sky-700 dark:hover:text-cyan-300 hover:bg-slate-100/80 dark:hover:bg-slate-800 transition-colors"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isSpinning('connectivity') ? 'animate-spin' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleOpen(false)}
                        aria-label={lang === 'id' ? 'Tutup panel kiri' : 'Close left panel'}
                        className="lg:hidden p-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-3 space-y-2.5 flex-1 overflow-y-auto">
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      {lang === 'id'
                        ? 'Identifikasi sub-jaringan yang terputus dan periksa apakah semuanya memiliki sumber pasokan air. Seret node ujung ke pipa terdekat untuk menyambungkan otomatis.'
                        : 'Identify disconnected sub-networks and check whether every one has a water supply source. Drag an endpoint node onto a pipe to snap and connect automatically.'}
                    </p>

                    {connectivitySubnetworks.length === 0 ? (
                      <div className="p-3 rounded-md border border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                        {lang === 'id'
                          ? 'Belum ada pipa atau jaringan untuk ditelusuri.'
                          : 'No pipes or connected links to trace yet.'}
                      </div>
                    ) : (
                      <div className="space-y-1" data-testid="connectivity-subnetwork-list">
                        {connectivitySubnetworks.length === 1 &&
                          connectivitySubnetworks[0].hasSupplySource && (
                            <div className="mb-2 px-2.5 py-1.5 rounded-md bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/60 flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {lang === 'id'
                                  ? 'Semua pipa terhubung ke sumber air.'
                                  : 'All pipes are connected to a supply source.'}
                              </span>
                            </div>
                          )}

                        {connectivitySubnetworks.map((sub) => {
                          const isActive = activeSubnetId === sub.id;
                          const pipeLabel =
                            sub.pipeCount > 0
                              ? `${sub.pipeCount} ${lang === 'id' ? 'pipa' : sub.pipeCount === 1 ? 'pipe' : 'pipes'}`
                              : `${sub.linkCount} link`;
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              data-testid={`connectivity-subnet-item-${sub.index}`}
                              onClick={() => {
                                setActiveSubnetId(sub.id);
                                onSelectSubnetwork?.(sub);
                              }}
                              className={`w-full text-left px-2.5 py-2 rounded-md border transition-colors flex items-start justify-between gap-2 ${
                                isActive
                                  ? 'bg-slate-50/80 dark:bg-cyan-950/40 border-sky-300 dark:border-cyan-700'
                                  : 'bg-white dark:bg-slate-900/70 border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:border-slate-200 dark:hover:border-slate-700'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-slate-800 dark:text-slate-100 leading-tight">
                                  {lang === 'id'
                                    ? `Jaringan ${sub.index}`
                                    : `Sub-network ${sub.index}`}
                                </div>
                                <div
                                  className={`mt-0.5 text-[11px] flex items-center gap-1 flex-wrap ${
                                    !sub.hasSupplySource
                                      ? 'text-slate-600 dark:text-slate-300'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {!sub.hasSupplySource && (
                                    <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0" />
                                  )}
                                  <span>
                                    {!sub.hasSupplySource
                                      ? lang === 'id'
                                        ? `Tidak ada sumber pasokan · ${pipeLabel}`
                                        : `No supply source · ${pipeLabel}`
                                      : pipeLabel}
                                  </span>
                                </div>
                              </div>
                              <span
                                className={`mt-0.5 p-1 rounded shrink-0 ${
                                  isActive
                                    ? 'bg-sky-100 dark:bg-cyan-900/60 text-[#0B6E8C] dark:text-cyan-300'
                                    : 'text-slate-400'
                                }`}
                              >
                                <Maximize2 className="w-3 h-3" />
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                    <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      {lang === 'id' ? 'Tinjauan Jaringan' : 'Network Review'}
                    </h2>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          triggerSpin('review');
                          executeReviewAsync({ notify: true });
                        }}
                        className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-sky-700 dark:text-cyan-300 bg-sky-50 dark:bg-sky-950/50 hover:bg-slate-200/70 dark:hover:bg-sky-900/60 rounded"
                      >
                        <RefreshCw className={`w-3 h-3 ${isSpinning('review') ? 'animate-spin' : ''}`} />
                        <span>{lang === 'id' ? 'Periksa' : 'Run checks'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleOpen(false)}
                        aria-label={lang === 'id' ? 'Tutup panel kiri' : 'Close left panel'}
                        className="lg:hidden p-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="p-3.5 space-y-3">
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      {lang === 'id'
                        ? 'Jalankan pemeriksaan topologi untuk memastikan konektivitas jaringan dan kualitas data GIS sebelum simulasi.'
                        : "Run a series of checks to validate your network's topology and ensure data quality."}
                    </p>

                    <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-400 pb-2 border-b border-slate-100 dark:border-slate-800">
                      <span>{lang === 'id' ? 'Toleransi kedekatan (m):' : 'Proximity tolerance (m):'}</span>
                      <input
                        type="number"
                        min={1}
                        max={200}
                        value={proximityTolM}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          if (Number.isFinite(v) && v >= 1) {
                            setProximityTolM(Math.min(200, v));
                          }
                        }}
                        className="w-16 px-2 py-0.5 text-right font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-slate-800 dark:text-slate-200"
                      />
                    </div>

                    <div className="space-y-1">
                      {reviewSections.map((sec) => {
                        const Icon = sec.icon;
                        const expanded = expandedCategory === sec.id;
                        const isConn = sec.id === 'connectivity';
                        const count = isConn
                          ? unsuppliedSubnetworkCount > 0
                            ? unsuppliedSubnetworkCount
                            : connectivitySubnetworks.length > 1
                              ? connectivitySubnetworks.length
                              : sec.issues.length
                          : sec.issues.length;
                        return (
                          <div key={sec.id} className="rounded-md border border-slate-100 dark:border-slate-800 overflow-hidden">
                            <button
                              type="button"
                              data-testid={`review-section-${sec.id}`}
                              onClick={() => {
                                if (isConn) {
                                  if (!reviewReport) executeReviewAsync({ cat: 'connectivity' });
                                  setConnectivityDrilldown(true);
                                  return;
                                }
                                if (!reviewReport) handleRunReview(sec.id);
                                else setExpandedCategory(expanded ? null : sec.id);
                              }}
                              className="w-full px-2.5 py-2 flex items-center justify-between text-left text-xs hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Icon className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                                <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                                  {sec.label}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                {(reviewReport || isConn) && (
                                  <span
                                    className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                                      (isConn ? unsuppliedSubnetworkCount > 0 : count > 0)
                                        ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50'
                                        : 'text-emerald-700 dark:text-emerald-400'
                                    }`}
                                  >
                                    {isConn ? connectivitySubnetworks.length : count}
                                  </span>
                                )}
                                {isConn && <ChevronRight className="w-3.5 h-3.5 text-slate-400" />}
                              </div>
                            </button>

                            {!isConn && expanded && reviewReport && (
                              <div className="px-2.5 pb-2 pt-1 bg-slate-50/70 dark:bg-slate-950/40 border-t border-slate-100 dark:border-slate-800 space-y-1.5">
                                {sec.issues.length === 0 ? (
                                  <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 py-1">
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                    <span>{lang === 'id' ? 'Tidak ada masalah ditemukan.' : 'All clear.'}</span>
                                  </div>
                                ) : (
                                  sec.issues.map((issue) => (
                                    <button
                                      key={issue.id}
                                      type="button"
                                      onClick={() => onFocusIssue(issue)}
                                      className="w-full text-left p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-sky-400 transition-colors"
                                    >
                                      <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                                        {issue.title}
                                      </div>
                                      <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                                        {issue.detail}
                                      </div>
                                    </button>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {/* Integrated SPAM Technical Compliance Audit */}
                      <div className="rounded-md border border-[#0B6E8C]/30 dark:border-cyan-700/45 overflow-hidden">
                        <button
                          type="button"
                          data-testid="review-section-spam"
                          onClick={() =>
                            setExpandedCategory(expandedCategory === 'spam' ? null : 'spam')
                          }
                          className="w-full px-2.5 py-2 flex items-center justify-between text-left text-xs bg-slate-50/80 dark:bg-sky-950/25 hover:bg-slate-100/80 dark:hover:bg-sky-950/40 transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
                            <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {lang === 'id' ? 'Audit Teknis SPAM' : 'SPAM Technical Audit'}
                            </span>
                          </div>
                          {spamAudit && (
                            <div className="flex items-center gap-1 shrink-0">
                              <span
                                className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                                  spamAudit.allIssues.length > 0
                                    ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60'
                                    : 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50'
                                }`}
                              >
                                {spamAudit.complianceScorePct}% · {spamAudit.allIssues.length}
                              </span>
                              <ChevronDown
                                className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                                  expandedCategory === 'spam' ? 'rotate-180' : ''
                                }`}
                              />
                            </div>
                          )}
                        </button>

                        {expandedCategory === 'spam' && spamAudit && (
                          <div className="px-2.5 pb-2.5 pt-2 bg-slate-50/70 dark:bg-slate-950/40 border-t border-slate-100 dark:border-slate-800 space-y-2">
                            <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                              <label className="flex items-center justify-between gap-1 text-slate-600 dark:text-slate-300">
                                <span>P min (m)</span>
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  value={effectiveSpamCriteria.minPressureM}
                                  onChange={(e) =>
                                    updateSpamCriteria({
                                      minPressureM: Math.max(0, Number(e.target.value) || 0),
                                    })
                                  }
                                  className="w-12 px-1 py-0.5 text-right font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                                />
                              </label>
                              <label className="flex items-center justify-between gap-1 text-slate-600 dark:text-slate-300">
                                <span>P maks (m)</span>
                                <input
                                  type="number"
                                  min={10}
                                  max={200}
                                  value={effectiveSpamCriteria.maxPressureM}
                                  onChange={(e) =>
                                    updateSpamCriteria({
                                      maxPressureM: Math.max(10, Number(e.target.value) || 60),
                                    })
                                  }
                                  className="w-12 px-1 py-0.5 text-right font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                                />
                              </label>
                              <label className="flex items-center justify-between gap-1 text-slate-600 dark:text-slate-300">
                                <span>V maks (m/s)</span>
                                <input
                                  type="number"
                                  min={0.5}
                                  max={10}
                                  step={0.1}
                                  value={effectiveSpamCriteria.maxVelocityMs}
                                  onChange={(e) =>
                                    updateSpamCriteria({
                                      maxVelocityMs: Math.max(0.5, Number(e.target.value) || 2.5),
                                    })
                                  }
                                  className="w-12 px-1 py-0.5 text-right font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                                />
                              </label>
                              <label className="flex items-center justify-between gap-1 text-slate-600 dark:text-slate-300">
                                <span>Ø min (mm)</span>
                                <input
                                  type="number"
                                  min={10}
                                  max={500}
                                  value={effectiveSpamCriteria.minPipeDiameterMm}
                                  onChange={(e) =>
                                    updateSpamCriteria({
                                      minPipeDiameterMm: Math.max(10, Number(e.target.value) || 50),
                                    })
                                  }
                                  className="w-12 px-1 py-0.5 text-right font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
                                />
                              </label>
                            </div>

                            {!spamAudit.hasSimulation && (
                              <div className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 rounded px-2 py-1">
                                {lang === 'id'
                                  ? 'Jalankan Simulasi untuk audit tekanan, kecepatan, dan headloss.'
                                  : 'Run Simulation to audit pressure, velocity, and headloss.'}
                              </div>
                            )}

                            {onOpenPipeAutoSizing && (
                              <button
                                type="button"
                                data-testid="open-pipe-autosizing-btn"
                                onClick={onOpenPipeAutoSizing}
                                className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded bg-[#0B6E8C] hover:bg-[#0c627a] text-white text-[11px] font-medium transition-colors"
                              >
                                <Wrench className="w-3.5 h-3.5" />
                                <span>
                                  {lang === 'id'
                                    ? 'Buka Auto-Sizing di Tabel Pipa'
                                    : 'Open Auto-Sizing in Pipe Table'}
                                </span>
                              </button>
                            )}

                            {spamAudit.allIssues.length === 0 ? (
                              <div className="flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 py-1">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                <span>
                                  {lang === 'id'
                                    ? 'Semua aset memenuhi kriteria standar SPAM.'
                                    : 'All checked assets meet SPAM criteria.'}
                                </span>
                              </div>
                            ) : (
                              <div className="space-y-1 max-h-56 overflow-y-auto pr-0.5">
                                {spamAudit.allIssues.map((issue) => (
                                  <button
                                    key={issue.id}
                                    type="button"
                                    onClick={() => onFocusIssue(issue)}
                                    className="w-full text-left p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-[#0B6E8C] transition-colors"
                                  >
                                    <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
                                      {issue.title}
                                    </div>
                                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                                      {issue.detail}
                                    </div>
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Network Skeletonization (Dead-End Trim & Series Pipe Merge) */}
                      <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-hidden">
                        <button
                          type="button"
                          data-testid="review-section-skeletonization"
                          onClick={() =>
                            setExpandedCategory(
                              expandedCategory === 'skeletonization' ? null : 'skeletonization'
                            )
                          }
                          className="w-full px-2.5 py-2 flex items-center justify-between text-left text-xs bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Scissors className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
                            <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {lang === 'id' ? 'Skeletonisasi Jaringan' : 'Network Skeletonization'}
                            </span>
                          </div>
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                              expandedCategory === 'skeletonization' ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {expandedCategory === 'skeletonization' && skelPreview && (
                          <div
                            data-testid="skeletonization-panel"
                            className="px-2.5 pb-2.5 pt-2 bg-slate-50/70 dark:bg-slate-950/40 border-t border-slate-100 dark:border-slate-800 space-y-2 text-[10.5px]"
                          >
                            <div className="space-y-1.5">
                              <label className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-300">
                                <span className="flex items-center gap-1.5">
                                  <input
                                    type="checkbox"
                                    data-testid="skel-trim-deadend"
                                    checked={skelOpts.trimDeadEnds}
                                    onChange={(e) =>
                                      setSkelOpts((prev) => ({
                                        ...prev,
                                        trimDeadEnds: e.target.checked,
                                      }))
                                    }
                                    className="rounded border-slate-300 dark:border-slate-700"
                                  />
                                  <span>
                                    {lang === 'id' ? 'Pangkas cabang buntu ≤ Ø' : 'Trim dead-ends ≤ Ø'}
                                  </span>
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  max={2000}
                                  step={25}
                                  value={skelOpts.trimMaxDiameterMm}
                                  disabled={!skelOpts.trimDeadEnds}
                                  onChange={(e) =>
                                    setSkelOpts((prev) => ({
                                      ...prev,
                                      trimMaxDiameterMm: Math.max(0, Number(e.target.value) || 0),
                                    }))
                                  }
                                  className="w-14 px-1 py-0.5 text-right font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-50"
                                />
                              </label>

                              <label className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-300">
                                <span className="flex items-center gap-1.5">
                                  <input
                                    type="checkbox"
                                    data-testid="skel-merge-series"
                                    checked={skelOpts.mergeSeriesPipes}
                                    onChange={(e) =>
                                      setSkelOpts((prev) => ({
                                        ...prev,
                                        mergeSeriesPipes: e.target.checked,
                                      }))
                                    }
                                    className="rounded border-slate-300 dark:border-slate-700"
                                  />
                                  <span>
                                    {lang === 'id' ? 'Gabung pipa seri (ΔØ ≤ mm)' : 'Merge series pipes (ΔØ ≤ mm)'}
                                  </span>
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  max={500}
                                  step={25}
                                  value={skelOpts.seriesDiameterToleranceMm}
                                  disabled={!skelOpts.mergeSeriesPipes}
                                  onChange={(e) =>
                                    setSkelOpts((prev) => ({
                                      ...prev,
                                      seriesDiameterToleranceMm: Math.max(
                                        0,
                                        Number(e.target.value) || 0
                                      ),
                                    }))
                                  }
                                  className="w-14 px-1 py-0.5 text-right font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 disabled:opacity-50"
                                />
                              </label>

                              <label className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                                <input
                                  type="checkbox"
                                  checked={skelOpts.splitSeriesNodeDemand}
                                  disabled={!skelOpts.mergeSeriesPipes}
                                  onChange={(e) =>
                                    setSkelOpts((prev) => ({
                                      ...prev,
                                      splitSeriesNodeDemand: e.target.checked,
                                    }))
                                  }
                                  className="rounded border-slate-300 dark:border-slate-700"
                                />
                                <span>
                                  {lang === 'id'
                                    ? 'Bagi demand simpul seri (50/50)'
                                    : 'Split series node demand (50/50)'}
                                </span>
                              </label>
                            </div>

                            {/* Live Preview Box */}
                            <div
                              data-testid="skel-preview-box"
                              className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 font-mono tabular-nums space-y-1 text-[10px]"
                            >
                              <div className="flex justify-between">
                                <span className="font-sans text-slate-500 dark:text-slate-400">
                                  {lang === 'id' ? 'Simpul:' : 'Nodes:'}
                                </span>
                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                  {skelPreview.beforeNodes} → {skelPreview.afterNodes}{' '}
                                  {skelPreview.nodeReductionCount > 0 && (
                                    <span className="text-[#0B6E8C] dark:text-cyan-400">
                                      (-{skelPreview.nodeReductionPct.toFixed(0)}%)
                                    </span>
                                  )}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="font-sans text-slate-500 dark:text-slate-400">
                                  {lang === 'id' ? 'Pipa:' : 'Pipes:'}
                                </span>
                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                  {skelPreview.beforePipes} → {skelPreview.afterPipes}{' '}
                                  {skelPreview.pipeReductionCount > 0 && (
                                    <span className="text-[#0B6E8C] dark:text-cyan-400">
                                      (-{skelPreview.pipeReductionPct.toFixed(0)}%)
                                    </span>
                                  )}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span className="font-sans text-slate-500 dark:text-slate-400">
                                  {lang === 'id' ? 'Konservasi Demand:' : 'Demand Conserved:'}
                                </span>
                                <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                  {skelPreview.totalDemandBefore.toFixed(2)} →{' '}
                                  {skelPreview.totalDemandAfter.toFixed(2)}
                                </span>
                              </div>
                            </div>

                            {onUpdateNetwork && (
                              <button
                                type="button"
                                data-testid="apply-skeletonization-btn"
                                disabled={
                                  skelPreview.nodeReductionCount === 0 &&
                                  skelPreview.pipeReductionCount === 0
                                }
                                onClick={() => {
                                  let summaryNote = '';
                                  onUpdateNetwork((prev) => {
                                    const res = applyNetworkSkeletonization(prev, skelOpts);
                                    summaryNote =
                                      lang === 'id'
                                        ? `Skeletonisasi selesai: -${res.stats.nodeReductionCount} simpul, -${res.stats.pipeReductionCount} pipa (demand tetap ${res.stats.totalDemandAfter.toFixed(2)}). Gunakan Ctrl+Z untuk Urungkan.`
                                        : `Skeletonized: -${res.stats.nodeReductionCount} nodes, -${res.stats.pipeReductionCount} pipes (demand preserved). Press Ctrl+Z to Undo.`;
                                    return res.network;
                                  });
                                  if (summaryNote) onNotify?.(summaryNote);
                                }}
                                className="w-full flex items-center justify-center gap-1.5 px-2 py-1.5 rounded bg-[#0B6E8C] hover:bg-[#0c627a] disabled:opacity-45 text-white text-[11px] font-semibold transition-colors cursor-pointer"
                              >
                                <Scissors className="w-3.5 h-3.5" />
                                <span>
                                  {lang === 'id'
                                    ? `Terapkan Skeletonisasi (-${skelPreview.nodeReductionCount}N)`
                                    : `Apply Skeletonization (-${skelPreview.nodeReductionCount}N)`}
                                </span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {activeTab === 'collections' && (
            <div className="flex flex-col h-full overflow-y-auto">
              <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'id' ? 'Koleksi' : 'Collections'}
                </h2>
                <button
                  type="button"
                  onClick={() => onToggleOpen(false)}
                  aria-label={lang === 'id' ? 'Tutup panel kiri' : 'Close left panel'}
                  className="lg:hidden p-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-3.5 space-y-4">
                {/* Selection Sets */}
                <div>
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    <span className="flex items-center gap-1">
                      <Layers className="w-3 h-3" />
                      <span>
                        {lang === 'id'
                          ? `Set Seleksi (${network.selectionSets?.length ?? 0})`
                          : `Selection sets (${network.selectionSets?.length ?? 0})`}
                      </span>
                    </span>
                    <span className="text-[10px] font-mono text-sky-600 dark:text-cyan-400">
                      {selectedAssets.length} {lang === 'id' ? 'aktif' : 'sel'}
                    </span>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (selectedAssets.length === 0) return;
                      const label =
                        newSelName.trim() ||
                        `${lang === 'id' ? 'Seleksi' : 'Selection'} ${(network.selectionSets?.length ?? 0) + 1}`;
                      onSaveSelectionSet(label);
                      setNewSelName('');
                    }}
                    className="flex items-center gap-1 mb-2"
                  >
                    <input
                      type="text"
                      value={newSelName}
                      onChange={(e) => setNewSelName(e.target.value)}
                      placeholder={lang === 'id' ? 'Nama set seleksi...' : 'New selection set...'}
                      className="flex-1 min-w-0 px-2 py-1 text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                    <button
                      type="submit"
                      disabled={selectedAssets.length === 0}
                      title={lang === 'id' ? 'Simpan seleksi aktif' : 'Save current selection'}
                      className="px-2 py-1 text-[11px] font-semibold bg-sky-600 hover:bg-sky-700 disabled:opacity-40 text-white rounded flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{lang === 'id' ? 'Simpan' : 'Save'}</span>
                    </button>
                  </form>

                  {(network.selectionSets?.length ?? 0) > 0 && (
                    <div className="space-y-1 max-h-36 overflow-y-auto">
                      {(network.selectionSets ?? []).map((ss) => (
                        <div
                          key={ss.id}
                          className="flex items-center justify-between gap-1 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/30"
                        >
                          {editingSelId === ss.id ? (
                            <form
                              onSubmit={(e) => {
                                e.preventDefault();
                                if (editingSelName.trim()) {
                                  onRenameSelectionSet(ss.id, editingSelName.trim());
                                }
                                setEditingSelId(null);
                              }}
                              className="flex-1 flex items-center gap-1"
                            >
                              <input
                                autoFocus
                                type="text"
                                value={editingSelName}
                                onChange={(e) => setEditingSelName(e.target.value)}
                                className="flex-1 min-w-0 px-1.5 py-0.5 text-[11px] bg-white dark:bg-slate-800 border border-sky-400 rounded"
                              />
                              <button
                                type="submit"
                                className="p-0.5 text-emerald-600 hover:bg-emerald-50 rounded"
                              >
                                <Check className="w-3 h-3" />
                              </button>
                            </form>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onApplySelectionSet(ss)}
                              className="flex-1 min-w-0 text-left flex items-center justify-between gap-2"
                            >
                              <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                                {ss.name}
                              </span>
                              <span className="text-[10px] font-mono text-slate-500 shrink-0">
                                {ss.items.length}
                              </span>
                            </button>
                          )}
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              aria-label={lang === 'id' ? `Ubah nama ${ss.name}` : `Rename ${ss.name}`}
                              onClick={() => {
                                setEditingSelId(ss.id);
                                setEditingSelName(ss.name);
                              }}
                              className="p-1 text-slate-400 hover:text-sky-600 rounded"
                            >
                              <Edit3 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              aria-label={lang === 'id' ? `Hapus ${ss.name}` : `Delete ${ss.name}`}
                              onClick={() => onDeleteSelectionSet(ss.id)}
                              className="p-1 text-slate-400 hover:text-red-600 rounded"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Bookmarks */}
                <div>
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    {lang === 'id'
                      ? `Penanda Lokasi Peta (${network.bookmarks?.length ?? 0})`
                      : `Bookmarks (${network.bookmarks?.length ?? 0})`}
                  </div>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const label =
                        newBookmarkName.trim() ||
                        `${lang === 'id' ? 'Lokasi' : 'View'} ${(network.bookmarks?.length ?? 0) + 1}`;
                      onSaveBookmark(label);
                      setNewBookmarkName('');
                    }}
                    className="flex items-center gap-1 mb-2"
                  >
                    <input
                      type="text"
                      value={newBookmarkName}
                      onChange={(e) => setNewBookmarkName(e.target.value)}
                      placeholder={lang === 'id' ? 'Simpan tampilan peta...' : 'Bookmark current view...'}
                      className="flex-1 min-w-0 px-2 py-1 text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                    <button
                      type="submit"
                      className="px-2 py-1 text-[11px] font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded flex items-center gap-1 shrink-0"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{lang === 'id' ? 'Tandai' : 'Add'}</span>
                    </button>
                  </form>
                  {(network.bookmarks?.length ?? 0) > 0 && (
                    <div className="space-y-1 max-h-32 overflow-y-auto">
                      {(network.bookmarks ?? []).map((bm) => (
                        <div
                          key={bm.id}
                          className="flex items-center justify-between gap-1 px-2 py-1.5 rounded border border-slate-200 dark:border-slate-800 hover:border-sky-400"
                        >
                          <button
                            type="button"
                            onClick={() => onFocusBookmark(bm)}
                            className="flex-1 min-w-0 text-left flex items-center justify-between gap-2"
                          >
                            <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                              {bm.name}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400 shrink-0">
                              z{bm.zoom}
                            </span>
                          </button>
                          <button
                            type="button"
                            aria-label={lang === 'id' ? `Hapus bookmark ${bm.name}` : `Delete bookmark ${bm.name}`}
                            onClick={() => onDeleteBookmark(bm.id)}
                            className="p-1 text-slate-400 hover:text-red-600 rounded shrink-0"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Zones (DMA) */}
                <div>
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    {lang === 'id' ? `Zona / DMA (${zones.length})` : `Zones (${zones.length})`}
                  </div>
                  <div className="space-y-1.5">
                    {zones.map((z) => (
                      <button
                        key={z.name}
                        type="button"
                        onClick={() => onSelectZone(z.name)}
                        className="w-full text-left px-2.5 py-2 rounded-md border border-slate-200 dark:border-slate-800 hover:border-sky-400 bg-slate-50/80 dark:bg-slate-950/30 transition-colors"
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: z.color }}
                            />
                            <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                              {z.name}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-slate-500 tabular-nums">
                            {z.totalDemand.toFixed(1)} {network.options.flowUnits}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-1">
                          {z.nodeCount} Node · {z.linkCount} {lang === 'id' ? 'Tautan' : 'Link'} · {z.customerCount}{' '}
                          {lang === 'id' ? 'Pelanggan' : 'Customers'}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Operational Collections Quick Access */}
                <div>
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    {lang === 'id' ? 'Data Operasional & Pustaka' : 'Operational Libraries'}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-xs">
                    <button
                      type="button"
                      onClick={() => onOpenOperational('patterns')}
                      className="px-2.5 py-1.5 text-left rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {lang === 'id' ? 'Pola Waktu' : 'Patterns'} ({Object.keys(network.patterns).length})
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenOperational('curves')}
                      className="px-2.5 py-1.5 text-left rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {lang === 'id' ? 'Kurva' : 'Curves'} ({Object.keys(network.curves).length})
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenOperational('controls')}
                      className="px-2.5 py-1.5 text-left rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {lang === 'id' ? 'Kontrol' : 'Controls'} ({network.controls.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenOperational('pipes')}
                      className="px-2.5 py-1.5 text-left rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      {lang === 'id' ? 'Pustaka Pipa' : 'Pipe Lib'} ({network.pipeLibrary?.length ?? 0})
                    </button>
                  </div>
                </div>

                {/* Customer Points */}
                <div>
                  <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-2">
                    {lang === 'id' ? 'Titik Pelanggan' : 'Customer Points'} ({customerList.length})
                  </div>
                  {customerList.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      {lang === 'id'
                        ? 'Gunakan alat Titik Pelanggan pada peta atau impor CSV untuk menambah sambungan rumah.'
                        : 'Use the Customer Point tool or import CSV to add consumer meters.'}
                    </p>
                  ) : (
                    <div className="space-y-1 max-h-56 overflow-y-auto">
                      {customerList.map((cp) => (
                        <button
                          key={cp.id}
                          type="button"
                          onClick={() => {
                            onFocusCoords(cp.lat, cp.lng);
                            if (cp.allocatedNodeId) onSelectAsset('node', cp.allocatedNodeId);
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-between text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-slate-800 dark:text-slate-200 truncate">
                              {cp.label || cp.id}
                            </div>
                            <div className="text-[10px] text-slate-500">
                              {cp.allocatedNodeId
                                ? `→ ${cp.allocatedNodeId} (${cp.allocatedPipeId || (lang === 'id' ? 'Langsung' : 'Direct')})`
                                : lang === 'id'
                                  ? 'Belum dialokasikan'
                                  : 'Unallocated'}
                            </div>
                          </div>
                          <span className="font-mono text-[11px] text-slate-600 dark:text-slate-400 shrink-0 tabular-nums">
                            {cp.baseDemand}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'scripts' && (
            <div className="flex flex-col h-full overflow-hidden">
              <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 shrink-0 bg-slate-50/80 dark:bg-slate-950/60">
                <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'id' ? 'Skrip Otomasi' : 'Scripts'}
                </h2>
                <div className="flex items-center gap-1 shrink-0">
                  {hasScriptOutput && onOpenScriptModal && (
                    <button
                      type="button"
                      data-testid="open-script-modal-btn"
                      onClick={onOpenScriptModal}
                      title={lang === 'id' ? 'Buka Modal Eksekusi Skrip' : 'Open Script Execution Modal'}
                      className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-sky-700 dark:text-cyan-300 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100/80 dark:hover:bg-sky-950/60 rounded"
                    >
                      <Maximize2 className="w-3 h-3" />
                      <span>{lang === 'id' ? 'Modal' : 'Modal'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    data-testid="run-script-btn"
                    onClick={() => onRunScript()}
                    className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>{lang === 'id' ? 'Jalankan' : 'Run'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleOpen(false)}
                    aria-label={lang === 'id' ? 'Tutup panel kiri' : 'Close left panel'}
                    className="lg:hidden p-1 rounded text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Natural-Language Scripting Assistant */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!nlPrompt.trim()) return;
                  const gen = generateScriptFromPrompt(nlPrompt, network, lang);
                  onChangeScriptCode(gen.code);
                  setAssistantNote(gen.summary);
                  onRunScript(gen.code, gen.summary);
                }}
                className="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-sky-950/20 space-y-1.5 shrink-0"
              >
                <label className="flex items-center gap-1.5 text-[11px] font-medium text-sky-900 dark:text-cyan-200">
                  <Sparkles className="w-3 h-3 text-sky-600 dark:text-cyan-400" />
                  <span>
                    {lang === 'id'
                      ? 'Asisten Skrip Bahasa Natural'
                      : 'Natural-Language Script Assistant'}
                  </span>
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={nlPrompt}
                    onChange={(e) => setNlPrompt(e.target.value)}
                    placeholder={
                      lang === 'id'
                        ? 'cth. cari pipa kecepatan > 1.5 m/s'
                        : 'e.g. find pipes with velocity > 1.5 m/s'
                    }
                    aria-label={lang === 'id' ? 'Prompt Asisten Skrip' : 'Script Assistant Prompt'}
                    className="flex-1 min-w-0 px-2 py-1 text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  />
                  <button
                    type="submit"
                    className="px-2 py-1 text-[11px] font-semibold bg-sky-600 hover:bg-sky-700 text-white rounded shrink-0"
                  >
                    {lang === 'id' ? 'Buat' : 'Generate'}
                  </button>
                </div>
                {assistantNote && (
                  <div className="text-[10px] text-sky-700 dark:text-cyan-300 truncate">
                    {assistantNote}
                  </div>
                )}
              </form>

              <div className="p-3 border-b border-slate-200 dark:border-slate-800 shrink-0">
                <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                  {lang === 'id'
                    ? 'Editor JS (network.trace, selection.set, ui.attachFile, commit, table, log)'
                    : 'JS Editor (network.trace, selection.set, ui.attachFile, commit, table, log)'}
                </label>
                <textarea
                  aria-label={lang === 'id' ? 'Editor Skrip JavaScript' : 'JavaScript Script Editor'}
                  data-testid="script-code-editor"
                  value={scriptCode}
                  onChange={(e) => onChangeScriptCode(e.target.value)}
                  spellCheck={false}
                  rows={6}
                  className="w-full p-2 text-[11px] font-mono bg-slate-950 text-cyan-200 border border-sky-900/70 rounded-md focus:outline-none focus:ring-1 focus:ring-cyan-500 resize-y"
                />
              </div>

              <div className="flex-1 overflow-y-auto p-3">
                <button
                  type="button"
                  onClick={() => setExamplesExpanded((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2"
                >
                  <span>
                    {lang === 'id' ? 'Contoh Skrip' : 'Examples'} ({INDOPANET_EXAMPLE_SCRIPTS.length})
                  </span>
                  {examplesExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>

                {examplesExpanded && (
                  <div className="space-y-1">
                    {INDOPANET_EXAMPLE_SCRIPTS.map((ex) => {
                      const localizedTitle = lang === 'id' ? (ex.titleId || ex.title) : ex.title;
                      const localizedDesc = lang === 'id' ? ex.description : (ex.descriptionEn || ex.description);
                      return (
                        <button
                          key={ex.id}
                          type="button"
                          data-testid={`example-script-${ex.id}`}
                          title={localizedDesc}
                          onClick={() => {
                            onChangeScriptCode(ex.code);
                            onRunScript(ex.code, localizedTitle);
                          }}
                          className="w-full text-left px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100/80 dark:hover:bg-sky-950/40 hover:text-sky-700 dark:hover:text-cyan-300 rounded transition-colors"
                        >
                          <div className="font-medium truncate">{localizedTitle}</div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
});
