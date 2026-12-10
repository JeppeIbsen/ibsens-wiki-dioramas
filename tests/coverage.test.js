// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { basename, join } from 'node:path';
import { CAST, SAMPLES } from '../content/columbus/cast.js';
import { parseChecklist } from '../src/core/checklist.js';
import { findUncovered, hasSetting } from '../src/core/coverage.js';
import { part } from '../src/kit/part.js';
import { CONTENT_DIR, readUtf8Strict } from './helpers/repo.js';

/** Checklists whose things are built so far; later milestones add theirs. */
const BUILT = ['carrack', 'caravel', 'fleet-1492', 'lombard', 'crew-1492', 'birds'];

/** Ids drawn by a later milestone. The test fails once one resolves, so the list stays honest. */
const DEFERRED = {
  'lombard.gun.fired': 'M3: smoke at the muzzle',
  'birds.flock.date': 'M6: the birds beat is dated 7 October',
  'birds.flock.follow': 'M6: the fleet steers after the flock',
};

const ENTRIES = { ...CAST, ...SAMPLES };

/** @param {string} stem */
function readIds(stem) {
  const file = join(CONTENT_DIR, 'columbus', 'checklists', `${stem}.md`);
  return parseChecklist(readUtf8Strict(file)).items.map((item) => `${basename(file, '.md')}.${item.id}`);
}

for (const stem of BUILT) {
  test(`coverage: every ${stem}.md id resolves to a part, tag or setting`, () => {
    const ids = readIds(stem).map((full) => full.slice(stem.length + 1));
    const uncovered = findUncovered(ids, stem, ENTRIES).map((id) => `${stem}.${id}`);
    assert.deepEqual(uncovered.filter((id) => !Object.hasOwn(DEFERRED, id)), []);
  });
}

test('coverage: deferred ids are still unbuilt (remove them when their milestone lands)', () => {
  for (const full of Object.keys(DEFERRED)) {
    const stem = BUILT.find((s) => full.startsWith(`${s}.`)) ?? '';
    assert.deepEqual(findUncovered([full.slice(stem.length + 1)], stem, ENTRIES), [full.slice(stem.length + 1)], `${full} now resolves`);
  }
});

test('coverage: the rules on a small cast', () => {
  const asset = (/** @type {string} */ type, /** @type {string[]} */ tags) => ({ type, settings: { deck: 10, rig: { fore: 'square' } }, root: part('ship', [0, 0, 0], [part('rudder', [0, 0, 0], [], { tags })]) });
  const entries = { 'a': asset('carrack', ['hull.shape']), 'b': asset('caravel', ['sails.latina']) };
  assert.deepEqual(findUncovered(['hull.shape', 'sails.latina'], 'carrack', entries), ['sails.latina']);
  assert.deepEqual(findUncovered(['a.deck', 'a.rig.fore', 'a.rudder', 'b.sails.latina', 'a.beam', 'c.deck'], 'fleet', entries), ['a.beam', 'c.deck']);
  assert.ok(hasSetting({ x: { y: 0 } }, 'x.y'));
  assert.ok(!hasSetting({ x: 1 }, 'x.y'));
});
