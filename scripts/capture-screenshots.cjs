'use strict';
// Capture a real round. The host and four isolated player contexts communicate
// through the same WebRTC data channels used during a quiz.
const path = require('node:path');
const { run, pair, openRound } = require('../tests/quiz-browser.cjs');

const shot = (page, name) => page.screenshot({
  path: path.join(__dirname, '../assets', name), animations: 'disabled'
});

run(async visit => {
  const host = await visit();
  await shot(host, 'screenshot-home.png');
  const names = ['あおい', 'はると', 'こはる', 'そうた'];
  for (const [width, height, count, suffix] of [[1360, 900, 4, ''], [390, 844, 4, '-mobile'], [412, 732, 3, '-three']]) {
    const shared = await visit({ width, height });
    await shared.click('#localStart');
    await shared.check('input[value="' + count + '"]');
    if (count === 4) {
      for (const [i, name] of names.entries()) {
        await shared.locator('#localInputs input').nth(i).fill(name);
      }
    }
    await shared.click('#beginLocal');
    await shared.click('#openRound');
    if (count === 3) {
      await shared.tap('.pad:nth-child(2)');
      await shared.tap('#judgeCorrect');
      await shared.tap('#quickNext');
    }
    await shared.mouse.move(0, 0);
    await shared.waitForFunction(() => parseFloat(document.querySelector('#elapsed').textContent) >= .5);
    await shot(shared, 'screenshot-shared' + suffix + '.png');
    if (count === 3) {
      await shared.tap('.pad:last-child');
      await shared.waitForSelector('#judgeCorrect');
      await shot(shared, 'screenshot-shared-three-answer.png');
    }
    await shared.close();
  }

  const players = [];
  for (const name of names) {
    const phone = await visit({ width: 390, height: 844 });
    if (!players.length) await shot(phone, 'screenshot-home-mobile.png');
    await pair(host, phone, name);
    players.push(phone);
  }
  for (const id of [1, 2, 0, 2, 0, 2]) {
    await openRound(host, ...players);
    await players[id].tap('#buzzer');
    await host.click('#judgeCorrect');
    await host.click('#nextRound');
  }
  await openRound(host, ...players);
  await host.mouse.move(0, 0);
  await shot(players[1], 'screenshot-mobile.png');
  await players[1].tap('#buzzer');
  await host.waitForSelector('#judgeCorrect');
  await players[1].waitForSelector('#playerView.own-answer[data-phase="locked"]');
  await shot(players[1], 'screenshot-answer.png');
  await host.locator('#appToast.show').waitFor({ state: 'hidden' });
  await shot(host, 'screenshot.png');
  await host.click('#languageButton');
  await host.mouse.move(0, 0);
  await shot(host, 'screenshot-en.png');
  await host.click('#languageButton');
  await host.click('#judgeCorrect');
  await host.mouse.move(0, 0);
  await shot(host, 'screenshot-result.png');
  console.log('Captured Quiz Buzzer roles, shared keyboard, host, buzzer, first player and result');
}).catch(error => { console.error(error); process.exitCode = 1; });
