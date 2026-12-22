import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCloudShareUrl,
  findActiveLockForAsset,
  hitTestSpatialCommentPin,
  parseCloudProjectIdFromSearch,
} from './cloudCollabSync';

describe('Tahap 7 — Cloud Collaboration Usability Helpers', () => {
  it('builds and parses safe ?cloudProject= share URLs', () => {
    const url = buildCloudShareUrl('https://indopanet.app/', '/', 'pdam-jakarta-1');
    assert.equal(url, 'https://indopanet.app/?cloudProject=pdam-jakarta-1');
    assert.equal(parseCloudProjectIdFromSearch('?cloudProject=pdam-jakarta-1'), 'pdam-jakarta-1');
    assert.equal(parseCloudProjectIdFromSearch('?lang=id&cloudProject=zone_a-2'), 'zone_a-2');
    assert.equal(parseCloudProjectIdFromSearch('?cloudProject=bad%20id!'), null);
    assert.equal(parseCloudProjectIdFromSearch(''), null);
  });

  it('finds active peer asset lock for a selected asset', () => {
    const locks = [
      { assetId: 'J-1', ownerUid: 'u2', ownerName: 'Rina', color: '#2563EB', expiresAtMs: 999999 },
      { assetId: 'P-4', ownerUid: 'u3', ownerName: 'Dodi', color: '#059669', expiresAtMs: 999999 },
    ];
    assert.equal(findActiveLockForAsset(locks, 'J-1')?.ownerName, 'Rina');
    assert.equal(findActiveLockForAsset(locks, 'P-9'), null);
    assert.equal(findActiveLockForAsset(locks, null), null);
  });

  it('hit-tests rendered spatial comment pins around their head circle (y - 12)', () => {
    const pins = [
      { id: 'c1', x: 100, y: 120 },
      { id: 'c2', x: 240, y: 180 },
    ];
    // Clicking right on c1 pin head (100, 108)
    assert.equal(hitTestSpatialCommentPin(102, 110, pins), 'c1');
    // Clicking right on c2 pin head (240, 168)
    assert.equal(hitTestSpatialCommentPin(237, 165, pins), 'c2');
    // Clicking far away misses
    assert.equal(hitTestSpatialCommentPin(150, 150, pins), null);
    assert.equal(hitTestSpatialCommentPin(NaN, 100, pins), null);
  });
});
