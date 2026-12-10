// @ts-check
/**
 * Floating bodies: heave, pitch and roll from four samples of the sea (bow, stern, port,
 * starboard), followed by a damped spring per axis so a hull has weight and never jitters.
 * Signs: pitch > 0 lifts the bow, roll > 0 lifts the starboard side.
 */
import { vectorFromBearing } from './compass.js';
import { computeWavePhases, sampleSurface } from './waves.js';

/**
 * @typedef {object} Hull
 * @property {number} length metres, bow to stern
 * @property {number} beam metres, port to starboard
 */

/**
 * @typedef {object} Place
 * @property {number} x
 * @property {number} z
 * @property {number} headingDeg compass bearing the bow points to
 */

/**
 * @typedef {object} Attitude
 * @property {number} heave metres above mean sea level
 * @property {number} pitch radians
 * @property {number} roll radians
 */

/** @typedef {Attitude & { heaveSpeed: number, pitchSpeed: number, rollSpeed: number }} FloatState */

/** @typedef {{ period: number, damping: number }} AxisResponse natural period in seconds, damping ratio */

/** @typedef {{ heave: AxisResponse, pitch: AxisResponse, roll: AxisResponse }} FloatResponse */

/** A small wooden ship: heave settles fast, roll swings slowest and longest. */
export const SHIP_RESPONSE = {
  heave: { period: 2.2, damping: 0.7 },
  pitch: { period: 2.8, damping: 0.6 },
  roll: { period: 4.0, damping: 0.35 },
};

const MAX_STEP = 1 / 120;

/**
 * The four sample points of a hull on the sea plane.
 * @param {Hull} hull
 * @param {Place} place
 * @returns {{ bow: { x: number, z: number }, stern: { x: number, z: number }, port: { x: number, z: number }, starboard: { x: number, z: number } }}
 */
export function hullSamplePoints(hull, place) {
  const ahead = vectorFromBearing(place.headingDeg);
  const right = { x: -ahead.z, z: ahead.x };
  const l = hull.length / 2;
  const b = hull.beam / 2;
  return {
    bow: { x: place.x + ahead.x * l, z: place.z + ahead.z * l },
    stern: { x: place.x - ahead.x * l, z: place.z - ahead.z * l },
    port: { x: place.x - right.x * b, z: place.z - right.z * b },
    starboard: { x: place.x + right.x * b, z: place.z + right.z * b },
  };
}

/**
 * The attitude the water asks of a hull right now.
 * @param {import('./waves.js').Wave[]} waves
 * @param {number[]} phases
 * @param {Hull} hull
 * @param {Place} place
 * @returns {Attitude}
 */
export function measureWaterAttitude(waves, phases, hull, place) {
  const p = hullSamplePoints(hull, place);
  /** @param {{ x: number, z: number }} q */
  const h = (q) => sampleSurface(waves, phases, q.x, q.z).height;
  const bow = h(p.bow);
  const stern = h(p.stern);
  const port = h(p.port);
  const starboard = h(p.starboard);
  return {
    heave: (bow + stern + port + starboard) / 4,
    pitch: Math.atan2(bow - stern, hull.length),
    roll: Math.atan2(starboard - port, hull.beam),
  };
}

/**
 * @param {Attitude} attitude
 * @returns {FloatState}
 */
export function createFloatState(attitude) {
  return { ...attitude, heaveSpeed: 0, pitchSpeed: 0, rollSpeed: 0 };
}

/**
 * One semi-implicit Euler step of a damped spring toward a goal.
 * @param {number} value
 * @param {number} speed
 * @param {number} goal
 * @param {AxisResponse} response
 * @param {number} h seconds
 * @returns {[number, number]} new value and speed
 */
function stepSpring(value, speed, goal, response, h) {
  const omega = (2 * Math.PI) / response.period;
  const accel = omega * omega * (goal - value) - 2 * response.damping * omega * speed;
  const next = speed + accel * h;
  return [value + next * h, next];
}

/**
 * Moves a floating state toward a target attitude over dt, in small substeps so any frame time
 * is stable.
 * @param {FloatState} state
 * @param {Attitude} target
 * @param {number} dt seconds
 * @param {FloatResponse} response
 * @returns {FloatState}
 */
export function stepFloatState(state, target, dt, response) {
  const steps = Math.max(1, Math.ceil(dt / MAX_STEP));
  const h = dt / steps;
  let s = state;
  for (let i = 0; i < steps; i++) {
    const [heave, heaveSpeed] = stepSpring(s.heave, s.heaveSpeed, target.heave, response.heave, h);
    const [pitch, pitchSpeed] = stepSpring(s.pitch, s.pitchSpeed, target.pitch, response.pitch, h);
    const [roll, rollSpeed] = stepSpring(s.roll, s.rollSpeed, target.roll, response.roll, h);
    s = { heave, pitch, roll, heaveSpeed, pitchSpeed, rollSpeed };
  }
  return s;
}

/**
 * Advances a floating body to time t: samples the water, then follows it.
 * @param {FloatState} state
 * @param {import('./waves.js').Wave[]} waves
 * @param {Hull} hull
 * @param {Place} place
 * @param {number} t seconds
 * @param {number} dt seconds since the last call
 * @param {FloatResponse} [response]
 * @returns {FloatState}
 */
export function floatOnWaves(state, waves, hull, place, t, dt, response = SHIP_RESPONSE) {
  const target = measureWaterAttitude(waves, computeWavePhases(waves, t), hull, place);
  return stepFloatState(state, target, dt, response);
}
