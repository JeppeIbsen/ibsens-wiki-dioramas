// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findQuoteErrors } from '../src/core/checklist.js';
import { findQuoteSections, splitSections } from '../src/core/sections.js';
import { containsQuote, normalizeWhitespace, splitQuote } from '../src/core/quotes.js';
import {
  advanceStory, cameraNow, captionNow, countWords, createStoryClock, cuesDue, highlightRanges, holdProgress, partAt,
  pressStoryKey, quoteRanges, readingSeconds, releaseStoryKey, replayStory, revealedCount, storyLength, storyQuotes, storyText,
} from '../src/core/story.js';
import { CAST } from '../content/columbus/cast.js';
import { CAMERAS, STORY } from '../content/columbus/stories/signs-of-land.js';
import { CONTENT_DIR, listArticles, loadSources } from './helpers/repo.js';

/** @typedef {import('../src/core/story.js').StoryClock} StoryClock */

/**
 * Every article's stories, loaded from content/<article>/stories/.
 * @param {string} article
 * @returns {Promise<import('../src/core/story.js').Story[]>}
 */
async function loadStories(article) {
  const dir = join(CONTENT_DIR, article, 'stories');
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir).filter((f) => extname(f) === '.js').sort();
  return Promise.all(files.map(async (f) => (await import(pathToFileURL(join(dir, f)).href)).STORY));
}

/**
 * Steps a clock in 0.1 s frames, noting each cue fired and each part and view shown (once per change).
 * @param {StoryClock} clock
 * @param {number} seconds
 * @param {{ fired: number[], parts: string[], views: string[] }} log
 */
function run(clock, seconds, log) {
  for (let i = 0; i < seconds * 10; i++) {
    const { from, to } = advanceStory(clock, 0.1);
    log.fired.push(...cuesDue(clock.cues, from, to).map((c) => c.at));
    const part = partAt(clock, clock.t).id;
    if (clock.phase !== 'intro' && log.parts.at(-1) !== part) log.parts.push(part);
    if (log.views.at(-1) !== cameraNow(clock)) log.views.push(cameraNow(clock));
  }
}

/**
 * The span of the article from a heading line to the next heading.
 * @param {string} article
 * @param {string} heading the whole heading line
 */
function sectionSpan(article, heading) {
  const from = article.indexOf(heading);
  assert.ok(from >= 0, heading);
  const to = article.indexOf('\n==', from + 1);
  return { from, to: to < 0 ? article.length : to };
}

for (const article of listArticles()) {
  test(`stories (${article}): every quote is verbatim in its source, under its section`, async () => {
    const sources = loadSources(article);
    const stories = await loadStories(article);
    const quotes = stories.flatMap((s) => storyQuotes(s).map((q) => ({ ...q, source: s.source })));
    assert.ok(quotes.length >= 5 * stories.length);
    const items = quotes.map((q) => ({ id: q.id, item: q.id, draw: '', source: q.source, quote: q.quote, line: 0 }));
    assert.deepEqual(findQuoteErrors(items, sources), []);
    const misplaced = quotes.flatMap((q) => {
      const found = findQuoteSections(splitSections(sources[q.source]), q.quote).map((x) => x.title);
      return found.length === 1 && found[0] === q.section ? [] : [`${q.id}: expected "${q.section}", found ${JSON.stringify(found)}`];
    });
    assert.deepEqual(misplaced, []);
  });
}

test('story: the length is 4× the reading time, part by part', () => {
  assert.equal(countWords(storyText(STORY)), 47);
  const clock = createStoryClock(STORY);
  assert.ok(Math.abs(clock.length - 4 * readingSeconds(storyText(STORY))) < 1e-9);
  assert.deepEqual(clock.parts.map((p) => [p.id, p.start, p.length]), [['birds', 0, 19], ['mutiny', 19, 7], ['artefacts', 26, 21], ['end', 47, 0]]);
  assert.equal(storyLength(STORY.intro.text), 24);
  assert.equal(clock.promptAt, 23);
});

test('story: cues and cuts fall inside their parts; views are named; birds only from the birds part', () => {
  for (const part of STORY.parts) {
    const length = storyLength(part.text);
    assert.equal(part.cuts[0].at, 0, part.id);
    assert.ok(part.cues.every((c) => c.at >= 0 && c.at < length), part.id);
    assert.ok(part.cuts.every((c) => c.at >= 0 && (c.at < length || c.at === 0) && Object.hasOwn(CAMERAS, c.camera)), part.id);
  }
  assert.ok(Object.hasOwn(CAMERAS, STORY.intro.camera));
  assert.deepEqual(STORY.parts.filter((p) => p.cues.some((c) => c.do === 'flock')).map((p) => p.id), ['birds']);
  const mutiny = STORY.parts.find((p) => p.id === STORY.prompt?.part);
  assert.ok(STORY.prompt && mutiny && STORY.prompt.at > 0 && STORY.prompt.at < storyLength(mutiny.text));
  assert.ok(containsQuote(mutiny.text, STORY.prompt.quote));
  assert.deepEqual([STORY.prompt.kind, STORY.prompt.key, STORY.prompt.verb, STORY.prompt.actor.id], ['hold', 'Space', 'Quell the mutiny', 'columbus']);
});

test('story: cues, the prompt and the views name cast ids that exist', () => {
  const cues = STORY.parts.flatMap((p) => p.cues);
  const ids = [
    ...STORY.fleet.map((s) => s.id), ...Object.values(CAMERAS).map((c) => c[1]), STORY.prompt?.actor.id, STORY.prompt?.actor.ship,
    ...cues.flatMap((c) => [c.id, c.ship, c.over, c.past, c.figure, ...(c.ids ?? [])]),
  ];
  const missing = ids.filter((id) => id !== undefined && !Object.hasOwn(CAST, id));
  assert.deepEqual(missing, []);
});

test('story: the intro waits for Space at the high wide view, with its card', () => {
  const clock = createStoryClock(STORY);
  const log = { fired: [], parts: [], views: [] };
  run(clock, 60, log);
  assert.deepEqual([clock.phase, clock.t, log.fired, log.views], ['intro', 0, [], ['highWide']]);
  const card = captionNow(clock);
  assert.deepEqual([card.date, card.section, card.shown, card.words], ['6 September 1492', 'First voyage (1492–1493)', 24, 24]);
  assert.equal(pressStoryKey(clock), true);
  assert.equal(clock.phase, 'play');
});

test('story: parts play in order, wait at the mutiny, then go on to the end; replay resets', () => {
  const clock = createStoryClock(STORY);
  pressStoryKey(clock);
  const log = { fired: [], parts: [], views: [] };
  run(clock, 60, log);
  assert.deepEqual([clock.phase, clock.t], ['prompt', 23]);
  assert.deepEqual(log.parts, ['birds', 'mutiny']);
  assert.deepEqual(log.fired, [3, 19]);
  pressStoryKey(clock);
  run(clock, 60, log);
  assert.deepEqual([clock.phase, clock.t], ['end', 47]);
  assert.deepEqual(log.parts, ['birds', 'mutiny', 'artefacts', 'end']);
  assert.deepEqual(log.fired, [3, 19, 26, 31, 43]);
  assert.deepEqual(log.views, ['lowChase', 'lowSide', 'lowChase', 'highWide']);
  replayStory(clock);
  assert.deepEqual([clock.t, clock.introT, clock.phase, clock.progress, clock.held], [0, 0, 'intro', 0, false]);
});

test('story: the hold rises while held, sinks slowly when released, and is done at 1', () => {
  assert.equal(holdProgress(0, false, { rise: 0.25, decay: 0.08 }, 1), 0);
  assert.equal(holdProgress(0.9, true, { rise: 0.25, decay: 0.08 }, 1), 1);
  const clock = createStoryClock(STORY);
  pressStoryKey(clock);
  const log = { fired: [], parts: [], views: [] };
  run(clock, 30, log);
  assert.deepEqual([clock.phase, clock.progress], ['prompt', 0]);
  pressStoryKey(clock);
  run(clock, 2, log);
  assert.ok(Math.abs(clock.progress - 0.5) < 1e-9, `${clock.progress}`);
  releaseStoryKey(clock);
  run(clock, 1, log);
  assert.ok(Math.abs(clock.progress - 0.42) < 1e-9, `${clock.progress}`);
  assert.deepEqual([clock.phase, clock.t], ['prompt', 23]);
  pressStoryKey(clock);
  run(clock, 3, log);
  assert.equal(clock.progress, 1);
  assert.equal(clock.phase, 'play');
  assert.ok(clock.t > 23);
});

test('story: the caption reveals each part word by word, the mutiny by its prompt', () => {
  assert.deepEqual([revealedCount(4, -1, 10), revealedCount(4, 0, 10), revealedCount(4, 5, 10), revealedCount(4, 10, 10)], [0, 1, 3, 4]);
  const clock = createStoryClock(STORY);
  assert.equal(captionNow(clock).shown, 1);
  pressStoryKey(clock);
  const log = { fired: [], parts: [], views: [] };
  run(clock, 9.5, log);
  assert.deepEqual([captionNow(clock).text, captionNow(clock).shown], [STORY.parts[0].text, 10]);
  run(clock, 30, log);
  assert.deepEqual([captionNow(clock).text, captionNow(clock).shown], [STORY.parts[1].text, 7]);
  pressStoryKey(clock);
  run(clock, 60, log);
  assert.deepEqual([clock.phase, captionNow(clock).text, captionNow(clock).shown], ['end', STORY.parts[2].text, 21]);
});

test('story: highlight ranges cover the revealed words, inside the right section', () => {
  const article = loadSources('columbus').main;
  const landing = sectionSpan(article, '==== First landing in the Americas ====');
  const voyage = sectionSpan(article, '=== First voyage (1492–1493) ===');
  const inside = (/** @type {{ from: number, to: number }} */ r, /** @type {{ from: number, to: number }} */ s) => r.from > s.from && r.to <= s.to;
  for (const part of STORY.parts.filter((p) => p.text)) {
    const ranges = quoteRanges(article, part.text);
    assert.ok(ranges.length > 0 && ranges.every((r) => inside(r, landing)), part.id);
    assert.deepEqual(ranges.map((r) => normalizeWhitespace(article.slice(r.from, r.to))), splitQuote(part.text));
  }
  const intro = quoteRanges(article, STORY.intro.text);
  assert.ok(intro.length === 1 && inside(intro[0], voyage) && !inside(intro[0], landing));
  const three = quoteRanges(article, STORY.parts[0].text, 3);
  assert.deepEqual(three.map((r) => article.slice(r.from, r.to)), ['After 29 days']);
  assert.deepEqual(quoteRanges(article, 'not in the article'), []);
  const clock = createStoryClock(STORY);
  assert.deepEqual(highlightRanges(article, clock).map((r) => article.slice(r.from, r.to)), ['on']);
});
