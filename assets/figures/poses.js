// @ts-check
/**
 * Pose keyframes for the figure type (angles in degrees, see src/core/pose.js). The poses are
 * built to read as silhouettes about ten pixels tall: arms swing well clear of the body.
 * idle, walk, haul, point, look, reach, gather and fire are plan §5.2's list; clutch holds a
 * caught bird (crew-1492 pose.trap). Walk steps on its events; fire fires on its event.
 */

/** @typedef {import('../../src/core/pose.js').Joints} Joints */
/** @typedef {import('../../src/core/pose.js').Pose} Pose */

/** @type {Joints} */
const STAND = { lean: 2, neck: 0, shoulderA: 4, elbowA: 8, shoulderB: -4, elbowB: 8, hipA: 2, kneeA: 2, hipB: -2, kneeB: 2 };

/**
 * A standing pose with some joints changed.
 * @param {Partial<Joints>} changes
 * @returns {Joints}
 */
function stand(changes) {
  return { ...STAND, ...changes };
}

/**
 * A pose from keys given as [seconds, joints].
 * @param {boolean} loop
 * @param {number} period
 * @param {[number, Joints][]} keys
 * @param {[number, string][]} [events]
 * @returns {Pose}
 */
function pose(loop, period, keys, events = []) {
  return { loop, period, keys: keys.map(([at, joints]) => ({ at, joints })), events: events.map(([at, kind]) => ({ at, kind })) };
}

/** Legs braced for hauling: near leg forward, far leg back. */
const BRACED = { hipA: 28, kneeA: 8, hipB: -20, kneeB: 4 };
/** Legs in a lunge toward the gun. */
const LUNGE = { hipA: 26, kneeA: 24, hipB: -18, kneeB: 12 };

/** @type {Readonly<Record<string, Pose>>} */
export const POSES = {
  idle: pose(true, 5, [
    [0, STAND],
    [2.5, stand({ lean: 4, neck: 5, shoulderA: 7, elbowA: 14, shoulderB: -1, hipA: 0, kneeA: 5, hipB: -4, kneeB: 0 })],
  ]),
  walk: pose(true, 1.1, [
    [0, stand({ lean: 6, hipA: 24, kneeA: 4, hipB: -18, kneeB: 12, shoulderA: -22, elbowA: 14, shoulderB: 24, elbowB: 26 })],
    [0.275, stand({ lean: 6, hipA: 2, kneeA: 6, hipB: 10, kneeB: 50, shoulderA: 0, elbowA: 14, shoulderB: 0, elbowB: 16 })],
    [0.55, stand({ lean: 6, hipA: -18, kneeA: 12, hipB: 24, kneeB: 4, shoulderA: 24, elbowA: 26, shoulderB: -22, elbowB: 14 })],
    [0.825, stand({ lean: 6, hipA: 10, kneeA: 50, hipB: 2, kneeB: 6, shoulderA: 0, elbowA: 16, shoulderB: 0, elbowB: 14 })],
  ], [[0, 'footstep'], [0.55, 'footstep']]),
  haul: pose(true, 1.8, [
    [0, stand({ ...BRACED, lean: -6, shoulderA: 118, elbowA: 4, shoulderB: 100, elbowB: 10 })],
    [0.9, stand({ ...BRACED, lean: -26, kneeA: 14, shoulderA: 68, elbowA: 50, shoulderB: 58, elbowB: 64 })],
  ]),
  point: pose(true, 3, [
    [0, stand({ lean: 6, neck: -4, shoulderA: 94, elbowA: 0, shoulderB: -6, elbowB: 14, hipA: 12, kneeA: 4, hipB: -8 })],
    [1.2, stand({ lean: 8, neck: -4, shoulderA: 100, elbowA: 0, shoulderB: -6, elbowB: 14, hipA: 12, kneeA: 4, hipB: -8 })],
    [1.5, stand({ lean: 6, neck: -4, shoulderA: 92, elbowA: 0, shoulderB: -6, elbowB: 14, hipA: 12, kneeA: 4, hipB: -8 })],
  ]),
  look: pose(true, 6, [
    [0, stand({ lean: 8, neck: -6, shoulderA: 120, elbowA: 130, shoulderB: 32, elbowB: 20, hipA: 8, hipB: -6 })],
    [3, stand({ lean: 13, neck: -8, shoulderA: 116, elbowA: 132, shoulderB: 38, elbowB: 16, hipA: 10, hipB: -6 })],
  ]),
  reach: pose(true, 2.4, [
    [0, stand({ lean: -6, neck: -24, shoulderA: 162, elbowA: 14, shoulderB: 150, elbowB: 22, hipA: 0, hipB: -4 })],
    [1.4, stand({ lean: -8, neck: -28, shoulderA: 176, elbowA: 0, shoulderB: 168, elbowB: 6, hipA: 0, hipB: -4 })],
    [1.8, stand({ lean: -2, neck: -20, shoulderA: 140, elbowA: 40, shoulderB: 130, elbowB: 50, hipA: 0, hipB: -4 })],
  ]),
  clutch: pose(true, 3, [
    [0, stand({ lean: 8, neck: 14, shoulderA: 30, elbowA: 112, shoulderB: 24, elbowB: 118 })],
    [1.5, stand({ lean: 10, neck: 18, shoulderA: 34, elbowA: 108, shoulderB: 28, elbowB: 114 })],
  ]),
  gather: pose(true, 1.6, [
    [0, stand({ lean: 5, shoulderA: 40, elbowA: 100, shoulderB: -20, elbowB: 110, hipA: 8, hipB: -6 })],
    [0.4, stand({ lean: 7, shoulderA: 72, elbowA: 58, shoulderB: -20, elbowB: 110, hipA: 8, hipB: -6 })],
    [0.8, stand({ lean: 4, shoulderA: 44, elbowA: 96, shoulderB: -20, elbowB: 110, hipA: 8, hipB: -6 })],
    [1.2, stand({ lean: 7, shoulderA: 66, elbowA: 66, shoulderB: -20, elbowB: 110, hipA: 8, hipB: -6 })],
  ]),
  fire: pose(false, 3.2, [
    [0, stand({ ...LUNGE, lean: 20, shoulderA: 60, elbowA: 10, shoulderB: 20, elbowB: 40 })],
    [1, stand({ ...LUNGE, lean: 30, shoulderA: 40, elbowA: 0, shoulderB: 24, elbowB: 40 })],
    [1.3, stand({ lean: -12, shoulderA: 100, elbowA: 60, shoulderB: 64, elbowB: 84, hipA: 12, kneeA: 10, hipB: -12, kneeB: 6 })],
    [2.2, stand({ lean: 2, shoulderA: 24, elbowA: 20, shoulderB: 4, elbowB: 20 })],
    [3.2, STAND],
  ], [[1.1, 'fire']]),
};

/** What a hand can hold: a caught bird, or the linstock that fires the lombard. */
export const HAND_PROPS = {
  bird: { kind: 'disc', size: 0.32, paint: 'curlew-back' },
  linstock: { kind: 'stick', size: 1.1, paint: 'spar' },
};
