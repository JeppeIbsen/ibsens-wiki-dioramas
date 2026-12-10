// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { POSES } from '../assets/figures/poses.js';
import { onLevel, planDeck, standHeight } from '../assets/ships/deck-plan.js';
import { deckAt } from '../assets/ships/hull-form.js';
import { FIGURES, SHIPS } from '../content/columbus/cast.js';
import { createDeckLife, musterCrew, orderSailors, orderToPost, releaseSailors, stepDeckLife } from '../src/core/deck-life.js';
import { near } from './helpers/near.js';

/**
 * A ship's crew, stepped for some seconds.
 * @param {string} id
 * @param {number} seconds
 * @param {number} [seed]
 */
function runDeck(id, seconds, seed = 7) {
  const ship = SHIPS[id];
  const life = createDeckLife(planDeck(ship), musterCrew(id, Number(ship.settings.crew), FIGURES, 'crew', seed), seed);
  /** @type {import('../src/core/deck-life.js').DeckEvent[]} */
  const events = [];
  for (let t = 0; t < seconds; t += 1 / 30) events.push(...stepDeckLife(life, POSES, 1 / 30));
  return { life, events };
}

test('deck plan: levels between and on the castles; every post stands on its level', () => {
  for (const id of ['santa-maria', 'pinta', 'nina']) {
    const plan = planDeck(SHIPS[id]);
    assert.equal(plan.levels[0].name, 'main');
    for (const post of plan.posts) {
      const level = plan.levels.find((l) => l.name === post.level) ?? assert.fail(post.level);
      assert.ok(onLevel(plan, level, post.x, post.z), `${id} ${post.id} is off its deck`);
    }
    assert.equal(new Set(plan.posts.map((p) => p.id)).size, plan.posts.length, 'ids are unique');
    assert.ok(plan.posts.length > Number(SHIPS[id].settings.crew) * 1.3, `${id}: room to move`);
  }
});

test('deck plan: the carrack has three decks, the caravels two; castle decks are raised', () => {
  assert.deepEqual(planDeck(SHIPS['santa-maria']).levels.map((l) => l.name), ['main', 'aftcastle', 'forecastle']);
  assert.deepEqual(planDeck(SHIPS.pinta).levels.map((l) => l.name), ['main', 'aftcastle']);
  const plan = planDeck(SHIPS['santa-maria']);
  near(standHeight(plan, 'main', 0), deckAt(plan.form, 0));
  assert.ok(standHeight(plan, 'aftcastle', 8) > standHeight(plan, 'main', 8) + 1);
});

test('deck plan: the Pinta has a post behind her lombard on her aft deck, by her captain, facing out', () => {
  const plan = planDeck(SHIPS.pinta);
  const post = plan.posts.find((p) => p.kind === 'lombard') ?? assert.fail('no lombard post');
  const stern = plan.posts.find((p) => p.id === 'stern') ?? assert.fail();
  assert.equal(post.faceDeg, 90);
  assert.equal(post.level, 'aftcastle');
  assert.equal(post.level, stern.level, 'Pinzón can walk to it');
  assert.ok(post.x > 0 && post.z > 0, 'aft, starboard');
});

test('muster: named figures board their ships, then the unnamed crew up to the crew size', () => {
  const pinta = musterCrew('pinta', 26, FIGURES, 'crew', 1);
  assert.equal(pinta.length, 26);
  assert.deepEqual(pinta.slice(0, 2).map((m) => [m.id, m.home]), [['triana', 'bow'], ['pinzon', 'stern']]);
  assert.equal(musterCrew('santa-maria', 40, FIGURES, 'crew', 1)[0].id, 'columbus');
  const all = ['santa-maria', 'pinta', 'nina'].reduce((n, id) => n + musterCrew(id, Number(SHIPS[id].settings.crew), FIGURES, 'crew', 1).length, 0);
  assert.equal(all, FIGURES.crew.settings.count);
});

test('deck life: everyone aboard, at home, on deck, never two at one post', () => {
  const { life } = runDeck('pinta', 0);
  assert.equal(life.sailors.length, 26);
  assert.equal(life.sailors.find((s) => s.id === 'triana')?.post?.kind, 'bow');
  const { life: later } = runDeck('santa-maria', 90);
  const held = later.sailors.map((s) => s.post?.id);
  assert.equal(new Set(held).size, held.length);
  for (const s of later.sailors) {
    const level = later.plan.levels.find((l) => l.name === s.level) ?? assert.fail();
    assert.ok(onLevel(later.plan, level, s.x, s.z), `${s.id} walked off the deck`);
  }
});

test('deck life: the crew is busy (walking, hauling, looking out) and walking steps', () => {
  const { life, events } = runDeck('santa-maria', 60);
  const footsteps = events.filter((e) => e.kind === 'footstep');
  assert.ok(footsteps.length > 100, `${footsteps.length} footsteps in a minute`);
  assert.ok(new Set(footsteps.map((e) => e.sailor)).size > 10, 'many sailors walk');
  const poses = new Set();
  for (let i = 0; i < 20; i++) for (const s of runDeck('santa-maria', 3 * i, 3).life.sailors) poses.add(s.motion.pose);
  for (const p of ['walk', 'haul', 'look', 'idle']) assert.ok(poses.has(p), `nobody does ${p}`);
  assert.ok(life.time > 59);
});

test('deck life: the same seed gives the same deck', () => {
  const a = runDeck('nina', 20, 11).life.sailors.map((s) => [s.x, s.z, s.motion.pose]);
  const b = runDeck('nina', 20, 11).life.sailors.map((s) => [s.x, s.z, s.motion.pose]);
  assert.deepEqual(a, b);
});

test('deck life: an order takes sailors there until released, then they go back to their posts', () => {
  const { life } = runDeck('pinta', 1);
  const pinzon = life.sailors.find((s) => s.id === 'pinzon') ?? assert.fail();
  const gun = life.plan.posts.find((p) => p.kind === 'lombard') ?? assert.fail();
  const step = (/** @type {number} */ seconds) => {
    /** @type {string[]} */
    const kinds = [];
    for (let t = 0; t < seconds; t += 1 / 30) kinds.push(...stepDeckLife(life, POSES, 1 / 30).filter((e) => e.sailor === 'pinzon').map((e) => e.kind));
    return kinds;
  };
  orderToPost(life, 'pinzon', 'lombard', 'fire', 'linstock');
  const first = step(20);
  near(pinzon.x, gun.x, 1e-6);
  assert.equal(pinzon.motion.pose, 'fire');
  assert.equal(first.filter((k) => k === 'fire').length, 1, 'fires once, however long he stands there');
  orderToPost(life, 'pinzon', 'lombard', 'fire', 'linstock');
  assert.equal(step(5).filter((k) => k === 'fire').length, 1, 'a second order fires again');
  releaseSailors(life, ['pinzon']);
  step(30);
  assert.ok(!pinzon.ordered);
  assert.throws(() => orderSailors(life, ['nobody'], () => ({ x: 0, z: 0, pose: 'idle', faceDeg: 0 })), /No sailor/);
  assert.throws(() => orderToPost(life, 'triana', 'lombard', 'fire'), /triana is on the main deck/);
});

test('deck life: whoever holds a post moves off it when someone is ordered there', () => {
  const { life } = runDeck('santa-maria', 1);
  const bow = life.plan.posts.find((p) => p.id === 'bow') ?? assert.fail();
  const holder = life.sailors.find((s) => s.post === bow);
  const sailor = life.sailors.find((s) => s.level === bow.level && s !== holder) ?? assert.fail();
  orderToPost(life, sailor.id, 'bow', 'point');
  for (let t = 0; t < 15; t += 1 / 30) stepDeckLife(life, POSES, 1 / 30);
  assert.equal(sailor.post, bow);
  assert.ok(life.sailors.filter((s) => s.post === bow).length === 1, 'one sailor to a post');
  if (holder) assert.ok(Math.hypot(holder.x - bow.x, holder.z - bow.z) > 0.3, 'the holder stepped aside');
});
