// @ts-check
/**
 * GPU time per frame, from EXT_disjoint_timer_query_webgl2. Unlike fps it stays true when the
 * display caps the frame rate or Chrome throttles a covered window. Results arrive a few frames
 * late; NaN until the first one (or always, if the extension is missing).
 */

/**
 * @typedef {object} GpuTimer
 * @property {WebGL2RenderingContext} gl
 * @property {any} ext the extension, or null
 * @property {WebGLQuery[]} pending
 * @property {WebGLQuery | null} active
 * @property {number} lastMs
 */

/**
 * @param {import('three').WebGLRenderer} renderer
 * @returns {GpuTimer}
 */
export function createGpuTimer(renderer) {
  const gl = /** @type {WebGL2RenderingContext} */ (renderer.getContext());
  const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  return { gl, ext, pending: [], active: null, lastMs: NaN };
}

/**
 * Starts timing a frame.
 * @param {GpuTimer} timer
 */
export function beginGpuFrame(timer) {
  if (!timer.ext || timer.pending.length > 8) return;
  timer.active = timer.gl.createQuery();
  timer.gl.beginQuery(timer.ext.TIME_ELAPSED_EXT, timer.active);
}

/**
 * Stops timing the frame and collects any finished results.
 * @param {GpuTimer} timer
 */
export function endGpuFrame(timer) {
  if (timer.active) {
    timer.gl.endQuery(timer.ext.TIME_ELAPSED_EXT);
    timer.pending.push(timer.active);
    timer.active = null;
  }
  collectGpuResults(timer);
}

/**
 * Reads finished queries, oldest first.
 * @param {GpuTimer} timer
 */
function collectGpuResults(timer) {
  const { gl, ext } = timer;
  while (timer.pending.length > 0) {
    const query = timer.pending[0];
    if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) return;
    if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) timer.lastMs = gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6;
    gl.deleteQuery(query);
    timer.pending.shift();
  }
}
