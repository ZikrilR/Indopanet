import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterIndonesianCities,
  getLoadedBpsVillageCount,
  INDONESIA_CITIES_CATALOG,
  parseNominatimRowToBpsEntry,
  preloadIndonesianBpsCatalog,
  scoreBpsRegionEntry,
  splitHighlightSegments,
} from './bpsLocationSearch';
import {
  convertLengthValue,
  FEET_PER_METER,
  feetToMeters,
  formatLengthWithConversion,
  metersToFeet,
} from '../engine/units';

test('BPS Location Search formats all catalog items as [Desa/Kelurahan] / [Kecamatan] / [Kabupaten/Kota]', () => {
  assert.ok(INDONESIA_CITIES_CATALOG.length >= 50);
  for (const entry of INDONESIA_CITIES_CATALOG) {
    assert.equal(
      entry.name,
      `${entry.desa} / ${entry.kecamatan} / ${entry.kabupaten}`,
      `Invalid format for ${entry.name}`
    );
    assert.ok(entry.desa.length > 0 && entry.kecamatan.length > 0 && entry.kabupaten.length > 0);
  }
});

test('BPS Location Search loads 80,000+ villages across all of Indonesia and finds specific villages offline', async () => {
  const count = await preloadIndonesianBpsCatalog();
  assert.ok(count >= 80000, `Expected >= 80,000 BPS villages, got ${count}`);
  assert.equal(getLoadedBpsVillageCount(), count);

  // Specific village in Aceh Utara not in tiny seed list
  const keude = filterIndonesianCities('Keude Paya Bakong');
  assert.ok(keude.some((e) => e.desa === 'Keude Paya Bakong' && e.kabupaten === 'Aceh Utara'));

  // Space-collapsed query ("payabakong" -> "Paya Bakong" / "Keude Paya Bakong")
  const compact = filterIndonesianCities('payabakong');
  assert.ok(compact.some((e) => /Paya Bakong/i.test(e.desa)));

  // Multiple villages across Java & Kalimantan & Papua
  const cibadak = filterIndonesianCities('Cibadak');
  assert.ok(cibadak.length >= 3);
  assert.ok(cibadak.every((e) => e.name.includes(' / ')));

  const meunasahAron = filterIndonesianCities('Meunasah Aron');
  assert.ok(meunasahAron.some((e) => e.desa === 'Meunasah Aron' && e.kabupaten === 'Aceh Utara'));

  const soreang = filterIndonesianCities('Soreang');
  assert.ok(soreang.some((e) => e.desa === 'Soreang'));

  const wamena = filterIndonesianCities('Wamena');
  assert.ok(wamena.length >= 1 && wamena.some((e) => /Papua/i.test(e.province)));
});

test('BPS Location Search prioritizes Nama Desa/Kelurahan and returns accurate Lhoksukon / Lhoksukon / Aceh Utara', () => {
  const results = filterIndonesianCities('Lhoksukon');
  assert.ok(results.length >= 2);
  assert.equal(results[0].name, 'Lhoksukon / Lhoksukon / Aceh Utara');
  // Must point to actual Kota Lhoksukon in Aceh Utara (~5.0517, 97.3181), NOT Lhokseumawe (5.18, 97.15)
  assert.ok(Math.abs(results[0].lat - 5.0517) < 0.02);
  assert.ok(Math.abs(results[0].lng - 97.3181) < 0.02);
  assert.ok(results[0].zoom >= 15);

  // Desa match ("Rambot" in Kec. Lhoksukon) must score higher than kecamatan-only match
  const rambot = INDONESIA_CITIES_CATALOG.find((e) => e.desa === 'Rambot')!;
  const lhoksukon = results[0];
  assert.ok(scoreBpsRegionEntry(lhoksukon, 'Lhoksukon') > scoreBpsRegionEntry(rambot, 'Lhoksukon'));

  // Search by Desa Geulumpang Samlako
  const gs = filterIndonesianCities('Geulumpang Samlako');
  assert.equal(gs[0].name, 'Geulumpang Samlako / Baktiya / Aceh Utara');

  // Search by Nusantara IKN remains working
  const ikn = filterIndonesianCities('nusantara');
  assert.ok(ikn.length >= 1);
});

test('Nominatim addressdetails=1 parser produces strict BPS hierarchy and village bounds', () => {
  const parsed = parseNominatimRowToBpsEntry({
    display_name: 'Desa Matang Sijuek Barat, Kecamatan Baktiya Barat, Kabupaten Aceh Utara, Aceh, Indonesia',
    lat: '5.142',
    lon: '97.381',
    addresstype: 'village',
    boundingbox: ['5.135', '5.150', '97.372', '97.390'],
    address: {
      village: 'Matang Sijuek Barat',
      city_district: 'Kecamatan Baktiya Barat',
      county: 'Kabupaten Aceh Utara',
      state: 'Aceh',
    },
  });
  assert.ok(parsed);
  assert.equal(parsed.name, 'Matang Sijuek Barat / Baktiya Barat / Aceh Utara');
  assert.equal(parsed.zoom, 15);
  assert.deepEqual(parsed.bounds, [5.135, 97.372, 5.15, 97.39]);

  // Outside Indonesia should be filtered out
  const abroad = parseNominatimRowToBpsEntry({
    display_name: 'Singapore',
    lat: '1.3521',
    lon: '103.8198',
  });
  assert.equal(abroad, null);
});

test('splitHighlightSegments marks matching query case-insensitively', () => {
  const segs = splitHighlightSegments('Lhoksukon / Lhoksukon / Aceh Utara', 'lhok');
  assert.equal(segs[0].text, 'Lhok');
  assert.equal(segs[0].match, true);
  assert.equal(segs[1].text, 'sukon / Lhoksukon / Aceh Utara');
  assert.equal(segs[1].match, false);
});

test('Feet (ft) unit conversion follows 1 meter = 3.28084 ft accurately', () => {
  assert.equal(FEET_PER_METER, 3.28084);
  assert.equal(metersToFeet(1), 3.28084);
  assert.ok(Math.abs(metersToFeet(10) - 32.8084) < 1e-6);
  assert.ok(Math.abs(feetToMeters(32.8084) - 10) < 1e-6);
  assert.equal(convertLengthValue(25, 'm', 'm'), 25);
  assert.ok(Math.abs(convertLengthValue(25, 'm', 'ft') - 82.021) < 1e-3);

  const formatted = formatLengthWithConversion(10, 'm', 'ft', 2);
  assert.equal(formatted.primaryText, '32.81 ft');
  assert.equal(formatted.secondaryText, '10.00 m');
  assert.equal(formatted.combinedText, '32.81 ft (10.00 m)');
});

test('BPS Location Search never emits duplicate (bpsCode, lat, lng) React key tuples', async () => {
  await preloadIndonesianBpsCatalog();
  for (const query of ['paya bakong', 'sorong', 'tambrauw', 'lhoksukon']) {
    const results = filterIndonesianCities(query);
    const keys = results.map(
      (c) => `${c.bpsCode || c.name}-${c.lat.toFixed(4)}-${c.lng.toFixed(4)}`
    );
    assert.equal(
      new Set(keys).size,
      keys.length,
      `Duplicate key found for query "${query}": ${JSON.stringify(keys)}`
    );
  }
});
