import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyNetworkPatchesWithConflictResolution,
  COLLAB_LOCK_TTL_MS,
  computeNetworkDiff,
  createRevisionSnapshot,
  deserializePatchOps,
  formatFirestoreCollabError,
  getActiveAssetLocks,
  isDesktopUserAgent,
  isPopupBlockedErrorMessage,
  isRedirectSessionLostErrorMessage,
  isUnauthorizedDomainErrorMessage,
  isValidCollabId,
  isValidGeoLatLng,
  parseFirebaseAuthErrorCode,
  pickCollaboratorColor,
  RemotePresence,
  restoreNetworkFromRevision,
  sanitizeCollabId,
  serializePatchOps,
  summarizeDiffOps,
} from './cloudCollabSync';
import { resolveFirebaseClientConfig } from '../services/firebaseCollabService';
import { HydraulicNetwork } from './types';
import { createDefaultOptions } from './inpParser';

function makeBaseNetwork(): HydraulicNetwork {
  return {
    id: 'collab-test-net',
    name: 'Test Collab Network',
    description: 'Unit test fixture',
    nodes: {
      'R-1': { id: 'R-1', type: 'reservoir', lat: -6.2, lng: 106.8, elevation: 10, head: 45 },
      'J-1': { id: 'J-1', type: 'junction', lat: -6.201, lng: 106.801, elevation: 12, baseDemand: 2.5 },
      'J-2': { id: 'J-2', type: 'junction', lat: -6.202, lng: 106.802, elevation: 11, baseDemand: 1.5 },
      'J-3': { id: 'J-3', type: 'junction', lat: -6.203, lng: 106.803, elevation: 10, baseDemand: 0.8 },
    },
    links: {
      'P-1': {
        id: 'P-1',
        type: 'pipe',
        fromNode: 'R-1',
        toNode: 'J-1',
        vertices: [],
        length: 160,
        diameter: 200,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
      },
      'P-2': {
        id: 'P-2',
        type: 'pipe',
        fromNode: 'J-1',
        toNode: 'J-2',
        vertices: [],
        length: 160,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
      },
    },
    patterns: {},
    curves: {},
    controls: [],
    options: createDefaultOptions(),
  };
}

describe('Tahap 6 — Cloud Collaboration Sync Engine', () => {
  it('computes granular per-asset diff without sending untouched assets', () => {
    const prev = makeBaseNetwork();
    const next = JSON.parse(JSON.stringify(prev)) as HydraulicNetwork;
    if (next.nodes['J-1'].type === 'junction') {
      next.nodes['J-1'].baseDemand = 4.2;
    }

    const ops = computeNetworkDiff(prev, next, {
      authorId: 'user-a',
      authorName: 'Engineer A',
      baseVersion: 1,
      nowMs: 1000,
    });

    assert.equal(ops.length, 1);
    assert.equal(ops[0].opType, 'upsert_node');
    assert.equal(ops[0].assetId, 'J-1');
    assert.equal(summarizeDiffOps(ops, 'id'), '1 node');

    const roundtrip = deserializePatchOps(serializePatchOps(ops));
    assert.equal(roundtrip.length, 1);
    assert.equal(roundtrip[0].assetId, 'J-1');
  });

  it('prevents orphan links on delete-vs-connect conflict', () => {
    const base = makeBaseNetwork();
    // Engineer A deletes J-2 while Engineer B concurrently connects new pipe P-99 to J-2
    const ops = [
      {
        id: 'op-del-j2',
        opType: 'delete_node' as const,
        assetId: 'J-2',
        authorId: 'user-a',
        authorName: 'Engineer A',
        baseVersion: 1,
        clientTimestampMs: 2000,
      },
      {
        id: 'op-add-p99',
        opType: 'upsert_link' as const,
        assetId: 'P-99',
        data: {
          id: 'P-99',
          type: 'pipe',
          fromNode: 'J-2',
          toNode: 'J-3',
          vertices: [],
          length: 140,
          diameter: 100,
          roughness: 130,
          minorLoss: 0,
          status: 'Open',
        },
        authorId: 'user-b',
        authorName: 'Engineer B',
        baseVersion: 1,
        clientTimestampMs: 2050,
      },
    ];

    const res = applyNetworkPatchesWithConflictResolution(base, ops);
    assert.ok(res.network.nodes['J-2'], 'J-2 must be preserved because P-2 and P-99 reference it');
    assert.ok(res.network.links['P-99'], 'P-99 should be applied cleanly with valid endpoints');
    assert.ok(
      res.conflicts.some((c) => c.reason === 'delete_vs_connect' && c.resolution === 'preserved_node_for_link'),
      'Conflict log must record delete-vs-connect protection'
    );
  });

  it('quarantines incoming links whose endpoints do not exist', () => {
    const base = makeBaseNetwork();
    const res = applyNetworkPatchesWithConflictResolution(base, [
      {
        id: 'op-bad-link',
        opType: 'upsert_link',
        assetId: 'P-BAD',
        data: {
          id: 'P-BAD',
          type: 'pipe',
          fromNode: 'MISSING-1',
          toNode: 'J-1',
          vertices: [],
          length: 100,
          diameter: 100,
          roughness: 130,
          minorLoss: 0,
          status: 'Open',
        },
        authorId: 'user-b',
        authorName: 'Engineer B',
        baseVersion: 1,
        clientTimestampMs: 3000,
      },
    ]);

    assert.equal(res.network.links['P-BAD'], undefined);
    assert.ok(res.conflicts.some((c) => c.resolution === 'quarantined_orphan_link'));
  });

  it('respects local last-write-wins timestamp for concurrent node edits', () => {
    const base = makeBaseNetwork();
    const res = applyNetworkPatchesWithConflictResolution(
      base,
      [
        {
          id: 'op-stale',
          opType: 'upsert_node',
          assetId: 'J-1',
          data: { ...base.nodes['J-1'], elevation: 99 },
          authorId: 'user-b',
          authorName: 'Engineer B',
          baseVersion: 1,
          clientTimestampMs: 1000,
        },
      ],
      { localLastEditedMs: { 'J-1': 5000 }, localAuthorId: 'user-a' }
    );

    assert.equal(res.network.nodes['J-1'].elevation, 12);
    assert.ok(res.conflicts.some((c) => c.reason === 'concurrent_edit'));
  });

  it('filters expired asset locks and excludes self locks', () => {
    const now = 100_000;
    const presences: RemotePresence[] = [
      {
        userId: 'self',
        displayName: 'Me',
        color: '#000',
        lat: -6.2,
        lng: 106.8,
        lockedAssetId: 'P-1',
        updatedAtMs: now,
      },
      {
        userId: 'peer-active',
        displayName: 'Budi',
        color: pickCollaboratorColor('peer-active'),
        lat: -6.2,
        lng: 106.8,
        lockedAssetId: 'P-2',
        updatedAtMs: now - 10_000,
      },
      {
        userId: 'peer-expired',
        displayName: 'Siti',
        color: pickCollaboratorColor('peer-expired'),
        lat: -6.2,
        lng: 106.8,
        lockedAssetId: 'J-1',
        updatedAtMs: now - COLLAB_LOCK_TTL_MS - 5000,
      },
    ];

    const locks = getActiveAssetLocks(presences, 'self', now);
    assert.equal(locks.length, 1);
    assert.equal(locks[0].assetId, 'P-2');
    assert.equal(locks[0].ownerName, 'Budi');
  });

  it('creates and restores named revision snapshots cleanly', () => {
    const base = makeBaseNetwork();
    const rev = createRevisionSnapshot('proj-1', base, {
      label: 'Rev 1.0 Baseline',
      notes: 'Sebelum perubahan diameter',
      authorId: 'u1',
      authorName: 'Engineer A',
      nowMs: 123456,
    });
    assert.equal(rev.nodeCount, 4);
    assert.equal(rev.linkCount, 2);
    assert.ok(rev.inpContent.includes('[JUNCTIONS]'));

    const modified = JSON.parse(JSON.stringify(base)) as HydraulicNetwork;
    delete modified.nodes['J-3'];
    const restored = restoreNetworkFromRevision(rev, modified);
    assert.equal(Object.keys(restored.nodes).length, 4);
    assert.ok(restored.nodes['J-3']);
  });

  it('sanitizes IDs and validates geographic coordinates', () => {
    assert.equal(isValidCollabId(sanitizeCollabId('My Project / #1!')), true);
    assert.equal(isValidCollabId('bad id with spaces'), false);
    assert.equal(isValidGeoLatLng(-6.2, 106.8), true);
    assert.equal(isValidGeoLatLng(120, 106.8), false);
    assert.equal(isValidGeoLatLng(NaN, 106.8), false);
  });

  it('decodes Firebase Auth errors and unauthorized-domain guidance for Vercel', () => {
    assert.equal(
      parseFirebaseAuthErrorCode('Firebase: Error (auth/unauthorized-domain).'),
      'auth/unauthorized-domain'
    );

    const idMsg = formatFirestoreCollabError(
      { code: 'auth/unauthorized-domain', message: 'Firebase: Error (auth/unauthorized-domain).' },
      'id',
      { hostname: 'indopanet.vercel.app', projectId: 'core-scene-6pd8p' }
    );
    assert.ok(idMsg.includes('indopanet.vercel.app'));
    assert.ok(idMsg.includes('Authorized domains'));
    assert.ok(idMsg.includes('core-scene-6pd8p'));
    assert.equal(isUnauthorizedDomainErrorMessage(idMsg), true);

    const popupMsg = formatFirestoreCollabError(
      new Error('Firebase: Error (auth/popup-closed-by-user).'),
      'en'
    );
    assert.ok(popupMsg.toLowerCase().includes('closed'));
    assert.equal(isUnauthorizedDomainErrorMessage(popupMsg), false);
  });

  it('preserves default AI Studio database ID unless project ID is overridden via VITE_FIREBASE_*', () => {
    const base = {
      projectId: 'core-scene-6pd8p',
      appId: '1:123:web:abc',
      apiKey: 'AIzaTest',
      authDomain: 'core-scene-6pd8p.firebaseapp.com',
      firestoreDatabaseId: 'ai-studio-1e2910bd-f85e-468e-9908-6933a21a21bf',
      storageBucket: 'core-scene-6pd8p.firebasestorage.app',
      messagingSenderId: '123',
    };

    const sameProject = resolveFirebaseClientConfig(base, {});
    assert.equal(sameProject.projectId, 'core-scene-6pd8p');
    assert.equal(
      sameProject.firestoreDatabaseId,
      'ai-studio-1e2910bd-f85e-468e-9908-6933a21a21bf'
    );

    const customProject = resolveFirebaseClientConfig(base, {
      VITE_FIREBASE_PROJECT_ID: 'my-vercel-proj',
      VITE_FIREBASE_API_KEY: 'AIzaCustom',
    });
    assert.equal(customProject.projectId, 'my-vercel-proj');
    assert.equal(customProject.apiKey, 'AIzaCustom');
    assert.equal(customProject.authDomain, 'my-vercel-proj.firebaseapp.com');
    assert.equal(customProject.firestoreDatabaseId, undefined);
  });

  it('distinguishes desktop browsers and surfaces PC popup-blocked / redirect-session-lost diagnostics', () => {
    assert.equal(
      isDesktopUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0.0.0 Safari/537.36'
      ),
      true
    );
    assert.equal(
      isDesktopUserAgent(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130.0.0.0 Mobile Safari/537.36'
      ),
      false
    );
    assert.equal(
      isDesktopUserAgent(
        'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1'
      ),
      false
    );

    const popupBlockedId = formatFirestoreCollabError({ code: 'auth/popup-blocked' }, 'id');
    assert.equal(isPopupBlockedErrorMessage(popupBlockedId), true);
    assert.ok(popupBlockedId.includes('Storage Partitioning'));

    const redirectLostId = formatFirestoreCollabError({ code: 'auth/redirect-session-lost' }, 'id');
    assert.equal(isRedirectSessionLostErrorMessage(redirectLostId), true);
    assert.ok(redirectLostId.includes('Popup'));
  });
});
