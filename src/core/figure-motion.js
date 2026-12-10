// @ts-check
/**
 * Plays a figure's poses: the current pose runs on its own clock, a change of pose blends over a
 * moment, and the pose's events (footsteps, firing) are reported as its clock passes them.
 * Pure: poses in, joints and event names out.
 */
import { aimJoints, blendJoints, crossedEvents, samplePose } from './pose.js';

/** @typedef {import('./pose.js').Pose} Pose */
/** @typedef {import('./pose.js').Joints} Joints */

/**
 * @typedef {object} FigureMotion
 * @property {string} pose name of the pose playing
 * @property {number} clock seconds into it
 * @property {Joints | null} from joints the blend starts from, or null when no blend runs
 * @property {number} blend 0-1 progress of the blend
 * @property {number} aimDeg how far the pointing arm is raised above the horizontal
 */

/** Seconds a change of pose takes. */
export const BLEND_SECONDS = 0.35;

/**
 * @param {string} pose
 * @param {number} [clock] seconds into the pose, so figures do not move in step
 * @returns {FigureMotion}
 */
export function createMotion(pose, clock = 0) {
  return { pose, clock, from: null, blend: 1, aimDeg: 0 };
}

/**
 * The joints now: the pose (aimed), blended from where the last pose left off.
 * @param {FigureMotion} m
 * @param {Readonly<Record<string, Pose>>} poses
 * @returns {Joints}
 */
export function jointsNow(m, poses) {
  const target = aimJoints(samplePose(poses[m.pose], m.clock), m.aimDeg);
  return m.from && m.blend < 1 ? blendJoints(m.from, target, m.blend) : target;
}

/**
 * Starts another pose, blending from the current joints. The same pose keeps playing, unless
 * restart asks it to begin again (to fire a second time).
 * @param {FigureMotion} m
 * @param {Readonly<Record<string, Pose>>} poses
 * @param {string} pose
 * @param {{ clock?: number, aimDeg?: number, restart?: boolean }} [options]
 * @returns {FigureMotion}
 */
export function changePose(m, poses, pose, options = {}) {
  if (!Object.hasOwn(poses, pose)) throw new Error(`Unknown pose "${pose}"`);
  const aimDeg = options.aimDeg ?? m.aimDeg;
  if (pose === m.pose && !options.restart) return { ...m, aimDeg };
  return { pose, clock: options.clock ?? 0, from: jointsNow(m, poses), blend: 0, aimDeg };
}

/**
 * Moves the clock on. rate scales the pose's speed, e.g. a walk matched to how fast the figure goes.
 * @param {FigureMotion} m
 * @param {Readonly<Record<string, Pose>>} poses
 * @param {number} dt seconds
 * @param {number} [rate]
 * @returns {{ motion: FigureMotion, events: string[] }}
 */
export function advanceMotion(m, poses, dt, rate = 1) {
  const clock = m.clock + dt * rate;
  const events = crossedEvents(poses[m.pose], m.clock, clock);
  const blend = Math.min(1, m.blend + dt / BLEND_SECONDS);
  return { motion: { ...m, clock, blend, from: blend < 1 ? m.from : null }, events };
}

/**
 * Whether a pose that does not loop has played to its end.
 * @param {FigureMotion} m
 * @param {Readonly<Record<string, Pose>>} poses
 */
export function poseFinished(m, poses) {
  const pose = poses[m.pose];
  return !pose.loop && m.clock >= pose.period;
}
