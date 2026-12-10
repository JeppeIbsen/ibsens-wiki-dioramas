// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FX } from '../assets/fx.js';
import { PALETTE } from '../assets/palette.js';
import { SHIPS } from '../content/columbus/cast.js';
import { emitBurst, particleLook, stepParticles } from '../src/core/particles.js';
import { createRandom } from '../src/core/rng.js';
import { locatePart } from '../src/kit/flatten.js';
import { applyToPoint, applyToVector } from '../src/kit/transform.js';
import { DEMO_SHOTS, DEMO_SIGNAL, SHOT_SECONDS, demoCuesDue } from '../src/demo.js';
import { near } from './helpers/near.js';

/** @typedef {import('../src/core/particles.js').Particle} Particle */

/**
 * A burst of one recipe at the origin, flying along +x.
 * @param {string} kind
 * @param {number} [seed]
 */
function burstOf(kind, seed = 3) {
  /** @type {Particle[]} */
  const list = [];
  emitBurst(list, FX, kind, [0, 2, 0], [1, 0, 0], createRandom(seed));
  return list;
}

test('fx recipes: every colour is in the palette; counts and lives are sane', () => {
  for (const [kind, r] of Object.entries(FX)) {
    assert.ok(Object.hasOwn(PALETTE, r.colour), `${kind}: ${r.colour}`);
    assert.ok(r.count > 0 && r.life[0] > 0 && r.life[0] <= r.life[1], kind);
  }
  assert.ok(Object.hasOwn(PALETTE, 'ink-halo'));
  assert.throws(() => burstOf('fireworks'), /No effect recipe "fireworks"/);
});

test('particles: a burst is the same for the same seed, and flies along its direction', () => {
  assert.deepEqual(burstOf('smoke'), burstOf('smoke'));
  const smoke = burstOf('smoke');
  assert.equal(smoke.length, FX.smoke.count);
  const mean = smoke.reduce((sum, p) => sum + p.velocity[0], 0) / smoke.length;
  assert.ok(mean > FX.smoke.speed[0] * 0.8, 'out of the muzzle');
});

test('particles: smoke slows, drifts downwind and rises; spray falls; all die after their life', () => {
  const smoke = burstOf('smoke');
  const splash = burstOf('splash');
  const wind = { x: 0, z: -6 };
  for (let t = 0; t < 3; t += 1 / 30) {
    stepParticles(smoke, FX, wind, 1 / 30);
    stepParticles(splash, FX, wind, 1 / 30);
  }
  for (const p of smoke) {
    assert.ok(Math.abs(p.velocity[0]) < FX.smoke.speed[1] * 0.05, 'drag has slowed it');
    assert.ok(p.at[2] < -8, 'downwind');
  }
  assert.ok(smoke.reduce((sum, p) => sum + p.at[1], 0) / smoke.length > 2.5, 'the cloud rises');
  assert.equal(splash.length, 0, 'spray is down and gone within 3 s');
  for (let t = 0; t < 12; t += 1 / 30) stepParticles(smoke, FX, wind, 1 / 30);
  assert.equal(smoke.length, 0);
});

test('particles: smoke grows and fades; ink marks spring out and stay with their anchor', () => {
  const [p] = burstOf('smoke');
  const look = (/** @type {number} */ age) => particleLook({ ...p, age }, FX.smoke);
  assert.ok(look(p.life * 0.5).size > p.size * 2);
  assert.ok(look(p.life * 0.3).alpha > look(p.life * 0.95).alpha);
  near(look(0).alpha, 0, 1e-9);
  /** @type {Particle[]} */
  const ink = [];
  emitBurst(ink, FX, 'ink', [0, 0, 0], [0, 1, 0], createRandom(1), 'head');
  const angles = ink.map((q) => q.angle).sort((a, b) => a - b);
  assert.ok(angles[angles.length - 1] - angles[0] > Math.PI, 'all round the head');
  stepParticles(ink, FX, { x: 9, z: 0 }, 0.5, new Map([['head', /** @type {[number, number, number]} */ ([4, 5, 6])]]));
  assert.deepEqual(ink[0].at, [4, 5, 6]);
  assert.ok(particleLook(ink[0], FX.ink).radius > particleLook({ ...ink[0], age: 0 }, FX.ink).radius);
});

test('lombard: the muzzle sits at the end of the tube on the Pinta, its bore pointing outboard', () => {
  const m = locatePart(SHIPS.pinta.root, 'muzzle') ?? assert.fail('no muzzle');
  const at = applyToPoint(m, 0, 0, 0);
  const bore = applyToVector(m, 0, 1, 0);
  assert.ok(at[0] > 2 && at[2] > 5, 'starboard, aft');
  near(bore[0], 1, 1e-9);
  assert.equal(locatePart(SHIPS.nina.root, 'muzzle'), null);
});

test('demo signal: each cue comes once a round, while the camera is on the Pinta', () => {
  const round = SHOT_SECONDS * DEMO_SHOTS.length;
  /** @type {[number, string][]} */
  const due = [];
  for (let t = 1 / 60; t < round * 2; t += 1 / 60) for (const cue of demoCuesDue(t, 1 / 60)) due.push([t, cue]);
  assert.deepEqual(due.map(([, cue]) => cue), ['shout', 'fire', 'release', 'shout', 'fire', 'release']);
  for (const [t] of due) assert.equal(DEMO_SHOTS[Math.floor((t % round) / SHOT_SECONDS)][1], DEMO_SIGNAL.ship);
});
