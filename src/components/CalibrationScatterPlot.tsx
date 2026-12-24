import React, { useMemo } from 'react';
import { CalibrationAnalysis, CalibrationComparisonRow } from '../engine/types';

export interface CalibrationScatterPlotProps {
  analysis: CalibrationAnalysis;
  lang: 'id' | 'en';
}

const WIDTH = 420;
const HEIGHT = 210;
const PAD_LEFT = 46;
const PAD_RIGHT = 18;
const PAD_TOP = 18;
const PAD_BOTTOM = 34;

function getMetricColor(metric: CalibrationComparisonRow['metric']): string {
  if (metric === 'pressure') return '#0B6E8C';
  if (metric === 'flow') return '#d97706';
  return '#4f46e5';
}

export const CalibrationScatterPlot: React.FC<CalibrationScatterPlotProps> = ({
  analysis,
  lang,
}) => {
  const isEn = lang === 'en';
  const rows = analysis.comparisons;

  const { minVal, maxVal, ticks } = useMemo(() => {
    const vals: number[] = [];
    for (const r of rows) {
      if (Number.isFinite(r.observed)) vals.push(r.observed);
      if (Number.isFinite(r.simulated)) vals.push(r.simulated);
    }
    if (vals.length === 0) {
      return { minVal: 0, maxVal: 10, ticks: [0, 2.5, 5, 7.5, 10] };
    }
    let lo = Math.min(...vals);
    let hi = Math.max(...vals);
    const hasNegative = lo < 0;
    const span = Math.max(hi - lo, Math.abs(hi) * 0.1, 1);
    lo = Math.floor((lo - span * 0.1) * 10) / 10;
    if (!hasNegative) lo = Math.max(0, lo);
    hi = Math.ceil((hi + span * 0.1) * 10) / 10;
    const step = (hi - lo) / 4;
    return {
      minVal: lo,
      maxVal: hi,
      ticks: [lo, lo + step, lo + step * 2, lo + step * 3, hi],
    };
  }, [rows]);

  if (rows.length === 0) return null;

  const plotW = WIDTH - PAD_LEFT - PAD_RIGHT;
  const plotH = HEIGHT - PAD_TOP - PAD_BOTTOM;
  const denom = Math.max(maxVal - minVal, 1e-6);
  const toX = (v: number) => PAD_LEFT + ((v - minVal) / denom) * plotW;
  const toY = (v: number) => PAD_TOP + plotH - ((v - minVal) / denom) * plotH;

  const metricCounts = {
    pressure: rows.filter((r) => r.metric === 'pressure').length,
    flow: rows.filter((r) => r.metric === 'flow').length,
    other: rows.filter((r) => r.metric === 'head' || r.metric === 'level').length,
  };

  return (
    <div
      data-testid="calibration-scatter-plot"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-2.5 space-y-1.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold text-slate-800 dark:text-slate-100">
          {isEn
            ? 'Observed vs Computed Scatter Plot'
            : 'Diagram Pencar Kalibrasi (Observasi vs Simulasi)'}
        </span>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-[10px] text-slate-600 dark:text-slate-300">
          <span>n={rows.length}</span>
          <span>MAE={analysis.mae}</span>
          <span>RMSE={analysis.rmse}</span>
          <span>R²={analysis.correlationR2}</span>
        </div>
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="w-full max-w-[540px] h-auto block"
          role="img"
          aria-label={isEn ? 'Calibration scatter plot' : 'Grafik pencar kalibrasi'}
        >
          {/* Grid lines */}
          {ticks.map((t, idx) => {
            const x = toX(t);
            const y = toY(t);
            const label = Number.isInteger(t) ? String(t) : t.toFixed(1);
            return (
              <g key={idx}>
                <line
                  x1={PAD_LEFT}
                  y1={y}
                  x2={WIDTH - PAD_RIGHT}
                  y2={y}
                  className="stroke-slate-200 dark:stroke-slate-800"
                  strokeWidth={1}
                />
                <line
                  x1={x}
                  y1={PAD_TOP}
                  x2={x}
                  y2={PAD_TOP + plotH}
                  className="stroke-slate-200/70 dark:stroke-slate-800/70"
                  strokeWidth={1}
                />
                <text
                  x={PAD_LEFT - 6}
                  y={y + 3}
                  textAnchor="end"
                  className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
                >
                  {label}
                </text>
                <text
                  x={x}
                  y={PAD_TOP + plotH + 12}
                  textAnchor="middle"
                  className="fill-slate-500 dark:fill-slate-400 text-[9px] font-mono"
                >
                  {label}
                </text>
              </g>
            );
          })}

          {/* Axes border */}
          <rect
            x={PAD_LEFT}
            y={PAD_TOP}
            width={plotW}
            height={plotH}
            fill="none"
            className="stroke-slate-300 dark:stroke-slate-700"
            strokeWidth={1}
          />

          {/* 1:1 Perfect fit line */}
          <line
            x1={toX(minVal)}
            y1={toY(minVal)}
            x2={toX(maxVal)}
            y2={toY(maxVal)}
            className="stroke-slate-400 dark:stroke-slate-500"
            strokeWidth={1.25}
            strokeDasharray="4 3"
          />
          <text
            x={WIDTH - PAD_RIGHT - 4}
            y={PAD_TOP + 12}
            textAnchor="end"
            className="fill-slate-400 dark:fill-slate-500 text-[8.5px] font-mono"
          >
            1:1
          </text>

          {/* Points */}
          {rows.map((r) => {
            const cx = toX(r.observed);
            const cy = toY(r.simulated);
            const color = getMetricColor(r.metric);
            return (
              <circle
                key={r.observationId}
                cx={cx}
                cy={cy}
                r={4}
                fill={color}
                fillOpacity={0.85}
                className="stroke-white dark:stroke-slate-950"
                strokeWidth={1}
              >
                <title>
                  {`${r.assetId} (${r.metric}): Obs ${r.observed.toFixed(2)} vs Sim ${r.simulated.toFixed(2)} (Res ${r.residual >= 0 ? '+' : ''}${r.residual.toFixed(2)})`}
                </title>
              </circle>
            );
          })}

          {/* Axis labels */}
          <text
            x={PAD_LEFT + plotW / 2}
            y={HEIGHT - 5}
            textAnchor="middle"
            className="fill-slate-600 dark:fill-slate-300 text-[9.5px] font-sans"
          >
            {isEn ? 'Observed (Field Sensor)' : 'Observasi (Sensor Lapangan)'}
          </text>
          <text
            x={12}
            y={PAD_TOP + plotH / 2}
            textAnchor="middle"
            transform={`rotate(-90 12 ${PAD_TOP + plotH / 2})`}
            className="fill-slate-600 dark:fill-slate-300 text-[9.5px] font-sans"
          >
            {isEn ? 'Computed (EPANET)' : 'Simulasi (EPANET)'}
          </text>
        </svg>
      </div>

      {/* Compact legend */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-600 dark:text-slate-400">
        {metricCounts.pressure > 0 && (
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#0B6E8C]" />
            {isEn ? 'Pressure' : 'Tekanan'} ({metricCounts.pressure})
          </span>
        )}
        {metricCounts.flow > 0 && (
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#d97706]" />
            {isEn ? 'Flow' : 'Debit'} ({metricCounts.flow})
          </span>
        )}
        {metricCounts.other > 0 && (
          <span className="inline-flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-[#4f46e5]" />
            Head / Level ({metricCounts.other})
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <span className="w-3 border-t border-dashed border-slate-400" />
          {isEn ? 'Ideal line (1:1)' : 'Garis ideal (1:1)'}
        </span>
      </div>
    </div>
  );
};
