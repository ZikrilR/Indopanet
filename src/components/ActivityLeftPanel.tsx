import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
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
  Play,
  Plus,
  RefreshCw,
  Scissors,
  Sliders,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  AssetSelectionItem,
  HydraulicNetwork,
  MapBookmark,
  NetworkReviewReport,
  ReviewIssue,
  SelectionSetRecord,
} from '../engine/types';
import {
  computeZoneSummaries,
  EPANETJS_EXAMPLE_SCRIPTS,
  generateScriptFromPrompt,
  runNetworkReview,
} from '../engine/reviewAndTools';
import { OperationalTab } from './ActionToolbar';

export type LeftActivityTab = 'review' | 'collections' | 'scripts';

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
  onRunScript: (code?: string) => void;
  onFocusIssue: (issue: ReviewIssue) => void;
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
}

export const ActivityLeftPanel: React.FC<ActivityLeftPanelProps> = ({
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
  onFocusIssue,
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
}) => {
  const [proximityTolM, setProximityTolM] = useState(12);
  const [reviewReport, setReviewReport] = useState<NetworkReviewReport | null>(null);
  const [expandedCategory, setExpandedCategory] = useState<string | null>('orphan');
  const [examplesExpanded, setExamplesExpanded] = useState(true);
  const [nlPrompt, setNlPrompt] = useState('');
  const [assistantNote, setAssistantNote] = useState<string | null>(null);
  const [newSelName, setNewSelName] = useState('');
  const [editingSelId, setEditingSelId] = useState<string | null>(null);
  const [editingSelName, setEditingSelName] = useState('');
  const [newBookmarkName, setNewBookmarkName] = useState('');

  const zones = useMemo(() => computeZoneSummaries(network), [network]);
  const customerList = useMemo(
    () => Object.values(network.customerPoints ?? {}),
    [network.customerPoints]
  );

  const handleRunReview = (cat?: string) => {
    const rep = runNetworkReview(network, proximityTolM);
    setReviewReport(rep);
    if (cat) setExpandedCategory(cat);
  };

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
    <div className="flex h-full shrink-0 z-[520]">
      {/* Exact epanet-js Left Activity Bar (Vertical Icon Tabs) */}
      <div
        role="tablist"
        aria-label={lang === 'id' ? 'Panel Aktivitas Kiri' : 'Left Activity Bar'}
        className="w-11 shrink-0 bg-sky-50/90 dark:bg-slate-950 border-r border-sky-200/80 dark:border-sky-900/60 flex flex-col items-center py-2 gap-1.5 select-none"
      >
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
          className={`w-8 h-8 flex items-center justify-center rounded-md transition-colors ${
            isOpen && activeTab === 'review'
              ? 'bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-cyan-300'
              : 'text-slate-500 dark:text-slate-400 hover:bg-sky-100/70 dark:hover:bg-slate-800'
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
          className={`w-8 h-8 flex items-center justify-center rounded-md transition-colors ${
            isOpen && activeTab === 'collections'
              ? 'bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-cyan-300'
              : 'text-slate-500 dark:text-slate-400 hover:bg-sky-100/70 dark:hover:bg-slate-800'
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
          className={`w-8 h-8 flex items-center justify-center rounded-md transition-colors ${
            isOpen && activeTab === 'scripts'
              ? 'bg-sky-100 dark:bg-sky-900/50 text-sky-700 dark:text-cyan-300'
              : 'text-slate-500 dark:text-slate-400 hover:bg-sky-100/70 dark:hover:bg-slate-800'
          }`}
        >
          <Braces className="w-4 h-4" />
        </button>
      </div>

      {/* Collapsible Left Drawer */}
      {isOpen && (
        <aside
          aria-label={
            activeTab === 'review'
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
          className="fixed md:static left-11 top-20 bottom-7 md:top-auto md:bottom-auto w-72 shrink-0 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-r border-sky-200/80 dark:border-sky-900/60 flex flex-col h-[calc(100vh-6.75rem)] md:h-full overflow-hidden shadow-lg md:shadow-none z-[530]"
        >
          {activeTab === 'review' && (
            <div className="flex flex-col h-full overflow-y-auto">
              <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'id' ? 'Tinjauan Jaringan' : 'Network Review'}
                </h2>
                <button
                  type="button"
                  onClick={() => handleRunReview()}
                  className="flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-sky-700 dark:text-cyan-300 bg-sky-50 dark:bg-sky-950/50 hover:bg-sky-100 dark:hover:bg-sky-900/60 rounded"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{lang === 'id' ? 'Periksa' : 'Run checks'}</span>
                </button>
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
                    const count = sec.issues.length;
                    return (
                      <div key={sec.id} className="rounded-md border border-slate-100 dark:border-slate-800 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => {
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
                          {reviewReport && (
                            <span
                              className={`text-[11px] font-mono tabular-nums px-1.5 py-0.5 rounded ${
                                count > 0
                                  ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50'
                                  : 'text-emerald-700 dark:text-emerald-400'
                              }`}
                            >
                              {count}
                            </span>
                          )}
                        </button>

                        {expanded && reviewReport && (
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
                </div>
              </div>
            </div>
          )}

          {activeTab === 'collections' && (
            <div className="flex flex-col h-full overflow-y-auto">
              <div className="px-3.5 py-2.5 border-b border-slate-200 dark:border-slate-800">
                <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'id' ? 'Koleksi' : 'Collections'}
                </h2>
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
                          className="flex items-center justify-between gap-1 px-2 py-1.5 rounded border border-sky-200/70 dark:border-slate-800 bg-sky-50/40 dark:bg-slate-950/30"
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
                        className="w-full text-left px-2.5 py-2 rounded-md border border-sky-200/80 dark:border-slate-800 hover:border-sky-400 bg-sky-50/40 dark:bg-slate-950/30 transition-colors"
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
                          {z.nodeCount} Node · {z.linkCount} Link · {z.customerCount}{' '}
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
              <div className="px-3.5 py-2.5 border-b border-sky-200/80 dark:border-slate-800 flex items-center justify-between shrink-0 bg-sky-50/70 dark:bg-slate-950/60">
                <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'id' ? 'Skrip Otomasi' : 'Scripts'}
                </h2>
                <button
                  type="button"
                  onClick={() => onRunScript()}
                  className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded"
                >
                  <Play className="w-3 h-3 fill-current" />
                  <span>{lang === 'id' ? 'Jalankan' : 'Run'}</span>
                </button>
              </div>

              {/* Natural-Language Scripting Assistant */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!nlPrompt.trim()) return;
                  const gen = generateScriptFromPrompt(nlPrompt, network);
                  onChangeScriptCode(gen.code);
                  setAssistantNote(gen.summary);
                  onRunScript(gen.code);
                }}
                className="p-3 border-b border-sky-100 dark:border-slate-800 bg-sky-50/40 dark:bg-sky-950/20 space-y-1.5 shrink-0"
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
                    className="flex-1 min-w-0 px-2 py-1 text-[11px] bg-white dark:bg-slate-900 border border-sky-200 dark:border-sky-800 rounded focus:outline-none focus:ring-1 focus:ring-cyan-500"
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
                  JavaScript Editor (nodes, pipes, trace, review, commit, table, log)
                </label>
                <textarea
                  aria-label={lang === 'id' ? 'Editor Skrip JavaScript' : 'JavaScript Script Editor'}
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
                    {lang === 'id' ? 'Contoh Skrip' : 'Examples'} ({EPANETJS_EXAMPLE_SCRIPTS.length})
                  </span>
                  {examplesExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5" />
                  )}
                </button>

                {examplesExpanded && (
                  <div className="space-y-1">
                    {EPANETJS_EXAMPLE_SCRIPTS.map((ex) => (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => {
                          onChangeScriptCode(ex.code);
                          onRunScript(ex.code);
                        }}
                        className="w-full text-left px-2.5 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-sky-50 dark:hover:bg-sky-950/40 hover:text-sky-700 dark:hover:text-cyan-300 rounded transition-colors"
                      >
                        {ex.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
};
