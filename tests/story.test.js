// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { findQuoteErrors } from '../src/core/checklist.js';
import { findQuoteSections, splitSections } from '../src/core/sections.js';
import { containsQuote } from '../src/core/quotes.js';
import {
  advanceStory, captionShown, countWords, createStoryClock, cuesDue, pressStoryKey, readingSeconds,
  replayStory, revealedCount, storyLength,
} from '../src/core/story.js';
import { CAST } from '../content/columbus/cast.js';
import { STORY } from '../content/columbus/stories/signs-of-land.js';
import { CONTENT_DIR, listArticles, loadSources } from './helpers/repo.js';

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

for (const article of listArticles()) {
  test(`stories (${article}): every text is verbatim in its source, under its section`, async () => {
    const sources = loadSources(article);
    const stories = await loadStories(article);
    const items = stories.map((s) => ({ id: s.id, item: s.title, draw: '', source: s.source, quote: s.text, line: 0 }));
    assert.deepEqual(findQuoteErrors(items, sources), []);
    const misplaced = stories.flatMap((s) => {
      const found = findQuoteSections(splitSections(sources[s.source]), s.text).map((x) => x.title);
      return found.length === 1 && found[0] === s.section ? [] : [`${s.id}: expected "${s.section}", found ${JSON.stringify(found)}`];
    });
    assert.deepEqual(misplaced, []);
  });
}

test('story: the length is twice the reading time, at most about 21 s', () => {
  assert.equal(countWords(STORY.text), 39);
  const length = storyLength(STORY.text);
  assert.ok(Math.abs(length - 2 * readingSeconds(STORY.text)) < 1e-9);
  assert.ok(length >= 18 && length <= 21, `length ${length}`);
});

test('story: every cue and the prompt fall inside the length, in order', () => {
  const length = storyLength(STORY.text);
  const times = STORY.cues.map((c) => c.at);
  assert.ok(times.every((at) => at >= 0 && at < length), JSON.stringify(times));
  assert.deepEqual(times, [...times].sort((a, b) => a - b));
  assert.ok(STORY.prompt && STORY.prompt.at > 0 && STORY.prompt.at < length);
  assert.ok(containsQuote(STORY.text, STORY.prompt.quote));
});

test('story: cues name cast ids that exist', () => {
  const ids = [STORY.shot[1], ...STORY.fleet.map((s) => s.id), ...STORY.cues.flatMap((c) => [c.id, c.ship, c.figure, ...(c.ids ?? [])])];
  const missing = ids.filter((id) => id !== undefined && !Object.hasOwn(CAST, id));
  assert.deepEqual(missing, []);
});

test('story: the clock waits at the prompt for the key, then runs payoff and end; replay resets', () => {
  const clock = createStoryClock(STORY);
  const fired = [];
  const run = (/** @type {number} */ seconds) => {
    for (let i = 0; i < seconds * 10; i++) {
      const { from, to } = advanceStory(clock, 0.1);
      fired.push(...cuesDue(STORY.cues, from, to).map((c) => c.at));
    }
  };
  assert.equal(pressStoryKey(clock), false);
  run(60);
  assert.equal(clock.phase, 'prompt');
  assert.equal(clock.t, STORY.prompt?.at);
  assert.deepEqual(fired, [0, 7, 11, 12]);
  assert.equal(pressStoryKey(clock), true);
  assert.equal(clock.phase, 'payoff');
  run(10);
  assert.equal(clock.phase, 'end');
  assert.equal(clock.t, clock.length);
  assert.deepEqual(fired, [0, 7, 11, 12, 18]);
  replayStory(clock);
  assert.deepEqual([clock.t, clock.phase], [0, 'intro']);
});

test('story: a first frame with dt 0 fires nothing, and the next fires the cue at 0 once', () => {
  const clock = createStoryClock(STORY);
  const first = advanceStory(clock, 0);
  assert.deepEqual(cuesDue(STORY.cues, first.from, first.to), []);
  const next = advanceStory(clock, 0.016);
  assert.deepEqual(cuesDue(STORY.cues, next.from, next.to).map((c) => c.at), [0]);
});

test('story: the caption reveals line by line, all of it by the prompt', () => {
  assert.equal(revealedCount(4, -1, 10), 0);
  assert.equal(revealedCount(4, 0, 10), 1);
  assert.equal(revealedCount(4, 5, 10), 3);
  assert.equal(revealedCount(4, 10, 10), 4);
  const clock = createStoryClock(STORY);
  assert.equal(captionShown(clock, 4), 1);
  advanceStory(clock, 60);
  assert.equal(captionShown(clock, 4), 4);
});
