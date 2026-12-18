import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyNotificationTone,
  getNotificationDurationMs,
  getNotificationToneLabel,
} from './notificationClassifier';

test('classifyNotificationTone detects error, warning, success, and info messages', () => {
  assert.equal(classifyNotificationTone('Simulasi gagal dijalankan: Error 200'), 'error');
  assert.equal(classifyNotificationTone('Simulation aborted by user.'), 'error');
  assert.equal(classifyNotificationTone('Koordinat di luar batas wilayah NKRI'), 'warning');
  assert.equal(classifyNotificationTone('Pilih pipa terlebih dahulu'), 'warning');
  assert.equal(classifyNotificationTone('Proyek tersimpan ke jaringan.idpnet.json'), 'success');
  assert.equal(classifyNotificationTone('Elevasi DEM berhasil disinkronkan untuk 14 node.'), 'success');
  assert.equal(classifyNotificationTone('Mode edit vertex aktif untuk P-1'), 'info');
});

test('notification durations and bilingual labels follow semantic severity', () => {
  assert.ok(getNotificationDurationMs('error') > getNotificationDurationMs('success'));
  assert.equal(getNotificationToneLabel('success', 'id'), 'Berhasil');
  assert.equal(getNotificationToneLabel('error', 'en'), 'Action Failed');
});
