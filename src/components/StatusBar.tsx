import React from 'react';
import { AlertTriangle, CheckCircle2, Circle, Compass, Droplets, GitBranch, Plus } from 'lucide-react';
import {
  DemandScenarioItem,
  ElevationUnit,
  HydraulicNetwork,
  ScenarioRecord,
  SimulationOptions,
  SimulationResult,
} from '../engine/types';
import { getActiveDemandScenarioLabel } from '../engine/demandScenarios';
import { getUnitConversion } from '../engine/units';
import { getUtmZoneInfo } from '../engine/utmProjection';

export interface StatusBarProps {
  lang: 'id' | 'en';
  options: SimulationOptions;
  demandScenarios?: DemandScenarioItem[];
  coordinateBounds?: HydraulicNetwork['coordinateBounds'];
  simResult: SimulationResult | null;
  scenariosEnabled: boolean;
  scenarios: ScenarioRecord[];
  activeScenarioId: string | null;
  onToggleScenarios: () => void;
  onSelectScenario: (id: string | null) => void;
  onCreateScenario: () => void;
  onOpenSimSettings: () => void;
  onOpenDemandsModal?: () => void;
  onOpenSimReport?: () => void;
  onOpenProjection?: () => void;
  onOpenBottomComparison: () => void;
  onOpenAbout: () => void;
  displayLengthUnit?: ElevationUnit;
  onToggleDisplayLengthUnit?: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  lang,
  options,
  demandScenarios,
  coordinateBounds,
  simResult,
  scenariosEnabled,
  scenarios,
  activeScenarioId,
  onToggleScenarios,
  onSelectScenario,
  onCreateScenario,
  onOpenSimSettings,
  onOpenDemandsModal,
  onOpenSimReport,
  onOpenProjection,
  onOpenBottomComparison,
  onOpenAbout,
  displayLengthUnit,
  onToggleDisplayLengthUnit,
}) => {
  const conv = getUnitConversion(options.flowUnits, options.specificGravity);
  const activeLenUnit: ElevationUnit = displayLengthUnit ?? (conv.isSI ? 'm' : 'ft');
  const demandLabel = getActiveDemandScenarioLabel({ options, demandScenarios }, lang);
  const engineLabel = 'EPANET 2.2 WASM';
  const prefZone = coordinateBounds?.preferredUtmZone;
  const zoneInfo = prefZone && prefZone !== 'auto' ? getUtmZoneInfo(prefZone) : null;
  const crsLabel =
    coordinateBounds?.displayCrs === 'UTM'
      ? zoneInfo
        ? `UTM ${zoneInfo.id} · EPSG:${zoneInfo.epsg}`
        : 'UTM (Auto)'
      : zoneInfo
        ? `WGS84 · UTM ${zoneInfo.id}`
        : 'WGS84 (EPSG:4326)';

  return (
    <footer
      aria-label={lang === 'id' ? 'Status Simulasi dan Skenario' : 'Simulation & Scenario Status'}
      className="h-7 shrink-0 w-full max-w-full bg-[#EEF3F8] dark:bg-[#08101C] border-t border-slate-200/95 dark:border-slate-800/95 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 select-none z-[610] overflow-x-auto overflow-y-hidden"
    >
      <div className="flex items-center h-full shrink-0">
        {/* Enable Scenarios Button */}
        <button
          type="button"
          onClick={onToggleScenarios}
          className={`h-full px-2 sm:px-3 flex items-center gap-1.5 font-medium border-r border-slate-200/90 dark:border-slate-800/90 transition-colors duration-150 whitespace-nowrap ${
            scenariosEnabled
              ? 'bg-[#0E7490] dark:bg-cyan-500 text-white dark:text-slate-950 hover:bg-[#0B5E75] dark:hover:bg-cyan-400'
              : 'bg-white dark:bg-[#0D1422] text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/80'
          }`}
        >
          <GitBranch className={`w-3.5 h-3.5 shrink-0 ${scenariosEnabled ? '' : 'text-[#0E7490] dark:text-cyan-400'}`} />
          <span className="sm:hidden">{lang === 'id' ? 'Skenario' : 'Scenarios'}</span>
          <span className="hidden sm:inline">
            {scenariosEnabled
              ? lang === 'id'
                ? 'Skenario Aktif'
                : 'Scenarios on'
              : lang === 'id'
                ? 'Aktifkan skenario'
                : 'Enable scenarios'}
          </span>
        </button>

        {scenariosEnabled && (
          <div className="flex items-center gap-1 px-1.5 sm:px-2 border-r border-slate-200/90 dark:border-slate-800/90 h-full bg-white dark:bg-[#0D131F]">
            <select
              aria-label={lang === 'id' ? 'Pilih cabang skenario' : 'Select scenario branch'}
              value={activeScenarioId ?? 'main'}
              onChange={(e) =>
                onSelectScenario(e.target.value === 'main' ? null : e.target.value)
              }
              className="max-w-[92px] sm:max-w-none text-[11px] font-medium bg-transparent text-slate-900 dark:text-cyan-200 focus:outline-none cursor-pointer truncate"
            >
              <option value="main">{lang === 'id' ? 'Utama (Base)' : 'Main (Base)'}</option>
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} (×{s.demandMultiplier})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onCreateScenario}
              title={lang === 'id' ? 'Buat cabang skenario baru' : 'Create scenario branch'}
              aria-label={lang === 'id' ? 'Buat cabang skenario baru' : 'Create scenario branch'}
              className="p-0.5 text-[#0E7490] dark:text-cyan-400 hover:bg-slate-100 dark:hover:bg-slate-800 rounded"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenBottomComparison}
              className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-medium text-[#0E7490] dark:text-cyan-400 hover:underline whitespace-nowrap"
            >
              {lang === 'id' ? 'Bandingkan' : 'Compare'} ({scenarios.length})
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onOpenSimSettings}
          title={lang === 'id' ? 'Pengaturan Unit Aliran & Tekanan' : 'Flow & Pressure Unit Settings'}
          className="px-2 sm:px-3 h-full border-r border-slate-200/90 dark:border-slate-800/90 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors duration-150 whitespace-nowrap font-mono tabular-nums"
        >
          {options.flowUnits}
          <span className="hidden sm:inline"> · {conv.pressureLabel}</span>
        </button>

        {onToggleDisplayLengthUnit && (
          <button
            type="button"
            data-testid="statusbar-unit-toggle"
            onClick={onToggleDisplayLengthUnit}
            title={
              lang === 'en'
                ? 'Click to toggle display length/elevation unit (m ↔ ft, 1 m = 3.28084 ft)'
                : 'Klik untuk ganti satuan elevasi & panjang (m ↔ ft, 1 m = 3.28084 ft)'
            }
            className="px-2 sm:px-2.5 h-full border-r border-slate-200/90 dark:border-slate-800/90 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors duration-150 whitespace-nowrap font-mono font-semibold text-[#0E7490] dark:text-cyan-400"
          >
            {activeLenUnit === 'ft' ? 'ft (US)' : 'm (SI)'}
          </button>
        )}

        <button
          type="button"
          onClick={onOpenSimSettings}
          className="hidden lg:flex items-center px-3 h-full border-r border-slate-200/90 dark:border-slate-800/90 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors duration-150 whitespace-nowrap font-mono"
        >
          {lang === 'id' ? 'Kehilangan Tekan' : 'Headloss'}: {options.headlossFormula}
        </button>

        <button
          type="button"
          data-testid="statusbar-demand-scenario-btn"
          onClick={onOpenDemandsModal ?? onOpenSimSettings}
          title={
            lang === 'id'
              ? 'Skenario Kebutuhan Air (Kebutuhan dasar / Semua kebutuhan / Kustom)'
              : 'Demand Scenarios (Base demands / All demands / Custom)'
          }
          className="flex items-center gap-1.5 px-2 sm:px-3 h-full border-r border-slate-200/90 dark:border-slate-800/90 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors duration-150 whitespace-nowrap font-medium text-slate-700 dark:text-slate-200"
        >
          <Droplets className="w-3 h-3 text-[#0E7490] dark:text-cyan-400 shrink-0" />
          <span>{demandLabel}</span>
          {Math.abs((options.demandMultiplier ?? 1) - 1) > 1e-6 && (
            <span className="font-mono tabular-nums text-[#0E7490] dark:text-cyan-400">
              ×{options.demandMultiplier}
            </span>
          )}
        </button>

        {onOpenProjection && (
          <button
            type="button"
            onClick={onOpenProjection}
            title={lang === 'id' ? 'Atur Proyeksi & Zona UTM Wilayah' : 'Configure Regional UTM Zone'}
            className="hidden lg:flex items-center gap-1.5 px-2.5 h-full border-r border-slate-200/90 dark:border-slate-800/90 hover:bg-slate-200/60 dark:hover:bg-slate-800/70 transition-colors duration-150 text-slate-700 dark:text-slate-200 whitespace-nowrap font-mono"
          >
            <Compass className="w-3 h-3 text-[#0E7490] dark:text-cyan-400 shrink-0" />
            <span>{crsLabel}</span>
          </button>
        )}

        <div className="px-2 sm:px-3 flex items-center gap-1.5 whitespace-nowrap">
          {simResult ? (
            simResult.hasErrors && simResult.timesteps.length === 0 ? (
              <button
                type="button"
                onClick={onOpenSimReport}
                className="flex items-center gap-1.5 text-rose-700 dark:text-rose-400 font-medium hover:underline"
                title={lang === 'id' ? 'Buka laporan error .rpt EPANET' : 'Open EPANET .rpt error report'}
              >
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                <span className="sm:hidden">{lang === 'id' ? 'Gagal' : 'Error'}</span>
                <span className="hidden sm:inline">
                  {lang === 'id'
                    ? `Simulasi gagal · ${engineLabel} (Lihat .rpt)`
                    : `Simulation failed · ${engineLabel} (View .rpt)`}
                </span>
              </button>
            ) : (
              <>
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-emerald-700 dark:text-emerald-400 font-medium lg:hidden font-mono tabular-nums">
                  {lang === 'id' ? 'Selesai' : 'OK'}
                  <span className="hidden sm:inline"> ({simResult.computeTimeMs} ms)</span>
                </span>
                <span className="hidden lg:inline text-emerald-700 dark:text-emerald-400 font-medium font-mono tabular-nums">
                  {lang === 'id'
                    ? `Simulasi berhasil · ${engineLabel} (${simResult.computeTimeMs} ms)`
                    : `Simulation succeeded · ${engineLabel} (${simResult.computeTimeMs} ms)`}
                </span>
              </>
            )
          ) : (
            <>
              <Circle className="w-2.5 h-2.5 text-slate-400 shrink-0" />
              <span className="text-slate-500 dark:text-slate-400">{lang === 'id' ? 'Siap dijalankan' : 'Ready'}</span>
            </>
          )}
        </div>
      </div>

      {/* Right Copyright Notice */}
      <button
        type="button"
        onClick={onOpenAbout}
        className="hidden lg:flex items-center px-3 h-full text-[11px] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 border-l border-slate-200/90 dark:border-slate-800/90 transition-colors duration-150 whitespace-nowrap shrink-0"
      >
        Copyright © ZeecDev · MIT
      </button>
    </footer>
  );
};
