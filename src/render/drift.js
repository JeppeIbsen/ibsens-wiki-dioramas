// @ts-check
/**
 * Small things adrift: they bob and tilt on the waves (core/buoyancy.js, a quick response for a
 * light body) and creep downwind.
 */
import { PALETTE } from '../../assets/palette.js';
import { createFloatState, floatOnWaves } from '../core/buoyancy.js';
import { compileParts } from './compile.js';
import { applyFloatPose } from './floating.js';

/** A light floating body follows the water closely. */
const DRIFT_RESPONSE = {
  heave: { period: 1.1, damping: 0.6 },
  pitch: { period: 1.2, damping: 0.5 },
  roll: { period: 1.2, damping: 0.5 },
};
/** Share of the wind speed a floating body drifts at. */
const LEEWAY = 0.02;

/**
 * @typedef {object} Drifter
 * @property {string} id
 * @property {import('./compile.js').CompiledAsset} compiled
 * @property {{ length: number, beam: number }} size
 * @property {import('../core/buoyancy.js').Place} place
 * @property {import('../core/buoyancy.js').FloatState} float
 */

/**
 * Builds a drifter; add drifter.compiled.object to the scene.
 * @param {string} id
 * @param {{ root: import('../kit/part.js').Part, size: { length: number, beam: number } }} asset
 * @param {import('../core/buoyancy.js').Place} place
 * @returns {Drifter}
 */
export function createDrifter(id, asset, place) {
  const compiled = compileParts(asset.root, PALETTE);
  compiled.object.name = id;
  return { id, compiled, size: asset.size, place: { ...place }, float: createFloatState({ heave: 0, pitch: 0, roll: 0 }) };
}

/**
 * Drifts one frame: creeps downwind, then rides the waves.
 * @param {Drifter} d
 * @param {import('../core/waves.js').Wave[]} waves
 * @param {{ x: number, z: number }} wind
 * @param {number} t
 * @param {number} dt
 */
export function drift(d, waves, wind, t, dt) {
  d.place = { ...d.place, x: d.place.x + wind.x * LEEWAY * dt, z: d.place.z + wind.z * LEEWAY * dt };
  d.float = floatOnWaves(d.float, waves, d.size, d.place, t, dt, DRIFT_RESPONSE);
  applyFloatPose(d.compiled.object, d.place, d.float);
}
