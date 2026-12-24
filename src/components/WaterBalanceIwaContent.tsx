import React, { useMemo, useState } from 'react';
import { Download, Droplets, RotateCcw, Trash2, Waves } from 'lucide-react';
import { HydraulicNetwork, SimulationResult } from '../engine/types';
import {
  IwaBalanceSettings,
  computeIwaWaterBalance,
  createDefaultIwaSettings,
  exportIwaBalanceCsv,
  saveIwaSettings,
} from '../engine/waterBalanceIwa';
import {
  computeEmitterLeakageReport,
  exportEmitterLeakageCsv,
} from '../engine/emitterLeakage';

export interface WaterBalanceIwaContentProps {
  network: HydraulicNetwork;
  simResult: SimulationResult | null;
  lang: 'id' | 'en';
  settings: IwaBalanceSettings;
  onChangeSettings: (next: IwaBalanceSettings) => void;
  onUpdateNetwork?: (updater: (prev: HydraulicNetwork) => HydraulicNetwork) => void;
}

function formatIdrCompact(amount: number): string {
  if (!Number.isFinite(amount)) return 'Rp 0';
  const rounded = Math.round(amount);
  return `Rp ${rounded.toLocaleString('id-ID')}`;
}

function formatNum(value: number, digits = 1, lang: 'id' | 'en' = 'id'): string {
  if (!Number.isFinite(value)) return '0';
  return value.toLocaleString(lang === 'id' ? 'id-ID' : 'en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
}

export const WaterBalanceIwaContent: React.FC<WaterBalanceIwaContentProps> = ({
  network,
  simResult,
  lang,
  settings,
  onChangeSettings,
  onUpdateNetwork,
}) => {
  const isEn = lang === 'en';
  const report = useMemo(
    () => computeIwaWaterBalance(network, simResult, settings),
    [network, simResult, settings]
  );

  const junctionIds = useMemo(
    () =>
      Object.values(network.nodes)
        .filter((n) => n.type === 'junction' && n.enabled !== false)
        .map((n) => n.id),
    [network.nodes]
  );
  const [showEmitterPanel, setShowEmitterPanel] = useState(false);
  const [emitterNodeId, setEmitterNodeId] = useState<string>(() => junctionIds[0] ?? '');
  const [emitterCoeffInput, setEmitterCoeffInput] = useState<string>('0.35');
  const emitterReport = useMemo(
    () => computeEmitterLeakageReport(network, simResult),
    [network, simResult]
  );
  const resolvedEmitterNodeId =
    emitterNodeId && network.nodes[emitterNodeId] ? emitterNodeId : junctionIds[0] ?? '';

  const handleApplyEmitter = () => {
    if (!onUpdateNetwork || !resolvedEmitterNodeId) return;
    const k = Math.max(0, Number(emitterCoeffInput) || 0);
    onUpdateNetwork((prev) => {
      const target = prev.nodes[resolvedEmitterNodeId];
      if (!target || target.type !== 'junction') return prev;
      return {
        ...prev,
        nodes: {
          ...prev.nodes,
          [resolvedEmitterNodeId]: { ...target, emitterCoeff: k > 0 ? k : null },
        },
      };
    });
  };

  const handleRemoveEmitter = (nodeId: string) => {
    if (!onUpdateNetwork) return;
    onUpdateNetwork((prev) => {
      const target = prev.nodes[nodeId];
      if (!target || target.type !== 'junction') return prev;
      return {
        ...prev,
        nodes: {
          ...prev.nodes,
          [nodeId]: { ...target, emitterCoeff: null },
        },
      };
    });
  };

  const handleClearAllEmitters = () => {
    if (!onUpdateNetwork) return;
    onUpdateNetwork((prev) => {
      const nextNodes = { ...prev.nodes };
      for (const [id, node] of Object.entries(nextNodes)) {
        if (node.type === 'junction' && (node.emitterCoeff ?? 0) > 0) {
          nextNodes[id] = { ...node, emitterCoeff: null };
        }
      }
      return { ...prev, nodes: nextNodes };
    });
  };

  const handleSyncEmitterToRealLoss = () => {
    if (emitterReport.activeNodeCount === 0 || emitterReport.sivM3Day <= 0) return;
    const pct = Number(emitterReport.leakagePctOfSiv.toFixed(1));
    updateSetting('realLossPct', Math.min(80, Math.max(0, pct)));
  };

  const handleExportEmitterCsv = () => {
    const csv = exportEmitterLeakageCsv(emitterReport, lang);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_')}_emitter_kebocoran.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const updateSetting = <K extends keyof IwaBalanceSettings>(
    key: K,
    value: IwaBalanceSettings[K]
  ) => {
    const next: IwaBalanceSettings = { ...settings, [key]: value };
    onChangeSettings(next);
    saveIwaSettings(next);
  };

  const handleReset = () => {
    const defaults = createDefaultIwaSettings();
    onChangeSettings(defaults);
    saveIwaSettings(defaults);
  };

  const handleExportCsv = () => {
    const csv = exportIwaBalanceCsv(report, network.name, lang);
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = network.name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    a.href = url;
    a.download = `${slug}_neraca_air_iwa.csv`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const siv = report.systemInputVolumeM3Day;
  const nrwTone =
    report.nrwStatus === 'baik'
      ? 'text-emerald-700 dark:text-emerald-300'
      : report.nrwStatus === 'waspada'
        ? 'text-amber-700 dark:text-amber-300'
        : 'text-rose-700 dark:text-rose-300';

  const dayUnit = isEn ? 'm³/d' : 'm³/hari';
  const nrwLabel =
    report.nrwStatus === 'baik'
      ? isEn
        ? 'Good'
        : 'Baik'
      : report.nrwStatus === 'waspada'
        ? isEn
          ? 'Watch'
          : 'Waspada'
        : isEn
          ? 'Critical'
          : 'Kritis';

  const unbilledPct = siv > 0 ? (report.unbilledAuthorizedM3Day / siv) * 100 : 0;
  const meterPct = siv > 0 ? (report.apparentMeterM3Day / siv) * 100 : 0;
  const illegalPct = siv > 0 ? (report.apparentIllegalM3Day / siv) * 100 : 0;

  return (
    <div
      data-testid="iwa-balance-panel"
      className="flex flex-col gap-2 text-[11.5px] min-w-0"
    >
      {/* Top KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5 min-w-0">
          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
            {isEn ? 'System Input (SIV)' : 'Input Sistem (SIV)'}
          </div>
          <div className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums text-[12px] truncate">
            {formatNum(siv, 1, lang)} {dayUnit}
          </div>
        </div>
        <div className="rounded-md border border-emerald-200/80 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/25 px-2.5 py-1.5 min-w-0">
          <div className="text-[10px] text-emerald-700 dark:text-emerald-300 truncate">
            {isEn ? 'Revenue Water' : 'Air Berekening'}
          </div>
          <div className="font-mono font-bold text-emerald-800 dark:text-emerald-200 tabular-nums text-[12px] truncate">
            {formatNum(report.revenueWaterPct, 1, lang)}%
          </div>
        </div>
        <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5 min-w-0">
          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
            NRW · {nrwLabel}
          </div>
          <div
            data-testid="iwa-nrw-kpi"
            className={`font-mono font-bold tabular-nums text-[12px] truncate ${nrwTone}`}
          >
            {formatNum(report.nrwPct, 1, lang)}%
          </div>
        </div>
        <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5 min-w-0">
          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
            ILI ({isEn ? 'Band' : 'Kelas'} {report.iliBand})
          </div>
          <div className="font-mono font-bold text-slate-900 dark:text-slate-100 tabular-nums text-[12px] truncate">
            {report.ili > 0 ? formatNum(report.ili, 2, lang) : '—'}
          </div>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-md border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/25 px-2.5 py-1.5 min-w-0">
          <div className="text-[10px] text-rose-700 dark:text-rose-300 truncate">
            {isEn
              ? `Est. Loss (${settings.periodDays}d)`
              : `Est. Kerugian (${settings.periodDays} hr)`}
          </div>
          <div className="font-mono font-bold text-rose-800 dark:text-rose-200 tabular-nums text-[11.5px] truncate">
            {formatIdrCompact(report.estimatedRevenueLossIdr)}
          </div>
        </div>
      </div>

      {/* Assumptions & Controls Bar */}
      <div className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 px-3 py-1.5 flex flex-wrap items-end justify-between gap-2">
        <div className="flex flex-wrap items-end gap-2.5">
          <label className="flex flex-col gap-0.5 text-[10px] text-slate-500 dark:text-slate-400">
            <span>{isEn ? 'Unbilled (%)' : 'Tak Ber. (%)'}</span>
            <input
              type="number"
              min={0}
              max={50}
              step={0.5}
              value={settings.unbilledAuthorizedPct}
              onChange={(e) =>
                updateSetting('unbilledAuthorizedPct', Math.max(0, Number(e.target.value) || 0))
              }
              className="w-16 px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[10px] text-slate-500 dark:text-slate-400">
            <span>{isEn ? 'Meter Loss (%)' : 'Meter (%)'}</span>
            <input
              type="number"
              min={0}
              max={50}
              step={0.5}
              value={settings.apparentLossMeterPct}
              onChange={(e) =>
                updateSetting('apparentLossMeterPct', Math.max(0, Number(e.target.value) || 0))
              }
              className="w-16 px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[10px] text-slate-500 dark:text-slate-400">
            <span>{isEn ? 'Illegal (%)' : 'Ilegal (%)'}</span>
            <input
              type="number"
              min={0}
              max={50}
              step={0.5}
              value={settings.apparentLossIllegalPct}
              onChange={(e) =>
                updateSetting('apparentLossIllegalPct', Math.max(0, Number(e.target.value) || 0))
              }
              className="w-16 px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[10px] text-slate-500 dark:text-slate-400">
            <span>{isEn ? 'Real Loss (%)' : 'Fisik (%)'}</span>
            <input
              type="number"
              min={0}
              max={80}
              step={0.5}
              data-testid="iwa-real-loss-input"
              value={settings.realLossPct}
              onChange={(e) =>
                updateSetting('realLossPct', Math.max(0, Number(e.target.value) || 0))
              }
              className="w-16 px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="flex flex-col gap-0.5 text-[10px] text-slate-500 dark:text-slate-400">
            <span>{isEn ? 'Tariff (Rp/m³)' : 'Tarif (Rp/m³)'}</span>
            <input
              type="number"
              min={0}
              step={250}
              value={settings.tariffIdrPerM3}
              onChange={(e) =>
                updateSetting('tariffIdrPerM3', Math.max(0, Number(e.target.value) || 0))
              }
              className="w-24 px-1.5 py-1 text-[11px] font-mono tabular-nums rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
          </label>
          <label className="flex items-center gap-1.5 pb-1 cursor-pointer text-[11px] text-slate-700 dark:text-slate-300">
            <input
              type="checkbox"
              checked={settings.useCustomerMetersAsBilled}
              onChange={(e) => updateSetting('useCustomerMetersAsBilled', e.target.checked)}
              className="accent-sky-600 rounded"
            />
            <span>{isEn ? 'Use SR meters' : 'Pakai meter SR'}</span>
          </label>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="toggle-emitter-panel-btn"
            onClick={() => setShowEmitterPanel((v) => !v)}
            className={`px-2 py-1 rounded border text-[11px] font-medium flex items-center gap-1 cursor-pointer ${
              showEmitterPanel || emitterReport.activeNodeCount > 0
                ? 'border-sky-500 bg-sky-50 text-sky-700 dark:bg-cyan-950/50 dark:border-cyan-500 dark:text-cyan-300'
                : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
            }`}
          >
            <Waves className="w-3 h-3" />
            <span>
              {isEn ? 'Emitter Test' : 'Uji Emitter'}
              {emitterReport.activeNodeCount > 0 ? ` (${emitterReport.activeNodeCount})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            title={isEn ? 'Reset defaults' : 'Kembalikan default'}
            className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 flex items-center gap-1 text-[11px]"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            data-testid="iwa-export-csv-btn"
            onClick={handleExportCsv}
            className="px-2.5 py-1 rounded bg-[#0B6E8C] hover:bg-[#0B5E75] dark:bg-cyan-500 dark:hover:bg-cyan-400 text-white dark:text-slate-950 font-semibold flex items-center gap-1 text-[11px]"
          >
            <Download className="w-3 h-3" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Inline Emitter Leakage Test connected to Real Losses */}
      {showEmitterPanel && (
        <div
          data-testid="emitter-leakage-panel"
          className="rounded-md border border-slate-200 dark:border-cyan-900/70 bg-slate-50/80 dark:bg-slate-900/60 p-2.5 space-y-2 text-[11px]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-semibold text-slate-800 dark:text-slate-100">
                {isEn
                  ? 'Pressure-Driven Emitter Leakage Test'
                  : 'Uji Kebocoran Fisik Berbasis Emitter'}{' '}
              </span>
              <span className="font-mono text-[10.5px] text-slate-500">
                (Q = K·P<sup>{emitterReport.exponent.toFixed(2)}</sup>)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums text-[10.5px]">
              <span>
                {isEn ? 'Leak:' : 'Bocor:'}{' '}
                <strong className="text-rose-600 dark:text-rose-300">
                  {formatNum(emitterReport.totalAvgLeakM3Day, 1, lang)} {dayUnit}
                </strong>{' '}
                ({formatNum(emitterReport.leakagePctOfSiv, 1, lang)}% SIV)
              </span>
              <button
                type="button"
                data-testid="sync-emitter-to-iwa-btn"
                disabled={emitterReport.activeNodeCount === 0 || emitterReport.sivM3Day <= 0}
                onClick={handleSyncEmitterToRealLoss}
                className="px-2 py-1 rounded bg-[#0B6E8C] hover:bg-[#0B5E75] disabled:bg-slate-300 dark:disabled:bg-slate-700 disabled:text-slate-500 text-white font-sans font-semibold text-[10.5px] cursor-pointer"
              >
                {isEn ? 'Sync → Real Losses' : 'Sinkronkan ke Fisik (%)'}
              </button>
              {emitterReport.activeNodeCount > 0 && (
                <button
                  type="button"
                  onClick={handleExportEmitterCsv}
                  className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-sans text-[10.5px] cursor-pointer"
                >
                  CSV
                </button>
              )}
            </div>
          </div>

          {onUpdateNetwork && junctionIds.length > 0 && (
            <div className="flex flex-wrap items-end gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
              <label className="flex flex-col gap-0.5 text-[10px] text-slate-500">
                <span>{isEn ? 'Junction' : 'Simpul (Junction)'}</span>
                <select
                  data-testid="emitter-node-select"
                  value={resolvedEmitterNodeId}
                  onChange={(e) => setEmitterNodeId(e.target.value)}
                  className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-[11px]"
                >
                  {junctionIds.map((id) => (
                    <option key={id} value={id}>
                      {id}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col gap-0.5 text-[10px] text-slate-500">
                <span>{isEn ? 'Emitter Coeff (K)' : 'Koef. Emitter (K)'}</span>
                <input
                  type="number"
                  min={0}
                  step={0.05}
                  data-testid="emitter-coeff-input"
                  value={emitterCoeffInput}
                  onChange={(e) => setEmitterCoeffInput(e.target.value)}
                  className="w-24 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-[11px]"
                />
              </label>
              <button
                type="button"
                data-testid="emitter-apply-btn"
                onClick={handleApplyEmitter}
                className="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-700 text-white font-semibold text-[11px] cursor-pointer"
              >
                {isEn ? 'Apply to Node' : 'Terapkan ke Node'}
              </button>
              {emitterReport.activeNodeCount > 0 && (
                <button
                  type="button"
                  onClick={handleClearAllEmitters}
                  className="px-2 py-1 rounded border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-[11px] cursor-pointer"
                >
                  {isEn ? 'Clear All' : 'Hapus Semua'}
                </button>
              )}
              <span className="text-[10px] text-slate-500 ml-auto">
                {isEn
                  ? 'Tip: Re-run Simulate to update hydraulic pressure drop from active emitters.'
                  : 'Tips: Jalankan ulang Simulasi agar penurunan tekanan akibat emitter ikut dihitung.'}
              </span>
            </div>
          )}

          {emitterReport.hotspots.length > 0 ? (
            <div className="overflow-x-auto rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40">
              <table className="w-full text-left border-collapse text-[10.5px] tabular-nums">
                <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
                  <tr>
                    <th className="py-1 px-2">Node</th>
                    <th className="py-1 px-2">{isEn ? 'Zone' : 'Zona'}</th>
                    <th className="py-1 px-2 text-right">K</th>
                    <th className="py-1 px-2 text-right">P rata² (m)</th>
                    <th className="py-1 px-2 text-right">Q ({dayUnit})</th>
                    <th className="py-1 px-2 text-right">% SIV</th>
                    {onUpdateNetwork && <th className="py-1 px-2 text-right" />}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {emitterReport.hotspots.map((h) => (
                    <tr key={h.nodeId}>
                      <td className="py-1 px-2 font-mono font-semibold text-slate-800 dark:text-slate-100">
                        {h.nodeId}
                      </td>
                      <td className="py-1 px-2 text-slate-600 dark:text-slate-300">{h.zone}</td>
                      <td className="py-1 px-2 text-right font-mono">{h.emitterCoeff.toFixed(3)}</td>
                      <td className="py-1 px-2 text-right font-mono">{formatNum(h.avgPressureM, 1, lang)}</td>
                      <td className="py-1 px-2 text-right font-mono text-rose-700 dark:text-rose-300">
                        {formatNum(h.avgLeakM3Day, 1, lang)}
                      </td>
                      <td className="py-1 px-2 text-right font-mono">{formatNum(h.shareOfSivPct, 1, lang)}%</td>
                      {onUpdateNetwork && (
                        <td className="py-1 px-2 text-right">
                          <button
                            type="button"
                            onClick={() => handleRemoveEmitter(h.nodeId)}
                            className="text-rose-600 hover:text-rose-800 cursor-pointer"
                            title={isEn ? 'Remove emitter' : 'Hapus emitter'}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-[10.5px] text-slate-500">
              {isEn
                ? 'No active emitter hotspots yet. Select a junction above and apply K > 0 to simulate physical leakage.'
                : 'Belum ada titik emitter aktif. Pilih junction di atas dan terapkan nilai K > 0 untuk menguji kebocoran fisik.'}
            </p>
          )}
        </div>
      )}

      {report.billedExceedsSupply && (
        <div className="px-3 py-1.5 rounded border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 text-[11px]">
          {isEn
            ? 'Note: Customer meter billing exceeds modeled SIV; billed volume is capped at SIV so NRW stays non-negative.'
            : 'Catatan: Total pemakaian meter pelanggan melebihi SIV simulasi; volume berekening dibatasi pada SIV agar NRW tidak negatif.'}
        </div>
      )}

      {/* IWA Standard Water Balance Matrix */}
      <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <div className="px-3 py-1.5 bg-[#F4F7FA] dark:bg-[#090E17] border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
            <Droplets className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
            {isEn ? 'IWA Standard Water Balance Matrix' : 'Matriks Standar Neraca Air IWA'}
          </span>
          <span className="text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {report.usedCustomerMeters
              ? isEn
                ? 'Source: Customer meters + loss weights'
                : 'Sumber: Meter pelanggan + bobot kehilangan'
              : isEn
                ? 'Source: SIV × assumption ratios'
                : 'Sumber: SIV × rasio asumsi'}{' '}
            · P {formatNum(report.avgPressureM, 1, lang)} m ·{' '}
            {formatNum(report.totalPipeLengthKm, 2, lang)} km · {report.serviceConnections} SR
            {report.isEstimatedConnections ? ' (est.)' : ''}
          </span>
        </div>
        <table className="w-full text-[11px] border-collapse tabular-nums">
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            <tr>
              <td
                rowSpan={4}
                className="p-2 align-middle font-semibold bg-slate-50/80 dark:bg-sky-950/35 border-r border-slate-200 dark:border-slate-800 w-[18%]"
              >
                <div className="text-slate-900 dark:text-slate-100">
                  {isEn ? 'System Input Volume' : 'Volume Input Sistem (SIV)'}
                </div>
                <div className="font-mono text-[#0B6E8C] dark:text-cyan-300 mt-0.5">
                  {formatNum(siv, 1, lang)} {dayUnit}
                </div>
                <div className="text-[10px] font-mono text-slate-500">100,0%</div>
              </td>
              <td
                rowSpan={2}
                className="p-1.5 align-middle font-medium bg-emerald-50/40 dark:bg-emerald-950/20 border-r border-slate-200 dark:border-slate-800 w-[22%]"
              >
                <div className="text-slate-800 dark:text-slate-100">
                  {isEn ? 'Authorized Consumption' : 'Konsumsi Resmi'}
                </div>
                <div className="font-mono text-emerald-700 dark:text-emerald-300">
                  {formatNum(report.authorizedConsumptionM3Day, 1, lang)} {dayUnit} ({formatNum(report.authorizedPct, 1, lang)}%)
                </div>
              </td>
              <td className="p-1.5 border-r border-slate-200 dark:border-slate-800 w-[34%]">
                <div className="font-medium text-slate-800 dark:text-slate-100">
                  {isEn ? 'Billed Authorized Consumption' : 'Resmi Berekening (Metered/Flat)'}
                </div>
                <div className="font-mono text-slate-600 dark:text-slate-300">
                  {formatNum(report.billedAuthorizedM3Day, 1, lang)} {dayUnit} ({formatNum(report.revenueWaterPct, 1, lang)}%)
                </div>
              </td>
              <td className="p-1.5 bg-emerald-50/60 dark:bg-emerald-950/30 w-[26%]">
                <div className="font-semibold text-emerald-800 dark:text-emerald-200">
                  {isEn ? 'Revenue Water (RW)' : 'Air Berekening (RW)'}
                </div>
                <div className="font-mono text-emerald-700 dark:text-emerald-300">
                  {formatNum(report.revenueWaterM3Day, 1, lang)} {dayUnit} · {formatNum(report.revenueWaterPct, 1, lang)}%
                </div>
              </td>
            </tr>
            <tr>
              <td className="p-1.5 border-r border-slate-200 dark:border-slate-800">
                <div className="font-medium text-slate-800 dark:text-slate-100">
                  {isEn ? 'Unbilled Authorized' : 'Resmi Tak Berekening (Hydrant/Flushing)'}
                </div>
                <div className="font-mono text-slate-600 dark:text-slate-300">
                  {formatNum(report.unbilledAuthorizedM3Day, 1, lang)} {dayUnit} ({formatNum(unbilledPct, 1, lang)}%)
                </div>
              </td>
              <td
                rowSpan={3}
                className="p-2 align-middle bg-rose-50/55 dark:bg-rose-950/25"
              >
                <div className="font-semibold text-rose-800 dark:text-rose-200">
                  {isEn ? 'Non-Revenue Water (NRW)' : 'Air Tak Berekening (NRW)'}
                </div>
                <div className={`font-mono font-bold text-[12px] mt-0.5 ${nrwTone}`}>
                  {formatNum(report.nonRevenueWaterM3Day, 1, lang)} {dayUnit}
                </div>
                <div className="font-mono text-[10.5px] text-rose-700 dark:text-rose-300">
                  {formatNum(report.nrwPct, 1, lang)}% · {formatNum(report.nrwM3Period, 0, lang)} m³/{settings.periodDays}hr
                </div>
              </td>
            </tr>
            <tr>
              <td
                rowSpan={2}
                className="p-1.5 align-middle font-medium bg-amber-50/40 dark:bg-amber-950/20 border-r border-slate-200 dark:border-slate-800"
              >
                <div className="text-slate-800 dark:text-slate-100">
                  {isEn ? 'Water Losses' : 'Kehilangan Air'}
                </div>
                <div className="font-mono text-amber-700 dark:text-amber-300">
                  {formatNum(report.waterLossesM3Day, 1, lang)} {dayUnit} ({formatNum(report.waterLossesPct, 1, lang)}%)
                </div>
              </td>
              <td className="p-1.5 border-r border-slate-200 dark:border-slate-800">
                <div className="font-medium text-slate-800 dark:text-slate-100">
                  {isEn ? 'Apparent Losses (Commercial)' : 'Kehilangan Non-Fisik (Komersial)'}
                </div>
                <div className="font-mono text-slate-600 dark:text-slate-300">
                  {formatNum(report.apparentLossesM3Day, 1, lang)} {dayUnit} ({formatNum(report.apparentLossesPct, 1, lang)}%) · Meter {formatNum(meterPct, 1, lang)}% · Ilegal {formatNum(illegalPct, 1, lang)}%
                </div>
              </td>
            </tr>
            <tr>
              <td className="p-1.5 border-r border-slate-200 dark:border-slate-800">
                <div className="font-medium text-slate-800 dark:text-slate-100">
                  {isEn ? 'Real Losses (Physical Leakage)' : 'Kehilangan Fisik (Kebocoran Pipa)'}
                </div>
                <div className="font-mono text-slate-600 dark:text-slate-300">
                  {formatNum(report.realLossesM3Day, 1, lang)} {dayUnit} ({formatNum(report.realLossesPct, 1, lang)}%) · CARL {formatNum(report.carlLitersPerConnDay, 0, lang)} / UARL {formatNum(report.uarlLitersPerConnDay, 0, lang)} L/SR/hr
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Per-DMA Zone Table */}
      <div className="rounded-md border border-slate-200 dark:border-slate-800 overflow-x-auto">
        <div className="px-3 py-1 bg-[#F4F7FA] dark:bg-[#090E17] border-b border-slate-200 dark:border-slate-800 font-semibold text-[11px] text-slate-800 dark:text-slate-200">
          {isEn ? 'NRW Breakdown by DMA Zone' : 'Rincian NRW per Zona DMA'}
        </div>
        <table className="w-full text-left border-collapse text-[11px] tabular-nums">
          <thead className="bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
            <tr>
              <th className="py-1.5 px-2.5">{isEn ? 'DMA Zone' : 'Zona DMA'}</th>
              <th className="py-1.5 px-2 text-right">{isEn ? 'Length' : 'Panjang'}</th>
              <th className="py-1.5 px-2 text-right">SR</th>
              <th className="py-1.5 px-2 text-right">P rata²</th>
              <th className="py-1.5 px-2 text-right">SIV ({dayUnit})</th>
              <th className="py-1.5 px-2 text-right">{isEn ? 'Billed' : 'Berekening'}</th>
              <th className="py-1.5 px-2 text-right">NRW ({dayUnit})</th>
              <th className="py-1.5 px-2 text-right">NRW %</th>
              <th className="py-1.5 px-2.5 text-right">{isEn ? 'Est. Loss' : 'Est. Rugi'}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {report.dmaBreakdown.map((z) => {
              const cls =
                z.nrwPct <= 20
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : z.nrwPct <= 30
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-rose-700 dark:text-rose-300 font-semibold';
              return (
                <tr key={z.zone} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                  <td className="py-1.5 px-2.5 font-medium text-slate-800 dark:text-slate-100">
                    {z.zone}
                  </td>
                  <td className="py-1.5 px-2 text-right font-mono">{formatNum(z.pipeLengthKm, 2, lang)} km</td>
                  <td className="py-1.5 px-2 text-right font-mono">{z.customerCount}</td>
                  <td className="py-1.5 px-2 text-right font-mono">{formatNum(z.avgPressureM, 1, lang)} m</td>
                  <td className="py-1.5 px-2 text-right font-mono">{formatNum(z.sivM3Day, 1, lang)}</td>
                  <td className="py-1.5 px-2 text-right font-mono">{formatNum(z.billedM3Day, 1, lang)}</td>
                  <td className="py-1.5 px-2 text-right font-mono">{formatNum(z.nrwM3Day, 1, lang)}</td>
                  <td className={`py-1.5 px-2 text-right font-mono ${cls}`}>{formatNum(z.nrwPct, 1, lang)}%</td>
                  <td className="py-1.5 px-2.5 text-right font-mono text-slate-700 dark:text-slate-300">
                    {formatIdrCompact(z.monthlyRevenueLossIdr)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
