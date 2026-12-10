// @ts-check
/**
 * Effect recipes: how many particles a burst makes, how they move, grow and fade. Smoke, flash and
 * splash are sized in metres; ink marks (a shout) are strokes sized in screen pixels around a
 * point, like marks drawn on paper. Colours are palette names. All are neutral choices: no source
 * describes the lombard's smoke or the shout beyond their happening.
 */

/**
 * @typedef {object} FxRecipe
 * @property {number} count particles per burst
 * @property {[number, number]} life seconds
 * @property {[number, number]} speed metres per second along the burst's direction (pixels per second for ink)
 * @property {number} spread 0-1: how far directions stray from the burst's direction
 * @property {number} gravity metres per second squared, downward
 * @property {number} rise metres per second, upward (smoke)
 * @property {number} drag per second: how fast speed dies away
 * @property {number} windShare share of the wind's speed a particle drifts at
 * @property {[number, number]} size at birth, metres (ink: stroke length in pixels)
 * @property {number} grow size at death over size at birth
 * @property {number} alpha
 * @property {string} colour palette name
 * @property {'soft' | 'disc' | 'stroke'} shape
 * @property {'normal' | 'add' | 'over'} layer how it is drawn: blended, added (light), or over everything (ink)
 */

/** @type {Readonly<Record<string, FxRecipe>>} */
export const FX = {
  smoke: {
    count: 26, life: [6, 11], speed: [4, 11], spread: 0.35, gravity: 0, rise: 0.4, drag: 1.4, windShare: 0.7,
    size: [1, 1.8], grow: 4, alpha: 0.85, colour: 'smoke', shape: 'soft', layer: 'normal',
  },
  flash: {
    count: 3, life: [0.08, 0.16], speed: [2, 6], spread: 0.2, gravity: 0, rise: 0, drag: 0, windShare: 0,
    size: [1.4, 2.2], grow: 1.6, alpha: 1, colour: 'flash', shape: 'soft', layer: 'add',
  },
  splash: {
    count: 28, life: [0.9, 1.6], speed: [2.5, 6], spread: 0.45, gravity: 9.8, rise: 0, drag: 0.3, windShare: 0.1,
    size: [0.15, 0.35], grow: 0.6, alpha: 0.95, colour: 'spray', shape: 'disc', layer: 'normal',
  },
  ink: {
    count: 7, life: [1.6, 1.8], speed: [0, 0], spread: 0, gravity: 0, rise: 0, drag: 0, windShare: 0,
    size: [11, 15], grow: 1, alpha: 1, colour: 'ink', shape: 'stroke', layer: 'over',
  },
};
