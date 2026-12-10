// @ts-check
/**
 * Seeded random numbers, so sheets and variations repeat exactly for the same seed.
 */

/** @typedef {() => number} Random returns a float in [0, 1) */

/**
 * Creates a mulberry32 generator.
 * @param {number} seed any integer
 * @returns {Random}
 */
export function createRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let x = state;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Draws a float in [min, max).
 * @param {Random} random
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function randomBetween(random, min, max) {
  return min + (max - min) * random();
}
