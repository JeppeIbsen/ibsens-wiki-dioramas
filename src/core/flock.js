// @ts-check
/**
 * A flock of birds: loose clusters spread over a band that flies a straight route at a steady
 * speed, each bird drifting a little within its cluster and beating its wings out of step with the
 * others. A scatter (e.g. at a gun's report) throws nearby birds outward and upward, beating
 * faster, before they settle back. Pure: positions are a function of time.
 */
import { vectorFromBearing } from './compass.js';
import { createRandom, randomBetween } from './rng.js';

/**
 * @typedef {object} FlockBird
 * @property {number} kind index into the flock's kinds
 * @property {number} along metres ahead of the band's middle
 * @property {number} across metres to its right
 * @property {number} height metres above the sea
 * @property {number} phase radians, of the wingbeat
 * @property {number} rate wingbeats per second
 * @property {number} drift radians, so each bird wanders differently
 */

/**
 * @typedef {object} Route the band's straight flight
 * @property {number} x where its middle is at time `start`
 * @property {number} z
 * @property {number} headingDeg compass bearing it flies toward
 * @property {number} speed metres per second
 * @property {number} start seconds
 */

/** @typedef {{ x: number, y: number, z: number, start: number }} Scatter a fright at a place and time */

/**
 * @typedef {object} BirdPlace
 * @property {number} x
 * @property {number} y
 * @property {number} z
 * @property {number} flapDeg how far the wings are raised (negative: lowered)
 * @property {number} kind
 */

/** Metres a bird strays from its cluster's middle. */
const CLUSTER_RADIUS = 5;
/** Wings swing this far up and down. */
const FLAP_DEG = 38;
/** A scatter reaches this far, throws birds this far, and fades over these seconds. */
const SCATTER = { radius: 90, throw: 45, rise: 18, seconds: 2.5, settle: 25 };

/**
 * Places the birds of a flock in clusters.
 * @param {import('../../assets/birds/bird.js').FlockSettings} settings
 * @param {number} seed
 * @returns {FlockBird[]}
 */
export function createFlock(settings, seed) {
  const random = createRandom(seed);
  /** @type {FlockBird[]} */
  const birds = [];
  let centre = { along: 0, across: 0, height: 0 };
  for (let i = 0; i < settings.size; i++) {
    if (i % settings.cluster === 0) centre = clusterCentre(random, settings);
    const a = random() * Math.PI * 2;
    const r = CLUSTER_RADIUS * Math.sqrt(random());
    birds.push({
      kind: Math.floor(random() * settings.kinds.length), along: centre.along + r * Math.cos(a), across: centre.across + r * Math.sin(a),
      height: centre.height + randomBetween(random, -2, 2), phase: random() * Math.PI * 2, rate: randomBetween(random, ...settings.wingbeat), drift: random() * Math.PI * 2,
    });
  }
  return birds;
}

/**
 * A cluster's middle within the band.
 * @param {() => number} random
 * @param {import('../../assets/birds/bird.js').FlockSettings} settings
 */
function clusterCentre(random, settings) {
  return {
    along: randomBetween(random, -0.5, 0.5) * settings.spread.along,
    across: randomBetween(random, -0.5, 0.5) * settings.spread.across,
    height: randomBetween(random, settings.heights[0] + 2, settings.heights[1] - 2),
  };
}

/**
 * Where a bird is at time t before any scatter: on the route, in its cluster, drifting.
 * @param {FlockBird} b
 * @param {Route} route
 * @param {number} t
 * @returns {{ x: number, y: number, z: number }}
 */
export function birdOnRoute(b, route, t) {
  const ahead = vectorFromBearing(route.headingDeg);
  const right = { x: -ahead.z, z: ahead.x };
  const gone = route.speed * (t - route.start);
  const along = b.along + gone + 2.5 * Math.sin(t * 0.31 + b.drift);
  const across = b.across + 2.5 * Math.sin(t * 0.23 + b.drift * 1.7);
  const y = b.height + 1.2 * Math.sin(t * 0.47 + b.drift * 2.3);
  return { x: route.x + ahead.x * along + right.x * across, y, z: route.z + ahead.z * along + right.z * across };
}

/**
 * How far a scatter has thrown a bird by time t, and how many seconds' worth of extra wingbeats
 * it has made (it beats up to twice as fast, easing back over a few seconds).
 * @param {FlockBird} b
 * @param {Route} route
 * @param {Scatter} s
 * @param {number} t
 */
export function scatterOffset(b, route, s, t) {
  const since = t - s.start;
  if (since <= 0) return { x: 0, y: 0, z: 0, extra: 0 };
  const at = birdOnRoute(b, route, s.start);
  const [dx, dy, dz] = [at.x - s.x, Math.max(0, at.y - s.y), at.z - s.z];
  const d = Math.hypot(dx, dy, dz);
  const reach = Math.max(0, 1 - d / SCATTER.radius);
  if (reach <= 0 || d < 1e-6) return { x: 0, y: 0, z: 0, extra: 0 };
  const out = SCATTER.throw * reach * (1 - Math.exp(-since / SCATTER.seconds)) * Math.exp(-since / SCATTER.settle);
  const rise = SCATTER.rise * reach * (1 - Math.exp(-since / SCATTER.seconds)) * Math.exp(-since / SCATTER.settle);
  return { x: (dx / d) * out, y: (dy / d) * out + rise, z: (dz / d) * out, extra: reach * 4 * (1 - Math.exp(-since / 4)) };
}

/**
 * Every bird's place and wing angle at time t.
 * @param {FlockBird[]} birds
 * @param {Route} route
 * @param {Scatter[]} scatters
 * @param {number} t
 * @returns {BirdPlace[]}
 */
export function placeBirds(birds, route, scatters, t) {
  return birds.map((b) => {
    const p = birdOnRoute(b, route, t);
    let extra = 0;
    for (const s of scatters) {
      const o = scatterOffset(b, route, s, t);
      p.x += o.x; p.y += o.y; p.z += o.z;
      extra += o.extra;
    }
    return { ...p, flapDeg: FLAP_DEG * Math.sin(b.phase + 2 * Math.PI * b.rate * (t + extra)), kind: b.kind };
  });
}

/**
 * Where the band's middle is at time t.
 * @param {Route} route
 * @param {number} t
 */
export function routeCentre(route, t) {
  const ahead = vectorFromBearing(route.headingDeg);
  const gone = route.speed * (t - route.start);
  return { x: route.x + ahead.x * gone, z: route.z + ahead.z * gone };
}
