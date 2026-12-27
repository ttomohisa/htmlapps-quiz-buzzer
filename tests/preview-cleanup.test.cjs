'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { resolve, remove } = require('../.github/scripts/preview-cleanup.cjs');

const repo = { id: 42, full_name: 'owner/tool', default_branch: 'main' };
const head = 'a'.repeat(40);
const merge = 'b'.repeat(40);
const config = { CLOUDFLARE_ACCOUNT_ID: '1'.repeat(32), CLOUDFLARE_API_TOKEN: 'fixture' };

function fixture(t, manual = false) {
  const run = { path: '.github/workflows/preview-closed.yml', event: 'pull_request',
    conclusion: 'success', repository: repo, head_repository: repo, head_sha: head,
    display_title: 'Close preview for PR 20', pull_requests: [] };
  const context = { eventName: manual ? 'workflow_dispatch' : 'workflow_run', ref: 'refs/heads/main',
    repo: { owner: 'owner', repo: 'tool' }, payload: { repository: repo,
      ...(manual ? { inputs: { pr_number: '20' } } : { workflow_run: run }) } };
  const pr = { number: 20, state: 'closed', base: { ref: 'main', repo }, head: { sha: head, repo },
    merged: true, merge_commit_sha: merge };
  const github = { rest: { pulls: { get: async ({ owner, repo, pull_number }) => {
    assert.deepEqual([owner, repo, pull_number], ['owner', 'tool', 20]);
    return { data: pr };
  } } } };
  const requests = [];
  const http = t.mock.method(globalThis, 'fetch', async (url, options) => {
    requests.push([String(url), options.method, options.redirect]);
    return Response.json({ success: true, errors: [] });
  });
  return { args: { context, github, core: { info() {}, notice() {}, warning() {} } }, run, pr, context, requests, http };
}

for (const mode of ['merged', 'merge SHA', 'closed without merging', 'manual retry']) {
  test('delete exactly the closed PR preview for ' + mode, async t => {
    const { args, run, pr, requests } = fixture(t, mode === 'manual retry');
    if (mode === 'merge SHA') run.head_sha = merge;
    if (mode === 'closed without merging') pr.merged = false;
    const number = await resolve(args);
    assert.equal(number, '20');
    await remove(args, number, config);
    assert.deepEqual(requests, [[
      'https://api.cloudflare.com/client/v4/accounts/11111111111111111111111111111111/workers/workers/bk-previews/previews/r42-pr-20',
      'DELETE', 'error'
    ]]);
  });
}

test('a PR reopened while deployment holds the lock keeps its preview', async t => {
  const { args, pr, requests } = fixture(t);
  const number = await resolve(args);
  pr.state = 'open';
  await remove(args, number, config);
  assert.deepEqual(requests, []);
});

test('extra preview bases require explicit approval from the trusted workflow', async t => {
  const { args, pr, requests } = fixture(t);
  pr.base.ref = 'feat/tool';
  assert.equal(await resolve(args), '');
  const env = { ...config, ALLOWED_BASE_BRANCHES: '["main","feat/tool"]' };
  const number = await resolve(args, env);
  assert.equal(number, '20');
  await remove(args, number, env);
  assert.equal(requests.length, 1);
  pr.base.ref = 'feat';
  assert.equal(await resolve(args, env), '');
  await assert.rejects(resolve(args, { ALLOWED_BASE_BRANCHES: '"main,feat/tool"' }));
});

test('skip a stale, forked, retargeted or mismatched PR even on retry', async t => {
  const { args, pr, requests } = fixture(t);
  const original = structuredClone(pr);
  for (const change of [{ number: 21 }, { state: 'open' }, { head: { repo: null, sha: head } },
    { head: { repo: { ...repo, id: 99 }, sha: head } }, { head: { repo, sha: 'c'.repeat(40) } },
    { base: { repo, ref: 'other' } }, { base: { repo: { ...repo, id: 1 }, ref: 'main' } }]) {
    Object.assign(pr, original, change);
    assert.equal(await resolve(args), '');
    await remove(args, '20', config);
  }
  assert.deepEqual(requests, []);
});

test('reject untrusted signals and mismatched locks before deletion', async t => {
  const { args, run, requests } = fixture(t);
  const original = structuredClone(run);
  for (const change of [{ path: '.github/workflows/another.yml' }, { event: 'push' },
    { conclusion: 'failure' }, { display_title: 'Close preview for PR 20 extra' },
    { repository: { ...repo, id: 99 } }, { head_repository: null }, { head_sha: '' }]) {
    Object.assign(run, original, change);
    await assert.rejects(resolve(args));
  }
  Object.assign(run, original);
  await assert.rejects(remove(args, '21', config));
  assert.deepEqual(requests, []);
});

test('manual cleanup only accepts a canonical positive PR number on main and respects reopen', async t => {
  const { args, context, pr, requests } = fixture(t, true);
  for (const bad of ['0', '01', '1e2', '2/3', '20' + '\n', '9007199254740992', '', '-1']) {
    context.payload.inputs.pr_number = bad;
    await assert.rejects(resolve(args));
  }
  context.payload.inputs.pr_number = '20';
  pr.state = 'open';
  await remove(args, '20', config);
  context.ref = 'refs/heads/feature';
  await assert.rejects(resolve(args));
  assert.deepEqual(requests, []);
});

test('only Cloudflare Preview not found is idempotent', async t => {
  const { args, http } = fixture(t);
  const missing = { code: 10025, message: 'Preview not found.' };
  http.mock.mockImplementation(async () => Response.json({ success: false, errors: [missing] }, { status: 404 }));
  await remove(args, '20', config);
  for (const [status, errors] of [[401, [missing]], [403, []], [404, [{ code: 7003 }]],
    [404, [missing, { code: 10000 }]], [429, []], [500, []], [200, []]]) {
    http.mock.mockImplementation(async () => Response.json({ success: false, errors }, { status }));
    await assert.rejects(remove(args, '20', config));
  }
  http.mock.mockImplementation(async () => { throw new Error('Network failed'); });
  await assert.rejects(remove(args, '20', config), /Network failed/);
});

test('unconfigured automatic runs skip, incomplete credentials and unconfigured manual retries fail', async t => {
  const { args, requests } = fixture(t);
  await remove(args, '20', {});
  await assert.rejects(remove(args, '20', { ...config, CLOUDFLARE_API_TOKEN: '' }));
  await assert.rejects(remove(args, '20', { ...config, CLOUDFLARE_ACCOUNT_ID: '../' }));
  args.context.eventName = 'workflow_dispatch';
  args.context.payload.inputs = { pr_number: '20' };
  await assert.rejects(remove(args, '20', {}));
  assert.deepEqual(requests, []);
});
