// @ts-check
/**
 * A light far off at night (ocean-sky light.candle): one small warm dot of fixed size on screen
 * that rises and falls, flickers, and after a while fades out. core/glow.js moves it;
 * render/glow.js draws it. Size, distance, how far it rises and how long it shows are Not stated.
 */
import { part } from '../../src/kit/part.js';

/**
 * @typedef {object} GlowSettings
 * @property {string} colour palette name
 * @property {number} pixels diameter on screen, halo included
 * @property {number} distance metres from whoever sees it
 * @property {number} bearingDeg where, from that observer's heading (positive: to starboard)
 * @property {number} height metres above the sea at its lowest
 * @property {number} rise metres it rises and falls
 * @property {number} period seconds of one rise and fall
 * @property {number} lasts seconds from appearing to fading out
 * @property {string[]} [tags]
 */

/**
 * @param {GlowSettings} given
 * @returns {{ type: 'glow', settings: GlowSettings & { type: string }, root: import('../../src/kit/part.js').Part }}
 */
export function glow(given) {
  return { type: 'glow', settings: { ...given, type: 'glow' }, root: part('glow', [0, 0, 0], [], { tags: given.tags ?? [] }) };
}
