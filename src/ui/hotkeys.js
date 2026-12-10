// @ts-check
/**
 * Global hotkeys (F3 for the performance overlay; more in M4).
 */

/**
 * Calls the handler bound to a key's code and stops the browser's own action for it
 * (F3 is "find next" in Chrome). Held-key repeats are ignored.
 * @param {Window} target
 * @param {Readonly<Record<string, () => void>>} handlers by KeyboardEvent.code, e.g. "F3"
 */
export function bindHotkeys(target, handlers) {
  target.addEventListener('keydown', (event) => {
    const handler = Object.hasOwn(handlers, event.code) ? handlers[event.code] : undefined;
    if (!handler) return;
    event.preventDefault();
    if (!event.repeat) handler();
  });
}
