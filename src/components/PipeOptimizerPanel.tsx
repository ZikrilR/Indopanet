import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Play,
  Square,
  TrendingDown,
} from 'lucide-react';
import {
  BoqSettings,
  formatIdr,
  getEffectivePriceDiameters,
} from '../engine/boqEstimator';
import {
  applyPipeOptimizationToNetwork,
  createDefaultPipeOptimizationConfig,
  PipeOptimizationReport,
  runPipeOptimization,
} from '../engine/pipeOptimizer';
import { HydraulicNetwork } from '../engine/types';
import { runSandboxSimulationAsync } from '../engine/wasmSolver';

export interface PipeOptimizerPanelProps {
  lang: 'id' | 'en';
  network: HydraulicNetwork;
  boqSettings: BoqSettings;
  selectedPipeIds: string[];
  onUpdateNetwork?: (updater: (prev: HydraulicNetwork) => HydraulicNetwork) => void;
  onSelectPipe?: (pipeId: string) => void;
}

const ParetoTradeoffSvg: React.FC<{
  report: PipeOptimizationReport;
  targetMinPressureM: number;
  isEn: boolean;
}> = ({ report, targetMinPressureM, isEn }) => {
  const pts = report.paretoPoints;
  if (pts.length < 2) return null;

  const w = 360;
  const h = 112;
  const padL = 48;
  const padR = 14;
  const padT = 12;
  const padB = 22;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const costs = pts.map((p) => p.costIdr);
  const pressures = [...pts.map((p) => p.minPressureM), targetMinPressureM];
  const minCost = Math.min(...costs);
  const maxCost = Math.max(...costs);
  const costSpan = Math.max(1, maxCost - minCost);
  const minP = Math.floor(Math.min(...pressures) - 1);
  const maxP = Math.ceil(Math.max(...pressures) + 1);
  const pSpan = Math.max(1, maxP - minP);

  const xOf = (c: number) => padL + ((c - minCost) / costSpan) * plotW;
  const yOf = (p: number) => padT + plotH - ((p - minP) / pSpan) * plotH;

  const poly = pts.map((p) => `${xOf(p.costIdr).toFixed(1)},${yOf(p.minPressureM).toFixed(1)}`).join(' ');
  const targetY = yOf(targetMinPressureM);
  const first = pts[0];
  const last = pts[pts.length - 1];

  return (
    <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-2">
      <div className="flex items-center justify-between mb-1">
        <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
          {isEn ? 'Cost vs Min Pressure Progression' : 'Progres Biaya vs Tekanan Minimum'}
        </span>
        <span className="text-[10px] font-mono text-slate-500">
          {report.evaluations} {isEn ? 'WASM runs' : 'uji WASM'}
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[108px]">
        <line x1={padL} y1={padT} x2={padL} y2={h - padB} stroke="#cbd5e1" strokeWidth="1" />
        <line x1={padL} y1={h - padB} x2={w - padR} y2={h - padB} stroke="#cbd5e1" strokeWidth="1" />
        <line
          x1={padL}
          y1={targetY}
          x2={w - padR}
          y2={targetY}
          stroke="#0ea5e9"
          strokeWidth="1"
          strokeDasharray="3 3"
        />
        <text x={padL - 4} y={targetY + 3} fontSize="8" fill="#0284c7" textAnchor="end">
          {targetMinPressureM}m
        </text>
        <text x={padL - 4} y={padT + 4} fontSize="8" fill="#64748b" textAnchor="end">
          {maxP}m
        </text>
        <text x={padL - 4} y={h - padB} fontSize="8" fill="#64748b" textAnchor="end">
          {minP}m
        </text>
        <text x={padL} y={h - 6} fontSize="8" fill="#64748b" textAnchor="start">
          {formatIdr(minCost, true)}
        </text>
        <text x={w - padR} y={h - 6} fontSize="8" fill="#64748b" textAnchor="end">
          {formatIdr(maxCost, true)}
        </text>

        <polyline fill="none" stroke="#0B6E8C" strokeWidth="1.6" points={poly} />
        {pts.map((p) => (
          <circle
            key={p.step}
            cx={xOf(p.costIdr)}
            cy={yOf(p.minPressureM)}
            r={p.step === first.step || p.step === last.step ? 3.5 : 2}
            fill={
              p.step === last.step
                ? p.feasible
                  ? '#10b981'
                  : '#f59e0b'
                : p.step === first.step
                  ? '#64748b'
                  : '#0B6E8C'
            }
          />
        ))}
      </svg>
    </div>
  );
};

export const PipeOptimizerPanel: React.FC<PipeOptimizerPanelProps> = ({
  lang,
  network,
  boqSettings,
  selectedPipeIds,
  onUpdateNetwork,
  onSelectPipe,
}) => {
  const isEn = lang === 'en';
  const defaults = useMemo(() => createDefaultPipeOptimizationConfig(), []);
  const availableDns = useMemo(
    () => getEffectivePriceDiameters(boqSettings),
    [boqSettings]
  );

  const [targetMinPressureM, setTargetMinPressureM] = useState(defaults.targetMinPressureM);
  const [targetMaxVelocityMs, setTargetMaxVelocityMs] = useState(defaults.targetMaxVelocityMs);
  const [minDiameterMm, setMinDiameterMm] = useState(defaults.minDiameterMm);
  const [maxDiameterMm, setMaxDiameterMm] = useState(defaults.maxDiameterMm);
  const [useSelectedOnly, setUseSelectedOnly] = useState(false);

  const [running, setRunning] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<PipeOptimizationReport | null>(null);
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, []);

  const activePipeCount = useMemo(
    () =>
      Object.values(network.links).filter(
        (l) => l.type === 'pipe' && l.enabled !== false && l.status !== 'Closed'
      ).length,
    [network.links]
  );

  const handleRun = async () => {
    setError(null);
    setAppliedNotice(null);
    if (activePipeCount === 0) {
      setError(
        isEn
          ? 'Add at least one active pipe before running optimization.'
          : 'Tambahkan minimal satu pipa aktif sebelum menjalankan optimasi.'
      );
      return;
    }
    if (minDiameterMm > maxDiameterMm) {
      setError(
        isEn
          ? 'Minimum DN must be less than or equal to maximum DN.'
          : 'DN minimum harus lebih kecil atau sama dengan DN maksimum.'
      );
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setProgressPct(2);
    setProgressLabel(isEn ? 'Preparing sandbox...' : 'Menyiapkan sandbox...');

    try {
      const result = await runPipeOptimization(network, {
        boqSettings,
        config: {
          targetMinPressureM,
          targetMaxVelocityMs,
          minDiameterMm,
          maxDiameterMm,
          maxIterations: 28,
          allowedPipeIds:
            useSelectedOnly && selectedPipeIds.length > 0 ? selectedPipeIds : undefined,
        },
        shouldAbort: () => controller.signal.aborted,
        onProgress: (pct, label) => {
          if (!mountedRef.current) return;
          setProgressPct(pct);
          setProgressLabel(label);
        },
        evaluateSimulation: (net) =>
          runSandboxSimulationAsync(net, { signal: controller.signal, lang }),
      });
      if (!mountedRef.current) return;
      setReport(result);
    } catch (err) {
      if (!mountedRef.current) return;
      if (err instanceof Error && err.name === 'AbortError') {
        setError(isEn ? 'Optimization canceled.' : 'Optimasi dibatalkan.');
      } else {
        setError(
          err instanceof Error
            ? err.message
            : isEn
              ? 'Optimization failed.'
              : 'Gagal menjalankan optimasi.'
        );
      }
    } finally {
      if (mountedRef.current) {
        setRunning(false);
      }
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleApply = () => {
    if (!report || report.changes.length === 0 || !onUpdateNetwork) return;
    onUpdateNetwork((prev) => applyPipeOptimizationToNetwork(prev, report.changes));
    setAppliedNotice(
      isEn
        ? `Applied ${report.changes.length} pipe diameter update(s). Use Undo (Ctrl+Z) to revert.`
        : `Berhasil menerapkan ${report.changes.length} perubahan diameter pipa. Gunakan Undo (Ctrl+Z) untuk membatalkan.`
    );
  };

  const notes = report ? (isEn ? report.notesEn : report.notesId) : [];

  return (
    <div className="space-y-2" data-testid="pipe-optimizer-panel">
      {/* Controls bar */}
      <div className="flex flex-wrap items-end gap-2 p-2 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50">
        <label className="flex flex-col gap-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
          <span>{isEn ? 'Min Pressure (m)' : 'Tekanan Min (m)'}</span>
          <input
            type="number"
            min={0}
            max={60}
            step={0.5}
            value={targetMinPressureM}
            onChange={(e) => {
              const v = Number(e.target.value);
              setTargetMinPressureM(Number.isFinite(v) ? Math.max(0, Math.min(60, v)) : 0);
            }}
            data-testid="opt-min-pressure-input"
            className="w-20 px-2 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
          <span>{isEn ? 'Max Vel. (m/s)' : 'Kec. Maks (m/s)'}</span>
          <input
            type="number"
            min={0.5}
            max={6}
            step={0.1}
            value={targetMaxVelocityMs}
            onChange={(e) => {
              const v = Number(e.target.value);
              setTargetMaxVelocityMs(Number.isFinite(v) ? Math.max(0.5, Math.min(6, v)) : 0.5);
            }}
            className="w-20 px-2 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
          <span>{isEn ? 'Min DN (mm)' : 'DN Min (mm)'}</span>
          <select
            value={minDiameterMm}
            onChange={(e) => setMinDiameterMm(Number(e.target.value))}
            className="px-2 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          >
            {availableDns.map((dn) => (
              <option key={dn} value={dn}>
                DN{dn}
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-0.5 text-[10px] font-medium text-slate-600 dark:text-slate-300">
          <span>{isEn ? 'Max DN (mm)' : 'DN Maks (mm)'}</span>
          <select
            value={maxDiameterMm}
            onChange={(e) => setMaxDiameterMm(Number(e.target.value))}
            className="px-2 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
          >
            {availableDns.map((dn) => (
              <option key={dn} value={dn}>
                DN{dn}
              </option>
            ))}
          </select>
        </label>

        {selectedPipeIds.length > 0 && (
          <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] text-slate-700 dark:text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={useSelectedOnly}
              onChange={(e) => setUseSelectedOnly(e.target.checked)}
              className="accent-[#0B6E8C]"
            />
            <span>
              {isEn
                ? `Selected pipes (${selectedPipeIds.length})`
                : `Pipa terpilih (${selectedPipeIds.length})`}
            </span>
          </label>
        )}

        <div className="flex items-center gap-1.5 ml-auto">
          {running ? (
            <button
              type="button"
              onClick={handleCancel}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-[11px] font-semibold bg-rose-600 hover:bg-rose-700 text-white"
            >
              <Square className="w-3 h-3" />
              <span>{isEn ? 'Stop' : 'Hentikan'}</span>
            </button>
          ) : (
            <button
              type="button"
              data-testid="opt-run-btn"
              onClick={() => void handleRun()}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-[11px] font-semibold bg-[#0B6E8C] hover:bg-[#0c627a] text-white"
            >
              <Play className="w-3 h-3" />
              <span>{isEn ? 'Run Optimizer' : 'Jalankan Optimasi'}</span>
            </button>
          )}
        </div>
      </div>

      {running && (
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-sky-950/30 text-[11px] text-sky-900 dark:text-sky-200">
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span className="font-mono tabular-nums">{progressPct}%</span>
          <span className="truncate">{progressLabel}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded border border-rose-200 dark:border-rose-800 bg-rose-50/70 dark:bg-rose-950/30 text-[11px] text-rose-800 dark:text-rose-200">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {appliedNotice && (
        <div className="flex items-center gap-2 px-2.5 py-1.5 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-[11px] text-emerald-900 dark:text-emerald-200">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{appliedNotice}</span>
        </div>
      )}

      {!report && !running && !error && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1">
          {isEn
            ? 'Deterministically optimizes commercial pipe diameters against BOQ unit prices while enforcing SPAM minimum pressure and velocity via EPANET 2.2 WASM.'
            : 'Mengoptimalkan diameter pipa komersial terhadap harga satuan RAB sambil menjaga tekanan minimum & batas kecepatan SPAM melalui EPANET 2.2 WASM.'}
        </p>
      )}

      {report && (
        <div className="space-y-2">
          {/* KPI Comparison Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
            <div className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div className="text-[10px] text-slate-500 uppercase">
                {isEn ? 'Baseline Pipe Cost' : 'Biaya Pipa Awal'}
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatIdr(report.baseline.totalPipeCostIdr, true)}
              </div>
            </div>
            <div className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div className="text-[10px] text-slate-500 uppercase">
                {isEn ? 'Optimized Cost' : 'Biaya Optimal'}
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatIdr(report.optimized.totalPipeCostIdr, true)}
              </div>
            </div>
            <div
              className={`px-2.5 py-1.5 rounded border ${
                report.savingsIdr >= 0
                  ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30'
                  : 'border-amber-200 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30'
              }`}
            >
              <div className="text-[10px] text-slate-600 dark:text-slate-300 uppercase flex items-center gap-1">
                <TrendingDown className="w-3 h-3" />
                <span>{report.savingsIdr >= 0 ? (isEn ? 'Savings' : 'Penghematan') : isEn ? 'Added Investment' : 'Tambahan Biaya'}</span>
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatIdr(Math.abs(report.savingsIdr), true)}{' '}
                <span className="text-[10px] font-medium">
                  ({Math.abs(report.savingsPct)}%)
                </span>
              </div>
            </div>
            <div className="px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
              <div className="text-[10px] text-slate-500 uppercase">
                {isEn ? 'Min Pressure' : 'Tekanan Minimum'}
              </div>
              <div className="text-xs font-bold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {report.baseline.minPressureM} m →{' '}
                <span className={report.converged ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>
                  {report.optimized.minPressureM} m
                </span>
              </div>
            </div>
          </div>

          {notes.map((n, i) => (
            <div
              key={i}
              className="text-[11px] px-2.5 py-1 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/40 text-slate-700 dark:text-slate-300"
            >
              {n}
            </div>
          ))}

          <ParetoTradeoffSvg
            report={report}
            targetMinPressureM={targetMinPressureM}
            isEn={isEn}
          />

          {report.changes.length > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                  {isEn
                    ? `Recommended Changes (${report.changes.length})`
                    : `Rekomendasi Perubahan Diameter (${report.changes.length})`}
                </span>
                {onUpdateNetwork && (
                  <button
                    type="button"
                    data-testid="opt-apply-btn"
                    onClick={handleApply}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{isEn ? 'Apply Optimization' : 'Terapkan Optimasi'}</span>
                  </button>
                )}
              </div>
              <div className="max-h-44 overflow-auto rounded border border-slate-200 dark:border-slate-800">
                <table className="w-full text-[11px] border-collapse">
                  <thead className="bg-slate-100 dark:bg-slate-800 sticky top-0 text-slate-600 dark:text-slate-300">
                    <tr>
                      <th className="px-2 py-1 text-left font-medium">{isEn ? 'Pipe' : 'Pipa'}</th>
                      <th className="px-2 py-1 text-left font-medium">{isEn ? 'Material' : 'Material'}</th>
                      <th className="px-2 py-1 text-right font-medium">{isEn ? 'Length' : 'Panjang'}</th>
                      <th className="px-2 py-1 text-right font-medium">DN (mm)</th>
                      <th className="px-2 py-1 text-right font-medium">{isEn ? 'Cost Delta' : 'Selisih Biaya'}</th>
                      <th className="px-2 py-1 text-right font-medium">V (m/s)</th>
                    </tr>
                  </thead>
                  <tbody className="font-mono tabular-nums divide-y divide-slate-100 dark:divide-slate-800">
                    {report.changes.map((c) => (
                      <tr
                        key={c.pipeId}
                        onClick={() => onSelectPipe?.(c.pipeId)}
                        className="hover:bg-slate-50/80 dark:hover:bg-slate-800/60 cursor-pointer"
                      >
                        <td className="px-2 py-1 font-semibold text-[#0B6E8C] dark:text-cyan-400">
                          {c.pipeId}
                        </td>
                        <td className="px-2 py-1 font-sans text-slate-600 dark:text-slate-300">
                          {c.material}
                        </td>
                        <td className="px-2 py-1 text-right">{c.lengthM} m</td>
                        <td className="px-2 py-1 text-right">
                          {c.oldDiameterMm} →{' '}
                          <span
                            className={
                              c.status === 'downsize'
                                ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                : 'text-amber-600 dark:text-amber-400 font-semibold'
                            }
                          >
                            {c.newDiameterMm}
                          </span>
                        </td>
                        <td
                          className={`px-2 py-1 text-right font-semibold ${
                            c.costDeltaIdr <= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {c.costDeltaIdr <= 0 ? '−' : '+'}
                          {formatIdr(Math.abs(c.costDeltaIdr), true)}
                        </td>
                        <td className="px-2 py-1 text-right">{c.finalVelocityMs}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
