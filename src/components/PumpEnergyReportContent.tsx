import React, { useMemo } from 'react';
import { Download, Zap } from 'lucide-react';
import { HydraulicNetwork, SimulationResult } from '../engine/types';
import { computePumpEnergyReport, exportPumpEnergyCsv } from '../engine/pumpEnergyReport';
import { downloadTextFile } from '../services/localFileService';
import { PumpSchedulerSection } from './PumpSchedulerSection';

export interface PumpEnergyReportContentProps {
  network: HydraulicNetwork;
  simResult: SimulationResult;
  lang: 'id' | 'en';
  onUpdateNetwork?: (updater: (prev: HydraulicNetwork) => HydraulicNetwork) => void;
}

function formatRp(val: number, lang: 'id' | 'en'): string {
  const num = Math.round(Number.isFinite(val) ? val : 0);
  return lang === 'id'
    ? `Rp ${num.toLocaleString('id-ID')}`
    : `Rp ${num.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export const PumpEnergyReportContent: React.FC<PumpEnergyReportContentProps> = ({
  network,
  simResult,
  lang,
  onUpdateNetwork,
}) => {
  const isEn = lang === 'en';
  const report = useMemo(
    () => computePumpEnergyReport(network, simResult),
    [network, simResult]
  );

  const handleExportCsv = () => {
    const csv = exportPumpEnergyCsv(report, lang);
    const slug = (network.name || 'indopanet').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    downloadTextFile(`${slug}_energi_pompa.csv`, csv, 'text/csv;charset=utf-8');
  };

  // Build crisp SVG hourly power curve when >= 2 timesteps
  const chart = useMemo(() => {
    const pts = report.hourlySeries;
    if (pts.length < 2) return null;
    const w = 640;
    const h = 112;
    const padL = 42;
    const padR = 14;
    const padT = 12;
    const padB = 22;
    const pw = w - padL - padR;
    const ph = h - padT - padB;
    const maxKw = Math.max(1, report.peakTotalKw * 1.15);
    const minT = pts[0].timeHours;
    const maxT = Math.max(minT + 1, pts[pts.length - 1].timeHours);
    const toX = (t: number) => padL + ((t - minT) / (maxT - minT)) * pw;
    const toY = (kw: number) => padT + (1 - kw / maxKw) * ph;
    const linePts = pts.map((p) => `${toX(p.timeHours).toFixed(1)},${toY(p.totalKw).toFixed(1)}`).join(' ');
    const areaPts = `${toX(pts[0].timeHours).toFixed(1)},${(padT + ph).toFixed(1)} ${linePts} ${toX(pts[pts.length - 1].timeHours).toFixed(1)},${(padT + ph).toFixed(1)}`;
    return { w, h, padL, padR, padT, padB, pw, ph, maxKw, linePts, areaPts, pts, toX, toY };
  }, [report]);

  if (report.pumpCount === 0) {
    return (
      <div
        data-testid="pump-energy-empty"
        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-6 text-center space-y-1.5"
      >
        <Zap className="w-6 h-6 mx-auto text-slate-400" />
        <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          {isEn ? 'No active pumps in this network' : 'Tidak ada pompa pada jaringan ini'}
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {isEn
            ? 'This network operates fully by gravity. Add a Pump link to inspect energy usage, efficiency, kWh/m³, and demand charge.'
            : 'Jaringan ini beroperasi secara gravitasi penuh. Tambahkan elemen Pompa untuk melihat konsumsi energi, efisiensi, kWh/m³, dan biaya daya puncak.'}
        </p>
      </div>
    );
  }

  return (
    <div data-testid="pump-energy-panel" className="space-y-3 min-w-0">
      {/* Header row with tariff summary + CSV export */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-slate-600 dark:text-slate-300 font-mono tabular-nums">
          <span>
            {isEn ? 'Tariff:' : 'Tarif:'}{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {formatRp(report.tariffPerKwh, lang)}/kWh
            </strong>
          </span>
          <span>
            {isEn ? 'Demand Charge:' : 'Beban Puncak:'}{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {formatRp(report.demandChargePerKw, lang)}/kW
            </strong>
          </span>
          <span>
            {isEn ? 'Duration:' : 'Durasi:'}{' '}
            <strong className="text-slate-900 dark:text-slate-100">
              {report.durationHours.toFixed(1)} {isEn ? 'h' : 'jam'}
            </strong>
          </span>
        </div>
        <button
          type="button"
          data-testid="pump-energy-export-csv"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-sky-400 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isEn ? 'Export CSV' : 'Ekspor CSV'}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] font-mono tabular-nums">
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5">
          <div className="font-sans text-[10px] text-slate-500">
            {isEn ? 'Total Energy' : 'Total Energi'}
          </div>
          <div
            data-testid="energy-kpi-total-kwh"
            className="text-sm font-bold text-slate-900 dark:text-slate-100"
          >
            {report.totalEnergyKwh.toFixed(1)} kWh
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5">
          <div className="font-sans text-[10px] text-slate-500">
            {isEn ? 'Specific Energy' : 'Energi Spesifik'}
          </div>
          <div className="text-sm font-bold text-sky-700 dark:text-cyan-300">
            {report.avgKwhPerM3.toFixed(3)} kWh/m³
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5">
          <div className="font-sans text-[10px] text-slate-500">
            {isEn ? 'Peak Demand' : 'Daya Puncak'}
          </div>
          <div className="text-sm font-bold text-amber-700 dark:text-amber-300">
            {report.peakTotalKw.toFixed(1)} kW
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5">
          <div className="font-sans text-[10px] text-slate-500">
            {isEn ? 'Sim Cost + Peak' : 'Biaya Energi + Puncak'}
          </div>
          <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
            {formatRp(report.totalCombinedCost, lang)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5">
          <div className="font-sans text-[10px] text-slate-500">
            {isEn ? 'Est. Monthly Cost' : 'Proyeksi / Bulan'}
          </div>
          <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
            {formatRp(report.projectedMonthlyTotalCost, lang)}
          </div>
        </div>
      </div>

      {/* Hourly kW Load Curve */}
      {chart && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/60 p-2.5">
          <div className="flex items-center justify-between text-[10.5px] mb-1">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {isEn ? 'Total Pump Power Profile (kW)' : 'Profil Daya Pompa Total (kW)'}
            </span>
            <span className="font-mono text-slate-500 tabular-nums">
              {report.activePumpCount}/{report.pumpCount} {isEn ? 'active' : 'aktif'}
            </span>
          </div>
          <svg
            viewBox={`0 0 ${chart.w} ${chart.h}`}
            className="w-full h-[108px] select-none"
            role="img"
            aria-label={isEn ? 'Pump power load curve' : 'Kurva beban daya pompa'}
          >
            <defs>
              <linearGradient id="pumpKwFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0284c7" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#0284c7" stopOpacity="0.03" />
              </linearGradient>
            </defs>
            {[0, 0.5, 1].map((f) => {
              const y = chart.padT + (1 - f) * chart.ph;
              return (
                <g key={f}>
                  <line
                    x1={chart.padL}
                    x2={chart.padL + chart.pw}
                    y1={y}
                    y2={y}
                    stroke="currentColor"
                    strokeDasharray="2 3"
                    className="text-slate-200 dark:text-slate-800"
                  />
                  <text
                    x={chart.padL - 6}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
                  >
                    {(chart.maxKw * f).toFixed(0)}
                  </text>
                </g>
              );
            })}
            <polygon points={chart.areaPts} fill="url(#pumpKwFill)" />
            <polyline
              points={chart.linePts}
              fill="none"
              stroke="#0284c7"
              strokeWidth="2"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {[0, Math.floor((chart.pts.length - 1) / 2), chart.pts.length - 1]
              .filter((idx, i, arr) => arr.indexOf(idx) === i)
              .map((idx) => {
                const p = chart.pts[idx];
                return (
                  <text
                    key={idx}
                    x={chart.toX(p.timeHours)}
                    y={chart.h - 6}
                    textAnchor={idx === 0 ? 'start' : idx === chart.pts.length - 1 ? 'end' : 'middle'}
                    className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
                  >
                    {p.timeLabel}
                  </text>
                );
              })}
          </svg>
        </div>
      )}

      {/* EPANET-style Per-Pump Energy Table */}
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-auto">
        <table className="w-full text-left border-collapse font-mono text-[11px] tabular-nums">
          <thead className="bg-slate-50 dark:bg-slate-800/90 text-slate-600 dark:text-slate-300 font-sans border-b border-slate-200 dark:border-slate-700">
            <tr>
              <th className="py-2 px-2.5">{isEn ? 'Pump' : 'Pompa'}</th>
              <th className="py-2 px-2 text-right">{isEn ? 'Util. (%)' : 'Utilisasi (%)'}</th>
              <th className="py-2 px-2 text-right">{isEn ? 'Avg Eff (%)' : 'Eff Rata² (%)'}</th>
              <th className="py-2 px-2 text-right">kWh/m³</th>
              <th className="py-2 px-2 text-right">{isEn ? 'Avg kW' : 'kW Rata²'}</th>
              <th className="py-2 px-2 text-right">{isEn ? 'Peak kW' : 'kW Puncak'}</th>
              <th className="py-2 px-2 text-right">{isEn ? 'Energy (kWh)' : 'Energi (kWh)'}</th>
              <th className="py-2 px-2 text-right">{isEn ? 'Energy Cost' : 'Biaya Energi'}</th>
              <th className="py-2 px-2 text-right">{isEn ? 'Demand Chg' : 'Beban Puncak'}</th>
              <th className="py-2 px-2.5 font-sans">{isEn ? 'Status' : 'Status'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-950/40">
            {report.rows.map((r) => (
              <tr key={r.pumpId}>
                <td className="py-1.5 px-2.5">
                  <div className="font-semibold text-slate-900 dark:text-slate-100">{r.pumpId}</div>
                  {r.label !== r.pumpId && (
                    <div className="font-sans text-[10px] text-slate-500">{r.label}</div>
                  )}
                </td>
                <td className="py-1.5 px-2 text-right">{r.utilizationPct.toFixed(1)}</td>
                <td
                  className={`py-1.5 px-2 text-right ${
                    r.statusNote === 'low-eff' ? 'text-amber-600 dark:text-amber-400 font-semibold' : ''
                  }`}
                >
                  {r.avgEfficiencyPct.toFixed(1)}
                </td>
                <td className="py-1.5 px-2 text-right">{r.kwhPerM3.toFixed(3)}</td>
                <td className="py-1.5 px-2 text-right">{r.avgKw.toFixed(2)}</td>
                <td className="py-1.5 px-2 text-right font-semibold">{r.peakKw.toFixed(2)}</td>
                <td className="py-1.5 px-2 text-right text-sky-700 dark:text-cyan-300 font-semibold">
                  {r.totalEnergyKwh.toFixed(1)}
                </td>
                <td className="py-1.5 px-2 text-right">{formatRp(r.energyCost, lang)}</td>
                <td className="py-1.5 px-2 text-right">{formatRp(r.demandChargeCost, lang)}</td>
                <td className="py-1.5 px-2.5 font-sans font-semibold">
                  {r.statusNote === 'idle' ? (
                    <span className="text-slate-500">{isEn ? 'Idle' : 'Siaga'}</span>
                  ) : r.statusNote === 'low-eff' ? (
                    <span className="text-amber-600 dark:text-amber-400">
                      {isEn ? 'Low Eff' : 'Eff Rendah'}
                    </span>
                  ) : r.statusNote === 'high-peak' ? (
                    <span className="text-rose-600 dark:text-rose-400">
                      {isEn ? 'High Peak' : 'Puncak Tinggi'}
                    </span>
                  ) : (
                    <span className="text-emerald-600 dark:text-emerald-400">
                      {isEn ? 'Optimal' : 'Optimal'}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PumpSchedulerSection
        network={network}
        lang={lang}
        onUpdateNetwork={onUpdateNetwork}
      />
    </div>
  );
};
