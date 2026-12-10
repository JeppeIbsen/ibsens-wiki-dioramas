// @ts-check
/**
 * Moves the jointed parts of a compiled asset: yards swing to meet the wind and their sails fill,
 * rudders follow the helm, flags stream downwind and ripple. Wind is given in the asset's frame.
 */
import * as THREE from 'three';
import { DEG } from '../core/compass.js';
import { angleOf, chooseSwing, easeAngle, sailFill, swingFlat } from '../core/sailing.js';

/** @typedef {import('../core/sailing.js').Flat} Flat */
/** @typedef {import('./compile.js').CompiledPart} CompiledPart */

/**
 * @typedef {object} JointState
 * @property {string} joint
 * @property {number} angle degrees about the parent's +y
 * @property {Flat} restNormal horizontal billow direction before swinging
 * @property {Flat} restAxis horizontal +x of the part before swinging (a flag's fly)
 * @property {number} depth metres of billow in a full wind
 */

/** How far a yard may swing either way: square yards are held by the shrouds, lateen yards less. */
const SWING_LIMIT_DEG = /** @type {Record<string, number>} */ ({ yard: 35, lateen: 65 });
/** Seconds to cover about two thirds of a swing. */
const EASE_SECONDS = /** @type {Record<string, number>} */ ({ yard: 2.5, lateen: 3, rudder: 1, vane: 0.5 });
/** Billow depth as a share of the sail's size. */
const BILLOW_SHARE = 0.1;
const FLAG_FLUTTER = 0.16;
const Y_AXIS = new THREE.Vector3(0, 1, 0);

/**
 * A direction after the part's rest turn, flattened onto the horizontal.
 * @param {CompiledPart} part
 * @param {[number, number, number]} v
 * @returns {Flat}
 */
function restFlat(part, v) {
  const turned = new THREE.Vector3(...v).applyQuaternion(part.restQuaternion);
  return { x: turned.x, z: turned.z };
}

/**
 * Size of a part's mesh: the radius of its bounding sphere.
 * @param {CompiledPart} part
 */
function meshRadius(part) {
  const mesh = part.object.children.find((c) => c instanceof THREE.Mesh);
  return mesh instanceof THREE.Mesh ? mesh.geometry.boundingSphere?.radius ?? 0 : 0;
}

/**
 * Starting states for every jointed part.
 * @param {import('./compile.js').CompiledAsset} compiled
 * @returns {Map<CompiledPart, JointState>}
 */
export function createJointStates(compiled) {
  /** @type {Map<CompiledPart, JointState>} */
  const states = new Map();
  for (const part of compiled.parts) {
    const joint = part.rigid.joint;
    if (!joint) continue;
    const normal = part.rigid.clothNormal ?? [0, 0, 0];
    states.set(part, { joint, angle: 0, restNormal: restFlat(part, normal), restAxis: restFlat(part, [1, 0, 0]), depth: meshRadius(part) * BILLOW_SHARE });
  }
  return states;
}

/**
 * Where a joint wants to be now, in degrees.
 * @param {JointState} s
 * @param {Flat} wind
 * @param {number} helmDeg
 */
function jointGoal(s, wind, helmDeg) {
  if (s.joint === 'rudder') return helmDeg;
  if (s.joint === 'vane') return Math.hypot(wind.x, wind.z) < 1e-6 ? s.angle : angleOf(wind) - angleOf(s.restAxis);
  return chooseSwing(s.restNormal, wind, SWING_LIMIT_DEG[s.joint] ?? 0);
}

/**
 * Sets a sail's or flag's billow and ripple.
 * @param {CompiledPart} part
 * @param {JointState} s
 * @param {Flat} wind
 */
function fillCloth(part, s, wind) {
  if (!part.cloth) return;
  if (s.joint === 'vane') {
    part.cloth.uBillow.value = 0;
    part.cloth.uFlutter.value = FLAG_FLUTTER * Math.min(1, Math.hypot(wind.x, wind.z) / 6);
    return;
  }
  const fill = sailFill(swingFlat(s.restNormal, s.angle), wind, s.depth);
  part.cloth.uBillow.value = fill.billow;
  part.cloth.uFlutter.value = fill.flutter;
}

/**
 * Moves every jointed part for one frame.
 * @param {Map<CompiledPart, JointState>} states
 * @param {Flat} wind metres per second, in the asset's frame
 * @param {number} helmDeg rudder angle
 * @param {number} dt
 */
export function moveJoints(states, wind, helmDeg, dt) {
  for (const [part, s] of states) {
    s.angle = easeAngle(s.angle, jointGoal(s, wind, helmDeg), dt, EASE_SECONDS[s.joint] ?? 1);
    part.object.quaternion.setFromAxisAngle(Y_AXIS, s.angle * DEG).multiply(part.restQuaternion);
    fillCloth(part, s, wind);
  }
}
