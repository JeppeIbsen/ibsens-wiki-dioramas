// @ts-check
/**
 * Wiring only: build the world and play the story "Signs of land" (plan §9.1), cutting between its
 * named views (provisional until R2). The story clock (core/story.js) says which cues are due; this file hands each to the
 * existing systems (the flock, deck life, the drifting artefacts) and draws the paper UI.
 * Space begins and holds the prompt, Enter replays, F3 shows the performance overlay.
 */
import { SETTINGS } from '../assets/settings.js';
import { standHeight } from '../assets/ships/deck-plan.js';
import { zAt } from '../assets/ships/hull-form.js';
import { BIRDS, FIGURES, SEA_PROPS, SHIPS } from '../content/columbus/cast.js';
import { CAMERAS, DRIFT_SPOTS, STORY } from '../content/columbus/stories/signs-of-land.js';
import { orderSailors, releaseSailors } from './core/deck-life.js';
import { toShipFrame } from './core/sailing.js';
import { computeShotPose, readShot } from './core/shot-pose.js';
import {
  advanceStory, cameraNow, createStoryClock, cuesDue, pressStoryKey, releaseStoryKey, replayStory, revealedCount, storyText,
} from './core/story.js';
import { DEMO_COURSE, FLOCK_PASS, flockPassRoute, pointNear, startCourse } from './demo.js';
import { CLOTH_TIME } from './render/compile.js';
import { boardCrew, drawCrew, headInWorld, stepCrew } from './render/crew.js';
import { createDrifter, drift } from './render/drift.js';
import { applySetting, createEnvironment, updateEnvironment } from './render/environment.js';
import { drawFlockActor, releaseFlock } from './render/flock.js';
import { startFrameLoop } from './render/frame-loop.js';
import { createPaperUi, pressPlate, renderPaperUi, resetPlate, screenPoint, updatePaperUi, wobblePlate } from './render/paper-ui.js';
import { createPerfOverlay, togglePerfOverlay } from './render/perf-overlay.js';
import { createShipActor, fadeRopes, sailShip } from './render/ships.js';
import { applyShotPose } from './render/shots.js';
import { createStage, readViewport, renderStage, resizeStage } from './render/stage.js';
import { bindHotkeys, bindOtherKeys } from './ui/hotkeys.js';

/** Day, as the text says nothing of night; the trade wind of the crossing (Not stated). */
const SETTING = 'trade-day';
/** Metres: the ring the mutineers gather in (Not stated), and a pointing hand above the deck. */
const GATHER_RADIUS = 1.2;
const HAND_HEIGHT = 1.4;
const PROMPT = /** @type {import('./core/story.js').StoryPrompt} */ (STORY.prompt);

/** @typedef {import('./core/story.js').Cue} Cue */
/** @typedef {{ clock: import('./core/story.js').StoryClock, ui: import('./render/paper-ui.js').PaperUi }} Play */

/**
 * Radians to degrees.
 * @param {number} r
 */
function toDegrees(r) {
  return (r * 180) / Math.PI;
}

/**
 * Finds the stage canvas in index.html.
 * @returns {HTMLCanvasElement}
 */
function findCanvas() {
  const canvas = document.querySelector('#stage');
  if (!(canvas instanceof HTMLCanvasElement)) throw new Error('index.html needs <canvas id="stage">');
  return canvas;
}

/**
 * Builds the story's fleet, each ship with its crew, and adds it to the scene.
 * @param {import('three').Scene} scene
 */
function launchFleet(scene) {
  return STORY.fleet.map((slot, i) => {
    const actor = createShipActor(slot.id, SHIPS[slot.id], startCourse(slot));
    scene.add(actor.compiled.object, actor.wakeView.mesh);
    return { actor, crew: boardCrew(actor, FIGURES, 'crew', 1492 + i * 101) };
  });
}

/** @typedef {ReturnType<typeof launchFleet>[number]} FleetShip */
/** @typedef {{ ship: FleetShip, ids: string[], posts: import('../assets/ships/deck-plan.js').Post[] }} Group */

/**
 * Builds the artefacts, hidden until their cue.
 * @param {import('three').Scene} scene
 */
function floatArtefacts(scene) {
  const ids = Object.keys(SEA_PROPS).filter((id) => SEA_PROPS[id].type === 'artefact');
  return ids.map((id, i) => {
    const d = createDrifter(id, /** @type {any} */ (SEA_PROPS[id]), { x: 0, z: 0, headingDeg: i * 67 });
    d.compiled.object.visible = false;
    scene.add(d.compiled.object);
    return d;
  });
}

/**
 * The flock's route for a pass starting at t: its band's middle crosses just ahead of a ship halfway through.
 * @param {{ x: number, z: number }} ship
 * @param {number} t
 * @param {number} seconds
 */
function passRoute(ship, t, seconds) {
  return { ...flockPassRoute(ship, 0, { ...FLOCK_PASS, every: seconds }), start: t };
}

/**
 * Builds the world: the setting, the fleet with its crews, the flock and the artefacts.
 * @param {import('three').Scene} scene
 */
function buildWorld(scene) {
  const env = createEnvironment(scene);
  applySetting(env, SETTINGS[SETTING]);
  const fleet = launchFleet(scene);
  const lead = fleet[0];
  /** @type {Map<string, Group>} */
  const groups = new Map();
  return {
    env, fleet, lead, groups, artefacts: floatArtefacts(scene),
    flock: releaseFlock(scene, BIRDS.flock.settings, BIRDS, passRoute(lead.actor.course, 0, 7), 1007),
  };
}

/** @typedef {ReturnType<typeof buildWorld>} World */

/**
 * A ship of the fleet by cast id (the lead if there is none).
 * @param {World} w
 * @param {string} id
 */
function shipById(w, id) {
  return w.fleet.find((s) => s.actor.id === id) ?? w.lead;
}

/**
 * The sailors a cue may take: drawn by its figure, on its deck, under no order.
 * @param {FleetShip} ship
 * @param {Cue | Record<string, any>} cue
 */
function freeSailors(ship, cue) {
  return ship.crew.life.sailors.filter((s) => s.figure === cue.figure && s.level === cue.level && !s.ordered);
}

/**
 * Takes the sailor nearest a point out of a list.
 * @param {import('./core/deck-life.js').Sailor[]} sailors
 * @param {number} x
 * @param {number} z
 */
function takeNearest(sailors, x, z) {
  const away = (/** @type {{ x: number, z: number }} */ s) => Math.hypot(s.x - x, s.z - z);
  const best = sailors.reduce((b, s, i) => (away(s) < away(sailors[b]) ? i : b), 0);
  return sailors.splice(best, 1)[0];
}

/**
 * The middle of a deck level, in the ship frame.
 * @param {import('../assets/ships/deck-plan.js').DeckPlan} plan
 * @param {string} levelName
 */
function amidships(plan, levelName) {
  const level = plan.levels.find((l) => l.name === levelName) ?? plan.levels[0];
  return { x: 0, z: zAt(plan.form, (level.from + level.to) / 2) };
}

/**
 * Gathers a group of sailors in a ring amidships, facing in, until released.
 * @param {World} w
 * @param {Cue} cue
 */
function gatherGroup(w, cue) {
  const ship = shipById(w, cue.ship);
  const centre = amidships(ship.crew.life.plan, cue.level);
  const free = freeSailors(ship, cue);
  const ids = Array.from({ length: Math.min(cue.count, free.length) }, () => takeNearest(free, centre.x, centre.z).id);
  orderSailors(ship.crew.life, ids, (s, i) => {
    const a = (2 * Math.PI * i) / ids.length;
    const [ox, oz] = [GATHER_RADIUS * Math.sin(a), GATHER_RADIUS * Math.cos(a)];
    return { x: centre.x + ox, z: centre.z + oz, pose: cue.pose, faceDeg: toDegrees(Math.atan2(-ox, oz)) };
  });
  w.groups.set(cue.group, { ship, ids, posts: [] });
}

/**
 * Releases a group's sailors back to work.
 * @param {World} w
 * @param {string} name
 */
function releaseGroup(w, name) {
  const group = w.groups.get(name);
  if (group) releaseSailors(group.ship.crew.life, group.ids);
}

/**
 * Floats the artefacts into view ahead of a ship's bow, on one side, so the ship sails past them.
 * @param {World} w
 * @param {Cue} cue
 */
function driftArtefacts(w, cue) {
  const ship = shipById(w, cue.past);
  const bow = ship.crew.life.plan.posts.find((p) => p.kind === cue.where);
  const sign = cue.side === 'port' ? -1 : 1;
  cue.ids.forEach((/** @type {string} */ id, /** @type {number} */ i) => {
    const d = w.artefacts.find((a) => a.id === id);
    if (!d) return;
    const spot = DRIFT_SPOTS[i % DRIFT_SPOTS.length];
    d.place = { ...d.place, ...pointNear(ship.actor.course, -(bow?.z ?? 0) + spot.ahead, sign * spot.out) };
    d.compiled.object.visible = true;
  });
}

/**
 * Hands one due cue to the system that plays it.
 * @param {World} w
 * @param {Cue} cue
 * @param {number} t world seconds
 */
function runCue(w, cue, t) {
  if (cue.do === 'flock') {
    w.flock.route = passRoute(shipById(w, cue.over).actor.course, t, cue.seconds);
    w.flock.scatters = [];
  } else if (cue.do === 'gather') gatherGroup(w, cue);
  else if (cue.do === 'release') releaseGroup(w, cue.group);
  else if (cue.do === 'drift') driftArtefacts(w, cue);
  else if (cue.do === 'point') {
    chooseSpotters(w, cue);
    pointAtArtefacts(w, cue);
  }
}

/**
 * The posts a payoff sends its sailors to: of its kind, on its deck and side, nearest the bow first.
 * @param {import('../assets/ships/deck-plan.js').DeckPlan} plan
 * @param {Record<string, any>} payoff
 */
function payoffPosts(plan, payoff) {
  const side = payoff.side === 'port' ? -1 : 1;
  return plan.posts
    .filter((p) => p.kind === payoff.post && p.level === payoff.level && p.x * side > 0)
    .sort((a, b) => a.z - b.z)
    .slice(0, payoff.count);
}

/**
 * Picks the payoff's sailors (the one nearest each post) before the key, so the plate can float beside the first.
 * @param {World} w
 * @param {Record<string, any>} payoff
 */
function chooseSpotters(w, payoff) {
  const ship = shipById(w, payoff.ship);
  const free = freeSailors(ship, payoff);
  const posts = payoffPosts(ship.crew.life.plan, payoff).slice(0, free.length);
  w.groups.set(payoff.group, { ship, ids: posts.map((p) => takeNearest(free, p.x, p.z).id), posts });
}

/**
 * Where the visible artefacts are on average, in the world; null if none shows.
 * @param {World} w
 */
function artefactsCentre(w) {
  const shown = w.artefacts.filter((d) => d.compiled.object.visible);
  if (shown.length === 0) return null;
  const sum = shown.reduce((s, d) => ({ x: s.x + d.place.x, z: s.z + d.place.z }), { x: 0, z: 0 });
  return { x: sum.x / shown.length, z: sum.z / shown.length };
}

/**
 * The payoff: the chosen sailors go to the rail and point down toward the artefacts.
 * @param {World} w
 * @param {Record<string, any>} payoff
 */
function pointAtArtefacts(w, payoff) {
  const group = w.groups.get(payoff.group);
  if (!group) return;
  const { actor, crew } = group.ship;
  const target = artefactsCentre(w) ?? pointNear(actor.course, 30, -10);
  const local = toShipFrame({ x: target.x - actor.course.x, z: target.z - actor.course.z }, actor.course.headingDeg);
  orderSailors(crew.life, group.ids, (s, i) => {
    const post = group.posts[i];
    const [dx, dz] = [local.x - post.x, local.z - post.z];
    const drop = standHeight(crew.life.plan, post.level, post.z) + HAND_HEIGHT;
    return { x: post.x, z: post.z, pose: payoff.pose, faceDeg: toDegrees(Math.atan2(dx, -dz)), aimDeg: -toDegrees(Math.atan2(drop, Math.hypot(dx, dz))) };
  });
}

/**
 * Moves the world on one frame: ships and crews, and the artefacts, held beside the bow while the story waits.
 * @param {World} w
 * @param {number} t
 * @param {number} dt
 * @param {boolean} hold
 */
function stepWorld(w, t, dt, hold) {
  const sea = { waves: w.env.ocean.waves, wind: w.env.wind, foam: w.env.foam };
  const [x0, z0] = [w.lead.actor.course.x, w.lead.actor.course.z];
  for (const ship of w.fleet) {
    sailShip(ship.actor, sea, DEMO_COURSE.headingDeg, t, dt);
    stepCrew(ship.crew, dt);
  }
  const carry = hold ? { x: w.lead.actor.course.x - x0, z: w.lead.actor.course.z - z0 } : { x: 0, z: 0 };
  for (const d of w.artefacts.filter((a) => a.compiled.object.visible)) {
    d.place = { ...d.place, x: d.place.x + carry.x, z: d.place.z + carry.z };
    drift(d, w.env.ocean.waves, w.env.wind, t, dt);
  }
}

/**
 * Poses the camera at a named view and hands everything camera-facing to the GPU.
 * @param {import('./render/stage.js').Stage} stage
 * @param {World} w
 * @param {number} t
 * @param {string} view a key of CAMERAS
 */
function drawWorld(stage, w, t, view) {
  const shot = readShot(CAMERAS[view]);
  const target = shipById(w, shot.target).actor;
  const place = { x: target.course.x, y: 0, z: target.course.z, headingDeg: DEMO_COURSE.headingDeg };
  applyShotPose(stage.camera, computeShotPose(shot, place, t));
  for (const { actor, crew } of w.fleet) {
    fadeRopes(actor, stage.camera);
    drawCrew(crew, stage.camera);
  }
  drawFlockActor(w.flock, t, stage.camera);
  updateEnvironment(w.env, stage.camera, readViewport(stage), t);
}

/**
 * Where the prompt's actor's head shows on screen, or null if they are not aboard.
 * @param {import('./render/stage.js').Stage} stage
 * @param {World} w
 * @param {{ width: number, height: number }} size
 */
function plateAnchor(stage, w, size) {
  const ship = shipById(w, PROMPT.actor.ship);
  const head = headInWorld(ship.crew, ship.actor, PROMPT.actor.id);
  return head ? screenPoint(stage.camera, head, size) : null;
}

/**
 * Lays out and draws the caption and the plate for this frame.
 * @param {import('./render/stage.js').Stage} stage
 * @param {World} w
 * @param {Play} play
 * @param {number} dt
 */
function drawStoryUi(stage, w, play, dt) {
  const canvas = stage.renderer.domElement;
  const size = { width: canvas.clientWidth, height: canvas.clientHeight };
  const shown = play.clock.phase === 'intro' ? 0 : revealedCount(play.ui.caption.lines.length, play.clock.t, play.clock.length);
  updatePaperUi(play.ui, size, shown, plateAnchor(stage, w, size), play.clock.phase === 'prompt', dt);
}

/**
 * Takes the key down: begins the story from the intro, or holds the prompt and presses the plate in.
 * @param {Play} play
 */
function takeKey(play) {
  const waiting = play.clock.phase === 'prompt';
  if (pressStoryKey(play.clock) && waiting) pressPlate(play.ui);
}

/**
 * Replays the story: rewinds the clock, releases every order, hides the artefacts, resets the plate.
 * @param {World} w
 * @param {Play} play
 */
function replay(w, play) {
  replayStory(play.clock);
  for (const name of w.groups.keys()) releaseGroup(w, name);
  w.groups.clear();
  for (const d of w.artefacts) d.compiled.object.visible = false;
  w.flock.scatters = [];
  resetPlate(play.ui);
}

/**
 * One frame: the story clock and its cues, the world, the camera, then the scene and the paper UI.
 * @param {import('./render/stage.js').Stage} stage
 * @param {World} w
 * @param {Play} play
 * @param {number} t
 * @param {number} dt
 */
function playFrame(stage, w, play, t, dt) {
  CLOTH_TIME.value = t;
  const before = play.clock.phase;
  const span = advanceStory(play.clock, dt);
  for (const cue of cuesDue(play.clock.cues, span.from, span.to)) runCue(w, cue, t);
  // Provisional until R2 drives the return by progress: all mutineers go back once the hold is done.
  if (before === 'prompt' && play.clock.phase === 'play' && PROMPT.drives) releaseGroup(w, PROMPT.drives.group);
  const waiting = play.clock.phase === 'prompt';
  stepWorld(w, t, dt, waiting);
  drawWorld(stage, w, t, cameraNow(play.clock));
  drawStoryUi(stage, w, play, dt);
  renderStage(stage);
  renderPaperUi(stage.renderer, play.ui);
}

/** Builds everything and plays the story. */
function startDiorama() {
  const stage = createStage(findCanvas());
  const overlay = createPerfOverlay(document.body);
  resizeStage(stage);
  new ResizeObserver(() => resizeStage(stage)).observe(stage.renderer.domElement);
  const world = buildWorld(stage.scene);
  /** @type {Play} */
  const play = { clock: createStoryClock(STORY), ui: createPaperUi({ text: storyText(STORY), date: STORY.date, section: STORY.section, prompt: PROMPT }) };
  const keys = { F3: () => togglePerfOverlay(overlay), [PROMPT.key]: () => takeKey(play), Enter: () => replay(world, play) };
  bindHotkeys(window, keys);
  window.addEventListener('keyup', (event) => event.code === PROMPT.key && releaseStoryKey(play.clock));
  bindOtherKeys(window, keys, () => play.clock.phase === 'prompt' && wobblePlate(play.ui));
  startFrameLoop(stage, overlay, (t, dt) => playFrame(stage, world, play, t, dt));
}

startDiorama();
