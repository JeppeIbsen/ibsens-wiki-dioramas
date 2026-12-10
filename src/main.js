// @ts-check
/**
 * Wiring only: build the modules and start the frame loop.
 * Until chapters exist (M6) the page shows the fleet of the crossing under sail, crews at work, a
 * flock passing over now and then, artefacts afloat, at night the light ahead, and once a round
 * a shout and a lombard shot from the Pinta (src/demo.js).
 * URL parameters pick a setting and hold one shot, e.g. ?setting=trade-night&shot=medium&ship=pinta.
 */
import { SETTINGS } from '../assets/settings.js';
import { BIRDS, FIGURES, SEA_PROPS, SHIPS } from '../content/columbus/cast.js';
import { orderToPost, releaseSailors } from './core/deck-life.js';
import { SHOT_KINDS, computeShotPose, readShot } from './core/shot-pose.js';
import {
  ARTEFACT_SPOTS, DEMO_COURSE, DEMO_FLEET, DEMO_SIGNAL, FLOCK_PASS, LIGHT_EVERY,
  demoCuesDue, demoGoalHeading, demoShotAt, flockPassRoute, loopAhead, pointNear, startCourse,
} from './demo.js';
import { CLOTH_TIME } from './render/compile.js';
import { boardCrew, drawCrew, stepCrew } from './render/crew.js';
import { createDrifter, drift } from './render/drift.js';
import { applySetting, createEnvironment, updateEnvironment } from './render/environment.js';
import { drawFlockActor, releaseFlock } from './render/flock.js';
import { createFxView, drawFx, lightFx, stepFx } from './render/fx.js';
import { createGlowView, showGlow } from './render/glow.js';
import { startFrameLoop } from './render/frame-loop.js';
import { createPerfOverlay, togglePerfOverlay } from './render/perf-overlay.js';
import { createShipActor, fadeRopes, sailShip } from './render/ships.js';
import { applyShotPose } from './render/shots.js';
import { gunFired, lombardShot, shoutMarks } from './render/signals.js';
import { createStage, readViewport, renderStage, resizeStage } from './render/stage.js';
import { bindHotkeys } from './ui/hotkeys.js';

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
 * Reads ?setting=, ?shot= and ?ship=. Without ?shot= the camera cycles through the demo shots.
 * @returns {{ setting: string, shot: import('./demo.js').ShotData | null }}
 */
function readViewChoice() {
  const params = new URLSearchParams(location.search);
  const setting = params.get('setting') ?? '';
  const kind = params.get('shot') ?? '';
  const ship = params.get('ship') ?? '';
  const target = DEMO_FLEET.some((s) => s.id === ship) ? ship : 'santa-maria';
  return {
    setting: Object.hasOwn(SETTINGS, setting) ? setting : 'trade-day',
    shot: Object.hasOwn(SHOT_KINDS, kind) ? [kind, target, { bearingDeg: 100, drift: 0.2 }] : null,
  };
}

/**
 * Builds the fleet and adds it to the scene.
 * @param {import('three').Scene} scene
 */
function launchFleet(scene) {
  return DEMO_FLEET.map((slot, i) => {
    const actor = createShipActor(slot.id, SHIPS[slot.id], startCourse(slot));
    scene.add(actor.compiled.object, actor.wakeView.mesh);
    return { actor, phase: slot.phase, crew: boardCrew(actor, FIGURES, 'crew', 1492 + i * 101) };
  });
}

/**
 * Sets the artefacts afloat near the Santa María's track.
 * @param {import('three').Scene} scene
 * @param {import('./core/sailing.js').Course} lead
 */
function floatArtefacts(scene, lead) {
  const ids = Object.keys(SEA_PROPS).filter((id) => SEA_PROPS[id].type === 'artefact');
  return ids.map((id, i) => {
    const spot = ARTEFACT_SPOTS[i % ARTEFACT_SPOTS.length];
    const d = createDrifter(id, /** @type {any} */ (SEA_PROPS[id]), { ...pointNear(lead, spot.ahead, spot.starboard), headingDeg: i * 67 });
    scene.add(d.compiled.object);
    return { d, spot };
  });
}

/**
 * Builds the world of the demo: setting, fleet, flock, artefacts, the light and the effects.
 * @param {import('three').Scene} scene
 * @param {string} setting
 */
function buildWorld(scene, setting) {
  const env = createEnvironment(scene);
  applySetting(env, SETTINGS[setting]);
  const fleet = launchFleet(scene);
  const lead = fleet[0];
  const signaller = fleet.find((s) => s.actor.id === DEMO_SIGNAL.ship) ?? lead;
  const light = createGlowView(/** @type {any} */ (SEA_PROPS.light.settings));
  scene.add(light.points);
  const night = env.sunLight.intensity === 0;
  const fx = createFxView(scene, 1492);
  lightFx(fx, night);
  return {
    env, fleet, lead, signaller, light, night, fx,
    flock: releaseFlock(scene, BIRDS.flock.settings, BIRDS, flockPassRoute(lead.actor.course, 0), 1007),
    flockPass: 0, artefacts: floatArtefacts(scene, lead.actor.course),
  };
}

/** @typedef {ReturnType<typeof buildWorld>} World */

/**
 * The demo's signal from the Pinta: Triana shouts, Pinzón fires the lombard, both go back to work.
 * @param {World} w
 * @param {import('./core/deck-life.js').DeckEvent[]} events the signalling crew's, this frame
 * @param {number} t
 * @param {number} dt
 */
function runSignal(w, events, t, dt) {
  const { actor, crew } = w.signaller;
  const { shouter, gunner } = DEMO_SIGNAL;
  for (const cue of demoCuesDue(t, dt)) {
    if (cue === 'shout') {
      orderToPost(crew.life, shouter, 'bow', 'point');
      shoutMarks(w.fx, crew, actor, shouter);
    }
    if (cue === 'fire') orderToPost(crew.life, gunner, 'lombard', 'fire', 'linstock');
    if (cue === 'release') releaseSailors(crew.life, [shouter, gunner]);
  }
  if (gunFired(events, gunner)) lombardShot(w.fx, actor, w.flock, t);
}

/**
 * Moves the world on one frame: ships, crews, the signal, flock, artefacts, effects.
 * @param {World} w
 * @param {number} t
 * @param {number} dt
 */
function stepWorld(w, t, dt) {
  const sea = { waves: w.env.ocean.waves, wind: w.env.wind, foam: w.env.foam };
  for (const ship of w.fleet) {
    sailShip(ship.actor, sea, demoGoalHeading(t, ship.phase), t, dt);
    const events = stepCrew(ship.crew, dt);
    if (ship === w.signaller) runSignal(w, events, t, dt);
  }
  if (Math.floor(t / FLOCK_PASS.every) !== w.flockPass) {
    w.flockPass = Math.floor(t / FLOCK_PASS.every);
    w.flock.route = flockPassRoute(w.lead.actor.course, t);
  }
  for (const a of w.artefacts) {
    a.d.place = { ...a.d.place, ...loopAhead(w.lead.actor.course, a.d.place, a.spot) };
    drift(a.d, w.env.ocean.waves, w.env.wind, t, dt);
  }
  stepFx(w.fx, w.env.wind, dt);
}

/**
 * Poses the camera and hands everything camera-facing to the GPU.
 * @param {import('./render/stage.js').Stage} stage
 * @param {World} w
 * @param {import('./demo.js').ShotData | null} held a shot from the URL, or null to cycle
 * @param {number} t
 */
function drawWorld(stage, w, held, t) {
  const { data, since } = held ? { data: held, since: t } : demoShotAt(t);
  const target = w.fleet.find((s) => s.actor.id === data[1])?.actor ?? w.lead.actor;
  const place = { x: target.course.x, y: 0, z: target.course.z, headingDeg: DEMO_COURSE.headingDeg };
  applyShotPose(stage.camera, computeShotPose(readShot(data), place, since));
  for (const { actor, crew } of w.fleet) {
    fadeRopes(actor, stage.camera);
    drawCrew(crew, stage.camera);
  }
  drawFlockActor(w.flock, t, stage.camera);
  if (w.night) showGlow(w.light, w.lead.actor.course, stage.camera, (t % LIGHT_EVERY) - 4);
  drawFx(w.fx);
  updateEnvironment(w.env, stage.camera, readViewport(stage), t);
}

/** Builds everything and starts the diorama. */
function startDiorama() {
  const stage = createStage(findCanvas());
  const overlay = createPerfOverlay(document.body);
  resizeStage(stage);
  new ResizeObserver(() => resizeStage(stage)).observe(stage.renderer.domElement);
  bindHotkeys(window, { F3: () => togglePerfOverlay(overlay) });
  const choice = readViewChoice();
  const world = buildWorld(stage.scene, choice.setting);
  startFrameLoop(stage, overlay, (t, dt) => {
    CLOTH_TIME.value = t;
    stepWorld(world, t, dt);
    drawWorld(stage, world, choice.shot, t);
    renderStage(stage);
  });
}

startDiorama();
