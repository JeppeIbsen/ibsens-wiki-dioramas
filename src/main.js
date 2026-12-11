// @ts-check
/**
 * Wiring only: build the world and play the story "Signs of land" (plan §9.1), cutting between
 * Jeppe's favourite views. The story clock (core/story.js) says which cues are due and which view
 * shows; this file hands each cue to the existing systems (the flock, deck life, the drifting
 * artefacts), drives the mutineers by the hold's progress, and draws the paper UI.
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
  advanceStory, cameraNow, captionNow, createStoryClock, cuesDue, highlightRanges, pressStoryKey, releaseStoryKey, replayStory,
} from './core/story.js';
import { DEMO_COURSE, FLOCK_PASS, flockPassRoute, pointNear, startCourse } from './demo.js';
import { CLOTH_TIME } from './render/compile.js';
import { createArticlePanel, loadArticle, markArticle, updateArticlePanel } from './render/article-panel.js';
import { boardCrew, drawCrew, headInWorld, stepCrew } from './render/crew.js';
import { createDrifter, drift } from './render/drift.js';
import { applySetting, createEnvironment, updateEnvironment } from './render/environment.js';
import { drawFlockActor, releaseFlock } from './render/flock.js';
import { startFrameLoop } from './render/frame-loop.js';
import {
  createPaperUi, pressPlate, releasePlate, renderPaperUi, resetPlate, screenPoint, updatePaperUi, wobblePlate,
} from './render/paper-ui.js';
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
/** Degrees above the horizon the mutineers point, back toward home (Not stated). */
const POINT_HOME_DEG = 10;
/** The tag on the last card: the key that replays. */
const REPLAY = { key: 'Enter', verb: 'Replay' };
/** The article the panel shows, relative to the page (so it works on GitHub Pages too). */
const ARTICLE_URL = 'content/columbus/source/main.txt';
const PROMPT = /** @type {import('./core/story.js').StoryPrompt} */ (STORY.prompt);

/** @typedef {import('./core/story.js').Cue} Cue */
/** @typedef {import('./core/story.js').StoryClock} StoryClock */
/** @typedef {{ clock: StoryClock, ui: import('./render/paper-ui.js').PaperUi, panel: import('./render/article-panel.js').ArticlePanel }} Play */
/** @typedef {{ x: number, z: number, pose: string, faceDeg: number, aimDeg?: number }} Spot */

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
/**
 * Sailors under one order. A drive's group also keeps each one's spot and how many are back at work.
 * @typedef {{ ship: FleetShip, ids: string[], posts: import('../assets/ships/deck-plan.js').Post[], spots?: Spot[], back?: number }} Group
 */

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
 * The flock's route for a pass starting at t: its band's middle crosses a ship's bow, some metres ahead, halfway through.
 * @param {{ x: number, z: number }} ship
 * @param {number} t
 * @param {number} seconds
 * @param {number} [ahead] metres
 */
function passRoute(ship, t, seconds, ahead = FLOCK_PASS.ahead) {
  return { ...flockPassRoute(ship, 0, { ...FLOCK_PASS, every: seconds, ahead }), start: t };
}

/**
 * Builds the world: the setting, the fleet with its crews, and the flock and artefacts, both hidden.
 * @param {import('three').Scene} scene
 */
function buildWorld(scene) {
  const env = createEnvironment(scene);
  applySetting(env, SETTINGS[SETTING]);
  const fleet = launchFleet(scene);
  const lead = fleet[0];
  const flock = releaseFlock(scene, BIRDS.flock.settings, BIRDS, passRoute(lead.actor.course, 0, 7), 1007);
  flock.view.mesh.visible = false;
  /** @type {Map<string, Group>} */
  const groups = new Map();
  return { env, fleet, lead, groups, flock, artefacts: floatArtefacts(scene) };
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
 * Takes the item (a sailor or a post) nearest a point out of a list.
 * @template {{ x: number, z: number }} T
 * @param {T[]} items
 * @param {number} x
 * @param {number} z
 * @returns {T}
 */
function takeNearest(items, x, z) {
  const away = (/** @type {T} */ s) => Math.hypot(s.x - x, s.z - z);
  const best = items.reduce((b, s, i) => (away(s) < away(items[b]) ? i : b), 0);
  return items.splice(best, 1)[0];
}

/**
 * Sends every ship's crew to the rails of their deck to stand and look out, until the story begins.
 * @param {World} w
 */
function idleAtRails(w) {
  for (const ship of w.fleet) {
    const { life } = ship.crew;
    const rails = life.plan.posts.filter((p) => p.kind === 'rail');
    /** @type {{ id: string, post: import('../assets/ships/deck-plan.js').Post }[]} */
    const picks = [];
    for (const s of life.sailors.filter((x) => !x.ordered)) {
      const mine = rails.filter((p) => p.level === s.level);
      if (mine.length === 0) continue;
      const post = takeNearest(mine, s.x, s.z);
      rails.splice(rails.indexOf(post), 1);
      picks.push({ id: s.id, post });
    }
    orderSailors(life, picks.map((p) => p.id), (s, i) => ({ x: picks[i].post.x, z: picks[i].post.z, pose: 'look', faceDeg: picks[i].post.faceDeg }));
    w.groups.set(`idle:${ship.actor.id}`, { ship, ids: picks.map((p) => p.id), posts: picks.map((p) => p.post) });
  }
}

/**
 * Sends the idle crews back to work.
 * @param {World} w
 */
function endIdle(w) {
  for (const name of [...w.groups.keys()].filter((n) => n.startsWith('idle:'))) {
    releaseGroup(w, name);
    w.groups.delete(name);
  }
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
 * Gathers a group of sailors in a ring amidships, all pointing toward a bearing, until the drive sends them back.
 * @param {World} w
 * @param {Cue} cue
 */
function gatherGroup(w, cue) {
  const ship = shipById(w, cue.ship);
  const centre = amidships(ship.crew.life.plan, cue.level);
  const free = freeSailors(ship, cue);
  const ids = Array.from({ length: Math.min(cue.count, free.length) }, () => takeNearest(free, centre.x, centre.z).id);
  const faceDeg = cue.toward - DEMO_COURSE.headingDeg;
  const spots = ids.map((_, i) => {
    const a = (2 * Math.PI * i) / ids.length;
    return { x: centre.x + GATHER_RADIUS * Math.sin(a), z: centre.z + GATHER_RADIUS * Math.cos(a), pose: cue.pose, faceDeg, aimDeg: POINT_HOME_DEG };
  });
  orderSailors(ship.crew.life, ids, (s, i) => spots[i]);
  w.groups.set(cue.group, { ship, ids, posts: [], spots, back: 0 });
}

/**
 * Sends the prompt's group back to work one by one as the hold's progress rises, and out again as it sinks.
 * @param {World} w
 * @param {number} progress 0-1
 */
function driveGroup(w, progress) {
  const group = PROMPT.drives ? w.groups.get(PROMPT.drives.group) : undefined;
  if (!group?.spots || group.back === undefined) return;
  const back = Math.floor(progress * group.ids.length + 1e-6);
  if (back === group.back) return;
  const [lo, hi] = [Math.min(back, group.back), Math.max(back, group.back)];
  const ids = group.ids.slice(lo, hi);
  const spots = group.spots;
  if (back > group.back) releaseSailors(group.ship.crew.life, ids);
  else orderSailors(group.ship.crew.life, ids, (s, i) => spots[lo + i]);
  group.back = back;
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
 * Floats the artefacts into view at their spots beside a ship, so she sails past them.
 * @param {World} w
 * @param {Cue} cue
 */
function driftArtefacts(w, cue) {
  const ship = shipById(w, cue.past);
  cue.ids.forEach((/** @type {string} */ id, /** @type {number} */ i) => {
    const d = w.artefacts.find((a) => a.id === id);
    if (!d) return;
    const spot = DRIFT_SPOTS[i % DRIFT_SPOTS.length];
    d.place = { ...d.place, ...pointNear(ship.actor.course, spot.ahead, spot.starboard) };
    d.compiled.object.visible = true;
  });
}

/**
 * Releases the flock over a ship: it shows from now on.
 * @param {World} w
 * @param {Cue} cue
 * @param {number} t world seconds
 */
function releaseBirds(w, cue, t) {
  w.flock.route = passRoute(shipById(w, cue.over).actor.course, t, cue.seconds, cue.ahead);
  w.flock.scatters = [];
  w.flock.view.mesh.visible = true;
}

/**
 * Hands one due cue to the system that plays it.
 * @param {World} w
 * @param {Cue} cue
 * @param {number} t world seconds
 */
function runCue(w, cue, t) {
  if (cue.do === 'flock') releaseBirds(w, cue, t);
  else if (cue.do === 'gather') gatherGroup(w, cue);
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
 * Picks the payoff's sailors: the one nearest each post.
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
 * Moves the world on one frame: ships and crews, and the artefacts, held beside the lead while the story waits.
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
  if (w.flock.view.mesh.visible) drawFlockActor(w.flock, t, stage.camera);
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
 * The caption cards: the intro card with its key, one per part with words, and the last again with the replay key.
 * @returns {import('./render/paper-ui.js').Card[]}
 */
function storyCards() {
  const { intro } = STORY;
  const parts = STORY.parts.filter((p) => p.text.length > 0).map((p) => ({ id: p.id, date: STORY.date, section: STORY.section, text: p.text, tag: null }));
  const last = parts[parts.length - 1];
  return [
    { id: 'intro', date: intro.date, section: intro.section, text: intro.text, tag: { key: intro.key, verb: intro.verb } },
    ...parts,
    { ...last, id: 'end', tag: REPLAY },
  ];
}

/**
 * The card on screen now and how many of its words show (the caption's reveal, core/story.js captionNow).
 * @param {StoryClock} clock
 */
function cardNow(clock) {
  const caption = captionNow(clock);
  if (clock.phase === 'intro') return { card: 'intro', shown: caption.shown };
  if (clock.phase === 'end') return { card: 'end', shown: caption.words };
  const part = clock.parts.find((p) => p.text === caption.text);
  return { card: part?.id ?? 'intro', shown: caption.shown };
}

/**
 * Lays out and draws the caption card, the plate and the article panel for this frame.
 * @param {import('./render/stage.js').Stage} stage
 * @param {World} w
 * @param {Play} play
 * @param {number} dt
 */
function drawStoryUi(stage, w, play, dt) {
  const canvas = stage.renderer.domElement;
  const size = { width: canvas.clientWidth, height: canvas.clientHeight };
  const { clock } = play;
  const view = { ...cardNow(clock), plateAt: plateAnchor(stage, w, size), progress: clock.progress, waiting: clock.phase === 'prompt' };
  updatePaperUi(play.ui, size, view, dt);
  markArticle(play.panel, `${play.ui.shown.card}:${play.ui.shown.words}`, (article) => highlightRanges(article, clock));
  updateArticlePanel(play.panel, size, dt);
}

/**
 * Takes the key down: begins the story from the intro (the crews leave the rails), or holds the prompt.
 * @param {World} w
 * @param {Play} play
 */
function takeKey(w, play) {
  const { phase } = play.clock;
  if (!pressStoryKey(play.clock)) return;
  if (phase === 'intro') endIdle(w);
  if (phase === 'prompt') pressPlate(play.ui);
}

/**
 * Lets the key go: the hold's progress starts to sink.
 * @param {Play} play
 */
function dropKey(play) {
  releaseStoryKey(play.clock);
  releasePlate(play.ui);
}

/**
 * Replays the story: rewinds the clock, releases every order, hides the birds and artefacts, idles the crews.
 * @param {World} w
 * @param {Play} play
 */
function replay(w, play) {
  replayStory(play.clock);
  for (const name of w.groups.keys()) releaseGroup(w, name);
  w.groups.clear();
  for (const d of w.artefacts) d.compiled.object.visible = false;
  w.flock.view.mesh.visible = false;
  w.flock.scatters = [];
  resetPlate(play.ui);
  idleAtRails(w);
}

/**
 * One frame: the story clock and its cues, the hold's drive, the world, the camera, then the scene and the paper UI.
 * @param {import('./render/stage.js').Stage} stage
 * @param {World} w
 * @param {Play} play
 * @param {number} t
 * @param {number} dt
 */
function playFrame(stage, w, play, t, dt) {
  CLOTH_TIME.value = t;
  const span = advanceStory(play.clock, dt);
  for (const cue of cuesDue(play.clock.cues, span.from, span.to)) runCue(w, cue, t);
  driveGroup(w, play.clock.progress);
  stepWorld(w, t, dt, play.clock.phase === 'prompt');
  drawWorld(stage, w, t, cameraNow(play.clock));
  drawStoryUi(stage, w, play, dt);
  renderStage(stage);
  renderPaperUi(stage.renderer, play.ui);
}

/**
 * Adds the article panel to the overlay and loads the excerpt: from the intro's sentence through the last part's.
 * @param {Play} play
 */
function showArticle(play) {
  play.ui.scene.add(play.panel.group);
  const last = STORY.parts.filter((p) => p.text.length > 0).at(-1)?.text ?? STORY.intro.text;
  loadArticle(play.panel, ARTICLE_URL, STORY.intro.text, last).catch((error) => console.error(error));
}

/** Builds everything and plays the story. */
function startDiorama() {
  const stage = createStage(findCanvas());
  const overlay = createPerfOverlay(document.body);
  resizeStage(stage);
  new ResizeObserver(() => resizeStage(stage)).observe(stage.renderer.domElement);
  const world = buildWorld(stage.scene);
  idleAtRails(world);
  /** @type {Play} */
  const play = { clock: createStoryClock(STORY), ui: createPaperUi({ cards: storyCards(), prompt: PROMPT }), panel: createArticlePanel() };
  showArticle(play);
  const keys = { F3: () => togglePerfOverlay(overlay), [PROMPT.key]: () => takeKey(world, play), Enter: () => replay(world, play) };
  bindHotkeys(window, keys);
  window.addEventListener('keyup', (event) => event.code === PROMPT.key && dropKey(play));
  bindOtherKeys(window, keys, () => play.clock.phase === 'prompt' && wobblePlate(play.ui));
  startFrameLoop(stage, overlay, (t, dt) => playFrame(stage, world, play, t, dt));
}

startDiorama();
