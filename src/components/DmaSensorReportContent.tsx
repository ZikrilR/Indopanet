import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Gauge,
  GitBranch,
  MapPin,
  Radar,
  ShieldCheck,
} from 'lucide-react';
import {
  DmaPartitionMode,
  SensorPlacementRecommendation,
  analyzeDmaAndSensorPlacement,
  applyDmaTagsToNetwork,
  exportDmaAndSensorCsv,
} from '../engine/dmaAndSensorPlacement';
import { HydraulicNetwork, SimulationResult } from '../engine/types';

export interface DmaSensorReportContentProps {
  network: HydraulicNetwork;
  simResult: SimulationResult | null;
  lang: 'id' | 'en';
  onUpdateNetwork?: (updater: (prev: HydraulicNetwork) => HydraulicNetwork) => void;
  onJumpToAsset?: (kind: 'node' | 'link', id: string) => void;
}

function fmtNum(val: number, digits = 1, isEn = false): string {
  if (!Number.isFinite(val)) return '0';
  return val.toLocaleString(isEn ? 'en-US' : 'id-ID', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

function rationaleLabel(
  rationale: SensorPlacementRecommendation['rationale'],
  isEn: boolean
): string {
  switch (rationale) {
    case 'critical-pressure':
      return isEn ? 'Critical P' : 'Tekanan Kritis';
    case 'dma-coverage':
      return isEn ? 'DMA Anchor' : 'Wakil DMA';
    case 'network-hub':
      return isEn ? 'Network Hub' : 'Simpul Hub';
    case 'high-swing':
      return isEn ? 'High Swing' : 'Fluktuasi Tinggi';
    default:
      return isEn ? 'Spatial Fill' : 'Cakupan Spasial';
  }
}

const SensorCoverageSvg: React.FC<{
  sensors: SensorPlacementRecommendation[];
  isEn: boolean;
}> = ({ sensors, isEn }) => {
  if (sensors.length === 0) return null;
  const w = 520;
  const h = 112;
  const padL = 36;
  const padR = 14;
  const padT = 14;
  const padB = 22;
  const pw = w - padL - padR;
  const ph = h - padT - padB;
  const steps = [{ x: 0, y: 0 }, ...sensors.map((s) => ({ x: s.rank, y: s.cumulativeCoveragePct }))];
  const maxX = Math.max(1, sensors.length);

  const toX = (x: number) => padL + (x / maxX) * pw;
  const toY = (y: number) => padT + ph - (Math.min(100, Math.max(0, y)) / 100) * ph;
  const lineD = steps
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(p.x).toFixed(1)} ${toY(p.y).toFixed(1)}`)
    .join(' ');
  const areaD = `${lineD} L ${toX(maxX).toFixed(1)} ${(padT + ph).toFixed(1)} L ${padL} ${(padT + ph).toFixed(1)} Z`;

  return (
    <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-2">
      <div className="flex items-center justify-between text-[10px] mb-1">
        <span className="font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
          {isEn
            ? 'Cumulative Sensor Coverage Curve (%)'
            : 'Kurva Cakupan Kumulatif Sensor (%)'}
        </span>
        <span className="font-mono text-[#0B6E8C] dark:text-cyan-400">
          {fmtNum(sensors[sensors.length - 1].cumulativeCoveragePct, 1, isEn)}%
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-[108px]" role="img" aria-label={isEn ? 'Sensor coverage curve' : 'Kurva cakupan sensor'}>
        {[0, 25, 50, 75, 100].map((tick) => {
          const y = toY(tick);
          return (
            <g key={tick}>
              <line x1={padL} y1={y} x2={w - padR} y2={y} stroke="#e2e8f0" strokeWidth="1" strokeDasharray={tick === 0 ? undefined : '3 3'} />
              <text x={padL - 5} y={y + 3} fontSize="8" fill="#64748b" textAnchor="end">
                {tick}%
              </text>
            </g>
          );
        })}
        <path d={areaD} fill="#0B6E8C" fillOpacity="0.12" />
        <path d={lineD} fill="none" stroke="#0B6E8C" strokeWidth="2" strokeLinejoin="round" />
        {sensors.map((s) => (
          <g key={s.nodeId}>
            <circle cx={toX(s.rank)} cy={toY(s.cumulativeCoveragePct)} r="3.5" fill="#0B6E8C" stroke="#ffffff" strokeWidth="1.2" />
            <text x={toX(s.rank)} y={h - 6} fontSize="8" fill="#475569" textAnchor="middle">
              S{s.rank}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
};

export const DmaSensorReportContent: React.FC<DmaSensorReportContentProps> = ({
  network,
  simResult,
  lang,
  onUpdateNetwork,
  onJumpToAsset,
}) => {
  const isEn = lang === 'en';
  const [mode, setMode] = useState<DmaPartitionMode>('auto-sector');
  const [targetDmaCount, setTargetDmaCount] = useState<number>(2);
  const [sensorCount, setSensorCount] = useState<number>(3);
  const [includePolygons, setIncludePolygons] = useState<boolean>(true);
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);

  const report = useMemo(
    () =>
      analyzeDmaAndSensorPlacement(network, simResult, {
        mode,
        targetDmaCount,
        sensorCount,
      }),
    [network, simResult, mode, targetDmaCount, sensorCount]
  );

  const handleApplyTags = () => {
    if (!onUpdateNetwork || report.zones.length === 0) return;
    onUpdateNetwork((prev) => applyDmaTagsToNetwork(prev, report, includePolygons));
    setAppliedBanner(
      isEn
        ? `Applied ${report.effectiveDmaCount} DMA tags${includePolygons ? ' + zone polygons' : ''} to the network.`
        : `${report.effectiveDmaCount} tag DMA${includePolygons ? ' + poligon zona peta' : ''} berhasil diterapkan ke jaringan.`
    );
  };

  const handleExportCsv = () => {
    const csv = exportDmaAndSensorCsv(report, network.name, lang);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    a.href = url;
    a.download = `${slug}_dma_dan_sensor.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  if (report.totalJunctions === 0) {
    return (
      <div
        data-testid="dma-sensor-panel"
        className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-6 text-center text-xs text-slate-500"
      >
        {isEn
          ? 'No active junctions found to build DMA partitions or sensor placements.'
          : 'Belum ada simpul (junction) aktif untuk menyusun partisi DMA maupun penempatan sensor.'}
      </div>
    );
  }

  return (
    <div
      data-testid="dma-sensor-panel"
      className="flex flex-col gap-2.5 text-[11.5px] min-w-0"
    >
      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5 min-w-0">
          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
            {isEn ? 'DMA Sectors' : 'Zona DMA'}
          </div>
          <div
            data-testid="dma-count-kpi"
            className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums text-[13px]"
          >
            {report.effectiveDmaCount}
          </div>
        </div>
        <div className="rounded-md border border-slate-200 dark:border-cyan-900/60 bg-slate-50/80 dark:bg-cyan-950/25 px-2.5 py-1.5 min-w-0">
          <div className="text-[10px] text-[#0B6E8C] dark:text-cyan-300 truncate">
            {isEn ? 'Inlet Flow Meters' : 'Meter Induk (Inlet)'}
          </div>
          <div
            data-testid="dma-inlet-kpi"
            className="font-mono font-bold text-[#0B6E8C] dark:text-cyan-200 tabular-nums text-[13px]"
          >
            {report.inletMeters.length}
          </div>
        </div>
        <div className="rounded-md border border-amber-200/80 dark:border-amber-900/60 bg-amber-50/40 dark:bg-amber-950/25 px-2.5 py-1.5 min-w-0">
          <div className="text-[10px] text-amber-700 dark:text-amber-300 truncate">
            {isEn ? 'Boundary Valves' : 'Katup Batas Isolasi'}
          </div>
          <div
            data-testid="dma-boundary-kpi"
            className="font-mono font-bold text-amber-800 dark:text-amber-200 tabular-nums text-[13px]"
          >
            {report.boundaryValves.length}
          </div>
        </div>
        <div className="rounded-md border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/25 px-2.5 py-1.5 min-w-0">
          <div className="text-[10px] text-emerald-700 dark:text-emerald-300 truncate">
            {isEn ? 'Sensor Coverage' : 'Cakupan Sensor PT'}
          </div>
          <div
            data-testid="dma-coverage-kpi"
            className="font-mono font-bold text-emerald-800 dark:text-emerald-200 tabular-nums text-[13px]"
          >
            {fmtNum(report.coveragePct, 1, isEn)}%
          </div>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 px-3 py-2 flex flex-wrap items-end justify-between gap-2.5">
        <div className="flex flex-wrap items-end gap-2.5">
          <label className="flex flex-col gap-0.5 text-[10px] text-slate-500 dark:text-slate-400">
            <span>{isEn ? 'Partition Mode' : 'Mode Pembagian DMA'}</span>
            <select
              data-testid="dma-mode-select"
              value={mode}
              onChange={(e) => {
                setMode(e.target.value as DmaPartitionMode);
                setAppliedBanner(null);
              }}
              className="px-2 py-1 text-[11px] rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            >
              <option value="auto-sector">
                {isEn ? 'Auto (Graph & Spatial)' : 'Otomatis (Graf & Spasial)'}
              </option>
              <option value="existing-tags">
                {isEn ? 'Existing Node Tags' : 'Tag Zona Eksisting'}
              </option>
            </select>
          </label>

          <label className="flex flex-col gap-0.5 text-[10px] text-slate-500 dark:text-slate-400">
            <span>{isEn ? 'Target DMAs' : 'Jumlah DMA'}</span>
            <input
              type="number"
              data-testid="dma-target-input"
              min={2}
              max={Math.min(8, Math.max(2, report.totalJunctions))}
              value={targetDmaCount}
              disabled={mode === 'existing-tags' && report.usedExistingTags}
              onChange={(e) => {
                const next = Math.max(2, Math.min(8, Math.floor(Number(e.target.value) || 2)));
                setTargetDmaCount(next);
                setAppliedBanner(null);
              }}
              className="w-16 px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 disabled:opacity-50 text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="flex flex-col gap-0.5 text-[10px] text-slate-500 dark:text-slate-400">
            <span>{isEn ? 'Pressure Sensors' : 'Jumlah Sensor PT'}</span>
            <input
              type="number"
              data-testid="dma-sensor-count-input"
              min={1}
              max={Math.min(12, Math.max(1, report.totalJunctions))}
              value={sensorCount}
              onChange={(e) => {
                const next = Math.max(1, Math.min(12, Math.floor(Number(e.target.value) || 1)));
                setSensorCount(next);
              }}
              className="w-16 px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </label>

          <label className="flex items-center gap-1.5 pb-1 cursor-pointer text-[11px] text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={includePolygons}
              onChange={(e) => setIncludePolygons(e.target.checked)}
              className="accent-[#0B6E8C] rounded"
            />
            <span>{isEn ? 'Create map zone polygons' : 'Buat poligon DMA di peta'}</span>
          </label>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {onUpdateNetwork && (
            <button
              type="button"
              data-testid="dma-apply-tags-btn"
              onClick={handleApplyTags}
              className="px-2.5 py-1 rounded bg-[#0B6E8C] hover:bg-[#0B5E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-semibold flex items-center gap-1 text-[11px] cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{isEn ? 'Apply DMA Tags' : 'Terapkan Tag DMA'}</span>
            </button>
          )}
          <button
            type="button"
            data-testid="dma-export-csv-btn"
            onClick={handleExportCsv}
            className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-medium flex items-center gap-1 text-[11px] cursor-pointer"
          >
            <Download className="w-3 h-3" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {mode === 'existing-tags' && !report.usedExistingTags && (
        <div className="px-3 py-1.5 rounded border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-[11px] flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>
            {isEn
              ? 'No existing DMA tags found on nodes; showing automatic graph-based partitioning instead.'
              : 'Belum ada tag zona pada node; menampilkan hasil partisi otomatis berbasis graf & spasial.'}
          </span>
        </div>
      )}

      {appliedBanner && (
        <div
          data-testid="dma-applied-banner"
          className="px-3 py-1.5 rounded border border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-[11px] flex items-center gap-1.5"
        >
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{appliedBanner}</span>
        </div>
      )}

      {/* Coverage Curve + DMA Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5">
        <div className="lg:col-span-5">
          <SensorCoverageSvg sensors={report.sensors} isEn={isEn} />
          <div className="mt-1 text-[10px] text-slate-500 flex items-center justify-between px-0.5">
            <span>
              {isEn ? 'Influence radius:' : 'Radius pengaruh:'}{' '}
              <strong className="font-mono">{Math.round(report.coverageRadiusM)} m</strong>
            </span>
            <span>
              {report.coveredJunctions}/{report.totalJunctions} {isEn ? 'junctions' : 'simpul'}
            </span>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-md border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <div className="px-2.5 py-1 bg-[#F4F7FA] dark:bg-[#090E17] border-b border-slate-200 dark:border-slate-800 font-semibold text-[11px] text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <GitBranch className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
            <span>{isEn ? 'DMA Sector Summary' : 'Ringkasan Sektor DMA'}</span>
          </div>
          <table className="w-full text-left border-collapse text-[10.5px] tabular-nums">
            <thead className="bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-1 px-2">DMA</th>
                <th className="py-1 px-1.5 text-right">{isEn ? 'Nodes' : 'Simpul'}</th>
                <th className="py-1 px-1.5 text-right">{isEn ? 'Len (km)' : 'Pjg (km)'}</th>
                <th className="py-1 px-1.5 text-right">Q (L/s)</th>
                <th className="py-1 px-1.5 text-right">P Min</th>
                <th className="py-1 px-1.5 text-right">{isEn ? 'Inlet' : 'Inlet'}</th>
                <th className="py-1 px-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {report.zones.map((z) => (
                <tr key={z.dmaId} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                  <td className="py-1 px-2 font-mono font-semibold text-slate-800 dark:text-slate-100 whitespace-nowrap">
                    <span
                      className="inline-block w-2 h-2 rounded-full mr-1.5 align-middle"
                      style={{ backgroundColor: z.color }}
                    />
                    {z.dmaId}
                  </td>
                  <td className="py-1 px-1.5 text-right font-mono">{z.junctionCount}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{fmtNum(z.totalLengthKm, 2, isEn)}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{fmtNum(z.totalDemandLps, 1, isEn)}</td>
                  <td className="py-1 px-1.5 text-right font-mono">{fmtNum(z.minPressureM, 1, isEn)} m</td>
                  <td className="py-1 px-1.5 text-right font-mono">
                    {z.hasDirectSource ? (isEn ? 'Src' : 'Sumber') : z.inletMeterLinks.length}
                  </td>
                  <td className="py-1 px-2 text-right">
                    {z.isIsolationRisk ? (
                      <span className="text-rose-600 dark:text-rose-300 font-semibold">
                        {isEn ? 'Isolated' : 'Risiko'}
                      </span>
                    ) : (
                      <span className="text-emerald-700 dark:text-emerald-300 font-medium">
                        {isEn ? 'Safe' : 'Aman'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Boundary Valves & Inlet Meters */}
      <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <div className="px-2.5 py-1 bg-[#F4F7FA] dark:bg-[#090E17] border-b border-slate-200 dark:border-slate-800 font-semibold text-[11px] text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <Gauge className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>
              {isEn
                ? 'Cross-DMA Boundary Valves & Inlet Flow Meters'
                : 'Identifikasi Katup Batas & Meter Induk Lintas DMA'}
            </span>
          </span>
          <span className="text-[10px] font-mono text-slate-500">
            {report.boundaryLinks.length} {isEn ? 'crossing links' : 'pipa batas'}
          </span>
        </div>
        {report.boundaryLinks.length === 0 ? (
          <div className="p-3 text-[11px] text-slate-500">
            {isEn
              ? 'No cross-DMA links detected (single sector or disconnected zones).'
              : 'Tidak ditemukan pipa lintas batas antar DMA.'}
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-[10.5px] tabular-nums">
            <thead className="bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="py-1 px-2">{isEn ? 'Link' : 'Pipa / Katup'}</th>
                <th className="py-1 px-2">{isEn ? 'Crosses' : 'Perbatasan'}</th>
                <th className="py-1 px-2 text-right">DN (mm)</th>
                <th className="py-1 px-2 text-right">{isEn ? 'Q Max (L/s)' : 'Q Maks (L/s)'}</th>
                <th className="py-1 px-2">{isEn ? 'Recommended Action' : 'Rekomendasi Operasi'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {report.boundaryLinks.map((b) => (
                <tr key={b.linkId} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                  <td className="py-1 px-2 font-mono font-semibold whitespace-nowrap">
                    {onJumpToAsset ? (
                      <button
                        type="button"
                        onClick={() => onJumpToAsset('link', b.linkId)}
                        className="text-[#0B6E8C] dark:text-cyan-400 underline hover:opacity-80 cursor-pointer"
                      >
                        {b.linkId}
                      </button>
                    ) : (
                      b.linkId
                    )}
                  </td>
                  <td className="py-1 px-2 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {b.fromDma} ↔ {b.toDma}
                  </td>
                  <td className="py-1 px-2 text-right font-mono">{Math.round(b.diameterMm)}</td>
                  <td className="py-1 px-2 text-right font-mono">{fmtNum(b.maxAbsFlowLps, 2, isEn)}</td>
                  <td className="py-1 px-2">
                    <span
                      className={
                        b.role === 'inlet-meter'
                          ? 'text-[#0B6E8C] dark:text-cyan-300 font-semibold'
                          : b.role === 'existing-valve'
                            ? 'text-indigo-700 dark:text-indigo-300 font-medium'
                            : 'text-amber-700 dark:text-amber-300 font-medium'
                      }
                    >
                      {b.role === 'inlet-meter'
                        ? isEn
                          ? 'Keep Open · Bulk Flow Meter'
                          : 'Buka · Meter Induk (Inlet)'
                        : b.role === 'existing-valve'
                          ? isEn
                            ? 'Close Existing Valve'
                            : 'Tutup Katup Eksisting'
                          : isEn
                            ? 'Install/Close Boundary Valve'
                            : 'Pasang/Tutup Katup Batas'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Optimal Sensor Placement Table */}
      <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <div className="px-2.5 py-1 bg-[#F4F7FA] dark:bg-[#090E17] border-b border-slate-200 dark:border-slate-800 font-semibold text-[11px] text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2">
          <span className="flex items-center gap-1.5">
            <Radar className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>
              {isEn
                ? 'Optimal Pressure Sensor Placement (Greedy Max-Coverage)'
                : 'Rekomendasi Penempatan Sensor Tekanan Optimal'}
            </span>
          </span>
          <span className="text-[10px] font-mono text-slate-500">
            {report.sensors.length} PT
          </span>
        </div>
        <table className="w-full text-left border-collapse text-[10.5px] tabular-nums">
          <thead className="bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-1 px-2">#</th>
              <th className="py-1 px-2">{isEn ? 'Node' : 'Simpul'}</th>
              <th className="py-1 px-2">DMA</th>
              <th className="py-1 px-2 text-right">P Min (m)</th>
              <th className="py-1 px-2 text-right">{isEn ? 'Swing (m)' : 'Rentang (m)'}</th>
              <th className="py-1 px-2 text-right">{isEn ? 'Deg' : 'Cabang'}</th>
              <th className="py-1 px-2">{isEn ? 'Priority Reason' : 'Alasan Prioritas'}</th>
              <th className="py-1 px-2 text-right">{isEn ? 'Cov %' : 'Cakupan'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {report.sensors.map((s) => (
              <tr key={s.nodeId} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                <td className="py-1 px-2 font-mono font-bold text-slate-500">S{s.rank}</td>
                <td className="py-1 px-2 font-mono font-semibold whitespace-nowrap">
                  {onJumpToAsset ? (
                    <button
                      type="button"
                      onClick={() => onJumpToAsset('node', s.nodeId)}
                      className="inline-flex items-center gap-1 text-[#0B6E8C] dark:text-cyan-400 underline hover:opacity-80 cursor-pointer"
                    >
                      <MapPin className="w-3 h-3" />
                      <span>{s.nodeId}</span>
                    </button>
                  ) : (
                    s.nodeId
                  )}
                </td>
                <td className="py-1 px-2 font-mono text-slate-700 dark:text-slate-300">{s.dmaId}</td>
                <td className="py-1 px-2 text-right font-mono">{fmtNum(s.minPressureM, 1, isEn)}</td>
                <td className="py-1 px-2 text-right font-mono">{fmtNum(s.pressureSwingM, 1, isEn)}</td>
                <td className="py-1 px-2 text-right font-mono">{s.degree}</td>
                <td className="py-1 px-2 text-slate-700 dark:text-slate-300">
                  {rationaleLabel(s.rationale, isEn)}
                </td>
                <td className="py-1 px-2 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-300">
                  {fmtNum(s.cumulativeCoveragePct, 1, isEn)}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
