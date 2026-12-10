// @ts-check
/**
 * Wiring only: build the modules and start the frame loop.
 */
import { DAY } from '../assets/skies.js';
import { TRADE } from '../assets/sea-states.js';
import { directionFromBearing, towardFrom, vectorFromBearing } from './core/compass.js';
import { createFrameStats, formatFrameReport, recordFrame, summarizeFrames } from './core/frame-stats.js';
import { buildWaveSet } from './core/waves.js';
import { createOcean, setOceanLook, setOceanWaves, updateOcean } from './render/ocean.js';
import { createPerfOverlay, showPerfReport, togglePerfOverlay } from './render/perf-overlay.js';
import { applySkyLook, createSkyUniforms } from './render/sky-uniforms.js';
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
 * Builds the sea and sky for the trade-wind day.
 * @param {import('./render/stage.js').Stage} stage
 */
function buildSea(stage) {
  const sky = createSkyUniforms();
  applySkyLook(sky, DAY.sky, directionFromBearing(200, 40));
  const ocean = createOcean(sky);
  setOceanLook(ocean, DAY.sea);
  const toward = vectorFromBearing(towardFrom(TRADE.wind.fromDeg));
  const drift = { x: toward.x * 0.6, z: toward.z * 0.6 };
  setOceanWaves(ocean, buildWaveSet(TRADE.systems, TRADE.seed), buildWaveSet(TRADE.ripples, TRADE.seed + 1), TRADE.foam, drift);
  stage.scene.add(ocean.mesh);
  stage.camera.position.set(0, 24, 340);
  stage.camera.lookAt(0, 0, 0);
  return ocean;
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
  const ocean = buildSea(stage);
  startFrameLoop(stage, overlay, (t) => updateOcean(ocean, stage.camera, readViewport(stage), t));
}

startDiorama();
