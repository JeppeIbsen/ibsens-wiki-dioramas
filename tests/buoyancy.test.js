// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { near } from './helpers/near.js';
import {
  createFloatState, floatOnWaves, hullSamplePoints, measureWaterAttitude, stepFloatState, SHIP_RESPONSE,
} from '../src/core/buoyancy.js';
import { buildWaveSet, computeWavePhases } from '../src/core/waves.js';
import { TRADE } from '../assets/sea-states.js';

const BOX = { length: 19, beam: 6 };
const WEST = { x: 0, z: 0, headingDeg: 270 };
const TRADE_WAVES = buildWaveSet(TRADE.systems, TRADE.seed);

test('buoyancy: sample points sit at bow, stern and beams', () => {
  const p = hullSamplePoints(BOX, WEST);
  near(p.bow.x, -9.5); near(p.bow.z, 0, 1e-12);
  near(p.stern.x, 9.5);
  near(p.starboard.z, -3, 1e-12);
  near(p.port.z, 3, 1e-12);
});

test('buoyancy: a flat sea gives a level box at zero', () => {
  const flat = TRADE_WAVES.map((w) => ({ ...w, steepness: 0 }));
  assert.deepEqual(measureWaterAttitude(flat, computeWavePhases(flat, 0), BOX, WEST), { heave: 0, pitch: 0, roll: 0 });
});

test('buoyancy: a crest under the bow lifts the bow; one to starboard lifts starboard', () => {
  const wave = { dirX: -1, dirZ: 0, wavelength: 80, steepness: 0.05, phase: 0 };
  const crestAt = (/** @type {number} */ x) => [(2 * Math.PI / 80) * x + Math.PI / 2]; // phase putting a crest at x
  assert.ok(measureWaterAttitude([wave], crestAt(-9.5), BOX, WEST).pitch > 0);
  assert.ok(measureWaterAttitude([wave], crestAt(9.5), BOX, WEST).pitch < 0);
  const north = { ...wave, dirX: 0, dirZ: -1 };
  assert.ok(measureWaterAttitude([north], [(2 * Math.PI / 80) * -3 + Math.PI / 2], BOX, WEST).roll > 0);
});

test('buoyancy: the spring settles on a still target at any frame rate', () => {
  const target = { heave: 0.5, pitch: 0.05, roll: -0.08 };
  for (const dt of [1 / 144, 1 / 60, 1 / 20, 0.5]) {
    let s = createFloatState({ heave: 0, pitch: 0, roll: 0 });
    for (let t = 0; t < 30; t += dt) s = stepFloatState(s, target, dt, SHIP_RESPONSE);
    near(s.heave, 0.5, 1e-3); near(s.pitch, 0.05, 1e-3); near(s.roll, -0.08, 1e-3);
  }
});

test('buoyancy: the box rides the trade sea without jitter, even with uneven frames', () => {
  const frames = [1 / 60, 1 / 144, 1 / 30, 1 / 60];
  let s = createFloatState(measureWaterAttitude(TRADE_WAVES, computeWavePhases(TRADE_WAVES, 0), BOX, WEST));
  const heaves = [];
  let t = 0;
  for (let i = 0; i < 2400; i++) {
    const dt = frames[i % frames.length];
    t += dt;
    s = floatOnWaves(s, TRADE_WAVES, BOX, WEST, t, dt);
    heaves.push({ h: s.heave, dt });
  }
  let worstAccel = 0;
  for (let i = 2; i < heaves.length; i++) {
    const v1 = (heaves[i - 1].h - heaves[i - 2].h) / heaves[i - 1].dt;
    const v2 = (heaves[i].h - heaves[i - 1].h) / heaves[i].dt;
    worstAccel = Math.max(worstAccel, Math.abs(v2 - v1) / heaves[i].dt);
  }
  const range = Math.max(...heaves.map((x) => x.h)) - Math.min(...heaves.map((x) => x.h));
  assert.ok(range > 0.3, `the box should move with the sea (range ${range.toFixed(2)} m)`);
  assert.ok(worstAccel < 3, `heave acceleration ${worstAccel.toFixed(2)} m/s² is too jerky`);
});
