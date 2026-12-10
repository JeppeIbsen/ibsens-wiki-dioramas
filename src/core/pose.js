// @ts-check
/**
 * Poses of a flat figure seen side on. A pose is keyframes of joint angles; solveFigure turns
 * angles into limbs in the figure's plane (x forward, y up) with the lower foot on y = 0.
 * Angles are degrees. Arms are measured from hanging along the torso, legs from straight down,
 * forward positive; the torso leans forward from upright. A is the near side, B the far side.
 * Pure: no three.js.
 */

/** @typedef {[number, number]} Vec2 */

export const JOINTS = /** @type {const} */ (['lean', 'neck', 'shoulderA', 'elbowA', 'shoulderB', 'elbowB', 'hipA', 'kneeA', 'hipB', 'kneeB']);

/** @typedef {Record<typeof JOINTS[number], number>} Joints */

/**
 * @typedef {object} PoseKey
 * @property {number} at seconds into the pose
 * @property {Joints} joints
 */

/**
 * @typedef {object} PoseEvent something the pose does at a moment, e.g. a footstep
 * @property {number} at seconds into the pose (into the cycle, if it loops)
 * @property {string} kind
 */

/**
 * @typedef {object} Pose
 * @property {boolean} loop
 * @property {number} period seconds of one cycle, or of the whole pose if it does not loop
 * @property {PoseKey[]} keys in time order; the first is at 0
 * @property {PoseEvent[]} events
 */

/**
 * @typedef {object} FigureRig lengths and widths in metres
 * @property {number} sole height of the ankle above the ground
 * @property {number} foot @property {number} shin @property {number} thigh
 * @property {number} torso @property {number} neck @property {number} head radius
 * @property {number} upperArm @property {number} forearm
 * @property {number} torsoWidth @property {number} armWidth @property {number} legWidth @property {number} footWidth
 */

/**
 * @typedef {object} Limb
 * @property {string} name
 * @property {Vec2} from
 * @property {Vec2} to
 * @property {number} width
 * @property {'garment' | 'hose' | 'skin'} paint
 * @property {number} layer drawing order toward the camera: far limbs negative, near positive
 * @property {boolean} far on the far side, so drawn a little darker
 */

/**
 * @typedef {object} FigureShape
 * @property {Limb[]} limbs back to front
 * @property {{ at: Vec2, radius: number }} head
 * @property {{ at: Vec2, angleDeg: number }} hand the near hand, and its forearm's direction
 * @property {number} top height of the head's crown
 */

/** @param {number} deg */
const rad = (deg) => (deg * Math.PI) / 180;

/**
 * A unit direction at an angle from straight down, forward positive.
 * @param {number} deg
 * @returns {Vec2}
 */
export function hangingDirection(deg) {
  return [Math.sin(rad(deg)), -Math.cos(rad(deg))];
}

/**
 * @param {Vec2} p
 * @param {Vec2} dir
 * @param {number} length
 * @returns {Vec2}
 */
function step(p, dir, length) {
  return [p[0] + dir[0] * length, p[1] + dir[1] * length];
}

/** Eases 0-1 so a pose slows into and out of each key. @param {number} x */
function ease(x) {
  return x * x * (3 - 2 * x);
}

/**
 * Mixes two sets of joints.
 * @param {Joints} a
 * @param {Joints} b
 * @param {number} w 0 gives a, 1 gives b
 * @returns {Joints}
 */
export function blendJoints(a, b, w) {
  const out = /** @type {Joints} */ ({});
  for (const j of JOINTS) out[j] = a[j] + (b[j] - a[j]) * w;
  return out;
}

/**
 * The time inside a pose: wrapped into the cycle if it loops, held at the end if not.
 * @param {Pose} pose
 * @param {number} t seconds since the pose began
 */
export function poseClock(pose, t) {
  if (pose.loop) return ((t % pose.period) + pose.period) % pose.period;
  return Math.min(Math.max(t, 0), pose.period);
}

/**
 * Joint angles at a time; looping poses ease from their last key back to the first.
 * @param {Pose} pose
 * @param {number} t seconds since the pose began
 * @returns {Joints}
 */
export function samplePose(pose, t) {
  const c = poseClock(pose, t);
  const keys = pose.keys;
  let i = keys.length - 1;
  while (i > 0 && keys[i].at > c) i--;
  const next = i + 1 < keys.length ? keys[i + 1] : pose.loop ? { at: pose.period, joints: keys[0].joints } : null;
  if (!next || next.at <= keys[i].at) return { ...keys[i].joints };
  return blendJoints(keys[i].joints, next.joints, ease((c - keys[i].at) / (next.at - keys[i].at)));
}

/**
 * The events a pose passes between two times (t0 excluded, t1 included).
 * @param {Pose} pose
 * @param {number} t0
 * @param {number} t1
 * @returns {string[]}
 */
export function crossedEvents(pose, t0, t1) {
  if (t1 <= t0) return [];
  /** @type {string[]} */
  const out = [];
  const first = pose.loop ? Math.floor(t0 / pose.period) : 0;
  const last = pose.loop ? Math.floor(t1 / pose.period) : 0;
  for (let cycle = first; cycle <= last; cycle++) {
    for (const e of pose.events) {
      const at = cycle * pose.period + e.at;
      if (at > t0 && at <= t1) out.push(e.kind);
    }
  }
  return out;
}

/**
 * Raises a pointing arm (A) and the head toward a target above or below the horizontal.
 * @param {Joints} joints
 * @param {number} aimDeg degrees above the horizontal
 * @returns {Joints}
 */
export function aimJoints(joints, aimDeg) {
  return { ...joints, shoulderA: joints.shoulderA + aimDeg, neck: joints.neck - aimDeg * 0.5 };
}

/**
 * An arm's two limbs from the shoulder; returns them with the hand's place and direction.
 * @param {FigureRig} rig
 * @param {Vec2} shoulder
 * @param {number} upperDeg absolute angle from straight down
 * @param {number} elbowDeg
 * @param {'A' | 'B'} side
 */
function solveArm(rig, shoulder, upperDeg, elbowDeg, side) {
  const elbow = step(shoulder, hangingDirection(upperDeg), rig.upperArm);
  const hand = step(elbow, hangingDirection(upperDeg + elbowDeg), rig.forearm);
  const far = side === 'B';
  const layer = far ? -3 : 3;
  /** @type {Limb[]} */
  const limbs = [
    { name: `upper-arm-${side}`, from: shoulder, to: elbow, width: rig.armWidth, paint: 'garment', layer, far },
    { name: `forearm-${side}`, from: elbow, to: hand, width: rig.armWidth * 0.9, paint: 'garment', layer, far },
  ];
  return { limbs, hand, angleDeg: upperDeg + elbowDeg };
}

/**
 * A leg's limbs from the hip: thigh, shin and a foot pointing forward.
 * @param {FigureRig} rig
 * @param {Vec2} hip
 * @param {number} hipDeg
 * @param {number} kneeDeg
 * @param {'A' | 'B'} side
 */
function solveLeg(rig, hip, hipDeg, kneeDeg, side) {
  const knee = step(hip, hangingDirection(hipDeg), rig.thigh);
  const ankle = step(knee, hangingDirection(hipDeg - kneeDeg), rig.shin);
  const toe = /** @type {Vec2} */ ([ankle[0] + rig.foot, ankle[1] - rig.sole * 0.5]);
  const far = side === 'B';
  const layer = far ? -2 : 2;
  /** @type {Limb[]} */
  const limbs = [
    { name: `thigh-${side}`, from: hip, to: knee, width: rig.legWidth, paint: 'hose', layer, far },
    { name: `shin-${side}`, from: knee, to: ankle, width: rig.legWidth * 0.85, paint: 'hose', layer, far },
    { name: `foot-${side}`, from: [ankle[0] - rig.footWidth * 0.4, ankle[1] - rig.sole * 0.5], to: toe, width: rig.footWidth, paint: 'hose', layer, far },
  ];
  return { limbs, ankle };
}

/**
 * Moves every point of a shape up by dy.
 * @param {FigureShape} shape
 * @param {number} dy
 * @returns {FigureShape}
 */
function liftShape(shape, dy) {
  /** @param {Vec2} p @returns {Vec2} */
  const up = (p) => [p[0], p[1] + dy];
  return {
    limbs: shape.limbs.map((l) => ({ ...l, from: up(l.from), to: up(l.to) })),
    head: { at: up(shape.head.at), radius: shape.head.radius },
    hand: { at: up(shape.hand.at), angleDeg: shape.hand.angleDeg },
    top: shape.top + dy,
  };
}

/**
 * Limbs of a posed figure, with the lower ankle a sole's height above y = 0.
 * @param {FigureRig} rig
 * @param {Joints} j
 * @returns {FigureShape}
 */
export function solveFigure(rig, j) {
  /** @type {Vec2} */
  const hip = [0, 0];
  const up = /** @type {Vec2} */ ([Math.sin(rad(j.lean)), Math.cos(rad(j.lean))]);
  const shoulder = step(hip, up, rig.torso);
  const neckDir = /** @type {Vec2} */ ([Math.sin(rad(j.lean + j.neck)), Math.cos(rad(j.lean + j.neck))]);
  const head = step(step(shoulder, up, rig.neck), neckDir, rig.head);
  const armA = solveArm(rig, shoulder, j.lean + j.shoulderA, j.elbowA, 'A');
  const armB = solveArm(rig, shoulder, j.lean + j.shoulderB, j.elbowB, 'B');
  const legA = solveLeg(rig, hip, j.hipA, j.kneeA, 'A');
  const legB = solveLeg(rig, hip, j.hipB, j.kneeB, 'B');
  /** @type {Limb} */
  const torso = { name: 'torso', from: step(hip, up, -0.06), to: step(shoulder, up, rig.neck), width: rig.torsoWidth, paint: 'garment', layer: 0, far: false };
  const limbs = [...armB.limbs, ...legB.limbs, torso, ...legA.limbs, ...armA.limbs];
  const shape = { limbs, head: { at: head, radius: rig.head }, hand: { at: armA.hand, angleDeg: armA.angleDeg }, top: head[1] + rig.head };
  return liftShape(shape, rig.sole - Math.min(legA.ankle[1], legB.ankle[1]));
}
