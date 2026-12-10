// @ts-check
/**
 * Rolling frame timing for the F3 performance overlay. Pure: plain data in, plain data out.
 */

/**
 * @typedef {object} FrameSample
 * @property {number} intervalMs time since the previous frame started
 * @property {number} workMs CPU time spent updating and submitting this frame
 * @property {number} [gpuMs] GPU time of a recent frame, NaN or missing if unknown
 */

/**
 * @typedef {object} FrameStats
 * @property {FrameSample[]} samples newest last
 * @property {number} size how many samples to keep
 */

/**
 * @typedef {object} FrameSummary
 * @property {number} fps frames per second over the window
 * @property {number} frameMs mean frame interval
 * @property {number} worstMs longest frame interval
 * @property {number} workMs mean CPU work per frame
 * @property {number} gpuMs mean GPU time per frame, NaN if unknown
 */

/**
 * @typedef {object} RenderCounts
 * @property {number} calls draw calls in the last frame
 * @property {number} triangles triangles in the last frame
 */

/**
 * @param {number} [size] samples to keep; 60 is about one second at 60 fps
 * @returns {FrameStats}
 */
export function createFrameStats(size = 60) {
  return { samples: [], size };
}

/**
 * Adds one frame, dropping the oldest beyond the window size.
 * @param {FrameStats} stats
 * @param {FrameSample} sample
 * @returns {FrameStats}
 */
export function recordFrame(stats, sample) {
  return { ...stats, samples: [...stats.samples, sample].slice(-stats.size) };
}

/**
 * @param {FrameStats} stats
 * @returns {FrameSummary}
 */
export function summarizeFrames(stats) {
  const n = stats.samples.length;
  if (n === 0) return { fps: 0, frameMs: 0, worstMs: 0, workMs: 0, gpuMs: NaN };
  const intervals = stats.samples.map((s) => s.intervalMs);
  const frameMs = intervals.reduce((a, b) => a + b, 0) / n;
  const workMs = stats.samples.reduce((sum, s) => sum + s.workMs, 0) / n;
  const gpu = stats.samples.map((s) => s.gpuMs ?? NaN).filter((ms) => Number.isFinite(ms));
  const gpuMs = gpu.length > 0 ? gpu.reduce((a, b) => a + b, 0) / gpu.length : NaN;
  return { fps: frameMs > 0 ? 1000 / frameMs : 0, frameMs, worstMs: Math.max(...intervals), workMs, gpuMs };
}

/**
 * Formats the overlay text.
 * @param {FrameSummary} summary
 * @param {RenderCounts} counts
 * @returns {string}
 */
export function formatFrameReport(summary, counts) {
  return [
    `fps        ${summary.fps.toFixed(1)}`,
    `frame ms   ${summary.frameMs.toFixed(2)} (worst ${summary.worstMs.toFixed(2)})`,
    `cpu ms     ${summary.workMs.toFixed(2)}`,
    `gpu ms     ${Number.isFinite(summary.gpuMs) ? summary.gpuMs.toFixed(2) : 'n/a'}`,
    `draw calls ${counts.calls}`,
    `triangles  ${counts.triangles.toLocaleString('en-US')}`,
  ].join('\n');
}
