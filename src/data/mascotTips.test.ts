import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getMascotTips,
  MASCOT_TIPS_EN,
  MASCOT_TIPS_ID,
  MASCOT_TIPS_INTERVAL_MS,
  MASCOT_TIPS_MAX_COUNT,
} from './mascotTips';

test('Mascot tips provide exactly 100 unique bilingual tips rotating every 10 seconds', () => {
  assert.equal(MASCOT_TIPS_INTERVAL_MS, 10_000);
  assert.equal(MASCOT_TIPS_MAX_COUNT, 100);
  assert.equal(MASCOT_TIPS_ID.length, 100);
  assert.equal(MASCOT_TIPS_EN.length, 100);
  assert.equal(getMascotTips('id').length, 100);
  assert.equal(getMascotTips('en').length, 100);

  assert.equal(new Set(MASCOT_TIPS_ID).size, 100, 'ID tips must all be unique');
  assert.equal(new Set(MASCOT_TIPS_EN).size, 100, 'EN tips must all be unique');

  assert.ok(MASCOT_TIPS_ID.every((t) => t.trim().length >= 20));
  assert.ok(MASCOT_TIPS_EN.every((t) => t.trim().length >= 20));
});
