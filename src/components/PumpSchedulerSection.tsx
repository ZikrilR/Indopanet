import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  Square,
  TrendingDown,
} from 'lucide-react';
import {
  applyPumpScheduleToNetwork,
  createDefaultPlnTariffConfig,
  isHourInWbp,
  PumpScheduleCandidate,
  PumpScheduleOptimizationReport,
  runPumpScheduleOptimization,
} from '../engine/pumpScheduler';
import { HydraulicNetwork } from '../engine/types';
import { runSandboxSimulationAsync } from '../engine/wasmSolver';

export interface PumpSchedulerSectionProps {
  network: HydraulicNetwork;
  lang: 'id' | 'en';
  onUpdateNetwork?: (updater: (prev: HydraulicNetwork) => HydraulicNetwork) => void;
}

function fmtRp(val: number, isEn: boolean): string {
  const num = Math.round(Number.isFinite(val) ? val : 0);
  return isEn ? `Rp ${num.toLocaleString('en-US')}` : `Rp ${num.toLocaleString('id-ID')}`;
}

const PlnHourlyChartSvg: React.FC<{
  baseline: PumpScheduleCandidate;
  selected: PumpScheduleCandidate;
  wbpStartHour: number;
  wbpEndHour: number;
  isEn: boolean;
}> = ({ baseline, selected, wbpStartHour, wbpEndHour, isEn }) => {
  const basePts = baseline.metrics.hourlyPoints;
  const selPts = selected.metrics.hourlyPoints;
  if (basePts.length < 2) return null;

  const w = 620;
  const h = 108;
  const padL = 40;
  const padR = 10;
  const padT = 14;
  const padB = 20;
  const pw = w - padL - padR;
  const ph = h - padT - padB;

  const maxKw = Math.max(
    1,
    ...basePts.map((p) => p.totalKw),
    ...selPts.map((p) => p.totalKw)
  ) * 1.15;
  const count = Math.min(25, basePts.length);
  const slotW = pw / count;

  return (
    <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-2">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1 text-[10px]">
        <span className="font-semibold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
          {isEn ? '24h Load Profile vs PLN WBP Zone' : 'Profil Daya 24 Jam vs Zona Tarif WBP PLN'}
        </span>
        <span className="flex items-center gap-3 text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2 rounded-sm bg-amber-200/80 border border-amber-400" />
            WBP ({wbpStartHour}:00–{wbpEndHour}:00)
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2 rounded-sm bg-slate-300" />
            Baseline
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-2.5 h-2 rounded-sm bg-[#0B6E8C]" />
            {isEn ? 'Selected' : 'Terpilih'}
          </span>
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[106px]">
        {Array.from({ length: count }).map((_, i) => {
          const bp = basePts[i];
          const sp = selPts[i] ?? bp;
          const x = padL + i * slotW;
          const inWbp = isHourInWbp(bp.hourOfDay, wbpStartHour, wbpEndHour);
          const bh = (bp.totalKw / maxKw) * ph;
          const sh = (sp.totalKw / maxKw) * ph;
          return (
            <g key={i}>
              {inWbp && (
                <rect x={x} y={padT} width={slotW} height={ph} fill="#fef3c7" opacity="0.7" />
              )}
              <rect
                x={x + slotW * 0.14}
                y={padT + ph - bh}
                width={slotW * 0.34}
                height={bh}
                fill="#cbd5e1"
                rx="1"
              />
              <rect
                x={x + slotW * 0.52}
                y={padT + ph - sh}
                width={slotW * 0.34}
                height={sh}
                fill="#0B6E8C"
                rx="1"
              />
              {i % 3 === 0 && (
                <text
                  x={x + slotW * 0.5}
                  y={h - 5}
                  fontSize="8"
                  fill="#64748b"
                  textAnchor="middle"
                >
                  {String(Math.floor(bp.hourOfDay)).padStart(2, '0')}
                </text>
              )}
            </g>
          );
        })}
        <line x1={padL} y1={padT} x2={padL} y2={padT + ph} stroke="#94a3b8" strokeWidth="1" />
        <line x1={padL} y1={padT + ph} x2={w - padR} y2={padT + ph} stroke="#94a3b8" strokeWidth="1" />
        <text x={padL - 4} y={padT + 6} fontSize="8" fill="#64748b" textAnchor="end">
          {Math.round(maxKw)}kW
        </text>
        <text x={padL - 4} y={padT + ph} fontSize="8" fill="#64748b" textAnchor="end">
          0
        </text>
      </svg>
    </div>
  );
};

export const PumpSchedulerSection: React.FC<PumpSchedulerSectionProps> = ({
  network,
  lang,
  onUpdateNetwork,
}) => {
  const isEn = lang === 'en';
  const defaults = useMemo(() => createDefaultPlnTariffConfig(), []);

  const [wbpRate, setWbpRate] = useState(defaults.wbpRateIdrPerKwh);
  const [lwbpRate, setLwbpRate] = useState(defaults.lwbpRateIdrPerKwh);
  const [wbpStart, setWbpStart] = useState(defaults.wbpStartHour);
  const [wbpEnd, setWbpEnd] = useState(defaults.wbpEndHour);
  const [minPressureM, setMinPressureM] = useState(defaults.minPressureM);
  const [minTankPercent, setMinTankPercent] = useState(defaults.minTankPercent);

  const [running, setRunning] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [report, setReport] = useState<PumpScheduleOptimizationReport | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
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

  const selectedCandidate = useMemo(() => {
    if (!report) return null;
    if (selectedId) {
      const hit = report.candidates.find((c) => c.id === selectedId);
      if (hit) return hit;
    }
    return report.recommended;
  }, [report, selectedId]);

  const handleRun = async () => {
    setError(null);
    setAppliedNotice(null);
    const controller = new AbortController();
    abortRef.current = controller;
    setRunning(true);
    setProgressPct(4);
    setProgressLabel(isEn ? 'Preparing 24h EPS sandbox...' : 'Menyiapkan sandbox EPS 24 jam...');

    try {
      const result = await runPumpScheduleOptimization(network, {
        tariff: {
          wbpRateIdrPerKwh: Math.max(0, wbpRate),
          lwbpRateIdrPerKwh: Math.max(0, lwbpRate),
          wbpStartHour: Math.max(0, Math.min(23, Math.floor(wbpStart))),
          wbpEndHour: Math.max(0, Math.min(23, Math.floor(wbpEnd))),
          minPressureM: Math.max(0, minPressureM),
          minTankPercent: Math.max(0, Math.min(95, minTankPercent)),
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
      setSelectedId(result.recommended.id);
    } catch (err) {
      if (!mountedRef.current) return;
      if (err instanceof Error && err.name === 'AbortError') {
        setError(isEn ? 'Scheduling canceled.' : 'Penjadwalan dibatalkan.');
      } else {
        setError(
          err instanceof Error
            ? err.message
            : isEn
              ? 'Failed to optimize pump schedule.'
              : 'Gagal mengoptimalkan jadwal pompa.'
        );
      }
    } finally {
      if (mountedRef.current) {
        setRunning(false);
      }
      abortRef.current = null;
    }
  };

  const handleApply = () => {
    if (!report || !selectedCandidate || !onUpdateNetwork) return;
    onUpdateNetwork((prev) =>
      applyPumpScheduleToNetwork(prev, selectedCandidate, report.tariff)
    );
    setAppliedNotice(
      isEn
        ? `Applied "${selectedCandidate.labelEn}" + PLN tariff pattern (PAT_TARIF_PLN). Use Undo (Ctrl+Z) to revert.`
        : `Berhasil menerapkan "${selectedCandidate.labelId}" + pola tarif PLN (PAT_TARIF_PLN). Gunakan Undo (Ctrl+Z) untuk membatalkan.`
    );
  };

  return (
    <div
      data-testid="pump-scheduler-section"
      className="rounded-lg border border-slate-200 dark:border-sky-900/70 bg-slate-50/80 dark:bg-slate-900/50 p-3 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[#0B6E8C] dark:text-cyan-400 shrink-0" />
          <div>
            <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">
              {isEn
                ? 'PLN WBP / LWBP Tariff Pump Scheduler'
                : 'Penjadwalan Pompa Hemat Energi (Tarif PLN WBP / LWBP)'}
            </h4>
            <p className="text-[10px] text-slate-500 dark:text-slate-400">
              {isEn
                ? 'Evaluates peak-shaving pump schedules across 24h EPS in EPANET 2.2 WASM while protecting pressure & tank reserve.'
                : 'Menguji pemangkasan jam nyala pompa saat tarif puncak WBP pada EPS 24 jam dengan tetap menjaga tekanan & cadangan tangki.'}
            </p>
          </div>
        </div>
        {running ? (
          <button
            type="button"
            onClick={() => abortRef.current?.abort()}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-[11px] font-semibold bg-rose-600 hover:bg-rose-700 text-white"
          >
            <Square className="w-3 h-3" />
            <span>{isEn ? 'Stop' : 'Hentikan'}</span>
          </button>
        ) : (
          <button
            type="button"
            data-testid="pump-sched-run-btn"
            onClick={() => void handleRun()}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-[11px] font-semibold bg-[#0B6E8C] hover:bg-[#0c627a] text-white"
          >
            <Play className="w-3 h-3" />
            <span>{isEn ? 'Optimize PLN Schedule' : 'Optimalkan Jadwal PLN'}</span>
          </button>
        )}
      </div>

      {/* Tariff & safety inputs */}
      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-[10px]">
        <label className="flex flex-col gap-0.5 text-slate-600 dark:text-slate-300">
          <span>WBP (Rp/kWh)</span>
          <input
            type="number"
            min={0}
            value={wbpRate}
            onChange={(e) => {
              const v = Number(e.target.value);
              setWbpRate(Number.isFinite(v) ? Math.max(0, v) : 0);
            }}
            className="px-2 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-slate-600 dark:text-slate-300">
          <span>LWBP (Rp/kWh)</span>
          <input
            type="number"
            min={0}
            value={lwbpRate}
            onChange={(e) => {
              const v = Number(e.target.value);
              setLwbpRate(Number.isFinite(v) ? Math.max(0, v) : 0);
            }}
            className="px-2 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-slate-600 dark:text-slate-300">
          <span>{isEn ? 'WBP Start (h)' : 'Mulai WBP (jam)'}</span>
          <input
            type="number"
            min={0}
            max={23}
            value={wbpStart}
            onChange={(e) => {
              const v = Number(e.target.value);
              setWbpStart(Number.isFinite(v) ? Math.max(0, Math.min(23, Math.floor(v))) : 0);
            }}
            className="px-2 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-slate-600 dark:text-slate-300">
          <span>{isEn ? 'WBP End (h)' : 'Selesai WBP (jam)'}</span>
          <input
            type="number"
            min={0}
            max={23}
            value={wbpEnd}
            onChange={(e) => {
              const v = Number(e.target.value);
              setWbpEnd(Number.isFinite(v) ? Math.max(0, Math.min(23, Math.floor(v))) : 0);
            }}
            className="px-2 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-slate-600 dark:text-slate-300">
          <span>{isEn ? 'Min Press. (m)' : 'Tek. Min (m)'}</span>
          <input
            type="number"
            min={0}
            max={60}
            step={0.5}
            value={minPressureM}
            onChange={(e) => {
              const v = Number(e.target.value);
              setMinPressureM(Number.isFinite(v) ? Math.max(0, Math.min(60, v)) : 0);
            }}
            className="px-2 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-slate-600 dark:text-slate-300">
          <span>{isEn ? 'Min Tank (%)' : 'Tangki Min (%)'}</span>
          <input
            type="number"
            min={0}
            max={90}
            value={minTankPercent}
            onChange={(e) => {
              const v = Number(e.target.value);
              setMinTankPercent(Number.isFinite(v) ? Math.max(0, Math.min(90, v)) : 0);
            }}
            className="px-2 py-1 text-[11px] font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
          />
        </label>
      </div>

      {running && (
        <div className="flex items-center gap-2 text-[11px] text-sky-900 dark:text-sky-200">
          <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
          <span className="font-mono">{progressPct}%</span>
          <span>{progressLabel}</span>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-2 text-[11px] text-rose-700 dark:text-rose-300">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {appliedNotice && (
        <div className="flex items-center gap-2 text-[11px] text-emerald-700 dark:text-emerald-300">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{appliedNotice}</span>
        </div>
      )}

      {report && selectedCandidate && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded border border-emerald-200 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/30 text-[11px]">
            <span className="flex items-center gap-1.5 text-emerald-900 dark:text-emerald-200">
              <TrendingDown className="w-3.5 h-3.5 shrink-0" />
              <span>{(isEn ? report.notesEn : report.notesId)[0]}</span>
            </span>
            {onUpdateNetwork && (
              <button
                type="button"
                data-testid="pump-sched-apply-btn"
                onClick={handleApply}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shrink-0"
              >
                <CheckCircle2 className="w-3 h-3" />
                <span>{isEn ? 'Apply Schedule' : 'Terapkan Jadwal'}</span>
              </button>
            )}
          </div>

          <PlnHourlyChartSvg
            baseline={report.baseline}
            selected={selectedCandidate}
            wbpStartHour={report.tariff.wbpStartHour}
            wbpEndHour={report.tariff.wbpEndHour}
            isEn={isEn}
          />

          <div className="overflow-x-auto rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40">
            <table className="w-full text-[11px] border-collapse">
              <thead className="bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                <tr>
                  <th className="px-2 py-1 text-left font-medium">{isEn ? 'Scenario' : 'Skenario'}</th>
                  <th className="px-2 py-1 text-right font-medium">{isEn ? 'Daily Cost' : 'Biaya/Hari'}</th>
                  <th className="px-2 py-1 text-right font-medium">{isEn ? 'Monthly' : 'Proyeksi/Bln'}</th>
                  <th className="px-2 py-1 text-right font-medium">{isEn ? 'Savings' : 'Hemat'}</th>
                  <th className="px-2 py-1 text-right font-medium">{isEn ? 'Min P (m)' : 'P Min (m)'}</th>
                  <th className="px-2 py-1 text-right font-medium">{isEn ? 'Min Tank' : 'Tangki Min'}</th>
                  <th className="px-2 py-1 text-left font-medium">{isEn ? 'Status' : 'Status'}</th>
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums divide-y divide-slate-100 dark:divide-slate-800">
                {report.candidates.map((c) => {
                  const isSel = c.id === selectedCandidate.id;
                  const isRec = c.id === report.recommended.id;
                  return (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className={`cursor-pointer ${
                        isSel
                          ? 'bg-sky-50 dark:bg-sky-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <td className="px-2 py-1 font-sans">
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {isEn ? c.labelEn : c.labelId}
                        </span>
                        {isRec && (
                          <span className="ml-1.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                            ★ {isEn ? 'Best' : 'Terbaik'}
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-1 text-right">{fmtRp(c.metrics.projectedDailyCostIdr, isEn)}</td>
                      <td className="px-2 py-1 text-right">{fmtRp(c.metrics.projectedMonthlyCostIdr, isEn)}</td>
                      <td
                        className={`px-2 py-1 text-right font-semibold ${
                          c.savingsDailyIdr > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-500'
                        }`}
                      >
                        {c.savingsDailyIdr > 0 ? `${c.savingsPct}%` : '—'}
                      </td>
                      <td className="px-2 py-1 text-right">{c.metrics.minPressureM}</td>
                      <td className="px-2 py-1 text-right">
                        {c.metrics.minTankPercent !== null ? `${c.metrics.minTankPercent}%` : '—'}
                      </td>
                      <td className="px-2 py-1 font-sans">
                        {c.metrics.feasible ? (
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            {isEn ? 'Safe' : 'Aman'}
                          </span>
                        ) : (
                          <span className="text-amber-600 dark:text-amber-400 font-semibold">
                            {isEn ? 'Below min' : 'Di bawah batas'}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
