// Shared by the host and the single-screen game. The host owns all transitions.
const Quiz = (() => {
  const maxPlayers = 8;
  const maxName = 16;
  const phases = ['ready', 'open', 'locked', 'correct', 'miss'];
  const keys = { 2: ['A', 'L'], 3: ['A', 'G', 'L'], 4: ['A', 'F', 'J', 'L'] };

  function cleanName(value) {
    if (typeof value !== 'string') return '';
    const visible = value.slice(0, 128).normalize('NFC')
      .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, '')
      .replace(/\s+/g, ' ').trim();
    return Array.from(visible).slice(0, maxName).join('').trim();
  }

  function create() {
    return { round: 1, phase: 'ready', players: [], turn: '', answer: null, elapsed: 0, openedAt: 0 };
  }
  function find(game, id) { return game.players.find(player => player.id === id); }
  function eligible(player) { return !!player?.online && !player.out; }
  function canOpen(game) {
    return (game.phase === 'ready' || game.phase === 'miss') && game.players.some(eligible);
  }
  function canStartNext(game) {
    const complete = game.phase === 'correct' || (game.phase === 'miss' && !canOpen(game));
    return complete && game.players.some(player => player.online);
  }
  function add(game, requestedName) {
    if (game.players.length >= maxPlayers || game.phase !== 'ready') return null;
    let id = 1;
    while (find(game, id)) id++;
    const base = cleanName(requestedName);
    if (!base) return null;
    let name = base;
    for (let n = 2; game.players.some(p => p.name === name); n++) {
      const suffix = ' (' + n + ')';
      name = Array.from(base).slice(0, maxName - suffix.length).join('').trimEnd() + suffix;
    }
    const player = { id, name, score: 0, online: true, out: false };
    game.players.push(player);
    return player;
  }
  function remove(game, id) {
    if (game.phase !== 'ready' || !find(game, id)) return false;
    game.players = game.players.filter(player => player.id !== id);
    return true;
  }
  function open(game, now) {
    if (!canOpen(game)) return false;
    // One invitation to buzz per opening, including reopens of the same question.
    const bytes = crypto.getRandomValues(new Uint32Array(3));
    game.turn = Array.from(bytes, word => word.toString(16).padStart(8, '0')).join('');
    game.phase = 'open';
    game.answer = null;
    game.elapsed = 0;
    game.openedAt = now;
    return true;
  }
  function buzz(game, playerId, turn, now) {
    if (game.phase !== 'open' || turn !== game.turn || !eligible(find(game, playerId))) return false;
    // Lock synchronously, before audio, rendering, or any data-channel send.
    game.phase = 'locked';
    game.turn = '';
    game.answer = playerId;
    game.elapsed = Math.max(0, Math.round(now - game.openedAt));
    return true;
  }
  function judge(game, correct) {
    if (game.phase !== 'locked') return false;
    const player = find(game, game.answer);
    if (correct) player.score++;
    else player.out = true;
    game.phase = correct ? 'correct' : 'miss';
    return true;
  }
  function undo(game) {
    if (game.phase !== 'correct' && game.phase !== 'miss') return false;
    const player = find(game, game.answer);
    if (game.phase === 'correct') player.score--;
    else player.out = false;
    game.phase = 'locked';
    return true;
  }
  function prepare(game, advance) {
    if (!advance && game.phase === 'correct') return false;
    if (advance) game.round++;
    game.phase = 'ready';
    game.answer = null;
    game.elapsed = 0;
    game.openedAt = 0;
    game.turn = '';
    for (const player of game.players) player.out = false;
    return true;
  }
  function startNext(game, now) {
    if (!canStartNext(game)) return false;
    // Drop exclusions and issue a fresh turn before broadcasting a single state.
    prepare(game, true);
    return open(game, now);
  }
  function resetScores(game) {
    if (game.phase !== 'ready') return false;
    game.round = 1;
    for (const player of game.players) player.score = 0;
    return true;
  }

  // Never pass a peer-supplied object to a view. Limit input and project known fields.
  function parse(data) {
    if (typeof data !== 'string' || data.length > 4096) return null;
    try {
      const message = JSON.parse(data);
      return message?.v === 1 && typeof message.type === 'string' ? message : null;
    } catch { return null; }
  }
  function snapshot(game, me) {
    const { round, phase, turn, answer, elapsed, players } = game;
    return { v: 1, type: 'state', me, round, phase, turn, answer, elapsed,
      players: players.map(({id, name, score, online, out}) => ({id, name, score, online, out})) };
  }
  function readState(message) {
    if (message?.v !== 1 || message.type !== 'state') return null;
    const { round, phase, turn, answer, elapsed, players, me } = message;
    if (!Number.isSafeInteger(round) || round < 1 || !phases.includes(phase) ||
        !Number.isSafeInteger(elapsed) || elapsed < 0 || !Array.isArray(players) ||
        !players.length || players.length > maxPlayers) return null;
    if (phase === 'open' ? typeof turn !== 'string' || !/^[0-9a-f]{24}$/.test(turn) : turn !== '') return null;
    const ids = new Set();
    for (const p of players) {
      if (!Number.isInteger(p?.id) || p.id < 1 || p.id > maxPlayers || ids.has(p.id) ||
          !p.name || cleanName(p.name) !== p.name || !Number.isSafeInteger(p.score) || p.score < 0 ||
          typeof p.online !== 'boolean' || typeof p.out !== 'boolean') return null;
      ids.add(p.id);
    }
    if (!ids.has(me) || (phase === 'ready' || phase === 'open' ? answer !== null : !ids.has(answer))) return null;
    return snapshot(message, me);
  }
  return Object.freeze({
    maxPlayers, maxName, keys, create, find, cleanName, eligible, canOpen, add, remove, open, buzz,
    judge, undo, prepare, canStartNext, startNext, resetScores, parse, snapshot, readState
  });
})();
