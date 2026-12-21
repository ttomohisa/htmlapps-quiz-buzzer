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
  const players = [];
  for (const name of ['あおい', 'はると', 'こはる', 'そうた']) {
    const phone = await visit({ width: 390, height: 844 });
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
  await shot(players[1], 'screenshot-mobile.png');
  await players[1].tap('#buzzer');
  await host.waitForSelector('#judgeCorrect');
  await host.locator('#appToast.show').waitFor({ state: 'hidden' });
  await shot(host, 'screenshot.png');
  console.log('Captured Quiz Buzzer roles, host and live player');
}).catch(error => { console.error(error); process.exitCode = 1; });
