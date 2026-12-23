import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COLLAB_EXTRAS_MAX_CHARS,
  COLLAB_ONLINE_THRESHOLD_MS,
  createRevisionSnapshot,
  filterSpatialComments,
  formatRelativeActivityTime,
  getCollaboratorOnlineStatus,
  packProjectExtras,
  restoreNetworkFromRevision,
  SpatialComment,
  unpackProjectExtras,
} from './cloudCollabSync';
import { createDefaultOptions } from './inpParser';
import { HydraulicNetwork } from './types';

function makeBaseNetwork(): HydraulicNetwork {
  return {
    id: 'collab-extras-net',
    name: 'Test Collab Extras',
    description: 'Unit test fixture',
    nodes: {
      R1: { id: 'R1', type: 'reservoir', lat: -6.2, lng: 106.8, elevation: 50, head: 50 },
      J1: { id: 'J1', type: 'junction', lat: -6.201, lng: 106.801, elevation: 20, baseDemand: 2.5 },
    },
    links: {
      P1: {
        id: 'P1',
        type: 'pipe',
        fromNode: 'R1',
        toNode: 'J1',
        vertices: [],
        length: 150,
        diameter: 150,
        roughness: 130,
        minorLoss: 0,
        status: 'Open',
      },
    },
    patterns: {},
    curves: {},
    controls: [],
    rules: [],
    options: createDefaultOptions(),
  };
}

test('packProjectExtras returns empty result when no extras exist', () => {
  const net = makeBaseNetwork();
  const packed = packProjectExtras(net);
  assert.equal(packed.json, undefined);
  assert.equal(packed.truncated, false);
  assert.equal(packed.sizeChars, 0);
});

test('packProjectExtras and unpackProjectExtras round-trip customerPoints, zones, bookmarks, and demandScenarios', () => {
  const net = makeBaseNetwork();
  net.customerPoints = {
    C1: {
      id: 'C1',
      label: 'Budi Santoso',
      lat: -6.2011,
      lng: 106.8012,
      baseDemand: 0.4,
      allocatedNodeId: 'J1',
    },
  };
  net.zones = [
    {
      id: 'Z1',
      name: 'Zona Utara',
      color: '#0E7490',
      coordinates: [
        { lat: -6.2, lng: 106.8 },
        { lat: -6.202, lng: 106.8 },
        { lat: -6.202, lng: 106.802 },
      ],
    },
  ];
  net.bookmarks = [
    {
      id: 'BM1',
      name: 'Intake Utama',
      lat: -6.2,
      lng: 106.8,
      zoom: 17,
    } as NonNullable<HydraulicNetwork['bookmarks']>[number],
  ];
  net.demandScenarios = [
    {
      id: 'SC1',
      name: 'Peak Hour 2027',
      mode: 'all',
      globalMultiplier: 1.25,
      includeExtraCategories: true,
      includeCustomerPoints: true,
    },
  ];

  const packed = packProjectExtras(net);
  assert.equal(packed.truncated, false);
  assert.ok(typeof packed.json === 'string' && packed.json.length > 10);

  const unpacked = unpackProjectExtras(packed.json);
  assert.equal(unpacked.customerPoints?.C1?.label, 'Budi Santoso');
  assert.equal(unpacked.zones?.length, 1);
  assert.equal(unpacked.bookmarks?.length, 1);
  assert.equal(unpacked.demandScenarios?.length, 1);
});

test('packProjectExtras truncates cleanly when bundle exceeds 200 KB', () => {
  const net = makeBaseNetwork();
  const hugePoints: NonNullable<HydraulicNetwork['customerPoints']> = {};
  for (let i = 0; i < 2500; i += 1) {
    hugePoints[`C-${i}`] = {
      id: `C-${i}`,
      label: `Pelanggan Nomor ${i} Jalan Distribusi Air Bersih Blok ${i % 20}`,
      lat: -6.2 - i * 0.00001,
      lng: 106.8 + i * 0.00001,
      baseDemand: 0.25,
      allocatedNodeId: 'J1',
    };
  }
  net.customerPoints = hugePoints;

  const packed = packProjectExtras(net);
  assert.equal(packed.truncated, true);
  assert.equal(packed.json, undefined);
  assert.ok(packed.sizeChars > COLLAB_EXTRAS_MAX_CHARS);
});

test('unpackProjectExtras safely ignores invalid JSON or unsupported versions', () => {
  assert.deepEqual(unpackProjectExtras(undefined), {});
  assert.deepEqual(unpackProjectExtras(''), {});
  assert.deepEqual(unpackProjectExtras('{bad json'), {});
  assert.deepEqual(unpackProjectExtras(JSON.stringify({ v: 99, zones: [1] })), {});
  assert.deepEqual(unpackProjectExtras(JSON.stringify({ v: 1, customerPoints: ['not-obj'] })), {});
});

test('createRevisionSnapshot and restoreNetworkFromRevision preserve extras when present', () => {
  const net = makeBaseNetwork();
  net.bookmarks = [
    {
      id: 'BM-ORIG',
      name: 'Reservoir View',
      lat: -6.2,
      lng: 106.8,
      zoom: 16,
    } as NonNullable<HydraulicNetwork['bookmarks']>[number],
  ];
  const rev = createRevisionSnapshot('proj-extras', net, {
    label: 'Baseline v1',
    notes: 'Includes GIS bookmarks',
    authorId: 'u1',
    authorName: 'Rizki',
    nowMs: 1_700_000_000_000,
  });
  assert.ok(rev.projectExtrasJson);

  const modified = makeBaseNetwork();
  modified.bookmarks = [];
  const restored = restoreNetworkFromRevision(rev, modified);
  assert.equal(restored.bookmarks?.length, 1);
  assert.equal(restored.bookmarks?.[0]?.id, 'BM-ORIG');
});

test('getCollaboratorOnlineStatus respects online threshold and fallback labels', () => {
  const now = 1_700_000_000_000;
  const online = getCollaboratorOnlineStatus(
    'u-online',
    [{ userId: 'u-online', displayName: 'A', color: '#0E7490', lat: -6.2, lng: 106.8, updatedAtMs: now - 30_000 }],
    [],
    now
  );
  assert.equal(online.isOnline, true);
  assert.equal(online.labelId, 'Online');
  assert.equal(online.labelEn, 'Online');

  const away = getCollaboratorOnlineStatus(
    'u-away',
    [],
    [{ uid: 'u-away', displayName: 'B', connectedAtMs: now - 600_000, updatedAtMs: now - (COLLAB_ONLINE_THRESHOLD_MS + 180_000) }],
    now
  );
  assert.equal(away.isOnline, false);
  assert.equal(away.labelId, 'Aktif 5m lalu');
  assert.equal(away.labelEn, 'Seen 5m ago');

  const offline = getCollaboratorOnlineStatus('u-missing', [], [], now);
  assert.equal(offline.isOnline, false);
  assert.equal(offline.lastSeenMs, null);
  assert.equal(offline.labelId, 'Offline');
});

test('formatRelativeActivityTime formats Indonesian and English relative timestamps', () => {
  const now = 1_700_000_000_000;
  assert.equal(formatRelativeActivityTime(now - 20_000, 'id', now), 'baru saja');
  assert.equal(formatRelativeActivityTime(now - 20_000, 'en', now), 'just now');
  assert.equal(formatRelativeActivityTime(now - 7 * 60_000, 'id', now), '7m lalu');
  assert.equal(formatRelativeActivityTime(now - 7 * 60_000, 'en', now), '7m ago');
  assert.equal(formatRelativeActivityTime(now - 3 * 3_600_000, 'id', now), '3j lalu');
  assert.equal(formatRelativeActivityTime(now - 3 * 3_600_000, 'en', now), '3h ago');
  assert.equal(formatRelativeActivityTime(0, 'id', now), 'Offline');
});

test('filterSpatialComments filters accurately by all, open, and resolved', () => {
  const comments: SpatialComment[] = [
    {
      id: 'c1',
      projectId: 'p1',
      authorId: 'u1',
      authorName: 'A',
      text: 'Cek tekanan J1',
      lat: -6.2,
      lng: 106.8,
      status: 'open',
      createdAtMs: 1,
      updatedAtMs: 1,
    },
    {
      id: 'c2',
      projectId: 'p1',
      authorId: 'u2',
      authorName: 'B',
      text: 'Diameter sudah dinaikkan',
      lat: -6.201,
      lng: 106.801,
      status: 'resolved',
      createdAtMs: 2,
      updatedAtMs: 2,
    },
  ];
  assert.equal(filterSpatialComments(comments, 'all').length, 2);
  assert.deepEqual(
    filterSpatialComments(comments, 'open').map((c) => c.id),
    ['c1']
  );
  assert.deepEqual(
    filterSpatialComments(comments, 'resolved').map((c) => c.id),
    ['c2']
  );
});
