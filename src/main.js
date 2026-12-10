// @ts-check
/**
 * Wiring only: build the modules and start the frame loop.
 */
import { createFrameStats, formatFrameReport, recordFrame, summarizeFrames } from './core/frame-stats.js';
import { createPerfOverlay, showPerfReport, togglePerfOverlay } from './render/perf-overlay.js';
import { createStage, readRenderCounts, renderStage, resizeStage } from './render/stage.js';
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
 * Starts the frame loop: render, time the frame, refresh the overlay now and then.
 * @param {import('./render/stage.js').Stage} stage
 * @param {HTMLElement} overlay
 */
function startFrameLoop(stage, overlay) {
  let stats = createFrameStats();
  let lastFrame = performance.now();
  let lastReport = lastFrame;
  stage.renderer.setAnimationLoop((now) => {
    const workStart = performance.now();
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
  startFrameLoop(stage, overlay);
}

startDiorama();
