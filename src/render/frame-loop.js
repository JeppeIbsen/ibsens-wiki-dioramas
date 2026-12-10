// @ts-check
/**
 * The frame loop shared by the diorama and the sheet: calls the frame, times it, and refreshes
 * the F3 overlay a few times a second.
 */
import { createFrameStats, formatFrameReport, recordFrame, summarizeFrames } from '../core/frame-stats.js';
import { beginGpuFrame, createGpuTimer, endGpuFrame } from './gpu-timer.js';
import { showPerfReport } from './perf-overlay.js';
import { readRenderCounts } from './stage.js';

/** How often the overlay text refreshes, so the numbers stay readable. */
const REPORT_EVERY_MS = 250;

/**
 * Starts the loop. The frame callback updates and renders; it gets seconds since the start and
 * since the last frame (capped, so a background tab does not jump the simulation), never negative.
 * @param {import('./stage.js').Stage} stage
 * @param {HTMLElement} overlay
 * @param {(t: number, dt: number) => void} frame
 */
export function startFrameLoop(stage, overlay, frame) {
  let stats = createFrameStats();
  const gpu = createGpuTimer(stage.renderer);
  const start = performance.now();
  let lastFrame = start;
  let lastReport = start;
  stage.renderer.setAnimationLoop((now) => {
    const workStart = performance.now();
    stage.renderer.info.reset();
    beginGpuFrame(gpu);
    // the first frame's timestamp can come before start; time never runs backward
    frame(Math.max(0, now - start) / 1000, Math.min(Math.max(0, now - lastFrame) / 1000, 0.1));
    endGpuFrame(gpu);
    stats = recordFrame(stats, { intervalMs: now - lastFrame, workMs: performance.now() - workStart, gpuMs: gpu.lastMs });
    lastFrame = now;
    if (now - lastReport < REPORT_EVERY_MS) return;
    lastReport = now;
    showPerfReport(overlay, formatFrameReport(summarizeFrames(stats), readRenderCounts(stage)));
  });
}
