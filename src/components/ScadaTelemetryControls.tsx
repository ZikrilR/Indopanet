import React, { useState } from 'react';
import {
  AlertTriangle,
  Loader2,
  Plus,
  Radio,
  Share2,
  Tags,
  Trash2,
  Wifi,
  Activity,
} from 'lucide-react';
import { HydraulicNetwork, SensorObservation } from '../engine/types';
import { ScadaPollingConfig } from '../engine/scadaPolling';
import {
  SCADA_UNIT_SCALE_PRESETS,
  ScadaAnomaly,
  ScadaTagMapping,
  ScadaTransportMode,
} from '../engine/scadaStreamAdapter';

export const SensorSparklineSvg: React.FC<{
  series?: Array<{ timestamp: string; value: number }>;
  color?: string;
}> = ({ series, color = '#0284c7' }) => {
  if (!series || series.length < 2) {
    return <span className="text-[10px] text-slate-400 font-mono">—</span>;
  }
  const vals = series.map((p) => p.value).filter((v) => Number.isFinite(v));
  if (vals.length < 2) return <span className="text-[10px] text-slate-400 font-mono">—</span>;
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = Math.max(1e-4, max - min);
  const w = 54;
  const h = 16;
  const pts = vals
    .map((v, i) => {
      const x = (i / (vals.length - 1)) * w;
      const y = h - 2 - ((v - min) / span) * (h - 4);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const lastX = w;
  const lastY = h - 2 - ((vals[vals.length - 1] - min) / span) * (h - 4);

  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="inline-block align-middle overflow-visible">
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
      <circle cx={lastX} cy={lastY} r="1.8" fill={color} />
    </svg>
  );
};

export interface ScadaAnomalyBannerProps {
  anomalies: ScadaAnomaly[];
  lang: 'id' | 'en';
  onSelectAsset: (kind: 'node' | 'link', id: string) => void;
}

export const ScadaAnomalyBanner: React.FC<ScadaAnomalyBannerProps> = ({
  anomalies,
  lang,
  onSelectAsset,
}) => {
  if (anomalies.length === 0) return null;
  const isEn = lang === 'en';
  const top = anomalies.slice(0, 4);

  return (
    <div
      data-testid="scada-anomaly-banner"
      className="rounded-lg border border-rose-200 dark:border-rose-800/80 bg-rose-50/75 dark:bg-rose-950/35 p-2 space-y-1.5"
    >
      <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-rose-800 dark:text-rose-200">
        <span className="inline-flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
          {isEn
            ? `Live Anomaly Detected (${anomalies.length})`
            : `Anomali Real-Time Terdeteksi (${anomalies.length})`}
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {top.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => onSelectAsset(a.assetKind, a.assetId)}
            title={isEn ? a.detailEn : a.detailId}
            className={`inline-flex items-center gap-1.5 px-2 py-1 rounded border text-[10.5px] font-medium transition-colors ${
              a.severity === 'critical'
                ? 'bg-white dark:bg-slate-900 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200 hover:bg-rose-100/70'
                : 'bg-white dark:bg-slate-900 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200 hover:bg-amber-100/60'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                a.severity === 'critical' ? 'bg-rose-600' : 'bg-amber-500'
              }`}
            />
            <span>{isEn ? a.titleEn : a.titleId}</span>
          </button>
        ))}
      </div>
    </div>
  );
};

export interface ScadaControlPanelProps {
  lang: 'id' | 'en';
  network: HydraulicNetwork;
  scadaConfig: ScadaPollingConfig;
  onChangeScadaConfig: (next: ScadaPollingConfig) => void;
  scadaPollingActive: boolean;
  scadaFetching: boolean;
  scadaLastSync: string | null;
  scadaLastCount: number;
  scadaError: string | null;
  scadaTagMappings: ScadaTagMapping[];
  onChangeTagMappings?: (next: ScadaTagMapping[]) => void;
  onFetchScadaOnce?: () => void;
  onToggleScadaPolling?: () => void;
  mqttCredentials?: { username: string; password: string };
  onChangeMqttCredentials?: (next: { username: string; password: string }) => void;
}

export const ScadaControlPanel: React.FC<ScadaControlPanelProps> = ({
  lang,
  network,
  scadaConfig,
  onChangeScadaConfig,
  scadaPollingActive,
  scadaFetching,
  scadaLastSync,
  scadaLastCount,
  scadaError,
  scadaTagMappings,
  onChangeTagMappings,
  onFetchScadaOnce,
  onToggleScadaPolling,
  mqttCredentials,
  onChangeMqttCredentials,
}) => {
  const isEn = lang === 'en';
  const transport: ScadaTransportMode = scadaConfig.transport ?? 'rest';
  const [showTagMapper, setShowTagMapper] = useState(false);

  const nodeIds = Object.keys(network.nodes);
  const linkIds = Object.keys(network.links);

  const handleAddMapping = () => {
    if (!onChangeTagMappings) return;
    const firstJunction = Object.values(network.nodes).find((n) => n.type === 'junction')?.id;
    const defaultNode = firstJunction ?? nodeIds[0] ?? 'J-1';
    const next: ScadaTagMapping = {
      id: `tag_${Date.now()}`,
      externalTag: `PT_${defaultNode}`,
      assetKind: 'node',
      assetId: defaultNode,
      metric: 'pressure',
      unitScale: 1,
      offset: 0,
      enabled: true,
    };
    onChangeTagMappings([...scadaTagMappings, next]);
  };

  return (
    <div
      data-testid="scada-polling-panel"
      className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/70 p-2.5 space-y-2"
    >
      {/* Transport Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-0.5 text-[11px]">
          {(
            [
              { id: 'rest' as const, label: 'REST Polling', Icon: Radio },
              { id: 'websocket' as const, label: 'WebSocket', Icon: Wifi },
              { id: 'mqtt-ws' as const, label: 'MQTT WS', Icon: Share2 },
              { id: 'simulator' as const, label: isEn ? 'Local Simulator' : 'Simulator Lokal', Icon: Activity },
            ]
          ).map(({ id, label, Icon }) => {
            const active = transport === id;
            return (
              <button
                key={id}
                type="button"
                data-testid={`scada-transport-${id}`}
                aria-pressed={active}
                disabled={scadaPollingActive && !active}
                onClick={() => onChangeScadaConfig({ ...scadaConfig, transport: id })}
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded font-medium transition-colors duration-75 disabled:opacity-40 ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {onChangeTagMappings && (
          <button
            type="button"
            data-testid="scada-toggle-tags-btn"
            onClick={() => setShowTagMapper((v) => !v)}
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[11px] font-medium transition-colors ${
              showTagMapper
                ? 'border-sky-500 bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-cyan-300'
                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-sky-400'
            }`}
          >
            <Tags className="w-3 h-3" />
            <span>
              {isEn ? `Tag Mapping (${scadaTagMappings.length})` : `Pemetaan Tag (${scadaTagMappings.length})`}
            </span>
          </button>
        )}
      </div>

      {/* Main Transport Controls */}
      <div className="flex flex-wrap items-center gap-2 text-[11px]">
        {transport === 'simulator' ? (
          <label className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer flex-1 min-w-[200px]">
            <input
              type="checkbox"
              data-testid="scada-sim-anomaly-checkbox"
              checked={Boolean(scadaConfig.simulateAnomaly)}
              onChange={(e) =>
                onChangeScadaConfig({ ...scadaConfig, simulateAnomaly: e.target.checked })
              }
              className="accent-rose-600"
            />
            <span>
              {isEn
                ? 'Inject simulated leak / pressure-drop anomaly'
                : 'Simulasikan anomali kebocoran / penurunan tekanan'}
            </span>
          </label>
        ) : (
          <input
            type="url"
            data-testid="scada-url-input"
            value={scadaConfig.endpointUrl}
            onChange={(e) => onChangeScadaConfig({ ...scadaConfig, endpointUrl: e.target.value })}
            placeholder={
              transport === 'websocket'
                ? 'wss://scada.pdam.local/ws/telemetry'
                : transport === 'mqtt-ws'
                  ? 'wss://broker.emqx.io:8084/mqtt'
                  : 'https://scada.pdam.local/api/telemetry'
            }
            className="flex-1 min-w-[220px] px-2.5 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded"
          />
        )}

        {transport === 'mqtt-ws' && (
          <input
            type="text"
            data-testid="scada-mqtt-topic-input"
            value={scadaConfig.mqttTopic ?? 'indopanet/scada/#'}
            onChange={(e) => onChangeScadaConfig({ ...scadaConfig, mqttTopic: e.target.value })}
            placeholder="indopanet/scada/#"
            title={isEn ? 'MQTT Topic Filter' : 'Filter Topik MQTT'}
            className="w-44 px-2 py-1 font-mono bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded"
          />
        )}

        {transport !== 'websocket' && transport !== 'mqtt-ws' && (
          <label className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span>{isEn ? 'Interval (s):' : 'Interval (dtk):'}</span>
            <input
              type="number"
              data-testid="scada-interval-input"
              min={transport === 'simulator' ? 2 : 5}
              max={3600}
              step={transport === 'simulator' ? 1 : 5}
              value={scadaConfig.intervalSec}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (Number.isFinite(v)) {
                  const minV = transport === 'simulator' ? 2 : 5;
                  onChangeScadaConfig({
                    ...scadaConfig,
                    intervalSec: Math.max(minV, Math.min(3600, Math.round(v))),
                  });
                }
              }}
              className="w-16 px-1.5 py-1 font-mono tabular-nums bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded"
            />
          </label>
        )}

        {onFetchScadaOnce && transport !== 'websocket' && transport !== 'mqtt-ws' && (
          <button
            type="button"
            data-testid="scada-fetch-now-btn"
            disabled={scadaFetching}
            onClick={onFetchScadaOnce}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-sky-400 font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50"
          >
            {scadaFetching && <Loader2 className="w-3 h-3 animate-spin" />}
            {transport === 'simulator'
              ? isEn
                ? 'Emit Sample'
                : 'Kirim Sampel'
              : isEn
                ? 'Pull Now'
                : 'Tarik Sekarang'}
          </button>
        )}

        {onToggleScadaPolling && (
          <button
            type="button"
            data-testid="scada-toggle-poll-btn"
            onClick={onToggleScadaPolling}
            className={`px-2.5 py-1 rounded font-semibold text-white transition-colors ${
              scadaPollingActive
                ? 'bg-rose-600 hover:bg-rose-700'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            {scadaPollingActive
              ? isEn
                ? 'Stop Stream'
                : 'Hentikan'
              : transport === 'simulator'
                ? isEn
                  ? 'Start Simulator'
                  : 'Mulai Simulator'
                : transport === 'websocket'
                  ? isEn
                    ? 'Connect WS'
                    : 'Hubungkan WS'
                  : transport === 'mqtt-ws'
                    ? isEn
                      ? 'Connect MQTT'
                      : 'Hubungkan MQTT'
                    : isEn
                      ? 'Start Polling'
                      : 'Mulai Polling'}
          </button>
        )}
      </div>

      {transport === 'mqtt-ws' && onChangeMqttCredentials && (
        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <input
            type="text"
            value={mqttCredentials?.username ?? ''}
            onChange={(e) =>
              onChangeMqttCredentials({
                username: e.target.value,
                password: mqttCredentials?.password ?? '',
              })
            }
            autoComplete="off"
            placeholder={isEn ? 'Username (optional, session-only)' : 'Username (opsional, memori sesi)'}
            className="w-48 px-2 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded"
          />
          <input
            type="password"
            value={mqttCredentials?.password ?? ''}
            onChange={(e) =>
              onChangeMqttCredentials({
                username: mqttCredentials?.username ?? '',
                password: e.target.value,
              })
            }
            autoComplete="new-password"
            placeholder={isEn ? 'Password (optional, not saved)' : 'Password (opsional, tidak disimpan)'}
            className="w-48 px-2 py-1 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded"
          />
          <span className="text-[10px] text-slate-500 dark:text-slate-400">
            {isEn
              ? 'Native MQTT 3.1.1 over WS · topic: .../node/<id>/<metric>'
              : 'MQTT 3.1.1 native via WS · topik: .../node/<id>/<metric>'}
          </span>
        </div>
      )}

      {/* Tag Mapping Editor */}
      {showTagMapper && onChangeTagMappings && (
        <div
          data-testid="scada-tag-mapper"
          className="rounded border border-slate-200 dark:border-sky-900 bg-white dark:bg-slate-950/60 p-2 space-y-1.5"
        >
          <div className="flex items-center justify-between text-[10.5px]">
            <span className="font-semibold text-slate-700 dark:text-slate-200">
              {isEn
                ? 'Map external SCADA tags to Indopanet asset IDs & convert units'
                : 'Petakan tag sensor SCADA ke ID aset Indopanet & konversi satuan'}
            </span>
            <button
              type="button"
              onClick={handleAddMapping}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-sky-300 dark:border-sky-800 text-sky-700 dark:text-cyan-300 hover:bg-slate-100/80 dark:hover:bg-sky-950/50 font-medium"
            >
              <Plus className="w-3 h-3" />
              <span>{isEn ? 'Add Tag' : 'Tambah Tag'}</span>
            </button>
          </div>
          {scadaTagMappings.length === 0 ? (
            <div className="text-[10.5px] text-slate-500">
              {isEn
                ? 'No mappings defined. Incoming JSON tags matching asset IDs directly still work automatically.'
                : 'Belum ada pemetaan khusus. Tag JSON yang langsung sama dengan ID aset tetap terbaca otomatis.'}
            </div>
          ) : (
            <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
              {scadaTagMappings.map((m) => (
                <div
                  key={m.id}
                  className="grid grid-cols-12 gap-1 items-center text-[10.5px]"
                >
                  <input
                    type="text"
                    value={m.externalTag}
                    onChange={(e) =>
                      onChangeTagMappings(
                        scadaTagMappings.map((x) =>
                          x.id === m.id ? { ...x, externalTag: e.target.value } : x
                        )
                      )
                    }
                    placeholder="PT_01"
                    className="col-span-3 px-1.5 py-0.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  />
                  <select
                    value={`${m.assetKind}:${m.assetId}`}
                    onChange={(e) => {
                      const [kind, ...rest] = e.target.value.split(':');
                      const assetId = rest.join(':');
                      onChangeTagMappings(
                        scadaTagMappings.map((x) =>
                          x.id === m.id
                            ? {
                                ...x,
                                assetKind: kind === 'link' ? 'link' : 'node',
                                assetId,
                                metric: kind === 'link' ? 'flow' : x.metric === 'flow' ? 'pressure' : x.metric,
                              }
                            : x
                        )
                      );
                    }}
                    className="col-span-3 px-1 py-0.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <optgroup label="Nodes">
                      {nodeIds.map((nid) => (
                        <option key={`node:${nid}`} value={`node:${nid}`}>
                          {nid}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Links">
                      {linkIds.map((lid) => (
                        <option key={`link:${lid}`} value={`link:${lid}`}>
                          {lid}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  <select
                    value={m.metric}
                    onChange={(e) =>
                      onChangeTagMappings(
                        scadaTagMappings.map((x) =>
                          x.id === m.id
                            ? { ...x, metric: e.target.value as SensorObservation['metric'] }
                            : x
                        )
                      )
                    }
                    className="col-span-2 px-1 py-0.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    <option value="pressure">{isEn ? 'Pressure' : 'Tekanan'}</option>
                    <option value="flow">{isEn ? 'Flow' : 'Debit'}</option>
                    <option value="level">Level</option>
                    <option value="head">HGL</option>
                  </select>
                  <select
                    value={String(m.unitScale)}
                    onChange={(e) =>
                      onChangeTagMappings(
                        scadaTagMappings.map((x) =>
                          x.id === m.id ? { ...x, unitScale: Number(e.target.value) || 1 } : x
                        )
                      )
                    }
                    className="col-span-3 px-1 py-0.5 font-mono bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded"
                  >
                    {SCADA_UNIT_SCALE_PRESETS.map((p) => (
                      <option key={p.id} value={String(p.scale)}>
                        {isEn ? p.labelEn : p.labelId}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    aria-label={isEn ? 'Remove tag mapping' : 'Hapus pemetaan tag'}
                    onClick={() =>
                      onChangeTagMappings(scadaTagMappings.filter((x) => x.id !== m.id))
                    }
                    className="col-span-1 flex justify-center text-rose-500 hover:text-rose-700"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Status Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
        <span className="font-mono text-slate-500 dark:text-slate-400">
          {transport === 'simulator'
            ? isEn
              ? 'Local-first Digital Twin stream (zero external hardware required).'
              : 'Aliran Digital Twin lokal (tanpa perangkat keras SCADA fisik).'
            : 'JSON: { "readings": [{ "nodeId": "J-1", "metric": "pressure", "value": 24.5 }] }'}
        </span>
        {scadaError ? (
          <span
            data-testid="scada-status-error"
            className="font-medium text-rose-600 dark:text-rose-400"
          >
            {scadaError}
          </span>
        ) : scadaLastSync ? (
          <span
            data-testid="scada-status-ok"
            className="font-mono tabular-nums text-emerald-700 dark:text-emerald-300"
          >
            {isEn ? 'Last sync:' : 'Sinkron terakhir:'} {scadaLastSync} ({scadaLastCount}{' '}
            {isEn ? 'readings' : 'sensor'})
          </span>
        ) : (
          <span className="text-slate-500 dark:text-slate-400">
            {transport === 'websocket'
              ? isEn
                ? 'Enter a ws:// or wss:// telemetry stream URL.'
                : 'Masukkan URL aliran telemetri ws:// atau wss://.'
              : transport === 'mqtt-ws'
                ? isEn
                  ? 'Enter an MQTT-over-WebSocket broker URL (wss://.../mqtt) & topic.'
                  : 'Masukkan URL broker MQTT-over-WebSocket (wss://.../mqtt) & topik.'
                : transport === 'simulator'
                  ? isEn
                    ? 'Click Start Simulator or Emit Sample to stream live readings.'
                    : 'Klik Mulai Simulator atau Kirim Sampel untuk mengalirkan data sensor.'
                  : isEn
                    ? 'Enter an HTTP(S) CORS-enabled SCADA/IoT JSON gateway URL.'
                    : 'Masukkan URL gateway JSON SCADA/IoT HTTP(S) yang mendukung CORS.'}
          </span>
        )}
      </div>
    </div>
  );
};
