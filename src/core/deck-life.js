// @ts-check
/**
 * Life on deck: a ship's crew keep busy before anyone asks (plan §6.2 rule 1). Each sailor holds
 * a post, works there for a while (hauling at a mast, looking out at a rail, standing about), then
 * walks to another free post on the same deck. A chapter can order sailors somewhere (to gather,
 * to point, to fire) and release them back to their routine. Walking steps on the walk pose's
 * footstep events, reported with the sailor and place.
 * The state is changed in place each step; it holds a seeded random source, so the same seed and
 * the same steps give the same deck.
 */
import { createRandom, randomBetween } from './rng.js';
import { advanceMotion, changePose, createMotion } from './figure-motion.js';
import { headingDifference } from './sailing.js';

/** @typedef {import('../../assets/ships/deck-plan.js').DeckPlan} DeckPlan */
/** @typedef {import('../../assets/ships/deck-plan.js').Post} Post */
/** @typedef {import('./pose.js').Pose} Pose */

/**
 * @typedef {object} Stand stay at a place in a pose
 * @property {'stand'} kind
 * @property {string} pose
 * @property {number} faceDeg
 * @property {number} until seconds of deck time; Infinity for an order
 * @property {number} [aimDeg]
 * @property {string | null} [held] a hand prop
 */

/** @typedef {{ kind: 'walk', x: number, z: number, then: Stand }} Walk */

/**
 * @typedef {object} Sailor
 * @property {string} id
 * @property {string} figure cast id of the figure that draws this sailor
 * @property {string} garment
 * @property {string} level
 * @property {number} x
 * @property {number} z
 * @property {number} facingDeg
 * @property {number} speed metres per second when walking
 * @property {import('./figure-motion.js').FigureMotion} motion
 * @property {Stand | Walk} task
 * @property {Post | null} post the post held, if any
 * @property {string | null} home kind of post this sailor goes back to (e.g. 'bow'), or null
 * @property {boolean} ordered true while a chapter's order runs; no routine then
 * @property {boolean} [restart] start the ordered pose again when it is reached
 */

/**
 * @typedef {object} DeckLife
 * @property {DeckPlan} plan
 * @property {Sailor[]} sailors
 * @property {Set<Post>} taken posts held by a sailor
 * @property {() => number} random
 * @property {number} time seconds
 */

/**
 * @typedef {object} Member who sails: a figure from the cast, and where it likes to be
 * @property {string} id
 * @property {string} figure
 * @property {string} garment
 * @property {string | null} home
 */

/** @typedef {{ kind: string, sailor: string, x: number, z: number, level: string }} DeckEvent */

/** Walking speed that matches the walk pose at rate 1. */
const WALK_NOMINAL = 1.25;
/** Degrees per second a sailor turns. */
const TURN_RATE = 360;

/** What sailors do at each kind of post, with weights, and how long (seconds). */
const WORK = /** @type {Readonly<Record<string, { poses: [string, number][], seconds: [number, number] }>>} */ ({
  mast: { poses: [['haul', 3], ['idle', 1]], seconds: [6, 16] },
  rail: { poses: [['look', 3], ['idle', 2], ['point', 0.3]], seconds: [6, 18] },
  bow: { poses: [['look', 3], ['idle', 1]], seconds: [10, 24] },
  stern: { poses: [['idle', 3], ['look', 1]], seconds: [10, 24] },
  open: { poses: [['idle', 3], ['haul', 1.5]], seconds: [4, 12] },
});
const DEFAULT_WORK = { poses: /** @type {[string, number][]} */ ([['idle', 1]]), seconds: /** @type {[number, number]} */ ([6, 14]) };

/**
 * Picks from weighted options.
 * @template T
 * @param {() => number} random
 * @param {[T, number][]} options
 * @returns {T}
 */
function pickWeighted(random, options) {
  let r = random() * options.reduce((s, [, w]) => s + w, 0);
  for (const [value, w] of options) if ((r -= w) <= 0) return value;
  return options[options.length - 1][0];
}

/**
 * Work at a post: a pose, a facing and how long.
 * @param {DeckLife} life
 * @param {Post} post
 * @returns {Stand}
 */
function workAt(life, post) {
  const work = WORK[post.kind] ?? DEFAULT_WORK;
  const pose = pickWeighted(life.random, work.poses);
  const turn = post.kind === 'open' ? randomBetween(life.random, -150, 150) : randomBetween(life.random, -15, 15);
  return { kind: 'stand', pose, faceDeg: post.faceDeg + turn, until: life.time + randomBetween(life.random, ...work.seconds), aimDeg: pose === 'point' ? randomBetween(life.random, -5, 25) : 0, held: null };
}

/**
 * The free posts a sailor could walk to: same deck, not taken, within reach.
 * @param {DeckLife} life
 * @param {Sailor} s
 * @param {string | null} kind only this kind, if given
 */
function freePosts(life, s, kind) {
  return life.plan.posts.filter((p) => p.level === s.level && !life.taken.has(p) && (!kind || p.kind === kind) && Math.hypot(p.x - s.x, p.z - s.z) < 9);
}

/**
 * Moves a sailor's claim to another post.
 * @param {DeckLife} life
 * @param {Sailor} s
 * @param {Post | null} post
 */
function takePost(life, s, post) {
  if (s.post) life.taken.delete(s.post);
  s.post = post;
  if (post) life.taken.add(post);
}

/**
 * Sends a sailor to a place, then to do something there.
 * @param {Sailor} s
 * @param {number} x
 * @param {number} z
 * @param {Stand} then
 */
function walkTo(s, x, z, then) {
  s.task = Math.hypot(x - s.x, z - s.z) < 0.05 ? then : { kind: 'walk', x, z, then };
}

/**
 * The routine: mostly walk to another free post (home sailors favour home), else work on here.
 * @param {DeckLife} life
 * @param {Sailor} s
 */
function chooseNext(life, s) {
  const stay = s.home ? 0.7 : 0.4;
  const home = s.home ? freePosts(life, s, s.home) : [];
  const options = home.length > 0 && s.post?.kind !== s.home ? home : freePosts(life, s, null);
  if (!s.post || life.random() < stay || options.length === 0) {
    if (s.post) s.task = workAt(life, s.post);
    return;
  }
  const post = options[Math.floor(life.random() * options.length)];
  takePost(life, s, post);
  walkTo(s, post.x, post.z, workAt(life, post));
}

/**
 * Turns a sailor toward a heading at a limited rate.
 * @param {Sailor} s
 * @param {number} goalDeg
 * @param {number} dt
 */
function turnToward(s, goalDeg, dt) {
  const diff = headingDifference(s.facingDeg, goalDeg);
  const stepDeg = Math.sign(diff) * Math.min(Math.abs(diff), TURN_RATE * dt);
  s.facingDeg = (s.facingDeg + stepDeg + 360) % 360;
}

/**
 * Walks a sailor one step toward its goal; arrives into the task that follows.
 * @param {DeckLife} life
 * @param {Sailor} s
 * @param {Walk} walk
 * @param {Readonly<Record<string, Pose>>} poses
 * @param {number} dt
 */
function stepWalk(life, s, walk, poses, dt) {
  const [dx, dz] = [walk.x - s.x, walk.z - s.z];
  const dist = Math.hypot(dx, dz);
  const move = Math.min(dist, s.speed * dt);
  if (dist > 1e-6) {
    s.x += (dx / dist) * move;
    s.z += (dz / dist) * move;
    turnToward(s, (Math.atan2(dx, -dz) * 180) / Math.PI, dt);
  }
  s.motion = changePose(s.motion, poses, 'walk');
  if (dist - move < 1e-3) s.task = walk.then;
}

/**
 * One sailor's step: walk or stand, then play the pose and report its events.
 * @param {DeckLife} life
 * @param {Sailor} s
 * @param {Readonly<Record<string, Pose>>} poses
 * @param {number} dt
 * @param {DeckEvent[]} events
 */
function stepSailor(life, s, poses, dt, events) {
  if (s.task.kind === 'stand' && life.time >= s.task.until && !s.ordered) chooseNext(life, s);
  const task = s.task;
  if (task.kind === 'walk') stepWalk(life, s, task, poses, dt);
  else {
    turnToward(s, task.faceDeg, dt);
    s.motion = changePose(s.motion, poses, task.pose, { aimDeg: task.aimDeg ?? 0, restart: s.restart });
    s.restart = false;
  }
  const rate = s.motion.pose === 'walk' ? s.speed / WALK_NOMINAL : 1;
  const played = advanceMotion(s.motion, poses, dt, rate);
  s.motion = played.motion;
  for (const kind of played.events) events.push({ kind, sailor: s.id, x: s.x, z: s.z, level: s.level });
}

/**
 * Advances the deck by dt.
 * @param {DeckLife} life
 * @param {Readonly<Record<string, Pose>>} poses
 * @param {number} dt
 * @returns {DeckEvent[]}
 */
export function stepDeckLife(life, poses, dt) {
  life.time += dt;
  /** @type {DeckEvent[]} */
  const events = [];
  for (const s of life.sailors) stepSailor(life, s, poses, dt, events);
  return events;
}

/**
 * The post a new sailor starts at: its home kind if free, else any free post, on any level.
 * @param {DeckLife} life
 * @param {string | null} home
 */
function firstPost(life, home) {
  const free = life.plan.posts.filter((p) => !life.taken.has(p));
  const homes = home ? free.filter((p) => p.kind === home) : [];
  const pool = homes.length > 0 ? homes : free.filter((p) => p.kind !== 'bow' && p.kind !== 'stern');
  return pool.length > 0 ? pool[Math.floor(life.random() * pool.length)] : null;
}

/**
 * Puts a crew aboard, each at a post, already at work.
 * @param {DeckPlan} plan
 * @param {Member[]} members named ones (with a home) first
 * @param {number} seed
 * @returns {DeckLife}
 */
export function createDeckLife(plan, members, seed) {
  /** @type {DeckLife} */
  const life = { plan, sailors: [], taken: new Set(), random: createRandom(seed), time: 0 };
  for (const m of members) {
    const post = firstPost(life, m.home);
    if (!post) break;
    const s = /** @type {Sailor} */ ({
      id: m.id, figure: m.figure, garment: m.garment, level: post.level, x: post.x, z: post.z, facingDeg: post.faceDeg,
      speed: randomBetween(life.random, 1.0, 1.35), motion: createMotion('idle', life.random() * 5), post: null, home: m.home, ordered: false,
    });
    takePost(life, s, post);
    s.task = { ...workAt(life, post), until: randomBetween(life.random, 1, 12) };
    life.sailors.push(s);
  }
  return life;
}

/**
 * Orders sailors: each walks to a place on its deck and does something there until released.
 * @param {DeckLife} life
 * @param {string[]} ids
 * @param {(s: Sailor, i: number) => { x: number, z: number, pose: string, faceDeg: number, aimDeg?: number, held?: string | null }} make
 */
export function orderSailors(life, ids, make) {
  ids.forEach((id, i) => {
    const s = life.sailors.find((x) => x.id === id);
    if (!s) throw new Error(`No sailor "${id}" aboard`);
    const order = make(s, i);
    s.ordered = true;
    walkTo(s, order.x, order.z, { kind: 'stand', pose: order.pose, faceDeg: order.faceDeg, until: Infinity, aimDeg: order.aimDeg, held: order.held ?? null });
  });
}

/**
 * Sends anyone holding a post to another free post on the same deck.
 * @param {DeckLife} life
 * @param {Post} post
 * @param {string} keep the sailor who is to have it
 */
function vacatePost(life, post, keep) {
  for (const s of life.sailors.filter((x) => x.post === post && x.id !== keep)) {
    const free = freePosts(life, s, null).filter((p) => p !== post);
    takePost(life, s, free[0] ?? null);
    if (s.post) walkTo(s, s.post.x, s.post.z, workAt(life, s.post));
  }
}

/**
 * Orders a sailor to the first post of a kind (e.g. 'lombard'), to strike a pose there facing the
 * post's way; the pose starts again if it is already playing. Whoever held the post moves on.
 * @param {DeckLife} life
 * @param {string} id
 * @param {string} kind
 * @param {string} pose
 * @param {string | null} [held]
 */
export function orderToPost(life, id, kind, pose, held = null) {
  const post = life.plan.posts.find((p) => p.kind === kind);
  const s = life.sailors.find((x) => x.id === id);
  if (!post || !s) throw new Error(`No ${kind} post or no sailor "${id}" aboard`);
  if (s.level !== post.level) throw new Error(`${id} is on the ${s.level} deck, the ${kind} post on the ${post.level}`);
  vacatePost(life, post, id);
  takePost(life, s, post);
  orderSailors(life, [id], () => ({ x: post.x, z: post.z, pose, faceDeg: post.faceDeg, held }));
  s.restart = true;
}

/**
 * Releases sailors from an order: each walks back to the post it holds and works there.
 * @param {DeckLife} life
 * @param {string[]} ids
 */
export function releaseSailors(life, ids) {
  for (const s of life.sailors.filter((x) => ids.includes(x.id))) {
    s.ordered = false;
    if (s.post) walkTo(s, s.post.x, s.post.z, workAt(life, s.post));
  }
}

/**
 * @typedef {object} CrewFigure what musterCrew reads from a figure entry of the cast
 * @property {Record<string, unknown>} settings ship, post
 * @property {{ garments: string[] }} paints
 */

/**
 * The people aboard a ship: the named figures whose `ship` setting is this ship, then unnamed
 * crew drawn by one figure, up to the ship's crew size. Each gets a garment from its figure.
 * @param {string} shipId
 * @param {number} count the ship's crew size
 * @param {Readonly<Record<string, CrewFigure>>} figures the cast's figures, by id
 * @param {string} crewFigure id of the figure that draws the unnamed crew
 * @param {number} seed
 * @returns {Member[]}
 */
export function musterCrew(shipId, count, figures, crewFigure, seed) {
  const random = createRandom(seed);
  /** @param {string} id */
  const garmentOf = (id) => figures[id].paints.garments[Math.floor(random() * figures[id].paints.garments.length)];
  const named = Object.entries(figures).filter(([, f]) => f.settings.ship === shipId).map(([id, f]) => ({
    id, figure: id, garment: garmentOf(id), home: typeof f.settings.post === 'string' ? f.settings.post : null,
  }));
  const unnamed = Array.from({ length: Math.max(0, count - named.length) }, (_, i) => ({ id: `${shipId}-${i + 1}`, figure: crewFigure, garment: garmentOf(crewFigure), home: null }));
  return [...named, ...unnamed];
}
