import test from 'node:test';
import assert from 'node:assert/strict';
import { formatHoursToClock, parseClockToHours } from './timeFormat';

test('formatHoursToClock formats integer and fractional hours cleanly as H:MM', () => {
  assert.equal(formatHoursToClock(0), '0:00');
  assert.equal(formatHoursToClock(1), '1:00');
  assert.equal(formatHoursToClock(24), '24:00');
  assert.equal(formatHoursToClock(5 / 60), '0:05');
  assert.equal(formatHoursToClock(6 / 60), '0:06');
  assert.equal(formatHoursToClock(1.5), '1:30');
});

test('parseClockToHours parses HH:MM strings and numeric hours with min validation', () => {
  assert.equal(parseClockToHours('24:00'), 24);
  assert.equal(parseClockToHours('0:05'), 5 / 60);
  assert.equal(parseClockToHours('1:30'), 1.5);
  assert.equal(parseClockToHours('12'), 12);
  assert.equal(parseClockToHours('0:00', { minHours: 1 / 60 }), 1 / 60);
  assert.equal(parseClockToHours('invalid'), null);
  assert.equal(parseClockToHours('1:75'), null);
});
