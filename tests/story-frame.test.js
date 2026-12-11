// @ts-check
/**
 * Numeric frame checks for "Signs of land" (plan §10): at the view the story cuts to, at 1920x1080,
 * the flock, the artefacts and the pointing spotters are inside the frame and in front of the
 * camera. Their sizes in pixels go to the test's diagnostics. R4 re-measures them at the three views.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planDeck, standHeight } from '../assets/ships/deck-plan.js';
import { BIRDS, FIGURES, SEA_PROPS, SHIPS } from '../content/columbus/cast.js';
import { CAMERAS, DRIFT_SPOTS, STORY } from '../content/columbus/stories/signs-of-land.js';
import { vectorFromBearing } from '../src/core/compass.js';
import { createFlock, placeBirds } from '../src/core/flock.js';
import { computeShotPose, projectPoint, readShot } from '../src/core/shot-pose.js';
import { cameraAt, createStoryClock } from '../src/core/story.js';
import { DEMO_COURSE, FLOCK_PASS, flockPassRoute, pointNear } from '../src/demo.js';

const SIZE = { width: 1920, height: 1080 };
const CLOCK = createStoryClock(STORY);
const LEAD = /** @type {any} */ (SHIPS[STORY.fleet[0].id]);
const PLAN = planDeck(LEAD);

/**
 * Where the lead ship is t seconds after a cue, taken to hold the fleet's course and speed.
 * @param {number} t
 */
function leadAt(t) {
  const a = vectorFromBearing(DEMO_COURSE.headingDeg);
  return { x: a.x * DEMO_COURSE.speed * t, z: a.z * DEMO_COURSE.speed * t, headingDeg: DEMO_COURSE.headingDeg };
}

/**
 * Projects a world point, t seconds after a cue, through the view the story shows at story time at.
 * @param {number} t
 * @param {{ x: number, y: number, z: number }} p
 * @param {number} at story seconds
 */
function seen(t, p, at) {
  const ship = leadAt(t);
  return projectPoint(computeShotPose(readShot(CAMERAS[cameraAt(CLOCK, at)]), { ...ship, y: 0 }, t), p, SIZE);
}

/**
 * Asserts a projected point is in front of the camera and inside the frame.
 * @param {ReturnType<typeof projectPoint>} s
 * @param {string} what
 */
function assertInFrame(s, what) {
  assert.ok(s.depth > 1, `${what} is behind the camera`);
  assert.ok(s.x >= 0 && s.x <= SIZE.width && s.y >= 0 && s.y <= SIZE.height, `${what} is outside the frame at (${s.x.toFixed(0)}, ${s.y.toFixed(0)})`);
}

/**
 * A cue of the story by what it does.
 * @param {string} kind
 */
function cueOf(kind) {
  return /** @type {Record<string, any>} */ (CLOCK.cues.find((c) => c.do === kind));
}

test('the flock passes inside the frame', (t) => {
  const cue = cueOf('flock');
  const settings = /** @type {any} */ (BIRDS[cue.id].settings);
  const birds = createFlock(settings, 1007);
  const route = { ...flockPassRoute(leadAt(0), 0, { ...FLOCK_PASS, every: cue.seconds }), start: 0 };
  const spans = settings.kinds.map((/** @type {string} */ id) => /** @type {any} */ (BIRDS[id].settings).span);
  for (const time of [1, 2.5, 3.5, 4.5, 6]) {
    const placed = placeBirds(birds, route, [], time);
    const views = placed.map((b) => seen(time, b, cue.at + time));
    const inside = views.filter((s) => s.depth > 1 && s.x >= 0 && s.x <= SIZE.width && s.y >= 0 && s.y <= SIZE.height);
    const centre = placed.reduce((c, b) => ({ x: c.x + b.x / placed.length, y: c.y + b.y / placed.length, z: c.z + b.z / placed.length }), { x: 0, y: 0, z: 0 });
    assertInFrame(seen(time, centre, cue.at + time), `the flock's middle at ${time} s`);
    const px = views.map((s, i) => (spans[placed[i].kind] * s.focal) / s.depth);
    t.diagnostic(`flock at ${time} s: ${inside.length}/${placed.length} birds in frame, span ${Math.min(...px).toFixed(1)}–${Math.max(...px).toFixed(1)} px`);
  }
});

test('the artefacts float inside the frame', (t) => {
  const cue = cueOf('drift');
  const bow = PLAN.posts.find((p) => p.kind === cue.where);
  const sign = cue.side === 'port' ? -1 : 1;
  cue.ids.forEach((/** @type {string} */ id, /** @type {number} */ i) => {
    const spot = DRIFT_SPOTS[i % DRIFT_SPOTS.length];
    const place = pointNear(leadAt(0), -(bow?.z ?? 0) + spot.ahead, sign * spot.out);
    const length = /** @type {any} */ (SEA_PROPS[id]).size.length;
    for (const since of [0, 2, 4]) {
      const s = seen(since, { ...place, y: 0 }, cue.at + since);
      assertInFrame(s, `${id} at ${cue.at + since} s`);
      t.diagnostic(`${id} at ${cue.at + since} s: (${s.x.toFixed(0)}, ${s.y.toFixed(0)}), length ${((length * s.focal) / s.depth).toFixed(1)} px`);
    }
  });
});

test('the first spotter stands inside the frame when they point', (t) => {
  const payoff = cueOf('point');
  const side = payoff.side === 'port' ? -1 : 1;
  const posts = PLAN.posts.filter((p) => p.kind === payoff.post && p.level === payoff.level && p.x * side > 0).sort((a, b) => a.z - b.z);
  const post = posts[0];
  const rig = /** @type {any} */ (FIGURES[payoff.figure]).rig;
  const deck = standHeight(PLAN, post.level, post.z);
  const head = rig.sole + rig.shin + rig.thigh + rig.torso + rig.neck + rig.head;
  const ahead = vectorFromBearing(DEMO_COURSE.headingDeg);
  const time = payoff.at;
  const ship = leadAt(time);
  // The ship frame has +x to starboard and +z aft (core/sailing.js toShipFrame).
  const world = (/** @type {number} */ y) => ({ x: ship.x - ahead.z * post.x - ahead.x * post.z, y, z: ship.z + ahead.x * post.x - ahead.z * post.z });
  const top = seen(time, world(deck + head), payoff.at);
  const feet = seen(time, world(deck), payoff.at);
  assertInFrame(top, 'the spotter\'s head');
  assertInFrame(feet, 'the spotter\'s feet');
  t.diagnostic(`spotter at ${time} s: head at (${top.x.toFixed(0)}, ${top.y.toFixed(0)}), height ${(feet.y - top.y).toFixed(1)} px`);
});
