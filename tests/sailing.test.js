// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { near } from './helpers/near.js';
import {
  apparentWind, chooseSwing, computeHeel, easeAngle, headingDifference, rideWithHeel, rudderAngle, sailFill, steerCourse, swingFlat, toShipFrame,
} from '../src/core/sailing.js';
import { createWake, hullFoamEdges, recordWake, wakeRibbon } from '../src/core/wake.js';
import { createFloatState } from '../src/core/buoyancy.js';

const WEST = { x: 0, z: 0, headingDeg: 270, speed: 3, turnRate: 0 };

test('sailing: heading difference takes the short way round', () => {
  assert.equal(headingDifference(350, 10), 20);
  assert.equal(headingDifference(10, 350), -20);
  assert.equal(headingDifference(0, 180), 180);
});

test('sailing: a course moves ahead and turns smoothly to its goal', () => {
  let c = WEST;
  for (let i = 0; i < 100; i++) c = steerCourse(c, 270, 0.1);
  near(c.x, -30, 1e-9); near(c.z, 0, 1e-9);
  /** @type {number[]} */
  const rates = [];
  for (let i = 0; i < 1200; i++) { c = steerCourse(c, 300, 1 / 20); rates.push(c.turnRate); }
  near(c.headingDeg, 300, 0.05);
  assert.ok(Math.max(...rates) <= 3 + 1e-9, 'never turns faster than the helm allows');
  const jumps = rates.slice(1).map((r, i) => Math.abs(r - rates[i]));
  assert.ok(Math.max(...jumps) <= 0.8 / 20 + 1e-9, 'the turn rate eases in and out');
});

test('sailing: world vectors seen from the ship', () => {
  const ahead = toShipFrame({ x: -1, z: 0 }, 270); // heading west, a vector pointing west
  near(ahead.x, 0, 1e-12); near(ahead.z, -1, 1e-12);
  const north = toShipFrame({ x: 0, z: -1 }, 270); // north is to starboard when heading west
  near(north.x, 1, 1e-12);
  const still = apparentWind({ x: 0, z: 0 }, WEST); // no wind: the ship feels its own speed from ahead
  near(still.z, 3, 1e-12);
});

test('sailing: yards swing to meet the wind, within their limit, by the short way', () => {
  near(chooseSwing({ x: 0, z: 1 }, { x: 0, z: -5 }, 35), 0, 1e-9); // wind from astern on a square sail
  near(chooseSwing({ x: 0, z: 1 }, { x: 1, z: -1 }, 35), -35, 1e-9); // quartering wind: braced to the limit
  near(chooseSwing({ x: 0, z: 1 }, { x: 0.3, z: -1 }, 35), headingDifference(0, Math.atan2(-0.3, 1) * 180 / Math.PI), 1e-9);
  const n = swingFlat({ x: 0, z: 1 }, 90);
  near(n.x, 1, 1e-12); near(n.z, 0, 1e-12);
  near(chooseSwing({ x: 1, z: 0 }, { x: 0, z: 0 }, 60), 0);
});

test('sailing: sails fill toward the wind, and flutter when it runs along them', () => {
  const full = sailFill({ x: 0, z: 1 }, { x: 0, z: 8 }, 1);
  near(full.billow, 1); near(full.flutter, 0);
  const back = sailFill({ x: 0, z: 1 }, { x: 0, z: -8 }, 1);
  near(back.billow, -1);
  const luff = sailFill({ x: 0, z: 1 }, { x: 8, z: 0 }, 1);
  near(luff.billow, 0, 1e-12); assert.ok(luff.flutter > 0.2);
});

test('sailing: a ship heels outward on a turn and away from the wind; the rudder follows the turn', () => {
  assert.ok(computeHeel({ ...WEST, turnRate: 2 }, { x: 0, z: 0 }) > 0, 'turning to starboard lifts starboard');
  assert.ok(computeHeel(WEST, { x: -5, z: 0 }) > 0, 'wind blowing to port heels her to port');
  assert.equal(rudderAngle({ ...WEST, turnRate: 1 }), 8);
  assert.equal(rudderAngle({ ...WEST, turnRate: -10 }), -30);
});

test('sailing: heel adds to the roll the sea asks for', () => {
  const flat = [{ dirX: 1, dirZ: 0, wavelength: 50, steepness: 0, phase: 0 }];
  let s = createFloatState({ heave: 0, pitch: 0, roll: 0 });
  for (let i = 0; i < 600; i++) s = rideWithHeel(s, flat, { length: 19, beam: 6 }, WEST, 0.05, i / 60, 1 / 60);
  near(s.roll, 0.05, 1e-3);
});

test('wake: drops points behind the stern, forgets old ones, and widens and fades with age', () => {
  let w = createWake(10, 2);
  for (let t = 0; t <= 20; t += 0.5) w = recordWake(w, { x: -3 * t, z: 0 }, t);
  assert.ok(w.points.every((p) => 20 - p.t <= 10));
  const edges = wakeRibbon(w, { x: -60, z: 0 }, 20, { startWidth: 4, spread: 1 });
  const oldest = edges[0];
  const newest = edges[edges.length - 1];
  near(Math.abs(newest.lz - newest.rz), 4, 1e-9);
  assert.ok(Math.abs(oldest.lz - oldest.rz) > 12);
  assert.equal(newest.fade, 1);
  assert.ok(oldest.fade < 0.05);
  near(newest.along, 0); assert.ok(oldest.along > 25);
  assert.deepEqual(wakeRibbon(createWake(), { x: 0, z: 0 }, 0, { startWidth: 4, spread: 1 }), []);
});

test('sailing: easeAngle closes the gap the short way, the same at any frame rate', () => {
  let a = 350;
  let b = 350;
  for (let i = 0; i < 60; i++) a = easeAngle(a, 20, 1 / 60, 1);
  for (let i = 0; i < 20; i++) b = easeAngle(b, 20, 1 / 20, 1);
  near(a, b, 1e-9);
  near(headingDifference(350, a), 30 * (1 - Math.exp(-1)), 1e-9);
});

test('wake: foam hugs the hull from midships to the bow', () => {
  const [mid, bow] = hullFoamEdges({ x: 0, z: 0, headingDeg: 270 }, { length: 19, beam: 6 });
  near(Math.abs(mid.lz - mid.rz), 6.7, 1e-9);
  near((bow.lx + bow.rx) / 2, -9.5, 1e-9);
  assert.equal(bow.fade, 1);
});
