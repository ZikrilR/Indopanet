import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FlaskConical,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  ChemicalSourceType,
  HydraulicNetwork,
  SimulationResult,
} from '../engine/types';
import {
  ChlorineStatus,
  computeReactionBreakdown,
  computeWaterQualityAudit,
  createDefaultWaterQualityAuditSettings,
  enableChlorineQualityMode,
  exportWaterQualityAuditCsv,
  removeChemicalBooster,
  updateReactionCoefficients,
  upsertChemicalBooster,
} from '../engine/waterQualityAudit';
import { downloadTextFile } from '../services/localFileService';
import { AutoFlushingPlannerSection } from './AutoFlushingPlannerSection';

export interface WaterQualityReportContentProps {
  network: HydraulicNetwork;
  simResult: SimulationResult;
  lang: 'id' | 'en';
  onUpdateNetwork?: (updater: (prev: HydraulicNetwork) => HydraulicNetwork) => void;
  onJumpToNode?: (nodeId: string) => void;
}

const SOURCE_TYPES: ChemicalSourceType[] = ['CONCEN', 'MASS', 'SETPOINT', 'FLOWPACED'];

export const WaterQualityReportContent: React.FC<WaterQualityReportContentProps> = ({
  network,
  simResult,
  lang,
  onUpdateNetwork,
  onJumpToNode,
}) => {
  const isEn = lang === 'en';
  const defaults = useMemo(() => createDefaultWaterQualityAuditSettings(), []);

  const [minResidual, setMinResidual] = useState<string>(defaults.minResidualMgL.toFixed(2));
  const [maxResidual, setMaxResidual] = useState<string>(defaults.maxResidualMgL.toFixed(2));
  const [statusFilter, setStatusFilter] = useState<'all' | ChlorineStatus>('all');
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Global [REACTIONS] inputs synced from network options
  const [bulkCoeffInput, setBulkCoeffInput] = useState<string>(
    String(network.options.defaultBulkCoeff ?? -0.5)
  );
  const [wallCoeffInput, setWallCoeffInput] = useState<string>(
    String(network.options.defaultWallCoeff ?? -0.1)
  );
  const [bulkOrderInput, setBulkOrderInput] = useState<string>(
    String(network.options.bulkOrder ?? 1)
  );
  const [wallOrderInput, setWallOrderInput] = useState<string>(
    String(network.options.wallOrder ?? 1)
  );
  const [tankOrderInput, setTankOrderInput] = useState<string>(
    String(network.options.tankOrder ?? 1)
  );

  useEffect(() => {
    setBulkCoeffInput(String(network.options.defaultBulkCoeff ?? -0.5));
    setWallCoeffInput(String(network.options.defaultWallCoeff ?? -0.1));
    setBulkOrderInput(String(network.options.bulkOrder ?? 1));
    setWallOrderInput(String(network.options.wallOrder ?? 1));
    setTankOrderInput(String(network.options.tankOrder ?? 1));
  }, [
    network.options.defaultBulkCoeff,
    network.options.defaultWallCoeff,
    network.options.bulkOrder,
    network.options.wallOrder,
    network.options.tankOrder,
  ]);

  const activeNodeOptions = useMemo(
    () =>
      Object.values(network.nodes)
        .filter((n) => n.enabled !== false)
        .sort((a, b) => {
          const rank = (t: string) => (t === 'reservoir' ? 0 : t === 'tank' ? 1 : 2);
          return rank(a.type) - rank(b.type) || a.id.localeCompare(b.id);
        }),
    [network.nodes]
  );

  const patternIds = useMemo(
    () => Object.keys(network.patterns).sort((a, b) => a.localeCompare(b)),
    [network.patterns]
  );

  // Booster [SOURCES] builder form state
  const [boosterNodeId, setBoosterNodeId] = useState<string>(() => activeNodeOptions[0]?.id || '');
  const [boosterType, setBoosterType] = useState<ChemicalSourceType>('SETPOINT');
  const [boosterStrength, setBoosterStrength] = useState<string>('0.60');
  const [boosterPatternId, setBoosterPatternId] = useState<string>('');

  useEffect(() => {
    if (!boosterNodeId || !network.nodes[boosterNodeId]) {
      setBoosterNodeId(activeNodeOptions[0]?.id || '');
    }
  }, [activeNodeOptions, boosterNodeId, network.nodes]);

  const auditSettings = useMemo(() => {
    const minVal = parseFloat(minResidual);
    const maxVal = parseFloat(maxResidual);
    return {
      minResidualMgL: Number.isFinite(minVal) ? minVal : defaults.minResidualMgL,
      maxResidualMgL: Number.isFinite(maxVal) ? maxVal : defaults.maxResidualMgL,
    };
  }, [minResidual, maxResidual, defaults]);

  const report = useMemo(
    () => computeWaterQualityAudit(network, simResult, auditSettings),
    [network, simResult, auditSettings]
  );

  const reactionBreakdown = useMemo(
    () => computeReactionBreakdown(network, simResult),
    [network, simResult]
  );

  const filteredJunctions = useMemo(() => {
    if (report.qualityType !== 'CHEMICAL' || statusFilter === 'all') {
      return report.junctions;
    }
    return report.junctions.filter((j) => j.status === statusFilter);
  }, [report.junctions, report.qualityType, statusFilter]);

  const showTransient = (msg: string) => {
    setFeedbackMsg(msg);
  };

  const handleExportCsv = () => {
    const csv = exportWaterQualityAuditCsv(report, network.name, lang);
    const slug = (network.name || 'indopanet').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    downloadTextFile(`${slug}_kualitas_air.csv`, csv, 'text/csv;charset=utf-8');
  };

  const handleEnableChlorine = () => {
    if (!onUpdateNetwork) return;
    onUpdateNetwork((prev) => enableChlorineQualityMode(prev, 0.85));
    showTransient(
      isEn
        ? 'Chlorine mode enabled (Kb=-0.5, Kw=-0.1). Re-run simulation to calculate residual decay.'
        : 'Mode klorin (CHEMICAL) diaktifkan (Kb=-0,5, Kw=-0,1). Jalankan ulang simulasi untuk menghitung peluruhan.'
    );
  };

  const handleApplyReactions = () => {
    if (!onUpdateNetwork) return;
    const bulk = parseFloat(bulkCoeffInput);
    const wall = parseFloat(wallCoeffInput);
    const bOrder = parseFloat(bulkOrderInput);
    const wOrder = parseFloat(wallOrderInput);
    const tOrder = parseFloat(tankOrderInput);
    onUpdateNetwork((prev) =>
      updateReactionCoefficients(prev, {
        defaultBulkCoeff: Number.isFinite(bulk) ? bulk : prev.options.defaultBulkCoeff,
        defaultWallCoeff: Number.isFinite(wall) ? wall : prev.options.defaultWallCoeff,
        bulkOrder: Number.isFinite(bOrder) ? bOrder : prev.options.bulkOrder,
        wallOrder: Number.isFinite(wOrder) ? wOrder : prev.options.wallOrder,
        tankOrder: Number.isFinite(tOrder) ? tOrder : prev.options.tankOrder,
      })
    );
    showTransient(
      isEn
        ? 'Reaction coefficients [REACTIONS] saved. Re-run simulation to refresh results.'
        : 'Koefisien reaksi Kb/Kw [REACTIONS] disimpan. Jalankan ulang simulasi untuk memperbarui hasil.'
    );
  };

  const handleSaveBooster = () => {
    if (!onUpdateNetwork || !boosterNodeId) return;
    const strength = parseFloat(boosterStrength);
    if (!Number.isFinite(strength) || strength <= 0) return;
    onUpdateNetwork((prev) =>
      upsertChemicalBooster(prev, boosterNodeId, {
        type: boosterType,
        strength,
        patternId: boosterPatternId || undefined,
      })
    );
    showTransient(
      isEn
        ? `Booster ${boosterType} ${strength.toFixed(2)} saved on ${boosterNodeId}. Re-run simulation to update residuals.`
        : `Booster ${boosterType} ${strength.toFixed(2)} disimpan di ${boosterNodeId}. Jalankan ulang simulasi untuk memperbarui sisa klorin.`
    );
  };

  const handleRemoveBooster = (nodeId: string) => {
    if (!onUpdateNetwork) return;
    onUpdateNetwork((prev) => removeChemicalBooster(prev, nodeId));
    showTransient(
      isEn
        ? `Booster source removed from ${nodeId}.`
        : `Sumber booster klorin dihapus dari ${nodeId}.`
    );
  };

  const handleApplyRecommendation = (
    nodeId: string,
    suggestedType: ChemicalSourceType,
    suggestedDoseMgL: number
  ) => {
    if (!onUpdateNetwork) return;
    onUpdateNetwork((prev) =>
      upsertChemicalBooster(prev, nodeId, {
        type: suggestedType,
        strength: suggestedDoseMgL,
      })
    );
    showTransient(
      isEn
        ? `Applied ${suggestedType} ${suggestedDoseMgL.toFixed(2)} mg/L to ${nodeId}. Re-run simulation to verify.`
        : `Menerapkan ${suggestedType} ${suggestedDoseMgL.toFixed(2)} mg/L pada ${nodeId}. Jalankan ulang simulasi untuk verifikasi.`
    );
  };

  const statusTextClass = (s: ChlorineStatus) =>
    s === 'aman'
      ? 'text-emerald-700 dark:text-emerald-400'
      : s === 'kurang'
        ? 'text-rose-700 dark:text-rose-400'
        : s === 'lebih'
          ? 'text-amber-700 dark:text-amber-400'
          : 'text-slate-500 dark:text-slate-400';

  const statusLabel = (s: ChlorineStatus) => {
    if (s === 'aman') return isEn ? 'Compliant' : 'Aman';
    if (s === 'kurang') return isEn ? 'Low (< min)' : 'Kurang';
    if (s === 'lebih') return isEn ? 'High (> max)' : 'Lebih';
    return '—';
  };

  const isChemical = report.qualityType === 'CHEMICAL';
  const isAge = report.qualityType === 'AGE';

  return (
    <div data-testid="water-quality-panel" className="space-y-3 min-w-0">
      {/* Mode Banner if not CHEMICAL */}
      {!isChemical && (
        <div
          data-testid="wq-non-chemical-banner"
          className="rounded-lg border border-amber-300/80 dark:border-amber-800/80 bg-amber-50/80 dark:bg-amber-950/35 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]"
        >
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="text-amber-900 dark:text-amber-200">
              <div className="font-semibold">
                {isEn
                  ? `Active quality mode: ${report.qualityType}`
                  : `Mode kualitas air aktif: ${report.qualityType}`}
              </div>
              <div className="opacity-90">
                {isEn
                  ? 'Residual chlorine standard audit (0.2–0.5 mg/L) requires CHEMICAL simulation mode.'
                  : 'Audit sisa klorin sesuai standar kualitas air minum (0,2–0,5 mg/L) memerlukan mode simulasi CHEMICAL.'}
              </div>
            </div>
          </div>
          {onUpdateNetwork && (
            <button
              type="button"
              data-testid="wq-enable-chlorine-btn"
              onClick={handleEnableChlorine}
              className="px-2.5 py-1.5 rounded bg-[#0B6E8C] hover:bg-[#0c627a] text-white font-semibold text-[11px] shrink-0 transition-colors cursor-pointer"
            >
              {isEn ? 'Enable Chlorine Mode' : 'Aktifkan Mode Klorin (CHEMICAL)'}
            </button>
          )}
        </div>
      )}

      {feedbackMsg && (
        <div
          data-testid="wq-feedback-banner"
          className="rounded-lg border border-cyan-300/80 dark:border-cyan-800 bg-cyan-50/80 dark:bg-cyan-950/40 px-3 py-1.5 text-[11px] text-cyan-900 dark:text-cyan-200 flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{feedbackMsg}</span>
          </span>
          <button
            type="button"
            onClick={() => setFeedbackMsg(null)}
            className="text-[10px] underline hover:opacity-80 shrink-0"
          >
            {isEn ? 'Dismiss' : 'Tutup'}
          </button>
        </div>
      )}

      {/* Header bar: standard thresholds + CSV export */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-slate-600 dark:text-slate-300">
          <span className="flex items-center gap-1 font-semibold text-slate-800 dark:text-slate-100">
            <FlaskConical className="w-3.5 h-3.5 text-[#0B6E8C] dark:text-cyan-400" />
            <span>
              {isChemical
                ? isEn
                  ? `${report.chemicalName} Residual Audit`
                  : `Audit Sisa ${report.chemicalName}`
                : isAge
                  ? isEn
                    ? 'Water Age Analysis'
                    : 'Analisis Umur Air (Water Age)'
                  : report.qualityType === 'TRACE'
                    ? isEn
                      ? 'Source Tracing Analysis'
                      : 'Analisis Pelacakan Sumber (Trace)'
                    : isEn
                      ? 'Water Quality Configuration'
                      : 'Konfigurasi Kualitas Air'}
            </span>
          </span>
          {isChemical && (
            <div className="flex items-center gap-1.5 font-mono tabular-nums">
              <label className="flex items-center gap-1 text-[10.5px] text-slate-500 dark:text-slate-400">
                <span>{isEn ? 'Min:' : 'Min:'}</span>
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  data-testid="wq-min-threshold"
                  value={minResidual}
                  onChange={(e) => setMinResidual(e.target.value)}
                  className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </label>
              <label className="flex items-center gap-1 text-[10.5px] text-slate-500 dark:text-slate-400">
                <span>{isEn ? 'Max:' : 'Maks:'}</span>
                <input
                  type="number"
                  step="0.05"
                  min="0.1"
                  data-testid="wq-max-threshold"
                  value={maxResidual}
                  onChange={(e) => setMaxResidual(e.target.value)}
                  className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </label>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">mg/L</span>
            </div>
          )}
        </div>
        <button
          type="button"
          data-testid="wq-export-csv"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-sky-400 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{isEn ? 'Export CSV' : 'Ekspor CSV'}</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] font-mono tabular-nums">
        {isChemical ? (
          <>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5">
              <div className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                {isEn ? 'Node Compliance' : 'Kepatuhan Node'}
              </div>
              <div
                data-testid="wq-kpi-compliance"
                className={`text-sm font-bold ${
                  report.nodeCompliancePct >= 90
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : report.nodeCompliancePct >= 60
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-rose-700 dark:text-rose-400'
                }`}
              >
                {report.nodeCompliancePct.toFixed(1)}%
              </div>
              <div className="font-sans text-[9.5px] text-slate-500 dark:text-slate-400">
                {report.compliantCount}/{report.junctionCount}{' '}
                {isEn ? 'junctions' : 'simpul'} · {report.timestepCompliancePct.toFixed(0)}%{' '}
                {isEn ? 'steps' : 'jam'}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5">
              <div className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                {isEn ? 'Min Residual' : 'Klorin Min'}
              </div>
              <div
                data-testid="wq-kpi-min"
                className={`text-sm font-bold ${
                  report.globalMinMgL < report.settings.minResidualMgL
                    ? 'text-rose-700 dark:text-rose-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {report.globalMinMgL.toFixed(3)}
              </div>
              <div className="font-sans text-[9.5px] text-slate-500 dark:text-slate-400">mg/L</div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5">
              <div className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                {isEn ? 'Avg Residual' : 'Klorin Rata²'}
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {report.globalAvgMgL.toFixed(3)}
              </div>
              <div className="font-sans text-[9.5px] text-slate-500 dark:text-slate-400">mg/L</div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5">
              <div className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                {isEn ? 'Max Residual' : 'Klorin Maks'}
              </div>
              <div
                className={`text-sm font-bold ${
                  report.globalMaxMgL > report.settings.maxResidualMgL
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {report.globalMaxMgL.toFixed(3)}
              </div>
              <div className="font-sans text-[9.5px] text-slate-500 dark:text-slate-400">mg/L</div>
            </div>
          </>
        ) : (
          <>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5">
              <div className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                {isAge ? (isEn ? 'Max Water Age' : 'Umur Air Maks') : isEn ? 'Max Value' : 'Nilai Maks'}
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {report.globalMaxRaw.toFixed(2)}
              </div>
              <div className="font-sans text-[9.5px] text-slate-500 dark:text-slate-400">
                {isAge ? (isEn ? 'hours' : 'jam') : report.qualityType === 'TRACE' ? '%' : '-'}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5">
              <div className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                {isAge ? (isEn ? 'Avg Water Age' : 'Umur Air Rata²') : isEn ? 'Avg Value' : 'Nilai Rata²'}
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {report.globalAvgRaw.toFixed(2)}
              </div>
              <div className="font-sans text-[9.5px] text-slate-500 dark:text-slate-400">
                {isAge ? (isEn ? 'hours' : 'jam') : report.qualityType === 'TRACE' ? '%' : '-'}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5">
              <div className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                {isAge ? (isEn ? 'Stagnant (≥48h)' : 'Stagnan (≥48 jam)') : isEn ? 'Junctions' : 'Simpul'}
              </div>
              <div className={`text-sm font-bold ${isAge && report.maxAgeRiskCount > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-slate-900 dark:text-slate-100'}`}>
                {isAge ? report.maxAgeRiskCount : report.junctionCount}
              </div>
              <div className="font-sans text-[9.5px] text-slate-500 dark:text-slate-400">
                {isEn ? 'junctions' : 'simpul'}
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5">
              <div className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
                Kb / Kw
              </div>
              <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {report.reactions.defaultBulkCoeff} / {report.reactions.defaultWallCoeff}
              </div>
              <div className="font-sans text-[9.5px] text-slate-500 dark:text-slate-400">
                {isEn ? 'global coeff' : 'koef. global'}
              </div>
            </div>
          </>
        )}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-2.5 py-1.5">
          <div className="font-sans text-[10px] text-slate-500 dark:text-slate-400">
            {isEn ? 'Active Boosters' : 'Booster Aktif'}
          </div>
          <div
            data-testid="wq-kpi-boosters"
            className="text-sm font-bold text-[#0B6E8C] dark:text-cyan-400"
          >
            {report.boosters.length}
          </div>
          <div className="font-sans text-[9.5px] text-slate-500 dark:text-slate-400">
            [SOURCES] · {report.reactions.pipesWithCustomKb}/{report.reactions.totalPipes} Kb
          </div>
        </div>
      </div>

      {/* Reaction Report: Bulk vs Wall vs Tank (CHEMICAL mode) */}
      {isChemical && (
        <div
          data-testid="wq-reaction-breakdown"
          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 px-3 py-2 space-y-1.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              {isEn
                ? 'Reaction Report (Decay Mass Loss)'
                : 'Laporan Reaksi (Laju Peluruhan Massa)'}
            </span>
            <span className="font-mono tabular-nums text-[10.5px] text-slate-600 dark:text-slate-300">
              {isEn ? 'Total:' : 'Total:'}{' '}
              <strong className="text-slate-900 dark:text-slate-100">
                {reactionBreakdown.totalGDay.toFixed(2)} g/{isEn ? 'day' : 'hari'}
              </strong>
            </span>
          </div>
          <div className="h-2.5 w-full rounded-sm overflow-hidden bg-slate-200 dark:bg-slate-800 flex">
            {reactionBreakdown.bulkPct > 0 && (
              <div
                style={{ width: `${reactionBreakdown.bulkPct}%` }}
                className="h-full bg-[#0B6E8C] dark:bg-cyan-500 transition-[width]"
                title={`Bulk: ${reactionBreakdown.bulkPct.toFixed(1)}%`}
              />
            )}
            {reactionBreakdown.wallPct > 0 && (
              <div
                style={{ width: `${reactionBreakdown.wallPct}%` }}
                className="h-full bg-amber-500 dark:bg-amber-400 transition-[width]"
                title={`Wall: ${reactionBreakdown.wallPct.toFixed(1)}%`}
              />
            )}
            {reactionBreakdown.tankPct > 0 && (
              <div
                style={{ width: `${reactionBreakdown.tankPct}%` }}
                className="h-full bg-indigo-500 dark:bg-indigo-400 transition-[width]"
                title={`Tank: ${reactionBreakdown.tankPct.toFixed(1)}%`}
              />
            )}
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10.5px] font-mono tabular-nums text-slate-700 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-[#0B6E8C] dark:bg-cyan-500 shrink-0" />
              <span className="font-sans text-slate-500 dark:text-slate-400">Bulk:</span>
              <strong>{reactionBreakdown.bulkPct.toFixed(1)}%</strong>
              <span className="text-slate-500 dark:text-slate-400">
                ({reactionBreakdown.bulkGDay.toFixed(2)} g/d)
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-amber-500 dark:bg-amber-400 shrink-0" />
              <span className="font-sans text-slate-500 dark:text-slate-400">
                {isEn ? 'Wall:' : 'Dinding:'}
              </span>
              <strong>{reactionBreakdown.wallPct.toFixed(1)}%</strong>
              <span className="text-slate-500 dark:text-slate-400">
                ({reactionBreakdown.wallGDay.toFixed(2)} g/d)
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-[2px] bg-indigo-500 dark:bg-indigo-400 shrink-0" />
              <span className="font-sans text-slate-500 dark:text-slate-400">
                {isEn ? 'Tank:' : 'Tangki:'}
              </span>
              <strong>{reactionBreakdown.tankPct.toFixed(1)}%</strong>
              <span className="text-slate-500 dark:text-slate-400">
                ({reactionBreakdown.tankGDay.toFixed(2)} g/d)
              </span>
            </span>
          </div>
        </div>
      )}

      {/* Recommendations strip */}
      {isChemical && report.recommendations.length > 0 && (
        <div
          data-testid="wq-recommendations"
          className="rounded-lg border border-rose-200/90 dark:border-rose-900/70 bg-rose-50/60 dark:bg-rose-950/25 p-2.5 space-y-1.5"
        >
          <div className="text-[11px] font-semibold text-rose-800 dark:text-rose-200 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isEn
                ? 'Booster Chlorination Recommendations'
                : 'Rekomendasi Booster Klorinasi'}
            </span>
          </div>
          <div className="divide-y divide-rose-200/70 dark:divide-rose-900/60">
            {report.recommendations.map((rec) => (
              <div
                key={rec.nodeId}
                className="py-1.5 first:pt-0.5 last:pb-0 flex flex-wrap items-center justify-between gap-2 text-[11px]"
              >
                <div className="min-w-0 flex-1">
                  <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                    {rec.nodeId}
                  </span>{' '}
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    ({rec.zone})
                  </span>
                  <span className="mx-1.5 text-slate-400">·</span>
                  <span className="text-slate-700 dark:text-slate-300">
                    {isEn ? rec.reasonEn : rec.reasonId}
                  </span>
                </div>
                {onUpdateNetwork && (
                  <button
                    type="button"
                    data-testid={`wq-apply-rec-${rec.nodeId}`}
                    onClick={() =>
                      handleApplyRecommendation(
                        rec.nodeId,
                        rec.suggestedType,
                        rec.suggestedDoseMgL
                      )
                    }
                    className="px-2 py-0.5 rounded border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900 hover:bg-rose-100/70 dark:hover:bg-rose-900/40 text-rose-800 dark:text-rose-200 text-[10.5px] font-semibold shrink-0 cursor-pointer"
                  >
                    {isEn
                      ? `Apply ${rec.suggestedDoseMgL.toFixed(2)}`
                      : `Terapkan ${rec.suggestedDoseMgL.toFixed(2)} mg/L`}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Reaction Coefficients [REACTIONS] & Booster [SOURCES] Builder */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
        {/* Kb / Kw Reaction Controls */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              {isEn ? 'Reaction Coefficients [REACTIONS]' : 'Koefisien Reaksi Kb / Kw [REACTIONS]'}
            </span>
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              {report.reactions.pipesWithCustomKb} Kb · {report.reactions.pipesWithCustomKw} Kw
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[10.5px]">
            <label className="space-y-0.5">
              <span className="text-slate-500 dark:text-slate-400">
                {isEn ? 'Global Bulk Kb (1/day)' : 'Global Bulk Kb (1/hari)'}
              </span>
              <input
                type="number"
                step="0.05"
                data-testid="wq-input-kb"
                value={bulkCoeffInput}
                onChange={(e) => setBulkCoeffInput(e.target.value)}
                disabled={!onUpdateNetwork}
                className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-slate-500 dark:text-slate-400">Global Wall Kw</span>
              <input
                type="number"
                step="0.05"
                data-testid="wq-input-kw"
                value={wallCoeffInput}
                onChange={(e) => setWallCoeffInput(e.target.value)}
                disabled={!onUpdateNetwork}
                className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-slate-500 dark:text-slate-400">Order Bulk</span>
              <input
                type="number"
                step="1"
                value={bulkOrderInput}
                onChange={(e) => setBulkOrderInput(e.target.value)}
                disabled={!onUpdateNetwork}
                className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-slate-500 dark:text-slate-400">Order Wall</span>
              <input
                type="number"
                step="1"
                value={wallOrderInput}
                onChange={(e) => setWallOrderInput(e.target.value)}
                disabled={!onUpdateNetwork}
                className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
              />
            </label>
            <label className="space-y-0.5">
              <span className="text-slate-500 dark:text-slate-400">Order Tank</span>
              <input
                type="number"
                step="1"
                value={tankOrderInput}
                onChange={(e) => setTankOrderInput(e.target.value)}
                disabled={!onUpdateNetwork}
                className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
              />
            </label>
            {onUpdateNetwork && (
              <div className="flex items-end">
                <button
                  type="button"
                  data-testid="wq-apply-reactions-btn"
                  onClick={handleApplyReactions}
                  className="w-full px-2 py-1 rounded border border-[#0B6E8C] dark:border-cyan-500 text-[#0B6E8C] dark:text-cyan-300 hover:bg-cyan-50 dark:hover:bg-cyan-950/50 font-semibold text-[11px] transition-colors cursor-pointer"
                >
                  {isEn ? 'Save Kb/Kw' : 'Simpan Kb/Kw'}
                </button>
              </div>
            )}
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Typical drinking water decay: Kb = -0.5 to -1.0 /day, Kw = -0.1 to -0.5 m/day (negative = decay).'
              : 'Nilai tipikal air minum: Kb = -0,5 s.d. -1,0 /hari, Kw = -0,1 s.d. -0,5 m/hari (negatif = peluruhan).'}
          </p>
        </div>

        {/* Booster Klorin [SOURCES] Manager */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-semibold text-slate-800 dark:text-slate-100">
              {isEn ? 'Chlorine Boosters [SOURCES]' : 'Booster Klorin [SOURCES]'}
            </span>
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              {report.boosters.length} {isEn ? 'active' : 'aktif'}
            </span>
          </div>

          {onUpdateNetwork && (
            <div className="grid grid-cols-2 sm:grid-cols-12 gap-1.5 text-[10.5px]">
              <select
                data-testid="wq-booster-node"
                value={boosterNodeId}
                onChange={(e) => setBoosterNodeId(e.target.value)}
                className="sm:col-span-4 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
              >
                {activeNodeOptions.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.id} ({n.type === 'reservoir' ? 'R' : n.type === 'tank' ? 'T' : 'J'})
                  </option>
                ))}
              </select>
              <select
                data-testid="wq-booster-type"
                value={boosterType}
                onChange={(e) => setBoosterType(e.target.value as ChemicalSourceType)}
                className="sm:col-span-3 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
              >
                {SOURCE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.05"
                min="0"
                data-testid="wq-booster-strength"
                value={boosterStrength}
                onChange={(e) => setBoosterStrength(e.target.value)}
                placeholder="mg/L"
                className="sm:col-span-2 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                data-testid="wq-save-booster-btn"
                onClick={handleSaveBooster}
                className="sm:col-span-3 inline-flex items-center justify-center gap-1 px-2 py-1 rounded bg-[#0B6E8C] hover:bg-[#0c627a] text-white font-semibold text-[10.5px] transition-colors cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                <span>{isEn ? 'Save' : 'Simpan'}</span>
              </button>
              {patternIds.length > 0 && (
                <select
                  value={boosterPatternId}
                  onChange={(e) => setBoosterPatternId(e.target.value)}
                  className="col-span-2 sm:col-span-12 px-1.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-[10px] text-slate-700 dark:text-slate-300"
                >
                  <option value="">
                    {isEn ? 'Optional Pattern: Constant (None)' : 'Pola Opsional: Konstan (Tanpa Pola)'}
                  </option>
                  {patternIds.map((pid) => (
                    <option key={pid} value={pid}>
                      {pid}
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          {report.boosters.length === 0 ? (
            <p className="text-[10.5px] text-slate-500 dark:text-slate-400 italic py-1">
              {isEn
                ? 'No chlorine booster sources defined yet.'
                : 'Belum ada sumber atau booster klorin [SOURCES].'}
            </p>
          ) : (
            <div className="max-h-28 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-950/60">
              <table className="w-full text-[10.5px] font-mono tabular-nums">
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {report.boosters.map((b) => (
                    <tr key={b.nodeId} data-testid={`wq-booster-row-${b.nodeId}`}>
                      <td className="px-2 py-1 font-bold text-slate-900 dark:text-slate-100">
                        {onJumpToNode ? (
                          <button
                            type="button"
                            onClick={() => onJumpToNode(b.nodeId)}
                            className="text-[#0B6E8C] dark:text-cyan-400 underline hover:opacity-80"
                          >
                            {b.nodeId}
                          </button>
                        ) : (
                          b.nodeId
                        )}
                      </td>
                      <td className="px-2 py-1 text-slate-600 dark:text-slate-300">{b.sourceType}</td>
                      <td className="px-2 py-1 text-right text-slate-900 dark:text-slate-100">
                        {b.strength.toFixed(2)} {report.massUnits}
                      </td>
                      <td className="px-2 py-1 text-slate-500 dark:text-slate-400 truncate max-w-[70px]">
                        {b.patternId || '—'}
                      </td>
                      {onUpdateNetwork && (
                        <td className="px-1.5 py-1 text-right w-7">
                          <button
                            type="button"
                            data-testid={`wq-remove-booster-${b.nodeId}`}
                            aria-label={isEn ? `Remove ${b.nodeId}` : `Hapus ${b.nodeId}`}
                            onClick={() => handleRemoveBooster(b.nodeId)}
                            className="p-0.5 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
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
          )}
        </div>
      </div>

      {/* Per-Zone Summary (CHEMICAL mode) */}
      {isChemical && report.zoneBreakdown.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
            {isEn ? 'Compliance by Zone' : 'Ringkasan Kepatuhan per Zona'}
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-[11px] font-mono tabular-nums">
              <thead className="bg-slate-100/80 dark:bg-slate-900 text-slate-600 dark:text-slate-400 font-sans text-[10px]">
                <tr>
                  <th className="px-2.5 py-1.5 text-left font-semibold">{isEn ? 'Zone' : 'Zona'}</th>
                  <th className="px-2 py-1.5 text-right font-semibold">{isEn ? 'Nodes' : 'Node'}</th>
                  <th className="px-2 py-1.5 text-right font-semibold">{isEn ? 'Compliant' : 'Aman'}</th>
                  <th className="px-2 py-1.5 text-right font-semibold">{isEn ? 'Low' : 'Kurang'}</th>
                  <th className="px-2 py-1.5 text-right font-semibold">{isEn ? 'High' : 'Lebih'}</th>
                  <th className="px-2 py-1.5 text-right font-semibold">%</th>
                  <th className="px-2 py-1.5 text-right font-semibold">Min–Maks (mg/L)</th>
                  <th className="px-2.5 py-1.5 text-left font-semibold">{isEn ? 'Lowest' : 'Terendah'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200/80 dark:divide-slate-800 bg-white dark:bg-slate-950/50">
                {report.zoneBreakdown.map((z) => (
                  <tr key={z.zone}>
                    <td className="px-2.5 py-1 font-sans font-semibold text-slate-800 dark:text-slate-200">
                      {z.zone}
                    </td>
                    <td className="px-2 py-1 text-right">{z.junctionCount}</td>
                    <td className="px-2 py-1 text-right text-emerald-700 dark:text-emerald-400">
                      {z.compliantCount}
                    </td>
                    <td className="px-2 py-1 text-right text-rose-700 dark:text-rose-400">
                      {z.lowCount}
                    </td>
                    <td className="px-2 py-1 text-right text-amber-700 dark:text-amber-400">
                      {z.highCount}
                    </td>
                    <td className="px-2 py-1 text-right font-bold">
                      {z.compliancePct.toFixed(0)}%
                    </td>
                    <td className="px-2 py-1 text-right">
                      {z.minResidualMgL.toFixed(3)} – {z.maxResidualMgL.toFixed(3)}
                    </td>
                    <td className="px-2.5 py-1">
                      {z.worstNodeId || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Junction Audit Table */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
            {isEn
              ? `Junction Audit (${filteredJunctions.length}/${report.junctionCount})`
              : `Audit Kualitas per Simpul (${filteredJunctions.length}/${report.junctionCount})`}
          </div>
          {isChemical && (
            <div className="flex items-center gap-1 text-[10.5px]">
              {(
                [
                  { id: 'all', label: isEn ? 'All' : 'Semua', count: report.junctionCount },
                  { id: 'kurang', label: isEn ? 'Low' : 'Kurang', count: report.lowCount },
                  { id: 'lebih', label: isEn ? 'High' : 'Lebih', count: report.highCount },
                  { id: 'aman', label: isEn ? 'OK' : 'Aman', count: report.compliantCount },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`px-2 py-0.5 rounded border transition-colors cursor-pointer ${
                    statusFilter === f.id
                      ? 'border-[#0B6E8C] dark:border-cyan-400 bg-cyan-50 dark:bg-cyan-950/60 text-[#0B6E8C] dark:text-cyan-300 font-semibold'
                      : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {f.label} ({f.count})
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="overflow-x-auto max-h-56 overflow-y-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-[11px] font-mono tabular-nums">
            <thead className="sticky top-0 bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-400 font-sans text-[10px] border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-2.5 py-1.5 text-left font-semibold">{isEn ? 'Node' : 'Simpul'}</th>
                <th className="px-2 py-1.5 text-left font-semibold">{isEn ? 'Zone' : 'Zona'}</th>
                {isChemical ? (
                  <>
                    <th className="px-2 py-1.5 text-left font-semibold">Status</th>
                    <th className="px-2 py-1.5 text-right font-semibold">Min</th>
                    <th className="px-2 py-1.5 text-right font-semibold">{isEn ? 'Avg' : 'Rata²'}</th>
                    <th className="px-2 py-1.5 text-right font-semibold">{isEn ? 'Max' : 'Maks'}</th>
                    <th className="px-2 py-1.5 text-right font-semibold">{isEn ? 'Low/High' : 'Krg/Lbh'}</th>
                  </>
                ) : (
                  <>
                    <th className="px-2 py-1.5 text-right font-semibold">Min</th>
                    <th className="px-2 py-1.5 text-right font-semibold">{isEn ? 'Avg' : 'Rata²'}</th>
                    <th className="px-2 py-1.5 text-right font-semibold">{isEn ? 'Max' : 'Maks'}</th>
                    {isAge && (
                      <th className="px-2 py-1.5 text-left font-semibold">{isEn ? 'Risk' : 'Risiko'}</th>
                    )}
                  </>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70 bg-white dark:bg-slate-950/50">
              {filteredJunctions.length === 0 ? (
                <tr>
                  <td
                    colSpan={isChemical ? 7 : isAge ? 6 : 5}
                    className="px-3 py-4 text-center font-sans text-slate-500 dark:text-slate-400"
                  >
                    {isEn ? 'No matching junctions.' : 'Tidak ada simpul pada filter ini.'}
                  </td>
                </tr>
              ) : (
                filteredJunctions.map((j) => (
                  <tr key={j.nodeId} className="hover:bg-slate-50 dark:hover:bg-slate-900/50">
                    <td className="px-2.5 py-1 font-bold text-slate-900 dark:text-slate-100">
                      {onJumpToNode ? (
                        <button
                          type="button"
                          onClick={() => onJumpToNode(j.nodeId)}
                          className="text-[#0B6E8C] dark:text-cyan-400 underline hover:opacity-80"
                        >
                          {j.nodeId}
                        </button>
                      ) : (
                        j.nodeId
                      )}
                      {j.hasBooster && (
                        <span className="ml-1 text-[9.5px] font-sans text-cyan-700 dark:text-cyan-300">
                          [B]
                        </span>
                      )}
                    </td>
                    <td className="px-2 py-1 font-sans text-slate-600 dark:text-slate-400">
                      {j.zone}
                    </td>
                    {isChemical ? (
                      <>
                        <td className={`px-2 py-1 font-sans font-semibold ${statusTextClass(j.status)}`}>
                          {statusLabel(j.status)}
                        </td>
                        <td className={`px-2 py-1 text-right ${j.minMgL < report.settings.minResidualMgL ? 'text-rose-700 dark:text-rose-400 font-semibold' : ''}`}>
                          {j.minMgL.toFixed(3)}
                        </td>
                        <td className="px-2 py-1 text-right">{j.avgMgL.toFixed(3)}</td>
                        <td className={`px-2 py-1 text-right ${j.maxMgL > report.settings.maxResidualMgL ? 'text-amber-700 dark:text-amber-400 font-semibold' : ''}`}>
                          {j.maxMgL.toFixed(3)}
                        </td>
                        <td className="px-2 py-1 text-right text-slate-500 dark:text-slate-400">
                          {j.lowSteps}/{j.highSteps}
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="px-2 py-1 text-right">{j.minRaw.toFixed(2)}</td>
                        <td className="px-2 py-1 text-right">{j.avgRaw.toFixed(2)}</td>
                        <td className="px-2 py-1 text-right">{j.maxRaw.toFixed(2)}</td>
                        {isAge && (
                          <td
                            className={`px-2 py-1 font-sans font-semibold ${
                              j.ageRisk === 'stagnan'
                                ? 'text-rose-700 dark:text-rose-400'
                                : j.ageRisk === 'perhatian'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-emerald-700 dark:text-emerald-400'
                            }`}
                          >
                            {j.ageRisk === 'stagnan'
                              ? isEn ? 'Stagnant' : 'Stagnan'
                              : j.ageRisk === 'perhatian'
                                ? isEn ? 'Watch' : 'Perhatian'
                                : isEn ? 'Fresh' : 'Segar'}
                          </td>
                        )}
                      </>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tank Quality & Mixing Summary */}
      {report.tanks.length > 0 && (
        <div className="space-y-1">
          <div className="text-[11px] font-semibold text-slate-800 dark:text-slate-200">
            {isEn ? 'Tanks — Mixing & Quality [MIXING]' : 'Tangki — Model Pencampuran & Kualitas [MIXING]'}
          </div>
          <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
            <table className="w-full text-[11px] font-mono tabular-nums">
              <thead className="bg-slate-100/80 dark:bg-slate-900 text-slate-600 dark:text-slate-400 font-sans text-[10px]">
                <tr>
                  <th className="px-2.5 py-1 text-left font-semibold">{isEn ? 'Tank' : 'Tangki'}</th>
                  <th className="px-2 py-1 text-left font-semibold">{isEn ? 'Mixing' : 'Model'}</th>
                  <th className="px-2 py-1 text-right font-semibold">Kb</th>
                  <th className="px-2 py-1 text-right font-semibold">
                    {isChemical ? 'Min–Maks (mg/L)' : isAge ? 'Min–Maks (jam)' : 'Min–Maks'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 bg-white dark:bg-slate-950/50">
                {report.tanks.map((t) => (
                  <tr key={t.nodeId}>
                    <td className="px-2.5 py-1 font-bold text-slate-900 dark:text-slate-100">
                      {t.nodeId}
                    </td>
                    <td className="px-2 py-1 text-slate-600 dark:text-slate-300">
                      {t.mixingModel}
                      {t.mixingModel === '2COMP' && t.mixingFraction !== null
                        ? ` (${t.mixingFraction})`
                        : ''}
                    </td>
                    <td className="px-2 py-1 text-right">
                      {t.tankKBulk !== null ? t.tankKBulk : report.reactions.defaultBulkCoeff}
                    </td>
                    <td className="px-2 py-1 text-right">
                      {isChemical
                        ? `${t.minMgL.toFixed(3)} – ${t.maxMgL.toFixed(3)}`
                        : `${t.minRaw.toFixed(2)} – ${t.maxRaw.toFixed(2)}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Auto-Flushing Planner & Blow-Off Schedule */}
      <AutoFlushingPlannerSection
        network={network}
        simResult={simResult}
        lang={lang}
        onUpdateNetwork={onUpdateNetwork}
        onJumpToNode={onJumpToNode}
      />
    </div>
  );
};
