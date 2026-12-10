// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { containsQuote, findQuote, normalizeWhitespace, splitQuote } from '../src/core/quotes.js';

const TEXT = 'Four hours later, land was sighted\r\nby a sailor named Rodrigo de Triana  aboard the Pinta.';

test('quotes: whitespace runs, CRLF and NBSP count as one space', () => {
  assert.equal(normalizeWhitespace('  a\r\n\tb  c '), 'a b c');
  assert.ok(containsQuote(TEXT, 'land was sighted by a sailor'));
  assert.ok(containsQuote(TEXT, 'Rodrigo de Triana aboard'));
});

test('quotes: everything else must match exactly', () => {
  assert.ok(!containsQuote(TEXT, 'Land was sighted'));
  assert.ok(!containsQuote(TEXT, 'land was sighted, by a sailor'));
  assert.ok(!containsQuote(TEXT, 'Rodrigo de Triana aboard the Pinta!'));
  assert.ok(!containsQuote(TEXT, '"land was sighted"'));
});

test('quotes: "…" splits a quote into parts that must appear in order', () => {
  assert.deepEqual(splitQuote('Four hours later … the Pinta. …'), ['Four hours later', 'the Pinta.']);
  assert.ok(containsQuote(TEXT, 'Four hours later … aboard the Pinta.'));
  assert.ok(!containsQuote(TEXT, 'aboard the Pinta … Four hours later'));
  assert.ok(!containsQuote(TEXT, 'Four hours later … aboard the Niña.'));
});

test('quotes: empty quotes never match, and findQuote returns the first part index', () => {
  assert.equal(findQuote(TEXT, ''), -1);
  assert.equal(findQuote(TEXT, ' … '), -1);
  assert.equal(findQuote(TEXT, 'hours … Pinta'), 'Four '.length);
});
