import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getMascotTips,
  MASCOT_TIPS_EN,
  MASCOT_TIPS_ID,
  MASCOT_TIPS_INTERVAL_MS,
  MASCOT_TIPS_MAX_COUNT,
} from './mascotTips';

test('Mascot tips provide exactly 50 unique bilingual tips rotating every 10 seconds', () => {
  assert.equal(MASCOT_TIPS_INTERVAL_MS, 10_000);
  assert.equal(MASCOT_TIPS_MAX_COUNT, 50);
  assert.equal(MASCOT_TIPS_ID.length, 50);
  assert.equal(MASCOT_TIPS_EN.length, 50);
  assert.equal(getMascotTips('id').length, 50);
  assert.equal(getMascotTips('en').length, 50);

  assert.equal(new Set(MASCOT_TIPS_ID).size, 50, 'ID tips must all be unique');
  assert.equal(new Set(MASCOT_TIPS_EN).size, 50, 'EN tips must all be unique');

  assert.ok(MASCOT_TIPS_ID.every((t) => t.trim().length >= 20));
  assert.ok(MASCOT_TIPS_EN.every((t) => t.trim().length >= 20));
});
