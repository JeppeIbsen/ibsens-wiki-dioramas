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

/** The demo flock: a pass every so often, crossing the fleet's course at a slant (birds.md, Not stated). */
export const FLOCK_PASS = { headingDeg: 250, speed: 15, every: 90, ahead: 60 };

/**
 * The flock's route for the pass under way at time t: its band's middle crosses just ahead of a
 * ship's bow halfway through the pass. The ship is taken to hold the fleet's course and speed.
 * @param {{ x: number, z: number }} ship where the ship is at time t
 * @param {number} t
 * @param {typeof FLOCK_PASS} [pass]
 * @returns {import('./core/flock.js').Route}
 */
export function flockPassRoute(ship, t, pass = FLOCK_PASS) {
  const start = Math.floor(t / pass.every) * pass.every;
  const mid = start + pass.every / 2;
  const course = vectorFromBearing(DEMO_COURSE.headingDeg);
  const lead = DEMO_COURSE.speed * (mid - t) + pass.ahead;
  const dir = vectorFromBearing(pass.headingDeg);
  const back = pass.speed * (mid - start);
  return { x: ship.x + course.x * lead - dir.x * back, z: ship.z + course.z * lead - dir.z * back, headingDeg: pass.headingDeg, speed: pass.speed, start };
}

/**
 * Artefacts float near the Santa María's track: metres ahead of her and to starboard (negative:
 * port, the side most shots stand on). One left far astern floats again ahead (Not stated).
 */
export const ARTEFACT_SPOTS = [
  { ahead: 110, starboard: -22 }, { ahead: 210, starboard: 14 }, { ahead: 320, starboard: -38 }, { ahead: 420, starboard: 26 },
];
export const ARTEFACT_LOOP = { behind: 300, ahead: 450 };
/** The light shows for its time once a minute, on night settings only. */
export const LIGHT_EVERY = 60;

/**
 * A point some metres ahead of and to starboard of a ship.
 * @param {{ x: number, z: number, headingDeg: number }} ship
 * @param {number} ahead
 * @param {number} starboard
 */
export function pointNear(ship, ahead, starboard) {
  const a = vectorFromBearing(ship.headingDeg);
  return { x: ship.x + a.x * ahead - a.z * starboard, z: ship.z + a.z * ahead + a.x * starboard };
}

/**
 * How far ahead of a ship a point lies (negative: astern).
 * @param {{ x: number, z: number, headingDeg: number }} ship
 * @param {{ x: number, z: number }} p
 */
export function distanceAhead(ship, p) {
  const a = vectorFromBearing(ship.headingDeg);
  return (p.x - ship.x) * a.x + (p.z - ship.z) * a.z;
}

/**
 * Where an artefact floats next: unchanged while it is less than loop.behind metres astern of the
 * ship, else loop.ahead metres ahead at its own spot's side.
 * @param {{ x: number, z: number, headingDeg: number }} ship
 * @param {{ x: number, z: number }} at
 * @param {{ starboard: number }} spot
 * @param {{ behind: number, ahead: number }} [loop]
 */
export function loopAhead(ship, at, spot, loop = ARTEFACT_LOOP) {
  if (distanceAhead(ship, at) > -loop.behind) return { x: at.x, z: at.z };
  return pointNear(ship, loop.ahead, spot.starboard);
}

/**
 * The demo's signal, while the camera is on the Pinta (seconds into each round of shots): Triana
 * shouts from her bow, Pinzón fires her lombard, and later both go back to work. This echoes the
 * landfall (crew-1492: triana.ship, pinzon.role); the timing is a neutral choice.
 */
export const DEMO_SIGNAL = { ship: 'pinta', shouter: 'triana', gunner: 'pinzon', cues: { shout: 35, fire: 36, release: 46 } };

/**
 * The signal's cues that came due between t - dt and t.
 * @param {number} t
 * @param {number} dt
 * @returns {string[]} 'shout', 'fire', 'release'
 */
export function demoCuesDue(t, dt) {
  const round = SHOT_SECONDS * DEMO_SHOTS.length;
  return Object.entries(DEMO_SIGNAL.cues)
    .filter(([, at]) => Math.floor((t - at) / round) !== Math.floor((t - dt - at) / round))
    .map(([cue]) => cue);
}
