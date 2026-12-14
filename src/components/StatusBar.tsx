import React from 'react';
import { CheckCircle2, Circle, Compass, GitBranch, Plus } from 'lucide-react';
import {
  HydraulicNetwork,
  ScenarioRecord,
  SimulationOptions,
  SimulationResult,
} from '../engine/types';
import { getUnitConversion } from '../engine/units';
import { getUtmZoneInfo } from '../engine/utmProjection';

export interface StatusBarProps {
  lang: 'id' | 'en';
  options: SimulationOptions;
  coordinateBounds?: HydraulicNetwork['coordinateBounds'];
  simResult: SimulationResult | null;
  scenariosEnabled: boolean;
  scenarios: ScenarioRecord[];
  activeScenarioId: string | null;
  onToggleScenarios: () => void;
  onSelectScenario: (id: string | null) => void;
  onCreateScenario: () => void;
  onOpenSimSettings: () => void;
  onOpenProjection?: () => void;
  onOpenBottomComparison: () => void;
  onOpenAbout: () => void;
}

export const StatusBar: React.FC<StatusBarProps> = ({
  lang,
  options,
  coordinateBounds,
  simResult,
  scenariosEnabled,
  scenarios,
  activeScenarioId,
  onToggleScenarios,
  onSelectScenario,
  onCreateScenario,
  onOpenSimSettings,
  onOpenProjection,
  onOpenBottomComparison,
  onOpenAbout,
}) => {
  const conv = getUnitConversion(options.flowUnits, options.specificGravity);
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
      className="h-7 shrink-0 bg-sky-50/95 dark:bg-slate-950 border-t border-sky-200/80 dark:border-sky-900/60 flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 select-none z-[610] overflow-x-auto"
    >
      <div className="flex items-center h-full shrink-0">
        {/* Enable Scenarios Button */}
        <button
          type="button"
          onClick={onToggleScenarios}
          className={`h-full px-2 sm:px-3 flex items-center gap-1.5 font-medium border-r border-sky-200/80 dark:border-sky-900/60 transition-colors whitespace-nowrap ${
            scenariosEnabled
              ? 'bg-sky-600 text-white hover:bg-sky-700'
              : 'bg-sky-100/90 dark:bg-sky-950/60 text-sky-800 dark:text-cyan-300 hover:bg-sky-200/80 dark:hover:bg-sky-900/60'
          }`}
        >
          <GitBranch className="w-3.5 h-3.5 shrink-0" />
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
          <div className="flex items-center gap-1 px-1.5 sm:px-2 border-r border-sky-200/80 dark:border-sky-900/60 h-full bg-cyan-50/80 dark:bg-sky-950/30">
            <select
              aria-label={lang === 'id' ? 'Pilih cabang skenario' : 'Select scenario branch'}
              value={activeScenarioId ?? 'main'}
              onChange={(e) =>
                onSelectScenario(e.target.value === 'main' ? null : e.target.value)
              }
              className="max-w-[92px] sm:max-w-none text-[11px] font-medium bg-transparent text-sky-900 dark:text-cyan-200 focus:outline-none cursor-pointer truncate"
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
              className="p-0.5 text-sky-700 dark:text-cyan-300 hover:bg-sky-200/70 dark:hover:bg-sky-900 rounded"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenBottomComparison}
              className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-medium text-sky-700 dark:text-cyan-300 hover:underline whitespace-nowrap"
            >
              {lang === 'id' ? 'Bandingkan' : 'Compare'} ({scenarios.length})
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={onOpenSimSettings}
          className="px-2 sm:px-3 h-full border-r border-sky-200/80 dark:border-sky-900/60 hover:bg-sky-100/80 dark:hover:bg-slate-800 whitespace-nowrap font-mono tabular-nums"
        >
          {options.flowUnits}
          <span className="hidden sm:inline"> · {conv.pressureLabel}</span>
        </button>

        <button
          type="button"
          onClick={onOpenSimSettings}
          className="hidden sm:flex items-center px-3 h-full border-r border-sky-200/80 dark:border-sky-900/60 hover:bg-sky-100/80 dark:hover:bg-slate-800 whitespace-nowrap font-mono"
        >
          Headloss: {options.headlossFormula}
        </button>

        <button
          type="button"
          onClick={onOpenSimSettings}
          className="hidden md:flex items-center px-3 h-full border-r border-sky-200/80 dark:border-sky-900/60 hover:bg-sky-100/80 dark:hover:bg-slate-800 whitespace-nowrap font-mono tabular-nums"
        >
          Demand ×{options.demandMultiplier}
        </button>

        {onOpenProjection && (
          <button
            type="button"
            onClick={onOpenProjection}
            title={lang === 'id' ? 'Atur Proyeksi & Zona UTM Wilayah' : 'Configure Regional UTM Zone'}
            className="hidden lg:flex items-center gap-1 px-2.5 h-full border-r border-sky-200/80 dark:border-sky-900/60 hover:bg-sky-100/80 dark:hover:bg-slate-800 text-sky-800 dark:text-cyan-300 whitespace-nowrap font-mono"
          >
            <Compass className="w-3 h-3 shrink-0" />
            <span>{crsLabel}</span>
          </button>
        )}

        <div className="px-2 sm:px-3 flex items-center gap-1.5 whitespace-nowrap">
          {simResult ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-emerald-700 dark:text-emerald-400 font-medium sm:hidden">
                OK
              </span>
              <span className="hidden sm:inline text-emerald-700 dark:text-emerald-400 font-medium">
                {lang === 'id'
                  ? `Simulasi berhasil · ${engineLabel} (${simResult.computeTimeMs} ms)`
                  : `Simulation succeeded · ${engineLabel} (${simResult.computeTimeMs} ms)`}
              </span>
            </>
          ) : (
            <>
              <Circle className="w-3 h-3 text-slate-400 shrink-0" />
              <span>{lang === 'id' ? 'Siap dijalankan' : 'Ready'}</span>
            </>
          )}
        </div>
      </div>

      {/* Right Copyright Notice */}
      <button
        type="button"
        onClick={onOpenAbout}
        className="hidden lg:flex items-center px-3 h-full text-[11px] text-slate-500 dark:text-slate-400 hover:text-sky-700 dark:hover:text-cyan-300 border-l border-sky-200/80 dark:border-sky-900/60 whitespace-nowrap shrink-0"
      >
        Copyright © ZeecDev · MIT
      </button>
    </footer>
  );
};
