// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { near } from './helpers/near.js';
import { bearingFromVector } from '../src/core/compass.js';
import { SHOT_KINDS, computeShotPose, pixelsPerMetre, readShot } from '../src/core/shot-pose.js';

const SHIP = { x: 100, y: 0, z: -50, headingDeg: 270 };

test('shots: read from data, refusing unknown kinds', () => {
  assert.deepEqual(readShot(['medium', 'santa-maria', { drift: 0.1 }]), { kind: 'medium', target: 'santa-maria', options: { drift: 0.1 } });
  assert.deepEqual(readShot(['wide', 'fleet']).options, {});
  assert.throws(() => readShot(['extreme', 'pinta']), /Unknown shot kind/);
});

test('shots: the camera stands at the kind distance and elevation', () => {
  for (const [name, kind] of Object.entries(SHOT_KINDS)) {
    const pose = computeShotPose(readShot([name, 'ship']), SHIP, 0);
    const d = [pose.position.x - SHIP.x, pose.position.y - SHIP.y, pose.position.z - SHIP.z];
    near(Math.hypot(...d), kind.distance, 1e-6);
    near(Math.asin(d[1] / kind.distance) * 180 / Math.PI, kind.elevationDeg, 1e-9);
    assert.equal(pose.fovDeg, kind.fovDeg);
  }
});

test('shots: bearing is relative to the heading, and drift orbits', () => {
  const beam = computeShotPose(readShot(['medium', 'ship', { bearingDeg: 90 }]), SHIP, 0);
  near(bearingFromVector(beam.position.x - SHIP.x, beam.position.z - SHIP.z), 0, 1e-9);
  const drifting = computeShotPose(readShot(['medium', 'ship', { bearingDeg: 90, drift: 2 }]), SHIP, 10);
  near(bearingFromVector(drifting.position.x - SHIP.x, drifting.position.z - SHIP.z), 20, 1e-9);
});

test('shots: pixel sizes match the plan §7 table at 1080p', () => {
  const sailor = 1.7;
  const ship = 19;
  const px = (/** @type {string} */ kind, /** @type {number} */ metres) => metres * pixelsPerMetre(kind, 1080);
  assert.ok(px('wide', sailor) >= 3 && px('wide', sailor) <= 5, `wide sailor ${px('wide', sailor)}`);
  assert.ok(px('medium', sailor) >= 8 && px('medium', sailor) <= 12, `medium sailor ${px('medium', sailor)}`);
  near(px('wide', ship), 45, 2);
  near(px('medium', ship), 110, 5);
  near(px('close', ship), 320, 10);
});
