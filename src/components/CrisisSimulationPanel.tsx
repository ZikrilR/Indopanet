import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Flame,
  Loader2,
  Play,
  Save,
  ShieldAlert,
  Wrench,
  ZapOff,
} from 'lucide-react';
import { HydraulicNetwork, SimulationResult } from '../engine/types';
import {
  CrisisMitigationAction,
  CrisisMitigationTestResult,
  CrisisSimulationReport,
  parseCrisisIntent,
  runCrisisScenarioAsync,
  testCrisisMitigationAsync,
} from '../engine/crisisEngine';
import { runSandboxSimulationAsync } from '../engine/solver';

export interface CrisisSimulationPanelProps {
  lang: 'id' | 'en';
  network: HydraulicNetwork;
  simResult: SimulationResult | null;
  timestepIndex: number;
  lastReport?: CrisisSimulationReport | null;
  onReportChange?: (report: CrisisSimulationReport | null) => void;
  onSelectAsset: (kind: 'node' | 'link', id: string) => void;
  onHighlightCrisis?: (payload: {
    targetLinkId: string;
    isolatedNodeIds: string[];
    isolatedLinkIds: string[];
  } | null) => void;
  onSaveCrisisScenario?: (report: CrisisSimulationReport) => void;
}

export const CrisisSimulationPanel: React.FC<CrisisSimulationPanelProps> = ({
  lang,
  network,
  simResult,
  timestepIndex,
  lastReport = null,
  onReportChange,
  onSelectAsset,
  onHighlightCrisis,
  onSaveCrisisScenario,
}) => {
  const isEn = lang === 'en';
  const [prompt, setPrompt] = useState(
    isEn
      ? 'Simulate main pipe break during peak hour'
      : 'Simulasikan pipa utama pecah saat jam puncak'
  );
  const [localReport, setLocalReport] = useState<CrisisSimulationReport | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [mitTestResults, setMitTestResults] = useState<Record<string, CrisisMitigationTestResult>>({});
  const [testingActionId, setTestingActionId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const report = lastReport ?? localReport;

  const setReport = (next: CrisisSimulationReport | null) => {
    setLocalReport(next);
    onReportChange?.(next);
  };

  const handleRunCrisis = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? prompt).trim();
    if (!text || isRunning) return;
    if (overridePrompt) setPrompt(overridePrompt);
    setIsRunning(true);
    setErrorMsg(null);
    setMitTestResults({});
    try {
      const spec = parseCrisisIntent(text, network, simResult, timestepIndex);
      const res = await runCrisisScenarioAsync(network, spec, simResult, (variant) =>
        runSandboxSimulationAsync(variant)
      );
      setReport(res);
      if (onHighlightCrisis) {
        onHighlightCrisis({
          targetLinkId: res.spec.targetLinkId ?? '',
          isolatedNodeIds:
            res.impact.isolatedNodeIds.length > 0
              ? res.impact.isolatedNodeIds
              : res.impact.negativePressureNodes,
          isolatedLinkIds: res.impact.isolatedLinkIds,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(
        isEn
          ? `Crisis simulation failed: ${msg}`
          : `Simulasi krisis gagal dijalankan: ${msg}`
      );
    } finally {
      setIsRunning(false);
    }
  };

  const handleTestMitigation = async (action: CrisisMitigationAction) => {
    if (!report || testingActionId) return;
    setTestingActionId(action.id);
    setErrorMsg(null);
    try {
      const tested = await testCrisisMitigationAsync(report, action, (variant) =>
        runSandboxSimulationAsync(variant)
      );
      setMitTestResults((prev) => ({ ...prev, [action.id]: tested }));
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMsg(
        isEn
          ? `Mitigation test failed: ${msg}`
          : `Uji mitigasi gagal dijalankan: ${msg}`
      );
    } finally {
      setTestingActionId(null);
    }
  };

  const presets = [
    {
      id: 'break',
      Icon: ShieldAlert,
      label: isEn ? 'Main Break (Peak)' : 'Pipa Pecah (Puncak)',
      query: isEn
        ? 'Simulate main pipe break during peak hour'
        : 'Simulasikan pipa utama pecah saat jam puncak',
    },
    {
      id: 'pump',
      Icon: ZapOff,
      label: isEn ? 'Pump Outage' : 'Pemadaman Pompa',
      query: isEn ? 'Simulate emergency pump outage' : 'Simulasikan pemadaman pompa darurat',
    },
    {
      id: 'fire',
      Icon: Flame,
      label: isEn ? 'Fire Flow 20 l/s' : 'Fire Flow 20 l/s',
      query: isEn
        ? 'Test fire flow 20 l/s at critical junction'
        : 'Uji fire flow 20 l/s di junction kritis',
    },
  ];

  const sev = report?.impact.severity;
  const sevBadgeClass =
    sev === 'kritis'
      ? 'bg-rose-600 text-white'
      : sev === 'waspada'
        ? 'bg-amber-500 text-white'
        : 'bg-emerald-600 text-white';

  return (
    <div data-testid="crisis-simulation-panel" className="space-y-2.5 text-[11px]">
      {/* Prompt & Quick Presets */}
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex-1 min-w-[260px] flex items-center gap-1.5">
          <input
            type="text"
            data-testid="crisis-prompt-input"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleRunCrisis();
            }}
            placeholder={
              isEn
                ? 'e.g., Pipe P-01 burst during peak hour, or fire flow 20 l/s at J-04'
                : 'Misal: Pipa P-01 pecah saat jam puncak, atau uji fire flow 20 l/s di J-04'
            }
            className="flex-1 px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-sans text-[11.5px]"
          />
          <button
            type="button"
            data-testid="crisis-run-btn"
            disabled={isRunning || Object.keys(network.nodes).length === 0}
            onClick={() => void handleRunCrisis()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-semibold disabled:opacity-50 whitespace-nowrap"
          >
            {isRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isEn ? 'Run Sandbox' : 'Uji Sandbox'}</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {presets.map(({ id, Icon, label, query }) => (
            <button
              key={id}
              type="button"
              data-testid={`crisis-preset-${id}`}
              disabled={isRunning || Object.keys(network.nodes).length === 0}
              onClick={() => void handleRunCrisis(query)}
              className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:border-rose-400 text-slate-700 dark:text-slate-200 font-medium disabled:opacity-45"
            >
              <Icon className="w-3 h-3 text-rose-500" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div
          role="alert"
          data-testid="crisis-error-banner"
          className="rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 px-3 py-2 text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-[10px] font-semibold underline shrink-0"
          >
            {isEn ? 'Dismiss' : 'Tutup'}
          </button>
        </div>
      )}

      {/* Empty State */}
      {!report && !isRunning && (
        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/50 p-3 text-slate-600 dark:text-slate-300">
          {isEn
            ? 'Runs isolated EPANET 2.2 WASM crisis simulations (main break, pump outage, fire flow) without modifying your main project. Enter a command above or click a preset.'
            : 'Menjalankan simulasi darurat EPANET 2.2 WASM di sandbox terisolasi (pipa pecah, pemadaman pompa, uji fire flow) tanpa mengubah proyek utama. Ketik perintah di atas atau pilih skenario cepat.'}
        </div>
      )}

      {/* Results View */}
      {report && (
        <div data-testid="crisis-results-container" className="space-y-2.5">
          {/* KPI Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/80">
            <div className="flex flex-wrap items-center gap-2">
              <span
                data-testid="crisis-severity-badge"
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wide ${sevBadgeClass}`}
              >
                {sev === 'kritis'
                  ? isEn
                    ? 'CRITICAL'
                    : 'KRITIS'
                  : sev === 'waspada'
                    ? isEn
                      ? 'WARNING'
                      : 'WASPADA'
                    : isEn
                      ? 'SAFE'
                      : 'AMAN'}
              </span>
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {isEn ? report.spec.titleEn : report.spec.titleId}
              </span>
              <span className="text-[10.5px] font-mono text-slate-500">
                ({report.impact.worstTimestepLabel})
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {onSaveCrisisScenario && (
                <button
                  type="button"
                  data-testid="crisis-save-scenario-btn"
                  onClick={() => onSaveCrisisScenario(report)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-sky-300 dark:border-sky-800 bg-white dark:bg-slate-800 text-sky-700 dark:text-cyan-300 hover:bg-slate-100/80 font-semibold"
                >
                  <Save className="w-3 h-3" />
                  <span>{isEn ? 'Save Scenario' : 'Simpan Skenario'}</span>
                </button>
              )}
              {onHighlightCrisis && (
                <button
                  type="button"
                  onClick={() => onHighlightCrisis(null)}
                  className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100"
                >
                  {isEn ? 'Clear Highlight' : 'Hapus Sorotan'}
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-[10px] text-slate-500">
                {report.impact.isolatedNodeIds.length > 0
                  ? isEn
                    ? 'Min P (Connected)'
                    : 'P Min (Terhubung)'
                  : isEn
                    ? 'Min Pressure'
                    : 'Tekanan Min'}
              </div>
              <div className="font-mono font-bold tabular-nums text-[12.5px] text-slate-900 dark:text-white">
                {report.impact.crisisMinPressure !== null
                  ? `${report.impact.crisisMinPressure} m`
                  : isEn
                    ? 'Disconnected'
                    : 'Terputus'}
              </div>
              {report.impact.pressureDropM !== null && (
                <div className={`text-[10px] font-mono ${report.impact.pressureDropM > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                  {report.impact.pressureDropM > 0 ? `−${report.impact.pressureDropM}` : `+${Math.abs(report.impact.pressureDropM)}`} m
                </div>
              )}
            </div>
            <div className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-[10px] text-slate-500">{isEn ? 'Negative Nodes' : 'Node Negatif'}</div>
              <div className={`font-mono font-bold tabular-nums text-[12.5px] ${report.impact.negativePressureNodes.length > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                {report.impact.negativePressureNodes.length}
              </div>
              <div className="text-[10px] text-slate-500">
                &lt;{report.impact.lowPressureThresholdM}m: {report.impact.lowPressureNodes.length}
              </div>
            </div>
            <div className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-[10px] text-slate-500">{isEn ? 'Isolated Area' : 'Node Terisolasi'}</div>
              <div className={`font-mono font-bold tabular-nums text-[12.5px] ${report.impact.isolatedNodeIds.length > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                {report.impact.isolatedNodeIds.length}
              </div>
              <div className="text-[10px] text-slate-500">
                {isEn ? 'Links' : 'Pipa'}: {report.impact.isolatedLinkIds.length}
              </div>
            </div>
            <div className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-[10px] text-slate-500">{isEn ? 'Affected SR' : 'SR Terdampak'}</div>
              <div className="font-mono font-bold tabular-nums text-[12.5px] text-slate-900 dark:text-white">
                {report.impact.affectedCustomerIds.length}
              </div>
              <div className="text-[10px] text-slate-500 font-mono">
                {report.impact.unservedDemand.toFixed(2)} {network.options.flowUnits}
              </div>
            </div>
            <div className="p-2 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
              <div className="text-[10px] text-slate-500">{isEn ? 'Max Velocity' : 'Kecepatan Maks'}</div>
              <div className="font-mono font-bold tabular-nums text-[12.5px] text-slate-900 dark:text-white">
                {report.impact.maxVelocity.toFixed(2)} m/s
              </div>
              <div className="text-[10px] text-slate-500 font-mono truncate">
                {report.impact.maxVelocityLinkId || '—'}
              </div>
            </div>
          </div>

          {report.impact.error && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-rose-300 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-200">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>{report.impact.error}</span>
            </div>
          )}

          {/* Two-column Mitigation & Field Checklist */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
            <div
              data-testid="crisis-mitigation-steps"
              className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-2.5 space-y-1.5 max-h-40 overflow-y-auto"
            >
              <div className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-sky-600" />
                <span>{isEn ? 'Engineering Mitigation Checklist' : 'Urutan Mitigasi Lapangan'}</span>
              </div>
              {report.mitigation.operatorSteps.map((step) => (
                <div key={step.order} className="flex items-start gap-2 pt-1 border-t border-slate-100 dark:border-slate-800/70 first:border-t-0">
                  <span className="w-4 h-4 rounded-full bg-sky-100 dark:bg-sky-900/60 text-sky-700 dark:text-cyan-300 font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    {step.order}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="font-semibold text-slate-800 dark:text-slate-100">
                      {isEn ? step.titleEn : step.titleId}
                    </div>
                    <div className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-snug">
                      {isEn ? step.detailEn : step.detailId}
                    </div>
                    {step.assetIds.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {step.assetIds.slice(0, 5).map((aid) => (
                          <button
                            key={aid}
                            type="button"
                            onClick={() => onSelectAsset(network.links[aid] ? 'link' : 'node', aid)}
                            className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/70 font-mono text-[10px] text-sky-700 dark:text-cyan-300"
                          >
                            {aid}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <div className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 p-2.5 space-y-2 max-h-40 overflow-y-auto">
              <div className="font-semibold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>{isEn ? 'Sandbox Mitigation Options & Impact' : 'Uji Bypass & Aset Terdampak'}</span>
              </div>

              {report.mitigation.bypassActions.length > 0 && (
                <div className="space-y-1">
                  {report.mitigation.bypassActions.map((act) => {
                    const tested = mitTestResults[act.id];
                    return (
                      <div
                        key={act.id}
                        className="flex items-center justify-between gap-2 p-1.5 rounded border border-emerald-200 dark:border-emerald-900 bg-emerald-50/60 dark:bg-emerald-950/30"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-emerald-900 dark:text-emerald-200 truncate">
                            {isEn ? act.labelEn : act.labelId}
                          </div>
                          {tested && (
                            <div className="text-[10px] font-mono text-emerald-700 dark:text-emerald-300">
                              {tested.afterMinPressure !== null
                                ? `Pmin: ${tested.beforeMinPressure ?? '—'} → ${tested.afterMinPressure} m`
                                : tested.error}
                              {tested.recoveryDeltaM !== null && tested.recoveryDeltaM > 0
                                ? ` (+${tested.recoveryDeltaM} m)`
                                : ''}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={testingActionId === act.id}
                          onClick={() => void handleTestMitigation(act)}
                          className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[10.5px] font-semibold shrink-0 disabled:opacity-50"
                        >
                          {testingActionId === act.id
                            ? '...'
                            : isEn
                              ? 'Test'
                              : 'Uji'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="space-y-1">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500">
                  {isEn ? 'Critical Nodes (click to focus)' : 'Titik Kritis (klik untuk fokus)'}
                </div>
                <div className="flex flex-wrap gap-1">
                  {[
                    ...report.impact.negativePressureNodes,
                    ...report.impact.isolatedNodeIds,
                    ...report.impact.lowPressureNodes,
                  ]
                    .filter((v, i, a) => a.indexOf(v) === i)
                    .slice(0, 12)
                    .map((nid) => (
                      <button
                        key={nid}
                        type="button"
                        onClick={() => onSelectAsset('node', nid)}
                        className={`px-1.5 py-0.5 rounded border font-mono text-[10px] ${
                          report.impact.negativePressureNodes.includes(nid) ||
                          report.impact.isolatedNodeIds.includes(nid)
                            ? 'border-rose-300 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-200'
                            : 'border-amber-300 bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-200'
                        }`}
                      >
                        {nid}
                      </button>
                    ))}
                  {report.impact.negativePressureNodes.length === 0 &&
                    report.impact.isolatedNodeIds.length === 0 &&
                    report.impact.lowPressureNodes.length === 0 && (
                      <span className="text-[10.5px] text-emerald-600 dark:text-emerald-400">
                        {isEn
                          ? 'No critical low/negative/isolated nodes detected.'
                          : 'Tidak ada node kritis negatif, rendah, atau terisolasi.'}
                      </span>
                    )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
