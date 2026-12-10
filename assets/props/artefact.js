// @ts-check
/**
 * Floating artefacts (ocean-sky sea.artefacts). Main says only "several artefacts floating", so
 * these are plain dark shapes, nothing anyone could name: a bar, a slab, a lump. The waterline
 * is y = 0; about half of each floats above it. Shapes and sizes are Not stated.
 */
import { part } from '../../src/kit/part.js';
import { poly } from '../../src/kit/shapes2d.js';
import { box, cyl, extrude, moveSolid } from '../../src/kit/solids.js';

/** @typedef {'bar' | 'slab' | 'lump'} ArtefactShape */

/**
 * @typedef {object} ArtefactSettings
 * @property {ArtefactShape} shape
 * @property {number} length metres, the longest side
 * @property {string[]} [tags]
 */

/**
 * The shape's solids, lying on the water.
 * @param {ArtefactShape} shape
 * @param {number} length
 */
function artefactSolids(shape, length) {
  if (shape === 'bar') {
    const section = poly([[-0.1, -0.08], [0.09, -0.1], [0.12, 0.04], [0.02, 0.1], [-0.11, 0.05]]);
    return [extrude(section, length, 'artefact')];
  }
  if (shape === 'slab') return [box([length * 0.55, 0.14, length], 'artefact-wet'), box([length * 0.3, 0.06, length * 0.4], 'artefact', [0.05, 0.09, 0.1])];
  return [moveSolid(cyl(length * 0.5, length * 0.32, length * 0.55, 'artefact', 5), [0, -length * 0.25, 0])];
}

/**
 * @param {ArtefactSettings} given
 * @returns {{ type: 'artefact', settings: Record<string, unknown>, root: import('../../src/kit/part.js').Part, size: { length: number, beam: number } }}
 */
export function artefact(given) {
  const root = part('artefact', [0, 0, 0], artefactSolids(given.shape, given.length), { tags: given.tags ?? [] });
  const beam = given.shape === 'bar' ? 0.25 : given.shape === 'slab' ? given.length * 0.55 : given.length;
  return { type: 'artefact', settings: { ...given, type: 'artefact' }, root, size: { length: given.length, beam } };
}
