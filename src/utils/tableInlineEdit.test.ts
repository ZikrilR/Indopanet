import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatInlineNumber,
  hasNumberChanged,
  normalizeInlineText,
  parseInlineNumberInput,
} from './tableInlineEdit';

test('parseInlineNumberInput validates numeric bounds, decimals, and empty nullable fields', () => {
  assert.deepEqual(parseInlineNumberInput('150.5', { strictPositive: true }), {
    valid: true,
    value: 150.5,
  });
  assert.deepEqual(parseInlineNumberInput('12,75', { min: 0 }), {
    valid: true,
    value: 12.75,
  });
  assert.deepEqual(parseInlineNumberInput('0', { strictPositive: true }), {
    valid: false,
    value: null,
  });
  assert.deepEqual(parseInlineNumberInput('-5', { min: 0 }), {
    valid: false,
    value: null,
  });
  assert.deepEqual(parseInlineNumberInput('', { allowEmptyNull: false }), {
    valid: false,
    value: null,
  });
  assert.deepEqual(parseInlineNumberInput('', { allowEmptyNull: true }), {
    valid: true,
    value: null,
  });
  assert.deepEqual(parseInlineNumberInput('abc'), {
    valid: false,
    value: null,
  });
});

test('hasNumberChanged avoids false positives on equal or untouched values (Undo/Redo safety)', () => {
  assert.equal(hasNumberChanged(100, 100), false);
  assert.equal(hasNumberChanged(100.0000001, 100), false);
  assert.equal(hasNumberChanged(null, undefined), false);
  assert.equal(hasNumberChanged(null, 5), true);
  assert.equal(hasNumberChanged(125, 100), true);
});

test('formatInlineNumber & normalizeInlineText handle nullables and whitespace cleanly', () => {
  assert.equal(formatInlineNumber(null), '');
  assert.equal(formatInlineNumber(-0, 2), '0');
  assert.equal(formatInlineNumber(12.3456, 2), '12.35');
  assert.equal(normalizeInlineText('  Zona Utara  ', { emptyAsUndefined: true }), 'Zona Utara');
  assert.equal(normalizeInlineText('   ', { emptyAsUndefined: true }), undefined);
});
