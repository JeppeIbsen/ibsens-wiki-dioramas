// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { findQuoteErrors, parseChecklist, splitTableRow, unwrapQuote } from '../src/core/checklist.js';
import { REPO_ROOT, listArticles, listChecklists, loadSources, readUtf8Strict } from './helpers/repo.js';

for (const article of listArticles()) {
  const sources = loadSources(article);
  const files = listChecklists(article);

  test(`checklists (${article}): every file follows the format`, () => {
    const problems = files.flatMap((f) => parseChecklist(readUtf8Strict(f)).errors.map((e) => `${basename(f)} ${e}`));
    assert.deepEqual(problems, []);
  });

  test(`checklists (${article}): every quote is verbatim in its source`, (t) => {
    const checklists = files.map((f) => ({ name: basename(f), list: parseChecklist(readUtf8Strict(f)) }));
    const problems = checklists.flatMap(({ name, list }) => findQuoteErrors(list.items, sources).map((e) => `${name} ${e}`));
    assert.deepEqual(problems, []);
    const count = checklists.reduce((sum, c) => sum + c.list.items.length, 0);
    t.diagnostic(`${count} quotes verified in ${files.length} checklists`);
  });
}

test('checklists: a valid file parses into items, bullets and conflicts', () => {
  const md = [
    '# Lombard checklist', '', 'Scale: 10 px.', '', '## Items', '',
    '| id | item | draw | source | quote |', '|----|------|------|--------|-------|',
    '| tube | tube | "smoothbore" tube | lombard | "a "smoothbore" cannon" |', '',
    '## Not stated', '', '- mount → a low block', '',
    '## Conflicts', '', '| topic | main says | other source says | resolution |',
    '|-------|-----------|-------------------|------------|', '| a | b | c | d |',
  ].join('\r\n');
  const list = parseChecklist(md);
  assert.deepEqual(list.errors, []);
  assert.equal(list.title, 'Lombard');
  assert.equal(list.scale, '10 px.');
  assert.deepEqual(list.items[0], { id: 'tube', item: 'tube', draw: '"smoothbore" tube', source: 'lombard', quote: 'a "smoothbore" cannon', line: 9 });
  assert.deepEqual(list.notStated, ['mount → a low block']);
  assert.deepEqual(list.conflicts, [{ topic: 'a', main: 'b', other: 'c', resolution: 'd', line: 19 }]);
});

test('checklists: cell helpers', () => {
  assert.deepEqual(splitTableRow('| a | b c |  d|'), ['a', 'b c', 'd']);
  assert.equal(unwrapQuote('"x "y" z"'), 'x "y" z');
  assert.equal(unwrapQuote('“x”'), null);
  assert.equal(unwrapQuote('""'), null);
});

test('checklists: the broken fixture fails with every planted error', () => {
  const md = readFileSync(join(REPO_ROOT, 'tests', 'fixtures', 'broken-checklist.md'), 'utf8');
  const list = parseChecklist(md);
  const errors = [...list.errors, ...findQuoteErrors(list.items, loadSources('columbus'))].join('\n');
  const expected = [
    /sections must be Items, Not stated, Conflicts in that order/,
    /line 10: tube\.misquote: not verbatim in lombard/,
    /line 11: tube\.order: not verbatim in lombard/,
    /line 12: tube\.source: unknown source "lombard-gun"/,
    /line 13: quote must be wrapped in plain double quotes/,
    /line 14: id "Tube_Bad" is not a lower-case dot path/,
    /line 15: duplicate id "tube\.ok"/,
    /line 16: expected 5 cells, found 4/,
    /line 26: "Not stated" holds only "- " bullets/,
  ];
  for (const pattern of expected) assert.match(errors, pattern);
  assert.doesNotMatch(errors, /line 9:/, 'the one good row must pass');
});
