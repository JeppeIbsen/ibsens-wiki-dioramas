// @ts-check
/**
 * What the main page shows until chapters exist (M6): the fleet of the crossing sails west in
 * loose company, each ship turning gently now and then, while the camera cycles through shots.
 * Formation, speed and turns are neutral choices, not sourced.
 */
import { vectorFromBearing } from './core/compass.js';

/** @typedef {[string, string, import('./core/shot-pose.js').ShotOptions]} ShotData */

/** Ships by cast id: metres ahead of and to starboard of the Santa María, and a turn phase. */
export const DEMO_FLEET = [
  { id: 'santa-maria', ahead: 0, starboard: 0, phase: 0 },
  { id: 'pinta', ahead: 170, starboard: 90, phase: 0.7 },
  { id: 'nina-gomera', ahead: -150, starboard: -80, phase: 1.5 },
];

export const DEMO_COURSE = { headingDeg: 270, speed: 3 };

/**
 * The camera's cycle. Bearings are taken from the fleet's course (not each ship's heading), so
 * turns show on screen; most stand on the sunlit port side, one looks into the sun.
 * @type {ShotData[]}
 */
export const DEMO_SHOTS = [
  ['wide', 'santa-maria', { bearingDeg: 245, drift: 0.25 }],
  ['medium', 'santa-maria', { bearingDeg: 210, drift: 0.3 }],
  ['medium', 'pinta', { bearingDeg: 290, drift: -0.3 }],
  ['medium', 'nina-gomera', { bearingDeg: 120, drift: 0.3 }],
  ['close', 'santa-maria', { bearingDeg: 230, drift: 0.4 }],
];

export const SHOT_SECONDS = 16;

/**
 * Where a ship of the formation starts.
 * @param {{ ahead: number, starboard: number }} slot
 * @returns {import('./core/sailing.js').Course}
 */
export function startCourse(slot) {
  const ahead = vectorFromBearing(DEMO_COURSE.headingDeg);
  const right = { x: -ahead.z, z: ahead.x };
  return {
    x: ahead.x * slot.ahead + right.x * slot.starboard,
    z: ahead.z * slot.ahead + right.z * slot.starboard,
    headingDeg: DEMO_COURSE.headingDeg, speed: DEMO_COURSE.speed, turnRate: 0,
  };
}

/**
 * The heading a ship steers for at time t: the fleet's course, swung up to 25° either way over
 * two minutes.
 * @param {number} t seconds
 * @param {number} phase radians
 */
export function demoGoalHeading(t, phase) {
  return DEMO_COURSE.headingDeg + 25 * Math.sin((2 * Math.PI * t) / 120 + phase);
}

/**
 * The shot at time t, and the seconds since it began.
 * @param {number} t
 * @returns {{ data: ShotData, since: number }}
 */
export function demoShotAt(t) {
  const index = Math.floor(t / SHOT_SECONDS) % DEMO_SHOTS.length;
  return { data: DEMO_SHOTS[index], since: t % SHOT_SECONDS };
}
