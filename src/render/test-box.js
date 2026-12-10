// @ts-check
/**
 * A ship-sized test box for M1: 19 m long, 6 m beam, 1.5 m below the waterline, with a 1.7 m
 * sailor-sized post on deck to check pixel sizes per shot. Ships replace it in M2.
 */
import * as THREE from 'three';
import { createFloatState, floatOnWaves } from '../core/buoyancy.js';
import { applyFloatPose } from './floating.js';

export const TEST_HULL = { length: 19, beam: 6 };

/**
 * @returns {THREE.Group}
 */
export function createTestBox() {
  const group = new THREE.Group();
  group.name = 'test-box';
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(TEST_HULL.beam, 4, TEST_HULL.length),
    new THREE.MeshLambertMaterial({ color: '#5a3d26' }),
  );
  hull.position.y = 0.5;
  const sailor = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.7, 0.5), new THREE.MeshLambertMaterial({ color: '#e2d4b6' }));
  sailor.position.set(0, 2.5 + 0.85, 2);
  group.add(hull, sailor);
  return group;
}

/**
 * @typedef {object} FloatingBox
 * @property {THREE.Group} object
 * @property {import('../core/buoyancy.js').Place} place
 * @property {import('../core/buoyancy.js').FloatState} state
 */

/**
 * Creates a test box afloat at a place.
 * @param {import('../core/buoyancy.js').Place} place
 * @returns {FloatingBox}
 */
export function createFloatingBox(place) {
  return { object: createTestBox(), place, state: createFloatState({ heave: 0, pitch: 0, roll: 0 }) };
}

/**
 * Lets the box ride the waves for one frame.
 * @param {FloatingBox} box
 * @param {import('../core/waves.js').Wave[]} waves
 * @param {number} t
 * @param {number} dt
 */
export function rideWaves(box, waves, t, dt) {
  box.state = floatOnWaves(box.state, waves, TEST_HULL, box.place, t, dt);
  applyFloatPose(box.object, box.place, box.state);
}
