// @ts-check
/**
 * Camera shots as data, e.g. ['medium', 'santa-maria', { drift: 0.1 }]. Pure: computes where the
 * camera stands and looks; render/shots.js applies it. Distances are plan §7's starting table.
 */
import { DEG, directionFromBearing } from './compass.js';

/**
 * @typedef {object} ShotKind
 * @property {number} distance metres from camera to target
 * @property {number} elevationDeg how far above the target's horizon the camera stands
 * @property {number} frameDeg how far below the frame's centre the target sits
 * @property {number} fovDeg vertical field of view
 */

/** @type {Readonly<Record<string, ShotKind>>} */
export const SHOT_KINDS = {
  wide: { distance: 850, elevationDeg: 6, frameDeg: 3, fovDeg: 30 },
  medium: { distance: 340, elevationDeg: 4, frameDeg: 2, fovDeg: 30 },
  close: { distance: 120, elevationDeg: 3, frameDeg: 1, fovDeg: 30 },
};

/**
 * @typedef {object} ShotOptions
 * @property {number} [bearingDeg] where the camera stands, seen from the target, relative to the
 *   target's heading: 90 is off the starboard beam, 270 off the port beam (default 100)
 * @property {number} [drift] orbit speed around the target, degrees per second (default 0)
 */

/**
 * @typedef {object} Shot
 * @property {string} kind a key of SHOT_KINDS
 * @property {string} target actor id
 * @property {ShotOptions} options
 */

/**
 * @typedef {object} ShotTarget
 * @property {number} x
 * @property {number} y
 * @property {number} z
 * @property {number} headingDeg compass bearing the target faces
 */

/**
 * @typedef {object} ShotPose
 * @property {{ x: number, y: number, z: number }} position
 * @property {{ x: number, y: number, z: number }} lookAt
 * @property {number} fovDeg
 */

/**
 * Reads a shot written as data.
 * @param {[string, string, ShotOptions?]} data [kind, target, options]
 * @returns {Shot}
 */
export function readShot(data) {
  const [kind, target, options = {}] = data;
  if (!Object.hasOwn(SHOT_KINDS, kind)) throw new Error(`Unknown shot kind "${kind}"`);
  if (typeof target !== 'string' || target === '') throw new Error('A shot needs a target id');
  return { kind, target, options };
}

/**
 * Where the camera stands and looks at time t.
 * @param {Shot} shot
 * @param {ShotTarget} target
 * @param {number} t seconds since the shot began
 * @returns {ShotPose}
 */
export function computeShotPose(shot, target, t) {
  const kind = SHOT_KINDS[shot.kind];
  const bearing = target.headingDeg + (shot.options.bearingDeg ?? 100) + (shot.options.drift ?? 0) * t;
  const toCamera = directionFromBearing(bearing, kind.elevationDeg);
  const lift = kind.distance * Math.tan(kind.frameDeg * DEG);
  return {
    position: { x: target.x + toCamera.x * kind.distance, y: target.y + toCamera.y * kind.distance, z: target.z + toCamera.z * kind.distance },
    lookAt: { x: target.x, y: target.y + lift, z: target.z },
    fovDeg: kind.fovDeg,
  };
}

/**
 * How many screen pixels one metre covers at the target, for a viewport height.
 * @param {string} kindName
 * @param {number} viewportHeight pixels
 * @returns {number}
 */
export function pixelsPerMetre(kindName, viewportHeight) {
  const kind = SHOT_KINDS[kindName];
  return viewportHeight / (2 * kind.distance * Math.tan((kind.fovDeg / 2) * DEG));
}
