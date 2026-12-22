import { SensorObservation } from './types';

export interface ScadaPollingConfig {
  endpointUrl: string;
  intervalSec: number;
  autoRecompute: boolean;
  transport?: 'rest' | 'websocket' | 'mqtt-ws' | 'simulator';
  mqttTopic?: string;
  simulateAnomaly?: boolean;
}

export const MAX_SENSOR_SERIES_POINTS = 60;
export const SCADA_CONFIG_STORAGE_KEY = 'indopanet_scada_polling_v1';

export function createDefaultScadaConfig(): ScadaPollingConfig {
  return {
    endpointUrl: '',
    intervalSec: 30,
    autoRecompute: true,
    transport: 'rest',
    mqttTopic: 'indopanet/scada/#',
    simulateAnomaly: false,
  };
}

export function loadScadaConfig(): ScadaPollingConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultScadaConfig();
    }
    const raw = window.localStorage.getItem(SCADA_CONFIG_STORAGE_KEY);
    if (!raw) return createDefaultScadaConfig();
    const parsed = JSON.parse(raw) as Partial<ScadaPollingConfig>;
    return {
      endpointUrl: typeof parsed.endpointUrl === 'string' ? parsed.endpointUrl : '',
      intervalSec:
        typeof parsed.intervalSec === 'number' && Number.isFinite(parsed.intervalSec)
          ? Math.max(5, Math.min(3600, Math.round(parsed.intervalSec)))
          : 30,
      autoRecompute: typeof parsed.autoRecompute === 'boolean' ? parsed.autoRecompute : true,
      transport:
        parsed.transport === 'websocket' ||
        parsed.transport === 'mqtt-ws' ||
        parsed.transport === 'simulator'
          ? parsed.transport
          : 'rest',
      mqttTopic:
        typeof parsed.mqttTopic === 'string' && parsed.mqttTopic.trim()
          ? parsed.mqttTopic.trim()
          : 'indopanet/scada/#',
      simulateAnomaly: typeof parsed.simulateAnomaly === 'boolean' ? parsed.simulateAnomaly : false,
    };
  } catch {
    return createDefaultScadaConfig();
  }
}

export function saveScadaConfig(cfg: ScadaPollingConfig): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(SCADA_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage quota / privacy errors
  }
}

export function validateScadaEndpointUrl(
  rawUrl: string
): { ok: true; url: string } | { ok: false; reasonId: string; reasonEn: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return {
      ok: false,
      reasonId: 'Masukkan URL endpoint SCADA / IoT terlebih dahulu.',
      reasonEn: 'Please enter a SCADA / IoT endpoint URL first.',
    };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        ok: false,
        reasonId: 'URL harus menggunakan protokol http:// atau https://.',
        reasonEn: 'URL must use http:// or https:// protocol.',
      };
    }
    if (!parsed.hostname) {
      return {
        ok: false,
        reasonId: 'Hostname endpoint tidak valid.',
        reasonEn: 'Endpoint hostname is invalid.',
      };
    }
    return { ok: true, url: parsed.toString() };
  } catch {
    return {
      ok: false,
      reasonId: 'Format URL endpoint tidak valid.',
      reasonEn: 'Invalid endpoint URL format.',
    };
  }
}

type ValidMetric = SensorObservation['metric'];

function normalizeMetric(raw: unknown): ValidMetric {
  const s = String(raw ?? 'pressure').trim().toLowerCase();
  if (s.includes('flow') || s.includes('debit') || s === 'q') return 'flow';
  if (s.includes('head') || s.includes('hgl')) return 'head';
  if (s.includes('level') || s.includes('tma') || s.includes('muka')) return 'level';
  return 'pressure';
}

function normalizeAssetKind(
  raw: unknown,
  metric: ValidMetric,
  hasLinkId: boolean
): SensorObservation['assetKind'] {
  if (hasLinkId) return 'link';
  const s = String(raw ?? '').trim().toLowerCase();
  if (s === 'link' || s === 'pipe' || s === 'pump' || s === 'valve') return 'link';
  if (s === 'node' || s === 'junction' || s === 'tank' || s === 'reservoir') return 'node';
  return metric === 'flow' ? 'link' : 'node';
}

/**
 * Pure parser converting common SCADA / IoT JSON telemetry payloads into
 * validated Indopanet SensorObservation records.
 */
export function parseScadaPayloadToObservations(payload: unknown): SensorObservation[] {
  let list: unknown[] | null = null;
  if (Array.isArray(payload)) {
    list = payload;
  } else if (payload && typeof payload === 'object') {
    const obj = payload as Record<string, unknown>;
    const candidate = obj.observations ?? obj.data ?? obj.readings ?? obj.sensors;
    if (Array.isArray(candidate)) list = candidate;
  }
  if (!list) return [];

  const nowIso = new Date().toISOString();
  const out: SensorObservation[] = [];

  for (let i = 0; i < list.length; i++) {
    const row = list[i];
    if (!row || typeof row !== 'object') continue;
    const rec = row as Record<string, unknown>;

    const linkIdRaw = rec.linkId;
    const assetIdRaw = rec.assetId ?? rec.nodeId ?? linkIdRaw ?? rec.id ?? rec.tag;
    const assetId = typeof assetIdRaw === 'string' || typeof assetIdRaw === 'number'
      ? String(assetIdRaw).trim()
      : '';
    if (!assetId) continue;

    const valRaw = rec.value ?? rec.reading ?? rec.val;
    const value = typeof valRaw === 'number' ? valRaw : Number(valRaw);
    if (!Number.isFinite(value)) continue;

    const metric = normalizeMetric(rec.metric ?? rec.parameter ?? rec.field);
    const assetKind = normalizeAssetKind(
      rec.assetKind ?? rec.kind ?? rec.type,
      metric,
      Boolean(linkIdRaw)
    );
    const timestamp =
      typeof rec.timestamp === 'string' && rec.timestamp.trim()
        ? rec.timestamp.trim()
        : typeof rec.time === 'string' && rec.time.trim()
          ? rec.time.trim()
          : nowIso;
    const id = `scada_${assetKind}_${assetId}_${metric}`;

    out.push({
      id,
      assetKind,
      assetId,
      metric,
      value: Number(value.toFixed(4)),
      timestamp,
    });
  }

  return out;
}

/**
 * Upserts incoming live telemetry rows into existing sensor observations by (assetKind, assetId, metric).
 */
export function mergeScadaObservations(
  existing: SensorObservation[],
  incoming: SensorObservation[],
  maxSeriesPoints = MAX_SENSOR_SERIES_POINTS
): SensorObservation[] {
  const byKey = new Map<string, SensorObservation>();
  for (const obs of existing) {
    byKey.set(`${obs.assetKind}:${obs.assetId}:${obs.metric}`, obs);
  }
  for (const next of incoming) {
    const key = `${next.assetKind}:${next.assetId}:${next.metric}`;
    const prev = byKey.get(key);
    const prevSeries =
      prev?.series && prev.series.length > 0
        ? prev.series
        : prev
          ? [{ timestamp: prev.timestamp, value: prev.value }]
          : [];
    const nextSeries = [
      ...prevSeries,
      { timestamp: next.timestamp, value: next.value },
    ].slice(-Math.max(1, maxSeriesPoints));
    byKey.set(
      key,
      prev
        ? { ...prev, value: next.value, timestamp: next.timestamp, series: nextSeries }
        : { ...next, series: next.series && next.series.length > 0 ? next.series.slice(-maxSeriesPoints) : [{ timestamp: next.timestamp, value: next.value }] }
    );
  }
  return Array.from(byKey.values());
}

/**
 * Fetches telemetry JSON from a validated HTTP(S) SCADA/IoT gateway with timeout.
 */
export async function fetchScadaObservations(
  endpointUrl: string,
  timeoutMs = 10000
): Promise<{ observations: SensorObservation[]; fetchedAt: string }> {
  const check = validateScadaEndpointUrl(endpointUrl);
  if (!check.ok) {
    throw new Error(check.reasonEn);
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(check.url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: ctrl.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} ${res.statusText}`);
    }
    const payload: unknown = await res.json();
    const observations = parseScadaPayloadToObservations(payload);
    return {
      observations,
      fetchedAt: new Date().toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };
  } finally {
    clearTimeout(timer);
  }
}
