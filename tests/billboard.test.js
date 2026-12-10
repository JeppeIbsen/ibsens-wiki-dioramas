// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scaleRig } from '../assets/figures/figure.js';
import { HAND_PROPS, POSES } from '../assets/figures/poses.js';
import { discMatrix, facingPlane, figurePieces, limbMatrix, placePoint } from '../src/core/billboard.js';
import { advanceMotion, changePose, createMotion, jointsNow, poseFinished } from '../src/core/figure-motion.js';
import { samplePose, solveFigure } from '../src/core/pose.js';
import { near } from './helpers/near.js';

/** @typedef {[number, number, number]} Vec3 */

/**
 * Where a matrix sends a point of the unit shape.
 * @param {number[]} m column-major
 * @param {number} x @param {number} y
 * @returns {Vec3}
 */
function apply(m, x, y) {
  return [m[0] * x + m[4] * y + m[12], m[1] * x + m[5] * y + m[13], m[2] * x + m[6] * y + m[14]];
}

test('billboard: the plane faces the camera, mirrored to the way the figure heads', () => {
  const plane = facingPlane([0, 0, 0], [0, 5, 100], 90);
  assert.deepEqual(plane.normal, [0, 0, 1]);
  assert.deepEqual(plane.right, [1, 0, -0]);
  assert.equal(plane.sign, 1);
  near(plane.squash, 1);
  assert.equal(facingPlane([0, 0, 0], [0, 5, 100], 270).sign, -1);
  near(facingPlane([0, 0, 0], [0, 5, 100], 0).squash, 0.45);
  const seen = facingPlane([10, 0, 0], [10, 0, -50], 0);
  assert.deepEqual(seen.normal, [0, 0, -1]);
});

test('billboard: a limb matrix stretches the unit quad between its ends', () => {
  const plane = facingPlane([0, 0, 0], [0, 0, 100], 90);
  const m = limbMatrix(plane, [1, 2, 3], [0, 0], [0.5, 1], 0.2, 0);
  assert.deepEqual(apply(m, 0, 0), [1, 2, 3]);
  const end = apply(m, 0, 1);
  near(end[0], 1.5); near(end[1], 3); near(end[2], 3);
  const side = apply(m, 0.5, 0);
  near(Math.hypot(side[0] - 1, side[1] - 2, side[2] - 3), 0.1);
  const mirrored = limbMatrix(facingPlane([0, 0, 0], [0, 0, 100], 270), [0, 0, 0], [0, 0], [0.5, 1], 0.2, 0);
  near(apply(mirrored, 0, 1)[0], -0.5);
  const disc = discMatrix(plane, [0, 0, 0], [0, 1.6], 0.24, 0);
  near(apply(disc, 0.5, 0)[0], 0.12);
});

test('billboard: layers step toward the camera', () => {
  const plane = facingPlane([0, 0, 0], [0, 0, 100], 90);
  assert.ok(placePoint(plane, [0, 0, 0], [0, 1], 3)[2] > placePoint(plane, [0, 0, 0], [0, 1], -3)[2]);
});

test('billboard: a figure gives its limbs, its head and what it holds', () => {
  const rig = scaleRig(1.7);
  const shape = solveFigure(rig, samplePose(POSES.fire, 1));
  const plane = facingPlane([0, 0, 0], [0, 0, 100], 90);
  const paints = { skin: 'skin-crew', garment: 'garment-ochre', hose: 'hose' };
  const pieces = figurePieces(shape, plane, [0, 0, 0], paints, HAND_PROPS.linstock);
  assert.equal(pieces.filter((p) => p.kind === 'limb').length, shape.limbs.length + 1);
  assert.equal(pieces.filter((p) => p.kind === 'disc').length, 1);
  assert.ok(pieces.some((p) => p.paint === 'skin-crew'));
  assert.ok(pieces.some((p) => p.shade < 1), 'far side is darker');
  const stick = pieces.at(-1) ?? assert.fail();
  assert.ok(apply(stick.matrix, 0, 1)[1] < shape.hand.at[1], 'the linstock points down to the gun');
});

test('motion: a change of pose blends, then plays; one-shot poses finish', () => {
  let m = createMotion('idle');
  const idle = jointsNow(m, POSES);
  m = changePose(m, POSES, 'point');
  assert.deepEqual(jointsNow(m, POSES), idle, 'starts where idle left off');
  m = advanceMotion(m, POSES, 1).motion;
  assert.equal(m.from, null);
  near(jointsNow(m, POSES).shoulderA, samplePose(POSES.point, 1).shoulderA);
  assert.equal(changePose(m, POSES, 'point', { aimDeg: 20 }).clock, m.clock, 'same pose keeps its clock');
  let fire = changePose(m, POSES, 'fire');
  const { motion, events } = advanceMotion(fire, POSES, 1.2);
  assert.deepEqual(events, ['fire']);
  fire = advanceMotion(motion, POSES, 5).motion;
  assert.ok(poseFinished(fire, POSES));
  assert.throws(() => changePose(m, POSES, 'dance'), /Unknown pose/);
});

test('motion: a walk at double rate steps twice as often', () => {
  const walk = createMotion('walk');
  assert.equal(advanceMotion(walk, POSES, 2.2, 1).events.length, 4);
  assert.equal(advanceMotion(walk, POSES, 2.2, 2).events.length, 8);
});
