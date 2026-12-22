import { SensorObservation } from './types';
import { ScadaAnomaly } from './scadaStreamAdapter';

export const MAX_REPLAY_FRAMES_PER_SESSION = 240;
export const SCADA_REPLAY_DB_NAME = 'indopanet_scada_replay_db_v1';
export const SCADA_REPLAY_STORE_NAME = 'sessions';

export interface ScadaReplayFrame {
  id: string;
  timestampIso: string;
  label: string;
  observations: SensorObservation[];
  anomalyCount: number;
  maxSeverity: 'none' | 'warning' | 'critical';
  topAnomalyTitle?: string;
}

export interface ScadaIncidentSession {
  id: string;
  networkId: string;
  networkName: string;
  title: string;
  transport: string;
  createdAt: string;
  updatedAt: string;
  status: 'recording' | 'completed';
  maxAnomalyCount: number;
  frames: ScadaReplayFrame[];
}

export interface ScadaReplaySummary {
  frameCount: number;
  peakAnomalyCount: number;
  peakAnomalyFrameIndex: number;
  uniqueSensorCount: number;
  durationSec: number;
}

function cloneObservations(observations: SensorObservation[]): SensorObservation[] {
  return observations.map((obs) => ({
    ...obs,
    series: obs.series ? obs.series.map((pt) => ({ ...pt })) : undefined,
  }));
}

export function createScadaIncidentSession(params: {
  networkId: string;
  networkName: string;
  transport: string;
  title?: string;
  nowIso?: string;
}): ScadaIncidentSession {
  const nowIso = params.nowIso ?? new Date().toISOString();
  const timeTag = nowIso.slice(11, 19);
  const title =
    params.title?.trim() ||
    `Sesi Insiden SCADA (${timeTag})`;
  return {
    id: `replay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    networkId: params.networkId,
    networkName: params.networkName,
    title,
    transport: params.transport || 'simulator',
    createdAt: nowIso,
    updatedAt: nowIso,
    status: 'recording',
    maxAnomalyCount: 0,
    frames: [],
  };
}

export function appendFrameToSession(
  session: ScadaIncidentSession,
  observations: SensorObservation[],
  anomalies: ScadaAnomaly[],
  customLabel?: string,
  nowIso?: string
): { session: ScadaIncidentSession; frame: ScadaReplayFrame } {
  const ts = nowIso ?? new Date().toISOString();
  const hasCritical = anomalies.some((a) => a.severity === 'critical');
  const maxSeverity: ScadaReplayFrame['maxSeverity'] = hasCritical
    ? 'critical'
    : anomalies.length > 0
      ? 'warning'
      : 'none';
  const frameNumber = session.frames.length + 1;
  const label =
    customLabel?.trim() ||
    `#${frameNumber} · ${ts.slice(11, 19)}`;

  const frame: ScadaReplayFrame = {
    id: `frame_${frameNumber}_${Date.now()}`,
    timestampIso: ts,
    label,
    observations: cloneObservations(observations),
    anomalyCount: anomalies.length,
    maxSeverity,
    topAnomalyTitle: anomalies[0]?.titleId,
  };

  const nextFrames = [...session.frames, frame].slice(-MAX_REPLAY_FRAMES_PER_SESSION);
  const nextSession: ScadaIncidentSession = {
    ...session,
    updatedAt: ts,
    maxAnomalyCount: Math.max(session.maxAnomalyCount, anomalies.length),
    frames: nextFrames,
  };

  return { session: nextSession, frame };
}

export function stepReplayIndex(
  currentIndex: number,
  totalFrames: number,
  delta: number
): number {
  if (totalFrames <= 0) return 0;
  const next = currentIndex + delta;
  if (next < 0) return 0;
  if (next >= totalFrames) return totalFrames - 1;
  return next;
}

export function computeReplaySummary(session: ScadaIncidentSession): ScadaReplaySummary {
  const frames = session.frames;
  if (frames.length === 0) {
    return {
      frameCount: 0,
      peakAnomalyCount: 0,
      peakAnomalyFrameIndex: 0,
      uniqueSensorCount: 0,
      durationSec: 0,
    };
  }

  let peakAnomalyCount = 0;
  let peakAnomalyFrameIndex = 0;
  const sensorKeys = new Set<string>();

  frames.forEach((f, idx) => {
    if (f.anomalyCount > peakAnomalyCount) {
      peakAnomalyCount = f.anomalyCount;
      peakAnomalyFrameIndex = idx;
    }
    for (const obs of f.observations) {
      sensorKeys.add(`${obs.assetKind}:${obs.assetId}:${obs.metric}`);
    }
  });

  const startMs = Date.parse(frames[0].timestampIso);
  const endMs = Date.parse(frames[frames.length - 1].timestampIso);
  const durationSec =
    Number.isFinite(startMs) && Number.isFinite(endMs) && endMs >= startMs
      ? Math.round((endMs - startMs) / 1000)
      : 0;

  return {
    frameCount: frames.length,
    peakAnomalyCount,
    peakAnomalyFrameIndex,
    uniqueSensorCount: sensorKeys.size,
    durationSec,
  };
}

export function exportIncidentSessionJson(session: ScadaIncidentSession): string {
  return JSON.stringify(
    {
      format: 'indopanet-scada-replay-v1',
      exportedAt: new Date().toISOString(),
      session,
    },
    null,
    2
  );
}

export function parseIncidentSessionJson(raw: string): ScadaIncidentSession | null {
  try {
    const parsed = JSON.parse(raw) as {
      format?: string;
      session?: ScadaIncidentSession;
    } & Partial<ScadaIncidentSession>;

    const candidate = parsed?.session && typeof parsed.session === 'object'
      ? parsed.session
      : parsed;

    if (
      !candidate ||
      typeof candidate.id !== 'string' ||
      !Array.isArray(candidate.frames)
    ) {
      return null;
    }

    return {
      id: candidate.id,
      networkId: typeof candidate.networkId === 'string' ? candidate.networkId : 'imported',
      networkName: typeof candidate.networkName === 'string' ? candidate.networkName : 'Imported Network',
      title: typeof candidate.title === 'string' ? candidate.title : 'Imported SCADA Session',
      transport: typeof candidate.transport === 'string' ? candidate.transport : 'replay',
      createdAt: typeof candidate.createdAt === 'string' ? candidate.createdAt : new Date().toISOString(),
      updatedAt: typeof candidate.updatedAt === 'string' ? candidate.updatedAt : new Date().toISOString(),
      status: candidate.status === 'recording' ? 'recording' : 'completed',
      maxAnomalyCount:
        typeof candidate.maxAnomalyCount === 'number' && Number.isFinite(candidate.maxAnomalyCount)
          ? candidate.maxAnomalyCount
          : Math.max(0, ...candidate.frames.map((f) => f.anomalyCount || 0)),
      frames: candidate.frames.slice(-MAX_REPLAY_FRAMES_PER_SESSION),
    };
  } catch {
    return null;
  }
}

/* ============================================================================
   IndexedDB Storage with In-Memory Fallback (Offline-First & SSR/Test-Safe)
   ============================================================================ */

const memoryFallbackStore = new Map<string, ScadaIncidentSession>();

function hasIndexedDb(): boolean {
  try {
    return typeof indexedDB !== 'undefined' && indexedDB !== null;
  } catch {
    return false;
  }
}

function openReplayDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(SCADA_REPLAY_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(SCADA_REPLAY_STORE_NAME)) {
        db.createObjectStore(SCADA_REPLAY_STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open SCADA replay IndexedDB'));
  });
}

export async function saveReplaySession(session: ScadaIncidentSession): Promise<void> {
  const clone: ScadaIncidentSession = {
    ...session,
    frames: session.frames.map((f) => ({
      ...f,
      observations: cloneObservations(f.observations),
    })),
  };

  if (!hasIndexedDb()) {
    memoryFallbackStore.set(clone.id, clone);
    return;
  }

  try {
    let db: IDBDatabase | null = null;
    try {
      db = await openReplayDb();
      const activeDb = db;
      await new Promise<void>((resolve, reject) => {
        const tx = activeDb.transaction(SCADA_REPLAY_STORE_NAME, 'readwrite');
        tx.objectStore(SCADA_REPLAY_STORE_NAME).put(clone);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
        tx.onabort = () => reject(tx.error ?? new Error('IndexedDB write aborted'));
      });
    } finally {
      db?.close();
    }
  } catch {
    memoryFallbackStore.set(clone.id, clone);
  }
}

export async function listReplaySessions(networkId?: string): Promise<ScadaIncidentSession[]> {
  let all: ScadaIncidentSession[] = [];
  if (!hasIndexedDb()) {
    all = Array.from(memoryFallbackStore.values());
  } else {
    let db: IDBDatabase | null = null;
    try {
      db = await openReplayDb();
      const activeDb = db;
      all = await new Promise<ScadaIncidentSession[]>((resolve, reject) => {
        const tx = activeDb.transaction(SCADA_REPLAY_STORE_NAME, 'readonly');
        const req = tx.objectStore(SCADA_REPLAY_STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result as ScadaIncidentSession[]) ?? []);
        req.onerror = () => reject(req.error ?? new Error('IndexedDB read failed'));
        tx.onabort = () => reject(tx.error ?? new Error('IndexedDB read aborted'));
      });
    } catch {
      all = Array.from(memoryFallbackStore.values());
    } finally {
      db?.close();
    }
  }

  const filtered = networkId
    ? all.filter((s) => s.networkId === networkId)
    : all;

  return filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function deleteReplaySession(sessionId: string): Promise<void> {
  memoryFallbackStore.delete(sessionId);
  if (!hasIndexedDb()) return;
  let db: IDBDatabase | null = null;
  try {
    db = await openReplayDb();
    const activeDb = db;
    await new Promise<void>((resolve, reject) => {
      const tx = activeDb.transaction(SCADA_REPLAY_STORE_NAME, 'readwrite');
      tx.objectStore(SCADA_REPLAY_STORE_NAME).delete(sessionId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB delete failed'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB delete aborted'));
    });
  } catch {
    // Ignore storage delete errors
  } finally {
    db?.close();
  }
}

export async function clearAllReplaySessions(): Promise<void> {
  memoryFallbackStore.clear();
  if (!hasIndexedDb()) return;
  let db: IDBDatabase | null = null;
  try {
    db = await openReplayDb();
    const activeDb = db;
    await new Promise<void>((resolve, reject) => {
      const tx = activeDb.transaction(SCADA_REPLAY_STORE_NAME, 'readwrite');
      tx.objectStore(SCADA_REPLAY_STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB clear failed'));
      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB clear aborted'));
    });
  } catch {
    // Ignore
  } finally {
    db?.close();
  }
}
