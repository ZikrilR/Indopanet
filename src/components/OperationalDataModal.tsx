import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Info,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import {
  AssetSelectionItem,
  Curve,
  CurveType,
  CustomAttributeDef,
  CustomAttributeTarget,
  HydraulicNetwork,
  Pattern,
  PatternCategory,
  PipeLibraryItem,
  PumpLibraryItem,
  PumpModeType,
} from '../engine/types';
import { validateCurveData } from '../engine/reviewAndTools';
import { useI18n } from '../i18n/I18nContext';
import { OperationalTab } from './ActionToolbar';
import { VisualRuleBuilder, VisualSimpleControlBuilder } from './VisualRuleControlBuilder';

export interface OperationalDataModalProps {
  isOpen: boolean;
  initialTab: OperationalTab;
  network: HydraulicNetwork;
  selectedAssets?: AssetSelectionItem[];
  onClose: () => void;
  onUpdateNetwork: (updater: (prev: HydraulicNetwork) => HydraulicNetwork) => void;
}

const TARGET_LABELS: Array<{ id: CustomAttributeTarget; idLabel: string; enLabel: string }> = [
  { id: 'all', idLabel: 'Semua Aset', enLabel: 'All Assets' },
  { id: 'node', idLabel: 'Semua Node', enLabel: 'All Nodes' },
  { id: 'link', idLabel: 'Semua Link', enLabel: 'All Links' },
  { id: 'junction', idLabel: 'Junction', enLabel: 'Junction' },
  { id: 'pipe', idLabel: 'Pipa (Pipe)', enLabel: 'Pipe' },
  { id: 'pump', idLabel: 'Pompa (Pump)', enLabel: 'Pump' },
  { id: 'valve', idLabel: 'Katup (Valve)', enLabel: 'Valve' },
  { id: 'reservoir', idLabel: 'Reservoir', enLabel: 'Reservoir' },
  { id: 'tank', idLabel: 'Tangki (Tank)', enLabel: 'Tank' },
  { id: 'customer-point', idLabel: 'Titik Pelanggan', enLabel: 'Customer Point' },
];

export const OperationalDataModal: React.FC<OperationalDataModalProps> = ({
  isOpen,
  initialTab,
  network,
  selectedAssets = [],
  onClose,
  onUpdateNetwork,
}) => {
  const { lang, t } = useI18n();
  const isId = lang === 'id';

  const [tab, setTab] = useState<OperationalTab>(initialTab);
  const [patternCatFilter, setPatternCatFilter] = useState<PatternCategory | 'all'>('all');

  const [newControlText, setNewControlText] = useState('LINK P-1 OPEN IF NODE T-1 BELOW 2.0');
  const [newRuleBlock, setNewRuleBlock] = useState(
    'RULE PompaMalam\nIF SYSTEM CLOCKTIME >= 22:00\nAND NODE T-1 LEVEL < 4.5\nTHEN PUMP PMP-1 STATUS IS OPEN'
  );
  const [controlBuilderMode, setControlBuilderMode] = useState<'visual' | 'text'>('visual');

  // New Pipe Library form
  const [newPipeName, setNewPipeName] = useState('HDPE PN10 Ø110 mm');
  const [newPipeMat, setNewPipeMat] = useState('HDPE PN10');
  const [newPipeDiam, setNewPipeDiam] = useState(110);
  const [newPipeRough, setNewPipeRough] = useState(145);
  const [newPipeYear, setNewPipeYear] = useState<string>('2024');
  const [newPipeLeakArea, setNewPipeLeakArea] = useState<string>('');

  // New Pump Library form
  const [newPumpName, setNewPumpName] = useState(
    isId ? 'Pompa Sentrifugal 30 kW' : 'Centrifugal Pump 30 kW'
  );
  React.useEffect(() => {
    setNewPumpName((prev) => {
      if (isId && prev === 'Centrifugal Pump 30 kW') return 'Pompa Sentrifugal 30 kW';
      if (!isId && prev === 'Pompa Sentrifugal 30 kW') return 'Centrifugal Pump 30 kW';
      return prev;
    });
  }, [isId]);
  const [newPumpMode, setNewPumpMode] = useState<PumpModeType>('3-point');
  const [newPumpShutoff, setNewPumpShutoff] = useState(65);
  const [newPumpDesignQ, setNewPumpDesignQ] = useState(50);
  const [newPumpDesignH, setNewPumpDesignH] = useState(45);
  const [newPumpMaxQ, setNewPumpMaxQ] = useState(100);
  const [newPumpPower, setNewPumpPower] = useState(30);
  const [newPumpEff, setNewPumpEff] = useState(75);

  // New Custom Attribute form
  const [newAttrName, setNewAttrName] = useState('');
  const [newAttrTarget, setNewAttrTarget] = useState<CustomAttributeTarget>('pipe');
  const [newAttrType, setNewAttrType] = useState<'text' | 'number'>('text');
  const [newAttrUnit, setNewAttrUnit] = useState('');
  const [newAttrDefault, setNewAttrDefault] = useState('');
  const [newAttrNullable, setNewAttrNullable] = useState(true);

  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);

  React.useEffect(() => {
    setTab(initialTab);
  }, [initialTab, isOpen]);

  React.useEffect(() => {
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

  const makeUniqueKey = (existing: Record<string, unknown>, base: string, startIndex?: number): string => {
    if (startIndex === undefined && !(base in existing)) return base;
    let idx = startIndex ?? 2;
    let candidate = startIndex !== undefined ? `${base}_${idx}` : `${base}_${idx}`;
    while (candidate in existing) {
      idx += 1;
      candidate = `${base}_${idx}`;
    }
    return candidate;
  };

  const selectedPipeIds = useMemo(
    () =>
      selectedAssets
        .filter((s) => s.kind === 'link' && network.links[s.id]?.type === 'pipe')
        .map((s) => s.id),
    [selectedAssets, network.links]
  );

  const selectedPumpIds = useMemo(
    () =>
      selectedAssets
        .filter((s) => s.kind === 'link' && network.links[s.id]?.type === 'pump')
        .map((s) => s.id),
    [selectedAssets, network.links]
  );

  if (!isOpen) return null;

  const patterns = Object.values(network.patterns).filter(
    (p) => patternCatFilter === 'all' || (p.category || 'demand') === patternCatFilter
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t.toolbar.operationalData}
      className="ipn-modal-backdrop-enter fixed inset-0 z-[900] bg-slate-950/55 flex items-center justify-center p-2 sm:p-4"
    >
      <div className="ipn-modal-enter bg-white dark:bg-[#0D1524] border border-slate-200 dark:border-slate-700 rounded-[8px] shadow-[0_12px_28px_-8px_rgba(15,23,42,0.22)] dark:shadow-[0_16px_36px_-8px_rgba(0,0,0,0.72)] w-full max-w-4xl max-h-[90dvh] flex flex-col overflow-hidden text-xs">
        {/* Top Tab Navigation */}
        <div className="px-3 sm:px-4 pt-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1 overflow-x-auto">
            {(
              [
                { id: 'patterns', label: t.toolbar.patterns },
                { id: 'curves', label: t.toolbar.curves },
                { id: 'pumps', label: t.toolbar.pumpLibrary },
                { id: 'pipes', label: t.toolbar.pipeLibrary },
                { id: 'controls', label: t.operational.simpleControls },
                { id: 'rules', label: t.operational.ruleControls },
                { id: 'attributes', label: t.toolbar.customAttributes },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`ipn-tab-btn px-3 py-2 font-semibold border-b-2 whitespace-nowrap ${
                  tab === item.id
                    ? 'border-sky-600 text-sky-700 dark:text-cyan-300'
                    : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 pb-2"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {appliedBanner && (
          <div className="px-4 py-2 bg-emerald-50 dark:bg-emerald-950/50 border-b border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 flex items-center justify-between">
            <span className="flex items-center gap-1.5 font-medium">
              <Check className="w-3.5 h-3.5" />
              {appliedBanner}
            </span>
            <button type="button" onClick={() => setAppliedBanner(null)} className="text-xs underline">
              {t.common.close}
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* =====================================================
              1. PATTERNS
             ===================================================== */}
          {tab === 'patterns' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-slate-600 dark:text-slate-400 max-w-xl">
                  {t.operational.patternsDesc}
                </p>
                <div className="flex items-center gap-2">
                  <select
                    aria-label={t.operational.patternCategory}
                    value={patternCatFilter}
                    onChange={(e) => setPatternCatFilter(e.target.value as PatternCategory | 'all')}
                    className="px-2 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="all">{t.common.all}</option>
                    <option value="demand">{t.operational.catDemand}</option>
                    <option value="reservoir">{t.operational.catReservoir}</option>
                    <option value="pump">{t.operational.catPump}</option>
                    <option value="energy">{t.operational.catEnergy}</option>
                    <option value="source">{t.operational.catSource}</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const cat: PatternCategory =
                        patternCatFilter === 'all' ? 'demand' : patternCatFilter;
                      onUpdateNetwork((n) => {
                        const id = makeUniqueKey(n.patterns, 'PAT', Object.keys(n.patterns).length + 1);
                        const p: Pattern = {
                          id,
                          description: isId ? 'Pola Waktu Baru' : 'New Time Pattern',
                          category: cat,
                          multipliers: Array.from({ length: 24 }, (_, i) =>
                            cat === 'demand' ? Number((0.75 + Math.sin((i / 24) * Math.PI * 2) * 0.35).toFixed(2)) : 1.0
                          ),
                        };
                        return { ...n, patterns: { ...n.patterns, [id]: p } };
                      });
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isId ? 'Tambah Pattern' : 'Add Pattern'}</span>
                  </button>
                </div>
              </div>

              {patterns.length === 0 ? (
                <div className="p-6 text-center rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-slate-500">
                  {t.common.noData}
                </div>
              ) : (
                patterns.map((pat) => {
                  const maxMult = Math.max(1.5, ...pat.multipliers, 0.1);
                  return (
                    <div
                      key={pat.id}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-sky-50/20 dark:bg-slate-950/40 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
                          <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            {pat.id}
                          </span>
                          <select
                            aria-label={`${t.operational.patternCategory} ${pat.id}`}
                            value={pat.category || 'demand'}
                            onChange={(e) => {
                              const nextCat = e.target.value as PatternCategory;
                              onUpdateNetwork((n) => ({
                                ...n,
                                patterns: {
                                  ...n.patterns,
                                  [pat.id]: { ...pat, category: nextCat },
                                },
                              }));
                            }}
                            className="px-2 py-0.5 text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                          >
                            <option value="demand">{t.operational.catDemand}</option>
                            <option value="reservoir">{t.operational.catReservoir}</option>
                            <option value="pump">{t.operational.catPump}</option>
                            <option value="energy">{t.operational.catEnergy}</option>
                            <option value="source">{t.operational.catSource}</option>
                          </select>
                          <input
                            type="text"
                            value={pat.description}
                            onChange={(e) => {
                              const desc = e.target.value;
                              onUpdateNetwork((n) => ({
                                ...n,
                                patterns: {
                                  ...n.patterns,
                                  [pat.id]: { ...pat, description: desc },
                                },
                              }));
                            }}
                            className="flex-1 min-w-[120px] px-2 py-0.5 text-[11px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                          />
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateNetwork((n) => ({
                                ...n,
                                patterns: {
                                  ...n.patterns,
                                  [pat.id]: { ...pat, multipliers: [...pat.multipliers, 1.0] },
                                },
                              }))
                            }
                            className="px-2 py-0.5 text-[11px] border border-sky-300 dark:border-slate-700 rounded hover:bg-slate-100/80 dark:hover:bg-slate-800"
                          >
                            + {isId ? 'Langkah' : 'Step'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onUpdateNetwork((n) => {
                                const copyId = makeUniqueKey(n.patterns, `${pat.id}_COPY`);
                                return {
                                  ...n,
                                  patterns: {
                                    ...n.patterns,
                                    [copyId]: { ...pat, id: copyId, multipliers: [...pat.multipliers] },
                                  },
                                };
                              });
                            }}
                            title={t.common.duplicate}
                            className="p-1 text-slate-600 hover:text-sky-700 dark:text-slate-300 rounded"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateNetwork((n) => {
                                const next = { ...n.patterns };
                                delete next[pat.id];
                                return { ...n, patterns: next };
                              })
                            }
                            aria-label={`${t.common.delete} ${pat.id}`}
                            className="p-1 text-red-600 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Live SVG Multiplier Bar Preview */}
                      <div className="h-14 w-full bg-white dark:bg-slate-900 border border-slate-100 dark:border-slate-800 rounded p-1.5 flex items-end gap-0.5">
                        {pat.multipliers.map((val, i) => {
                          const hPct = Math.max(4, Math.min(100, (Math.max(0, val) / maxMult) * 100));
                          return (
                            <div
                              key={i}
                              title={`T${i + 1}: ${val}`}
                              className="flex-1 bg-gradient-to-t from-sky-600 to-cyan-400 rounded-t-xs transition-[height]"
                              style={{ height: `${hPct}%` }}
                            />
                          );
                        })}
                      </div>

                      {/* Multiplier Input Grid */}
                      <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-12 gap-1">
                        {pat.multipliers.map((m, idx) => (
                          <div key={idx} className="space-y-0.5">
                            <div className="text-[9px] text-center text-slate-400 font-mono">
                              #{idx + 1}
                            </div>
                            <input
                              type="number"
                              step="0.05"
                              value={m}
                              onChange={(e) => {
                                const next = [...pat.multipliers];
                                next[idx] = Number(e.target.value);
                                onUpdateNetwork((n) => ({
                                  ...n,
                                  patterns: { ...n.patterns, [pat.id]: { ...pat, multipliers: next } },
                                }));
                              }}
                              className="w-full px-1 py-0.5 text-center font-mono text-[10px] bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* =====================================================
              2. CURVES (with SVG plot & invalid-curve banner)
             ===================================================== */}
          {tab === 'curves' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-slate-600 dark:text-slate-400">
                  {t.operational.curvesDesc}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onUpdateNetwork((n) => {
                      const id = makeUniqueKey(n.curves, 'CRV', Object.keys(n.curves).length + 1);
                      const c: Curve = {
                        id,
                        curveType: 'PUMP',
                        description: isId ? 'Kurva Pompa Baru' : 'New Pump Curve',
                        points: [
                          { x: 0, y: 60 },
                          { x: 50, y: 45 },
                          { x: 100, y: 12 },
                        ],
                      };
                      return { ...n, curves: { ...n.curves, [id]: c } };
                    });
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isId ? 'Tambah Kurva' : 'Add Curve'}</span>
                </button>
              </div>

              {Object.values(network.curves).length === 0 ? (
                <div className="p-6 text-center rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-slate-500">
                  {t.common.noData}
                </div>
              ) : (
                Object.values(network.curves).map((c) => {
                  const validation = validateCurveData(c);
                  const pts = c.points;
                  const maxX = Math.max(1, ...pts.map((p) => p.x));
                  const maxY = Math.max(1, ...pts.map((p) => p.y));
                  const svgPoints = pts
                    .map((p) => {
                      const sx = 12 + (p.x / maxX) * 216;
                      const sy = 96 - (p.y / maxY) * 84;
                      return `${sx.toFixed(1)},${sy.toFixed(1)}`;
                    })
                    .join(' ');

                  return (
                    <div
                      key={c.id}
                      className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            {c.id}
                          </span>
                          <select
                            aria-label={`Type ${c.id}`}
                            value={c.curveType}
                            onChange={(e) =>
                              onUpdateNetwork((n) => ({
                                ...n,
                                curves: {
                                  ...n.curves,
                                  [c.id]: { ...c, curveType: e.target.value as CurveType },
                                },
                              }))
                            }
                            className="px-2 py-0.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                          >
                            <option value="PUMP">PUMP (H vs Q)</option>
                            <option value="EFFICIENCY">EFFICIENCY (% vs Q)</option>
                            <option value="VOLUME">VOLUME (V vs Level)</option>
                            <option value="HEADLOSS">HEADLOSS (HL vs Q)</option>
                          </select>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              const last = pts[pts.length - 1] ?? { x: 0, y: 50 };
                              const nextPts = [
                                ...pts,
                                { x: last.x + 25, y: Math.max(0, last.y - 10) },
                              ];
                              onUpdateNetwork((n) => ({
                                ...n,
                                curves: { ...n.curves, [c.id]: { ...c, points: nextPts } },
                              }));
                            }}
                            className="px-2 py-0.5 border border-sky-300 dark:border-slate-700 rounded hover:bg-slate-100/80"
                          >
                            + {isId ? 'Titik' : 'Point'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateNetwork((n) => {
                                const next = { ...n.curves };
                                delete next[c.id];
                                return { ...n, curves: next };
                              })
                            }
                            className="p-1 text-red-600 hover:bg-red-50 rounded"
                            aria-label={`${t.common.delete} ${c.id}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {!validation.valid && (
                        <div className="p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 flex items-start gap-2 text-[11px]">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                          <div>
                            <div className="font-semibold">
                              {isId ? validation.reasonId : validation.reasonEn}
                            </div>
                            <div>{t.operational.invalidCurveBanner}</div>
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 items-center">
                        <div className="space-y-1.5 min-w-0">
                          <div className="grid grid-cols-[24px_minmax(0,1fr)_minmax(0,1fr)_24px] gap-1.5 text-[10px] font-semibold text-slate-500">
                            <span>#</span>
                            <span>
                              {c.curveType === 'VOLUME'
                                ? isId
                                  ? 'Tinggi Muka (X)'
                                  : 'Level (X)'
                                : isId
                                  ? 'Debit / Aliran (X)'
                                  : 'Flow (X)'}
                            </span>
                            <span>
                              {c.curveType === 'PUMP'
                                ? 'Head (Y)'
                                : c.curveType === 'EFFICIENCY'
                                  ? isId
                                    ? 'Efisiensi % (Y)'
                                    : 'Eff % (Y)'
                                  : c.curveType === 'VOLUME'
                                    ? isId
                                      ? 'Volume (Y)'
                                      : 'Vol (Y)'
                                    : isId
                                      ? 'Kehilangan Head (Y)'
                                      : 'Headloss (Y)'}
                            </span>
                            <span />
                          </div>
                          {pts.map((pt, idx) => (
                            <div
                              key={idx}
                              className="grid grid-cols-[24px_minmax(0,1fr)_minmax(0,1fr)_24px] gap-1.5 items-center font-mono"
                            >
                              <span className="text-slate-400">#{idx + 1}</span>
                              <input
                                type="number"
                                value={pt.x}
                                onChange={(e) => {
                                  const nextPts = [...pts];
                                  nextPts[idx] = { ...pt, x: Number(e.target.value) };
                                  onUpdateNetwork((n) => ({
                                    ...n,
                                    curves: { ...n.curves, [c.id]: { ...c, points: nextPts } },
                                  }));
                                }}
                                className="w-full min-w-0 px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                              />
                              <input
                                type="number"
                                value={pt.y}
                                onChange={(e) => {
                                  const nextPts = [...pts];
                                  nextPts[idx] = { ...pt, y: Number(e.target.value) };
                                  onUpdateNetwork((n) => ({
                                    ...n,
                                    curves: { ...n.curves, [c.id]: { ...c, points: nextPts } },
                                  }));
                                }}
                                className="w-full min-w-0 px-2 py-1 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                              />
                              <button
                                type="button"
                                disabled={pts.length <= 1}
                                aria-label={isId ? `Hapus titik #${idx + 1}` : `Delete point #${idx + 1}`}
                                onClick={() => {
                                  const nextPts = pts.filter((_, i) => i !== idx);
                                  onUpdateNetwork((n) => ({
                                    ...n,
                                    curves: { ...n.curves, [c.id]: { ...c, points: nextPts } },
                                  }));
                                }}
                                className="p-1 text-red-500 hover:bg-red-50 rounded disabled:opacity-30"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>

                        {/* SVG Curve Chart */}
                        <div className="bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800 rounded p-2">
                          <svg viewBox="0 0 240 108" className="w-full h-28">
                            <line x1="12" y1="96" x2="228" y2="96" stroke="#94a3b8" strokeWidth="1" />
                            <line x1="12" y1="10" x2="12" y2="96" stroke="#94a3b8" strokeWidth="1" />
                            {pts.length >= 2 && (
                              <polyline
                                fill="none"
                                stroke={validation.valid ? '#0284c7' : '#d97706'}
                                strokeWidth="2.5"
                                points={svgPoints}
                              />
                            )}
                            {pts.map((p, idx) => (
                              <circle
                                key={idx}
                                cx={12 + (p.x / maxX) * 216}
                                cy={96 - (p.y / maxY) * 84}
                                r="3.5"
                                fill={validation.valid ? '#06b6d4' : '#f59e0b'}
                                stroke="#ffffff"
                                strokeWidth="1.2"
                              />
                            ))}
                          </svg>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* =====================================================
              3. PUMP LIBRARY
             ===================================================== */}
          {tab === 'pumps' && (
            <div className="space-y-3">
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {t.operational.pumpLibDesc}
              </p>

              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/40 space-y-2.5">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={newPumpName}
                    onChange={(e) => setNewPumpName(e.target.value)}
                    placeholder={isId ? 'Nama unit pompa' : 'Pump unit name'}
                    className="px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                  <select
                    value={newPumpMode}
                    onChange={(e) => setNewPumpMode(e.target.value as PumpModeType)}
                    className="px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="1-point">{t.rightPanel.pumpCurve1Point}</option>
                    <option value="3-point">{t.rightPanel.pumpCurve3Point}</option>
                    <option value="constant-power">{t.rightPanel.pumpConstantPower}</option>
                    <option value="custom-curve">{t.rightPanel.pumpCustomCurve}</option>
                  </select>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500 shrink-0">{isId ? 'Efisiensi %' : 'Eff %'}</span>
                    <input
                      type="number"
                      value={newPumpEff}
                      onChange={(e) => setNewPumpEff(Number(e.target.value))}
                      className="w-full px-2 py-1.5 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                </div>

                {newPumpMode === 'constant-power' ? (
                  <div className="flex items-center gap-2">
                    <span className="text-slate-500">{isId ? 'Daya (kW):' : 'Power (kW):'}</span>
                    <input
                      type="number"
                      value={newPumpPower}
                      onChange={(e) => setNewPumpPower(Number(e.target.value))}
                      className="w-32 px-2 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                    />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {newPumpMode === '3-point' && (
                      <div>
                        <label className="block text-[10px] text-slate-500">
                          {isId ? 'Head Shutoff' : 'Shutoff Head'}
                        </label>
                        <input
                          type="number"
                          value={newPumpShutoff}
                          onChange={(e) => setNewPumpShutoff(Number(e.target.value))}
                          className="w-full px-2 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                        />
                      </div>
                    )}
                    <div>
                      <label className="block text-[10px] text-slate-500">
                        {isId ? 'Debit Desain (Qd)' : 'Design Q'}
                      </label>
                      <input
                        type="number"
                        value={newPumpDesignQ}
                        onChange={(e) => setNewPumpDesignQ(Number(e.target.value))}
                        className="w-full px-2 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500">
                        {isId ? 'Head Desain (Hd)' : 'Design H'}
                      </label>
                      <input
                        type="number"
                        value={newPumpDesignH}
                        onChange={(e) => setNewPumpDesignH(Number(e.target.value))}
                        className="w-full px-2 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      />
                    </div>
                    {newPumpMode === '3-point' && (
                      <div>
                        <label className="block text-[10px] text-slate-500">
                          {isId ? 'Debit Maks (Qmaks)' : 'Max Q'}
                        </label>
                        <input
                          type="number"
                          value={newPumpMaxQ}
                          onChange={(e) => setNewPumpMaxQ(Number(e.target.value))}
                          className="w-full px-2 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                        />
                      </div>
                    )}
                  </div>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      if (!newPumpName.trim()) return;
                      const item: PumpLibraryItem = {
                        id: `pmplib_${Date.now()}`,
                        name: newPumpName.trim(),
                        pumpType: newPumpMode,
                        powerKw: newPumpMode === 'constant-power' ? newPumpPower : undefined,
                        shutoffHead: newPumpMode === '3-point' ? newPumpShutoff : undefined,
                        designFlow: newPumpMode !== 'constant-power' ? newPumpDesignQ : undefined,
                        designHead: newPumpMode !== 'constant-power' ? newPumpDesignH : undefined,
                        maxFlow: newPumpMode === '3-point' ? newPumpMaxQ : undefined,
                        maxHead: newPumpMode === '3-point' ? 0 : undefined,
                        efficiency: newPumpEff,
                        description: `${newPumpMode} · Eff ${newPumpEff}%`,
                      };
                      onUpdateNetwork((n) => ({
                        ...n,
                        pumpLibrary: [...(n.pumpLibrary ?? []), item],
                      }));
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isId ? 'Simpan ke Pustaka Pompa' : 'Add to Pump Library'}</span>
                  </button>
                </div>
              </div>

              {(network.pumpLibrary ?? []).length === 0 ? (
                <div className="p-5 text-center rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-slate-500">
                  {t.common.noData}
                </div>
              ) : (
                (network.pumpLibrary ?? []).map((lib) => (
                  <div
                    key={lib.id}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">{lib.name}</div>
                      <div className="text-[11px] font-mono text-slate-500">
                        {lib.pumpType} ·{' '}
                        {lib.pumpType === 'constant-power'
                          ? `${lib.powerKw ?? 0} kW`
                          : `Qd=${lib.designFlow ?? '-'}, Hd=${lib.designHead ?? '-'}`}
                        {' · '}Eff {lib.efficiency}%
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {selectedPumpIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateNetwork((n) => {
                              const nextLinks = { ...n.links };
                              selectedPumpIds.forEach((pid) => {
                                const cur = nextLinks[pid];
                                if (cur && cur.type === 'pump') {
                                  nextLinks[pid] = {
                                    ...cur,
                                    pumpType: lib.pumpType,
                                    power: lib.powerKw,
                                    shutoffHead: lib.shutoffHead,
                                    designFlow: lib.designFlow,
                                    designHead: lib.designHead,
                                    maxFlow: lib.maxFlow,
                                    maxHead: lib.maxHead,
                                    efficiency: lib.efficiency,
                                    curveId: lib.curveId,
                                  };
                                }
                              });
                              return { ...n, links: nextLinks };
                            });
                            setAppliedBanner(
                              isId
                                ? `Definisi "${lib.name}" diterapkan ke ${selectedPumpIds.length} pompa terpilih.`
                                : `Applied "${lib.name}" to ${selectedPumpIds.length} selected pump(s).`
                            );
                          }}
                          className="px-2.5 py-1 bg-sky-600 text-white rounded text-[11px] font-semibold"
                        >
                          {isId ? `Terapkan (${selectedPumpIds.length})` : `Apply (${selectedPumpIds.length})`}
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`${t.common.delete} ${lib.name}`}
                        onClick={() =>
                          onUpdateNetwork((n) => ({
                            ...n,
                            pumpLibrary: (n.pumpLibrary ?? []).filter((x) => x.id !== lib.id),
                          }))
                        }
                        className="p-1 text-red-600 hover:bg-red-50 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* =====================================================
              4. PIPE LIBRARY
             ===================================================== */}
          {tab === 'pipes' && (
            <div className="space-y-3">
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {t.operational.pipeLibDesc}
              </p>

              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/40 grid grid-cols-2 sm:grid-cols-6 gap-2 items-end">
                <div className="col-span-2">
                  <label className="block text-[10px] text-slate-500 mb-0.5">
                    {isId ? 'Nama Standar' : 'Preset Name'}
                  </label>
                  <input
                    type="text"
                    value={newPipeName}
                    onChange={(e) => setNewPipeName(e.target.value)}
                    className="w-full px-2 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Material</label>
                  <input
                    type="text"
                    value={newPipeMat}
                    onChange={(e) => setNewPipeMat(e.target.value)}
                    className="w-full px-2 py-1 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">Ø (mm)</label>
                  <input
                    type="number"
                    value={newPipeDiam}
                    onChange={(e) => setNewPipeDiam(Number(e.target.value))}
                    className="w-full px-2 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">C (H-W)</label>
                  <input
                    type="number"
                    value={newPipeRough}
                    onChange={(e) => setNewPipeRough(Number(e.target.value))}
                    className="w-full px-2 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!newPipeName.trim()) return;
                    const item: PipeLibraryItem = {
                      id: `lib_${Date.now()}`,
                      name: newPipeName.trim(),
                      material: newPipeMat.trim() || 'PVC SNI',
                      diameter: newPipeDiam,
                      roughness: newPipeRough,
                      installYear: newPipeYear ? Number(newPipeYear) : null,
                      leakArea: newPipeLeakArea ? Number(newPipeLeakArea) : null,
                    };
                    onUpdateNetwork((n) => ({
                      ...n,
                      pipeLibrary: [...(n.pipeLibrary ?? []), item],
                    }));
                  }}
                  className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded"
                >
                  + {t.common.add}
                </button>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">
                    {isId ? 'Tahun Pasang' : 'Install Year'}
                  </label>
                  <input
                    type="number"
                    placeholder="Null"
                    value={newPipeYear}
                    onChange={(e) => setNewPipeYear(e.target.value)}
                    className="w-full px-2 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-[10px] text-slate-500 mb-0.5">
                    {t.rightPanel.leakArea}
                  </label>
                  <input
                    type="number"
                    placeholder="Null"
                    value={newPipeLeakArea}
                    onChange={(e) => setNewPipeLeakArea(e.target.value)}
                    className="w-full px-2 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
              </div>

              {(network.pipeLibrary ?? []).map((lib) => (
                <div
                  key={lib.id}
                  className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-slate-800 dark:text-slate-100">{lib.name}</div>
                    <div className="text-[11px] font-mono text-slate-500">
                      {lib.material} · Ø{lib.diameter} mm · C={lib.roughness}
                      {lib.installYear ? ` · ${lib.installYear}` : ''}
                      {lib.leakArea ? ` · Leak=${lib.leakArea}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {selectedPipeIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateNetwork((n) => {
                            const nextLinks = { ...n.links };
                            selectedPipeIds.forEach((pid) => {
                              const cur = nextLinks[pid];
                              if (cur && cur.type === 'pipe') {
                                nextLinks[pid] = {
                                  ...cur,
                                  diameter: lib.diameter,
                                  roughness: lib.roughness,
                                  material: lib.material,
                                  installYear: lib.installYear ?? cur.installYear,
                                  leakArea: lib.leakArea ?? cur.leakArea,
                                };
                              }
                            });
                            return { ...n, links: nextLinks };
                          });
                          setAppliedBanner(
                            isId
                              ? `Standar "${lib.name}" diterapkan ke ${selectedPipeIds.length} pipa terpilih.`
                              : `Applied "${lib.name}" to ${selectedPipeIds.length} selected pipe(s).`
                          );
                        }}
                        className="px-2.5 py-1 bg-sky-600 text-white rounded text-[11px] font-semibold"
                      >
                        {isId ? `Terapkan (${selectedPipeIds.length})` : `Apply (${selectedPipeIds.length})`}
                      </button>
                    )}
                    <button
                      type="button"
                      aria-label={`${t.common.delete} ${lib.name}`}
                      onClick={() =>
                        onUpdateNetwork((n) => ({
                          ...n,
                          pipeLibrary: (n.pipeLibrary ?? []).filter((x) => x.id !== lib.id),
                        }))
                      }
                      className="p-1 text-red-600 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* =====================================================
              5 & 6. SIMPLE CONTROLS & RULE-BASED CONTROLS
             ===================================================== */}
          {(tab === 'controls' || tab === 'rules') && (
            <div className="space-y-3">
              {/* Info Banner */}
              <div className="p-2.5 rounded-lg bg-sky-50 dark:bg-sky-950/40 border border-slate-200 dark:border-slate-700 text-sky-900 dark:text-cyan-200 flex items-start gap-2 text-[11px]">
                <Info className="w-4 h-4 shrink-0 mt-0.5 text-sky-600 dark:text-cyan-400" />
                <span>{t.operational.controlsBanner}</span>
              </div>

              {/* Builder Mode Toggle */}
              <div className="flex items-center justify-between gap-2">
                <div
                  role="tablist"
                  className="inline-flex rounded border border-slate-200 dark:border-slate-700 overflow-hidden bg-slate-50 dark:bg-slate-900"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={controlBuilderMode === 'visual'}
                    data-testid="ctrl-mode-visual"
                    onClick={() => setControlBuilderMode('visual')}
                    className={`ipn-tab-btn px-2.5 py-1 text-[11px] font-medium cursor-pointer border-r border-slate-200 dark:border-slate-700 ${
                      controlBuilderMode === 'visual'
                        ? 'bg-sky-600 text-white dark:bg-cyan-600'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isId ? 'Builder Visual' : 'Visual Builder'}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={controlBuilderMode === 'text'}
                    data-testid="ctrl-mode-text"
                    onClick={() => setControlBuilderMode('text')}
                    className={`ipn-tab-btn px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                      controlBuilderMode === 'text'
                        ? 'bg-sky-600 text-white dark:bg-cyan-600'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    {isId ? 'Sintaks Teks' : 'Text Syntax'}
                  </button>
                </div>
                <span className="text-[10.5px] text-slate-500">
                  {tab === 'controls'
                    ? `${network.controls.length} ${isId ? 'kontrol aktif' : 'control(s)'}`
                    : `${(network.rules ?? []).length} ${isId ? 'rule aktif' : 'rule(s)'}`}
                </span>
              </div>

              {tab === 'controls' ? (
                <>
                  {controlBuilderMode === 'visual' ? (
                    <VisualSimpleControlBuilder
                      network={network}
                      lang={lang}
                      onAddControl={(text) =>
                        onUpdateNetwork((n) => ({
                          ...n,
                          controls: [
                            ...n.controls,
                            { id: `CTRL_${Date.now()}`, enabled: true, text },
                          ],
                        }))
                      }
                    />
                  ) : (
                    <div className="flex flex-wrap sm:flex-nowrap gap-2">
                      <input
                        type="text"
                        value={newControlText}
                        onChange={(e) => setNewControlText(e.target.value)}
                        className="flex-1 min-w-0 px-2.5 py-1.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!newControlText.trim()) return;
                          onUpdateNetwork((n) => ({
                            ...n,
                            controls: [
                              ...n.controls,
                              { id: `CTRL_${Date.now()}`, enabled: true, text: newControlText.trim() },
                            ],
                          }));
                        }}
                        className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded shrink-0"
                      >
                        {t.common.add}
                      </button>
                    </div>
                  )}

                  {network.controls.length === 0 ? (
                    <div className="p-5 text-center rounded border border-dashed border-slate-300 dark:border-slate-700 text-slate-500">
                      {t.common.noData}
                    </div>
                  ) : (
                    network.controls.map((c) => (
                      <div
                        key={c.id}
                        className="p-2.5 rounded border border-slate-200 dark:border-slate-800 flex items-center gap-2"
                      >
                        <input
                          type="checkbox"
                          checked={c.enabled}
                          onChange={(e) =>
                            onUpdateNetwork((n) => ({
                              ...n,
                              controls: n.controls.map((x) =>
                                x.id === c.id ? { ...x, enabled: e.target.checked } : x
                              ),
                            }))
                          }
                          className="accent-sky-600"
                        />
                        <input
                          type="text"
                          value={c.text}
                          onChange={(e) =>
                            onUpdateNetwork((n) => ({
                              ...n,
                              controls: n.controls.map((x) =>
                                x.id === c.id ? { ...x, text: e.target.value } : x
                              ),
                            }))
                          }
                          className="flex-1 min-w-0 font-mono text-[11px] bg-transparent border-b border-transparent focus:border-sky-400 outline-none"
                        />
                        <button
                          type="button"
                          aria-label={`${t.common.delete} ${c.id}`}
                          onClick={() =>
                            onUpdateNetwork((n) => ({
                              ...n,
                              controls: n.controls.filter((x) => x.id !== c.id),
                            }))
                          }
                          className="text-red-600 hover:text-red-800 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </>
              ) : (
                <>
                  {controlBuilderMode === 'visual' ? (
                    <VisualRuleBuilder
                      network={network}
                      lang={lang}
                      onAddRule={(block) =>
                        onUpdateNetwork((n) => ({
                          ...n,
                          rules: [
                            ...(n.rules ?? []),
                            { id: `RULE_${Date.now()}`, enabled: true, text: block },
                          ],
                        }))
                      }
                    />
                  ) : (
                    <div className="space-y-1.5">
                      <textarea
                        rows={4}
                        value={newRuleBlock}
                        onChange={(e) => setNewRuleBlock(e.target.value)}
                        className="w-full px-2.5 py-1.5 font-mono text-[11px] bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      />
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            if (!newRuleBlock.trim()) return;
                            onUpdateNetwork((n) => ({
                              ...n,
                              rules: [
                                ...(n.rules ?? []),
                                { id: `RULE_${Date.now()}`, enabled: true, text: newRuleBlock.trim() },
                              ],
                            }));
                          }}
                          className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded"
                        >
                          + {isId ? 'Tambah Rule' : 'Add Rule'}
                        </button>
                      </div>
                    </div>
                  )}
                  {(network.rules ?? []).length === 0 ? (
                    <div className="p-5 text-center rounded border border-dashed border-slate-300 dark:border-slate-700 text-slate-500">
                      {t.common.noData}
                    </div>
                  ) : (
                    (network.rules ?? []).map((r) => (
                      <div
                        key={r.id}
                        className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-sky-50/30 dark:bg-slate-950/40 flex items-start gap-2"
                      >
                        <input
                          type="checkbox"
                          checked={r.enabled}
                          onChange={(e) =>
                            onUpdateNetwork((n) => ({
                              ...n,
                              rules: (n.rules ?? []).map((x) =>
                                x.id === r.id ? { ...x, enabled: e.target.checked } : x
                              ),
                            }))
                          }
                          className="accent-sky-600 mt-1"
                        />
                        <textarea
                          rows={Math.max(2, r.text.split('\n').length)}
                          value={r.text}
                          onChange={(e) =>
                            onUpdateNetwork((n) => ({
                              ...n,
                              rules: (n.rules ?? []).map((x) =>
                                x.id === r.id ? { ...x, text: e.target.value } : x
                              ),
                            }))
                          }
                          className="flex-1 font-mono text-[11px] bg-transparent border border-transparent focus:border-sky-400 rounded p-1 outline-none"
                        />
                        <button
                          type="button"
                          aria-label={`${t.common.delete} ${r.id}`}
                          onClick={() =>
                            onUpdateNetwork((n) => ({
                              ...n,
                              rules: (n.rules ?? []).filter((x) => x.id !== r.id),
                            }))
                          }
                          className="text-red-600 hover:text-red-800 shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </>
              )}
            </div>
          )}

          {/* =====================================================
              7. CUSTOM ATTRIBUTES (All 10 asset target types)
             ===================================================== */}
          {tab === 'attributes' && (
            <div className="space-y-3">
              <p className="text-[11px] text-slate-600 dark:text-slate-400">
                {t.operational.customAttrsDesc}
              </p>

              <div className="p-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/40 grid grid-cols-1 sm:grid-cols-6 gap-2 items-end">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] text-slate-500 mb-0.5">
                    {isId ? 'Nama Atribut' : 'Attribute Name'}
                  </label>
                  <input
                    type="text"
                    value={newAttrName}
                    onChange={(e) => setNewAttrName(e.target.value)}
                    placeholder={isId ? 'cth. Kedalaman Tanam' : 'e.g. Burial Depth'}
                    className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">
                    {isId ? 'Berlaku Untuk' : 'Applies To'}
                  </label>
                  <select
                    value={newAttrTarget}
                    onChange={(e) => setNewAttrTarget(e.target.value as CustomAttributeTarget)}
                    className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    {TARGET_LABELS.map((tl) => (
                      <option key={tl.id} value={tl.id}>
                        {isId ? tl.idLabel : tl.enLabel}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">
                    {isId ? 'Tipe Data' : 'Data Type'}
                  </label>
                  <select
                    value={newAttrType}
                    onChange={(e) => setNewAttrType(e.target.value as 'text' | 'number')}
                    className="w-full px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="text">{isId ? 'Teks' : 'Text'}</option>
                    <option value="number">{isId ? 'Angka' : 'Number'}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-500 mb-0.5">
                    {isId ? 'Satuan / Default' : 'Unit / Default'}
                  </label>
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={newAttrUnit}
                        onChange={(e) => setNewAttrUnit(e.target.value)}
                        placeholder={isId ? 'satuan' : 'unit'}
                        className="w-16 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      />
                      <input
                        type="text"
                        value={newAttrDefault}
                        onChange={(e) => setNewAttrDefault(e.target.value)}
                        placeholder={isId ? 'bawaan' : 'default'}
                        className="flex-1 min-w-0 px-2 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                      />
                    </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1 text-[11px] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newAttrNullable}
                      onChange={(e) => setNewAttrNullable(e.target.checked)}
                      className="accent-sky-600"
                    />
                    <span>Null</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (!newAttrName.trim()) return;
                      const parsedDefault =
                        newAttrDefault.trim() === ''
                          ? newAttrNullable
                            ? null
                            : newAttrType === 'number'
                              ? 0
                              : ''
                          : newAttrType === 'number'
                            ? Number(newAttrDefault) || 0
                            : newAttrDefault.trim();
                      const def: CustomAttributeDef = {
                        id: `attr_${Date.now()}`,
                        name: newAttrName.trim(),
                        appliesTo: newAttrTarget,
                        type: newAttrType,
                        unit: newAttrUnit.trim() || undefined,
                        defaultValue: parsedDefault,
                        nullable: newAttrNullable,
                      };
                      onUpdateNetwork((n) => ({
                        ...n,
                        customAttributes: [...(n.customAttributes ?? []), def],
                      }));
                      setNewAttrName('');
                      setNewAttrUnit('');
                      setNewAttrDefault('');
                    }}
                    className="px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white font-semibold rounded"
                  >
                    + {t.common.add}
                  </button>
                </div>
              </div>

              {(network.customAttributes ?? []).length === 0 ? (
                <div className="p-5 text-center rounded border border-dashed border-slate-300 dark:border-slate-700 text-slate-500">
                  {t.common.noData}
                </div>
              ) : (
                (network.customAttributes ?? []).map((a) => (
                  <div
                    key={a.id}
                    className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-sky-50/30 dark:bg-slate-950/40 flex items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {a.name}{' '}
                        {a.unit && (
                          <span className="text-[10px] font-mono text-sky-700 dark:text-cyan-300">
                            ({a.unit})
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {a.appliesTo} · {a.type}
                        {a.nullable !== false ? ' · nullable' : ''}
                        {a.defaultValue !== null && a.defaultValue !== undefined
                          ? ` · default=${a.defaultValue}`
                          : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateNetwork((n) => ({
                          ...n,
                          customAttributes: (n.customAttributes ?? []).filter((x) => x.id !== a.id),
                        }))
                      }
                      className="text-red-600 hover:text-red-800"
                      aria-label={`${t.common.delete} ${a.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
