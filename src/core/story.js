// @ts-check
/**
 * A story's clock (plan §6): intro (the world plays, the caption reveals) → prompt (waits for the
 * key, no timer; the world keeps living) → payoff → end. Pure: the caller steps it every frame,
 * acts on the cues it covered, and draws the caption from it.
 */

/** Reading speed, words a second (plan §6). */
export const WORDS_PER_SECOND = 4;

/** A story lasts this many times its reading time (plan §6). */
export const LENGTH_FACTOR = 2;

/** @typedef {'intro' | 'prompt' | 'payoff' | 'end'} Phase */

/**
 * A cue: at story seconds `at`, `do` something; the other fields name cast ids or kinds.
 * @typedef {{ at: number, do: string } & Record<string, any>} Cue
 */

/**
 * @typedef {object} StoryPrompt
 * @property {number} at story seconds when the clock stops to wait for the key
 * @property {string} key KeyboardEvent.code, e.g. 'Space'
 * @property {string} verb shown on the plate
 * @property {string} for whom the text names, e.g. 'crew'
 * @property {string} quote the words of the text the verb stands for
 * @property {Record<string, any>} actor whom the plate floats beside
 * @property {Record<string, any>} payoff what happens on the key, on the same frame
 */

/**
 * @typedef {object} Story
 * @property {string} id
 * @property {string} title
 * @property {string} date header above the caption
 * @property {string} section heading the text sits under in its source
 * @property {string} source source file stem
 * @property {string} text verbatim, cut only with "…"
 * @property {[string, string, import('./shot-pose.js').ShotOptions]} shot the one fixed camera: kind, target, options
 * @property {Cue[]} cues
 * @property {StoryPrompt | null} prompt
 */

/**
 * @typedef {object} StoryClock
 * @property {number} length story seconds
 * @property {number} promptAt story seconds the clock holds at until the key (length if no prompt)
 * @property {number} t story seconds
 * @property {Phase} phase
 */

/**
 * Counts a text's words: runs without spaces that hold a letter or digit ("…" is no word).
 * @param {string} text
 */
export function countWords(text) {
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/**
 * The seconds a text takes to read.
 * @param {string} text
 */
export function readingSeconds(text) {
  return countWords(text) / WORDS_PER_SECOND;
}

/**
 * A story's length from its text: twice the reading time.
 * @param {string} text
 */
export function storyLength(text) {
  return LENGTH_FACTOR * readingSeconds(text);
}

/**
 * Starts a story's clock at the beginning of its intro.
 * @param {Pick<Story, 'text' | 'prompt'>} story
 * @returns {StoryClock}
 */
export function createStoryClock(story) {
  const length = storyLength(story.text);
  const promptAt = story.prompt ? Math.min(story.prompt.at, length) : length;
  return { length, promptAt, t: 0, phase: 'intro' };
}

/**
 * Steps the clock by dt and returns the story time it covered; in the prompt it holds still.
 * @param {StoryClock} clock
 * @param {number} dt seconds
 * @returns {{ from: number, to: number }}
 */
export function advanceStory(clock, dt) {
  const from = clock.t;
  const step = Math.max(0, dt);
  if (clock.phase === 'intro') {
    clock.t = Math.min(from + step, clock.promptAt);
    if (clock.t >= clock.promptAt) clock.phase = clock.promptAt < clock.length ? 'prompt' : 'end';
  } else if (clock.phase === 'payoff') {
    clock.t = Math.min(from + step, clock.length);
    if (clock.t >= clock.length) clock.phase = 'end';
  }
  return { from, to: clock.t };
}

/**
 * Takes the prompt's key: moves the prompt on to the payoff. Returns false at any other time.
 * @param {StoryClock} clock
 */
export function pressStoryKey(clock) {
  if (clock.phase !== 'prompt') return false;
  clock.phase = 'payoff';
  return true;
}

/**
 * Rewinds the clock to the start of the intro, for a replay.
 * @param {StoryClock} clock
 */
export function replayStory(clock) {
  clock.t = 0;
  clock.phase = 'intro';
}

/**
 * The cues due in [from, to): a cue at the prompt's time comes after the key.
 * @param {Cue[]} cues
 * @param {number} from story seconds
 * @param {number} to story seconds
 */
export function cuesDue(cues, from, to) {
  return cues.filter((c) => c.at >= from && c.at < to);
}

/**
 * How many of count lines (or words) show at time t, revealed evenly over seconds.
 * @param {number} count
 * @param {number} t
 * @param {number} seconds by then all show
 */
export function revealedCount(count, t, seconds) {
  if (t < 0) return 0;
  if (seconds <= 0) return count;
  return Math.min(count, Math.floor((t / seconds) * count) + 1);
}

/**
 * How many caption lines show now: all of them by the prompt.
 * @param {StoryClock} clock
 * @param {number} lineCount
 */
export function captionShown(clock, lineCount) {
  return revealedCount(lineCount, clock.t, clock.promptAt);
}
