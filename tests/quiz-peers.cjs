'use strict';
const assert = require('node:assert/strict');
const { builds, engine, fits, offer, reply, apply, connected, pair, openRound } = require('./quiz-browser.cjs');

async function multiPlayer(visit, { count = 3, url } = {}) {
  // Firefox can suppress a mouse click in another context immediately after
  // a simulated touch. Keep the host's mouse independent of the players.
  const host = await visit({ url, separateHost: engine === 'firefox' });
  const players = [];
  for (let i = 0; i < count; i++) {
    players.push(await visit({
      width: i === 0 ? 320 : 390, height: i === 0 ? 568 : 844,
      locale: i === 1 ? 'en-US' : 'ja-JP', url: url || builds[i % 2]
    }));
  }
  const [first, second] = players;
  const staleReply = await reply(first, 'こはる', await offer(host));
  await apply(host, staleReply);
  await connected(host, first);
  await offer(host);
  await apply(host, staleReply);
  await host.waitForFunction(() => document.querySelector('#appToastMessage').textContent.includes('コード'));
  assert.ok(await host.isVisible('#pairView'), 'Old reply must not consume an invitation');
  await host.click('#cancelPair');
  assert.equal(await host.locator('#hostPlayers li').count(), 1);
  for (const [i, phone] of players.entries()) {
    if (i === 0) continue;
    await pair(host, phone, i === 1 ? 'こはる' : 'Player ' + (i + 1));
    assert.equal(await host.locator('#hostPlayers li').count(), i + 1);
  }
  assert.equal(await second.textContent('#myName'), 'こはる (2)');
  assert.equal(await host.isVisible('#addPlayer'), count < 8);
  await first.waitForFunction(n => document.querySelectorAll('#playerList li').length === n, count);
  await fits(host, 'host roster');
  const buzzer = first.locator('#buzzer');
  const color = () => buzzer.evaluate(b => getComputedStyle(b).backgroundColor);
  const standby = await color();
  assert.ok(await buzzer.isDisabled());
  await first.tap('.player-scores summary');
  await first.locator('#playerList li').last().scrollIntoViewIfNeeded();
  assert.ok(await first.isVisible('.player-scores[open]'));
  await openRound(host, ...players);
  assert.equal(await first.locator('.player-scores[open]').count(), 0);
  await fits(first, 'small phone, armed');
  const live = await color();
  assert.notEqual(live, standby);
  const target = await buzzer.boundingBox();
  assert.ok(Math.abs(target.width - target.height) < 1, 'The live phone button is round');
  assert.ok(target.width >= 200 && target.height >= 140 && target.y >= 0 &&
    target.y + target.height <= first.viewportSize().height + 1, 'The entire live buzzer fits on a small phone');
  // All fingers aim at the armed button. A slower input may land after the
  // host has already locked it. A locator would then wait for the next round.
  const taps = await Promise.all(players.map(async phone => {
    const box = await phone.locator('#buzzer').boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    assert.ok(x > 0 && x < phone.viewportSize().width && y > 0 && y < phone.viewportSize().height);
    return () => phone.touchscreen.tap(x, y);
  }));
  await Promise.all(taps.map(tap => tap()));
  await host.waitForSelector('#judgeWrong');
  await Promise.all(players.map(phone => phone.waitForSelector('#playerView[data-phase="locked"]')));
  assert.ok(await buzzer.isDisabled());
  assert.notEqual(await color(), live);
  const winner = await host.textContent('#result');
  assert.equal(await host.locator('#hostPlayers li.is-winner').count(), 1);
  const claims = await Promise.all(players.map(phone => phone.isVisible('.own-answer #buzzer')));
  assert.equal(claims.filter(Boolean).length, 1);
  const fastest = players[claims.indexOf(true)];
  assert.equal(await fastest.textContent('#myName'), winner);
  const others = players.filter(p => p !== fastest);
  assert.match(await fastest.textContent('#playerResult'), /あなたの番です|Your turn/);
  assert.match(await fastest.textContent('#buzzLabel'), /解答権を獲得|You’re first/);
  const time = await fastest.textContent('#buzzTime span');
  assert.equal(parseFloat(time), parseFloat(await host.textContent('#resultSub')));
  for (const other of others) {
    assert.ok((await other.textContent('#playerResult')).includes(winner));
    assert.ok(!await other.isVisible('#buzzTime'));
  }
  await host.click('#judgeWrong');
  await fastest.waitForSelector('#playerView[data-phase="miss"]');
  assert.ok(await fastest.isVisible('#buzzMark'));
  assert.ok(!await fastest.isVisible('#buzzTime'));
  await host.click('#undoJudge');
  await host.click('#judgeWrong');
  await openRound(host, ...others);
  await fastest.waitForSelector('#playerView[data-phase="open"]');
  assert.equal(await fastest.isEnabled('#buzzer'), false);
  await others[0].keyboard.press('Space');
  await host.waitForSelector('#judgeCorrect');
  assert.equal(await host.textContent('#result'), await others[0].textContent('#myName'));
  await host.click('#judgeCorrect');
  await others[0].waitForSelector('#playerView[data-phase="correct"]');
  assert.match(await others[0].textContent('#myPoints'), /^1/);
  assert.ok(await others[0].isVisible('#buzzMark'));
  await host.click('#quickNext');
  await Promise.all(players.map(phone => phone.waitForSelector('#buzzer:enabled')));
  assert.equal(await first.textContent('#playerRound'), '第2問');
  assert.deepEqual(await buzzer.boundingBox(), target, 'Opening the next question restores the same target');
  await first.tap('#buzzer');
  await host.waitForSelector('#judgeCorrect');
  await host.click('#judgeCorrect');
  await host.click('#nextRound');
  await first.waitForSelector('#playerView[data-phase="ready"]');
  const score = await first.textContent('#myPoints');
  assert.match(score, /^[12]点$/);
  await first.tap('#playerFull');
  await first.waitForSelector('body.expanded #buzzer');
  assert.equal(await first.getAttribute('#playerFull', 'aria-pressed'), 'true');
  await fits(first, 'expanded player');
  await first.tap('#playerFull');
  await first.waitForSelector('body:not(.expanded) #buzzer');
  assert.equal(await first.textContent('#myPoints'), score);
  await first.tap('#leave');
  await first.tap('#appConfirmOk');
  await host.waitForSelector('#hostPlayers li[data-seat="1"].is-offline');
  await host.click('#hostPlayers [data-seat="1"] .manage-seat');
  await host.click('#pairAgain');
  await pair(host, first, '別の端末');
  assert.equal(await first.textContent('#myName'), 'こはる');
  assert.equal(await first.textContent('#myPoints'), score);
  assert.equal(await first.textContent('#mySeat'), '1');
  await host.click('#hostPlayers [data-seat="2"] .manage-seat');
  await host.click('#removePlayer');
  await host.click('#appConfirmOk');
  await second.waitForSelector('#rejoin');
  assert.equal(await host.locator('#hostPlayers li').count(), count - 1);
  await host.click('#endGame');
  await host.click('#appConfirmOk');
  await first.waitForSelector('#rejoin');
  assert.ok(await host.isVisible('#homeView'));
  await Promise.all([host, ...players].map(p => p.close()));
  console.log(count + ' real WebRTC players, simultaneous taps, exclusion, scoring, reconnect and exit passed');
}

module.exports = { multiPlayer };
