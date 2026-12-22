import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Droplets,
  MapPin,
  Waves,
} from 'lucide-react';
import {
  FlushingReasonCode,
  applyFlushingAttributesToNetwork,
  computeAutoFlushingPlan,
  createDefaultFlushingOptions,
  exportFlushingPlanCsv,
} from '../engine/autoFlushingPlanner';
import { HydraulicNetwork, SimulationResult } from '../engine/types';

export interface AutoFlushingPlannerSectionProps {
  network: HydraulicNetwork;
  simResult: SimulationResult;
  lang: 'id' | 'en';
  onUpdateNetwork?: (updater: (prev: HydraulicNetwork) => HydraulicNetwork) => void;
  onJumpToNode?: (nodeId: string) => void;
}

function fmtNum(val: number, digits = 1, isEn = false): string {
  if (!Number.isFinite(val)) return '0';
  return val.toLocaleString(isEn ? 'en-US' : 'id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function fmtRp(val: number, isEn = false): string {
  return `Rp ${Math.round(Number.isFinite(val) ? val : 0).toLocaleString(isEn ? 'en-US' : 'id-ID')}`;
}

function reasonText(code: FlushingReasonCode, isEn: boolean): string {
  switch (code) {
    case 'dead-end':
      return isEn ? 'Dead-end' : 'Ujung buntu';
    case 'low-velocity':
      return isEn ? 'Low V' : 'Kecepatan rendah';
    case 'high-age':
      return isEn ? 'High age' : 'Usia air tinggi';
    case 'low-chlorine':
      return isEn ? 'Low Cl' : 'Klorin rendah';
    case 'low-pressure-warning':
      return isEn ? 'Low P risk' : 'Tekanan rendah';
  }
}

export const AutoFlushingPlannerSection: React.FC<AutoFlushingPlannerSectionProps> = ({
  network,
  simResult,
  lang,
  onUpdateNetwork,
  onJumpToNode,
}) => {
  const isEn = lang === 'en';
  const defaults = useMemo(() => createDefaultFlushingOptions(), []);
  const [minScourVel, setMinScourVel] = useState<string>(defaults.minScourVelocityMs.toFixed(2));
  const [ageThreshold, setAgeThreshold] = useState<string>(String(defaults.ageThresholdHours));
  const [turnoverCycles, setTurnoverCycles] = useState<string>(String(defaults.turnoverCycles));
  const [costPerM3, setCostPerM3] = useState<string>(String(defaults.waterCostPerM3Idr));
  const [taggedBanner, setTaggedBanner] = useState<string | null>(null);

  const plan = useMemo(
    () =>
      computeAutoFlushingPlan(network, simResult, {
        minScourVelocityMs: Number(minScourVel) || defaults.minScourVelocityMs,
        ageThresholdHours: Number(ageThreshold) || defaults.ageThresholdHours,
        turnoverCycles: Number(turnoverCycles) || defaults.turnoverCycles,
        waterCostPerM3Idr: Number(costPerM3) || 0,
      }),
    [network, simResult, minScourVel, ageThreshold, turnoverCycles, costPerM3, defaults]
  );

  const handleTagNodes = () => {
    if (!onUpdateNetwork || plan.points.length === 0) return;
    onUpdateNetwork((prev) => applyFlushingAttributesToNetwork(prev, plan));
    setTaggedBanner(
      isEn
        ? `Tagged ${plan.points.length} recommended flushing points in node attributes (DMA tags preserved).`
        : `${plan.points.length} titik pengurasan prioritas berhasil ditandai pada atribut node (tag DMA tetap aman).`
    );
  };

  const handleExportCsv = () => {
    const csv = exportFlushingPlanCsv(plan, network.name, lang);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = (network.name || 'indopanet').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    a.href = url;
    a.download = `${slug}_jadwal_flushing.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <section
      data-testid="auto-flushing-section"
      className="rounded-lg border border-sky-200/90 dark:border-cyan-900/70 bg-sky-50/30 dark:bg-slate-900/50 p-3 space-y-2.5 text-[11.5px]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
          <Waves className="w-4 h-4 text-[#0E7490] dark:text-cyan-400" />
          <span>
            {isEn
              ? 'Automated Flushing Planner & Blow-Off Schedule'
              : 'Rekomendasi Titik Flushing Otomatis & Jadwal Pengurasan'}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {onUpdateNetwork && plan.points.length > 0 && (
            <button
              type="button"
              data-testid="flush-apply-tags-btn"
              onClick={handleTagNodes}
              className="px-2.5 py-1 rounded bg-[#0E7490] hover:bg-[#0B5E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
            >
              <Droplets className="w-3 h-3" />
              <span>{isEn ? 'Tag Flushing Nodes' : 'Tandai Titik Kuras'}</span>
            </button>
          )}
          {plan.points.length > 0 && (
            <button
              type="button"
              data-testid="flush-export-csv-btn"
              onClick={handleExportCsv}
              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium text-[11px] flex items-center gap-1 cursor-pointer"
            >
              <Download className="w-3 h-3" />
              <span>CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="flex flex-wrap items-end gap-2.5 pt-1 border-t border-sky-200/60 dark:border-slate-800">
        <label className="flex flex-col gap-0.5 text-[10px] text-slate-500 dark:text-slate-400">
          <span>{isEn ? 'Min Scour V (m/s)' : 'V Pembersihan (m/s)'}</span>
          <input
            type="number"
            data-testid="flush-vel-input"
            min={0.05}
            max={2}
            step={0.05}
            value={minScourVel}
            onChange={(e) => setMinScourVel(e.target.value)}
            className="w-20 px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-[10px] text-slate-500 dark:text-slate-400">
          <span>{isEn ? 'Age Limit (h)' : 'Ambang Usia (jam)'}</span>
          <input
            type="number"
            data-testid="flush-age-input"
            min={1}
            max={240}
            step={1}
            value={ageThreshold}
            onChange={(e) => setAgeThreshold(e.target.value)}
            className="w-20 px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-[10px] text-slate-500 dark:text-slate-400">
          <span>{isEn ? 'Turnover (× pipe)' : 'Siklus Kuras (×)'}</span>
          <input
            type="number"
            data-testid="flush-turnover-input"
            min={1}
            max={10}
            step={0.5}
            value={turnoverCycles}
            onChange={(e) => setTurnoverCycles(e.target.value)}
            className="w-20 px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
          />
        </label>
        <label className="flex flex-col gap-0.5 text-[10px] text-slate-500 dark:text-slate-400">
          <span>{isEn ? 'Water Cost (Rp/m³)' : 'Biaya Air (Rp/m³)'}</span>
          <input
            type="number"
            min={0}
            step={250}
            value={costPerM3}
            onChange={(e) => setCostPerM3(e.target.value)}
            className="w-24 px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
          />
        </label>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 px-2.5 py-1.5">
          <div className="text-[10px] text-slate-500">{isEn ? 'Priority Points' : 'Titik Prioritas'}</div>
          <div data-testid="flush-count-kpi" className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums text-[12.5px]">
            {plan.points.length} ({plan.deadEndCount} {isEn ? 'dead-end' : 'buntu'})
          </div>
        </div>
        <div className="rounded border border-sky-200/80 dark:border-cyan-900/60 bg-white dark:bg-slate-950/60 px-2.5 py-1.5">
          <div className="text-[10px] text-[#0E7490] dark:text-cyan-300">{isEn ? 'Total Volume' : 'Total Volume Kuras'}</div>
          <div data-testid="flush-volume-kpi" className="font-mono font-bold text-[#0E7490] dark:text-cyan-200 tabular-nums text-[12.5px]">
            {fmtNum(plan.totalFlushVolumeM3, 1, isEn)} m³
          </div>
        </div>
        <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 px-2.5 py-1.5">
          <div className="text-[10px] text-slate-500">{isEn ? 'Total Duration' : 'Total Durasi'}</div>
          <div className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums text-[12.5px]">
            {plan.totalDurationMinutes} {isEn ? 'min' : 'mnt'}
          </div>
        </div>
        <div className="rounded border border-amber-200/80 dark:border-amber-900/60 bg-white dark:bg-slate-950/60 px-2.5 py-1.5">
          <div className="text-[10px] text-amber-700 dark:text-amber-300">{isEn ? 'Est. Water Cost' : 'Est. Biaya Air'}</div>
          <div className="font-mono font-bold text-amber-800 dark:text-amber-200 tabular-nums text-[12px] truncate">
            {fmtRp(plan.totalEstimatedCostIdr, isEn)}
          </div>
        </div>
      </div>

      {taggedBanner && (
        <div
          data-testid="flush-applied-banner"
          className="px-2.5 py-1.5 rounded border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-[11px] flex items-center gap-1.5"
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{taggedBanner}</span>
        </div>
      )}

      {plan.points.length === 0 ? (
        <div className="rounded border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 text-[11px] text-emerald-800 dark:text-emerald-200">
          {isEn
            ? 'No dead-ends, low-velocity pipes, or stagnation triggers exceeded the current thresholds.'
            : 'Tidak ada ujung buntu, pipa berkecepatan rendah, maupun titik stagnan yang melewati ambang saat ini.'}
        </div>
      ) : (
        <div className="overflow-x-auto rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60">
          <table className="w-full text-left border-collapse text-[10.5px] tabular-nums">
            <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
              <tr>
                <th className="py-1 px-2">#</th>
                <th className="py-1 px-2">{isEn ? 'Node' : 'Simpul'}</th>
                <th className="py-1 px-2">{isEn ? 'Pipe' : 'Pipa Hulu'}</th>
                <th className="py-1 px-1.5 text-right">V (m/s)</th>
                <th className="py-1 px-1.5 text-right">
                  {plan.qualityType === 'CHEMICAL'
                    ? 'Cl Min'
                    : isEn
                      ? 'Age (h)'
                      : 'Usia (j)'}
                </th>
                <th className="py-1 px-1.5 text-right">Q (L/s)</th>
                <th className="py-1 px-1.5 text-right">Vol (m³)</th>
                <th className="py-1 px-1.5 text-right">{isEn ? 'Min' : 'Durasi'}</th>
                <th className="py-1 px-2">{isEn ? 'Triggers' : 'Alasan'}</th>
                <th className="py-1 px-2 text-right">{isEn ? 'Priority' : 'Jadwal'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {plan.points.map((p) => {
                const prioCls =
                  p.priority === 'kritis'
                    ? 'text-rose-700 dark:text-rose-300 font-semibold'
                    : p.priority === 'tinggi'
                      ? 'text-amber-700 dark:text-amber-300 font-semibold'
                      : 'text-slate-700 dark:text-slate-300';
                return (
                  <tr key={p.nodeId} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                    <td className="py-1 px-2 font-mono text-slate-500">{p.rank}</td>
                    <td className="py-1 px-2 font-mono font-semibold whitespace-nowrap">
                      {onJumpToNode ? (
                        <button
                          type="button"
                          onClick={() => onJumpToNode(p.nodeId)}
                          className="inline-flex items-center gap-0.5 text-[#0E7490] dark:text-cyan-400 underline hover:opacity-80 cursor-pointer"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>{p.nodeId}</span>
                        </button>
                      ) : (
                        p.nodeId
                      )}
                      {p.lowPressureRisk && (
                        <AlertTriangle
                          className="w-3 h-3 text-amber-500 inline ml-1"
                          aria-label={isEn ? 'Low pressure risk' : 'Risiko tekanan rendah'}
                        />
                      )}
                    </td>
                    <td className="py-1 px-2 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {p.upstreamLinkId ?? '—'} (DN{Math.round(p.upstreamDiameterMm)})
                    </td>
                    <td className="py-1 px-1.5 text-right font-mono">{fmtNum(p.maxAdjVelocityMs, 2, isEn)}</td>
                    <td className="py-1 px-1.5 text-right font-mono">
                      {plan.qualityType === 'CHEMICAL'
                        ? p.minChlorineMgL !== null
                          ? fmtNum(p.minChlorineMgL, 2, isEn)
                          : '—'
                        : plan.qualityType === 'AGE'
                          ? fmtNum(p.maxWaterAgeHours, 1, isEn)
                          : '—'}
                    </td>
                    <td className="py-1 px-1.5 text-right font-mono">{fmtNum(p.targetFlowLps, 1, isEn)}</td>
                    <td className="py-1 px-1.5 text-right font-mono">{fmtNum(p.estimatedVolumeM3, 1, isEn)}</td>
                    <td className="py-1 px-1.5 text-right font-mono">{p.durationMinutes} mnt</td>
                    <td className="py-1 px-2 text-slate-600 dark:text-slate-300">
                      {p.reasons.filter((r) => r !== 'low-pressure-warning').map((r) => reasonText(r, isEn)).join(', ')}
                    </td>
                    <td className={`py-1 px-2 text-right whitespace-nowrap ${prioCls}`}>
                      {p.priority.toUpperCase()} · {p.recommendedInterval}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
