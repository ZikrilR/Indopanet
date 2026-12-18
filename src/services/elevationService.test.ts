import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ELEVATION_SOURCES,
  removeDemSourceOption,
  restoreAllDemSourceIds,
  validateIndonesiaCoordinates,
} from './elevationService';
import { resolveProjectionSync } from '../engine/utmProjection';

test('removeDemSourceOption removes non-active and active DEMs while keeping at least one', () => {
  const allIds = restoreAllDemSourceIds();
  assert.equal(allIds.length, ELEVATION_SOURCES.length);

  // Removing inactive item preserves activeId
  const r1 = removeDemSourceOption(allIds, 'copernicus-open-meteo', 'srtm-regional');
  assert.equal(r1.removed, true);
  assert.equal(r1.nextActiveId, 'srtm-regional');
  assert.equal(r1.visibleIds.includes('copernicus-open-meteo'), false);
  assert.equal(r1.visibleIds.length, allIds.length - 1);

  // Removing active item shifts activeId to first remaining item
  const r2 = removeDemSourceOption(r1.visibleIds, 'srtm-regional', 'srtm-regional');
  assert.equal(r2.removed, true);
  assert.equal(r2.visibleIds.includes('srtm-regional'), false);
  assert.equal(r2.nextActiveId, r2.visibleIds[0]);

  // Removing down to the final item refuses to delete the last remaining DEM
  const r3 = removeDemSourceOption(r2.visibleIds, 'user-dem', r2.nextActiveId);
  assert.equal(r3.visibleIds.length, 1);
  const r4 = removeDemSourceOption(r3.visibleIds, r3.visibleIds[0], r3.nextActiveId);
  assert.equal(r4.removed, false);
  assert.equal(r4.visibleIds.length, 1);
});

test('resolveProjectionSync detects natural Indonesian UTM zones from node centroid or viewport', () => {
  // Surabaya / East Java -> 49S
  const sby = resolveProjectionSync([
    { lat: -7.2575, lng: 112.7521 },
    { lat: -7.27, lng: 112.74 },
  ]);
  assert.equal(sby.preferredUtmZone, '49S');
  assert.equal(sby.zone.epsg, 32749);
  assert.equal(sby.displayCrs, 'UTM');

  // Empty node list uses viewport fallback (Medan -> 47N)
  const medan = resolveProjectionSync([], { lat: 3.5952, lng: 98.6722 });
  assert.equal(medan.preferredUtmZone, '47N');
  assert.equal(medan.zone.epsg, 32647);

  // Validate coordinates note aligns with synced UTM zone
  const check = validateIndonesiaCoordinates(
    [{ lat: -7.2575, lng: 112.7521 }],
    sby.preferredUtmZone
  );
  assert.equal(check.withinIndonesia, true);
  assert.match(check.note, /UTM 49S/);
});
