// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { buildArticleUrl, buildOldidUrl, formatAttributionRow } from '../tools/fetch-wiki.js';
import { REPO_ROOT, listArticles, listSourceStems, readUtf8Strict, sourcePath } from './helpers/repo.js';

const META_KEYS = ['title', 'revid', 'timestamp', 'url', 'oldid_url', 'license'];
const attribution = readUtf8Strict(join(REPO_ROOT, 'ATTRIBUTION.md'));

/**
 * Lists what is wrong with one pinned .json.
 * @param {any} meta
 * @returns {string[]}
 */
function findPinMetaErrors(meta) {
  const errors = [];
  if (Object.keys(meta).join() !== META_KEYS.join()) errors.push(`keys must be ${META_KEYS.join(', ')}`);
  if (typeof meta.title !== 'string' || !meta.title || meta.title.includes('\uFFFD')) errors.push('bad title');
  if (!Number.isInteger(meta.revid) || meta.revid <= 0) errors.push('revid must be a positive integer');
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(meta.timestamp)) errors.push('timestamp must be ISO UTC');
  if (meta.url !== buildArticleUrl(meta.title)) errors.push(`url does not match title: ${meta.url}`);
  if (meta.oldid_url !== buildOldidUrl(meta.revid)) errors.push('oldid_url does not match revid');
  if (meta.license !== 'CC BY-SA 4.0') errors.push('license must be CC BY-SA 4.0');
  return errors;
}

/**
 * Loads every pinned .json of every article.
 * @returns {{ name: string, meta: any }[]}
 */
function loadAllPins() {
  return listArticles().flatMap((article) => listSourceStems(article, '.json').map((stem) => ({
    name: `${article}/${stem}.json`,
    meta: JSON.parse(readUtf8Strict(sourcePath(article, stem, '.json'))),
  })));
}

for (const article of listArticles()) {
  test(`sources (${article}): every .txt has a .json and every .json a .txt`, () => {
    assert.deepEqual(listSourceStems(article, '.txt'), listSourceStems(article, '.json'));
  });

  test(`sources (${article}): every .txt is non-empty, valid UTF-8`, () => {
    for (const stem of listSourceStems(article, '.txt')) {
      const text = readUtf8Strict(sourcePath(article, stem, '.txt'));
      assert.ok(text.trim().length > 0, `${stem}.txt is empty`);
      assert.ok(!text.includes('\uFFFD'), `${stem}.txt holds a replacement character`);
    }
  });
}

test('sources: every .json is valid UTF-8 with complete, consistent metadata', () => {
  const problems = loadAllPins().flatMap(({ name, meta }) => findPinMetaErrors(meta).map((e) => `${name}: ${e}`));
  assert.deepEqual(problems, []);
});

test('sources: ATTRIBUTION.md lists every pinned revision with its exact row', () => {
  const missing = loadAllPins().filter(({ meta }) => !attribution.includes(formatAttributionRow(meta)));
  assert.deepEqual(missing.map((p) => `${p.name}: ${formatAttributionRow(p.meta)}`), []);
});

test('sources: ATTRIBUTION.md lists no revision that is not pinned', () => {
  const pinned = new Set(loadAllPins().map(({ meta }) => meta.revid));
  const listed = [...attribution.matchAll(/oldid=(\d+)/g)].map((m) => Number(m[1]));
  assert.deepEqual(listed.filter((revid) => !pinned.has(revid)), []);
});
