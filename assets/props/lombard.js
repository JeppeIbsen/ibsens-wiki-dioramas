// @ts-check
/**
 * The lombard (checklist lombard.md): a plain smoothbore tube, wider at the breech, on a low
 * wooden block. Length, calibre and mount are neutral choices (Not stated). The muzzle points
 * along -z; the block stands on y = 0. The 'muzzle' part marks where smoke and flash come out
 * (gun.fired); its +y points out of the bore.
 */
import { part } from '../../src/kit/part.js';
import { box, cyl } from '../../src/kit/solids.js';

/**
 * @typedef {object} LombardSettings
 * @property {number} [length] tube length, metres
 */

/**
 * @param {LombardSettings} [given]
 * @returns {{ type: string, settings: Record<string, unknown>, root: import('../../src/kit/part.js').Part }}
 */
export function lombard(given = {}) {
  const length = given.length ?? 1.5;
  const block = box([0.55, 0.7, 0.9], 'mount', [0, 0.35, 0]);
  const muzzle = part('muzzle', [0, length, 0], [], { tags: ['gun.fired'] });
  const tube = part('tube', [0, 0.95, 0.45], [cyl(0.19, 0.14, length, 'iron', 8), muzzle], { turnDeg: [-90, 0, 0], tags: ['gun.tube'] });
  return { type: 'lombard', settings: { type: 'lombard', length }, root: part('lombard', [0, 0, 0], [block, tube]) };
}
