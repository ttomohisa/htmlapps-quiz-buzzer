'use strict';
// File name retained as the entry point for the two template workflows.
const assert = require('node:assert/strict');
const { engine, run, builds, fits, enterName, offer } = require('./quiz-browser.cjs');
const { multiPlayer } = require('./quiz-peers.cjs');
const { qrPair } = require('./quiz-camera.cjs');

function denyStorage() {
  Object.defineProperty(window, 'localStorage', {
    get() { throw new DOMException('Blocked for offline test', 'SecurityError'); }
  });
}

async function localGame(visit, url, count) {
  const page = await visit({ url, locale: 'en-US', init: count === 3 ? denyStorage : undefined });
  await page.click('#localStart');
  await page.check('input[value="' + count + '"]');
  const inputs = page.locator('#localInputs input:enabled');
  assert.equal(await inputs.count(), count);
  await inputs.first().fill('<b>Jamie</b>');
  await page.click('#beginLocal');
  assert.equal(await page.textContent('.pad:first-child .pad-name'), '<b>Jamie</b>');
  assert.equal(await page.locator('.pad b').count(), 0);
  assert.deepEqual(await page.locator('.pad kbd').allTextContents(), count === 2 ? ['A','L'] : ['A','G','L']);
  assert.equal(await page.locator('.pad:enabled').count(), 0);
  await page.click('#sound');
  assert.equal(await page.getAttribute('#sound', 'aria-pressed'), 'false');
  await page.keyboard.down('a');
  await page.click('#openRound');
  await page.keyboard.down('a'); // a held key generates a repeat event
  await page.keyboard.up('a');
  assert.equal(await page.getAttribute('#hostView','data-phase'), 'open');
  await page.click('#helpButton');
  await page.keyboard.press('a');
  await page.keyboard.press('Escape');
  assert.equal(await page.getAttribute('#hostView','data-phase'), 'open');
  await page.keyboard.press('a');
  await page.keyboard.press('l');
  assert.equal(await page.textContent('#result'), '<b>Jamie</b>');
  await page.click('#judgeWrong');
  await page.click('#openRound');
  await page.keyboard.press('a');
  assert.equal(await page.getAttribute('#hostView','data-phase'), 'open');
  await page.keyboard.press('l');
  await page.click('#judgeCorrect');
  await page.click('#languageButton');
  assert.equal(await page.textContent('.pad:last-child .pad-info'), '1点');
  await page.click('#languageButton');
  assert.equal(await page.textContent('.pad:last-child .pad-info'), '1 pt');
  await page.click('#undoJudge');
  await page.click('#retryRound');
  assert.equal(await page.textContent('.pad:last-child .pad-info'), '0 pts');
  assert.equal(await page.textContent('#round'), 'Question 1');
  await page.click('#openRound');
  await page.click('.pad:last-child');
  await page.click('#judgeCorrect');
  await page.click('#nextRound');
  assert.equal(await page.textContent('#round'), 'Question 2');
  await page.click('#clearScores');
  await page.keyboard.press('Escape');
  assert.equal(await page.textContent('.pad:last-child .pad-info'), '1 pt');
  await page.click('#clearScores');
  await page.click('#appConfirmOk');
  assert.equal(await page.textContent('.pad:last-child .pad-info'), '0 pts');
  assert.equal(await page.textContent('#round'), 'Question 1');
  await page.click('#endGame');
  await page.click('#appConfirmCancel');
  assert.ok(await page.isVisible('#hostView'));
  await page.click('#endGame');
  await page.click('#appConfirmOk');
  await page.click('#localStart');
  assert.equal(await inputs.first().inputValue(), '');
  await page.keyboard.press('Escape');
  if (count === 2) {
    // Some browsers block file storage by default. If available, it only holds preferences.
    const values = await page.evaluate(() => {
      try { return JSON.stringify(localStorage); } catch { return ''; }
    });
    assert.doesNotMatch(values, /Jamie|players|score|round/i);
  }
  await page.close();
}

async function cameraDenied(visit) {
  const page = await visit({ width: 320, height: 568, init: () => {
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => {
      throw new DOMException('No camera', 'NotAllowedError');
    };
  }});
  if (!await page.evaluate(() => typeof RTCPeerConnection === 'function')) {
    await page.click('#joinStart');
    await page.waitForSelector('#appToastMessage');
    assert.ok(await page.isVisible('#homeView'));
  } else {
    await page.click('#joinStart');
    await page.fill('#nickname', '   ');
    await page.click('#manualJoin');
    assert.ok(await page.isVisible('#nameError'));
    await enterName(page, 'はな', false);
    await page.waitForSelector('[data-join-offer-input]');
    await fits(page, 'camera permission denied');
    await page.fill('[data-join-offer-input]', 'bad code');
    await page.click('[data-action="join-use-offer"]');
    await page.waitForFunction(() => document.querySelector('[data-status-text="join"]').textContent.includes('コード'));
    await page.click('#languageButton');
    assert.equal(await page.inputValue('[data-join-offer-input]'), 'bad code');
    await fits(page, 'manual connection EN');
    await page.click('#cancelPair');
    assert.equal(await page.locator('#pairSlot > *').count(), 0);
    await page.click('#hostStart');
    await page.click('#cancelPair');
    assert.ok(await page.isVisible('#homeView'));
  }
  await page.close();
}

async function pairingControls(visit) {
  const page = await visit({ width: 320, height: 568 });
  const code = await offer(page);
  await fits(page, 'invitation');
  assert.ok(!await page.isVisible('#joinLink'), 'Local files cannot create a public join URL');
  await page.click('[data-action="host-fullscreen"]');
  await page.waitForSelector('[data-fullscreen-qr] svg');
  await page.keyboard.press('Escape');
  assert.ok(!await page.isVisible('[data-fullscreen]'));
  await page.click('[data-manual="host"] summary');
  await page.fill('[data-host-answer-input]', 'draft');
  await page.click('#languageButton');
  await fits(page, 'manual host fields EN');
  assert.equal(await page.inputValue('[data-host-answer-input]'), 'draft');
  assert.equal(await page.inputValue('[data-host-offer-code]'), code);
  await page.click('#cancelPair');
  await page.close();
}

run(async visit => {
  await localGame(visit, builds[0], 2);
  await localGame(visit, builds[1], 3);
  await cameraDenied(visit);
  console.log('Quiz Buzzer ' + engine + ' offline workflows, language, keyboard, storage and fallback passed');
  // CI uses Chromium for a real LAN data channel and canvas-backed video.
  // The additional opt-in also runs the multi-peer test on other RTC-capable hosts.
  if (engine === 'chromium' || process.env.BK_TEST_RTC === '1') {
    await pairingControls(visit);
    await multiPlayer(visit);
  }
  if (engine === 'chromium') await qrPair(visit);
}).catch(error => { console.error(error); process.exitCode = 1; });
