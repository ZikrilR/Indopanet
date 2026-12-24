import test from 'node:test';
import assert from 'node:assert/strict';
import { EN_TRANSLATIONS, getTranslations, ID_TRANSLATIONS } from './translations';
import { buildEmptyNetwork } from '../engine/pipeLibraryPresets';
import { DEMO_SIMULATION_SCENARIOS } from '../engine/demoNetworks';
import { INDOPANET_EXAMPLE_SCRIPTS, runNetworkReview } from '../engine/reviewAndTools';

function collectKeys(obj: unknown, prefix = ''): string[] {
  if (typeof obj !== 'object' || obj === null) return [];
  const entries = Object.entries(obj as Record<string, unknown>);
  const keys: string[] = [];
  for (const [key, val] of entries) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof val === 'object' && val !== null) {
      keys.push(...collectKeys(val, path));
    } else {
      keys.push(path);
    }
  }
  return keys.sort();
}

function getValueByPath(obj: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, seg) => {
    if (typeof acc === 'object' && acc !== null) {
      return (acc as Record<string, unknown>)[seg];
    }
    return undefined;
  }, obj);
}

test('EN_TRANSLATIONS and ID_TRANSLATIONS have exact 1:1 leaf key parity', () => {
  const idKeys = collectKeys(ID_TRANSLATIONS);
  const enKeys = collectKeys(EN_TRANSLATIONS);
  assert.deepEqual(enKeys, idKeys);
  assert.ok(idKeys.length > 150);
});

test('all leaf translations in EN and ID are non-empty strings', () => {
  const keys = collectKeys(ID_TRANSLATIONS);
  for (const key of keys) {
    const idVal = getValueByPath(ID_TRANSLATIONS, key);
    const enVal = getValueByPath(EN_TRANSLATIONS, key);
    assert.equal(typeof idVal, 'string', `ID key "${key}" must be a string`);
    assert.equal(typeof enVal, 'string', `EN key "${key}" must be a string`);
    assert.ok((idVal as string).trim().length > 0, `ID key "${key}" must not be empty`);
    assert.ok((enVal as string).trim().length > 0, `EN key "${key}" must not be empty`);
  }
});

test('core toolbar and left-panel Indonesian labels do not leak untranslated English titles', () => {
  assert.equal(ID_TRANSLATIONS.toolbar.patterns, 'Pola Waktu');
  assert.equal(ID_TRANSLATIONS.toolbar.curves, 'Kurva');
  assert.equal(ID_TRANSLATIONS.toolbar.pumpLibrary, 'Pustaka Pompa');
  assert.equal(ID_TRANSLATIONS.toolbar.controls, 'Kontrol Operasi');
  assert.equal(ID_TRANSLATIONS.toolbar.pipeLibrary, 'Pustaka Pipa');
  assert.equal(ID_TRANSLATIONS.toolbar.customAttributes, 'Atribut Kustom');
  assert.equal(ID_TRANSLATIONS.leftPanel.selectionSets, 'Set Seleksi');
});

test('getTranslations resolves correct locale dictionaries', () => {
  assert.equal(getTranslations('id').common.cancel, 'Batal');
  assert.equal(getTranslations('en').common.cancel, 'Cancel');
});

test('runNetworkReview localizes issue titles and details in both ID and EN', () => {
  const net = buildEmptyNetwork('Review Locale Test');
  net.nodes['J-1'] = {
    id: 'J-1',
    type: 'junction',
    lat: -6.9,
    lng: 107.6,
    elevation: 100,
    baseDemand: 1,
    enabled: true,
  };
  const idRep = runNetworkReview(net, 12, 'id');
  const enRep = runNetworkReview(net, 12, 'en');
  assert.equal(idRep.orphans[0].title, 'Node terisolasi: J-1');
  assert.equal(enRep.orphans[0].title, 'Orphan node: J-1');
  assert.match(idRep.disconnectedSubnets[0].title, /Tidak ada sumber air/);
  assert.match(enRep.disconnectedSubnets[0].title, /No supply source/);
});

test('INDOPANET_EXAMPLE_SCRIPTS entries provide both Indonesian and English metadata', () => {
  for (const item of INDOPANET_EXAMPLE_SCRIPTS) {
    assert.ok(item.title && item.title.trim().length > 0, `Missing EN title for ${item.id}`);
    assert.ok(item.titleId && item.titleId.trim().length > 0, `Missing ID titleId for ${item.id}`);
    assert.ok(item.description && item.description.trim().length > 0, `Missing ID description for ${item.id}`);
    assert.ok(
      item.descriptionEn && item.descriptionEn.trim().length > 0,
      `Missing EN descriptionEn for ${item.id}`
    );
  }
});

test('all 15 DEMO_SIMULATION_SCENARIOS have full non-empty EN and ID localization metadata', () => {
  assert.equal(DEMO_SIMULATION_SCENARIOS.length, 15);
  for (const s of DEMO_SIMULATION_SCENARIOS) {
    assert.ok(s.titleId.trim().length > 0, `Missing titleId for ${s.id}`);
    assert.ok(s.titleEn.trim().length > 0, `Missing titleEn for ${s.id}`);
    assert.ok(s.systemTypeId.trim().length > 0, `Missing systemTypeId for ${s.id}`);
    assert.ok(s.systemTypeEn.trim().length > 0, `Missing systemTypeEn for ${s.id}`);
    assert.ok(s.durationLabelId.trim().length > 0, `Missing durationLabelId for ${s.id}`);
    assert.ok(s.durationLabelEn.trim().length > 0, `Missing durationLabelEn for ${s.id}`);
    assert.ok(s.summaryId.trim().length > 0, `Missing summaryId for ${s.id}`);
    assert.ok(s.summaryEn.trim().length > 0, `Missing summaryEn for ${s.id}`);
    assert.ok(s.recommendedHighlightId.trim().length > 0, `Missing recommendedHighlightId for ${s.id}`);
    assert.ok(s.recommendedHighlightEn.trim().length > 0, `Missing recommendedHighlightEn for ${s.id}`);
    assert.ok(s.learningPointsId.length > 0, `Missing learningPointsId for ${s.id}`);
    assert.ok(s.learningPointsEn.length > 0, `Missing learningPointsEn for ${s.id}`);
  }
});

test('aiAgent, mascot, helpChrome, and mapTools hydraulic tooltips are properly localized in EN and ID', () => {
  assert.equal(ID_TRANSLATIONS.mascot.statusIdleTag, 'Tips');
  assert.equal(EN_TRANSLATIONS.mascot.statusIdleTag, 'Tips');
  assert.equal(ID_TRANSLATIONS.helpChrome.moduleBadgePlural, 'MODUL');
  assert.equal(EN_TRANSLATIONS.helpChrome.moduleBadgePlural, 'MODULES');
  assert.ok(ID_TRANSLATIONS.aiAgent.localKeyGuide.includes('/api/agent/chat'));
  assert.ok(ID_TRANSLATIONS.aiAgent.localKeyGuide.includes('indopanet-local-core'));
  assert.ok(EN_TRANSLATIONS.aiAgent.localKeyGuide.includes('/api/agent/chat'));
  assert.ok(EN_TRANSLATIONS.aiAgent.localKeyGuide.includes('indopanet-local-core'));
  assert.notEqual(ID_TRANSLATIONS.mapTools.pipeTip, EN_TRANSLATIONS.mapTools.pipeTip);
  assert.notEqual(ID_TRANSLATIONS.mapTools.valveTip, EN_TRANSLATIONS.mapTools.valveTip);
});
