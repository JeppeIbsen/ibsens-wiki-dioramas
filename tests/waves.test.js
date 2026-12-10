// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bearingFromVector, towardFrom, vectorFromBearing } from '../src/core/compass.js';
import { createRandom } from '../src/core/rng.js';
import {
  angularFrequency, buildWaveSet, computeWavePhases, displaceRestPoint, restPointNormal,
  sampleSurface, significantHeight, waveAmplitude,
} from '../src/core/waves.js';

/** @param {number} a @param {number} b @param {number} [eps] */
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) <= eps, `${a} vs ${b}`);

const UNIT = { dirX: 1, dirZ: 0, wavelength: 2 * Math.PI, steepness: 0.5, phase: 0 };
const TRADE = buildWaveSet([
  { fromDeg: 45, height: 1.3, wavelength: 40, count: 6, spreadDeg: 35 },
  { fromDeg: 70, height: 0.6, wavelength: 150, count: 2, spreadDeg: 10 },
], 7);

test('compass: bearings map to world axes (+x east, -z north)', () => {
  const east = vectorFromBearing(90);
  near(east.x, 1); near(east.z, 0);
  const north = vectorFromBearing(0);
  near(north.x, 0); near(north.z, -1);
  near(bearingFromVector(-1, 1), 225);
  assert.equal(towardFrom(45), 225);
});

test('rng: repeats for a seed and stays in [0, 1)', () => {
  const a = createRandom(3);
  const b = createRandom(3);
  const values = Array.from({ length: 1000 }, () => a());
  assert.deepEqual(values.slice(0, 5), Array.from({ length: 5 }, () => b()));
  assert.ok(values.every((v) => v >= 0 && v < 1));
});

test('waves: one wave gives the textbook Gerstner values', () => {
  const phases = computeWavePhases([UNIT], 0);
  assert.deepEqual(displaceRestPoint([UNIT], phases, 0, 0), { x: 0.5, y: 0, z: 0 });
  const crest = displaceRestPoint([UNIT], phases, Math.PI / 2, 0);
  near(crest.x, Math.PI / 2); near(crest.y, 0.5); near(crest.z, 0);
  near(waveAmplitude(UNIT), 0.5);
});

test('waves: deep-water speed, and crests travel along the wave direction', () => {
  const long = { ...UNIT, wavelength: 100, steepness: 0.01 };
  const speed = angularFrequency(long) / (2 * Math.PI / 100);
  near(speed, Math.sqrt(9.81 * 100 / (2 * Math.PI)));
  const crestX = 25;
  near(displaceRestPoint([long], computeWavePhases([long], 0), crestX, 0).y, waveAmplitude(long));
  near(displaceRestPoint([long], computeWavePhases([long], 2), crestX + 2 * speed, 0).y, waveAmplitude(long), 1e-9);
});

test('waves: phases are wrapped to [0, 2π)', () => {
  const phases = computeWavePhases(TRADE, 12345.6);
  assert.ok(phases.every((p) => p >= 0 && p < 2 * Math.PI));
});

test('waves: the analytic normal matches finite differences', () => {
  const phases = computeWavePhases(TRADE, 3.3);
  const h = 1e-4;
  for (const [x0, z0] of [[0, 0], [12.5, -40], [-300, 81]]) {
    const p = displaceRestPoint(TRADE, phases, x0, z0);
    const px = displaceRestPoint(TRADE, phases, x0 + h, z0);
    const pz = displaceRestPoint(TRADE, phases, x0, z0 + h);
    const t = [px.x - p.x, px.y - p.y, px.z - p.z];
    const b = [pz.x - p.x, pz.y - p.y, pz.z - p.z];
    const n = [b[1] * t[2] - b[2] * t[1], b[2] * t[0] - b[0] * t[2], b[0] * t[1] - b[1] * t[0]];
    const len = Math.hypot(...n);
    const exact = restPointNormal(TRADE, phases, x0, z0);
    near(exact.x, n[0] / len, 1e-6); near(exact.y, n[1] / len, 1e-6); near(exact.z, n[2] / len, 1e-6);
  }
});

test('waves: sampling a world point finds the displaced surface there', () => {
  const phases = computeWavePhases(TRADE, 8.25);
  for (const [x0, z0] of [[0, 0], [7, 3], [-55.5, 120], [1000, -1000]]) {
    const p = displaceRestPoint(TRADE, phases, x0, z0);
    near(sampleSurface(TRADE, phases, p.x, p.z).height, p.y, 1e-6);
  }
});

test('waves: flat sea when every steepness is zero', () => {
  const flat = TRADE.map((w) => ({ ...w, steepness: 0 }));
  const s = sampleSurface(flat, computeWavePhases(flat, 4), 10, 20);
  assert.equal(s.height, 0);
  assert.deepEqual(s.normal, { x: 0, y: 1, z: 0 });
});

test('waves: wave sets repeat per seed and match the asked height and direction', () => {
  const systems = [{ fromDeg: 45, height: 1.3, wavelength: 40, count: 6, spreadDeg: 35 }];
  assert.deepEqual(buildWaveSet(systems, 1), buildWaveSet(systems, 1));
  assert.notDeepEqual(buildWaveSet(systems, 1), buildWaveSet(systems, 2));
  const waves = buildWaveSet(systems, 1);
  near(significantHeight(waves), 1.3, 1e-9);
  for (const w of waves) {
    const off = Math.abs(((bearingFromVector(w.dirX, w.dirZ) - 225 + 540) % 360) - 180);
    assert.ok(off <= 35 + 1e-9, `direction ${off}° off the travel bearing`);
  }
});

test('waves: a set that would fold over is refused', () => {
  assert.throws(() => buildWaveSet([{ fromDeg: 0, height: 20, wavelength: 20, count: 4, spreadDeg: 0 }], 1), /steepness/);
});
