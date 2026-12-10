// @ts-check
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { REPO_ROOT, lookupMimeType, resolveSafePath } from '../tools/serve.js';

test('serve: maps URLs to files inside the repo', () => {
  assert.equal(resolveSafePath(REPO_ROOT, '/'), REPO_ROOT);
  assert.equal(resolveSafePath(REPO_ROOT, '/src/main.js?v=1'), join(REPO_ROOT, 'src', 'main.js'));
  assert.equal(resolveSafePath(REPO_ROOT, '/Ta%C3%ADno.txt'), join(REPO_ROOT, 'Taíno.txt'));
});

test('serve: keeps dot segments inside the repo', () => {
  assert.equal(resolveSafePath(REPO_ROOT, '/../package.json'), join(REPO_ROOT, 'package.json'));
  assert.equal(resolveSafePath(REPO_ROOT, '/%2e%2e/a/../../b'), join(REPO_ROOT, 'b'));
});

test('serve: refuses encoded escapes, backslashes and NUL', () => {
  for (const url of ['/..%2F..%2Fsecret', '/a/%2E%2E%2F%2E%2E%2F..%2Fx', '/..%5C..%5Cwin.ini', '/%00']) {
    assert.equal(resolveSafePath(REPO_ROOT, url), null, url);
  }
});

test('serve: refuses malformed escapes', () => {
  assert.equal(resolveSafePath(REPO_ROOT, '/%E0%A4%A'), null);
});

test('serve: sends module-friendly MIME types', () => {
  assert.match(lookupMimeType('a/b/main.js'), /^text\/javascript/);
  assert.match(lookupMimeType('main.JSON'), /^application\/json/);
  assert.equal(lookupMimeType('font.woff2'), 'font/woff2');
  assert.equal(lookupMimeType('blob.bin'), 'application/octet-stream');
});
