// @ts-check
/**
 * Puts a floating object where core/buoyancy.js says. Objects are modelled bow toward -z,
 * starboard toward +x.
 */
import { DEG } from '../core/compass.js';

/**
 * @param {import('three').Object3D} object
 * @param {import('../core/buoyancy.js').Place} place
 * @param {import('../core/buoyancy.js').Attitude} attitude
 */
export function applyFloatPose(object, place, attitude) {
  object.position.set(place.x, attitude.heave, place.z);
  object.rotation.set(attitude.pitch, -place.headingDeg * DEG, attitude.roll, 'YXZ');
}
