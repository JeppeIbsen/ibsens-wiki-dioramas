// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { near } from './helpers/near.js';
import { MAX_CLOUDS, measureCloudBox, scatterClouds } from '../src/core/clouds.js';

test('clouds: cover sets the count, and a seed repeats the sky', () => {
  assert.equal(scatterClouds(0, 1).length, 0);
  assert.equal(scatterClouds(1, 1).length, MAX_CLOUDS);
  assert.equal(scatterClouds(0.5, 1).length, MAX_CLOUDS / 2);
  assert.deepEqual(scatterClouds(0.6, 9), scatterClouds(0.6, 9));
});

test('clouds: stay kilometres away and low, like shallow cumulus', () => {
  for (const c of scatterClouds(1, 3)) {
    const d = Math.hypot(c.x, c.z);
    assert.ok(d >= 4000 && d <= 24000, `distance ${d}`);
    assert.ok(c.base >= 600 && c.base + c.thickness <= 1700);
  }
});

test('clouds: the box on the sky follows bearing, height and drift', () => {
  const cloud = { x: 0, z: -10000, base: 1000, width: 2000, thickness: 500, seed: 0 };
  const box = measureCloudBox(cloud, { x: 0, z: 0 }, { x: 0, z: 0 });
  near(box.bearing, 0, 1e-12);
  near(box.baseElevation, Math.atan(0.1));
  near(box.topElevation, Math.atan(0.15));
  near(box.halfWidth, Math.atan(0.1));
  const drifted = measureCloudBox(cloud, { x: 10000, z: 0 }, { x: 0, z: 0 });
  near(drifted.bearing, Math.PI / 4, 1e-12);
  near(drifted.distance, 10000 * Math.SQRT2, 1e-6);
});
