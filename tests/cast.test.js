// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAST } from '../content/columbus/cast.js';

test('cast: the fleet of 1492 has the sizes and rigs of fleet-1492.md', () => {
  const s = (/** @type {string} */ id) => CAST[id].settings;
  assert.equal(s('santa-maria').type, 'carrack');
  assert.equal(s('santa-maria').deck, 18.9);
  assert.equal(s('pinta').type, 'caravel');
  assert.deepEqual([s('pinta').deck, s('pinta').beam, s('pinta').rig], [17, 5.36, 'square']);
  assert.deepEqual([s('nina').deck, s('nina').rig], [15, 'latina']);
  assert.deepEqual([s('nina-gomera').deck, s('nina-gomera').rig], [15, 'square']);
  assert.deepEqual(['santa-maria', 'pinta', 'nina'].map((id) => s(id).masts), [3, 3, 3]);
  assert.deepEqual(['santa-maria', 'pinta', 'nina'].map((id) => s(id).crew), [40, 26, 26]);
});

test('cast: Santa María is the largest of the three', () => {
  const deck = (/** @type {string} */ id) => Number(CAST[id].settings.deck);
  assert.ok(deck('santa-maria') > deck('pinta') && deck('pinta') > deck('nina'));
});
