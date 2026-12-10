// @ts-check
/**
 * Wiring only: build the modules and start the frame loop.
 * Until chapters exist (M6) the page shows the sea with the M1 test box. URL parameters pick a
 * setting and a shot, e.g. ?setting=trade-night&shot=medium.
 */
import { SETTINGS } from '../assets/settings.js';
import { SHOT_KINDS, computeShotPose, readShot } from './core/shot-pose.js';
import { applySetting, createEnvironment, updateEnvironment } from './render/environment.js';
import { startFrameLoop } from './render/frame-loop.js';
import { createPerfOverlay, togglePerfOverlay } from './render/perf-overlay.js';
import { applyShotPose } from './render/shots.js';
import { createStage, readViewport, renderStage, resizeStage } from './render/stage.js';
import { createFloatingBox, rideWaves } from './render/test-box.js';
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
 * Reads ?setting= and ?shot=, falling back to the trade-wind day in a wide shot.
 * @returns {{ setting: string, shot: string }}
 */
function readViewChoice() {
  const params = new URLSearchParams(location.search);
  const setting = params.get('setting') ?? '';
  const shot = params.get('shot') ?? '';
  return {
    setting: Object.hasOwn(SETTINGS, setting) ? setting : 'trade-day',
    shot: Object.hasOwn(SHOT_KINDS, shot) ? shot : 'wide',
  };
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
  const box = createFloatingBox({ x: 0, z: 0, headingDeg: 270 });
  stage.scene.add(box.object);
  const shot = readShot([choice.shot, 'test-box', { bearingDeg: 120, drift: 0.4 }]);
  startFrameLoop(stage, overlay, (t, dt) => {
    rideWaves(box, env.ocean.waves, t, dt);
    applyShotPose(stage.camera, computeShotPose(shot, { ...box.place, y: 0 }, t));
    updateEnvironment(env, stage.camera, readViewport(stage), t);
    renderStage(stage);
  });
}

startDiorama();
