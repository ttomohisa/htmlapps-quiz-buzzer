'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {previewTarget, verifyHTML} = require('../.github/scripts/preview-browser.cjs');

const html = Buffer.from('<title>Pomodoro Timer</title>');
const digest = createHash('sha256').update(html).digest('hex');
const name = 'r42-pr-20';
const url = 'https://r42-pr-20-bk-previews.ttomohisa.workers.dev';

test('the public browser only opens the deployed PR on the shared preview origin', () => {
  assert.equal(previewTarget(url, name, digest), url + '/');
  for (const invalid of [url.replace('https:', 'http:'), url + '.example.org', url + '/other',
    url + '?x', url.replace('r42', 'r41'), url.replace('pr-20', 'pr-21'), url.replace('//', '//user@')]) {
    assert.throws(() => previewTarget(invalid, name, digest));
  }
  assert.throws(() => previewTarget(url, 'r42-pr-20/..', digest));
  assert.throws(() => previewTarget(url, name, ''));
});

test('HTTP 200 on a previous deployment, a blank page or an error document cannot pass', () => {
  verifyHTML(200, html, digest);
  assert.throws(() => verifyHTML(404, html, digest), /404/);
  for (const body of ['', '<title>Previous revision</title>', 'Error']) {
    assert.throws(() => verifyHTML(200, Buffer.from(body), digest), /digest/);
  }
});
