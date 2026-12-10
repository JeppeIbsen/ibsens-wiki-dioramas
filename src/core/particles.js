// @ts-check
/**
 * Particles for effects: bursts that fly, slow, drift with the wind, rise or fall, grow and fade.
 * Recipes are in assets/fx.js. The list is changed in place; the random source is passed in, so
 * the same seed gives the same burst. Pure.
 */
import { randomBetween } from './rng.js';

/** @typedef {import('../../assets/fx.js').FxRecipe} FxRecipe */
/** @typedef {[number, number, number]} Vec3 */

/**
 * @typedef {object} Particle
 * @property {string} kind recipe name
 * @property {Vec3} at where it is (for ink: the point the marks surround)
 * @property {Vec3} velocity
 * @property {number} age seconds
 * @property {number} life seconds
 * @property {number} size at birth
 * @property {number} angle radians: a stroke's direction on screen, or a puff's turn
 * @property {string | null} anchor name of a moving point it stays at (ink marks stay at a head)
 */

/**
 * A direction near a given one, strayed by up to `spread` (0-1).
 * @param {() => number} random
 * @param {Vec3} dir unit
 * @param {number} spread
 * @returns {Vec3}
 */
function strayFrom(random, dir, spread) {
  const v = /** @type {Vec3} */ (dir.map((d) => d + randomBetween(random, -spread, spread)));
  const len = Math.hypot(...v) || 1;
  return [v[0] / len, v[1] / len, v[2] / len];
}

/**
 * Adds a burst of one recipe at a point, flying along dir.
 * @param {Particle[]} list
 * @param {Readonly<Record<string, FxRecipe>>} recipes
 * @param {string} kind
 * @param {Vec3} at
 * @param {Vec3} dir unit; ignored by ink
 * @param {() => number} random
 * @param {string | null} [anchor] a moving point the burst stays at
 */
export function emitBurst(list, recipes, kind, at, dir, random, anchor = null) {
  const r = recipes[kind];
  if (!r) throw new Error(`No effect recipe "${kind}"`);
  for (let i = 0; i < r.count; i++) {
    const d = strayFrom(random, dir, r.spread);
    const speed = randomBetween(random, ...r.speed);
    const angle = r.shape === 'stroke' ? (2 * Math.PI * (i + randomBetween(random, -0.2, 0.2))) / r.count : random() * Math.PI * 2;
    list.push({
      kind, at: [...at], velocity: r.shape === 'stroke' ? [0, 0, 0] : [d[0] * speed, d[1] * speed, d[2] * speed],
      age: 0, life: randomBetween(random, ...r.life), size: randomBetween(random, ...r.size), angle, anchor,
    });
  }
}

/**
 * Moves every particle on by dt and drops the ones that have lived their life. Anchored ones
 * move to their anchor's place instead.
 * @param {Particle[]} list
 * @param {Readonly<Record<string, FxRecipe>>} recipes
 * @param {{ x: number, z: number }} wind
 * @param {number} dt
 * @param {ReadonlyMap<string, Vec3>} [anchors]
 */
export function stepParticles(list, recipes, wind, dt, anchors = new Map()) {
  for (const p of list) {
    const anchored = p.anchor ? anchors.get(p.anchor) : undefined;
    if (anchored) {
      p.at = [...anchored];
      p.age += dt;
      continue;
    }
    const r = recipes[p.kind];
    const keep = Math.exp(-r.drag * dt);
    p.velocity = [p.velocity[0] * keep, p.velocity[1] * keep - r.gravity * dt, p.velocity[2] * keep];
    p.at = [
      p.at[0] + (p.velocity[0] + wind.x * r.windShare) * dt,
      p.at[1] + (p.velocity[1] + r.rise) * dt,
      p.at[2] + (p.velocity[2] + wind.z * r.windShare) * dt,
    ];
    p.age += dt;
  }
  for (let i = list.length - 1; i >= 0; i--) if (list[i].age >= list[i].life) list.splice(i, 1);
}

/**
 * How a particle looks at its age: its size grows (fast at first) and it fades in, then out.
 * Ink strokes also move outward from their point (radius, in pixels).
 * @param {Particle} p
 * @param {FxRecipe} r
 * @returns {{ size: number, alpha: number, radius: number }}
 */
export function particleLook(p, r) {
  const k = Math.min(1, p.age / p.life);
  const size = p.size * (1 + (r.grow - 1) * (1 - (1 - k) ** 2));
  const alpha = r.alpha * Math.min(1, k / 0.08) * Math.min(1, (1 - k) / 0.6);
  const radius = r.shape === 'stroke' ? 10 + springOut(k) * 8 : 0;
  return { size, alpha, radius };
}

/** Eases a 0-1 age into how far ink strokes have sprung out. @param {number} k */
function springOut(k) {
  return 1 - (1 - Math.min(1, k * 4)) ** 3;
}
