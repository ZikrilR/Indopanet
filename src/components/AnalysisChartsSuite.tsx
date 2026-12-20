import React from 'react';
import {
  FrequencyDistributionReport,
  MultiSeriesReport,
  SystemFlowBalanceReport,
} from '../engine/analysisCharts';

export const FrequencyPlotSvg: React.FC<{
  report: FrequencyDistributionReport;
  lang: 'id' | 'en';
}> = ({ report, lang }) => {
  const isEn = lang === 'en';
  if (report.points.length === 0) {
    return (
      <p className="text-slate-500 text-xs">
        {isEn ? 'No data available for frequency plot.' : 'Tidak ada data untuk grafik distribusi frekuensi.'}
      </p>
    );
  }
  const w = 960;
  const h = 148;
  const padL = 46;
  const padR = 16;
  const padT = 14;
  const padB = 26;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const minX = report.min;
  const maxX = Math.max(minX + 0.1, report.max);
  const toX = (v: number) => padL + ((v - minX) / (maxX - minX)) * pw;
  const toY = (pct: number) => padT + (1 - pct / 100) * ph;

  const polyPts = report.points
    .map((p) => `${toX(p.value).toFixed(1)},${toY(p.cumulativePct).toFixed(1)}`)
    .join(' ');
  const areaPts = `${toX(report.points[0].value).toFixed(1)},${(padT + ph).toFixed(1)} ${polyPts} ${toX(report.points[report.points.length - 1].value).toFixed(1)},${(padT + ph).toFixed(1)}`;

  return (
    <div data-testid="frequency-plot-container" className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
        <span>
          n=<strong>{report.totalCount}</strong>
        </span>
        <span>P10: <strong>{report.p10.toFixed(2)}</strong></span>
        <span>P50: <strong>{report.p50.toFixed(2)}</strong></span>
        <span>P90: <strong>{report.p90.toFixed(2)}</strong></span>
        <span>Avg: <strong>{report.avg.toFixed(2)}</strong> {report.unitLabel}</span>
        {report.compliancePct !== null && (
          <span
            className={`font-sans font-semibold ${
              report.compliancePct >= 95
                ? 'text-emerald-600 dark:text-emerald-400'
                : report.compliancePct >= 75
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {isEn ? report.complianceLabelEn : report.complianceLabelId}:{' '}
            <span className="font-mono">{report.compliancePct.toFixed(0)}%</span>
          </span>
        )}
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-[142px] bg-slate-50/60 dark:bg-slate-950/60 rounded border border-slate-200 dark:border-slate-800"
        role="img"
        aria-label={isEn ? 'Cumulative frequency distribution' : 'Kurva distribusi frekuensi kumulatif'}
      >
        <defs>
          <linearGradient id="freqFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0284c7" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {[0, 25, 50, 75, 100].map((pct) => {
          const y = toY(pct);
          return (
            <g key={pct}>
              <line
                x1={padL}
                x2={padL + pw}
                y1={y}
                y2={y}
                stroke="currentColor"
                strokeDasharray="2 3"
                className="text-slate-200 dark:text-slate-800"
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
              >
                {pct}%
              </text>
            </g>
          );
        })}
        <polygon points={areaPts} fill="url(#freqFill)" />
        <polyline
          points={polyPts}
          fill="none"
          stroke="#0284c7"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
        {report.points.length <= 40 &&
          report.points.map((p) => (
            <circle
              key={p.id}
              cx={toX(p.value)}
              cy={toY(p.cumulativePct)}
              r="2.6"
              fill="#0284c7"
              stroke="#ffffff"
              strokeWidth="0.9"
            >
              <title>
                {p.id}: {p.value.toFixed(2)} {report.unitLabel} ({p.cumulativePct.toFixed(0)}%)
              </title>
            </circle>
          ))}
        {[0, 0.5, 1].map((f) => {
          const val = minX + (maxX - minX) * f;
          return (
            <text
              key={f}
              x={toX(val)}
              y={h - 8}
              textAnchor={f === 0 ? 'start' : f === 1 ? 'end' : 'middle'}
              className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
            >
              {val.toFixed(1)} {f === 1 ? report.unitLabel : ''}
            </text>
          );
        })}
      </svg>
    </div>
  );
};

export const SystemFlowBalanceSvg: React.FC<{
  report: SystemFlowBalanceReport;
  lang: 'id' | 'en';
}> = ({ report, lang }) => {
  const isEn = lang === 'en';
  if (report.points.length < 2) {
    return (
      <p className="text-slate-500 text-xs">
        {isEn
          ? 'Run an EPS simulation (>0 hours) to view System Flow Balance over time.'
          : 'Jalankan simulasi EPS (>0 jam) untuk melihat Keseimbangan Aliran Sistem per jam.'}
      </p>
    );
  }
  const w = 960;
  const h = 148;
  const padL = 46;
  const padR = 16;
  const padT = 14;
  const padB = 26;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const minY = Math.min(0, ...report.points.map((p) => p.tankNet)) * 1.1;
  const maxY = Math.max(1, report.maxMagnitude * 1.12);
  const minT = report.points[0].timeHours;
  const maxT = Math.max(minT + 1, report.points[report.points.length - 1].timeHours);
  const toX = (t: number) => padL + ((t - minT) / (maxT - minT)) * pw;
  const toY = (v: number) => padT + (1 - (v - minY) / Math.max(0.1, maxY - minY)) * ph;

  const supplyLine = report.points
    .map((p) => `${toX(p.timeHours).toFixed(1)},${toY(p.produced).toFixed(1)}`)
    .join(' ');
  const demandLine = report.points
    .map((p) => `${toX(p.timeHours).toFixed(1)},${toY(p.consumed).toFixed(1)}`)
    .join(' ');
  const tankLine = report.points
    .map((p) => `${toX(p.timeHours).toFixed(1)},${toY(p.tankNet).toFixed(1)}`)
    .join(' ');

  return (
    <div data-testid="flow-balance-container" className="space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-3 text-slate-600 dark:text-slate-300">
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-0.5 bg-sky-600 inline-block" />
            {isEn ? 'Supply / Produced' : 'Produksi / Supply'}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-0.5 bg-rose-600 inline-block" />
            {isEn ? 'Demand / Consumed' : 'Konsumsi / Demand'}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="w-3 h-0.5 bg-indigo-500 inline-block" />
            {isEn ? 'Tank Net (+fill/−drain)' : 'Tangki (+isi/−keluar)'}
          </span>
        </div>
        <span className="font-mono tabular-nums text-slate-500">
          Max {report.peakSupply.toFixed(1)} / {report.peakDemand.toFixed(1)} {report.flowLabel}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-[142px] bg-slate-50/60 dark:bg-slate-950/60 rounded border border-slate-200 dark:border-slate-800"
        role="img"
        aria-label={isEn ? 'System flow balance chart' : 'Grafik keseimbangan aliran sistem'}
      >
        {[minY, (minY + maxY) * 0.5, maxY].map((val, i) => (
          <g key={i}>
            <line
              x1={padL}
              x2={padL + pw}
              y1={toY(val)}
              y2={toY(val)}
              stroke="currentColor"
              strokeDasharray={Math.abs(val) < 0.01 ? '' : '2 3'}
              className={
                Math.abs(val) < 0.01
                  ? 'text-slate-400 dark:text-slate-600'
                  : 'text-slate-200 dark:text-slate-800'
              }
            />
            <text
              x={padL - 6}
              y={toY(val) + 3}
              textAnchor="end"
              className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
            >
              {val.toFixed(0)}
            </text>
          </g>
        ))}
        <polyline points={tankLine} fill="none" stroke="#6366f1" strokeWidth="1.6" strokeDasharray="4 2" />
        <polyline points={supplyLine} fill="none" stroke="#0284c7" strokeWidth="2.1" />
        <polyline points={demandLine} fill="none" stroke="#e11d48" strokeWidth="2.1" />
        {[0, Math.floor((report.points.length - 1) / 2), report.points.length - 1]
          .filter((idx, i, arr) => arr.indexOf(idx) === i)
          .map((idx) => {
            const p = report.points[idx];
            return (
              <text
                key={idx}
                x={toX(p.timeHours)}
                y={h - 8}
                textAnchor={idx === 0 ? 'start' : idx === report.points.length - 1 ? 'end' : 'middle'}
                className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
              >
                {p.timeLabel}
              </text>
            );
          })}
      </svg>
    </div>
  );
};

export const MultiElementSeriesSvg: React.FC<{
  report: MultiSeriesReport;
  lang: 'id' | 'en';
}> = ({ report, lang }) => {
  const isEn = lang === 'en';
  if (report.lines.length === 0 || report.lines[0].values.length < 2) {
    return (
      <p className="text-slate-500 text-xs">
        {isEn
          ? 'Enable EPS simulation (>0 hours) and run Simulate to compare time-series plots.'
          : 'Aktifkan simulasi EPS (>0 jam) dan jalankan Simulasi untuk membandingkan grafik waktu.'}
      </p>
    );
  }
  const w = 960;
  const h = 148;
  const padL = 46;
  const padR = 16;
  const padT = 14;
  const padB = 26;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const span = Math.max(0.1, report.maxVal - report.minVal);
  const yMin = report.minVal - span * 0.08;
  const yMax = report.maxVal + span * 0.08;
  const pts0 = report.lines[0].values;
  const minT = pts0[0].timeHours;
  const maxT = Math.max(minT + 1, pts0[pts0.length - 1].timeHours);
  const toX = (t: number) => padL + ((t - minT) / (maxT - minT)) * pw;
  const toY = (v: number) => padT + (1 - (v - yMin) / Math.max(0.1, yMax - yMin)) * ph;

  return (
    <div data-testid="multi-series-container" className="space-y-1.5">
      <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono">
        {report.lines.map((line) => (
          <span key={line.id} className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
            <span className="w-3 h-0.5 inline-block" style={{ backgroundColor: line.color }} />
            <span>{line.id}</span>
          </span>
        ))}
        <span className="text-slate-500">({report.unitLabel})</span>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="w-full h-[142px] bg-slate-50/60 dark:bg-slate-950/60 rounded border border-slate-200 dark:border-slate-800"
        role="img"
        aria-label={isEn ? 'Multi-element time-series comparison' : 'Perbandingan grafik waktu multi-elemen'}
      >
        {[yMin, (yMin + yMax) * 0.5, yMax].map((v, i) => (
          <g key={i}>
            <line
              x1={padL}
              x2={padL + pw}
              y1={toY(v)}
              y2={toY(v)}
              stroke="currentColor"
              strokeDasharray="2 3"
              className="text-slate-200 dark:text-slate-800"
            />
            <text
              x={padL - 6}
              y={toY(v) + 3}
              textAnchor="end"
              className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
            >
              {v.toFixed(1)}
            </text>
          </g>
        ))}
        {report.lines.map((line) => (
          <polyline
            key={line.id}
            points={line.values
              .map((p) => `${toX(p.timeHours).toFixed(1)},${toY(p.value).toFixed(1)}`)
              .join(' ')}
            fill="none"
            stroke={line.color}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        ))}
        {[0, Math.floor((pts0.length - 1) / 2), pts0.length - 1]
          .filter((idx, i, arr) => arr.indexOf(idx) === i)
          .map((idx) => (
            <text
              key={idx}
              x={toX(pts0[idx].timeHours)}
              y={h - 8}
              textAnchor={idx === 0 ? 'start' : idx === pts0.length - 1 ? 'end' : 'middle'}
              className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
            >
              {pts0[idx].timeLabel}
            </text>
          ))}
      </svg>
    </div>
  );
};
