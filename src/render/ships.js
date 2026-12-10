// @ts-check
/**
 * A ship actor: a compiled ship that sails a course, rides the sea, heels, swings its yards,
 * fills its sails, turns its rudder and leaves a wake. Ropes fade with distance, so rigging
 * reads as fine lines up close and does not clutter a wide shot.
 */
import { PALETTE } from '../../assets/palette.js';
import { createFloatState } from '../core/buoyancy.js';
import { vectorFromBearing } from '../core/compass.js';
import { apparentWind, computeHeel, rideWithHeel, rudderAngle, steerCourse } from '../core/sailing.js';
import { computeWavePhases } from '../core/waves.js';
import { createWake, hullFoamEdges, recordWake, wakeRibbon } from '../core/wake.js';
import * as THREE from 'three';
import { locatePart } from '../kit/flatten.js';
import { applyToPoint, applyToVector } from '../kit/transform.js';
import { compileParts } from './compile.js';
import { applyFloatPose } from './floating.js';
import { createJointStates, moveJoints } from './joints.js';
import { createWakeView, updateWakeView } from './wake.js';

/**
 * @typedef {object} Sea what a ship needs from the environment
 * @property {import('../core/waves.js').Wave[]} waves
 * @property {{ x: number, z: number }} wind true wind velocity, world frame
 * @property {string} foam sRGB hex
 */

/**
 * @typedef {object} ShipActor
 * @property {string} id
 * @property {import('../../assets/ships/ship.js').ShipAsset} asset
 * @property {import('./compile.js').CompiledAsset} compiled
 * @property {Map<import('./compile.js').CompiledPart, import('./joints.js').JointState>} joints
 * @property {import('../core/sailing.js').Course} course
 * @property {import('../core/buoyancy.js').FloatState} float
 * @property {import('../core/wake.js').Wake} wake
 * @property {import('./wake.js').WakeView} wakeView
 */

/** Ropes are fully dark this close (metres) and fade with distance beyond it. */
const ROPE_NEAR = 220;
const ROPE_MIN_OPACITY = 0.2;

/**
 * Builds a ship actor; add actor.compiled.object and actor.wakeView.mesh to the scene.
 * @param {string} id
 * @param {import('../../assets/ships/ship.js').ShipAsset} asset
 * @param {import('../core/sailing.js').Course} course
 * @returns {ShipActor}
 */
export function createShipActor(id, asset, course) {
  const compiled = compileParts(asset.root, PALETTE);
  compiled.object.name = id;
  return {
    id, asset, compiled, joints: createJointStates(compiled), course,
    float: createFloatState({ heave: 0, pitch: 0, roll: 0 }), wake: createWake(), wakeView: createWakeView(),
  };
}

/**
 * Where the stern meets the water, world frame.
 * @param {ShipActor} actor
 */
function sternPoint(actor) {
  const ahead = vectorFromBearing(actor.course.headingDeg);
  const back = actor.asset.hull.length / 2;
  return { x: actor.course.x - ahead.x * back, z: actor.course.z - ahead.z * back };
}

/**
 * Sails one frame: course, float and heel, yards and sails, rudder, wake.
 * @param {ShipActor} actor
 * @param {Sea} sea
 * @param {number} goalDeg heading to steer for
 * @param {number} t seconds
 * @param {number} dt seconds
 */
export function sailShip(actor, sea, goalDeg, t, dt) {
  actor.course = steerCourse(actor.course, goalDeg, dt);
  const wind = apparentWind(sea.wind, actor.course);
  actor.float = rideWithHeel(actor.float, sea.waves, actor.asset.hull, actor.course, computeHeel(actor.course, wind), t, dt);
  applyFloatPose(actor.compiled.object, actor.course, actor.float);
  moveJoints(actor.joints, wind, rudderAngle(actor.course), dt);
  const stern = sternPoint(actor);
  actor.wake = recordWake(actor.wake, stern, t);
  const trail = wakeRibbon(actor.wake, stern, t, { startWidth: actor.asset.hull.beam * 0.7, spread: 0.6 });
  const edges = trail.length > 0 ? [...trail, ...hullFoamEdges(actor.course, actor.asset.hull)] : [];
  updateWakeView(actor.wakeView, edges, sea.waves, computeWavePhases(sea.waves, t), sea.foam);
}

/**
 * Fades a ship's ropes with the camera's distance.
 * @param {ShipActor} actor
 * @param {import('three').Camera} camera
 */
export function fadeRopes(actor, camera) {
  const d = camera.position.distanceTo(actor.compiled.object.position);
  actor.compiled.lineMaterial.opacity = Math.max(ROPE_MIN_OPACITY, Math.min(1, ROPE_NEAR / d));
}

/**
 * Where a named part of a ship is in the world, and which way its +y points (a muzzle's bore).
 * The part must not sit on a moving (jointed) part.
 * @param {ShipActor} actor
 * @param {string} name
 * @returns {{ at: [number, number, number], dir: [number, number, number] } | null}
 */
export function partInWorld(actor, name) {
  const m = locatePart(actor.asset.root, name);
  if (!m) return null;
  const object = actor.compiled.object;
  object.updateMatrixWorld();
  const at = object.localToWorld(new THREE.Vector3(...applyToPoint(m, 0, 0, 0)));
  const dir = new THREE.Vector3(...applyToVector(m, 0, 1, 0)).transformDirection(object.matrixWorld);
  return { at: [at.x, at.y, at.z], dir: [dir.x, dir.y, dir.z] };
}
