// @ts-check
/**
 * The bird type (checklist birds.md): at 1-4 px a bird is only its size, wingspan, colour and
 * wingbeat, drawn as a flapping "v" that faces the camera. A flock is many birds in loose
 * clusters; core/flock.js moves them and render/flock.js draws them.
 */
import { part } from '../../src/kit/part.js';

/**
 * @typedef {object} BirdSettings
 * @property {number} size body length, metres
 * @property {number} span wingspan, metres
 * @property {string} shape what the body is like, e.g. 'curlew' (only the body length draws it)
 * @property {{ back: string, belly: string }} colour palette names
 */

/**
 * @typedef {object} BirdAsset
 * @property {'bird'} type
 * @property {BirdSettings & { type: string }} settings
 * @property {import('../../src/kit/part.js').Part} root
 */

/**
 * @param {BirdSettings} given
 * @returns {BirdAsset}
 */
export function bird(given) {
  const root = part('bird', [0, 0, 0], ['body', 'wing-left', 'wing-right'].map((name) => part(name, [0, 0, 0], [])));
  return { type: 'bird', settings: { ...given, type: 'bird' }, root };
}

/**
 * @typedef {object} FlockSettings
 * @property {number} size how many birds
 * @property {number} cluster birds per cluster
 * @property {string[]} kinds cast ids of the birds it mixes, e.g. ['curlew', 'plover']
 * @property {[number, number]} heights metres above the sea
 * @property {{ across: number, along: number }} spread metres the clusters spread over
 * @property {number} speed metres per second
 * @property {[number, number]} wingbeat beats per second
 * @property {Record<string, unknown>} [notes] sourced facts the flock stands for, e.g. kind: 'field'
 */

/**
 * @param {FlockSettings} given
 * @returns {{ type: 'flock', settings: FlockSettings & Record<string, unknown>, root: import('../../src/kit/part.js').Part }}
 */
export function flock(given) {
  return { type: 'flock', settings: { ...given.notes, ...given, type: 'flock' }, root: part('flock', [0, 0, 0], []) };
}
