'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../src/quiz.js'), 'utf8');
const Q = vm.runInNewContext(source + '\nQuiz', { crypto: require('node:crypto').webcrypto });

function table(n = 2) {
  const game = Q.create();
  for (let i = 1; i <= n; i++) Q.add(game, 'Player ' + i);
  return game;
}

test('Seats, identifiers, visible names and availability stay bounded', () => {
  const game = Q.create();
  assert.equal(Q.canOpen(game), false);
  for (const bad of [undefined, 1, {}, '   ', '\u202e\u200b\n']) assert.equal(Q.add(game, bad), null);
  assert.equal(Q.cleanName('  ねこ   A\u202e '), 'ねこ A');
  for (let id = 1; id <= 8; id++) {
    const p = Q.add(game, '🐈'.repeat(40));
    assert.equal(p.id, id);
    assert.equal(Array.from(p.name).length, 16);
    p.online = false;
  }
  assert.equal(new Set(game.players.map(p => p.name)).size, 8);
  assert.equal(Q.add(game, 'ninth'), null);
  assert.equal(Q.canOpen(game), false);
  assert.equal(Q.remove(game, 4), true);
  assert.equal(Q.add(game, 'new').id, 4);
  assert.equal(Q.canOpen(game), true);
});

test('Only the first eligible callback of an opening can acquire the lock', () => {
  const game = table(8);
  assert.equal(Q.buzz(game, 1, '', 12), false);
  for (let i = 0; i < 500; i++) {
    assert.ok(Q.open(game, 100));
    const turn = game.turn;
    assert.equal(Q.remove(game, 1), false);
    assert.equal(Q.add(game, 'late'), null);
    assert.equal(Q.buzz(game, 0, turn, 110), false);
    assert.equal(Q.buzz(game, 1, 'stale', 110), false);
    const ids = Array.from({ length: 8 }, (_, j) => (i + j) % 8 + 1);
    const wins = ids.concat(ids).filter(id => Q.buzz(game, id, turn, 451.8));
    assert.deepEqual(wins, [ids[0]]);
    assert.equal(game.answer, ids[0]);
    assert.equal(game.elapsed, 352);
    assert.equal(Q.open(game, 460), false);
    assert.ok(Q.judge(game, true));
    assert.equal(Q.judge(game, true), false);
    assert.equal(Q.prepare(game, false), false);
    assert.ok(Q.prepare(game, true));
  }
  assert.equal(game.players.reduce((sum, p) => sum + p.score, 0), 500);
  assert.equal(game.round, 501);
  assert.ok(Q.resetScores(game));
  assert.ok(game.players.every(p => p.score === 0));
  assert.equal(game.round, 1);
});

test('A miss excludes only that player, reopens reject delayed presses and undo is reversible', () => {
  const game = table(3);
  Q.open(game, 5);
  const previous = game.turn;
  Q.find(game, 1).online = false;
  assert.equal(Q.buzz(game, 1, previous, 7), false);
  assert.ok(Q.buzz(game, 2, previous, 8));
  Q.judge(game, false);
  assert.ok(Q.find(game, 2).out);
  assert.ok(Q.undo(game));
  assert.equal(Q.find(game, 2).out, false);
  assert.equal(Q.undo(game), false);
  assert.ok(Q.judge(game, false));
  assert.ok(Q.open(game, 60));
  assert.notEqual(game.turn, previous);
  assert.equal(Q.buzz(game, 3, previous, 99), false);
  assert.equal(Q.buzz(game, 2, game.turn, 99), false);
  assert.ok(Q.buzz(game, 3, game.turn, 100));
  assert.ok(Q.judge(game, false));
  assert.equal(Q.canOpen(game), false);
  assert.equal(Q.resetScores(game), false);
  Q.find(game, 1).online = true;
  assert.ok(Q.open(game, 200));
  assert.ok(Q.buzz(game, 1, game.turn, 321));
  assert.ok(Q.judge(game, true));
  assert.ok(Q.undo(game));
  assert.equal(Q.find(game, 1).score, 0);
  assert.ok(Q.prepare(game, false));
  assert.equal(game.round, 1);
  assert.ok(game.players.every(Q.eligible));
  assert.equal(game.turn, '');
});

test('Messages are bounded. Snapshots validate game, identities, scores and phases', () => {
  const game = table();
  for (const data of [null, 1, {}, 'null', '{}', 'oops', '[]', '{"v":2,"type":"buzz"}',
    JSON.stringify({v:1,type:'buzz',junk:'x'.repeat(4050+46)})]) assert.equal(Q.parse(data), null);
  function validState() {
    const state = Q.snapshot(game, 1);
    const received = Q.parse(JSON.stringify({ ...state, extra: 'untrusted' }));
    assert.deepEqual(Q.readState(received), state);
    return state;
  }
  const ready = validState();
  assert.equal(Q.readState(null), null);
  const p = ready.players[0];
  for (const bad of [{v:0}, {me:3}, {round:0}, {turn:1}, {phase:'invalid'}, {answer:1}, {elapsed:-1},
    {players:[]}, {players:[p,p]}, {players:[null]}, {players:[{...p, name:[]} ]},
    {players:[{...p,score:1.1}]}, {players:[{...p,online:1}]}, {players:[{...p,out:'true'}]}])
    assert.equal(Q.readState({...ready, ...bad}), null);
  Q.open(game, 1);
  const open = validState();
  assert.equal(Q.readState({...open, turn:''}), null);
  Q.buzz(game, 2, game.turn, 50);
  assert.equal(Q.readState({...validState(), answer:null}), null);
  Q.judge(game, false);
  validState();
  Q.undo(game);
  Q.judge(game, true);
  validState();
  assert.equal(ready.players[1].score, 0, 'snapshots must not be live objects');
});


test('Opening the next question is atomic, keeps scores and gives everyone a fresh turn', () => {
  const game = table();
  function rejectAdvance() {
    const previous = Q.snapshot(game, 1);
    assert.equal(Q.canStartNext(game), false);
    assert.equal(Q.startNext(game, 11), false);
    assert.deepEqual(Q.snapshot(game, 1), previous);
  }
  rejectAdvance();
  Q.open(game, 10);
  const stale = game.turn;
  rejectAdvance();
  Q.buzz(game, 1, stale, 15);
  rejectAdvance();
  Q.judge(game, false);
  rejectAdvance(); // Player 2 is still eligible for this question.
  Q.open(game, 20);
  Q.buzz(game, 2, game.turn, 25);
  Q.judge(game, true);
  assert.ok(Q.canStartNext(game));
  assert.ok(Q.startNext(game, 100));
  assert.equal(game.phase, 'open');
  assert.equal(game.round, 2);
  assert.equal(game.answer, null);
  assert.equal(game.elapsed, 0);
  assert.ok(game.players.every(Q.eligible));
  assert.equal(Q.find(game, 2).score, 1);
  assert.equal(Q.undo(game), false);
  assert.equal(Q.buzz(game, 1, stale, 101), false);
  rejectAdvance();
  assert.ok(Q.buzz(game, 1, game.turn, 227));
  assert.equal(game.elapsed, 127);
  assert.ok(Q.judge(game, false));
  assert.ok(Q.open(game, 230));
  assert.ok(Q.buzz(game, 2, game.turn, 240));
  assert.ok(Q.judge(game, false));
  assert.ok(Q.canStartNext(game));
  for (const p of game.players) p.online = false;
  rejectAdvance();
  Q.find(game, 1).online = true;
  assert.ok(Q.startNext(game, 400));
  assert.equal(game.round, 3);
  assert.equal(Q.find(game, 2).score, 1);
  assert.ok(Q.eligible(Q.find(game, 1)));
  assert.equal(Q.eligible(Q.find(game, 2)), false);
  assert.ok(game.players.every(p => !p.out));
});
