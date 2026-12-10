// @ts-check
/**
 * Shallow cumulus as a few separate puffs: flat base, domed top, kilometres away. The sky shader
 * draws each one in the angular box this module computes.
 */
import { DEG, bearingFromVector, vectorFromBearing } from './compass.js';
import { createRandom, randomBetween } from './rng.js';

export const MAX_CLOUDS = 32;

/**
 * @typedef {object} Cloud
 * @property {number} x metres east of the origin
 * @property {number} z metres south of the origin
 * @property {number} base height of the flat base, metres
 * @property {number} width metres
 * @property {number} thickness metres from base to top
 * @property {number} seed noise offset, so each puff has its own shape
 */

/**
 * @typedef {object} CloudBox where a cloud stands on the sky, in radians
 * @property {number} bearing
 * @property {number} baseElevation
 * @property {number} topElevation
 * @property {number} halfWidth
 * @property {number} distance metres
 */

/**
 * Scatters clouds around the origin. Cover 0-1 sets how many.
 * @param {number} cover
 * @param {number} seed
 * @returns {Cloud[]}
 */
export function scatterClouds(cover, seed) {
  const random = createRandom(seed);
  const count = Math.round(Math.min(Math.max(cover, 0), 1) * MAX_CLOUDS);
  return Array.from({ length: count }, () => {
    const at = vectorFromBearing(random() * 360);
    const distance = Math.sqrt(randomBetween(random, 4000 ** 2, 24000 ** 2)); // even over the area
    return {
      x: at.x * distance, z: at.z * distance,
      base: randomBetween(random, 600, 900), width: randomBetween(random, 800, 2400),
      thickness: randomBetween(random, 300, 800), seed: random() * 100,
    };
  });
}

/**
 * The angular box of a cloud seen from an eye position, after drifting with the wind.
 * @param {Cloud} cloud
 * @param {{ x: number, z: number }} drift metres moved since the start
 * @param {{ x: number, z: number }} eye
 * @returns {CloudBox}
 */
export function measureCloudBox(cloud, drift, eye) {
  const dx = cloud.x + drift.x - eye.x;
  const dz = cloud.z + drift.z - eye.z;
  const distance = Math.max(Math.hypot(dx, dz), 1);
  return {
    bearing: bearingFromVector(dx, dz) * DEG,
    baseElevation: Math.atan2(cloud.base, distance),
    topElevation: Math.atan2(cloud.base + cloud.thickness, distance),
    halfWidth: Math.atan2(cloud.width / 2, distance),
    distance,
  };
}
