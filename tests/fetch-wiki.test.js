// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildApiUrl, buildArticleUrl, buildPinMeta, formatAttributionRow, parseArgs, readApiPage,
} from '../tools/fetch-wiki.js';

test('fetch-wiki: builds article URLs like the pinned ones', () => {
  assert.equal(buildArticleUrl('Niña (ship)'), 'https://en.wikipedia.org/wiki/Ni%C3%B1a_%28ship%29');
  assert.equal(buildArticleUrl('Taíno'), 'https://en.wikipedia.org/wiki/Ta%C3%ADno');
  assert.equal(
    buildArticleUrl('Voyages of Christopher Columbus'),
    'https://en.wikipedia.org/wiki/Voyages_of_Christopher_Columbus',
  );
});

test('fetch-wiki: asks for plain text with wiki-style headings and the revision id', () => {
  const params = new URL(buildApiUrl('Lombard (gun)')).searchParams;
  assert.equal(params.get('titles'), 'Lombard (gun)');
  assert.equal(params.get('prop'), 'extracts|revisions');
  assert.equal(params.get('explaintext'), '1');
  assert.equal(params.get('exsectionformat'), 'wiki');
  assert.equal(params.get('rvprop'), 'ids|timestamp');
});

test('fetch-wiki: reads the page and builds the pin metadata', () => {
  const response = {
    query: { pages: [{ title: 'Lombard (gun)', extract: 'A lombard …', revisions: [{ revid: 42, timestamp: 'T' }] }] },
  };
  const { meta, text } = readApiPage(response);
  assert.equal(text, 'A lombard …');
  assert.deepEqual(meta, buildPinMeta('Lombard (gun)', 42, 'T'));
  assert.deepEqual(Object.keys(meta), ['title', 'revid', 'timestamp', 'url', 'oldid_url', 'license']);
  assert.equal(meta.oldid_url, 'https://en.wikipedia.org/w/index.php?oldid=42');
  assert.equal(formatAttributionRow(meta), `| [Lombard (gun)](${meta.url}) | [42](${meta.oldid_url}) | T |`);
});

test('fetch-wiki: rejects missing pages and empty text', () => {
  assert.throws(() => readApiPage({ query: { pages: [{ title: 'X', missing: true }] } }), /No such article/);
  assert.throws(() => readApiPage({ query: { pages: [{ title: 'X', extract: ' ', revisions: [{}] }] } }), /No text/);
  assert.throws(() => readApiPage({}), /No such article/);
});

test('fetch-wiki: parses arguments and guards names', () => {
  assert.deepEqual(parseArgs(['columbus', 'santa-maria', 'Santa María (ship)']), {
    article: 'columbus', stem: 'santa-maria', title: 'Santa María (ship)', force: false,
  });
  assert.equal(parseArgs(['--force', 'columbus', 'x', 'X']).force, true);
  assert.throws(() => parseArgs(['columbus', 'x']), /Usage/);
  assert.throws(() => parseArgs(['../etc', 'x', 'X']), /lower-case/);
  assert.throws(() => parseArgs(['columbus', 'Santa_Maria', 'X']), /lower-case/);
});
