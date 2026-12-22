import {
  CalibrationComparisonRow,
  HydraulicNetwork,
  SensorObservation,
  SimulationResult,
  TankNode,
} from './types';
import { parseScadaPayloadToObservations } from './scadaPolling';

export type ScadaTransportMode = 'rest' | 'websocket' | 'mqtt-ws' | 'simulator';

export interface ScadaTagMapping {
  id: string;
  externalTag: string;
  assetKind: 'node' | 'link';
  assetId: string;
  metric: SensorObservation['metric'];
  unitScale: number;
  offset: number;
  enabled: boolean;
}

export const SCADA_TAG_MAPPINGS_STORAGE_KEY = 'indopanet_scada_tag_mappings_v1';

export const SCADA_UNIT_SCALE_PRESETS = [
  { id: 'none', labelId: 'Asli (×1)', labelEn: 'Native (×1)', scale: 1 },
  { id: 'bar-to-m', labelId: 'bar → m (×10.197)', labelEn: 'bar → m (×10.197)', scale: 10.1972 },
  { id: 'psi-to-m', labelId: 'psi → m (×0.703)', labelEn: 'psi → m (×0.703)', scale: 0.70307 },
  { id: 'kpa-to-m', labelId: 'kPa → m (×0.102)', labelEn: 'kPa → m (×0.102)', scale: 0.10197 },
  { id: 'cmh-to-lps', labelId: 'm³/jam → L/s (×0.278)', labelEn: 'm³/h → L/s (×0.278)', scale: 0.27778 },
] as const;

export type ScadaAnomalyKind =
  | 'negative_pressure'
  | 'leak_or_closed_valve'
  | 'flow_surge'
  | 'tank_level_drift'
  | 'head_mismatch';

export interface ScadaAnomaly {
  id: string;
  observationId: string;
  assetKind: 'node' | 'link';
  assetId: string;
  metric: SensorObservation['metric'];
  kind: ScadaAnomalyKind;
  severity: 'critical' | 'warning';
  observed: number;
  simulated: number;
  residual: number;
  titleId: string;
  titleEn: string;
  detailId: string;
  detailEn: string;
}

export interface ScadaAnomalyThresholds {
  pressureDropM?: number;
  flowSurgePct?: number;
  minFlowDelta?: number;
  tankLevelDriftM?: number;
  headMismatchM?: number;
}

export function loadScadaTagMappings(): ScadaTagMapping[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(SCADA_TAG_MAPPINGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((m): m is ScadaTagMapping => Boolean(m && typeof m.externalTag === 'string' && typeof m.assetId === 'string'))
      .map((m) => ({
        id: String(m.id || `tag_${m.externalTag}`),
        externalTag: m.externalTag.trim(),
        assetKind: m.assetKind === 'link' ? 'link' : 'node',
        assetId: m.assetId.trim(),
        metric:
          m.metric === 'flow' || m.metric === 'head' || m.metric === 'level'
            ? m.metric
            : 'pressure',
        unitScale: Number.isFinite(Number(m.unitScale)) && Number(m.unitScale) !== 0 ? Number(m.unitScale) : 1,
        offset: Number.isFinite(Number(m.offset)) ? Number(m.offset) : 0,
        enabled: m.enabled !== false,
      }));
  } catch {
    return [];
  }
}

export function saveScadaTagMappings(mappings: ScadaTagMapping[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SCADA_TAG_MAPPINGS_STORAGE_KEY, JSON.stringify(mappings));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

export function validateScadaWebSocketUrl(
  rawUrl: string
): { ok: true; url: string } | { ok: false; reasonId: string; reasonEn: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      ok: false,
      reasonId: 'Masukkan URL WebSocket SCADA (ws:// atau wss://) terlebih dahulu.',
      reasonEn: 'Please enter a SCADA WebSocket URL (ws:// or wss://) first.',
    };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'ws:' && parsed.protocol !== 'wss:') {
      return {
        ok: false,
        reasonId: 'URL WebSocket harus menggunakan protokol ws:// atau wss://.',
        reasonEn: 'WebSocket URL must use ws:// or wss:// protocol.',
      };
    }
    if (!parsed.hostname) {
      return {
        ok: false,
        reasonId: 'Hostname WebSocket tidak valid.',
        reasonEn: 'WebSocket hostname is invalid.',
      };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return {
      ok: false,
      reasonId: 'Format URL WebSocket tidak valid.',
      reasonEn: 'Invalid WebSocket URL format.',
    };
  }
}

/**
 * Remaps external hardware sensor tags (e.g. PT_DAGO_01) onto Indopanet node/link IDs
 * and applies linear unit scaling (e.g. bar -> m, m³/h -> L/s) + zero offset.
 */
export function applyTagMappingsAndConvert(
  observations: SensorObservation[],
  mappings: ScadaTagMapping[]
): SensorObservation[] {
  const active = mappings.filter((m) => m.enabled && m.externalTag.trim() && m.assetId.trim());
  if (active.length === 0) return observations;

  const byTag = new Map<string, ScadaTagMapping>();
  for (const m of active) {
    byTag.set(m.externalTag.trim().toLowerCase(), m);
  }

  return observations.map((obs) => {
    const hit = byTag.get(obs.assetId.trim().toLowerCase());
    if (!hit) return obs;
    const rawVal = Number(obs.value);
    if (!Number.isFinite(rawVal)) return obs;
    const converted = Number((rawVal * hit.unitScale + hit.offset).toFixed(4));
    return {
      ...obs,
      id: `scada_${hit.assetKind}_${hit.assetId}_${hit.metric}`,
      assetKind: hit.assetKind,
      assetId: hit.assetId,
      metric: hit.metric,
      value: converted,
    };
  });
}

/**
 * Generates realistic live telemetry observations from the active simulation (or topology)
 * so Digital Twin monitoring, sparklines, anomaly banners, and Auto-Calibration can be
 * tested locally without physical SCADA hardware.
 */
export function generateSimulatedScadaReadings(
  network: HydraulicNetwork,
  simResult: SimulationResult | null,
  timestepIndex: number,
  options?: {
    tick?: number;
    simulateAnomaly?: boolean;
    maxNodeSensors?: number;
    maxLinkSensors?: number;
  }
): SensorObservation[] {
  const tick = options?.tick ?? 0;
  const simulateAnomaly = options?.simulateAnomaly ?? false;
  const maxNodes = options?.maxNodeSensors ?? 4;
  const maxLinks = options?.maxLinkSensors ?? 2;
  const ts = simResult?.timesteps[timestepIndex] ?? simResult?.timesteps[0];
  const nowLabel = new Date().toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const out: SensorObservation[] = [];
  const junctions = Object.values(network.nodes)
    .filter((n) => n.type === 'junction' && n.enabled !== false)
    .slice(0, maxNodes);

  junctions.forEach((node, idx) => {
    const basePressure = ts?.nodes[node.id]?.pressure ?? 22 + idx * 1.5;
    // Deterministic smooth wave + subtle drift so trend sparklines look crisp and repeatable
    const wave = Math.sin((tick + idx * 1.3) * 0.85) * 0.45;
    // When simulateAnomaly is active, inject realistic leakage / closed-valve drop on the last monitored junction
    const anomalyDrop = simulateAnomaly && idx === junctions.length - 1 ? 5.8 + Math.max(0, Math.sin(tick * 0.6)) * 1.4 : 0;
    const value = Number((basePressure + wave - anomalyDrop).toFixed(2));
    out.push({
      id: `scada_node_${node.id}_pressure`,
      assetKind: 'node',
      assetId: node.id,
      metric: 'pressure',
      value,
      timestamp: nowLabel,
    });
  });

  const tanks = Object.values(network.nodes)
    .filter((n): n is TankNode => n.type === 'tank' && n.enabled !== false)
    .slice(0, 1);
  tanks.forEach((tank, idx) => {
    const simHead = ts?.nodes[tank.id]?.head;
    const baseLevel =
      typeof simHead === 'number' && Number.isFinite(simHead)
        ? Math.max(0, simHead - tank.elevation)
        : tank.initLevel;
    const wave = Math.sin((tick + idx) * 0.5) * 0.08;
    out.push({
      id: `scada_node_${tank.id}_level`,
      assetKind: 'node',
      assetId: tank.id,
      metric: 'level',
      value: Number(Math.max(0, baseLevel + wave).toFixed(2)),
      timestamp: nowLabel,
    });
  });

  const pipes = Object.values(network.links)
    .filter((l) => l.type === 'pipe' && l.enabled !== false)
    .slice(0, maxLinks);
  pipes.forEach((pipe, idx) => {
    const baseFlow = Math.abs(ts?.links[pipe.id]?.flow ?? 8 + idx * 2.5);
    const wave = Math.cos((tick + idx * 1.1) * 0.75) * Math.max(0.15, baseFlow * 0.03);
    const surge = simulateAnomaly && idx === 0 ? Math.max(2.5, baseFlow * 0.42) : 0;
    out.push({
      id: `scada_link_${pipe.id}_flow`,
      assetKind: 'link',
      assetId: pipe.id,
      metric: 'flow',
      value: Number(Math.max(0, baseFlow + wave + surge).toFixed(2)),
      timestamp: nowLabel,
    });
  });

  return out;
}

/**
 * Detects real-time hydraulic anomalies by comparing observed SCADA readings
 * against simulated EPANET values.
 */
export function detectScadaAnomalies(
  comparisons: CalibrationComparisonRow[],
  thresholds: ScadaAnomalyThresholds = {}
): ScadaAnomaly[] {
  const pressureDropM = thresholds.pressureDropM ?? 3.0;
  const flowSurgePct = thresholds.flowSurgePct ?? 25;
  const minFlowDelta = thresholds.minFlowDelta ?? 1.0;
  const tankLevelDriftM = thresholds.tankLevelDriftM ?? 0.5;
  const headMismatchM = thresholds.headMismatchM ?? 3.5;

  const anomalies: ScadaAnomaly[] = [];

  for (const row of comparisons) {
    if (!Number.isFinite(row.observed) || !Number.isFinite(row.simulated)) continue;

    if (row.metric === 'pressure') {
      if (row.observed < 0) {
        anomalies.push({
          id: `anom_neg_${row.observationId}`,
          observationId: row.observationId,
          assetKind: row.assetKind,
          assetId: row.assetId,
          metric: row.metric,
          kind: 'negative_pressure',
          severity: 'critical',
          observed: row.observed,
          simulated: row.simulated,
          residual: row.residual,
          titleId: `Tekanan negatif di ${row.assetId} (${row.observed.toFixed(1)} m)`,
          titleEn: `Negative pressure at ${row.assetId} (${row.observed.toFixed(1)} m)`,
          detailId: 'Risiko kavitasi atau intrusi kontaminan. Periksa suplai pompa dan pipa transmisi hulu.',
          detailEn: 'Cavitation or backflow contamination risk. Check pump supply and upstream main.',
        });
      } else if (row.residual >= pressureDropM) {
        const isCritical = row.residual >= pressureDropM * 1.6;
        anomalies.push({
          id: `anom_drop_${row.observationId}`,
          observationId: row.observationId,
          assetKind: row.assetKind,
          assetId: row.assetId,
          metric: row.metric,
          kind: 'leak_or_closed_valve',
          severity: isCritical ? 'critical' : 'warning',
          observed: row.observed,
          simulated: row.simulated,
          residual: row.residual,
          titleId: `Penurunan tekanan di ${row.assetId} (-${row.residual.toFixed(1)} m)`,
          titleEn: `Pressure drop at ${row.assetId} (-${row.residual.toFixed(1)} m)`,
          detailId: 'Indikasi kebocoran pipa/NRW atau katup tertutup parsial. Pertimbangkan kalibrasi ulang.',
          detailEn: 'Possible pipe leakage/NRW or partially closed valve. Consider recalibration.',
        });
      }
    } else if (row.metric === 'flow') {
      const obsAbs = Math.abs(row.observed);
      const simAbs = Math.abs(row.simulated);
      const excess = obsAbs - simAbs;
      const pct = simAbs > 0.1 ? (excess / simAbs) * 100 : excess > minFlowDelta ? 100 : 0;
      if (excess >= minFlowDelta && pct >= flowSurgePct) {
        anomalies.push({
          id: `anom_surge_${row.observationId}`,
          observationId: row.observationId,
          assetKind: row.assetKind,
          assetId: row.assetId,
          metric: row.metric,
          kind: 'flow_surge',
          severity: pct >= 45 ? 'critical' : 'warning',
          observed: row.observed,
          simulated: row.simulated,
          residual: row.residual,
          titleId: `Lonjakan debit di ${row.assetId} (+${excess.toFixed(2)} / +${Math.round(pct)}%)`,
          titleEn: `Flow surge at ${row.assetId} (+${excess.toFixed(2)} / +${Math.round(pct)}%)`,
          detailId: 'Indikasi pipa pecah, kebocoran aktif, atau peningkatan demand tak terduga.',
          detailEn: 'Possible main break, active leakage, or unexpected demand spike.',
        });
      }
    } else if (row.metric === 'level') {
      if (Math.abs(row.residual) >= tankLevelDriftM) {
        anomalies.push({
          id: `anom_lvl_${row.observationId}`,
          observationId: row.observationId,
          assetKind: row.assetKind,
          assetId: row.assetId,
          metric: row.metric,
          kind: 'tank_level_drift',
          severity: Math.abs(row.residual) >= tankLevelDriftM * 2 ? 'critical' : 'warning',
          observed: row.observed,
          simulated: row.simulated,
          residual: row.residual,
          titleId: `Selisih level tangki ${row.assetId} (${row.residual > 0 ? '+' : ''}${row.residual.toFixed(2)} m)`,
          titleEn: `Tank level drift at ${row.assetId} (${row.residual > 0 ? '+' : ''}${row.residual.toFixed(2)} m)`,
          detailId: 'Level aktual tangki berbeda dari simulasi. Periksa jadwal pompa atau katup masuk.',
          detailEn: 'Measured tank level diverges from simulation. Check pump schedule or inlet valve.',
        });
      }
    } else if (row.metric === 'head' && Math.abs(row.residual) >= headMismatchM) {
      anomalies.push({
        id: `anom_head_${row.observationId}`,
        observationId: row.observationId,
        assetKind: row.assetKind,
        assetId: row.assetId,
        metric: row.metric,
        kind: 'head_mismatch',
        severity: 'warning',
        observed: row.observed,
        simulated: row.simulated,
        residual: row.residual,
        titleId: `Deviasi HGL di ${row.assetId} (${row.residual > 0 ? '+' : ''}${row.residual.toFixed(1)} m)`,
        titleEn: `HGL mismatch at ${row.assetId} (${row.residual > 0 ? '+' : ''}${row.residual.toFixed(1)} m)`,
        detailId: 'Tinggi tekan hidrolik berbeda signifikan dari model.',
        detailEn: 'Hydraulic grade line differs significantly from the model.',
      });
    }
  }

  return anomalies.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'critical' ? -1 : 1;
    return Math.abs(b.residual) - Math.abs(a.residual);
  });
}

export interface ScadaWsClientHandle {
  close: () => void;
}

/**
 * Lightweight native WebSocket telemetry client with clean teardown & bounded reconnect.
 * Supports raw JSON arrays, `{ readings: [...] }`, `{ observations: [...] }`, or single observation objects.
 */
export function createScadaWebSocketClient(opts: {
  url: string;
  onObservations: (obs: SensorObservation[]) => void;
  onStatus?: (state: 'connecting' | 'connected' | 'reconnecting' | 'closed' | 'error', detail?: string) => void;
  maxReconnects?: number;
}): ScadaWsClientHandle {
  const maxReconnects = opts.maxReconnects ?? 4;
  let closedByUser = false;
  let attempts = 0;
  let socket: WebSocket | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

  const connect = () => {
    if (closedByUser) return;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    opts.onStatus?.(attempts === 0 ? 'connecting' : 'reconnecting');
    try {
      socket = new WebSocket(opts.url);
    } catch (err) {
      opts.onStatus?.('error', err instanceof Error ? err.message : 'WebSocket open failed');
      return;
    }

    socket.onopen = () => {
      attempts = 0;
      opts.onStatus?.('connected');
    };

    socket.onmessage = (event) => {
      try {
        const raw = typeof event.data === 'string' ? JSON.parse(event.data) : null;
        if (!raw) return;
        const normalized = Array.isArray(raw)
          ? raw
          : typeof raw === 'object' && ('readings' in raw || 'observations' in raw || 'data' in raw || 'sensors' in raw)
            ? raw
            : [raw];
        const parsed = parseScadaPayloadToObservations(normalized);
        if (parsed.length > 0) {
          opts.onObservations(parsed);
        }
      } catch {
        // Skip malformed non-JSON frames safely
      }
    };

    socket.onerror = () => {
      opts.onStatus?.('error', 'WebSocket connection error');
    };

    socket.onclose = () => {
      socket = null;
      if (closedByUser) {
        opts.onStatus?.('closed');
        return;
      }
      if (attempts < maxReconnects) {
        attempts += 1;
        const delayMs = Math.min(10000, 1000 * Math.pow(2, attempts - 1));
        opts.onStatus?.('reconnecting', `Retry ${attempts}/${maxReconnects}`);
        reconnectTimer = setTimeout(connect, delayMs);
      } else {
        opts.onStatus?.('error', 'Disconnected after max retries');
      }
    };
  };

  connect();

  return {
    close: () => {
      closedByUser = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      try {
        socket?.close();
      } catch {
        // Ignore close error
      }
      socket = null;
    },
  };
}
