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
  const shared = await visit();
  await shared.click('#localStart');
  await shared.check('input[value="4"]');
  const names = ['あおい', 'はると', 'こはる', 'そうた'];
  for (const [i, name] of names.entries()) {
    await shared.locator('#localInputs input').nth(i).fill(name);
  }
  await shared.click('#beginLocal');
  await shared.click('#openRound');
  await shared.mouse.move(0, 0);
  await shot(shared, 'screenshot-shared.png');
  await shared.close();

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
  await host.locator('#appToast.show').waitFor({ state: 'hidden' });
  await shot(host, 'screenshot.png');
  console.log('Captured Quiz Buzzer roles, shared keyboard, host and live player');
}).catch(error => { console.error(error); process.exitCode = 1; });
