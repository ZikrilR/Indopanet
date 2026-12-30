import React from 'react';
import { ArrowLeftRight } from 'lucide-react';
import {
  ColorRampId,
  HydraulicNetwork,
  LinkColorBy,
  LinkLabelBy,
  NodeColorBy,
  NodeLabelBy,
  NodeSizeMode,
  SymbologyPaletteMode,
  SymbologyRangeMode,
  TimestepResult,
} from '../engine/types';
import { COLOR_RAMPS, computeClassifiedScale, resampleRampColors } from '../utils/colorScales';
import {
  getLinkMetricValue,
  getMetricDisplayLabel,
  getNodeMetricValue,
  MapPrintConfig,
  PrintLinkSizeMode,
} from '../engine/mapPrintLayout';
import { MapPrintSymbology } from '../services/mapPrintExporter';
import { UnitConversion } from '../engine/units';

interface PrintSymbologyCheckboxProps {
  lang: 'id' | 'en';
  network: HydraulicNetwork;
  activeTimestep: TimestepResult | null;
  config: MapPrintConfig;
  printSymbology: MapPrintSymbology;
  units: UnitConversion;
  previewColors: string[];
  updateConfig: <K extends keyof MapPrintConfig>(key: K, val: MapPrintConfig[K]) => void;
  updatePrintSymbology: <K extends keyof MapPrintSymbology>(key: K, val: MapPrintSymbology[K]) => void;
  setPrintSymbology: React.Dispatch<React.SetStateAction<MapPrintSymbology>>;
}

export const PrintNodeSymbologyCheckbox: React.FC<PrintSymbologyCheckboxProps> = ({
  lang,
  network,
  activeTimestep,
  config,
  printSymbology,
  units,
  previewColors,
  updateConfig,
  updatePrintSymbology,
  setPrintSymbology,
}) => {
  return (
    <div data-testid="map-print-node-symbology" className="space-y-2">
      <div className="flex items-center justify-between gap-2 py-0.5">
        <label className="flex items-center gap-2.5 cursor-pointer text-xs text-slate-700 dark:text-slate-300 min-w-0">
          <input
            type="checkbox"
            data-testid="map-print-node-symbology-checkbox"
            checked={config.showNodeSymbology}
            onChange={(e) => {
              const checked = e.target.checked;
              updateConfig('showNodeSymbology', checked);
              if (checked && printSymbology.nodeColorBy === 'none') {
                updatePrintSymbology('nodeColorBy', 'pressure');
              }
            }}
            className="rounded border-slate-300 text-[#0B6E8C] focus:ring-[#0B6E8C] shrink-0"
          />
          <span className="font-medium truncate">
            {lang === 'id' ? 'Simbologi Node' : 'Node Symbology'}
          </span>
        </label>

        <span className="flex items-center gap-1.5 shrink-0">
          {!config.showNodeSymbology || printSymbology.nodeColorBy === 'none' ? (
            <span
              className="w-4 h-2.5 rounded-xs border border-slate-300 dark:border-slate-600"
              style={{ backgroundColor: printSymbology.defaultNodeColor }}
            />
          ) : (
            <span className="w-10 h-2.5 flex rounded-xs overflow-hidden border border-slate-300/80 dark:border-slate-600">
              {previewColors.map((hex, idx) => (
                <span key={`${hex}-${idx}`} className="flex-1" style={{ backgroundColor: hex }} />
              ))}
            </span>
          )}
          <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
            {config.showNodeSymbology
              ? getMetricDisplayLabel('node', printSymbology.nodeColorBy, lang)
              : lang === 'id'
                ? 'Seragam'
                : 'Uniform'}
          </span>
        </span>
      </div>

      {config.showNodeSymbology && (
        <div
          data-testid="map-print-node-symbology-options"
          className="ml-5 pl-2.5 border-l-2 border-[#0B6E8C]/35 dark:border-cyan-500/35 space-y-2 py-0.5 text-[11px]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
              {lang === 'id' ? 'Warna' : 'Color by'}
            </span>
            <select
              aria-label={lang === 'id' ? 'Warna node cetak' : 'Print node color by'}
              data-testid="map-print-node-color-by"
              value={printSymbology.nodeColorBy}
              onChange={(e) => updatePrintSymbology('nodeColorBy', e.target.value as NodeColorBy)}
              className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-800 dark:text-slate-100"
            >
              <option value="pressure">{lang === 'id' ? `Tekanan (${units.pressureLabel})` : `Pressure (${units.pressureLabel})`}</option>
              <option value="head">{lang === 'id' ? `Head Hidrolik (${units.lengthLabel})` : `Hydraulic Head (${units.lengthLabel})`}</option>
              <option value="elevation">{lang === 'id' ? `Elevasi (${units.lengthLabel})` : `Elevation (${units.lengthLabel})`}</option>
              <option value="demand">{lang === 'id' ? `Kebutuhan (${units.flowLabel})` : `Demand (${units.flowLabel})`}</option>
              <option value="actualDemand">{lang === 'id' ? `Kebutuhan Aktual (${units.flowLabel})` : `Actual Demand (${units.flowLabel})`}</option>
              <option value="waterAge">{lang === 'id' ? 'Umur Air (Jam)' : 'Water Age (hr)'}</option>
              <option value="quality">
                {lang === 'id' ? 'Kualitas' : 'Quality'} ({network.options.qualityType === 'TRACE' ? '% Trace' : network.options.chemicalName || 'mg/L'})
              </option>
              <option value="none">{lang === 'id' ? 'Seragam' : 'Uniform'}</option>
            </select>
          </div>

          {printSymbology.nodeColorBy !== 'none' ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
                  {lang === 'id' ? 'Rentang' : 'Range'}
                </span>
                <select
                  aria-label={lang === 'id' ? 'Rentang simbologi node cetak' : 'Print node range mode'}
                  data-testid="map-print-node-range-mode"
                  value={printSymbology.nodeRangeMode}
                  onChange={(e) => {
                    const nextMode = e.target.value as SymbologyRangeMode;
                    const cls = printSymbology.nodeClasses ?? 5;
                    if (nextMode === 'manual' && (printSymbology.nodeManualBreaks?.length ?? 0) !== cls - 1) {
                      const vals = Object.entries(network.nodes)
                        .filter(([, node]) => !(printSymbology.nodeColorBy === 'pressure' && node.type === 'reservoir'))
                        .map(([id]) => getNodeMetricValue(network, id, printSymbology.nodeColorBy, config.useCurrentTimestep ? activeTimestep : null))
                        .filter((v): v is number => v !== null && Number.isFinite(v));
                      const seeded = computeClassifiedScale(vals, 'equal', printSymbology.nodeRamp, {
                        classes: cls,
                        reversed: Boolean(printSymbology.nodeReversed),
                        paletteMode: printSymbology.nodePaletteMode ?? 'continuous',
                      });
                      setPrintSymbology((prev) => ({
                        ...prev,
                        nodeRangeMode: nextMode,
                        nodeManualBreaks: seeded.breaks.map((b) => Number(b.toPrecision(4))),
                        nodeManualColors: seeded.colors,
                      }));
                    } else {
                      updatePrintSymbology('nodeRangeMode', nextMode);
                    }
                  }}
                  className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-800 dark:text-slate-100"
                >
                  <option value="pretty">{lang === 'id' ? 'Jeda cantik (Pretty)' : 'Pretty breaks'}</option>
                  <option value="quantile">{lang === 'id' ? 'Kuantil (Equal count)' : 'Equal count (Quantiles)'}</option>
                  <option value="equal">{lang === 'id' ? 'Interval sama (Equal)' : 'Equal intervals'}</option>
                  <option value="jenks">{lang === 'id' ? 'Natural Breaks (Jenks)' : 'Natural Breaks (Jenks)'}</option>
                  <option value="manual">{lang === 'id' ? 'Jeda Manual' : 'Manual breaks'}</option>
                  <option value="continuous">{lang === 'id' ? 'Gradasi Berlanjut' : 'Continuous'}</option>
                </select>
              </div>

              {printSymbology.nodeRangeMode !== 'continuous' && (
                <div className="flex items-center justify-between gap-2">
                  <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
                    {lang === 'id' ? 'Kelas' : 'Classes'}
                  </span>
                  <select
                    aria-label={lang === 'id' ? 'Jumlah kelas node cetak' : 'Print node classes'}
                    data-testid="map-print-node-classes"
                    value={printSymbology.nodeClasses ?? 5}
                    onChange={(e) => {
                      const c = Number(e.target.value);
                      if (printSymbology.nodeRangeMode === 'manual') {
                        const vals = Object.entries(network.nodes)
                          .filter(([, node]) => !(printSymbology.nodeColorBy === 'pressure' && node.type === 'reservoir'))
                          .map(([id]) => getNodeMetricValue(network, id, printSymbology.nodeColorBy, config.useCurrentTimestep ? activeTimestep : null))
                          .filter((v): v is number => v !== null && Number.isFinite(v));
                        const seeded = computeClassifiedScale(vals, 'equal', printSymbology.nodeRamp, {
                          classes: c,
                          reversed: Boolean(printSymbology.nodeReversed),
                          paletteMode: printSymbology.nodePaletteMode ?? 'continuous',
                        });
                        setPrintSymbology((prev) => ({
                          ...prev,
                          nodeClasses: c,
                          nodeManualBreaks: seeded.breaks.map((b) => Number(b.toPrecision(4))),
                          nodeManualColors: seeded.colors,
                        }));
                      } else {
                        updatePrintSymbology('nodeClasses', c);
                      }
                    }}
                    className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-800 dark:text-slate-100"
                  >
                    {[3, 4, 5, 6, 7].map((c) => (
                      <option key={c} value={c}>
                        {c} {lang === 'id' ? 'Kelas' : 'Classes'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
                  {lang === 'id' ? 'Mode palet' : 'Palette'}
                </span>
                <select
                  aria-label={lang === 'id' ? 'Mode palet node cetak' : 'Print node palette mode'}
                  data-testid="map-print-node-palette-mode"
                  value={printSymbology.nodePaletteMode ?? 'continuous'}
                  onChange={(e) => {
                    const nextPal = e.target.value as SymbologyPaletteMode;
                    const compatible = COLOR_RAMPS[printSymbology.nodeRamp]?.kind === nextPal;
                    const nextRamp: ColorRampId = compatible
                      ? printSymbology.nodeRamp
                      : nextPal === 'diverging'
                        ? 'diverging-rd-bu'
                        : 'yl-gn-bu';
                    setPrintSymbology((prev) => ({
                      ...prev,
                      nodePaletteMode: nextPal,
                      nodeRamp: nextRamp,
                      nodeManualColors:
                        prev.nodeRangeMode === 'manual'
                          ? resampleRampColors(nextRamp, prev.nodeClasses ?? 5, Boolean(prev.nodeReversed), nextPal)
                          : prev.nodeManualColors,
                    }));
                  }}
                  className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-800 dark:text-slate-100"
                >
                  <option value="continuous">{lang === 'id' ? 'Berlanjut (Continuous)' : 'Continuous'}</option>
                  <option value="diverging">{lang === 'id' ? 'Menyimpang (Diverging)' : 'Diverging'}</option>
                </select>
              </div>

              <div className="flex items-center justify-between gap-1.5">
                <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
                  {lang === 'id' ? 'Palet warna' : 'Color ramp'}
                </span>
                <select
                  aria-label={lang === 'id' ? 'Palet warna node cetak' : 'Print node color ramp'}
                  data-testid="map-print-node-ramp"
                  value={printSymbology.nodeRamp}
                  onChange={(e) => {
                    const nextRamp = e.target.value as ColorRampId;
                    setPrintSymbology((prev) => ({
                      ...prev,
                      nodeRamp: nextRamp,
                      nodeManualColors:
                        prev.nodeRangeMode === 'manual'
                          ? resampleRampColors(
                              nextRamp,
                              prev.nodeClasses ?? 5,
                              Boolean(prev.nodeReversed),
                              prev.nodePaletteMode ?? 'continuous'
                            )
                          : prev.nodeManualColors,
                    }));
                  }}
                  className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-800 dark:text-slate-100"
                >
                  {(Object.keys(COLOR_RAMPS) as ColorRampId[])
                    .filter((rId) => COLOR_RAMPS[rId].kind === (printSymbology.nodePaletteMode ?? 'continuous'))
                    .map((rId) => (
                      <option key={rId} value={rId}>
                        {COLOR_RAMPS[rId].name}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  data-testid="map-print-node-reverse"
                  title={lang === 'id' ? 'Balik urutan warna' : 'Reverse colors'}
                  aria-label={lang === 'id' ? 'Balik warna node cetak' : 'Reverse print node colors'}
                  onClick={() => {
                    setPrintSymbology((prev) => {
                      const nextRev = !prev.nodeReversed;
                      return {
                        ...prev,
                        nodeReversed: nextRev,
                        nodeManualColors:
                          prev.nodeRangeMode === 'manual'
                            ? [...(prev.nodeManualColors ?? [])].reverse()
                            : prev.nodeManualColors,
                      };
                    });
                  }}
                  className={`p-1 rounded border shrink-0 ${
                    printSymbology.nodeReversed
                      ? 'bg-sky-100 border-sky-400 text-sky-800 dark:bg-sky-900/60 dark:text-cyan-200'
                      : 'bg-white dark:bg-[#0B1220] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <ArrowLeftRight className="w-3 h-3" />
                </button>
              </div>

              <div className="h-2 w-full flex rounded overflow-hidden border border-slate-200 dark:border-slate-700">
                {previewColors.map((hex, i) => (
                  <span key={`${hex}-${i}`} className="flex-1" style={{ backgroundColor: hex }} />
                ))}
              </div>

              {printSymbology.nodeRangeMode === 'manual' && (
                <div className="p-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/40 space-y-1.5">
                  <div className="flex flex-wrap gap-1">
                    {previewColors.map((hex, idx) => (
                      <input
                        key={idx}
                        type="color"
                        aria-label={lang === 'id' ? `Warna kelas node ${idx + 1}` : `Node class ${idx + 1} color`}
                        value={hex}
                        onChange={(e) => {
                          const nextCols = [...previewColors];
                          nextCols[idx] = e.target.value;
                          updatePrintSymbology('nodeManualColors', nextCols);
                        }}
                        className="w-5 h-4 rounded border border-slate-300 cursor-pointer"
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {Array.from({ length: (printSymbology.nodeClasses ?? 5) - 1 }, (_, i) => (
                      <label key={i} className="flex items-center gap-1 text-[10px]">
                        <span className="text-slate-500">B{i + 1}:</span>
                        <input
                          type="number"
                          step="any"
                          value={printSymbology.nodeManualBreaks?.[i] ?? (i + 1) * 5}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (!Number.isFinite(val)) return;
                            const cls = printSymbology.nodeClasses ?? 5;
                            const nextB = Array.from(
                              { length: cls - 1 },
                              (_, j) => printSymbology.nodeManualBreaks?.[j] ?? (j + 1) * 5
                            );
                            nextB[i] = val;
                            updatePrintSymbology('nodeManualBreaks', nextB);
                          }}
                          className="w-full px-1 py-0.5 font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {(!activeTimestep || !config.useCurrentTimestep) &&
                (printSymbology.nodeColorBy === 'pressure' ||
                  printSymbology.nodeColorBy === 'actualDemand' ||
                  printSymbology.nodeColorBy === 'waterAge' ||
                  printSymbology.nodeColorBy === 'quality' ||
                  printSymbology.nodeColorBy === 'head') && (
                  <div className="p-1.5 rounded bg-amber-50 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/50 text-[10px] text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
                    <span>
                      {!activeTimestep
                        ? lang === 'id'
                          ? 'Butuh simulasi untuk pewarnaan metrik ini.'
                          : 'Needs simulation for this metric.'
                        : lang === 'id'
                          ? 'Centang "Tampilkan hasil jam" agar warna tampil.'
                          : 'Enable "Include simulation step".'}
                    </span>
                    {activeTimestep && !config.useCurrentTimestep && (
                      <button
                        type="button"
                        onClick={() => updateConfig('useCurrentTimestep', true)}
                        className="px-1.5 py-0.5 rounded bg-amber-600 text-white font-medium hover:bg-amber-700 shrink-0"
                      >
                        {lang === 'id' ? 'Aktifkan' : 'Enable'}
                      </button>
                    )}
                  </div>
                )}
            </>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
                {lang === 'id' ? 'Warna standar' : 'Default color'}
              </span>
              <input
                type="color"
                aria-label={lang === 'id' ? 'Warna standar node cetak' : 'Default print node color'}
                data-testid="map-print-node-default-color"
                value={printSymbology.defaultNodeColor}
                onChange={(e) => updatePrintSymbology('defaultNodeColor', e.target.value)}
                className="w-12 h-5 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
              />
            </div>
          )}

          <div className="flex items-center justify-between gap-2">
            <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
              {lang === 'id' ? 'Ukuran node' : 'Node size'}
            </span>
            <select
              aria-label={lang === 'id' ? 'Mode ukuran node cetak' : 'Print node size mode'}
              data-testid="map-print-node-size-mode"
              value={printSymbology.nodeSizeMode ?? '1-20'}
              onChange={(e) => updatePrintSymbology('nodeSizeMode', e.target.value as NodeSizeMode)}
              className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-800 dark:text-slate-100"
            >
              <option value="1-20">1px → 20px</option>
              <option value="2-14">2px → 14px</option>
              <option value="4-24">4px → 24px</option>
              <option value="uniform">{lang === 'id' ? 'Seragam (Standar)' : 'Uniform'}</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
              {lang === 'id' ? 'Label node' : 'Node label'}
            </span>
            <select
              aria-label={lang === 'id' ? 'Label node cetak' : 'Print node label'}
              data-testid="map-print-node-label-by"
              value={config.showNodeLabels ? printSymbology.nodeLabelBy : 'none'}
              onChange={(e) => {
                const next = e.target.value as NodeLabelBy;
                updatePrintSymbology('nodeLabelBy', next);
                updateConfig('showNodeLabels', next !== 'none');
              }}
              className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-800 dark:text-slate-100"
            >
              <option value="none">{lang === 'id' ? 'Tidak ada' : 'None'}</option>
              <option value="id">ID</option>
              <option value="pressure">{lang === 'id' ? `Tekanan (${units.pressureLabel})` : `Pressure (${units.pressureLabel})`}</option>
              <option value="head">Head ({units.lengthLabel})</option>
              <option value="elevation">{lang === 'id' ? `Elevasi (${units.lengthLabel})` : `Elevation (${units.lengthLabel})`}</option>
              <option value="demand">{lang === 'id' ? `Kebutuhan (${units.flowLabel})` : `Demand (${units.flowLabel})`}</option>
              <option value="waterAge">{lang === 'id' ? 'Umur Air (Jam)' : 'Water Age (hr)'}</option>
              <option value="quality">
                {lang === 'id' ? 'Kualitas' : 'Quality'} ({network.options.qualityType === 'TRACE' ? '% Trace' : network.options.chemicalName || 'mg/L'})
              </option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
};

export const PrintLinkSymbologyCheckbox: React.FC<PrintSymbologyCheckboxProps> = ({
  lang,
  network,
  activeTimestep,
  config,
  printSymbology,
  units,
  previewColors,
  updateConfig,
  updatePrintSymbology,
  setPrintSymbology,
}) => {
  return (
    <div data-testid="map-print-link-symbology" className="space-y-2">
      <div className="flex items-center justify-between gap-2 py-0.5">
        <label className="flex items-center gap-2.5 cursor-pointer text-xs text-slate-700 dark:text-slate-300 min-w-0">
          <input
            type="checkbox"
            data-testid="map-print-link-symbology-checkbox"
            checked={config.showLinkSymbology}
            onChange={(e) => {
              const checked = e.target.checked;
              updateConfig('showLinkSymbology', checked);
              if (checked && printSymbology.linkColorBy === 'none') {
                updatePrintSymbology('linkColorBy', 'flow');
              }
            }}
            className="rounded border-slate-300 text-[#0B6E8C] focus:ring-[#0B6E8C] shrink-0"
          />
          <span className="font-medium truncate">
            {lang === 'id' ? 'Simbologi Tautan' : 'Link Symbology'}
          </span>
        </label>

        <span className="flex items-center gap-1.5 shrink-0">
          {!config.showLinkSymbology || printSymbology.linkColorBy === 'none' ? (
            <span
              className="w-4 h-2.5 rounded-xs border border-slate-300 dark:border-slate-600"
              style={{ backgroundColor: printSymbology.defaultLinkColor }}
            />
          ) : printSymbology.linkColorBy === 'status' ? (
            <span className="w-8 h-2.5 flex rounded-xs overflow-hidden border border-slate-300/80 dark:border-slate-600">
              <span className="flex-1 bg-emerald-500" />
              <span className="flex-1 bg-rose-500" />
            </span>
          ) : (
            <span className="w-10 h-2.5 flex rounded-xs overflow-hidden border border-slate-300/80 dark:border-slate-600">
              {previewColors.map((hex, idx) => (
                <span key={`${hex}-${idx}`} className="flex-1" style={{ backgroundColor: hex }} />
              ))}
            </span>
          )}
          <span className="text-[10.5px] text-slate-500 dark:text-slate-400">
            {config.showLinkSymbology
              ? getMetricDisplayLabel('link', printSymbology.linkColorBy, lang)
              : lang === 'id'
                ? 'Seragam'
                : 'Uniform'}
          </span>
        </span>
      </div>

      {config.showLinkSymbology && (
        <div
          data-testid="map-print-link-symbology-options"
          className="ml-5 pl-2.5 border-l-2 border-[#0B6E8C]/35 dark:border-cyan-500/35 space-y-2 py-0.5 text-[11px]"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
              {lang === 'id' ? 'Warna' : 'Color by'}
            </span>
            <select
              aria-label={lang === 'id' ? 'Warna tautan cetak' : 'Print link color by'}
              data-testid="map-print-link-color-by"
              value={printSymbology.linkColorBy}
              onChange={(e) => updatePrintSymbology('linkColorBy', e.target.value as LinkColorBy)}
              className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-800 dark:text-slate-100"
            >
              <option value="flow">{lang === 'id' ? `Aliran (abs.) (${units.flowLabel})` : `Flow (abs.) (${units.flowLabel})`}</option>
              <option value="velocity">{lang === 'id' ? `Kecepatan (${units.velocityLabel})` : `Velocity (${units.velocityLabel})`}</option>
              <option value="unitHeadloss">{lang === 'id' ? `Headloss Unit (${units.headlossLabel})` : `Unit Headloss (${units.headlossLabel})`}</option>
              <option value="diameter">Diameter ({units.diamLabel})</option>
              <option value="roughness">{lang === 'id' ? 'Kekasaran' : 'Roughness'}</option>
              <option value="status">{lang === 'id' ? 'Status Operasi' : 'Status'}</option>
              <option value="none">{lang === 'id' ? 'Seragam' : 'Uniform'}</option>
            </select>
          </div>

          {printSymbology.linkColorBy !== 'none' && printSymbology.linkColorBy !== 'status' ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
                  {lang === 'id' ? 'Rentang' : 'Range'}
                </span>
                <select
                  aria-label={lang === 'id' ? 'Rentang simbologi tautan cetak' : 'Print link range mode'}
                  data-testid="map-print-link-range-mode"
                  value={printSymbology.linkRangeMode}
                  onChange={(e) => {
                    const nextMode = e.target.value as SymbologyRangeMode;
                    const cls = printSymbology.linkClasses ?? 5;
                    if (nextMode === 'manual' && (printSymbology.linkManualBreaks?.length ?? 0) !== cls - 1) {
                      const vals = Object.keys(network.links)
                        .map((id) => getLinkMetricValue(network, id, printSymbology.linkColorBy, config.useCurrentTimestep ? activeTimestep : null))
                        .filter((v): v is number => v !== null && Number.isFinite(v));
                      const seeded = computeClassifiedScale(vals, 'equal', printSymbology.linkRamp, {
                        classes: cls,
                        reversed: Boolean(printSymbology.linkReversed),
                        paletteMode: printSymbology.linkPaletteMode ?? 'continuous',
                      });
                      setPrintSymbology((prev) => ({
                        ...prev,
                        linkRangeMode: nextMode,
                        linkManualBreaks: seeded.breaks.map((b) => Number(b.toPrecision(4))),
                        linkManualColors: seeded.colors,
                      }));
                    } else {
                      updatePrintSymbology('linkRangeMode', nextMode);
                    }
                  }}
                  className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-800 dark:text-slate-100"
                >
                  <option value="quantile">{lang === 'id' ? 'Kuantil (Equal count)' : 'Equal count (Quantiles)'}</option>
                  <option value="pretty">{lang === 'id' ? 'Jeda cantik (Pretty)' : 'Pretty breaks'}</option>
                  <option value="equal">{lang === 'id' ? 'Interval sama (Equal)' : 'Equal intervals'}</option>
                  <option value="jenks">{lang === 'id' ? 'Natural Breaks (Jenks)' : 'Natural Breaks (Jenks)'}</option>
                  <option value="manual">{lang === 'id' ? 'Jeda Manual' : 'Manual breaks'}</option>
                  <option value="continuous">{lang === 'id' ? 'Gradasi Berlanjut' : 'Continuous'}</option>
                </select>
              </div>

              {printSymbology.linkRangeMode !== 'continuous' && (
                <div className="flex items-center justify-between gap-2">
                  <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
                    {lang === 'id' ? 'Kelas' : 'Classes'}
                  </span>
                  <select
                    aria-label={lang === 'id' ? 'Jumlah kelas tautan cetak' : 'Print link classes'}
                    data-testid="map-print-link-classes"
                    value={printSymbology.linkClasses ?? 5}
                    onChange={(e) => {
                      const c = Number(e.target.value);
                      if (printSymbology.linkRangeMode === 'manual') {
                        const vals = Object.keys(network.links)
                          .map((id) => getLinkMetricValue(network, id, printSymbology.linkColorBy, config.useCurrentTimestep ? activeTimestep : null))
                          .filter((v): v is number => v !== null && Number.isFinite(v));
                        const seeded = computeClassifiedScale(vals, 'equal', printSymbology.linkRamp, {
                          classes: c,
                          reversed: Boolean(printSymbology.linkReversed),
                          paletteMode: printSymbology.linkPaletteMode ?? 'continuous',
                        });
                        setPrintSymbology((prev) => ({
                          ...prev,
                          linkClasses: c,
                          linkManualBreaks: seeded.breaks.map((b) => Number(b.toPrecision(4))),
                          linkManualColors: seeded.colors,
                        }));
                      } else {
                        updatePrintSymbology('linkClasses', c);
                      }
                    }}
                    className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-800 dark:text-slate-100"
                  >
                    {[3, 4, 5, 6, 7].map((c) => (
                      <option key={c} value={c}>
                        {c} {lang === 'id' ? 'Kelas' : 'Classes'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
                  {lang === 'id' ? 'Mode palet' : 'Palette'}
                </span>
                <select
                  aria-label={lang === 'id' ? 'Mode palet tautan cetak' : 'Print link palette mode'}
                  data-testid="map-print-link-palette-mode"
                  value={printSymbology.linkPaletteMode ?? 'continuous'}
                  onChange={(e) => {
                    const nextPal = e.target.value as SymbologyPaletteMode;
                    const compatible = COLOR_RAMPS[printSymbology.linkRamp]?.kind === nextPal;
                    const nextRamp: ColorRampId = compatible
                      ? printSymbology.linkRamp
                      : nextPal === 'diverging'
                        ? 'diverging-rd-bu'
                        : 'yl-gn-bu';
                    setPrintSymbology((prev) => ({
                      ...prev,
                      linkPaletteMode: nextPal,
                      linkRamp: nextRamp,
                      linkManualColors:
                        prev.linkRangeMode === 'manual'
                          ? resampleRampColors(nextRamp, prev.linkClasses ?? 5, Boolean(prev.linkReversed), nextPal)
                          : prev.linkManualColors,
                    }));
                  }}
                  className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-800 dark:text-slate-100"
                >
                  <option value="continuous">{lang === 'id' ? 'Berlanjut (Continuous)' : 'Continuous'}</option>
                  <option value="diverging">{lang === 'id' ? 'Menyimpang (Diverging)' : 'Diverging'}</option>
                </select>
              </div>

              <div className="flex items-center justify-between gap-1.5">
                <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
                  {lang === 'id' ? 'Palet warna' : 'Color ramp'}
                </span>
                <select
                  aria-label={lang === 'id' ? 'Palet warna tautan cetak' : 'Print link color ramp'}
                  data-testid="map-print-link-ramp"
                  value={printSymbology.linkRamp}
                  onChange={(e) => {
                    const nextRamp = e.target.value as ColorRampId;
                    setPrintSymbology((prev) => ({
                      ...prev,
                      linkRamp: nextRamp,
                      linkManualColors:
                        prev.linkRangeMode === 'manual'
                          ? resampleRampColors(
                              nextRamp,
                              prev.linkClasses ?? 5,
                              Boolean(prev.linkReversed),
                              prev.linkPaletteMode ?? 'continuous'
                            )
                          : prev.linkManualColors,
                    }));
                  }}
                  className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-800 dark:text-slate-100"
                >
                  {(Object.keys(COLOR_RAMPS) as ColorRampId[])
                    .filter((rId) => COLOR_RAMPS[rId].kind === (printSymbology.linkPaletteMode ?? 'continuous'))
                    .map((rId) => (
                      <option key={rId} value={rId}>
                        {COLOR_RAMPS[rId].name}
                      </option>
                    ))}
                </select>
                <button
                  type="button"
                  data-testid="map-print-link-reverse"
                  title={lang === 'id' ? 'Balik urutan warna' : 'Reverse colors'}
                  aria-label={lang === 'id' ? 'Balik warna tautan cetak' : 'Reverse print link colors'}
                  onClick={() => {
                    setPrintSymbology((prev) => {
                      const nextRev = !prev.linkReversed;
                      return {
                        ...prev,
                        linkReversed: nextRev,
                        linkManualColors:
                          prev.linkRangeMode === 'manual'
                            ? [...(prev.linkManualColors ?? [])].reverse()
                            : prev.linkManualColors,
                      };
                    });
                  }}
                  className={`p-1 rounded border shrink-0 ${
                    printSymbology.linkReversed
                      ? 'bg-sky-100 border-sky-400 text-sky-800 dark:bg-sky-900/60 dark:text-cyan-200'
                      : 'bg-white dark:bg-[#0B1220] border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <ArrowLeftRight className="w-3 h-3" />
                </button>
              </div>

              <div className="h-2 w-full flex rounded overflow-hidden border border-slate-200 dark:border-slate-700">
                {previewColors.map((hex, i) => (
                  <span key={`${hex}-${i}`} className="flex-1" style={{ backgroundColor: hex }} />
                ))}
              </div>

              {printSymbology.linkRangeMode === 'manual' && (
                <div className="p-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/40 space-y-1.5">
                  <div className="flex flex-wrap gap-1">
                    {previewColors.map((hex, idx) => (
                      <input
                        key={idx}
                        type="color"
                        aria-label={lang === 'id' ? `Warna kelas tautan ${idx + 1}` : `Link class ${idx + 1} color`}
                        value={hex}
                        onChange={(e) => {
                          const nextCols = [...previewColors];
                          nextCols[idx] = e.target.value;
                          updatePrintSymbology('linkManualColors', nextCols);
                        }}
                        className="w-5 h-4 rounded border border-slate-300 cursor-pointer"
                      />
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-1">
                    {Array.from({ length: (printSymbology.linkClasses ?? 5) - 1 }, (_, i) => (
                      <label key={i} className="flex items-center gap-1 text-[10px]">
                        <span className="text-slate-500">B{i + 1}:</span>
                        <input
                          type="number"
                          step="any"
                          value={printSymbology.linkManualBreaks?.[i] ?? (i + 1) * 5}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            if (!Number.isFinite(val)) return;
                            const cls = printSymbology.linkClasses ?? 5;
                            const nextB = Array.from(
                              { length: cls - 1 },
                              (_, j) => printSymbology.linkManualBreaks?.[j] ?? (j + 1) * 5
                            );
                            nextB[i] = val;
                            updatePrintSymbology('linkManualBreaks', nextB);
                          }}
                          className="w-full px-1 py-0.5 font-mono bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded"
                        />
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {(!activeTimestep || !config.useCurrentTimestep) &&
                (printSymbology.linkColorBy === 'flow' ||
                  printSymbology.linkColorBy === 'velocity' ||
                  printSymbology.linkColorBy === 'unitHeadloss') && (
                  <div className="p-1.5 rounded bg-amber-50 dark:bg-amber-950/35 border border-amber-200/80 dark:border-amber-800/50 text-[10px] text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
                    <span>
                      {!activeTimestep
                        ? lang === 'id'
                          ? 'Butuh simulasi untuk pewarnaan metrik ini.'
                          : 'Needs simulation for this metric.'
                        : lang === 'id'
                          ? 'Centang "Tampilkan hasil jam" agar warna tampil.'
                          : 'Enable "Include simulation step".'}
                    </span>
                    {activeTimestep && !config.useCurrentTimestep && (
                      <button
                        type="button"
                        onClick={() => updateConfig('useCurrentTimestep', true)}
                        className="px-1.5 py-0.5 rounded bg-amber-600 text-white font-medium hover:bg-amber-700 shrink-0"
                      >
                        {lang === 'id' ? 'Aktifkan' : 'Enable'}
                      </button>
                    )}
                  </div>
                )}
            </>
          ) : printSymbology.linkColorBy === 'none' ? (
            <div className="flex items-center justify-between gap-2">
              <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
                {lang === 'id' ? 'Warna standar' : 'Default color'}
              </span>
              <input
                type="color"
                aria-label={lang === 'id' ? 'Warna standar tautan cetak' : 'Default print link color'}
                data-testid="map-print-link-default-color"
                value={printSymbology.defaultLinkColor}
                onChange={(e) => updatePrintSymbology('defaultLinkColor', e.target.value)}
                className="w-12 h-5 rounded border border-slate-200 dark:border-slate-700 cursor-pointer"
              />
            </div>
          ) : null}

          <div className="flex items-center justify-between gap-2">
            <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
              {lang === 'id' ? 'Tebal pipa' : 'Link size'}
            </span>
            <select
              aria-label={lang === 'id' ? 'Mode ketebalan tautan cetak' : 'Print link size mode'}
              data-testid="map-print-link-size-mode"
              value={config.linkSizeMode}
              onChange={(e) => updateConfig('linkSizeMode', e.target.value as PrintLinkSizeMode)}
              className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-800 dark:text-slate-100"
            >
              <option value="diameter">{lang === 'id' ? 'Proporsional Diameter' : 'By Diameter'}</option>
              <option value="flow">{lang === 'id' ? 'Proporsional Aliran' : 'By Flow'}</option>
              <option value="velocity">{lang === 'id' ? 'Proporsional Kecepatan' : 'By Velocity'}</option>
              <option value="uniform">{lang === 'id' ? 'Seragam (Standar)' : 'Uniform'}</option>
            </select>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="w-20 text-slate-500 dark:text-slate-400 shrink-0">
              {lang === 'id' ? 'Label pipa' : 'Pipe label'}
            </span>
            <select
              aria-label={lang === 'id' ? 'Label pipa cetak' : 'Print link label'}
              data-testid="map-print-link-label-by"
              value={config.showLinkLabels ? printSymbology.linkLabelBy : 'none'}
              onChange={(e) => {
                const next = e.target.value as LinkLabelBy;
                updatePrintSymbology('linkLabelBy', next);
                updateConfig('showLinkLabels', next !== 'none');
              }}
              className="flex-1 min-w-0 px-2 py-1 bg-white dark:bg-[#0B1220] border border-slate-200 dark:border-slate-700 rounded text-[11px] text-slate-800 dark:text-slate-100"
            >
              <option value="none">{lang === 'id' ? 'Tidak ada' : 'None'}</option>
              <option value="id">ID</option>
              <option value="diameter">Diameter ({units.diamLabel})</option>
              <option value="length">{lang === 'id' ? `Panjang (${units.lengthLabel})` : `Length (${units.lengthLabel})`}</option>
              <option value="flow">{lang === 'id' ? `Aliran (${units.flowLabel})` : `Flow (${units.flowLabel})`}</option>
              <option value="velocity">{lang === 'id' ? `Kecepatan (${units.velocityLabel})` : `Velocity (${units.velocityLabel})`}</option>
              <option value="unitHeadloss">{lang === 'id' ? `Headloss Unit (${units.headlossLabel})` : `Unit Headloss (${units.headlossLabel})`}</option>
            </select>
          </div>
        </div>
      )}
    </div>
  );
};
