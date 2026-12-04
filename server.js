// Same Brain? v0.3 - mind games with friends, people nearby, or anyone.
// Plain Node (18+). Uses Postgres when DATABASE_URL is set, otherwise a local JSON file.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const G = require('./games');

const PORT = process.env.PORT || 3000;
const ADMIN_KEY = process.env.ADMIN_KEY || '';
const GOOGLE_VERIFY = process.env.GOOGLE_VERIFY || '';
const DATABASE_URL = process.env.DATABASE_URL || '';
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'state.json');
const INDEX_PATH = path.join(__dirname, 'public', 'index.html');

const ROUNDS = G.ROUNDS;
const MATCH_TTL = 3 * 24 * 3600 * 1000;       // unplayed challenges expire after 3 days
const DONE_TTL = 30 * 24 * 3600 * 1000;       // finished matches kept 30 days
const IDLE_FORGET = 30 * 24 * 3600 * 1000;    // players with no progress forgotten after 30 days
const QUEUE_WAIT = 10000;                     // quick match waits this long, then a bot plays
const OFFLINE_GRACE = 15000;
const MAX_PLAYERS = 20000;
const REACTIONS = { gg: '🤝 Good game!', ha: '😂 Hahaha', twin: '👯 Same brain!', how: '🤨 How?!', again: '🔁 Rematch?', wow: '🤯 Big brain' };

const ADJ = ['Sleepy', 'Dizzy', 'Sneaky', 'Turbo', 'Fancy', 'Grumpy', 'Wobbly', 'Cosmic', 'Crispy', 'Jumpy',
  'Salty', 'Fluffy', 'Mighty', 'Shy', 'Loud', 'Lucky', 'Spicy', 'Chill', 'Dramatic', 'Polite', 'Clever', 'Bouncy',
  'Brave', 'Witty', 'Zesty', 'Quiet', 'Rapid', 'Golden', 'Secret', 'Funky'];
const NOUN = ['Falafel', 'Penguin', 'Cactus', 'Otter', 'Mango', 'Octopus', 'Llama', 'Pickle', 'Waffle', 'Panda', 'Taco',
  'Hedgehog', 'Koala', 'Pretzel', 'Flamingo', 'Dumpling', 'Sloth', 'Croissant', 'Owl', 'Avocado', 'Comet', 'Noodle',
  'Rocket', 'Walrus', 'Biscuit', 'Lemon', 'Fox', 'Pigeon', 'Cedar', 'Kibbeh'];
const EMOJIS = ['🦉', '🐧', '🦊', '🐼', '🐙', '🦦', '🐨', '🦥', '🦩', '🦔', '🐸', '🐯', '🦁', '🐢', '🦄', '🐝', '🌵', '🥑', '🧆', '🍩', '🚀', '⭐', '🌈', '🎈'];
const COLORS = ['#FF5D5D', '#2FCFA8', '#6C8CFF', '#FF9F1C', '#C77DFF', '#FF7AB6'];

const BADGES = {
  first: ['🎉', 'First game', 'Finish your first game'],
  friend: ['🤝', 'Friendly', 'Add your first friend'],
  social: ['🫂', 'Popular', 'Have 5 friends'],
  twin: ['👯', 'Twin brains', 'Score 100% in Same Brain or Mind Meld'],
  perfect: ['⚡', 'Flawless', 'Get 5 of 5 in Brain Sprint or Daily Brain'],
  reader: ['🔮', 'Mind reader', 'Guess all 5 in Guess Me'],
  streak3: ['🔥', 'On fire', 'Play 3 days in a row'],
  streak7: ['🌋', 'Unstoppable', 'Play 7 days in a row'],
  level5: ['🏅', 'Level 5', 'Reach level 5'],
  explorer: ['🧭', 'Explorer', 'Play all four games']
};

const now = () => Date.now();
const rid = (n) => crypto.randomBytes(n).toString('hex');
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const today = () => new Date().toISOString().slice(0, 10);
const yesterday = () => new Date(Date.now() - 86400000).toISOString().slice(0, 10);
const levelOf = (xp) => 1 + Math.floor(Math.sqrt(xp / 40));
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- state ----------
let players = new Map();   // id -> player
let matches = new Map();   // id -> match
const codes = new Map();   // link code -> match id
const recover = new Map(); // recovery code -> player id
const queue = [];          // quick match waiting list
let reports = [];
let stats = { since: new Date().toISOString(), days: {}, events: [] };
let daily = {};            // day -> { playerId: {score, ms} }
const live = new Map();    // playerId -> Set of SSE responses (not saved)
const offlineAt = new Map();

function bump(key, n) {
  const d = today();
  if (!stats.days[d]) stats.days[d] = {};
  stats.days[d][key] = (stats.days[d][key] || 0) + (n || 1);
  dirty();
}
function logEvent(type, detail) {
  stats.events.push({ at: now(), type, detail: detail || '' });
  if (stats.events.length > 300) stats.events.shift();
}

function nameSuggestions() {
  const out = new Set();
  while (out.size < 3) out.add(pick(ADJ) + pick(NOUN));
  return [...out];
}
function makeRecovery() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s;
  do { s = 'SB-' + [0, 1].map(() => Array.from({ length: 4 }, () => A[crypto.randomInt(A.length)]).join('')).join('-'); } while (recover.has(s));
  return s;
}
function makePlayer() {
  return {
    id: rid(6), token: rid(16), recovery: makeRecovery(), name: pick(ADJ) + pick(NOUN), emoji: pick(EMOJIS), color: pick(COLORS),
    country: '', hasLoc: false, lat: 0, lng: 0, radius: 15, xp: 0, streak: { count: 0, last: '' }, badges: [],
    stats: { games: { same: 0, guess: 0, meld: 0, sprint: 0 }, wins: 0, sameHit: 0, sameAll: 0, guessHit: 0, guessAll: 0, sprintHit: 0, sprintAll: 0, sprintMs: 0 },
    friends: [], blocked: [], asks: [], created: now(), lastSeen: now(), setup: false
  };
}
const isOnline = (p) => (live.get(p.id) || new Set()).size > 0 || now() - (offlineAt.get(p.id) || 0) < OFFLINE_GRACE;
const blockedEither = (a, b) => a.blocked.includes(b.id) || b.blocked.includes(a.id);
const isFriend = (a, b) => a.friends.includes(b.id) && b.friends.includes(a.id);
function card(p) {
  if (!p) return { id: '', name: 'Someone', emoji: '👻', color: '#999', level: 1, country: '' };
  return { id: p.id, name: p.name, emoji: p.emoji, color: p.color, level: levelOf(p.xp), country: p.country, bot: !!p.bot };
}
const BOT = (name) => ({ id: 'bot', bot: true, name: name || 'RoboBrain', emoji: '🤖', color: '#9AA0B5', xp: 0, country: '' });

function distKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const distLabel = (d) => (d < 1 ? 'under 1 km' : 'about ' + Math.round(d) + ' km');
function nearEachOther(a, b) {
  if (!a.hasLoc || !b.hasLoc) return false;
  const d = distKm(a, b);
  return d <= a.radius && d <= b.radius;
}
function inScope(a, b, scope) {
  if (scope === 'nearby') return nearEachOther(a, b);
  if (scope === 'country') return !!a.country && a.country === b.country;
  return true;
}

// ---------- matches ----------
// A match: two players play the same five rounds, each at their own pace.
// Answers of a round are revealed to a player once both have answered that round.
function newMatch(game, a, b, via) {
  const seed = crypto.randomInt(2 ** 31);
  const m = {
    id: rid(6), game, seed, via, a: a.id, b: b ? b.id : null, bot: b && b.bot ? b.name : null,
    code: null, created: now(), status: 'open', plays: {}, reacts: [], seen: {}, declined: false
  };
  m.plays[a.id] = { ans: [], done: false };
  if (b) m.plays[b.bot ? 'bot' : b.id] = { ans: [], done: false };
  matches.set(m.id, m);
  m.rounds = G.buildRounds(game, seed);
  if (b && b.bot) botPlay(m);
  bump('matches_' + game); bump('matches');
  if (via === 'bot') bump('botMatches');
  dirty();
  return m;
}
function roundsOf(m) { if (!m.rounds) m.rounds = G.buildRounds(m.game, m.seed); return m.rounds; }
const otherId = (m, id) => (m.a === id ? (m.bot ? 'bot' : m.b) : m.a);
function botPlay(m) {
  const rounds = roundsOf(m);
  m.plays.bot = { ans: rounds.map((r) => {
    const t = G.botTurn(m.game, r);
    return { c: t.choice, g: t.guess, ms: t.ms };
  }), done: true };
}

function roundScore(m, i, mine, theirs) { // what this round means for the player "mine"
  const r = roundsOf(m)[i];
  if (!mine || !theirs) return { hit: false };
  if (m.game === 'same' || m.game === 'meld') return { hit: mine.c !== null && mine.c === theirs.c };
  if (m.game === 'guess') return { hit: mine.g !== null && mine.g === theirs.c, theirHit: theirs.g !== null && theirs.g === mine.c };
  return { hit: mine.c === r.answer, theirHit: theirs.c === r.answer };
}

function totals(m, pid) {
  const oid = otherId(m, pid);
  const mine = m.plays[pid], theirs = m.plays[oid];
  let me = 0, them = 0, meMs = 0, themMs = 0;
  for (let i = 0; i < ROUNDS; i++) {
    const x = mine.ans[i], y = theirs && theirs.ans[i];
    if (m.game === 'sprint') {
      const r = roundsOf(m)[i];
      if (x && x.c === r.answer) me++;
      if (y && y.c === r.answer) them++;
      meMs += x ? x.ms : 0; themMs += y ? y.ms : 0;
    } else if (m.game === 'guess') {
      if (x && y && x.g !== null && x.g === y.c) me++;
      if (x && y && y.g !== null && y.g === x.c) them++;
    } else if (x && y && x.c !== null && x.c === y.c) { me++; them++; }
  }
  let outcome = 'tie';
  if (!G.GAMES[m.game].coop) {
    if (me > them || (me === them && m.game === 'sprint' && meMs < themMs)) outcome = 'win';
    else if (me < them || (me === them && m.game === 'sprint' && meMs > themMs)) outcome = 'lose';
  }
  return { me, them, meMs, themMs, outcome };
}

const SAME_VERDICT = ['Total opposites. Scientists are baffled.', 'One thing in common. It is a start.', 'Some overlap. A shy Venn diagram.',
  'More alike than not. Suspicious.', 'Nearly the same brain. Who copied who?', 'SAME BRAIN. Separated at birth?'];
const MELD_VERDICT = ['Two different radio stations.', 'One spark of telepathy.', 'Your brains are waving at each other.',
  'Proper mind meld going on.', 'Almost one brain in two heads.', 'Perfect mind meld. Spooky.'];

function verdict(m, t) {
  if (m.game === 'same') return SAME_VERDICT[t.me];
  if (m.game === 'meld') return MELD_VERDICT[t.me];
  if (t.outcome === 'win') return m.game === 'guess' ? 'You read their mind better.' : 'You win. Big brain energy.';
  if (t.outcome === 'lose') return m.game === 'guess' ? 'They know you better than you know them.' : 'They were faster this time.';
  return 'Dead even. Rematch?';
}

function finishMatch(m) {
  m.status = 'done';
  m.doneAt = now();
  const day = today();
  for (const pid of [m.a, m.b]) {
    const p = players.get(pid);
    if (!p) continue;
    const t = totals(m, pid);
    const xp = 10 + t.me * (m.game === 'sprint' ? 8 : 10) + (t.outcome === 'win' ? 10 : 0);
    if (m.bot) { p.xp += Math.round(xp / 2); } else { p.xp += xp; }
    m.xp = m.xp || {}; m.xp[pid] = m.bot ? Math.round(xp / 2) : xp;
    const s = p.stats;
    s.games[m.game] = (s.games[m.game] || 0) + 1;
    if (t.outcome === 'win') s.wins++;
    if (m.game === 'same' || m.game === 'meld') { s.sameHit += t.me; s.sameAll += ROUNDS; if (t.me === ROUNDS) award(p, 'twin'); }
    if (m.game === 'guess') { s.guessHit += t.me; s.guessAll += ROUNDS; if (t.me === ROUNDS) award(p, 'reader'); }
    if (m.game === 'sprint') { s.sprintHit += t.me; s.sprintAll += ROUNDS; s.sprintMs += t.meMs; if (t.me === ROUNDS) award(p, 'perfect'); }
    award(p, 'first');
    if (['same', 'guess', 'meld', 'sprint'].every((g) => s.games[g] > 0)) award(p, 'explorer');
    touchStreak(p, day);
    if (levelOf(p.xp) >= 5) award(p, 'level5');
  }
  bump('matchesDone'); bump('done_' + m.game);
  logEvent('game finished', G.GAMES[m.game].name + ': ' + names(m));
  dirty();
}
function names(m) { return [players.get(m.a), m.bot ? { name: m.bot } : players.get(m.b)].map((p) => (p ? p.name : '?')).join(' vs '); }

function touchStreak(p, day) {
  if (p.streak.last === day) return;
  p.streak.count = p.streak.last === yesterday() ? p.streak.count + 1 : 1;
  p.streak.last = day;
  if (p.streak.count >= 3) award(p, 'streak3');
  if (p.streak.count >= 7) award(p, 'streak7');
}
function award(p, key) {
  if (p.badges.includes(key)) return;
  p.badges.push(key);
  toast(p, BADGES[key][0] + ' Badge unlocked: ' + BADGES[key][1]);
}

function brainType(p) {
  const s = p.stats;
  const played = Object.values(s.games).reduce((a, b) => a + b, 0);
  if (played < 5) return { key: null, need: 5 - played };
  const sprintAcc = s.sprintAll >= 10 ? s.sprintHit / s.sprintAll : null;
  const sprintSpeed = s.sprintAll >= 10 ? s.sprintMs / s.sprintAll : null;
  const twin = s.sameAll >= 10 ? s.sameHit / s.sameAll : null;
  const reader = s.guessAll >= 10 ? s.guessHit / s.guessAll : null;
  const T = {
    lightning: ['⚡', 'Lightning Brain', 'Quick and sharp. Puzzles do not stand a chance.'],
    reader: ['🔮', 'Mind Reader', 'You can guess what people will say before they say it.'],
    twin: ['👯', 'Twin Brain', 'You think like everyone else, in the best way. Easy to click with.'],
    wild: ['🌪️', 'Wild Brain', 'Nobody thinks like you. Unpredictable and proud of it.'],
    steady: ['🧭', 'Steady Brain', 'Balanced, calm and reliable in every game.']
  };
  let key = 'steady';
  if (sprintAcc !== null && sprintAcc >= 0.8 && sprintSpeed < 7000) key = 'lightning';
  else if (reader !== null && reader >= 0.55) key = 'reader';
  else if (twin !== null && twin >= 0.55) key = 'twin';
  else if (twin !== null && twin <= 0.25) key = 'wild';
  return { key, icon: T[key][0], name: T[key][1], text: T[key][2] };
}

// ---------- views ----------
function matchSummary(m, pid) {
  const oid = otherId(m, pid);
  const opp = m.bot ? BOT(m.bot) : players.get(oid);
  const mine = m.plays[pid], theirs = oid ? m.plays[oid] : null;
  let state;
  if (m.status === 'done') state = m.seen[pid] ? 'done' : 'result';
  else if (m.declined) state = 'declined';
  else if (!mine.done) state = mine.ans.length ? 'playing' : (m.a === pid ? 'start' : 'invited');
  else state = 'waiting';
  const s = { id: m.id, game: m.game, state, opp: oid ? card(opp) : null, via: m.via, code: m.a === pid ? m.code : null,
    created: m.created, mine: mine.ans.length, theirs: theirs ? theirs.ans.length : 0, oppOnline: !!(opp && !opp.bot && isOnline(opp)) };
  if (m.status === 'done') { const t = totals(m, pid); s.score = [t.me, t.them]; s.outcome = t.outcome; }
  return s;
}

function matchDetail(m, pid) {
  const oid = otherId(m, pid);
  const opp = m.bot ? BOT(m.bot) : (oid ? players.get(oid) : null);
  const mine = m.plays[pid], theirs = oid ? m.plays[oid] : null;
  const rounds = roundsOf(m);
  const view = {
    id: m.id, game: m.game, info: G.GAMES[m.game], status: m.status, isA: m.a === pid, code: m.a === pid ? m.code : null,
    opp: opp ? card(opp) : null, oppOnline: !!(opp && !opp.bot && isOnline(opp)), oppProgress: theirs ? theirs.ans.length : 0,
    myProgress: mine.ans.length, done: mine.done, rounds: []
  };
  for (let i = 0; i < ROUNDS; i++) {
    const x = mine.ans[i], y = theirs && theirs.ans[i];
    if (!x) { if (i === mine.ans.length) view.next = Object.assign({ index: i }, G.publicRound(m.game, rounds[i])); break; }
    const r = { index: i, text: rounds[i].text, options: rounds[i].options, mine: x.c, myGuess: x.g === undefined ? null : x.g, ms: x.ms };
    if (rounds[i].kind) { r.kind = rounds[i].kind; r.answer = rounds[i].answer; r.show = rounds[i].show; r.big = rounds[i].big; }
    if (y) { r.theirs = y.c; r.theirGuess = y.g === undefined ? null : y.g; r.theirMs = y.ms; Object.assign(r, roundScore(m, i, x, y)); }
    else if (m.game === 'sprint') r.hit = x.c === rounds[i].answer;
    view.rounds.push(r);
  }
  if (m.status === 'done') {
    const t = totals(m, pid);
    view.result = { me: t.me, them: t.them, meMs: t.meMs, themMs: t.themMs, outcome: t.outcome, verdict: verdict(m, t), xp: (m.xp || {})[pid] || 0,
      pct: Math.round((t.me / ROUNDS) * 100) };
    view.reacts = m.reacts.map((r) => ({ mine: r.from === pid, text: REACTIONS[r.key] }));
    const me = players.get(pid);
    view.friend = opp && !opp.bot ? (isFriend(me, opp) ? 'yes' : (me.asks || []).includes(opp.id) ? 'asked' : (opp.asks || []).includes(pid) ? 'theyAsked' : 'no') : null;
  }
  return view;
}

function snapshot(p) {
  const mine = [];
  for (const m of matches.values()) {
    if ((m.a === p.id || m.b === p.id) && !(m.status === 'done' && m.seen[p.id] && now() - m.doneAt > 7 * 86400000)) {
      if (m.declined && m.a !== p.id) continue;
      mine.push(matchSummary(m, p.id));
    }
  }
  mine.sort((x, y) => y.created - x.created);
  const nearby = [];
  if (p.hasLoc) {
    for (const o of players.values()) {
      if (o === p || !o.setup || !isOnline(o) || blockedEither(p, o) || !nearEachOther(p, o)) continue;
      const d = distKm(p, o);
      nearby.push(Object.assign(card(o), { dist: distLabel(d), ring: Math.min(4, Math.floor((d / p.radius) * 4) + 1),
        angle: crypto.createHash('md5').update(p.id + o.id).digest().readUInt16BE(0) % 360, _d: d, friend: isFriend(p, o) }));
    }
    nearby.sort((x, y) => x._d - y._d);
    nearby.forEach((n) => delete n._d);
  }
  const friends = p.friends.map((id) => players.get(id)).filter((o) => o && isFriend(p, o))
    .map((o) => Object.assign(card(o), { online: isOnline(o), streak: o.streak.last >= yesterday() ? o.streak.count : 0 }))
    .sort((x, y) => (y.online - x.online) || x.name.localeCompare(y.name));
  const asks = (p.asks || []).length; // requests I sent
  const incoming = [];
  for (const o of players.values()) if ((o.asks || []).includes(p.id) && !isFriend(p, o) && !blockedEither(p, o)) incoming.push(card(o));
  const d = daily[today()] || {};
  const q = queue.find((x) => x.pid === p.id);
  return {
    me: Object.assign(card(p), { xp: p.xp, level: levelOf(p.xp), nextLevelXp: 40 * Math.pow(levelOf(p.xp), 2), thisLevelXp: 40 * Math.pow(levelOf(p.xp) - 1, 2),
      streak: p.streak.last >= yesterday() ? p.streak.count : 0, playedToday: p.streak.last === today(), badges: p.badges, radius: p.radius, hasLoc: p.hasLoc,
      setup: p.setup, recovery: p.recovery, stats: p.stats, type: brainType(p), friendCount: friends.length, sentAsks: asks }),
    matches: mine.slice(0, 40), nearby, friends, incoming,
    daily: { day: today(), done: !!d[p.id], mine: d[p.id] || null, players: Object.keys(d).length },
    queue: q ? { game: q.game, scope: q.scope, left: Math.max(0, q.until - now()) } : null,
    badgeInfo: BADGES, games: G.GAMES
  };
}

function sse(p, event, data) {
  const msg = 'event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n';
  for (const res of live.get(p.id) || []) res.write(msg);
}
function toast(p, text) { if (p && !p.bot) sse(p, 'toast', { text }); }
let pushQueued = false;
function pushAll() {
  if (pushQueued) return;
  pushQueued = true;
  setImmediate(() => {
    pushQueued = false;
    for (const [id, set] of live) { const p = players.get(id); if (p && set.size) sse(p, 'state', snapshot(p)); }
  });
}
function pushMatch(m) {
  for (const pid of [m.a, m.b]) { const p = pid && players.get(pid); if (p) sse(p, 'match', { id: m.id }); }
  pushAll();
}

// ---------- boards ----------
function board(p, kind, scope) {
  let list = [...players.values()].filter((o) => o.setup && !blockedEither(p, o) && (o === p || scope !== 'friends' || isFriend(p, o)) &&
    (o === p || scope === 'friends' || inScope(p, o, scope)));
  let rows;
  if (kind === 'daily') {
    const d = daily[today()] || {};
    rows = list.filter((o) => d[o.id]).map((o) => ({ p: o, v: d[o.id].score, ms: d[o.id].ms }))
      .sort((x, y) => y.v - x.v || x.ms - y.ms);
  } else {
    rows = list.filter((o) => o.xp > 0 || o === p).map((o) => ({ p: o, v: o.xp })).sort((x, y) => y.v - x.v);
  }
  const top = rows.slice(0, 20).map((r, i) => Object.assign(card(r.p), { rank: i + 1, value: r.v, ms: r.ms, me: r.p === p }));
  const myRank = rows.findIndex((r) => r.p === p);
  if (myRank >= 20) top.push(Object.assign(card(p), { rank: myRank + 1, value: rows[myRank].v, ms: rows[myRank].ms, me: true }));
  return { kind, scope, rows: top, total: rows.length };
}

// ---------- actions ----------
const GAME_KEYS = Object.keys(G.GAMES);
function setLoc(p, lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number' || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) return false;
  p.lat = Math.round(lat * 1000) / 1000; // about 100 m; never sent to anyone
  p.lng = Math.round(lng * 1000) / 1000;
  p.hasLoc = true;
  return true;
}
function getMatch(p, id) {
  const m = matches.get(id);
  return m && (m.a === p.id || m.b === p.id) ? m : null;
}
function leaveQueue(p) {
  const i = queue.findIndex((x) => x.pid === p.id);
  if (i >= 0) { clearTimeout(queue[i].timer); queue.splice(i, 1); }
}

function act(p, body) {
  const other = typeof body.who === 'string' ? players.get(body.who) : null;
  const game = GAME_KEYS.includes(body.game) ? body.game : null;
  switch (body.type) {
    case 'setup': {
      if (typeof body.name !== 'string' || !ADJ.some((x) => body.name.startsWith(x) && NOUN.includes(body.name.slice(x.length)))) return 'Pick one of the suggested names.';
      if (!EMOJIS.includes(body.emoji)) return 'Pick an avatar.';
      if (typeof body.country !== 'string' || !/^([A-Z]{2})?$/.test(body.country)) return 'Pick your country.';
      if (!p.setup) { bump('setups'); logEvent('new player', body.name + (body.country ? ' (' + body.country + ')' : '')); }
      p.name = body.name; p.emoji = body.emoji; p.country = body.country; p.setup = true;
      if (COLORS.includes(body.color)) p.color = body.color;
      break;
    }
    case 'loc':
      if (!setLoc(p, body.lat, body.lng)) return 'Bad location.';
      if (typeof body.radius === 'number') p.radius = Math.max(1, Math.min(100, Math.round(body.radius)));
      bump('radarOpens');
      break;
    case 'radius':
      if (typeof body.km === 'number' && isFinite(body.km)) p.radius = Math.max(1, Math.min(100, Math.round(body.km)));
      break;
    case 'locoff':
      p.hasLoc = false; p.lat = 0; p.lng = 0;
      break;

    case 'challenge': { // a friend or someone on the radar
      if (!game) return 'Pick a game.';
      if (!other || other === p || !other.setup || blockedEither(p, other)) return 'That player is not available.';
      if (!isFriend(p, other) && !nearEachOther(p, other)) return 'You can challenge friends or people nearby.';
      const open = [...matches.values()].filter((m) => m.status === 'open' && !m.declined && ((m.a === p.id && m.b === other.id) || (m.b === p.id && m.a === other.id))).length;
      if (open >= 3) return 'You already have three games going with ' + other.name + '. Finish one first.';
      const m = newMatch(game, p, other, isFriend(p, other) ? 'friend' : 'radar');
      bump(m.via === 'friend' ? 'friendChallenges' : 'radarChallenges');
      toast(other, p.name + ' challenged you to ' + G.GAMES[game].name + '.');
      pushMatch(m);
      return { match: m.id };
    }
    case 'link': { // challenge anyone with a link
      if (!game) return 'Pick a game.';
      const m = newMatch(game, p, null, 'link');
      do { m.code = crypto.randomBytes(5).toString('base64url').replace(/[-_]/g, 'x').slice(0, 7); } while (codes.has(m.code));
      codes.set(m.code, m.id);
      bump('linksCreated');
      pushAll();
      return { match: m.id, code: m.code };
    }
    case 'claim': { // someone opened a link
      const m = matches.get(codes.get(String(body.code || '')));
      if (!m) return 'This challenge link has expired.';
      if (m.a === p.id) return { match: m.id };
      if (m.b === p.id) return { match: m.id };
      if (m.b) return 'Someone already took this challenge. Ask for a new link.';
      const a = players.get(m.a);
      if (a && blockedEither(a, p)) return 'This challenge is not available.';
      m.b = p.id; m.plays[p.id] = { ans: [], done: false };
      bump('linksClaimed');
      logEvent('link opened', (a ? a.name : '?') + ' -> ' + p.name);
      if (a) toast(a, p.name + ' accepted your ' + G.GAMES[m.game].name + ' link.');
      dirty();
      pushMatch(m);
      return { match: m.id };
    }
    case 'quick': { // play a random person in the chosen area
      if (!game) return 'Pick a game.';
      const scope = ['nearby', 'country', 'global'].includes(body.scope) ? body.scope : 'global';
      if (scope === 'nearby' && !p.hasLoc) return 'Turn on location to find people nearby.';
      if (scope === 'country' && !p.country) return 'Set your country on the Me tab first.';
      leaveQueue(p);
      const i = queue.findIndex((x) => {
        const o = players.get(x.pid);
        return o && x.game === game && x.scope === scope && !blockedEither(p, o) && inScope(p, o, scope) && isOnline(o);
      });
      if (i >= 0) {
        const w = queue[i];
        clearTimeout(w.timer); queue.splice(i, 1);
        const o = players.get(w.pid);
        const m = newMatch(game, o, p, 'quick');
        bump('quickPaired');
        sse(o, 'go', { match: m.id }); toast(o, 'Matched with ' + p.name + '!');
        pushMatch(m);
        return { match: m.id };
      }
      const entry = { pid: p.id, game, scope, until: now() + QUEUE_WAIT };
      entry.timer = setTimeout(() => {
        const j = queue.indexOf(entry);
        if (j < 0) return;
        queue.splice(j, 1);
        const m = newMatch(game, p, BOT('Robo' + pick(NOUN)), 'bot');
        sse(p, 'go', { match: m.id });
        toast(p, 'Nobody free right now, so a bot is playing you. Games against bots give half points.');
        pushAll();
      }, QUEUE_WAIT);
      queue.push(entry);
      bump('quickSearches');
      break;
    }
    case 'unqueue':
      leaveQueue(p);
      break;
    case 'bot': {
      if (!game) return 'Pick a game.';
      const m = newMatch(game, p, BOT('Robo' + pick(NOUN)), 'bot');
      pushAll();
      return { match: m.id };
    }

    case 'answer': {
      const m = getMatch(p, body.match);
      if (!m || m.status !== 'open' || m.declined) return 'This game is closed.';
      const mine = m.plays[p.id];
      if (!mine || mine.done) return 'You already finished this game.';
      if (body.round !== mine.ans.length) return 'Out of step. Reload the game.';
      const r = roundsOf(m)[body.round];
      const n = r.options.length;
      const ok = (v) => v === null || (Number.isInteger(v) && v >= 0 && v < n);
      const c = body.choice === undefined ? null : body.choice;
      const g = m.game === 'guess' ? (body.guess === undefined ? null : body.guess) : undefined;
      if (!ok(c) || (g !== undefined && !ok(g))) return 'Bad answer.';
      const ms = Math.max(300, Math.min(G.GAMES[m.game].secs * 1000, Math.round(Number(body.ms) || 0)));
      mine.ans.push({ c, g, ms: c === null ? G.GAMES[m.game].secs * 1000 : ms });
      if (mine.ans.length >= ROUNDS) {
        mine.done = true;
        const opp = m.plays[otherId(m, p.id)];
        if (opp && opp.done) finishMatch(m);
        else { const o = players.get(m.b === p.id ? m.a : m.b); if (o) toast(o, p.name + ' finished their turn in ' + G.GAMES[m.game].name + '. Your move!'); }
      }
      dirty();
      pushMatch(m);
      return { view: matchDetail(m, p.id) };
    }
    case 'seen': {
      const m = getMatch(p, body.match);
      if (m && m.status === 'done' && !m.seen[p.id]) { m.seen[p.id] = true; dirty(); }
      break;
    }
    case 'decline': {
      const m = getMatch(p, body.match);
      if (!m || m.a === p.id || m.status !== 'open') return 'Nothing to decline.';
      if (m.plays[p.id] && m.plays[p.id].ans.length) return 'You already started this game.';
      m.declined = true; m.status = 'declined';
      const a = players.get(m.a);
      if (a) toast(a, p.name + ' passed on ' + G.GAMES[m.game].name + '.');
      dirty();
      pushMatch(m);
      break;
    }
    case 'cancel': {
      const m = getMatch(p, body.match);
      if (!m || m.a !== p.id || m.status !== 'open') return 'Nothing to cancel.';
      if (m.code) codes.delete(m.code);
      matches.delete(m.id);
      dirty();
      pushAll();
      break;
    }
    case 'react': {
      const m = getMatch(p, body.match);
      if (!m || m.status !== 'done' || !REACTIONS[body.key]) return 'Cannot send that now.';
      if (m.reacts.filter((r) => r.from === p.id).length >= 3) return 'Three reactions per game.';
      m.reacts.push({ from: p.id, key: body.key });
      bump('reactions');
      dirty();
      pushMatch(m);
      break;
    }
    case 'rematch': {
      const m = getMatch(p, body.match);
      if (!m || m.status !== 'done') return 'No game to replay.';
      const g2 = GAME_KEYS.includes(body.game) ? body.game : m.game;
      if (m.bot) { const n = newMatch(g2, p, BOT(m.bot), 'bot'); pushAll(); return { match: n.id }; }
      const o = players.get(otherId(m, p.id));
      if (!o || blockedEither(p, o)) return 'They are not available.';
      const n = newMatch(g2, p, o, isFriend(p, o) ? 'friend' : 'rematch');
      toast(o, p.name + ' wants a rematch in ' + G.GAMES[g2].name + '.');
      bump('rematches');
      pushMatch(n);
      return { match: n.id };
    }

    case 'befriend': { // both must ask; the second ask makes them friends
      if (!other || other === p || blockedEither(p, other)) return 'Player not found.';
      if (isFriend(p, other)) return 'You are already friends.';
      const shared = [...matches.values()].some((m) => m.status === 'done' && ((m.a === p.id && m.b === other.id) || (m.b === p.id && m.a === other.id)));
      if (!shared) return 'Finish a game together first.';
      if (p.friends.length >= 200) return 'Your friends list is full.';
      if ((other.asks || []).includes(p.id)) {
        p.friends.push(other.id); other.friends.push(p.id);
        other.asks = other.asks.filter((x) => x !== p.id); p.asks = (p.asks || []).filter((x) => x !== other.id);
        for (const x of [p, other]) { award(x, 'friend'); if (x.friends.length >= 5) award(x, 'social'); }
        toast(other, 'You and ' + p.name + ' are now friends.');
        bump('friendships'); logEvent('new friends', p.name + ' and ' + other.name);
      } else {
        p.asks = (p.asks || []).filter((x) => x !== other.id).concat(other.id).slice(-50);
        toast(other, p.name + ' wants to add you as a friend.');
        bump('friendAsks');
      }
      dirty();
      break;
    }
    case 'unfriend':
      if (other) {
        p.friends = p.friends.filter((x) => x !== other.id); other.friends = other.friends.filter((x) => x !== p.id);
        p.asks = (p.asks || []).filter((x) => x !== other.id); other.asks = (other.asks || []).filter((x) => x !== p.id);
        dirty();
      }
      break;
    case 'ignore':
      if (other) { other.asks = (other.asks || []).filter((x) => x !== p.id); dirty(); }
      break;

    case 'daily': {
      const d = today();
      daily[d] = daily[d] || {};
      if (daily[d][p.id]) return 'You already played today\'s Daily Brain.';
      if (!Array.isArray(body.answers) || body.answers.length !== ROUNDS) return 'Bad answers.';
      const rounds = G.dailyRounds(d);
      let score = 0, ms = 0;
      body.answers.forEach((a, i) => {
        const t = Math.max(300, Math.min(20000, Math.round(Number(a && a.ms) || 20000)));
        if (a && a.c === rounds[i].answer) score++;
        ms += t;
      });
      daily[d][p.id] = { score, ms, ans: body.answers.map((a) => (a && Number.isInteger(a.c) ? a.c : null)) };
      p.xp += 10 + score * 6;
      touchStreak(p, d);
      if (score === ROUNDS) award(p, 'perfect');
      if (levelOf(p.xp) >= 5) award(p, 'level5');
      bump('dailyPlays');
      logEvent('daily brain', p.name + ' ' + score + '/5');
      dirty();
      break;
    }

    case 'block':
    case 'report': {
      if (!other || other === p) return 'Player not found.';
      if (body.type === 'report') {
        reports.push({ at: new Date().toISOString(), by: p.name + ' (' + p.id + ')', about: other.name + ' (' + other.id + ')' });
        bump('reports'); logEvent('report', p.name + ' reported ' + other.name);
      }
      if (!p.blocked.includes(other.id)) p.blocked.push(other.id);
      act(p, { type: 'unfriend', who: other.id });
      for (const m of matches.values()) {
        if (m.status === 'open' && ((m.a === p.id && m.b === other.id) || (m.b === p.id && m.a === other.id))) { m.status = 'declined'; m.declined = true; }
      }
      dirty();
      break;
    }
    default:
      return 'Unknown action.';
  }
  pushAll();
  return null;
}

// ---------- persistence ----------
let db = null, saveTimer = null, saving = false, isDirty = false;
function dirty() {
  isDirty = true;
  if (!saveTimer) saveTimer = setTimeout(() => { saveTimer = null; save(); }, 4000);
}
function serialize() {
  const ms = [];
  for (const m of matches.values()) { const c = Object.assign({}, m); delete c.rounds; ms.push(c); }
  return JSON.stringify({ v: 3, players: [...players.values()], matches: ms, reports: reports.slice(-500), stats, daily });
}
async function save() {
  if (saving || !isDirty) return;
  saving = true; isDirty = false;
  const data = serialize();
  try {
    if (db) await db.query('INSERT INTO samebrain_state (id, data, updated_at) VALUES (1, $1, now()) ON CONFLICT (id) DO UPDATE SET data = $1, updated_at = now()', [data]);
    else {
      fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
      fs.writeFileSync(DATA_FILE + '.tmp', data);
      fs.renameSync(DATA_FILE + '.tmp', DATA_FILE);
    }
  } catch (e) {
    isDirty = true;
    console.error('Save failed:', e.message);
  } finally { saving = false; }
}
function restore(raw) {
  const data = JSON.parse(raw);
  for (const p of data.players || []) {
    const fresh = makePlayer();
    recover.delete(fresh.recovery);
    const q = Object.assign(fresh, p);
    q.stats = Object.assign(makePlayer().stats, p.stats || {});
    q.stats.games = Object.assign({ same: 0, guess: 0, meld: 0, sprint: 0 }, (p.stats || {}).games || {});
    players.set(q.id, q);
    recover.set(q.recovery, q.id);
  }
  for (const m of data.matches || []) { matches.set(m.id, m); if (m.code && m.status === 'open' && !m.b) codes.set(m.code, m.id); }
  reports = data.reports || [];
  if (data.stats && data.stats.days) stats = data.stats;
  daily = data.daily || {};
}
async function load() {
  if (DATABASE_URL) {
    let Pool;
    try { Pool = require('pg').Pool; } catch (e) { console.error('DATABASE_URL is set but the "pg" package is missing. Run npm install.'); process.exit(1); }
    const local = /localhost|127\.0\.0\.1/.test(DATABASE_URL);
    db = new Pool({ connectionString: DATABASE_URL, ssl: local ? false : { rejectUnauthorized: false }, max: 3, idleTimeoutMillis: 30000 });
    db.on('error', (e) => console.error('Database connection error:', e.message));
    await db.query('CREATE TABLE IF NOT EXISTS samebrain_state (id int PRIMARY KEY, data text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())');
    const r = await db.query('SELECT data FROM samebrain_state WHERE id = 1');
    if (r.rows.length) restore(r.rows[0].data);
    console.log('Database connected. ' + players.size + ' players, ' + matches.size + ' games loaded.');
  } else {
    try { restore(fs.readFileSync(DATA_FILE, 'utf8')); console.log('Loaded ' + players.size + ' players from ' + DATA_FILE); }
    catch (e) { console.log('No saved data yet. Using ' + DATA_FILE + ' (set DATABASE_URL to use Postgres).'); }
  }
}

// ---------- housekeeping ----------
setInterval(() => {
  const t = now();
  for (const m of [...matches.values()]) {
    const age = t - m.created;
    if ((m.status === 'open' && age > MATCH_TTL) || (m.status === 'declined' && age > 86400000) || (m.status === 'done' && t - (m.doneAt || m.created) > DONE_TTL)) {
      if (m.code) codes.delete(m.code);
      matches.delete(m.id);
      isDirty = true;
    }
  }
  for (const p of [...players.values()]) {
    if (isOnline(p)) p.lastSeen = t;
    if (p.xp === 0 && !p.friends.length && t - p.lastSeen > IDLE_FORGET) { players.delete(p.id); recover.delete(p.recovery); isDirty = true; }
  }
  for (const d of Object.keys(daily)) if (d < new Date(t - 14 * 86400000).toISOString().slice(0, 10)) { delete daily[d]; isDirty = true; }
  if (isDirty) dirty();
  pushAll();
}, 30000).unref();

// ---------- admin page ----------
const STAT_COLS = [['visits', 'Visits'], ['crawlers', 'Bots'], ['newPlayers', 'New'], ['returns', 'Returning'], ['setups', 'Profiles'],
  ['matches', 'Games'], ['matchesDone', 'Finished'], ['matches_same', 'Same Brain'], ['matches_guess', 'Guess Me'], ['matches_meld', 'Mind Meld'],
  ['matches_sprint', 'Sprint'], ['dailyPlays', 'Daily'], ['botMatches', 'vs bot'], ['quickSearches', 'Quick'], ['quickPaired', 'Paired'],
  ['linksCreated', 'Links'], ['linkVisits', 'Link opens'], ['linksClaimed', 'Links played'], ['friendChallenges', 'Friend games'],
  ['radarOpens', 'Radar'], ['radarChallenges', 'Radar games'], ['friendships', 'Friends'], ['reactions', 'Reactions'], ['cards', 'Cards shared'], ['reports', 'Reports']];

function adminPage() {
  const all = [...players.values()];
  const count = (f) => all.filter(f).length;
  const day = today();
  const countries = {};
  for (const p of all) if (p.setup) countries[p.country || '??'] = (countries[p.country || '??'] || 0) + 1;
  const tiles = [
    ['Online now', count(isOnline)], ['Active today', count((p) => p.streak.last === day || (p.lastSeen > Date.parse(day)))],
    ['Players', count((p) => p.setup)], ['Radar on', count((p) => p.hasLoc)], ['Open games', [...matches.values()].filter((m) => m.status === 'open').length],
    ['Friendships', all.reduce((n, p) => n + p.friends.length, 0) / 2], ['Daily Brain today', Object.keys(daily[day] || {}).length],
    ['Streaks of 3+', count((p) => p.streak.last >= yesterday() && p.streak.count >= 3)]
  ];
  const days = Object.keys(stats.days).sort().reverse().slice(0, 30);
  const total = {};
  for (const d of Object.keys(stats.days)) for (const k in stats.days[d]) total[k] = (total[k] || 0) + stats.days[d][k];
  const row = (label, obj, cls) => '<tr' + (cls ? ' class="' + cls + '"' : '') + '><th>' + esc(label) + '</th>' + STAT_COLS.map((c) => '<td>' + (obj[c[0]] || 0) + '</td>').join('') + '</tr>';
  const table = (head, rows, empty) => '<div class="scroll"><table><thead><tr>' + head.map((h, i) => '<th' + (i ? ' style="text-align:left"' : '') + '>' + h + '</th>').join('') +
    '</tr></thead><tbody>' + (rows.join('') || '<tr><td class="l" colspan="' + head.length + '">' + empty + '</td></tr>') + '</tbody></table></div>';
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<meta name="robots" content="noindex"><meta http-equiv="refresh" content="30"><title>Same Brain? activity</title><style>' +
    'body{font-family:system-ui,sans-serif;margin:0;padding:20px;background:#f6f4ee;color:#1d1a3a}h1{margin:0 0 4px}h2{margin:28px 0 8px;font-size:18px}' +
    '.muted{color:#666;font-size:14px}.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:10px;margin-top:14px}' +
    '.tile{background:#fff;border:1px solid #ddd;border-radius:10px;padding:10px 12px}.tile b{display:block;font-size:26px;font-variant-numeric:tabular-nums}' +
    '.scroll{overflow-x:auto;background:#fff;border:1px solid #ddd;border-radius:10px}table{border-collapse:collapse;font-size:13px;width:100%}' +
    'th,td{padding:6px 10px;border-bottom:1px solid #eee;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}th:first-child,td.l{text-align:left}' +
    'thead th{background:#1d1a3a;color:#fff}tr.total th,tr.total td{font-weight:700;background:#fff3cf}' +
    '</style></head><body><h1>Same Brain? activity</h1>' +
    '<p class="muted">Counting since ' + esc(stats.since.slice(0, 16).replace('T', ' ')) + ' UTC. Days are UTC. Storage: ' + (db ? 'database' : 'local file') + '. Refreshes every 30 seconds.</p>' +
    '<div class="tiles">' + tiles.map((t) => '<div class="tile"><b>' + t[1] + '</b>' + esc(t[0]) + '</div>').join('') + '</div>' +
    '<h2>Per day</h2><div class="scroll"><table><thead><tr><th>Day</th>' + STAT_COLS.map((c) => '<th>' + c[1] + '</th>').join('') + '</tr></thead><tbody>' +
    row('All time', total, 'total') + days.map((d) => row(d, stats.days[d])).join('') + '</tbody></table></div>' +
    '<h2>Players by country</h2>' + table(['Country', 'Players'], Object.entries(countries).sort((a, b) => b[1] - a[1]).map((c) => '<tr><th>' + esc(c[0]) + '</th><td class="l">' + c[1] + '</td></tr>'), 'Nobody yet.') +
    '<h2>Latest activity</h2>' + table(['Time (UTC)', 'What', 'Who'], stats.events.slice(-100).reverse().map((e) =>
      '<tr><th>' + new Date(e.at).toISOString().slice(5, 19).replace('T', ' ') + '</th><td class="l">' + esc(e.type) + '</td><td class="l">' + esc(e.detail) + '</td></tr>'), 'Nothing yet.') +
    '<h2>Reports</h2>' + table(['Time (UTC)', 'Reported by', 'About'], reports.slice(-100).reverse().map((r) =>
      '<tr><th>' + esc(r.at.slice(0, 19).replace('T', ' ')) + '</th><td class="l">' + esc(r.by) + '</td><td class="l">' + esc(r.about) + '</td></tr>'), 'No reports.') +
    '</body></html>';
}
function adminAllowed(req, url) {
  if (!ADMIN_KEY) return false;
  const h = (v) => crypto.createHash('sha256').update(String(v)).digest();
  const same = (v) => typeof v === 'string' && crypto.timingSafeEqual(h(v), h(ADMIN_KEY));
  const cookie = /(?:^|;\s*)sbadmin=([^;]+)/.exec(req.headers.cookie || '');
  return same(url.searchParams.get('key')) || (cookie && same(decodeURIComponent(cookie[1])));
}

// ---------- http ----------
function json(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(obj));
}
function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 8192) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch (e) { resolve(null); } });
    req.on('error', () => resolve(null));
  });
}
function auth(id, token) {
  const p = typeof id === 'string' ? players.get(id) : null;
  return p && typeof token === 'string' && p.token === token ? p : null;
}
const siteUrl = (req) => (req.headers['x-forwarded-proto'] || 'http').split(',')[0] + '://' + req.headers.host;
const isCrawler = (req) => /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|lighthouse|monitor/i.test(req.headers['user-agent'] || '');

function sendIndex(req, res, meta) {
  let html = fs.readFileSync(INDEX_PATH, 'utf8').replace(/__SITE_URL__/g, siteUrl(req));
  html = html.replace('<!--GOOGLE_VERIFY-->', GOOGLE_VERIFY ? '<meta name="google-site-verification" content="' + esc(GOOGLE_VERIFY) + '">' : '');
  if (meta) {
    html = html.replace(/<meta property="og:title" content="[^"]*">/, '<meta property="og:title" content="' + esc(meta.title) + '">')
      .replace(/<meta property="og:description" content="[^"]*">/, '<meta property="og:description" content="' + esc(meta.text) + '">')
      .replace('<meta name="robots" content="index">', '<meta name="robots" content="noindex">');
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
  res.end(html);
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) {
      bump(isCrawler(req) ? 'crawlers' : 'visits');
      return sendIndex(req, res);
    }
    if (req.method === 'GET' && /^\/c\/[A-Za-z0-9]{4,12}$/.test(url.pathname)) {
      const m = matches.get(codes.get(url.pathname.slice(3)));
      const a = m && players.get(m.a);
      if (!isCrawler(req)) bump('linkVisits');
      return sendIndex(req, res, a ? { title: a.name + ' challenged you to ' + G.GAMES[m.game].name + '!', text: G.GAMES[m.game].blurb + ' Free, no sign up, about a minute.' }
        : { title: 'Same Brain? Mind games with friends', text: 'This challenge has expired, but you can start a new game.' });
    }
    if (req.method === 'GET' && url.pathname === '/healthz') return json(res, 200, { ok: true });
    if (req.method === 'GET' && url.pathname === '/robots.txt') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      return res.end('User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\nDisallow: /c/\nSitemap: ' + siteUrl(req) + '/sitemap.xml\n');
    }
    if (req.method === 'GET' && url.pathname === '/sitemap.xml') {
      res.writeHead(200, { 'Content-Type': 'application/xml' });
      return res.end('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>' + siteUrl(req) + '/</loc></url></urlset>\n');
    }
    if (req.method === 'GET' && url.pathname === '/admin') {
      if (!adminAllowed(req, url)) {
        res.writeHead(ADMIN_KEY ? 401 : 404, { 'Content-Type': 'text/plain' });
        return res.end(ADMIN_KEY ? 'Add ?key=YOUR_ADMIN_KEY to the address.' : 'The activity page is off. Set the ADMIN_KEY environment variable to turn it on.');
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store',
        'Set-Cookie': 'sbadmin=' + encodeURIComponent(ADMIN_KEY) + '; HttpOnly; Secure; SameSite=Strict; Path=/admin; Max-Age=2592000' });
      return res.end(adminPage());
    }

    if (req.method === 'POST' && url.pathname === '/api/join') {
      const body = await readBody(req);
      if (!body || body.adult !== true) return json(res, 400, { error: 'You must confirm you are 18 or older.' });
      let p = auth(body.id, body.token);
      if (!p && typeof body.recovery === 'string') {
        const id = recover.get(body.recovery.trim().toUpperCase());
        p = id ? players.get(id) : null;
        if (!p) return json(res, 400, { error: 'That recovery code was not found. Check it and try again.' });
        logEvent('account restored', p.name);
      }
      if (p) bump('returns');
      else {
        if (players.size >= MAX_PLAYERS) return json(res, 503, { error: 'Same Brain is full right now. Try again later.' });
        p = makePlayer();
        p.country = /^[A-Z]{2}$/.test(req.headers['cf-ipcountry'] || '') ? req.headers['cf-ipcountry'] : '';
        players.set(p.id, p);
        recover.set(p.recovery, p.id);
        bump('newPlayers');
      }
      p.lastSeen = now();
      offlineAt.set(p.id, now());
      dirty();
      return json(res, 200, { id: p.id, token: p.token, names: nameSuggestions(), emojis: EMOJIS, colors: COLORS, country: p.country });
    }
    if (req.method === 'GET' && url.pathname === '/api/names') return json(res, 200, { names: nameSuggestions() });

    if (req.method === 'GET' && url.pathname === '/api/events') {
      const p = auth(url.searchParams.get('id'), url.searchParams.get('token'));
      if (!p) return json(res, 401, { error: 'Unknown player.' });
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'Connection': 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write('retry: 3000\n\n');
      if (!live.has(p.id)) live.set(p.id, new Set());
      live.get(p.id).add(res);
      sse(p, 'state', snapshot(p));
      const ping = setInterval(() => res.write(': ping\n\n'), 25000);
      pushAll();
      req.on('close', () => {
        clearInterval(ping);
        const set = live.get(p.id);
        if (set) { set.delete(res); if (!set.size) { live.delete(p.id); offlineAt.set(p.id, now()); } }
        setTimeout(() => { if (!isOnline(p)) { leaveQueue(p); pushAll(); } }, OFFLINE_GRACE + 1000);
      });
      return;
    }

    if (req.method === 'GET' && url.pathname.startsWith('/api/')) {
      const p = auth(url.searchParams.get('id'), url.searchParams.get('token'));
      if (!p) return json(res, 401, { error: 'Unknown player.' });
      if (url.pathname === '/api/match') {
        const m = getMatch(p, url.searchParams.get('m'));
        if (!m) return json(res, 404, { error: 'This game is no longer available.' });
        return json(res, 200, { view: matchDetail(m, p.id) });
      }
      if (url.pathname === '/api/board') {
        const kind = url.searchParams.get('kind') === 'daily' ? 'daily' : 'xp';
        const scope = ['friends', 'nearby', 'country', 'global'].includes(url.searchParams.get('scope')) ? url.searchParams.get('scope') : 'global';
        return json(res, 200, board(p, kind, scope));
      }
      if (url.pathname === '/api/daily') {
        const d = today();
        const mine = (daily[d] || {})[p.id];
        const rounds = G.dailyRounds(d);
        return json(res, 200, { day: d, done: !!mine, mine: mine || null,
          rounds: rounds.map((r, i) => Object.assign(G.publicRound('sprint', r), mine ? { answer: r.answer, picked: mine.ans ? mine.ans[i] : null } : {})) });
      }
      return json(res, 404, { error: 'Not found.' });
    }

    if (req.method === 'POST' && url.pathname === '/api/act') {
      const body = await readBody(req);
      const p = body && auth(body.id, body.token);
      if (!p) return json(res, 401, { error: 'Unknown player.' });
      if (body.type === 'card') { bump('cards'); return json(res, 200, { ok: true }); }
      const out = act(p, body);
      if (typeof out === 'string') return json(res, 400, { error: out });
      return json(res, 200, Object.assign({ ok: true }, out || {}));
    }
    json(res, 404, { error: 'Not found.' });
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, 500, { error: 'Server error.' });
  }
});

async function shutdown() {
  if (saveTimer) clearTimeout(saveTimer);
  isDirty = true;
  await save();
  process.exit(0);
}
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, shutdown);

load().then(() => {
  server.listen(PORT, () => console.log('Same Brain? running on port ' + PORT + (ADMIN_KEY ? '' : ' (activity page off: set ADMIN_KEY)')));
}).catch((e) => { console.error('Could not start:', e.message); process.exit(1); });
