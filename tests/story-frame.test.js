// @ts-check
/**
 * Numeric frame checks for "Signs of land" (plan §10): at the view each part cuts to, at 1920x1080,
 * what the part is about is inside the frame, in front of the camera, and clear of the article panel
 * and the caption card. Sizes in pixels go to the test's diagnostics.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planDeck, standHeight } from '../assets/ships/deck-plan.js';
import { zAt } from '../assets/ships/hull-form.js';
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
/** render/article-panel.js panelRect at 1920x1080 (render/ imports three, so it is copied), y down. */
const PANEL = { left: 24, right: 24 + 576, top: 24, bottom: 1080 - 24 };
/** The caption card (render/paper-ui.js): 640 px wide, centred, 24 px up; three lines and a key tag at most. */
const CARD = { left: 640, right: 1280, top: 1080 - 24 - (2 * 20 + 24 + 3 * 26 + 36), bottom: 1080 - 24 };
/** The gathering's radius in main.js. */
const GATHER_RADIUS = 1.2;

/**
 * Where the lead ship is t seconds after a cue, taken to hold the fleet's course and speed.
 * @param {number} t
 */
function leadAt(t) {
  const a = vectorFromBearing(DEMO_COURSE.headingDeg);
  return { x: a.x * DEMO_COURSE.speed * t, z: a.z * DEMO_COURSE.speed * t, headingDeg: DEMO_COURSE.headingDeg };
}

/**
 * Projects a world point, t seconds after a cue, through a view.
 * @param {number} t
 * @param {{ x: number, y: number, z: number }} p
 * @param {string} view a CAMERAS name
 */
function seenIn(t, p, view) {
  return projectPoint(computeShotPose(readShot(CAMERAS[view]), { ...leadAt(t), y: 0 }, t), p, SIZE);
}

/**
 * Projects a world point, t seconds after a cue, through the view the story shows at story time at.
 * @param {number} t
 * @param {{ x: number, y: number, z: number }} p
 * @param {number} at story seconds
 */
function seen(t, p, at) {
  return seenIn(t, p, cameraAt(CLOCK, at));
}

/**
 * Whether a screen point lies inside a rectangle.
 * @param {{ x: number, y: number }} s
 * @param {{ left: number, right: number, top: number, bottom: number }} r
 */
function inside(s, r) {
  return s.x >= r.left && s.x <= r.right && s.y >= r.top && s.y <= r.bottom;
}

/**
 * Asserts a projected point is in front of the camera, inside the frame, and clear of the panel and the card.
 * @param {ReturnType<typeof projectPoint>} s
 * @param {string} what
 */
function assertInFrame(s, what) {
  const at = `(${s.x.toFixed(0)}, ${s.y.toFixed(0)})`;
  assert.ok(s.depth > 1, `${what} is behind the camera`);
  assert.ok(inside(s, { left: 0, right: SIZE.width, top: 0, bottom: SIZE.height }), `${what} is outside the frame at ${at}`);
  assert.ok(!inside(s, PANEL), `${what} is under the article panel at ${at}`);
  assert.ok(!inside(s, CARD), `${what} is under the caption card at ${at}`);
}

/**
 * A cue of the story by what it does.
 * @param {string} kind
 */
function cueOf(kind) {
  return /** @type {Record<string, any>} */ (CLOCK.cues.find((c) => c.do === kind));
}

/**
 * Asserts a figure standing on the lead ship's deck is in frame, and gives its height in px.
 * @param {{ x: number, z: number }} spot ship frame: +x starboard, +z aft (core/sailing.js toShipFrame)
 * @param {string} level
 * @param {string} figure
 * @param {number} at story seconds
 * @param {string} what
 */
function checkFigure(spot, level, figure, at, what) {
  const rig = /** @type {any} */ (FIGURES[figure]).rig;
  const deck = standHeight(PLAN, level, spot.z);
  const head = rig.sole + rig.shin + rig.thigh + rig.torso + rig.neck + rig.head;
  const a = vectorFromBearing(DEMO_COURSE.headingDeg);
  const ship = leadAt(0);
  const world = (/** @type {number} */ y) => ({ x: ship.x - a.z * spot.x - a.x * spot.z, y, z: ship.z + a.x * spot.x - a.z * spot.z });
  const top = seen(0, world(deck + head), at);
  const feet = seen(0, world(deck), at);
  assertInFrame(top, `${what}'s head`);
  assertInFrame(feet, `${what}'s feet`);
  return `${what} at (${top.x.toFixed(0)}, ${top.y.toFixed(0)}), ${(feet.y - top.y).toFixed(1)} px tall`;
}

test('the intro: the three ships in the high wide view', (t) => {
  const view = STORY.intro?.camera ?? 'highWide';
  for (const f of STORY.fleet) {
    const length = /** @type {any} */ (SHIPS[f.id]).settings.deck;
    const centre = pointNear(leadAt(0), f.ahead, f.starboard);
    const [bow, stern] = [length / 2, -length / 2].map((d) => seenIn(0, { ...pointNear(leadAt(0), f.ahead + d, f.starboard), y: 0 }, view));
    for (const [s, end] of [[bow, 'bow'], [stern, 'stern']]) assertInFrame(/** @type {any} */ (s), `${f.id}'s ${end}`);
    const mid = seenIn(0, { ...centre, y: 0 }, view);
    t.diagnostic(`${f.id} at (${mid.x.toFixed(0)}, ${mid.y.toFixed(0)}), ${Math.hypot(bow.x - stern.x, bow.y - stern.y).toFixed(1)} px from bow to stern, ${((length * mid.focal) / mid.depth).toFixed(1)} px per hull length`);
  }
});

test('the birds part: the flock passes inside the frame', (t) => {
  const cue = cueOf('flock');
  const settings = /** @type {any} */ (BIRDS[cue.id].settings);
  const birds = createFlock(settings, 1007);
  const route = { ...flockPassRoute(leadAt(0), 0, { ...FLOCK_PASS, every: cue.seconds, ahead: cue.ahead ?? FLOCK_PASS.ahead }), start: 0 };
  const spans = settings.kinds.map((/** @type {string} */ id) => /** @type {any} */ (BIRDS[id].settings).span);
  for (const time of [1, 2.5, 3.5, 4.5, 6]) {
    const placed = placeBirds(birds, route, [], time);
    const views = placed.map((b) => seen(time, b, cue.at + time));
    const shown = views.filter((s) => s.depth > 1 && inside(s, { left: 0, right: SIZE.width, top: 0, bottom: SIZE.height }));
    const centre = placed.reduce((c, b) => ({ x: c.x + b.x / placed.length, y: c.y + b.y / placed.length, z: c.z + b.z / placed.length }), { x: 0, y: 0, z: 0 });
    const mid = seen(time, centre, cue.at + time);
    assertInFrame(mid, `the flock's middle at ${time} s`);
    const px = shown.map((s) => (spans[placed[views.indexOf(s)].kind] * s.focal) / s.depth);
    t.diagnostic(`flock at ${time} s (${cameraAt(CLOCK, cue.at + time)}): middle at (${mid.x.toFixed(0)}, ${mid.y.toFixed(0)}), ${shown.length}/${placed.length} birds in frame, span ${Math.min(...px).toFixed(1)}–${Math.max(...px).toFixed(1)} px`);
  }
});

test('the mutiny part: the mutineers and Columbus are in frame when the prompt shows', (t) => {
  const cue = cueOf('gather');
  const at = CLOCK.parts.find((p) => p.id === STORY.prompt?.part).start + /** @type {number} */ (STORY.prompt?.at);
  const level = PLAN.levels.find((l) => l.name === cue.level) ?? PLAN.levels[0];
  const z = zAt(PLAN.form, (level.from + level.to) / 2);
  for (let i = 0; i < cue.count; i++) {
    const a = (2 * Math.PI * i) / cue.count;
    t.diagnostic(checkFigure({ x: GATHER_RADIUS * Math.sin(a), z: z + GATHER_RADIUS * Math.cos(a) }, level.name, cue.figure, at, `mutineer ${i + 1}`));
  }
  const post = /** @type {any} */ (PLAN.posts.find((p) => p.id === /** @type {any} */ (FIGURES.columbus).settings.post));
  t.diagnostic(checkFigure(post, post.level, 'columbus', at, 'Columbus'));
});

test('the artefacts part: the artefacts float through the foreground', (t) => {
  const cue = cueOf('drift');
  const point = cueOf('point');
  cue.ids.forEach((/** @type {string} */ id, /** @type {number} */ i) => {
    const spot = DRIFT_SPOTS[i % DRIFT_SPOTS.length];
    const place = pointNear(leadAt(0), spot.ahead, spot.starboard);
    const length = /** @type {any} */ (SEA_PROPS[id]).size.length;
    for (const since of [0, 2, point.at - cue.at]) {
      const s = seen(since, { ...place, y: 0 }, cue.at + since);
      assertInFrame(s, `${id} at ${cue.at + since} s`);
      const px = (length * s.focal) / s.depth;
      assert.ok(px >= 38, `${id} is only ${px.toFixed(1)} px long`);
      t.diagnostic(`${id} at ${cue.at + since} s (${cameraAt(CLOCK, cue.at + since)}): (${s.x.toFixed(0)}, ${s.y.toFixed(0)}), length ${px.toFixed(1)} px`);
    }
  });
});

test('the artefacts part: the spotters stand in frame when they point', (t) => {
  const cue = cueOf('point');
  const side = cue.side === 'port' ? -1 : 1;
  const posts = PLAN.posts.filter((p) => p.kind === cue.post && p.level === cue.level && p.x * side > 0).sort((a, b) => a.z - b.z);
  posts.slice(0, cue.count).forEach((post, i) => t.diagnostic(checkFigure(post, post.level, cue.figure, cue.at, `spotter ${i + 1} (${cameraAt(CLOCK, cue.at)})`)));
});
