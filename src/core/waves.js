// @ts-check
/**
 * Gerstner waves on the CPU: the twin of the ocean shader (src/render/glsl/waves.glsl.js).
 * Both use the same formula, so floating things sit on the drawn surface.
 *
 * A rest point (x0, z0) of the flat sea moves to
 *   x = x0 + Σ dx·a·cos f,   y = Σ a·sin f,   z = z0 + Σ dz·a·cos f
 * with f = k·(dx·x0 + dz·z0) + φ,  k = 2π/λ,  a = steepness/k,  φ = phase − ω·t,  ω = √(g·k).
 */
import { createRandom, randomBetween } from './rng.js';
import { towardFrom, vectorFromBearing } from './compass.js';

export const GRAVITY = 9.81;
const TAU = 2 * Math.PI;

/**
 * @typedef {object} Wave
 * @property {number} dirX unit direction of travel, east component
 * @property {number} dirZ unit direction of travel, south component (+z is south)
 * @property {number} wavelength metres
 * @property {number} steepness k·a; the sum over all waves must stay below 1
 * @property {number} phase radians at t = 0
 */

/**
 * @typedef {object} WaveSystem one group of waves from one direction (wind sea or swell)
 * @property {number} fromDeg bearing the waves come from
 * @property {number} height significant wave height in metres (four times the rms height)
 * @property {number} wavelength peak wavelength in metres
 * @property {number} count number of component waves
 * @property {number} spreadDeg directions vary by up to ± this many degrees
 * @property {number} [minFactor] shortest wavelength as a fraction of the peak (default 0.5)
 * @property {number} [maxFactor] longest wavelength as a fraction of the peak (default 1.6)
 */

/** @typedef {{ x: number, y: number, z: number }} Vec3 */

/** @param {Wave} wave @returns {number} wave number k */
export function waveNumber(wave) {
  return TAU / wave.wavelength;
}

/** @param {Wave} wave @returns {number} deep-water angular frequency ω = √(g·k) */
export function angularFrequency(wave) {
  return Math.sqrt(GRAVITY * waveNumber(wave));
}

/** @param {Wave} wave @returns {number} amplitude in metres */
export function waveAmplitude(wave) {
  return wave.steepness / waveNumber(wave);
}

/**
 * @param {number} angle radians
 * @returns {number} the same angle in [0, 2π)
 */
function wrapAngle(angle) {
  const r = angle % TAU;
  return r < 0 ? r + TAU : r;
}

/**
 * The phase φ of every wave at time t, wrapped to [0, 2π). The shader receives these as
 * uniforms, so it never multiplies large times in single precision.
 * @param {Wave[]} waves
 * @param {number} t seconds
 * @returns {number[]}
 */
export function computeWavePhases(waves, t) {
  return waves.map((w) => wrapAngle(w.phase - angularFrequency(w) * t));
}

/**
 * Where a rest point of the flat sea moves to.
 * @param {Wave[]} waves
 * @param {number[]} phases from computeWavePhases
 * @param {number} x0
 * @param {number} z0
 * @returns {Vec3}
 */
export function displaceRestPoint(waves, phases, x0, z0) {
  let x = x0;
  let y = 0;
  let z = z0;
  waves.forEach((w, i) => {
    const k = waveNumber(w);
    const a = w.steepness / k;
    const f = k * (w.dirX * x0 + w.dirZ * z0) + phases[i];
    x += w.dirX * a * Math.cos(f);
    y += a * Math.sin(f);
    z += w.dirZ * a * Math.cos(f);
  });
  return { x, y, z };
}

/**
 * Unit normal of the surface at a displaced rest point, from the analytic tangents.
 * @param {Wave[]} waves
 * @param {number[]} phases
 * @param {number} x0
 * @param {number} z0
 * @returns {Vec3}
 */
export function restPointNormal(waves, phases, x0, z0) {
  const t = { x: 1, y: 0, z: 0 };
  const b = { x: 0, y: 0, z: 1 };
  waves.forEach((w, i) => {
    const f = waveNumber(w) * (w.dirX * x0 + w.dirZ * z0) + phases[i];
    const sin = w.steepness * Math.sin(f);
    const cos = w.steepness * Math.cos(f);
    t.x -= w.dirX * w.dirX * sin; t.y += w.dirX * cos; t.z -= w.dirX * w.dirZ * sin;
    b.x -= w.dirX * w.dirZ * sin; b.y += w.dirZ * cos; b.z -= w.dirZ * w.dirZ * sin;
  });
  const n = { x: b.y * t.z - b.z * t.y, y: b.z * t.x - b.x * t.z, z: b.x * t.y - b.y * t.x };
  const len = Math.hypot(n.x, n.y, n.z);
  return { x: n.x / len, y: n.y / len, z: n.z / len };
}

/**
 * Finds the rest point that the waves move to (x, z), by fixed-point iteration. Each step
 * shrinks the error by about the total steepness.
 * @param {Wave[]} waves
 * @param {number[]} phases
 * @param {number} x
 * @param {number} z
 * @param {number} [iterations]
 * @returns {{ x0: number, z0: number }}
 */
export function findRestPoint(waves, phases, x, z, iterations = 5) {
  let x0 = x;
  let z0 = z;
  for (let i = 0; i < iterations; i++) {
    const p = displaceRestPoint(waves, phases, x0, z0);
    x0 += x - p.x;
    z0 += z - p.z;
  }
  return { x0, z0 };
}

/**
 * Height and normal of the sea surface above the world point (x, z).
 * @param {Wave[]} waves
 * @param {number[]} phases
 * @param {number} x
 * @param {number} z
 * @returns {{ height: number, normal: Vec3 }}
 */
export function sampleSurface(waves, phases, x, z) {
  const { x0, z0 } = findRestPoint(waves, phases, x, z);
  return { height: displaceRestPoint(waves, phases, x0, z0).y, normal: restPointNormal(waves, phases, x0, z0) };
}

/**
 * Builds the component waves of one system: equal amplitudes that add up to the significant
 * height, wavelengths spread around the peak, directions spread around the travel bearing.
 * @param {WaveSystem} system
 * @param {() => number} random
 * @returns {Wave[]}
 */
function buildSystemWaves(system, random) {
  const amplitude = (system.height / 4) * Math.sqrt(2 / system.count);
  const lo = Math.log(system.minFactor ?? 0.5);
  const hi = Math.log(system.maxFactor ?? 1.6);
  return Array.from({ length: system.count }, (_, i) => {
    const slot = system.count === 1 ? 0.5 : (i + randomBetween(random, 0.2, 0.8)) / system.count;
    const wavelength = system.wavelength * Math.exp(lo + (hi - lo) * slot);
    const bearing = towardFrom(system.fromDeg) + randomBetween(random, -system.spreadDeg, system.spreadDeg);
    const dir = vectorFromBearing(bearing);
    const steepness = (TAU / wavelength) * amplitude;
    return { dirX: dir.x, dirZ: dir.z, wavelength, steepness, phase: random() * TAU };
  });
}

/**
 * Builds a repeatable wave set from one or more systems.
 * @param {WaveSystem[]} systems
 * @param {number} seed
 * @returns {Wave[]}
 */
export function buildWaveSet(systems, seed) {
  const random = createRandom(seed);
  const waves = systems.flatMap((system) => buildSystemWaves(system, random));
  const total = waves.reduce((sum, w) => sum + w.steepness, 0);
  if (total >= 1) throw new Error(`Total wave steepness ${total.toFixed(2)} must stay below 1`);
  return waves;
}

/**
 * Significant height of a wave set: four times the rms surface height.
 * @param {Wave[]} waves
 * @returns {number}
 */
export function significantHeight(waves) {
  return 4 * Math.sqrt(waves.reduce((sum, w) => sum + waveAmplitude(w) ** 2 / 2, 0));
}
