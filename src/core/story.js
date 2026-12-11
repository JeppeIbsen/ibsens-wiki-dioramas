// @ts-check
/**
 * A story's clock (plan §6): intro card (waits for the key) → parts (each a fragment of the text
 * with its camera cuts and cues) → the prompt (a hold: waits, no timer) → the remaining parts →
 * end. Pure: the caller steps it every frame, acts on the cues it covered, poses the named view,
 * and draws the caption and the article highlight from it.
 */
import { findQuote, normalizeWhitespace, splitQuote } from './quotes.js';

/** Reading speed, words a second (plan §6). */
export const WORDS_PER_SECOND = 4;

/** A story lasts this many times its reading time (plan §6; Jeppe, 11 Dec 2026: half the old speed). */
export const LENGTH_FACTOR = 4;

/** @typedef {'intro' | 'play' | 'prompt' | 'end'} Phase */

/**
 * A cue: at seconds `at` (into its part in the data, story seconds on the clock), `do` something;
 * the other fields name cast ids or kinds.
 * @typedef {{ at: number, do: string } & Record<string, any>} Cue
 */

/**
 * A cut to a named view (plan §7): at seconds into its part in the data, story seconds on the clock.
 * @typedef {{ at: number, camera: string }} Cut
 */

/**
 * @typedef {object} StoryPart
 * @property {string} id
 * @property {string} text verbatim fragment, cut only with "…"; '' for a part without words (the end)
 * @property {Cut[]} cuts the first at 0
 * @property {Cue[]} cues
 */

/**
 * @typedef {object} StoryIntro
 * @property {string} date header above the card
 * @property {string} section heading the card's text sits under
 * @property {string} text verbatim context from the article, cut only with "…"
 * @property {string} camera a named view
 * @property {string} key KeyboardEvent.code that begins the story
 * @property {string} verb shown on the tag, e.g. 'Begin'
 */

/**
 * @typedef {object} StoryPrompt
 * @property {'tap' | 'hold'} kind
 * @property {string} key KeyboardEvent.code, e.g. 'Space'
 * @property {string} verb shown on the plate
 * @property {string} for whom the text names, e.g. 'columbus'
 * @property {string} quote the words of the text the verb stands for
 * @property {Record<string, any>} actor whom the plate floats beside
 * @property {string} part id of the part the clock waits in
 * @property {number} at seconds into that part
 * @property {number} rise progress a second while held
 * @property {number} decay progress a second lost while released
 * @property {Record<string, any>} [drives] what the progress moves in the world
 */

/**
 * @typedef {object} Story
 * @property {string} id
 * @property {string} title
 * @property {string} source source file stem
 * @property {string} date header above the caption
 * @property {string} section heading the parts' text sits under
 * @property {StoryIntro} intro
 * @property {StoryPart[]} parts
 * @property {StoryPrompt | null} prompt
 */

/**
 * @typedef {object} TimedPart
 * @property {string} id
 * @property {string} text
 * @property {number} words
 * @property {number} start story seconds
 * @property {number} length story seconds
 * @property {number} reveal seconds its words take to show: its length, or up to the prompt it holds
 */

/**
 * @typedef {object} StoryClock
 * @property {StoryIntro & { words: number, reveal: number }} intro
 * @property {TimedPart[]} parts
 * @property {Cue[]} cues story seconds, in order
 * @property {Cut[]} cuts story seconds, in order
 * @property {string} date
 * @property {string} section
 * @property {StoryPrompt | null} prompt
 * @property {number} length story seconds
 * @property {number} promptAt story seconds the clock waits at (length if no prompt)
 * @property {Phase} phase
 * @property {number} t story seconds
 * @property {number} introT seconds spent in the intro
 * @property {number} progress the prompt's progress, 0-1
 * @property {boolean} held whether the prompt's key is down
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
 * A text's time on screen: LENGTH_FACTOR times its reading time.
 * @param {string} text
 */
export function storyLength(text) {
  return LENGTH_FACTOR * readingSeconds(text);
}

/**
 * The story's whole text: its parts' fragments in order.
 * @param {Pick<Story, 'parts'>} story
 */
export function storyText(story) {
  return story.parts.map((p) => p.text).filter((text) => text.length > 0).join(' ');
}

/**
 * Every quote a story shows, with the section it must sit in: the intro, each part, and the whole.
 * @param {Story} story
 * @returns {{ id: string, quote: string, section: string }[]}
 */
export function storyQuotes(story) {
  const parts = story.parts.filter((p) => p.text.length > 0).map((p) => ({ id: `${story.id}/${p.id}`, quote: p.text, section: story.section }));
  return [{ id: `${story.id}/intro`, quote: story.intro.text, section: story.intro.section }, ...parts, { id: story.id, quote: storyText(story), section: story.section }];
}

/**
 * Lays the parts end to end in story seconds, each 4× its reading time.
 * @param {Pick<Story, 'parts' | 'prompt'>} story
 * @returns {TimedPart[]}
 */
export function timeParts(story) {
  let start = 0;
  return story.parts.map((p) => {
    const length = storyLength(p.text);
    const reveal = story.prompt?.part === p.id ? Math.min(story.prompt.at, length) : length;
    const timed = { id: p.id, text: p.text, words: countWords(p.text), start, length, reveal };
    start += length;
    return timed;
  });
}

/**
 * The parts' cues or cuts in story seconds, in order.
 * @template {{ at: number }} T
 * @param {T[][]} lists one list per part
 * @param {TimedPart[]} parts
 * @returns {T[]}
 */
function timeMarks(lists, parts) {
  return lists.flatMap((list, i) => list.map((m) => ({ ...m, at: parts[i].start + m.at }))).sort((a, b) => a.at - b.at);
}

/**
 * Starts a story's clock in its intro, waiting for the key.
 * @param {Story} story
 * @returns {StoryClock}
 */
export function createStoryClock(story) {
  const parts = timeParts(story);
  const last = parts[parts.length - 1];
  const length = last ? last.start + last.length : 0;
  const host = parts.find((p) => p.id === story.prompt?.part);
  const intro = { ...story.intro, words: countWords(story.intro.text), reveal: storyLength(story.intro.text) };
  return {
    intro, parts, date: story.date, section: story.section, prompt: story.prompt, length,
    cues: timeMarks(story.parts.map((p) => p.cues), parts),
    cuts: timeMarks(story.parts.map((p) => p.cuts), parts),
    promptAt: host ? host.start + host.reveal : length,
    phase: 'intro', t: 0, introT: 0, progress: 0, held: false,
  };
}

/**
 * A hold's progress after dt: rises while held, sinks while released, kept within 0-1.
 * @param {number} progress
 * @param {boolean} held
 * @param {Pick<StoryPrompt, 'rise' | 'decay'>} rates
 * @param {number} dt seconds
 */
export function holdProgress(progress, held, rates, dt) {
  return Math.min(1, Math.max(0, progress + (held ? rates.rise : -rates.decay) * dt));
}

/**
 * Steps the clock by dt and returns the story time it covered; the intro and the prompt hold it still.
 * @param {StoryClock} clock
 * @param {number} dt seconds
 * @returns {{ from: number, to: number }}
 */
export function advanceStory(clock, dt) {
  const from = clock.t;
  const step = Math.max(0, dt);
  if (clock.phase === 'intro') clock.introT += step;
  else if (clock.phase === 'prompt' && clock.prompt) {
    clock.progress = holdProgress(clock.progress, clock.held, clock.prompt, step);
    if (clock.progress >= 1) clock.phase = 'play';
  } else if (clock.phase === 'play') {
    const stop = clock.progress < 1 ? clock.promptAt : clock.length;
    clock.t = Math.min(from + step, stop);
    if (clock.t >= clock.length) clock.phase = 'end';
    else if (clock.t >= stop) clock.phase = 'prompt';
  }
  return { from, to: clock.t };
}

/**
 * Takes the key down: begins the story from the intro, or holds (a tap finishes) the prompt. False at other times.
 * @param {StoryClock} clock
 */
export function pressStoryKey(clock) {
  if (clock.phase === 'intro') {
    clock.phase = 'play';
    return true;
  }
  if (clock.phase !== 'prompt') return false;
  clock.held = true;
  if (clock.prompt?.kind === 'tap') {
    clock.progress = 1;
    clock.phase = 'play';
  }
  return true;
}

/**
 * Lets the key go: a hold's progress starts to sink.
 * @param {StoryClock} clock
 */
export function releaseStoryKey(clock) {
  clock.held = false;
}

/**
 * Rewinds the clock to its intro, for a replay.
 * @param {StoryClock} clock
 */
export function replayStory(clock) {
  Object.assign(clock, { phase: 'intro', t: 0, introT: 0, progress: 0, held: false });
}

/**
 * The cues due in [from, to): a cue at the prompt's time comes after the hold is done.
 * @param {Cue[]} cues
 * @param {number} from story seconds
 * @param {number} to story seconds
 */
export function cuesDue(cues, from, to) {
  return cues.filter((c) => c.at >= from && c.at < to);
}

/**
 * The part playing at story time t: the last one begun (the end, once t reaches the length).
 * @param {StoryClock} clock
 * @param {number} t
 */
export function partAt(clock, t) {
  return clock.parts.reduce((found, p) => (p.start <= t ? p : found), clock.parts[0]);
}

/**
 * The view (plan §7) the camera shows at story time t: the last cut made.
 * @param {StoryClock} clock
 * @param {number} t
 */
export function cameraAt(clock, t) {
  return clock.cuts.reduce((found, c) => (c.at <= t ? c : found), clock.cuts[0]).camera;
}

/**
 * The view the camera shows now: the intro's until the story begins.
 * @param {StoryClock} clock
 */
export function cameraNow(clock) {
  return clock.phase === 'intro' ? clock.intro.camera : cameraAt(clock, clock.t);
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
 * The caption now: the intro card's or the latest part's text, and how many of its words show.
 * @param {StoryClock} clock
 * @returns {{ date: string, section: string, text: string, words: number, shown: number }}
 */
export function captionNow(clock) {
  const { intro } = clock;
  if (clock.phase === 'intro') {
    return { date: intro.date, section: intro.section, text: intro.text, words: intro.words, shown: revealedCount(intro.words, clock.introT, intro.reveal) };
  }
  const begun = clock.parts.filter((p) => p.words > 0 && p.start <= clock.t);
  const part = begun[begun.length - 1] ?? clock.parts[0];
  return { date: clock.date, section: clock.section, text: part.text, words: part.words, shown: revealedCount(part.words, clock.t - part.start, part.reveal) };
}

/**
 * Where each character of normalizeWhitespace(text) sits in text.
 * @param {string} text
 * @returns {number[]}
 */
function mapNormalized(text) {
  /** @type {number[]} */
  const map = [];
  for (const run of text.matchAll(/\S+/g)) {
    const at = run.index ?? 0;
    if (map.length > 0) map.push(at - 1);
    for (let i = 0; i < run[0].length; i++) map.push(at + i);
  }
  return map;
}

/**
 * The character ranges in an article of a quote's first `shown` words, one per piece between "…"; [] if not found.
 * @param {string} article source text, as pinned
 * @param {string} quote verbatim, cut only with "…"
 * @param {number} [shown] words to cover (default all)
 * @returns {{ from: number, to: number }[]}
 */
export function quoteRanges(article, quote, shown = Infinity) {
  let from = findQuote(article, quote);
  if (from < 0) return [];
  const haystack = normalizeWhitespace(article);
  const map = mapNormalized(article);
  const ranges = [];
  let left = shown;
  for (const piece of splitQuote(quote)) {
    const at = haystack.indexOf(piece, from);
    from = at + piece.length;
    const words = [...piece.matchAll(/\S+/g)].filter((w) => /[\p{L}\p{N}]/u.test(w[0]));
    const take = Math.min(left, words.length);
    left -= take;
    if (take === 0) continue;
    const last = words[take - 1];
    const end = at + (last.index ?? 0) + last[0].length;
    ranges.push({ from: map[at], to: map[end - 1] + 1 });
  }
  return ranges;
}

/**
 * The article's ranges to highlight now: the caption's revealed words (plan §9.1, the article panel).
 * @param {string} article source text, as pinned
 * @param {StoryClock} clock
 */
export function highlightRanges(article, clock) {
  const caption = captionNow(clock);
  return quoteRanges(article, caption.text, caption.shown);
}
