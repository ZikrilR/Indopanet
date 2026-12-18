import test from 'node:test';
import assert from 'node:assert/strict';
import { getLocalizedShortcutGroups, KEYBOARD_SHORTCUT_GROUPS } from './keyboardShortcuts';

test('keyboard shortcuts catalog includes all essential tool, action, and canvas shortcuts', () => {
  const allIds = KEYBOARD_SHORTCUT_GROUPS.flatMap((g) => g.items.map((i) => i.id));
  const expectedIds = [
    'tool-select',
    'tool-select-area',
    'tool-trace',
    'tool-junction',
    'tool-reservoir',
    'tool-tank',
    'tool-pipe',
    'tool-pump',
    'tool-valve',
    'tool-customer',
    'action-search',
    'action-undo',
    'action-redo',
    'action-run',
    'action-delete',
    'action-esc',
    'action-enter',
    'canvas-shift-click',
    'canvas-ctrl-click',
    'canvas-dblclick',
  ];

  for (const id of expectedIds) {
    assert.ok(allIds.includes(id), `Missing shortcut id: ${id}`);
  }
  assert.equal(new Set(allIds).size, allIds.length, 'Shortcut IDs must be unique');
});

test('localized shortcut groups return non-empty keys and descriptions in both ID and EN', () => {
  const idGroups = getLocalizedShortcutGroups('id');
  const enGroups = getLocalizedShortcutGroups('en');

  assert.equal(idGroups.length, enGroups.length);
  for (let gIdx = 0; gIdx < idGroups.length; gIdx++) {
    const idG = idGroups[gIdx];
    const enG = enGroups[gIdx];
    assert.ok(idG.title.trim().length > 0);
    assert.ok(enG.title.trim().length > 0);
    assert.equal(idG.items.length, enG.items.length);

    for (let iIdx = 0; iIdx < idG.items.length; iIdx++) {
      assert.ok(idG.items[iIdx].key.trim().length > 0);
      assert.ok(idG.items[iIdx].description.trim().length > 0);
      assert.ok(enG.items[iIdx].key.trim().length > 0);
      assert.ok(enG.items[iIdx].description.trim().length > 0);
    }
  }
});
