// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PALETTE } from '../assets/palette.js';
import { CREW_GARMENTS, figure, scaleRig } from '../assets/figures/figure.js';
import { HAND_PROPS, POSES } from '../assets/figures/poses.js';
import { JOINTS, aimJoints, blendJoints, crossedEvents, poseClock, samplePose, solveFigure } from '../src/core/pose.js';
import { near } from './helpers/near.js';
import { advanceMotion, changePose, createMotion } from '../src/core/figure-motion.js';

const RIG = scaleRig(1.7);
/** @param {string} name @param {number} [t] */
const shapeOf = (name, t = 0) => solveFigure(RIG, samplePose(POSES[name], t));
/** @param {import('../src/core/pose.js').FigureShape} shape @param {string} name */
const limb = (shape, name) => shape.limbs.find((l) => l.name === name) ?? assert.fail(`no limb ${name}`);

test('poses: plan §5.2 lists them all; every key sets every joint', () => {
  for (const name of ['idle', 'walk', 'haul', 'point', 'look', 'reach', 'gather', 'fire']) assert.ok(POSES[name], name);
  for (const [name, pose] of Object.entries(POSES)) {
    assert.equal(pose.keys[0].at, 0, name);
    for (const key of pose.keys) {
      assert.deepEqual(Object.keys(key.joints).sort(), [...JOINTS].sort(), name);
      assert.ok(key.at <= pose.period, name);
    }
  }
});

test('poses: sampling hits keys, loops back smoothly and holds the end of a one-shot pose', () => {
  const walk = POSES.walk;
  assert.deepEqual(samplePose(walk, 0.55), walk.keys[2].joints);
  assert.deepEqual(samplePose(walk, walk.period + 0.55), walk.keys[2].joints);
  const justBefore = samplePose(walk, walk.period - 1e-6);
  near(justBefore.hipA, walk.keys[0].joints.hipA, 1e-6);
  assert.deepEqual(samplePose(POSES.fire, 99), POSES.fire.keys.at(-1)?.joints);
  near(poseClock(walk, -0.1), walk.period - 0.1, 1e-12);
});

test('poses: blend and aim', () => {
  const a = POSES.idle.keys[0].joints;
  const b = POSES.point.keys[0].joints;
  assert.deepEqual(blendJoints(a, b, 0), a);
  assert.deepEqual(blendJoints(a, b, 1), b);
  near(blendJoints(a, b, 0.5).shoulderA, (a.shoulderA + b.shoulderA) / 2);
  assert.equal(aimJoints(b, 30).shoulderA, b.shoulderA + 30);
});

test('poses: walk steps twice a cycle; fire fires once', () => {
  assert.deepEqual(crossedEvents(POSES.walk, -0.01, 0.01), ['footstep']);
  assert.equal(crossedEvents(POSES.walk, 0, POSES.walk.period * 3).length, 6);
  assert.deepEqual(crossedEvents(POSES.fire, 1, 1.2), ['fire']);
  assert.deepEqual(crossedEvents(POSES.fire, 1.2, 9), []);
  assert.deepEqual(crossedEvents(POSES.walk, 0.3, 0.3), []);
});

test('figure: standing height and planted feet', () => {
  const s = shapeOf('idle');
  near(s.top, 1.7, 0.03);
  const ankles = s.limbs.filter((l) => l.name.startsWith('shin')).map((l) => l.to[1]);
  near(Math.min(...ankles), RIG.sole, 1e-9);
  for (const name of Object.keys(POSES)) {
    for (const t of [0, 0.3, 0.7, 1.4, 2.9]) {
      const shape = shapeOf(name, t);
      const lowest = Math.min(...shape.limbs.map((l) => Math.min(l.from[1], l.to[1])));
      assert.ok(lowest > -0.03 && lowest < 0.03, `${name} at ${t}: lowest point ${lowest}`);
    }
  }
});

test('figure: each pose has its silhouette', () => {
  const idle = shapeOf('idle');
  const reach = shapeOf('reach', 1.4);
  assert.ok(reach.hand.at[1] > reach.top + 0.2, 'reach: hand well above the head');
  const point = shapeOf('point');
  near(point.hand.at[1], limb(point, 'upper-arm-A').from[1], 0.12);
  assert.ok(point.hand.at[0] > 0.5, 'point: arm straight ahead');
  const look = shapeOf('look');
  assert.ok(Math.hypot(look.hand.at[0] - look.head.at[0], look.hand.at[1] - look.head.at[1]) < 0.2, 'look: hand at the brow');
  const haul = shapeOf('haul', 0.9);
  assert.ok(limb(haul, 'torso').to[0] < limb(haul, 'torso').from[0], 'haul: leaning back');
  assert.ok(haul.hand.at[0] > 0.2, 'haul: hands forward on the rope');
  const fire = shapeOf('fire', 1);
  assert.ok(fire.hand.at[0] > 0.45 && fire.hand.at[1] < 1.15, 'fire: reaching forward and down');
  const gather = shapeOf('gather', 0.4);
  assert.ok(gather.hand.at[1] > idle.hand.at[1] + 0.4, 'gather: hand raised to gesture');
});

test('figure: walk swings the legs past each other', () => {
  const at0 = shapeOf('walk', 0);
  const at55 = shapeOf('walk', 0.55);
  assert.ok(limb(at0, 'shin-A').to[0] > limb(at0, 'shin-B').to[0]);
  assert.ok(limb(at55, 'shin-A').to[0] < limb(at55, 'shin-B').to[0]);
});

test('figure: limbs draw back to front; paints and hand props exist', () => {
  const s = shapeOf('idle');
  const layers = s.limbs.map((l) => l.layer);
  assert.equal(layers[0], -3);
  assert.equal(layers.at(-1), 3);
  const f = figure();
  for (const name of [f.paints.skin, f.paints.hose, ...CREW_GARMENTS]) assert.ok(Object.hasOwn(PALETTE, name), name);
  for (const prop of Object.values(HAND_PROPS)) assert.ok(Object.hasOwn(PALETTE, prop.paint), prop.paint);
});

test('figure: tags name the checklist poses, which must exist', () => {
  const f = figure({ poses: { 'pose.trap': 'reach' }, ship: 'pinta' });
  assert.deepEqual(f.root.tags, ['pose.trap']);
  assert.equal(f.settings.ship, 'pinta');
  assert.throws(() => figure({ poses: { 'pose.x': 'dance' } }), /unknown pose/);
});

test('figure motion: the same pose keeps playing, unless asked to start again', () => {
  const m = advanceMotion(createMotion('fire', 0), POSES, 2, 1).motion;
  assert.equal(changePose(m, POSES, 'fire').clock, m.clock);
  assert.equal(changePose(m, POSES, 'fire', { restart: true }).clock, 0);
});
