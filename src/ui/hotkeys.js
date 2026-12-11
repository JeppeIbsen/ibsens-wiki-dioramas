// @ts-check
/**
 * Global hotkeys: F3 for the performance overlay, the story's prompt key, Enter to replay.
 */

/** Keys that never count as a press on their own. */
const MODIFIERS = /^(Shift|Control|Alt|Meta|CapsLock|Tab)$/;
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

/**
 * Calls a handler for any key with no binding (a wrong key), leaving the browser's own action be.
 * Modifiers alone and held-key repeats are ignored.
 * @param {Window} target
 * @param {Readonly<Record<string, unknown>>} bound the keys bindHotkeys handles, by code
 * @param {() => void} handler
 */
export function bindOtherKeys(target, bound, handler) {
  target.addEventListener('keydown', (event) => {
    if (event.repeat || Object.hasOwn(bound, event.code) || MODIFIERS.test(event.key)) return;
    handler();
  });
}
