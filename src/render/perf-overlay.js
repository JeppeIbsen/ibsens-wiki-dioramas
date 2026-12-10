// @ts-check
/**
 * The F3 performance overlay: a small HTML panel (a developer tool, so not drawn on paper).
 */

/**
 * Creates the hidden overlay element.
 * @param {HTMLElement} parent
 * @returns {HTMLPreElement}
 */
export function createPerfOverlay(parent) {
  const panel = document.createElement('pre');
  panel.id = 'perf-overlay';
  panel.hidden = true;
  Object.assign(panel.style, {
    position: 'fixed', top: '8px', left: '8px', margin: '0', padding: '6px 10px',
    font: '12px/1.4 Consolas, Menlo, monospace', color: '#e8f0e8',
    background: 'rgba(0, 0, 0, 0.6)', pointerEvents: 'none', zIndex: '10',
  });
  parent.append(panel);
  return panel;
}

/**
 * Shows the overlay if hidden, hides it if shown.
 * @param {HTMLElement} panel
 */
export function togglePerfOverlay(panel) {
  panel.hidden = !panel.hidden;
}

/**
 * Writes the report into the overlay while it is shown.
 * @param {HTMLElement} panel
 * @param {string} report
 */
export function showPerfReport(panel, report) {
  if (!panel.hidden) panel.textContent = report;
}
