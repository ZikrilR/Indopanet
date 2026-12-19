import test from 'node:test';
import assert from 'node:assert/strict';
import { detectInitialInputMode, resolvePointerInputMode } from './useInputMode';

test('detects iPadOS Safari masquerading as Macintosh with maxTouchPoints > 1', () => {
  assert.equal(
    detectInitialInputMode({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15',
      platform: 'MacIntel',
      maxTouchPoints: 5,
      coarsePointer: true,
      hoverNone: true,
      anyFinePointer: false,
      anyHover: false,
    }),
    'touch'
  );
});

test('detects Android tablet and iPhone as touch mode', () => {
  assert.equal(
    detectInitialInputMode({
      userAgent: 'Mozilla/5.0 (Linux; Android 14; SM-X910) AppleWebKit/537.36 Safari/537.36',
      platform: 'Linux armv8l',
      maxTouchPoints: 10,
      coarsePointer: true,
      hoverNone: true,
      anyFinePointer: false,
      anyHover: false,
    }),
    'touch'
  );
  assert.equal(
    detectInitialInputMode({
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148',
      platform: 'iPhone',
      maxTouchPoints: 5,
      coarsePointer: true,
      hoverNone: true,
      anyFinePointer: false,
      anyHover: false,
    }),
    'touch'
  );
});

test('detects standard laptop and desktop PC as desktop mode', () => {
  assert.equal(
    detectInitialInputMode({
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130.0',
      platform: 'MacIntel',
      maxTouchPoints: 0,
      coarsePointer: false,
      hoverNone: false,
      anyFinePointer: true,
      anyHover: true,
    }),
    'desktop'
  );
  assert.equal(
    detectInitialInputMode({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0',
      platform: 'Win32',
      maxTouchPoints: 0,
      coarsePointer: false,
      hoverNone: false,
      anyFinePointer: true,
      anyHover: true,
    }),
    'desktop'
  );
});

test('detects touchscreen Windows laptop with mouse as desktop mode initially', () => {
  assert.equal(
    detectInitialInputMode({
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0',
      platform: 'Win32',
      maxTouchPoints: 10,
      coarsePointer: false,
      hoverNone: false,
      anyFinePointer: true,
      anyHover: true,
    }),
    'desktop'
  );
});

test('detects primary coarse pointer without fine pointer as touch mode', () => {
  assert.equal(
    detectInitialInputMode({
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/130.0',
      platform: 'Linux x86_64',
      maxTouchPoints: 5,
      coarsePointer: true,
      hoverNone: true,
      anyFinePointer: false,
      anyHover: false,
    }),
    'touch'
  );
});

test('resolvePointerInputMode switches live between touch/pen and mouse', () => {
  assert.equal(resolvePointerInputMode('touch'), 'touch');
  assert.equal(resolvePointerInputMode('pen'), 'touch');
  assert.equal(resolvePointerInputMode('mouse'), 'desktop');
  assert.equal(resolvePointerInputMode(''), null);
  assert.equal(resolvePointerInputMode(undefined), null);
});
