// This script runs inside the shell's private scope, after the translations and Quiz.
const all = selector => Array.from(document.querySelectorAll(selector));
const t = (key, values = {}) => translate(key).replace(/\{(\w+)\}/g, (_, k) => values[k] ?? '');
const label = (selector, text) => {
  const element = $(selector);
  if (element.textContent !== text) element.textContent = text;
};
const show = (selector, on) => $(selector).toggleAttribute('hidden', !on);
const icon = (selector, name) => $(selector).querySelector('use').setAttribute('href', '#i-' + name);
const make = (tag, className, text) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};
const click = (selector, listener) => $(selector).addEventListener('click', listener);
const warn = message => showToast(message, { tone: 'warning', duration: 6000 });
const pointLabel = n => language === 'en' && n === 1 ? '1 pt' : t('points', { n });
const nameLabel = n => t('defaultName', { n });
const stamp = ms => t('time', { time: (ms / 1000).toFixed(3) });
const dialogOpen = () => Boolean($('dialog[open]'));
const ask = (title, message, confirmLabel) => AppConfirm.ask({ title, message, confirmLabel, tone: 'danger' });
const soundKey = APP_CONFIG.slug + ':sound';
const channelLabel = 'quiz-buzzer-v1';

let view = 'home', mode = '', game = null, me = null;
let pending = null, client = null, editingSeat = null;
let sound = readStorage(soundKey) !== 'off', audio = null;
let buzzPending = '', ackTimer = 0, overdue = false;
const peers = new Map(); // One independent pairing controller per host seat.

function displayView(next, focus = '') {
  view = next;
  document.body.dataset.view = next;
  for (const section of all('main > .view')) section.hidden = section.id !== next + 'View';
  AppToast.dismiss();
  // In landscape use the entire short viewport for the controls. The header
  // remains available by scrolling back up.
  const compact = ['host', 'player'].includes(next) && matchMedia('(max-height:500px) and (min-width:540px)').matches;
  window.scrollTo({ left: 0, top: compact ? $('.app-header').offsetHeight : 0, behavior: 'instant' });
  if (focus) $(focus)?.focus({ preventScroll: true });
}

for (const dialog of all('dialog.setup')) {
  dialog.querySelector('[data-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => {
    if (e.target !== dialog) return;
    const box = dialog.getBoundingClientRect();
    if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) dialog.close();
  });
}
function openDialog(id) {
  $(id).showModal();
  $(id).querySelector('.dialog-body').scrollTop = 0;
}

function updateTools() {
  const expanded = document.body.classList.contains('expanded');
  for (const [selector, name, text, on] of [
    ['#sound', sound ? 'sound' : 'mute', t(sound ? 'soundOn' : 'soundOff'), sound],
    ['#full', expanded ? 'shrink' : 'expand', t(expanded ? 'collapse' : 'expand'), expanded]
  ]) {
    icon(selector, name);
    label(selector + ' span', text);
    $(selector).setAttribute('aria-label', text);
    $(selector).setAttribute('aria-pressed', String(on));
    $(selector).title = text;
  }
}

function audioFailed() {
  if (!sound) return;
  sound = false;
  updateTools();
  warn(t('soundUnavailable'));
}
function unlockAudio() {
  if (!sound) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume().catch(audioFailed);
  } catch { audioFailed(); }
}
function chime(event) {
  if (!sound || !audio) return;
  const tones = {
    open: [[659, 0, .09]],
    buzz: [[988, 0, .14], [1319, .10, .34]],
    correct: [[784, 0, .10], [988, .09, .11], [1175, .18, .11], [1568, .27, .36]],
    miss: [[220, 0, .18], [165, .15, .27]]
  };
  try {
    const when = audio.currentTime;
    for (const [hz, delay, length] of tones[event]) {
      const osc = audio.createOscillator(), gain = audio.createGain(), start = when + delay;
      osc.type = event === 'miss' ? 'triangle' : 'sine';
      osc.frequency.value = hz;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(.15, start + .008);
      gain.gain.exponentialRampToValueAtTime(.0001, start + length);
      osc.connect(gain).connect(audio.destination);
      osc.start(start);
      osc.stop(start + length + .01);
    }
  } catch { audioFailed(); }
}
click('#sound', () => {
  sound = !sound;
  writeStorage(soundKey, sound ? 'on' : 'off');
  updateTools();
  if (sound) { unlockAudio(); chime('open'); }
});
function expand(on) {
  document.body.classList.toggle('expanded', on);
  updateTools();
  window.scrollTo({ left: 0, top: 0, behavior: 'instant' });
}
function closeExpanded() {
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  expand(false);
}
click('#full', async () => {
  if (document.body.classList.contains('expanded')) return closeExpanded();
  expand(true);
  // Keep the same distraction-free layout on phones without native fullscreen.
  if (document.fullscreenEnabled && document.documentElement.requestFullscreen) {
    try {
      await document.documentElement.requestFullscreen();
      if (view !== 'host' || !document.body.classList.contains('expanded')) closeExpanded();
    } catch { /* The in-page layout is already active. */ }
  }
});
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement) expand(false);
});

// Local setup and input. Keep the same pad DOM while arming and locking to avoid
// a trailing click activating a different control under a player's finger.
const playerCount = () => Number($('#localForm').elements.count.value);
function updateLocalInputs() {
  const count = playerCount(), keys = Quiz.keys[count];
  all('#localInputs label').forEach((row, i) => {
    row.hidden = i >= count;
    row.querySelector('kbd').textContent = keys[i] || '';
    const input = row.querySelector('input');
    input.disabled = row.hidden;
    input.placeholder = nameLabel(i + 1);
    input.setAttribute('aria-label', nameLabel(i + 1));
  });
}
for (let i = 0; i < 4; i++) {
  const row = make('label', 'player-field'), input = make('input', 'text-input');
  input.maxLength = Quiz.maxName;
  input.spellcheck = false;
  input.autocomplete = 'off';
  row.dataset.seat = i + 1;
  row.append(make('kbd', ''), input);
  $('#localInputs').append(row);
}
click('#localStart', () => {
  updateLocalInputs();
  openDialog('#localDialog');
});
$('#localForm').addEventListener('change', updateLocalInputs);
$('#localForm').addEventListener('submit', event => {
  event.preventDefault();
  const count = playerCount();
  game = Quiz.create();
  mode = 'local';
  all('#localInputs input').slice(0, count).forEach((input, i) => {
    Quiz.add(game, Quiz.cleanName(input.value) || nameLabel(i + 1));
  });
  $('#localDialog').close();
  buildPads();
  showBoard();
});
function bindBuzzer(button, fn) {
  button.addEventListener('pointerdown', event => {
    if (event.button !== 0 || button.disabled) return;
    event.preventDefault();
    fn();
  });
  // Keyboard and assistive technology synthesize clicks with detail zero.
  button.addEventListener('click', event => {
    if (!button.disabled && (event.detail === 0 || !window.PointerEvent)) fn();
  });
}
function buildPads() {
  const pads = $('#localPads'), keys = Quiz.keys[game.players.length];
  pads.dataset.count = game.players.length;
  pads.replaceChildren();
  game.players.forEach((player, i) => {
    const pad = make('button', 'pad');
    pad.type = 'button';
    pad.dataset.seat = player.id;
    pad.setAttribute('aria-keyshortcuts', keys[i]);
    const name = make('strong', 'pad-name', player.name);
    name.dir = 'auto';
    const cap = make('span', 'pad-cap');
    cap.append(make('kbd', '', keys[i]));
    pad.append(name, cap, make('span', 'pad-info'));
    bindBuzzer(pad, () => receiveBuzz(player.id, game.turn));
    pads.append(pad);
  });
}
function updatePads() {
  all('#localPads .pad').forEach((pad, index) => {
    const player = game.players[index];
    const won = player.id === game.answer && game.phase !== 'miss';
    pad.disabled = game.phase !== 'open' || !Quiz.eligible(player);
    pad.classList.toggle('is-winner', won);
    pad.classList.toggle('is-out', player.out);
    pad.querySelector('.pad-info').textContent = (player.out ? t('out') + ' · ' : '') + pointLabel(player.score);
  });
}
document.addEventListener('keydown', event => {
  if (dialogOpen() || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  if (event.key === 'Escape' && document.body.classList.contains('expanded')) return closeExpanded();
  if (event.target.closest('input,textarea,select,[contenteditable]')) return;
  if (view === 'host' && mode === 'local') {
    const index = Quiz.keys[game.players.length].indexOf(event.key.toUpperCase());
    if (index < 0) return;
    event.preventDefault();
    if (!event.repeat) receiveBuzz(game.players[index].id, game.turn);
  } else if (view === 'player' && event.key === ' ') {
    if (event.target.closest('a,button:not(#buzzer),summary')) return;
    event.preventDefault();
    if (!event.repeat) sendBuzz();
  }
});

// Board rendering. Only local actions and the host's validated buzz handler change
// the authoritative game. Timings from different devices are never compared.
function renderRoster(selector, management) {
  const rows = document.createDocumentFragment();
  for (const player of game.players) {
    const row = make('li', 'player-row');
    row.dataset.seat = player.id;
    row.classList.toggle('is-winner', player.id === game.answer && game.phase !== 'miss');
    row.classList.toggle('is-offline', !player.online);
    const seat = make('span', 'seat', player.id);
    const info = make('div', 'roster-copy');
    const name = make('strong', '', player.name);
    name.dir = 'auto';
    const stateKey = !player.online ? 'offline' : player.out ? 'out' : player.id === game.answer ? game.phase : 'online';
    const status = make('span', 'seat-status', t(stateKey));
    status.dataset.status = stateKey;
    info.append(name, status);
    row.append(seat, info, make('span', 'points', pointLabel(player.score)));
    if (management && game.phase === 'ready') {
      const btn = make('button', 'manage-seat');
      btn.type = 'button';
      btn.setAttribute('aria-haspopup', 'dialog');
      btn.title = t('manageSeat', player);
      btn.setAttribute('aria-label', btn.title);
      btn.innerHTML = '<svg class="glyph" aria-hidden="true"><use href="#i-more"/></svg>';
      btn.addEventListener('click', () => showSeat(player.id));
      row.append(btn);
    }
    rows.append(row);
  }
  const activeSeat = document.activeElement.closest('.player-row')?.dataset.seat;
  $(selector).replaceChildren(rows);
  if (activeSeat) $(selector).querySelector('[data-seat="' + activeSeat + '"] button')?.focus({ preventScroll: true });
}
function showBoard() {
  displayView('host');
  renderBoard();
  ($('#openRound').disabled ? $('#result') : $('#openRound')).focus({ preventScroll: true });
}
function renderBoard() {
  const local = mode === 'local', phase = game.phase;
  const answered = Quiz.find(game, game.answer);
  const count = game.players.filter(p => p.online).length;
  const eligible = game.players.filter(Quiz.eligible).length;
  const ready = phase === 'ready', locked = phase === 'locked', open = phase === 'open';
  const correct = phase === 'correct', miss = phase === 'miss', canOpen = Quiz.canOpen(game);
  const empty = !game.players.length;
  $('#hostView').dataset.mode = mode;
  $('#hostView').dataset.phase = phase;
  label('#modeName', t(local ? 'localMode' : 'host'));
  label('#round', t('question', { n: game.round }));
  label('#phase', t(phase));
  show('#stageArt', !answered);
  show('#winnerArt', locked);
  show('#rulingArt', miss || correct);
  if (miss || correct) icon('#rulingArt', correct ? 'circle' : 'close');
  show('#timeIcon', locked);
  let title, detail;
  if (answered) {
    title = answered.name;
    if (locked) detail = stamp(game.elapsed);
    if (correct) detail = t('scored', { n: answered.score });
    if (miss) detail = eligible ? t('othersLeft', { n: eligible }) : t('allOut');
  } else {
    title = t(empty ? 'noPlayers' : !eligible ? 'noOnline' : open ? 'openMain' : 'readyMain');
    detail = t(empty ? 'noPlayersHint' : !eligible ? 'noOnlineHint' : open ? 'openHint' : 'readyHint');
  }
  label('#result', title);
  $('#result').toggleAttribute('data-long', !!answered && Array.from(title).length > 9);
  label('#resultSub', detail);
  show('#openRound', ready || (miss && canOpen));
  $('#openRound').disabled = !canOpen;
  label('#openRound span', t(miss ? 'reopen' : 'start'));
  show('#judgeCorrect', locked);
  show('#judgeWrong', locked);
  show('#nextRound', correct || (miss && !canOpen));
  show('#undoJudge', correct || miss);
  show('#retryRound', locked || open);
  show('#skipRound', open || locked || (miss && canOpen));
  show('#roster', !local);
  show('#localPads', local);
  if (local) updatePads();
  else {
    label('#connectedCount', t('count', { n: count }));
    renderRoster('#hostPlayers', true);
    show('#rosterEmpty', empty);
    const full = game.players.length >= Quiz.maxPlayers;
    show('#addPlayer', ready && !full);
    label('#addNote', t(!ready ? 'waitToEdit' : full ? 'limit' : 'addNote', { n: Quiz.maxPlayers }));
    if ($('#seatDialog').open) updateSeat();
  }
  label('#timingNote', t(local ? 'keyboardNote' : 'timing'));
  show('#clearScores', ready);
  $('#clearScores').disabled = game.round === 1 && !game.players.some(p => p.score);
  updateTools();
}
function publish() {
  if (view === 'host') renderBoard();
  if (mode === 'host') for (const conn of peers.values()) broadcastTo(conn);
}
function receiveBuzz(id, turn) {
  if (!game || !Quiz.buzz(game, id, turn, performance.now())) return false;
  chime('buzz');
  publish();
  return true;
}
function transition(change, tone = '') {
  if (view !== 'host' || !change()) return;
  if (tone) chime(tone);
  publish();
  if (document.activeElement === document.body) $('#result').focus({ preventScroll: true });
}
click('#openRound', () => {
  unlockAudio();
  transition(() => Quiz.open(game, performance.now()), 'open');
});
click('#judgeCorrect', () => transition(() => Quiz.judge(game, true), 'correct'));
click('#judgeWrong', () => transition(() => Quiz.judge(game, false), 'miss'));
click('#undoJudge', () => transition(() => Quiz.undo(game)));
click('#retryRound', () => transition(() => Quiz.prepare(game, false)));
for (const id of ['#nextRound', '#skipRound']) click(id, () => transition(() => Quiz.prepare(game, true)));
click('#clearScores', async () => {
  if (await ask(t('resetTitle'), t('resetBody'), t('resetAction'))) transition(() => Quiz.resetScores(game));
});

// Each call to mount owns a fresh element. Removing a completed pairing panel
// from the page leaves that player's DataChannel alive while a new one is added.
function checkRtc() {
  if (typeof RTCPeerConnection === 'function') return true;
  warn(t('unsupported'));
  return false;
}
function showName() {
  if (!checkRtc()) return;
  $('#nickname').placeholder = t('namePlaceholder');
  show('#nameError', false);
  openDialog('#nameDialog');
}
click('#hostStart', () => {
  if (!checkRtc()) return;
  mode = 'host';
  game = Quiz.create();
  startPair('host');
});
click('#joinStart', showName);
click('#addPlayer', () => {
  if (game.phase === 'ready' && game.players.length < Quiz.maxPlayers) startPair('host');
});
$('#nickname').addEventListener('input', () => show('#nameError', false));
$('#nameForm').addEventListener('submit', event => {
  event.preventDefault();
  const name = Quiz.cleanName($('#nickname').value);
  if (!name) {
    show('#nameError', true);
    $('#nickname').focus();
    return;
  }
  $('#nameDialog').close();
  mode = 'player';
  startPair('join', { name, manual: event.submitter === $('#manualJoin') });
});
function pairTitle() {
  if (!pending) return;
  const text = pending.role === 'join' ? t('joinTitle') : pending.seat ?
    t('pairSeat', Quiz.find(game, pending.seat)) : t('inviteTitle');
  label('#pairTitle', text);
}
const hosted = location.protocol === 'https:';
function startPair(role, { seat = null, name = '', manual = false } = {}) {
  if (pending) return;
  if (document.body.classList.contains('expanded')) closeExpanded();
  const root = make('div', 'pair-box');
  const conn = { role, seat, name, root, manual, ready: false, paired: false, retired: false, timeout: 0 };
  pending = conn;
  $('#pairSlot').replaceChildren(root);
  $('#pairView').dataset.role = role;
  show('#joinLink', role === 'host' && hosted);
  pairTitle();
  displayView('pair', '#pairTitle');
  conn.ctl = AppWebRtcQrPairing.mount(root, {
    language, copy: translations, dataChannelLabel: channelLabel,
    payloadPrefix: 'bkqb1', qrPrefix: 'bkqbq1', matchInvitations: true,
    autoStartJoinScanner: !manual,
    offerQrCycleMs: 1150, answerQrCycleMs: 1400,
    notify(message, tone) {
      if (pending === conn) showToast(message, { tone, duration: tone === 'warning' ? 6500 : 2600 });
    },
    onConnected() { onReady(conn); },
    onDisconnected({ temporary }) { onLost(conn, temporary); },
    onStateChange({ phase, recovered }) {
      if (conn.retired) return;
      if (phase === 'connected' && recovered) onReady(conn);
      if (phase === 'closed') onLost(conn, false);
      if (pending !== conn) return;
      if (phase === 'offer-accepted') {
        conn.manual = root.querySelector('[data-manual="join"]').open;
        root.querySelector('[data-action="join-create-answer"]').focus({ preventScroll: true });
      }
      if (phase === 'answer-ready' && conn.manual) {
        const reply = root.querySelector('[data-manual="reply"]');
        root.querySelector('[data-join-answer]').prepend(reply);
        reply.open = true;
      }
      if (['offer-accepted','answer-ready','answer-applied','creating-offer'].includes(phase)) {
        window.scrollTo({ top: 0, behavior: 'instant' });
      }
    },
    onMessage({ channel, data }) {
      if (!conn.retired && conn.ready && channel === conn.ctl.channel() && channel.label === channelLabel) {
        receive(conn, Quiz.parse(data));
      }
    }
  });
  if (role === 'host') void conn.ctl.startHost();
  else {
    void conn.ctl.startJoin();
    if (manual) {
      root.querySelector('[data-manual="join"]').open = true;
      root.querySelector('[data-join-offer-input]').focus({ preventScroll: true });
    }
  }
}
function dispose(conn, goodbye = false) {
  if (!conn || conn.retired) return;
  if (goodbye && conn.ready) {
    try { conn.ctl.send(JSON.stringify({ v: 1, type: 'bye' })); } catch { /* peer already gone */ }
  }
  clearTimeout(conn.timeout);
  conn.retired = true;
  conn.ready = false;
  conn.ctl.destroy();
  conn.root.remove();
}
function cancelPair() {
  const conn = pending;
  if (!conn) return;
  pending = null;
  dispose(conn, true);
  if (mode === 'host' && game.players.length) return showBoard();
  mode = '';
  game = null;
  displayView('home', conn.role === 'host' ? '#hostStart' : '#joinStart');
}
click('#cancelPair', cancelPair);
function send(conn, message) {
  if (!conn?.ready || conn.retired) return false;
  try {
    conn.ctl.send(JSON.stringify({ v: 1, ...message }));
    return true;
  } catch {
    // Do not tear down a component during one of its synchronous callbacks.
    queueMicrotask(() => onLost(conn, false));
    return false;
  }
}
function broadcastTo(conn) {
  if (conn.ready && conn.paired) send(conn, Quiz.snapshot(game, conn.seat));
}
function onReady(conn) {
  if (conn.retired) return;
  conn.ready = true;
  if (!conn.paired) {
    clearTimeout(conn.timeout);
    conn.timeout = setTimeout(() => {
      if (pending !== conn) return;
      cancelPair();
      warn(t('pairTimeout'));
    }, 10000);
  }
  // Either endpoint may be ready first. The host requests a name as well as
  // accepting the player's initial hello. A second hello only resends state.
  if (conn.role === 'host') {
    if (conn.paired) {
      Quiz.find(game, conn.seat).online = true;
      publish();
    } else send(conn, { type: 'identify' });
  } else send(conn, { type: 'hello', name: conn.name });
}
function onLost(conn, temporary) {
  if (conn.retired) return;
  conn.ready = false;
  if (!conn.paired) {
    // The component owns pre-connect failure recovery and its diagnostics.
    if (!temporary && pending === conn && conn.timeout) {
      queueMicrotask(() => {
        if (pending !== conn) return;
        cancelPair();
        warn(t('pairTimeout'));
      });
    }
    return;
  }
  if (conn.role === 'host' && peers.get(conn.seat) === conn) {
    const player = Quiz.find(game, conn.seat);
    if (player) player.online = false;
    if (!temporary) peers.delete(conn.seat);
    publish();
  } else if (client === conn) {
    if (!temporary) client = null;
    clearBuzz();
    renderPlayer();
  }
  if (!temporary) queueMicrotask(() => dispose(conn));
}
function finishPair(conn) {
  clearTimeout(conn.timeout);
  conn.timeout = 0;
  conn.paired = true;
  pending = null;
  conn.root.remove();
  // Do not leave pairing codes in hidden form controls or the live document.
  for (const field of conn.root.querySelectorAll('textarea')) field.value = '';
  for (const qr of conn.root.querySelectorAll('[data-qr],[data-fullscreen-qr]')) qr.replaceChildren();
  if ($('#linkDialog').open) $('#linkDialog').close();
}
function acceptPlayer(conn, request) {
  if (conn.paired) return broadcastTo(conn);
  if (pending !== conn || game.phase !== 'ready') return;
  const name = Quiz.cleanName(request.name);
  if (!name) return;
  let player;
  if (conn.seat) {
    player = Quiz.find(game, conn.seat);
    if (!player) return;
    dispose(peers.get(conn.seat), true);
    player.online = true;
  } else {
    player = Quiz.add(game, name);
    if (!player) return;
    conn.seat = player.id;
  }
  finishPair(conn);
  peers.set(player.id, conn);
  showBoard();
  for (const peer of peers.values()) broadcastTo(peer);
  showToast(t('playerJoined', player), { tone: 'success' });
}
function receive(conn, message) {
  if (!message) return;
  if (message.type === 'bye') { onLost(conn, false); return; }
  if (conn.role === 'host') {
    if (message.type === 'hello') return acceptPlayer(conn, message);
    if (!conn.paired || peers.get(conn.seat) !== conn) return;
    if (message.type === 'sync') return broadcastTo(conn);
    if (message.type !== 'buzz') return;
    // An identity in the message is never used. The paired channel owns the seat.
    if (!receiveBuzz(conn.seat, message.turn)) broadcastTo(conn);
    return;
  }
  if (message.type === 'identify') return send(conn, { type: 'hello', name: conn.name });
  const snapshot = Quiz.readState(message);
  if (!snapshot || (conn.paired && snapshot.me !== me)) return;
  const first = !conn.paired;
  if (first) {
    if (conn !== pending) return;
    finishPair(conn);
    client = conn;
    me = snapshot.me;
  } else if (client !== conn) return;
  const won = snapshot.phase === 'locked' && snapshot.answer === me && game?.phase === 'open';
  if (snapshot.turn !== buzzPending) clearBuzz();
  game = snapshot;
  if (first) displayView('player', '#playerResult');
  renderPlayer();
  if (won) {
    try { navigator.vibrate?.(70); } catch { /* Optional haptic feedback. */ }
  }
}

// This optional static QR opens the application. No WebRTC offer or game data is
// included in the URL. Local files still work without access to the public site.
click('#joinLink', async () => {
  const conn = pending;
  const url = location.origin + location.pathname + '#join';
  label('#pageAddress', url);
  $('#pageQr').replaceChildren();
  openDialog('#linkDialog');
  try {
    if (!window.qrcode) await StandaloneAssets.loadClassicScript('qrcode-generator', 'qrcode', 'qrcode');
    if (conn !== pending || !$('#linkDialog').open) return;
    const qr = window.qrcode(0, 'M');
    qr.addData(url, 'Byte');
    qr.make();
    $('#pageQr').innerHTML = qr.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
  } catch { label('#pageQr', t('linkError')); }
});

function showSeat(id) {
  if (game.phase !== 'ready') return;
  editingSeat = id;
  updateSeat();
  openDialog('#seatDialog');
}
function updateSeat() {
  const player = Quiz.find(game, editingSeat);
  label('#seatTitle', player.name);
  label('#seatNote', t(player.online ? 'seatOnline' : 'seatOffline'));
  show('#pairAgain', !player.online);
}
click('#pairAgain', () => {
  if (Quiz.find(game, editingSeat)?.online || game.phase !== 'ready') return;
  $('#seatDialog').close();
  startPair('host', { seat: editingSeat });
});
click('#removePlayer', async () => {
  const id = editingSeat;
  const player = Quiz.find(game, id);
  $('#seatDialog').close();
  if (!await ask(t('removeTitle', player), t('removeBody'), t('removePlayer'))) return;
  if (Quiz.remove(game, id)) {
    dispose(peers.get(id), true);
    peers.delete(id);
    publish();
    $('#addPlayer').focus({ preventScroll: true });
  }
});

// A phone waits for the host's decision. It never declares itself first.
function clearBuzz() {
  clearTimeout(ackTimer);
  buzzPending = '';
  overdue = false;
}
function sendBuzz() {
  if (view !== 'player' || !client?.ready || buzzPending || game.phase !== 'open' ||
      !Quiz.eligible(Quiz.find(game, me))) return;
  const turn = game.turn;
  if (!send(client, { type: 'buzz', turn })) return;
  buzzPending = turn;
  renderPlayer();
  ackTimer = setTimeout(() => {
    if (view !== 'player' || buzzPending !== turn) return;
    overdue = true;
    renderPlayer();
    send(client, { type: 'sync' });
  }, 4500);
}
bindBuzzer($('#buzzer'), sendBuzz);
function renderPlayer() {
  const player = Quiz.find(game, me), answer = Quiz.find(game, game.answer);
  const mine = game.answer === me, phase = game.phase, online = !!client?.ready;
  const active = online && phase === 'open' && !player.out && !buzzPending;
  const viewNode = $('#playerView');
  viewNode.dataset.phase = phase;
  viewNode.classList.toggle('own-answer', mine);
  viewNode.classList.toggle('is-active', active);
  viewNode.classList.toggle('is-offline', !online);
  $('#mySeat').dataset.seat = me;
  label('#mySeat', String(me));
  label('#myName', player.name);
  label('#myPoints', pointLabel(player.score));
  label('#connectionState', t(online ? 'online' : client ? 'unstable' : 'offline'));
  label('#playerRound', t('question', { n: game.round }));
  let title = t('yourWait'), detail = t('waitPlayer'), button = t('standby'), symbol = 'lock';
  if (!online) {
    title = t(client ? 'unstable' : 'lost');
    detail = t(client ? 'waitingNetwork' : 'lostHint');
    button = t('offline');
  } else if (phase === 'locked') {
    title = mine ? t('yourTurn') : t('answering', answer);
    detail = mine ? t('awaitJudge') + ' · ' + stamp(game.elapsed) : t('otherFirst');
    button = t(mine ? 'first' : 'stop');
    symbol = mine ? 'bolt' : 'lock';
  } else if (phase === 'correct') {
    title = mine ? t('yourWin') : t('rightAnswer', answer);
    detail = t('untilNext');
    button = t(mine ? 'correct' : 'stop');
    symbol = mine ? 'circle' : 'lock';
  } else if (player.out) {
    title = t(mine ? 'yourMiss' : 'excluded');
    detail = t('untilNext');
    button = t('out');
    symbol = 'close';
  } else if (phase === 'miss') {
    title = t('wrongAnswer', answer);
    detail = t('awaitReopen');
  } else if (phase === 'open') {
    title = t(active ? 'openPlayer' : 'sent');
    detail = t(active ? 'pressHint' : overdue ? 'noAck' : 'waitingAck');
    button = t(active ? 'buzz' : 'sent');
    symbol = 'bolt';
  }
  label('#playerResult', title);
  label('#playerDetail', detail);
  label('#buzzLabel', button);
  icon('#buzzer', symbol);
  $('#buzzer').disabled = !active;
  show('#rejoin', !online);
  show('#buzzer', online);
  renderRoster('#playerList', false);
}
click('#rejoin', () => {
  dispose(client, true);
  client = null;
  clearBuzz();
  game = null;
  me = null;
  displayView('home', '#joinStart');
  showName();
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && view === 'player') send(client, { type: 'sync' });
});

function finishGame() {
  if (document.body.classList.contains('expanded')) closeExpanded();
  const focus = mode === 'host' ? '#hostStart' : mode === 'local' ? '#localStart' : '#joinStart';
  for (const conn of peers.values()) dispose(conn, true);
  peers.clear();
  dispose(client, true);
  dispose(pending, true);
  pending = client = null;
  me = editingSeat = game = null;
  mode = '';
  clearBuzz();
  if (audio) { audio.close().catch(() => {}); audio = null; }
  for (const selector of ['#nickname', '#localInputs input']) all(selector).forEach(input => { input.value = ''; });
  for (const selector of ['#hostPlayers', '#localPads', '#playerList']) $(selector).replaceChildren();
  for (const selector of ['#myName','#myPoints','#playerResult','#playerDetail','#result','#resultSub','#seatTitle','#pairTitle']) label(selector, '');
  $('.player-scores').open = false;
  displayView('home', focus);
}
click('#endGame', async () => {
  if (!game.players.length || await ask(t('exitTitle'), t(mode === 'local' ? 'exitLocalBody' : 'exitBody'), t('exitAction'))) finishGame();
});
click('#leave', async () => {
  if (!client || await ask(t('leaveTitle'), t('leaveBody'), t('leaveAction'))) finishGame();
});
window.addEventListener('pagehide', () => {
  if (mode || pending) finishGame();
});
document.addEventListener('app:languagechange', () => {
  AppToast.dismiss();
  updateLocalInputs();
  $('#nickname').placeholder = t('namePlaceholder');
  if (pending) {
    pairTitle();
    pending.ctl.setLanguage(language);
  }
  if (view === 'host') renderBoard();
  if (view === 'player') renderPlayer();
});
document.body.dataset.view = 'home';
all('.glyph').forEach(svg => svg.setAttribute('aria-hidden', 'true'));
if (location.hash === '#join') showName();
