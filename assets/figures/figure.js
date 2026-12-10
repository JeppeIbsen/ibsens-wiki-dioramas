// @ts-check
/**
 * The figure type (checklist crew-1492): a flat person seen side on, turned to face the camera.
 * A rig of limbs (head, torso, arms, legs, a hand slot for props), posed from assets/figures/
 * poses.js. At 8-12 px tall only silhouette, posture, one garment colour and carried objects
 * show, so there are no faces, hats or belts. Proportions are neutral choices.
 */
import { part } from '../../src/kit/part.js';
import { HAND_PROPS, POSES } from './poses.js';

/** @typedef {import('../../src/core/pose.js').FigureRig} FigureRig */

/** An adult of 1.76 m. Arms and legs are a little thick so they read at a few pixels. */
const BASE_RIG = {
  sole: 0.04, foot: 0.22, shin: 0.44, thigh: 0.44, torso: 0.52, neck: 0.08, head: 0.12,
  upperArm: 0.3, forearm: 0.3, torsoWidth: 0.36, armWidth: 0.13, legWidth: 0.16, footWidth: 0.08,
};
const BASE_HEIGHT = 1.76;

/** crew-1492, Not stated: one muted garment colour per figure from a small earth-tone palette. */
export const CREW_GARMENTS = ['garment-linen', 'garment-ochre', 'garment-russet', 'garment-grey', 'garment-brown'];

/**
 * @typedef {object} FigureSettings
 * @property {number} [height] metres
 * @property {string} [skin] palette name
 * @property {string[]} [garments] palette names; each figure gets one
 * @property {string} [hose] palette name for legs and shoes
 * @property {Record<string, string>} [poses] checklist id → pose name, e.g. 'pose.trap': 'reach'
 * @property {string} [ship] cast id of the ship the figure is aboard
 * @property {string} [role] e.g. 'captain'
 * @property {string} [post] where it stands when nothing else is asked, e.g. 'bow'
 * @property {number} [count] how many figures this entry stands for
 */

/**
 * @typedef {object} FigureAsset
 * @property {'figure'} type
 * @property {Record<string, unknown>} settings
 * @property {import('../../src/kit/part.js').Part} root named parts, tagged with the poses it draws
 * @property {FigureRig} rig
 * @property {{ skin: string, garments: string[], hose: string }} paints
 */

/**
 * The rig for a height.
 * @param {number} height metres
 * @returns {FigureRig}
 */
export function scaleRig(height) {
  const k = height / BASE_HEIGHT;
  return /** @type {FigureRig} */ (Object.fromEntries(Object.entries(BASE_RIG).map(([key, v]) => [key, v * k])));
}

/**
 * Checks that each checklist id names a pose that exists.
 * @param {Record<string, string>} poses
 */
function checkPoses(poses) {
  for (const [id, name] of Object.entries(poses)) {
    if (!Object.hasOwn(POSES, name)) throw new Error(`figure: "${id}" names unknown pose "${name}"`);
  }
}

/**
 * Builds a figure.
 * @param {FigureSettings} [given]
 * @returns {FigureAsset}
 */
export function figure(given = {}) {
  const poses = given.poses ?? {};
  checkPoses(poses);
  const height = given.height ?? 1.7;
  const paints = { skin: given.skin ?? 'skin-crew', garments: given.garments ?? CREW_GARMENTS, hose: given.hose ?? 'hose' };
  const limbs = ['head', 'torso', 'arm-near', 'arm-far', 'leg-near', 'leg-far', 'hand-slot'].map((name) => part(name, [0, 0, 0], []));
  const root = part('figure', [0, 0, 0], limbs, { tags: Object.keys(poses) });
  const settings = { ...given, type: 'figure', height, poses, handProps: Object.keys(HAND_PROPS) };
  return { type: 'figure', settings, root, rig: scaleRig(height), paints };
}
