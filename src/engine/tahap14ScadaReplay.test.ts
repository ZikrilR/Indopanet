import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_REPLAY_FRAMES_PER_SESSION,
  appendFrameToSession,
  clearAllReplaySessions,
  computeReplaySummary,
  createScadaIncidentSession,
  deleteReplaySession,
  exportIncidentSessionJson,
  listReplaySessions,
  parseIncidentSessionJson,
  saveReplaySession,
  stepReplayIndex,
} from './scadaReplay';
import { SensorObservation } from './types';
import { ScadaAnomaly } from './scadaStreamAdapter';

describe('Tahap 14: SCADA Incident Recording & Time-Travel Replay', () => {
  beforeEach(async () => {
    await clearAllReplaySessions();
  });

  it('appends deep-cloned frames, tracks peak anomalies, and enforces frame cap', () => {
    let session = createScadaIncidentSession({
      networkId: 'net-1',
      networkName: 'Demo SCADA',
      transport: 'simulator',
      title: 'Kebocoran Pipa Utama',
      nowIso: '2026-12-21T08:00:00.000Z',
    });

    const obs: SensorObservation[] = [
      {
        id: 'scada_node_J-1_pressure',
        assetKind: 'node',
        assetId: 'J-1',
        metric: 'pressure',
        value: 24.5,
        timestamp: '2026-12-21T08:00:05.000Z',
      },
    ];
    const anom: ScadaAnomaly[] = [
      {
        id: 'anom-1',
        observationId: 'scada_node_J-1_pressure',
        assetKind: 'node',
        assetId: 'J-1',
        metric: 'pressure',
        kind: 'leak_or_closed_valve',
        severity: 'critical',
        titleId: 'Tekanan Kritis J-1',
        titleEn: 'Critical Pressure J-1',
        detailId: 'Drop > 8 m',
        detailEn: 'Drop > 8 m',
        observed: 12,
        simulated: 24,
        residual: -12,
      },
    ];

    const appended = appendFrameToSession(session, obs, anom, undefined, '2026-12-21T08:00:05.000Z');
    session = appended.session;
    // Mutate input array to verify isolation
    obs[0].value = 999;

    assert.equal(session.frames.length, 1);
    assert.equal(session.frames[0].observations[0].value, 24.5);
    assert.equal(session.frames[0].maxSeverity, 'critical');
    assert.equal(session.maxAnomalyCount, 1);

    // Append past cap
    for (let i = 0; i < MAX_REPLAY_FRAMES_PER_SESSION + 5; i++) {
      session = appendFrameToSession(session, obs, [], undefined, `2026-12-21T08:01:${String(i % 60).padStart(2, '0')}.000Z`).session;
    }
    assert.equal(session.frames.length, MAX_REPLAY_FRAMES_PER_SESSION);
  });

  it('computes summary, steps frame indices safely, and round-trips JSON export/import', () => {
    let session = createScadaIncidentSession({
      networkId: 'net-2',
      networkName: 'Zona Timur',
      transport: 'mqtt-ws',
      nowIso: '2026-12-21T10:00:00.000Z',
    });

    session = appendFrameToSession(
      session,
      [{ id: 'o1', assetKind: 'node', assetId: 'J-1', metric: 'pressure', value: 25, timestamp: '2026-12-21T10:00:00.000Z' }],
      [],
      'Baseline',
      '2026-12-21T10:00:00.000Z'
    ).session;
    session = appendFrameToSession(
      session,
      [{ id: 'o1', assetKind: 'node', assetId: 'J-1', metric: 'pressure', value: 10, timestamp: '2026-12-21T10:00:30.000Z' }],
      [
        {
          id: 'a1',
          observationId: 'o1',
          assetKind: 'node',
          assetId: 'J-1',
          metric: 'pressure',
          kind: 'leak_or_closed_valve',
          severity: 'warning',
          titleId: 'Drop J-1',
          titleEn: 'Drop J-1',
          detailId: 'Drop',
          detailEn: 'Drop',
          observed: 10,
          simulated: 25,
          residual: -15,
        },
      ],
      'Insiden',
      '2026-12-21T10:00:30.000Z'
    ).session;

    const summary = computeReplaySummary(session);
    assert.equal(summary.frameCount, 2);
    assert.equal(summary.peakAnomalyCount, 1);
    assert.equal(summary.peakAnomalyFrameIndex, 1);
    assert.equal(summary.uniqueSensorCount, 1);
    assert.equal(summary.durationSec, 30);

    assert.equal(stepReplayIndex(0, 2, -1), 0);
    assert.equal(stepReplayIndex(0, 2, 1), 1);
    assert.equal(stepReplayIndex(1, 2, 1), 1);

    const json = exportIncidentSessionJson(session);
    const parsed = parseIncidentSessionJson(json);
    assert.ok(parsed);
    assert.equal(parsed.id, session.id);
    assert.equal(parsed.frames.length, 2);
    assert.equal(parseIncidentSessionJson('{bad json'), null);
  });

  it('persists, lists by network, and deletes replay sessions via storage adapter', async () => {
    const s1 = createScadaIncidentSession({
      networkId: 'net-A',
      networkName: 'A',
      transport: 'simulator',
      nowIso: '2026-12-21T09:00:00.000Z',
    });
    const s2 = createScadaIncidentSession({
      networkId: 'net-B',
      networkName: 'B',
      transport: 'rest',
      nowIso: '2026-12-21T09:05:00.000Z',
    });

    await saveReplaySession(s1);
    await saveReplaySession(s2);

    const all = await listReplaySessions();
    assert.equal(all.length, 2);
    assert.equal(all[0].id, s2.id, 'most recently updated first');

    const onlyA = await listReplaySessions('net-A');
    assert.equal(onlyA.length, 1);
    assert.equal(onlyA[0].id, s1.id);

    await deleteReplaySession(s1.id);
    const afterDelete = await listReplaySessions();
    assert.equal(afterDelete.length, 1);
    assert.equal(afterDelete[0].id, s2.id);
  });
});
