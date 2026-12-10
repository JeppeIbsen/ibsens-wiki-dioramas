// @ts-check
/**
 * Wiring only: build the modules and start the frame loop.
 * Until chapters exist (M6) the page shows the fleet of the crossing under sail, crews at work, a
 * flock passing over now and then, artefacts afloat and, at night, the light ahead (src/demo.js).
 * URL parameters pick a setting and hold one shot, e.g. ?setting=trade-night&shot=medium&ship=pinta.
 */
import { SETTINGS } from '../assets/settings.js';
import { BIRDS, FIGURES, SEA_PROPS, SHIPS } from '../content/columbus/cast.js';
import { SHOT_KINDS, computeShotPose, readShot } from './core/shot-pose.js';
import {
  ARTEFACT_SPOTS, DEMO_COURSE, DEMO_FLEET, FLOCK_PASS, LIGHT_EVERY,
  demoGoalHeading, demoShotAt, flockPassRoute, loopAhead, pointNear, startCourse,
} from './demo.js';
import { CLOTH_TIME } from './render/compile.js';
import { boardCrew, drawCrew, stepCrew } from './render/crew.js';
import { createDrifter, drift } from './render/drift.js';
import { applySetting, createEnvironment, updateEnvironment } from './render/environment.js';
import { drawFlockActor, releaseFlock } from './render/flock.js';
import { createGlowView, showGlow } from './render/glow.js';
import { startFrameLoop } from './render/frame-loop.js';
import { createPerfOverlay, togglePerfOverlay } from './render/perf-overlay.js';
import { createShipActor, fadeRopes, sailShip } from './render/ships.js';
import { applyShotPose } from './render/shots.js';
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

/** Builds everything and starts the diorama. */
function startDiorama() {
  const stage = createStage(findCanvas());
  const overlay = createPerfOverlay(document.body);
  resizeStage(stage);
  new ResizeObserver(() => resizeStage(stage)).observe(stage.renderer.domElement);
  bindHotkeys(window, { F3: () => togglePerfOverlay(overlay) });
  const choice = readViewChoice();
  const env = createEnvironment(stage.scene);
  applySetting(env, SETTINGS[choice.setting]);
  const fleet = launchFleet(stage.scene);
  const flock = releaseFlock(stage.scene, BIRDS.flock.settings, BIRDS, flockPassRoute(fleet[0].actor.course, 0), 1007);
  let flockPass = 0;
  const artefacts = floatArtefacts(stage.scene, fleet[0].actor.course);
  const light = createGlowView(/** @type {any} */ (SEA_PROPS.light.settings));
  stage.scene.add(light.points);
  const night = env.sunLight.intensity === 0;
  startFrameLoop(stage, overlay, (t, dt) => {
    CLOTH_TIME.value = t;
    const sea = { waves: env.ocean.waves, wind: env.wind, foam: env.foam };
    for (const { actor, phase, crew } of fleet) {
      sailShip(actor, sea, demoGoalHeading(t, phase), t, dt);
      stepCrew(crew, dt);
    }
    const { data, since } = choice.shot ? { data: choice.shot, since: t } : demoShotAt(t);
    const target = fleet.find((s) => s.actor.id === data[1])?.actor ?? fleet[0].actor;
    const place = { x: target.course.x, y: 0, z: target.course.z, headingDeg: DEMO_COURSE.headingDeg };
    applyShotPose(stage.camera, computeShotPose(readShot(data), place, since));
    for (const { actor, crew } of fleet) {
      fadeRopes(actor, stage.camera);
      drawCrew(crew, stage.camera);
    }
    if (Math.floor(t / FLOCK_PASS.every) !== flockPass) {
      flockPass = Math.floor(t / FLOCK_PASS.every);
      flock.route = flockPassRoute(fleet[0].actor.course, t);
    }
    drawFlockActor(flock, t, stage.camera);
    for (const a of artefacts) {
      a.d.place = { ...a.d.place, ...loopAhead(fleet[0].actor.course, a.d.place, a.spot) };
      drift(a.d, env.ocean.waves, env.wind, t, dt);
    }
    if (night) showGlow(light, fleet[0].actor.course, stage.camera, (t % LIGHT_EVERY) - 4);
    updateEnvironment(env, stage.camera, readViewport(stage), t);
    renderStage(stage);
  });
}

startDiorama();
