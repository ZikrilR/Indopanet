import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Filter, RotateCcw } from 'lucide-react';
import { AssetSelectionItem, HydraulicNetwork, TimestepResult } from '../engine/types';
import {
  evaluateMapQuery,
  MAP_QUERY_LINK_METRICS,
  MAP_QUERY_NODE_METRICS,
  MapQueryLinkMetric,
  MapQueryNodeMetric,
  MapQueryOperator,
  MapQueryTarget,
} from '../engine/mapQuery';

export interface MapQuerySectionProps {
  lang: 'id' | 'en';
  network: HydraulicNetwork;
  timestep?: TimestepResult;
  onSelectAssets: (items: AssetSelectionItem[], opts?: { keepTab?: boolean }) => void;
  onZoomToAsset: (kind: 'node' | 'link' | 'customer', id: string) => void;
}

const OPERATORS: Array<{ id: MapQueryOperator; label: string }> = [
  { id: 'lt', label: '<' },
  { id: 'lte', label: '≤' },
  { id: 'gt', label: '>' },
  { id: 'gte', label: '≥' },
  { id: 'eq', label: '=' },
];

export const MapQuerySection: React.FC<MapQuerySectionProps> = ({
  lang,
  network,
  timestep,
  onSelectAssets,
  onZoomToAsset,
}) => {
  const isEn = lang === 'en';
  const [expanded, setExpanded] = useState(false);
  const [target, setTarget] = useState<MapQueryTarget>('nodes');
  const [metric, setMetric] = useState<MapQueryNodeMetric | MapQueryLinkMetric>('pressure');
  const [operator, setOperator] = useState<MapQueryOperator>('lt');
  const [thresholdInput, setThresholdInput] = useState<string>('20');
  const [lastAppliedCount, setLastAppliedCount] = useState<number | null>(null);

  const metricOptions = target === 'nodes' ? MAP_QUERY_NODE_METRICS : MAP_QUERY_LINK_METRICS;

  const handleTargetChange = (next: MapQueryTarget) => {
    setTarget(next);
    setMetric(next === 'nodes' ? 'pressure' : 'velocity');
    setThresholdInput(next === 'nodes' ? '20' : '1.5');
    setOperator(next === 'nodes' ? 'lt' : 'gt');
    setLastAppliedCount(null);
  };

  const parsedThreshold = parseFloat(thresholdInput);
  const queryResult = useMemo(
    () =>
      evaluateMapQuery(network, timestep, {
        target,
        metric,
        operator,
        threshold: Number.isFinite(parsedThreshold) ? parsedThreshold : 0,
      }),
    [network, timestep, target, metric, operator, parsedThreshold]
  );

  const activeMetricMeta = metricOptions.find((m) => m.id === metric);

  const handleApply = () => {
    onSelectAssets(queryResult.matchedItems, { keepTab: true });
    setLastAppliedCount(queryResult.matchedIds.length);
  };

  const handleClear = () => {
    onSelectAssets([], { keepTab: true });
    setLastAppliedCount(null);
  };

  return (
    <section
      data-testid="map-query-section"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 overflow-hidden"
    >
      <button
        type="button"
        data-testid="map-query-toggle"
        onClick={() => setExpanded((v) => !v)}
        className="w-full px-3 py-2 flex items-center justify-between text-left hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
      >
        <span className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-800 dark:text-slate-100">
          <Filter className="w-3.5 h-3.5 text-[#0E7490] dark:text-cyan-400" />
          <span>{isEn ? 'Map Query (Filter)' : 'Filter Kondisi (Query)'}</span>
        </span>
        {expanded ? (
          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
        )}
      </button>

      {expanded && (
        <div className="px-3 pb-3 pt-1.5 space-y-2 border-t border-slate-100 dark:border-slate-800 text-[11px]">
          {/* Target toggle */}
          <div className="grid grid-cols-2 gap-1">
            {(['nodes', 'links'] as const).map((t) => (
              <button
                key={t}
                type="button"
                data-testid={`map-query-target-${t}`}
                onClick={() => handleTargetChange(t)}
                className={`py-1 rounded border text-[10.5px] font-semibold transition-colors cursor-pointer ${
                  target === t
                    ? 'border-[#0E7490] dark:border-cyan-500 bg-cyan-50 dark:bg-cyan-950/60 text-[#0E7490] dark:text-cyan-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {t === 'nodes' ? (isEn ? 'Nodes' : 'Node / Simpul') : isEn ? 'Links' : 'Pipa / Link'}
              </button>
            ))}
          </div>

          {/* Condition builder */}
          <div className="space-y-1.5">
            <select
              data-testid="map-query-metric"
              value={metric}
              onChange={(e) => {
                setMetric(e.target.value as MapQueryNodeMetric | MapQueryLinkMetric);
                setLastAppliedCount(null);
              }}
              className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-[11px]"
            >
              {metricOptions.map((m) => (
                <option key={m.id} value={m.id}>
                  {isEn ? m.labelEn : m.labelId}
                  {m.unit ? ` (${m.unit})` : ''}
                </option>
              ))}
            </select>

            <div className="grid grid-cols-12 gap-1.5">
              <select
                data-testid="map-query-operator"
                value={operator}
                onChange={(e) => {
                  setOperator(e.target.value as MapQueryOperator);
                  setLastAppliedCount(null);
                }}
                className="col-span-4 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100"
              >
                {OPERATORS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="any"
                data-testid="map-query-threshold"
                value={thresholdInput}
                onChange={(e) => {
                  setThresholdInput(e.target.value);
                  setLastAppliedCount(null);
                }}
                placeholder={activeMetricMeta?.unit || 'Nilai'}
                className="col-span-8 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {queryResult.missingSimulation && (
            <p className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 rounded px-2 py-1">
              {isEn
                ? 'Run simulation first to filter dynamic results.'
                : 'Jalankan simulasi terlebih dahulu untuk filter parameter hasil.'}
            </p>
          )}

          {/* Action buttons */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="map-query-apply-btn"
              disabled={queryResult.missingSimulation}
              onClick={handleApply}
              className="flex-1 py-1 px-2 rounded bg-[#0E7490] hover:bg-[#0c627a] disabled:opacity-50 text-white font-semibold text-[10.5px] transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {isEn
                ? `Highlight (${queryResult.matchedIds.length})`
                : `Sorot di Peta (${queryResult.matchedIds.length})`}
            </button>
            <button
              type="button"
              data-testid="map-query-clear-btn"
              onClick={handleClear}
              title={isEn ? 'Clear selection' : 'Bersihkan sorotan'}
              className="p-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>

          {/* Match count + clickable list */}
          <div
            data-testid="map-query-summary"
            className="text-[10px] text-slate-500 dark:text-slate-400 font-mono tabular-nums"
          >
            {lastAppliedCount !== null
              ? isEn
                ? `Highlighted ${lastAppliedCount} of ${queryResult.totalEvaluated}`
                : `Menyorot ${lastAppliedCount} dari ${queryResult.totalEvaluated} elemen`
              : isEn
                ? `Matches: ${queryResult.matchedIds.length} / ${queryResult.totalEvaluated}`
                : `Cocok: ${queryResult.matchedIds.length} / ${queryResult.totalEvaluated}`}
          </div>

          {queryResult.matches.length > 0 && (
            <div
              data-testid="map-query-results"
              className="max-h-28 overflow-y-auto rounded border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 divide-y divide-slate-100 dark:divide-slate-800/80"
            >
              {queryResult.matches.slice(0, 60).map((m) => (
                <button
                  key={`${m.kind}-${m.id}`}
                  type="button"
                  onClick={() => {
                    onSelectAssets([{ kind: m.kind, id: m.id }], { keepTab: true });
                    onZoomToAsset(m.kind, m.id);
                  }}
                  className="w-full px-2 py-1 flex items-center justify-between gap-2 text-[10.5px] font-mono tabular-nums hover:bg-cyan-50/70 dark:hover:bg-cyan-950/40 text-left cursor-pointer"
                >
                  <span className="font-semibold text-[#0E7490] dark:text-cyan-400">{m.id}</span>
                  <span className="text-slate-600 dark:text-slate-300">
                    {m.value.toFixed(2)}
                    {activeMetricMeta?.unit ? ` ${activeMetricMeta.unit}` : ''}
                  </span>
                </button>
              ))}
              {queryResult.matches.length > 60 && (
                <div className="px-2 py-1 text-[10px] text-slate-500 text-center">
                  +{queryResult.matches.length - 60} {isEn ? 'more...' : 'lainnya...'}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
};
