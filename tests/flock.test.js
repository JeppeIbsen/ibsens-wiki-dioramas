// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BIRDS } from '../content/columbus/cast.js';
import { birdOnRoute, createFlock, placeBirds, routeCentre, scatterOffset } from '../src/core/flock.js';
import { FLOCK_PASS, flockPassRoute } from '../src/demo.js';
import { near } from './helpers/near.js';

const SETTINGS = BIRDS.flock.settings;
const ROUTE = { x: 0, z: 0, headingDeg: 270, speed: 15, start: 0 };

test('flock: several hundred birds in clusters of a dozen, both candidate kinds, above the masts', () => {
  const birds = createFlock(SETTINGS, 1);
  assert.equal(birds.length, SETTINGS.size);
  assert.ok(birds.length >= 300);
  assert.deepEqual([...new Set(birds.map((b) => b.kind))].sort(), [0, 1]);
  for (let c = 0; c < birds.length; c += SETTINGS.cluster) {
    const cluster = birds.slice(c, c + SETTINGS.cluster);
    const [mx, mz] = [cluster.reduce((s, b) => s + b.along, 0) / cluster.length, cluster.reduce((s, b) => s + b.across, 0) / cluster.length];
    for (const b of cluster) assert.ok(Math.hypot(b.along - mx, b.across - mz) < 12, 'a cluster stays loose but together');
  }
  for (const b of birds) assert.ok(b.height >= SETTINGS.heights[0] && b.height <= SETTINGS.heights[1]);
  assert.deepEqual(createFlock(SETTINGS, 1), birds, 'the same seed gives the same flock');
});

test('flock: the band flies its route at its speed', () => {
  near(routeCentre(ROUTE, 10).x, -150, 1e-9);
  const b = createFlock(SETTINGS, 2)[0];
  const a = birdOnRoute(b, ROUTE, 20);
  const c = birdOnRoute(b, ROUTE, 21);
  near(Math.hypot(c.x - a.x, c.z - a.z), 15, 0.6);
});

test('flock: a scatter throws near birds out and up, leaves far ones, then settles', () => {
  const birds = createFlock(SETTINGS, 3);
  const here = birdOnRoute(birds[0], ROUTE, 5);
  const scatter = { x: here.x + 20, y: here.y - 10, z: here.z, start: 5 };
  const o = scatterOffset(birds[0], ROUTE, scatter, 8);
  assert.ok(o.x < -5 && o.y > 5, 'away from the fright and upward');
  assert.ok(o.extra > 0, 'beats faster');
  const far = { ...scatter, x: scatter.x + 2000 };
  assert.deepEqual(scatterOffset(birds[0], ROUTE, far, 8), { x: 0, y: 0, z: 0, extra: 0 });
  assert.equal(scatterOffset(birds[0], ROUTE, scatter, 4).x, 0, 'nothing before it happens');
  assert.ok(Math.abs(scatterOffset(birds[0], ROUTE, scatter, 200).x) < 0.5, 'settles back');
});

test('flock: wings beat smoothly, even through a scatter', () => {
  const birds = createFlock(SETTINGS, 4).slice(0, 24);
  const at = birdOnRoute(birds[0], ROUTE, 6);
  const scatters = [{ x: at.x, y: at.y - 5, z: at.z + 3, start: 6 }];
  for (let t = 5; t < 12; t += 0.25) {
    const a = placeBirds(birds, ROUTE, scatters, t);
    const b = placeBirds(birds, ROUTE, scatters, t + 1 / 240);
    a.forEach((p, i) => assert.ok(Math.abs(p.flapDeg - b[i].flapDeg) < 10, `bird ${i} at ${t}`));
  }
});

test('demo flock pass: the band crosses just ahead of the ship halfway through each pass', () => {
  const ship = { x: 0, z: 0 };
  const route = flockPassRoute(ship, 0);
  const mid = FLOCK_PASS.every / 2;
  const centre = routeCentre(route, mid);
  near(centre.x, -3 * mid - FLOCK_PASS.ahead, 1e-6);
  near(centre.z, 0, 1e-6);
  assert.deepEqual(flockPassRoute({ x: -30, z: 0 }, 10), route, 'stable within a pass while the ship holds its course');
  assert.equal(flockPassRoute(ship, FLOCK_PASS.every + 1).start, FLOCK_PASS.every);
});
