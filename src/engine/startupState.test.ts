import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEmptyNetwork } from './pipeLibraryPresets';
import { hasProjectWork, shouldShowWelcomeOnStartup } from './startupState';

test('empty network has no project work and opens Welcome modal on normal startup', () => {
  const empty = buildEmptyNetwork('Proyek Baru Indopanet');
  assert.equal(hasProjectWork(empty), false);
  assert.equal(shouldShowWelcomeOnStartup(empty, false), true);
  assert.equal(shouldShowWelcomeOnStartup(empty, true), false);
});

test('network with nodes, links, zones, customer points, or curves skips Welcome modal', () => {
  const withNode = buildEmptyNetwork('Proyek SPAM Bandung');
  withNode.nodes['J-1'] = {
    id: 'J-1',
    type: 'junction',
    lat: -6.9175,
    lng: 107.6191,
    elevation: 700,
    baseDemand: 2,
  };
  assert.equal(hasProjectWork(withNode), true);
  assert.equal(shouldShowWelcomeOnStartup(withNode, false), false);

  const withZone = buildEmptyNetwork('Proyek Zona');
  withZone.zones = [
    {
      id: 'zone-1',
      name: 'DMA-1',
      color: '#0284c7',
      coordinates: [
        { lat: -6.9, lng: 107.6 },
        { lat: -6.91, lng: 107.6 },
        { lat: -6.91, lng: 107.61 },
      ],
    },
  ];
  assert.equal(hasProjectWork(withZone), true);
  assert.equal(shouldShowWelcomeOnStartup(withZone, false), false);

  const withCurve = buildEmptyNetwork('Proyek Kurva');
  withCurve.curves['C-1'] = {
    id: 'C-1',
    curveType: 'PUMP',
    description: 'Pompa Utama',
    points: [
      { x: 0, y: 40 },
      { x: 10, y: 30 },
    ],
  };
  assert.equal(hasProjectWork(withCurve), true);
  assert.equal(shouldShowWelcomeOnStartup(withCurve, false), false);
});
