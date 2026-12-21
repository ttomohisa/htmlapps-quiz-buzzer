'use strict';

const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const builds = ['index.html', 'index.self-extract.html'].map(name =>
  pathToFileURL(path.join(__dirname, '../dist', name)).href);
const engine = process.env.BK_BROWSER || 'chromium';

async function run(suite) {
  const launcher = require('playwright')[engine];
  const browser = await launcher.launch();
  let hostBrowser;
  const problems = [];
  // browser.newPage creates a fresh isolated context for each host/player.
  async function visit({ url = builds[0], width = 1360, height = 900, locale = 'ja-JP', init, separateHost } = {}) {
    if (separateHost) hostBrowser ??= await launcher.launch();
    const page = await (separateHost ? hostBrowser : browser).newPage({
      viewport: { width, height }, hasTouch: width <= 820, locale, reducedMotion: 'reduce'
    });
    page.setDefaultTimeout(12000);
    page.on('pageerror', error => problems.push(error.message));
    page.on('console', message => { if (message.type() === 'error') problems.push(message.text()); });
    page.on('request', request => {
      if (/^https?:/.test(request.url()) && !request.isNavigationRequest()) problems.push(request.url());
    });
    if (init) await page.addInitScript(init);
    await page.goto(url);
    await page.waitForSelector('body[data-view="home"] #hostStart');
    return page;
  }
  try {
    await suite(visit, browser);
    assert.deepEqual(problems, [], 'Browser errors or unexpected requests');
  } finally {
    await Promise.all([browser.close(), hostBrowser?.close()]);
  }
}

async function fits(page, where) {
  const overflow = await page.evaluate(() => {
    const bad = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('page');
    for (const e of document.querySelectorAll('dialog[open], dialog[open] .dialog-body, button, summary')) {
      if (!e.getClientRects().length) continue;
      const box = e.getBoundingClientRect();
      if (box.left < -1 || box.right > innerWidth + 1 || e.scrollWidth > e.clientWidth + 2)
        bad.push(e.id || e.className || e.tagName);
    }
    return bad;
  });
  assert.deepEqual(overflow, [], where + ' at ' + page.viewportSize().width + 'px');
}

async function enterName(phone, name, manual = true) {
  if (!await phone.isVisible('#nameDialog')) await phone.click('#joinStart');
  await phone.fill('#nickname', name);
  await phone.click(manual ? '#manualJoin' : '#scanJoin');
}

async function offer(host) {
  if (await host.isVisible('#hostStart')) await host.click('#hostStart');
  else if (await host.isVisible('#addPlayer')) await host.click('#addPlayer');
  await host.waitForSelector('[data-qr="host"] svg');
  return host.inputValue('[data-host-offer-code]');
}

async function reply(phone, name, code) {
  await enterName(phone, name);
  await phone.fill('[data-join-offer-input]', code);
  await phone.click('[data-action="join-use-offer"]');
  await phone.click('[data-action="join-create-answer"]');
  await phone.waitForSelector('[data-qr="join"] svg');
  return phone.inputValue('[data-join-answer-code]');
}

async function apply(host, answer) {
  if (!await host.isVisible('[data-host-answer-input]'))
    await host.click('[data-manual="host"] summary');
  await host.fill('[data-host-answer-input]', answer);
  await host.click('[data-action="host-apply-answer"]');
}

async function connected(host, phone) {
  await Promise.all([host.waitForSelector('#hostView'), phone.waitForSelector('#playerView')]);
  assert.equal(await host.locator('#pairSlot textarea').count(), 0);
  assert.equal(await phone.locator('#pairSlot textarea').count(), 0);
}

async function pair(host, phone, name) {
  await apply(host, await reply(phone, name, await offer(host)));
  await connected(host, phone);
}

async function openRound(host, ...phones) {
  await host.click('#openRound');
  await Promise.all(phones.map(phone => phone.waitForSelector('#buzzer:enabled')));
}

module.exports = { builds, engine, run, fits, enterName, offer, reply, apply, connected, pair, openRound };
