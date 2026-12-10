// @ts-check
/**
 * How a sailing ship moves and answers the wind: a course that turns smoothly toward a goal
 * heading, the wind as felt on board, how far a yard swings to meet it, how full a sail is, how
 * far the ship heels, and how the rudder lies. Ship frame: +x starboard, -z forward, y up.
 */
import { DEG, vectorFromBearing } from './compass.js';
import { measureWaterAttitude, stepFloatState, SHIP_RESPONSE } from './buoyancy.js';
import { computeWavePhases } from './waves.js';

/**
 * @typedef {object} Course
 * @property {number} x
 * @property {number} z
 * @property {number} headingDeg
 * @property {number} speed metres per second through the water
 * @property {number} turnRate degrees per second, positive turning to starboard
 */

/**
 * @typedef {object} Helm how a ship turns
 * @property {number} maxTurnRate degrees per second
 * @property {number} turnAccel degrees per second squared
 * @property {number} gain turn rate asked per degree of heading error
 */

/** A small wooden ship under sail turns slowly and takes a while to start and stop turning. */
export const SHIP_HELM = { maxTurnRate: 3, turnAccel: 0.8, gain: 0.25 };

/** @typedef {{ x: number, z: number }} Flat a horizontal vector */

/**
 * The signed difference from one heading to another, in (-180, 180].
 * @param {number} fromDeg
 * @param {number} toDeg
 */
export function headingDifference(fromDeg, toDeg) {
  const d = (((toDeg - fromDeg) % 360) + 540) % 360 - 180;
  return d === -180 ? 180 : d;
}

/**
 * @param {number} v
 * @param {number} limit
 */
function clampTo(v, limit) {
  return Math.max(-limit, Math.min(limit, v));
}

/**
 * Turns toward a goal heading (turn rate eased in and out) and moves ahead for dt.
 * @param {Course} course
 * @param {number} goalDeg
 * @param {number} dt seconds
 * @param {Helm} [helm]
 * @returns {Course}
 */
export function steerCourse(course, goalDeg, dt, helm = SHIP_HELM) {
  const wanted = clampTo(headingDifference(course.headingDeg, goalDeg) * helm.gain, helm.maxTurnRate);
  const turnRate = course.turnRate + clampTo(wanted - course.turnRate, helm.turnAccel * dt);
  const headingDeg = (((course.headingDeg + turnRate * dt) % 360) + 360) % 360;
  const ahead = vectorFromBearing(headingDeg);
  return { ...course, headingDeg, turnRate, x: course.x + ahead.x * course.speed * dt, z: course.z + ahead.z * course.speed * dt };
}

/**
 * A world vector seen in the ship's frame (+x starboard, +z aft).
 * @param {Flat} v
 * @param {number} headingDeg
 * @returns {Flat}
 */
export function toShipFrame(v, headingDeg) {
  const ahead = vectorFromBearing(headingDeg);
  const right = { x: -ahead.z, z: ahead.x };
  return { x: v.x * right.x + v.z * right.z, z: -(v.x * ahead.x + v.z * ahead.z) };
}

/**
 * The wind felt on board, in the ship's frame: the true wind minus the ship's own speed.
 * @param {Flat} wind true wind velocity, metres per second, world frame
 * @param {Course} course
 * @returns {Flat}
 */
export function apparentWind(wind, course) {
  const ahead = vectorFromBearing(course.headingDeg);
  return toShipFrame({ x: wind.x - ahead.x * course.speed, z: wind.z - ahead.z * course.speed }, course.headingDeg);
}

/**
 * Angle of a horizontal vector, measured from +z toward +x, in degrees.
 * @param {Flat} v
 */
export function angleOf(v) {
  return Math.atan2(v.x, v.z) / DEG;
}

/**
 * How far to swing a yard about the mast (degrees, three.js rotation about +y) so its sail
 * faces the wind as squarely as the limit allows. Either face may take the wind.
 * @param {Flat} restNormal the sail's horizontal normal before swinging
 * @param {Flat} wind
 * @param {number} limitDeg
 */
export function chooseSwing(restNormal, wind, limitDeg) {
  if (Math.hypot(wind.x, wind.z) < 1e-6 || Math.hypot(restNormal.x, restNormal.z) < 1e-6) return 0;
  let swing = headingDifference(angleOf(restNormal), angleOf(wind));
  if (swing > 90) swing -= 180;
  if (swing < -90) swing += 180;
  return clampTo(swing, limitDeg);
}

/**
 * Turns a horizontal vector about +y (three.js convention).
 * @param {Flat} v
 * @param {number} deg
 * @returns {Flat}
 */
export function swingFlat(v, deg) {
  const c = Math.cos(deg * DEG);
  const s = Math.sin(deg * DEG);
  return { x: v.x * c + v.z * s, z: -v.x * s + v.z * c };
}

/**
 * How a sail fills: billow (metres along its normal; the sign says which way) and flutter
 * (metres of ripple, most when the wind runs along the sail).
 * @param {Flat} normal the sail's horizontal normal now
 * @param {Flat} wind
 * @param {number} depth metres of billow in a full wind
 * @returns {{ billow: number, flutter: number }}
 */
export function sailFill(normal, wind, depth) {
  const speed = Math.hypot(wind.x, wind.z);
  const length = Math.hypot(normal.x, normal.z);
  if (speed < 1e-6 || length < 1e-6) return { billow: 0, flutter: 0 };
  const facing = (normal.x * wind.x + normal.z * wind.z) / (speed * length);
  const strength = Math.min(1, speed / 6);
  return { billow: depth * strength * facing, flutter: depth * 0.25 * strength * (1 - Math.abs(facing)) };
}

/**
 * Heel in radians (roll > 0 lifts starboard): outward on a turn, and away from the wind.
 * @param {Course} course
 * @param {Flat} wind apparent, ship frame
 */
export function computeHeel(course, wind) {
  return 0.45 * course.speed * course.turnRate * DEG - 0.01 * wind.x;
}

/**
 * Rudder angle in degrees (three.js rotation about +y; positive swings the blade to starboard).
 * @param {Course} course
 */
export function rudderAngle(course) {
  return clampTo(course.turnRate * 8, 30);
}

/**
 * Rides the sea for dt with an added heel.
 * @param {import('./buoyancy.js').FloatState} state
 * @param {import('./waves.js').Wave[]} waves
 * @param {import('./buoyancy.js').Hull} hull
 * @param {Course} course
 * @param {number} heel radians
 * @param {number} t
 * @param {number} dt
 */
export function rideWithHeel(state, waves, hull, course, heel, t, dt) {
  const water = measureWaterAttitude(waves, computeWavePhases(waves, t), hull, course);
  return stepFloatState(state, { ...water, roll: water.roll + heel }, dt, SHIP_RESPONSE);
}

/**
 * Eases an angle toward a goal the short way round; seconds is the time to cover about two
 * thirds of the gap, whatever the frame rate.
 * @param {number} deg
 * @param {number} goalDeg
 * @param {number} dt
 * @param {number} seconds
 */
export function easeAngle(deg, goalDeg, dt, seconds) {
  return deg + headingDifference(deg, goalDeg) * (1 - Math.exp(-dt / seconds));
}
