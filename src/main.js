// @ts-check
/**
 * Wiring only: build the modules and start the frame loop.
 */
import { DAY, NIGHT } from '../assets/skies.js';
import { TRADE } from '../assets/sea-states.js';
import { createFrameStats, formatFrameReport, recordFrame, summarizeFrames } from './core/frame-stats.js';
import { computeShotPose, readShot } from './core/shot-pose.js';
import { applySetting, createEnvironment, updateEnvironment } from './render/environment.js';
import { createPerfOverlay, showPerfReport, togglePerfOverlay } from './render/perf-overlay.js';
import { applyShotPose } from './render/shots.js';
import { createStage, readRenderCounts, readViewport, renderStage, resizeStage } from './render/stage.js';
import { bindHotkeys } from './ui/hotkeys.js';

/** How often the overlay text refreshes, so the numbers stay readable. */
const REPORT_EVERY_MS = 250;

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
 * Builds the sea and sky. ?light=night shows the night preset (until the sheet exists).
 * @param {import('./render/stage.js').Stage} stage
 */
function buildSea(stage) {
  const env = createEnvironment(stage.scene);
  const night = new URLSearchParams(location.search).get('light') === 'night';
  const time = { dayOfYear: 293, hour: night ? 22 : 15, latitudeDeg: 26 };
  applySetting(env, { light: night ? NIGHT : DAY, sea: TRADE, time });
  return env;
}

/**
 * Starts the frame loop: update, render, time the frame, refresh the overlay now and then.
 * @param {import('./render/stage.js').Stage} stage
 * @param {HTMLElement} overlay
 * @param {(t: number) => void} update called with seconds since start
 */
function startFrameLoop(stage, overlay, update) {
  let stats = createFrameStats();
  const start = performance.now();
  let lastFrame = start;
  let lastReport = start;
  stage.renderer.setAnimationLoop((now) => {
    const workStart = performance.now();
    update((now - start) / 1000);
    renderStage(stage);
    stats = recordFrame(stats, { intervalMs: now - lastFrame, workMs: performance.now() - workStart });
    lastFrame = now;
    if (now - lastReport < REPORT_EVERY_MS) return;
    lastReport = now;
    showPerfReport(overlay, formatFrameReport(summarizeFrames(stats), readRenderCounts(stage)));
  });
}

/** Builds everything and starts the diorama. */
function startDiorama() {
  const stage = createStage(findCanvas());
  const overlay = createPerfOverlay(document.body);
  resizeStage(stage);
  new ResizeObserver(() => resizeStage(stage)).observe(stage.renderer.domElement);
  bindHotkeys(window, { F3: () => togglePerfOverlay(overlay) });
  const env = buildSea(stage);
  const shot = readShot(['medium', 'origin', { bearingDeg: 130, drift: 1 }]);
  const target = { x: 0, y: 0, z: 0, headingDeg: 270 };
  startFrameLoop(stage, overlay, (t) => {
    applyShotPose(stage.camera, computeShotPose(shot, target, t));
    updateEnvironment(env, stage.camera, readViewport(stage), t);
  });
}

startDiorama();
