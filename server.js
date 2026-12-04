// Same Brain? v0.5 - mind games with friends, people nearby, or anyone. English and Arabic.
// Plain Node (18+). Postgres when DATABASE_URL is set, otherwise a local JSON file.
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const G = require('./games');
const C = require('./content');
const store = require('./store');
const admin = require('./admin');
const pages = require('./pages');

const PORT = process.env.PORT || 3000;
const ADMIN_USER = (process.env.ADMIN_USER || 'admin').trim();
const ADMIN_PASSWORD = (process.env.ADMIN_PASSWORD || process.env.ADMIN_KEY || '').trim();
const GOOGLE_VERIFY = (process.env.GOOGLE_VERIFY || '').trim();
const DATABASE_URL = process.env.DATABASE_URL || '';
const DATA_FILE = process.env.DATA_FILE || path.join(__dirname, 'data', 'state.json');
const RESEND_API_KEY = (process.env.RESEND_API_KEY || '').trim();
const MAIL_FROM = (process.env.MAIL_FROM || 'Same Brain <hello@playsamebrain.com>').trim();
const SITE_URL = (process.env.SITE_URL || '').trim().replace(/\/$/, '');
const HOUR_TIME = (process.env.BRAIN_HOUR || '21:00').trim();
const HOUR_TZ = (process.env.BRAIN_HOUR_TZ || 'Asia/Beirut').trim();
const INDEX_PATH = path.join(__dirname, 'public', 'index.html');

const ROUNDS = G.ROUNDS;
const MATCH_TTL = 3 * 86400000, DONE_TTL = 30 * 86400000, IDLE_FORGET = 30 * 86400000;
const QUEUE_WAIT = 10000, OFFLINE_GRACE = 15000, MAX_PLAYERS = 20000;
const SEASON_EPOCH = Date.UTC(2026, 10, 30); // Monday 30 Nov 2026
const SEASON_MS = 28 * 86400000;
const SEASON_EMOJIS = ['🐉', '🦅', '🦈', '🐺', '🦚', '🐳', '🦖', '🐲'];
const HOUR_Q_MS = 10000, HOUR_REVEAL_MS = 4000, HOUR_ROUNDS = 10, HOUR_LOBBY_MS = 15 * 60000;
const ACCESS = { '1d': 86400000, '7d': 7 * 86400000, '30d': 30 * 86400000 };
const REACTIONS = ['gg', 'ha', 'twin', 'how', 'again', 'wow'];

const ADJ = ['Sleepy', 'Dizzy', 'Sneaky', 'Turbo', 'Fancy', 'Grumpy', 'Wobbly', 'Cosmic', 'Crispy', 'Jumpy', 'Salty', 'Fluffy', 'Mighty', 'Shy', 'Loud',
  'Lucky', 'Spicy', 'Chill', 'Dramatic', 'Polite', 'Clever', 'Bouncy', 'Brave', 'Witty', 'Zesty', 'Quiet', 'Rapid', 'Golden', 'Secret', 'Funky'];
const NOUN = ['Falafel', 'Penguin', 'Cactus', 'Otter', 'Mango', 'Octopus', 'Llama', 'Pickle', 'Waffle', 'Panda', 'Taco', 'Hedgehog', 'Koala', 'Pretzel',
  'Flamingo', 'Dumpling', 'Sloth', 'Croissant', 'Owl', 'Avocado', 'Comet', 'Noodle', 'Rocket', 'Walrus', 'Biscuit', 'Lemon', 'Fox', 'Pigeon', 'Cedar', 'Kibbeh'];
const EMOJIS = ['🦉', '🐧', '🦊', '🐼', '🐙', '🦦', '🐨', '🦥', '🦩', '🦔', '🐸', '🐯', '🦁', '🐢', '🦄', '🐝', '🌵', '🥑', '🧆', '🍩', '🚀', '⭐', '🌈', '🎈'];
const COLORS = ['#FF5D5D', '#2FCFA8', '#6C8CFF', '#FF9F1C', '#C77DFF', '#FF7AB6'];

const BADGES = {
  first: ['🎉', 'First game', 'أول لعبة', 'Finish your first game', 'خلّص أول لعبة'],
  friend: ['🤝', 'Friendly', 'اجتماعي', 'Add your first friend', 'زيد أول صاحب'],
  social: ['🫂', 'Popular', 'محبوب', 'Have 5 friends', 'صار عندك ٥ أصحاب'],
  twin: ['👯', 'Twin brains', 'توأم', 'Score 100% in Same Brain or Mind Meld', 'جيب ١٠٠٪ بنفس المخ أو توارد أفكار'],
  perfect: ['⚡', 'Flawless', 'بلا غلطة', 'Get 5 of 5 in Brain Sprint or Daily Brain', 'جيب ٥ من ٥ بسباق المخ أو مخ اليوم'],
  reader: ['🔮', 'Mind reader', 'قارئ أفكار', 'Guess all 5 in Guess Me', 'حزّر الخمسة بحزّرني'],
  streak3: ['🔥', 'On fire', 'مولّع', 'Play 3 days in a row', 'إلعب ٣ أيام ورا بعض'],
  streak7: ['🌋', 'Unstoppable', 'ما حدا بيوقّفك', 'Play 7 days in a row', 'إلعب ٧ أيام ورا بعض'],
  level5: ['🏅', 'Level 5', 'المستوى ٥', 'Reach level 5', 'وصال للمستوى ٥'],
  explorer: ['🧭', 'Explorer', 'مستكشف', 'Play all four games', 'إلعب الألعاب الأربعة'],
  hour: ['📺', 'Prime time', 'وقت الذروة', 'Play a Brain Hour', 'إلعب ساعة المخ'],
  author: ['✍️', 'Question writer', 'كاتب أسئلة', 'Get a question of yours approved', 'انقبل سؤال من عندك'],
  party: ['🎭', 'Party starter', 'روح السهرة', 'Play Shou Hayda?!', 'إلعب شو هيدا؟!'],
  patriot: ['🏙️', 'Local hero', 'ابن المنطقة', 'Pick your area for Area Wars', 'اختار منطقتك بحرب المناطق']
};

const now = () => Date.now();
const rid = (n) => crypto.randomBytes(n).toString('hex');
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const today = () => new Date().toISOString().slice(0, 10);
const yesterday = () => new Date(Date.now() - 86400000).toISOString().slice(0, 10);
const levelOf = (xp) => 1 + Math.floor(Math.sqrt(xp / 40));
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tr = (p, en, ar) => (p && p.lang === 'ar' ? ar : en);
const gname = (p, key) => G.L((G.GAMES[key] || G.PARTY).name, p ? p.lang : 'en');
function weekKey(t) { const d = new Date(t || now()); const day = (d.getUTCDay() + 6) % 7; return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - day)).toISOString().slice(0, 10); }
const seasonOf = (t) => 1 + Math.floor(((t || now()) - SEASON_EPOCH) / SEASON_MS);
const seasonEnd = (s) => SEASON_EPOCH + s * SEASON_MS;

// ---------- state ----------
let players = new Map(), matches = new Map(), groups = new Map(), accounts = new Map();
const codes = new Map(), recover = new Map(), groupCodes = new Map(), tokens = new Map();
const queue = [];
let reports = [], accessReqs = [], submissions = [], hourHistory = [], seasonsDone = [];
let stats = { since: new Date().toISOString(), days: {} };
let settings = { banner: null, hourOverride: null };
let daily = {}, areaPts = {};
let hour = null;
const dirtyDays = new Set();
let uniques = { day: '', seen: new Set() };
const live = new Map(), offlineAt = new Map();

function bump(key, n) { const d = today(); (stats.days[d] = stats.days[d] || {})[key] = (stats.days[d][key] || 0) + (n || 1); dirtyDays.add(d); dirty(); }
function logEvent(type, detail, pid) { store.event(type, detail, pid); }
function markActive(p) {
  const d = today();
  p.days = p.days || [];
  if (p.days[p.days.length - 1] !== d) { p.days.push(d); if (p.days.length > 120) p.days.shift(); if (p.days.length > 1) bump('activeReturning'); }
}
function nameSuggestions() { const out = new Set(); while (out.size < 3) out.add(pick(ADJ) + pick(NOUN)); return [...out]; }
function makeRecovery() {
  const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let s;
  do { s = 'SB-' + [0, 1].map(() => Array.from({ length: 4 }, () => A[crypto.randomInt(A.length)]).join('')).join('-'); } while (recover.has(s));
  return s;
}
function makePlayer() {
  return {
    id: rid(6), token: rid(16), recovery: makeRecovery(), name: pick(ADJ) + pick(NOUN), emoji: pick(EMOJIS), color: pick(COLORS),
    lang: 'en', country: '', area: '', hasLoc: false, lat: 0, lng: 0, radius: 15, xp: 0, wk: { k: '', xp: 0 }, season: { s: 0, xp: 0 },
    streak: { count: 0, last: '' }, badges: [], unlocked: [], medals: [], account: null, accessUntil: 0,
    stats: { games: { same: 0, guess: 0, meld: 0, sprint: 0 }, wins: 0, sameHit: 0, sameAll: 0, guessHit: 0, guessAll: 0, sprintHit: 0, sprintAll: 0, sprintMs: 0, hours: 0, parties: 0 },
    friends: [], blocked: [], asks: [], groups: [], created: now(), lastSeen: now(), setup: false
  };
}
const isOnline = (p) => (live.get(p.id) || new Set()).size > 0 || now() - (offlineAt.get(p.id) || 0) < OFFLINE_GRACE;
const blockedEither = (a, b) => !!(a.banned || b.banned) || a.blocked.includes(b.id) || b.blocked.includes(a.id);
const isFriend = (a, b) => a.friends.includes(b.id) && b.friends.includes(a.id);
const shareGroup = (a, b) => (a.groups || []).some((g) => (b.groups || []).includes(g));
const hasAccess = (p) => p.accessUntil > now();
const areaKey = (p) => (p.country ? p.country + (p.area ? ':' + p.area : '') : '');
function areaName(key, lang) {
  if (!key) return '';
  const [cc, a] = key.split(':');
  if (a) { const row = (C.AREAS[cc] || []).find((x) => x[0] === a); if (row) return lang === 'ar' ? row[2] : row[1]; }
  return cc;
}
function card(p) {
  if (!p) return { id: '', name: 'Someone', emoji: '👻', color: '#999', level: 1, country: '' };
  return { id: p.id, name: p.name, emoji: p.emoji, color: p.color, level: levelOf(p.xp), country: p.country, area: p.area || '', bot: !!p.bot };
}
const BOT = (name) => ({ id: 'bot', bot: true, name: name || 'RoboBrain', emoji: '🤖', color: '#9AA0B5', xp: 0, country: '' });

function addXp(p, n) {
  if (!n) return;
  p.xp += n;
  const wk = weekKey(), s = seasonOf();
  if (p.wk.k !== wk) p.wk = { k: wk, xp: 0 };
  p.wk.xp += n;
  if (p.season.s !== s) p.season = { s, xp: 0 };
  p.season.xp += n;
  if (p.season.xp >= 300) {
    const e = SEASON_EMOJIS[(s - 1) % SEASON_EMOJIS.length];
    if (!p.unlocked.includes(e)) { p.unlocked.push(e); toast(p, tr(p, 'Season avatar unlocked: ' + e + ' Pick it in Edit player.', 'فتحت أفاتار الموسم: ' + e + ' اختارو من تعديل اللاعب.')); }
  }
  const ak = areaKey(p);
  if (ak) { const w = (areaPts[wk] = areaPts[wk] || {}); w[ak] = (w[ak] || 0) + n; }
  if (levelOf(p.xp) >= 5) award(p, 'level5');
}

function distKm(a, b) {
  const R = 6371, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const distLabel = (d, lang) => (d < 1 ? (lang === 'ar' ? 'أقل من ١ كم' : 'under 1 km') : (lang === 'ar' ? 'حوالي ' + Math.round(d) + ' كم' : 'about ' + Math.round(d) + ' km'));
function nearEachOther(a, b) { if (!a.hasLoc || !b.hasLoc) return false; const d = distKm(a, b); return d <= a.radius && d <= b.radius; }
function inScope(a, b, scope) {
  if (scope === 'nearby') return nearEachOther(a, b);
  if (scope === 'country') return !!a.country && a.country === b.country;
  return true;
}
function suggestArea(p) {
  if (!p.hasLoc || !C.AREAS[p.country || 'LB']) return '';
  let best = null, bd = 1e9;
  for (const a of C.AREAS.LB) { const d = distKm(p, { lat: a[3], lng: a[4] }); if (d < bd) { bd = d; best = a[0]; } }
  return bd < 40 ? best : '';
}

// ---------- approved player questions ----------
const approvedQuestions = () => submissions.filter((s) => s.status === 'approved').map((s) => ({ id: s.id, q: s.q, o: s.o, qa: s.q, oa: s.o, by: s.by }));

// ---------- matches ----------
function newMatch(game, a, b, via) {
  const m = { id: rid(6), game, via, a: a.id, b: b ? (b.bot ? 'bot' : b.id) : null, bot: b && b.bot ? b.name : null,
    code: null, created: now(), status: 'open', plays: {}, reacts: [], seen: {}, declined: false,
    rounds: G.buildRounds(game, crypto.randomInt(2 ** 31), approvedQuestions()) };
  m.plays[a.id] = { ans: [], done: false };
  if (b) m.plays[b.bot ? 'bot' : b.id] = { ans: [], done: false };
  matches.set(m.id, m);
  if (b && b.bot) botPlay(m);
  bump('matches_' + game); bump('matches');
  if (via === 'bot') bump('botMatches');
  dirty();
  return m;
}
const otherId = (m, id) => (m.a === id ? (m.bot ? 'bot' : m.b) : m.a);
function botPlay(m) { m.plays.bot = { ans: m.rounds.map((r) => { const t = G.botTurn(m.game, r); return { c: t.choice, g: t.guess, ms: t.ms }; }), done: true }; }
function roundScore(m, i, mine, theirs) {
  const r = m.rounds[i];
  if (!mine || !theirs) return { hit: false };
  if (m.game === 'same' || m.game === 'meld') return { hit: mine.c !== null && mine.c === theirs.c };
  if (m.game === 'guess') return { hit: mine.g != null && mine.g === theirs.c, theirHit: theirs.g != null && theirs.g === mine.c };
  return { hit: mine.c === r.answer, theirHit: theirs.c === r.answer };
}
function totals(m, pid) {
  const mine = m.plays[pid], theirs = m.plays[otherId(m, pid)];
  let me = 0, them = 0, meMs = 0, themMs = 0;
  for (let i = 0; i < ROUNDS; i++) {
    const x = mine.ans[i], y = theirs && theirs.ans[i];
    if (m.game === 'sprint') {
      const r = m.rounds[i];
      if (x && x.c === r.answer) me++;
      if (y && y.c === r.answer) them++;
      meMs += x ? x.ms : 0; themMs += y ? y.ms : 0;
    } else if (m.game === 'guess') {
      if (x && y && x.g != null && x.g === y.c) me++;
      if (x && y && y.g != null && y.g === x.c) them++;
    } else if (x && y && x.c !== null && x.c === y.c) { me++; them++; }
  }
  let outcome = 'tie';
  if (!G.GAMES[m.game].coop) {
    if (me > them || (me === them && m.game === 'sprint' && meMs < themMs)) outcome = 'win';
    else if (me < them || (me === them && m.game === 'sprint' && meMs > themMs)) outcome = 'lose';
  }
  return { me, them, meMs, themMs, outcome };
}
const VERDICTS = {
  same: [['Total opposites. Scientists are baffled.', 'عكس بعض تماماً. العلماء محتارين.'], ['One thing in common. It is a start.', 'شي واحد مشترك. بداية.'],
    ['Some overlap. A shy Venn diagram.', 'في شوية تشابه. خجولين.'], ['More alike than not. Suspicious.', 'متشابهين أكتر من اللازم. مشبوه.'],
    ['Nearly the same brain. Who copied who?', 'تقريباً نفس المخ. مين نقل عن مين؟'], ['SAME BRAIN. Separated at birth?', 'نفس المخ! انفصلتوا عند الولادة؟']],
  meld: [['Two different radio stations.', 'كل واحد على إذاعة.'], ['One spark of telepathy.', 'شرارة توارد وحدة.'], ['Your brains are waving at each other.', 'مخّكن عم يلوّحوا لبعض.'],
    ['Proper mind meld going on.', 'توارد أفكار حقيقي.'], ['Almost one brain in two heads.', 'تقريباً مخ واحد براسين.'], ['Perfect mind meld. Spooky.', 'توارد كامل. بيخوّف.']]
};
function verdict(m, t, p) {
  if (m.game === 'same' || m.game === 'meld') { const v = VERDICTS[m.game][t.me]; return tr(p, v[0], v[1]); }
  if (t.outcome === 'win') return m.game === 'guess' ? tr(p, 'You read their mind better.', 'قريت أفكارن أحسن.') : tr(p, 'You win. Big brain energy.', 'ربحت. مخ كبير.');
  if (t.outcome === 'lose') return m.game === 'guess' ? tr(p, 'They know you better than you know them.', 'بيعرفوك أكتر ما بتعرفن.') : tr(p, 'They were faster this time.', 'كانوا أسرع هالمرة.');
  return tr(p, 'Dead even. Rematch?', 'تعادل. منعيد؟');
}
function finishMatch(m) {
  m.status = 'done'; m.doneAt = now(); m.xp = {};
  for (const pid of [m.a, m.b]) {
    const p = players.get(pid);
    if (!p) continue;
    const t = totals(m, pid);
    let xp = 10 + t.me * (m.game === 'sprint' ? 8 : 10) + (t.outcome === 'win' ? 10 : 0);
    if (m.bot) xp = Math.round(xp / 2);
    m.xp[pid] = xp;
    addXp(p, xp);
    const s = p.stats;
    s.games[m.game] = (s.games[m.game] || 0) + 1;
    if (t.outcome === 'win') s.wins++;
    if (m.game === 'same' || m.game === 'meld') { s.sameHit += t.me; s.sameAll += ROUNDS; if (t.me === ROUNDS) award(p, 'twin'); }
    if (m.game === 'guess') { s.guessHit += t.me; s.guessAll += ROUNDS; if (t.me === ROUNDS) award(p, 'reader'); }
    if (m.game === 'sprint') { s.sprintHit += t.me; s.sprintAll += ROUNDS; s.sprintMs += t.meMs; if (t.me === ROUNDS) award(p, 'perfect'); }
    award(p, 'first');
    if (['same', 'guess', 'meld', 'sprint'].every((g) => s.games[g] > 0)) award(p, 'explorer');
    touchStreak(p);
  }
  bump('matchesDone'); bump('done_' + m.game);
  logEvent('game finished', G.GAMES[m.game].name.en + ': ' + [players.get(m.a), m.bot ? { name: m.bot } : players.get(m.b)].map((x) => (x ? x.name : '?')).join(' vs '));
  dirty();
}
function touchStreak(p) {
  const day = today();
  if (p.streak.last === day) return;
  p.streak.count = p.streak.last === yesterday() ? p.streak.count + 1 : 1;
  p.streak.last = day;
  if (p.streak.count >= 3) award(p, 'streak3');
  if (p.streak.count >= 7) award(p, 'streak7');
}
function award(p, key) {
  if (!p || p.badges.includes(key)) return;
  p.badges.push(key);
  const b = BADGES[key];
  toast(p, b[0] + ' ' + tr(p, 'Badge unlocked: ' + b[1], 'وسام جديد: ' + b[2]));
}
const TYPES = {
  lightning: ['⚡', 'Lightning Brain', 'مخ البرق', 'Quick and sharp. Puzzles do not stand a chance.', 'سريع وحادّ. الألغاز ما إلها فرصة.'],
  reader: ['🔮', 'Mind Reader', 'قارئ الأفكار', 'You can guess what people will say before they say it.', 'بتعرف شو رح يقولوا الناس قبل ما يقولوه.'],
  twin: ['👯', 'Twin Brain', 'المخ التوأم', 'You think like everyone else, in the best way. Easy to click with.', 'بتفكّر متل الكل بأحلى طريقة. بتركب مع الكل.'],
  wild: ['🌪️', 'Wild Brain', 'المخ المجنون', 'Nobody thinks like you. Unpredictable and proud of it.', 'ما حدا بيفكّر متلك. ما حدا بيتوقّعك وفخور.'],
  steady: ['🧭', 'Steady Brain', 'المخ الرزين', 'Balanced, calm and reliable in every game.', 'متوازن وهادي ويُعتمد عليه بكل لعبة.']
};
function brainType(p) {
  const s = p.stats, played = Object.values(s.games).reduce((a, b) => a + b, 0);
  if (played < 5) return { key: null, need: 5 - played };
  let key = 'steady';
  if (s.sprintAll >= 10 && s.sprintHit / s.sprintAll >= 0.8 && s.sprintMs / s.sprintAll < 7000) key = 'lightning';
  else if (s.guessAll >= 10 && s.guessHit / s.guessAll >= 0.55) key = 'reader';
  else if (s.sameAll >= 10 && s.sameHit / s.sameAll >= 0.55) key = 'twin';
  else if (s.sameAll >= 10 && s.sameHit / s.sameAll <= 0.25) key = 'wild';
  const T = TYPES[key];
  return { key, icon: T[0], name: tr(p, T[1], T[2]), text: tr(p, T[3], T[4]) };
}

// ---------- views ----------
function matchSummary(m, pid) {
  const oid = otherId(m, pid), opp = m.bot ? BOT(m.bot) : players.get(oid);
  const mine = m.plays[pid], theirs = oid ? m.plays[oid] : null;
  let state;
  if (m.status === 'done') state = m.seen[pid] ? 'done' : 'result';
  else if (m.declined) state = 'declined';
  else if (!mine.done) state = mine.ans.length ? 'playing' : (m.a === pid ? 'start' : 'invited');
  else state = 'waiting';
  const s = { id: m.id, game: m.game, state, opp: oid ? card(opp) : null, via: m.via, code: m.a === pid ? m.code : null, created: m.created,
    mine: mine.ans.length, theirs: theirs ? theirs.ans.length : 0, oppOnline: !!(opp && !opp.bot && isOnline(opp)) };
  if (m.status === 'done') { const t = totals(m, pid); s.score = [t.me, t.them]; s.outcome = t.outcome; }
  return s;
}
function matchDetail(m, pid) {
  const me = players.get(pid), lang = me ? me.lang : 'en';
  const oid = otherId(m, pid), opp = m.bot ? BOT(m.bot) : (oid ? players.get(oid) : null);
  const mine = m.plays[pid], theirs = oid ? m.plays[oid] : null;
  const info = G.GAMES[m.game];
  const view = { id: m.id, game: m.game, info: { emoji: info.emoji, secs: info.secs, name: G.L(info.name, lang), blurb: G.L(info.blurb, lang) },
    status: m.status, isA: m.a === pid, code: m.a === pid ? m.code : null, opp: opp ? card(opp) : null, oppOnline: !!(opp && !opp.bot && isOnline(opp)),
    oppProgress: theirs ? theirs.ans.length : 0, myProgress: mine.ans.length, done: mine.done, rounds: [] };
  for (let i = 0; i < ROUNDS; i++) {
    const x = mine.ans[i], y = theirs && theirs.ans[i], R = m.rounds[i];
    if (!x) { if (i === mine.ans.length) view.next = Object.assign({ index: i }, G.publicRound(R, lang)); break; }
    const r = Object.assign({ index: i, mine: x.c, myGuess: x.g === undefined ? null : x.g, ms: x.ms }, G.publicRound(R, lang));
    if (R.answer !== undefined) r.answer = R.answer;
    if (y) { r.theirs = y.c; r.theirGuess = y.g === undefined ? null : y.g; r.theirMs = y.ms; Object.assign(r, roundScore(m, i, x, y)); }
    else if (m.game === 'sprint') r.hit = x.c === R.answer;
    view.rounds.push(r);
  }
  if (m.status === 'done') {
    const t = totals(m, pid);
    view.result = { me: t.me, them: t.them, meMs: t.meMs, themMs: t.themMs, outcome: t.outcome, verdict: verdict(m, t, me), xp: (m.xp || {})[pid] || 0, pct: Math.round((t.me / ROUNDS) * 100) };
    view.reacts = m.reacts.map((r) => ({ mine: r.from === pid, key: r.key }));
    view.friend = opp && !opp.bot ? (isFriend(me, opp) ? 'yes' : (me.asks || []).includes(opp.id) ? 'asked' : (opp.asks || []).includes(pid) ? 'theyAsked' : 'no') : null;
  }
  return view;
}

function groupView(g, p) {
  const wk = weekKey();
  const members = g.members.map((id) => players.get(id)).filter(Boolean).map((o) => Object.assign(card(o), { week: o.wk.k === wk ? o.wk.xp : 0, xp: o.xp, online: isOnline(o), owner: o.id === g.owner }))
    .sort((a, b) => b.week - a.week || b.xp - a.xp);
  return { id: g.id, name: g.name, code: g.code, owner: g.owner === p.id, members, count: members.length };
}
function snapshot(p) {
  const lang = p.lang;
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
      nearby.push(Object.assign(card(o), { dist: distLabel(d, lang), ring: Math.min(4, Math.floor((d / p.radius) * 4) + 1),
        angle: crypto.createHash('md5').update(p.id + o.id).digest().readUInt16BE(0) % 360, _d: d, friend: isFriend(p, o) }));
    }
    nearby.sort((x, y) => x._d - y._d);
    nearby.forEach((n) => delete n._d);
  }
  const friends = p.friends.map((id) => players.get(id)).filter((o) => o && isFriend(p, o))
    .map((o) => Object.assign(card(o), { online: isOnline(o), streak: o.streak.last >= yesterday() ? o.streak.count : 0 }))
    .sort((x, y) => (y.online - x.online) || x.name.localeCompare(y.name));
  const incoming = [];
  for (const o of players.values()) if ((o.asks || []).includes(p.id) && !isFriend(p, o) && !blockedEither(p, o)) incoming.push(card(o));
  const d = daily[today()] || {};
  const q = queue.find((x) => x.pid === p.id);
  const acct = p.account && accounts.get(p.account);
  const req = accessReqs.filter((r) => r.pid === p.id).slice(-1)[0];
  const s = seasonOf();
  const games = {};
  for (const k of Object.keys(G.GAMES).concat('party')) {
    const g = G.GAMES[k] || G.PARTY;
    games[k] = { emoji: g.emoji, name: G.L(g.name, lang), blurb: G.L(g.blurb, lang), premium: g.premium };
  }
  return {
    me: Object.assign(card(p), { lang, xp: p.xp, level: levelOf(p.xp), nextLevelXp: 40 * Math.pow(levelOf(p.xp), 2), thisLevelXp: 40 * Math.pow(levelOf(p.xp) - 1, 2),
      streak: p.streak.last >= yesterday() ? p.streak.count : 0, playedToday: p.streak.last === today(), badges: p.badges, radius: p.radius, hasLoc: p.hasLoc,
      setup: p.setup, recovery: p.recovery, stats: p.stats, type: brainType(p), unlocked: p.unlocked, medals: p.medals,
      areaName: areaName(areaKey(p), lang), suggestedArea: p.area ? '' : suggestArea(p),
      account: acct ? { email: acct.email, verified: acct.verified } : null,
      access: { until: p.accessUntil > now() ? p.accessUntil : 0, request: req ? { status: req.status, duration: req.duration, at: req.at } : null },
      season: { s, xp: p.season.s === s ? p.season.xp : 0, ends: seasonEnd(s), emoji: SEASON_EMOJIS[(s - 1) % SEASON_EMOJIS.length] },
      week: p.wk.k === weekKey() ? p.wk.xp : 0 }),
    matches: mine.slice(0, 40), nearby, friends, incoming,
    groups: (p.groups || []).map((id) => groups.get(id)).filter(Boolean).map((g) => groupView(g, p)),
    daily: { day: today(), done: !!d[p.id], mine: d[p.id] || null, players: Object.keys(d).length },
    hour: hourInfo(p),
    queue: q ? { game: q.game, scope: q.scope, left: Math.max(0, q.until - now()) } : null,
    badgeInfo: Object.fromEntries(Object.entries(BADGES).map(([k, b]) => [k, [b[0], tr(p, b[1], b[2]), tr(p, b[3], b[4])]])),
    games, banner: settings.banner, now: now(), mailOn: !!RESEND_API_KEY, pendingQuestions: submissions.filter((x) => x.pid === p.id && x.status === 'pending').length
  };
}

function sse(p, event, data) { const msg = 'event: ' + event + '\ndata: ' + JSON.stringify(data) + '\n\n'; for (const res of live.get(p.id) || []) res.write(msg); }
function toast(p, text) { if (p && !p.bot) sse(p, 'toast', { text }); }
let pushQueued = false;
function pushAll() {
  if (pushQueued) return;
  pushQueued = true;
  setImmediate(() => { pushQueued = false; for (const [id, set] of live) { const p = players.get(id); if (p && set.size) sse(p, 'state', snapshot(p)); } });
}
function pushMatch(m) { for (const pid of [m.a, m.b]) { const p = pid && players.get(pid); if (p) sse(p, 'match', { id: m.id }); } pushAll(); }

// ---------- boards ----------
function board(p, kind, scope) {
  const list = [...players.values()].filter((o) => o.setup && !blockedEither(p, o) && (o === p || (scope === 'friends' ? isFriend(p, o) : inScope(p, o, scope))));
  let rows;
  const s = seasonOf();
  if (kind === 'daily') {
    const d = daily[today()] || {};
    rows = list.filter((o) => d[o.id]).map((o) => ({ p: o, v: d[o.id].score, ms: d[o.id].ms })).sort((x, y) => y.v - x.v || x.ms - y.ms);
  } else if (kind === 'season') {
    rows = list.map((o) => ({ p: o, v: o.season.s === s ? o.season.xp : 0 })).filter((r) => r.v > 0 || r.p === p).sort((x, y) => y.v - x.v);
  } else rows = list.filter((o) => o.xp > 0 || o === p).map((o) => ({ p: o, v: o.xp })).sort((x, y) => y.v - x.v);
  const top = rows.slice(0, 20).map((r, i) => Object.assign(card(r.p), { rank: i + 1, value: r.v, ms: r.ms, me: r.p === p }));
  const myRank = rows.findIndex((r) => r.p === p);
  if (myRank >= 20) top.push(Object.assign(card(p), { rank: myRank + 1, value: rows[myRank].v, ms: rows[myRank].ms, me: true }));
  return { kind, scope, rows: top, total: rows.length };
}
function areaBoard(p, wk) {
  const w = areaPts[wk || weekKey()] || {};
  const rows = Object.entries(w).filter(([k]) => (p.country ? k.startsWith(p.country + ':') : k.includes(':')))
    .map(([k, v]) => ({ key: k, name: areaName(k, p.lang), points: v })).sort((a, b) => b.points - a.points);
  const countries = {};
  for (const [k, v] of Object.entries(w)) { const cc = k.split(':')[0]; countries[cc] = (countries[cc] || 0) + v; }
  const players_ = {};
  for (const o of players.values()) if (o.setup && o.wk.k === (wk || weekKey())) { const ak = areaKey(o); if (ak) players_[ak] = (players_[ak] || 0) + 1; }
  rows.forEach((r) => { r.players = players_[r.key] || 0; r.mine = r.key === areaKey(p); });
  const last = weekKey(now() - 7 * 86400000), lw = areaPts[last] || {};
  const lastWinner = Object.entries(lw).filter(([k]) => p.country ? k.startsWith(p.country + ':') : true).sort((a, b) => b[1] - a[1])[0];
  return { week: wk || weekKey(), ends: Date.parse(weekKey()) + 7 * 86400000, rows: rows.slice(0, 40),
    countries: Object.entries(countries).map(([cc, v]) => ({ cc, points: v })).sort((a, b) => b.points - a.points).slice(0, 20),
    lastWinner: lastWinner ? { name: areaName(lastWinner[0], p.lang), points: lastWinner[1] } : null,
    areas: (C.AREAS[p.country] || []).map((a) => ({ key: a[0], name: p.lang === 'ar' ? a[2] : a[1] })) };
}

// ---------- Brain Hour ----------
function tzOffsetMs(t, tz) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(t));
  const v = {}; parts.forEach((x) => { v[x.type] = x.value; });
  return Date.UTC(+v.year, +v.month - 1, +v.day, +v.hour % 24, +v.minute, +v.second) - Math.floor(t / 1000) * 1000;
}
function zonedDate(t, tz) { return new Date(t + tzOffsetMs(t, tz)).toISOString().slice(0, 10); }
function nextHourStart(from) {
  const [hh, mm] = HOUR_TIME.split(':').map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const d = zonedDate(from + i * 86400000, HOUR_TZ);
    const guess = Date.parse(d + 'T00:00:00Z') + (hh * 60 + mm) * 60000;
    const start = guess - tzOffsetMs(guess, HOUR_TZ);
    if (start + HOUR_ROUNDS * (HOUR_Q_MS + HOUR_REVEAL_MS) > from) return { start, key: d };
  }
  return null;
}
const HOUR_LEN = HOUR_ROUNDS * (HOUR_Q_MS + HOUR_REVEAL_MS);
function ensureHour() {
  const t = now();
  if (settings.hourOverride && settings.hourOverride.start + HOUR_LEN > t - 3600000) {
    if (!hour || hour.key !== settings.hourOverride.key) hour = newHour(settings.hourOverride.key, settings.hourOverride.start);
    return;
  }
  if (hour && !hour.done) return; // hourTick finishes it, then results stay up for an hour
  if (hour && hour.done && t - (hour.start + HOUR_LEN) < 3600000) return; // keep results up for an hour
  const n = nextHourStart(t);
  if (n && (!hour || hour.key !== n.key)) hour = newHour(n.key, n.start);
}
function newHour(key, start) {
  return { key, start, rounds: G.hourRounds(key, approvedQuestions()), joined: {}, ans: {}, counts: [], scores: {}, done: false, timers: [] };
}
function hourPhase(h, t) {
  if (t < h.start) return { phase: t > h.start - HOUR_LOBBY_MS ? 'lobby' : 'soon' };
  const i = Math.floor((t - h.start) / (HOUR_Q_MS + HOUR_REVEAL_MS));
  if (i >= HOUR_ROUNDS) return { phase: 'results' };
  const within = (t - h.start) % (HOUR_Q_MS + HOUR_REVEAL_MS);
  return { phase: 'live', idx: i, open: within < HOUR_Q_MS, roundStart: h.start + i * (HOUR_Q_MS + HOUR_REVEAL_MS) };
}
function hourCounts(h, i) {
  const n = h.rounds[i].o.en.length, c = new Array(n).fill(0);
  for (const a of Object.values(h.ans)) { const x = a[i]; if (x && Number.isInteger(x.c)) c[x.c]++; }
  return c;
}
function hourPoints(h, i, x) {
  const r = h.rounds[i];
  if (!x || !Number.isInteger(x.c)) return 0;
  if (r.kind === 'crowd') { const c = h.counts[i] || hourCounts(h, i); const max = Math.max(...c); return c[x.c] === max && max > 0 ? 100 : 0; }
  return x.c === r.answer ? 100 + Math.max(0, Math.round(50 * (1 - x.ms / HOUR_Q_MS))) : 0;
}
function hourTick() {
  ensureHour();
  const h = hour;
  if (!h || h.done) return;
  const t = now(), ph = hourPhase(h, t);
  for (let i = 0; i < HOUR_ROUNDS; i++) if (!h.counts[i] && t >= h.start + i * (HOUR_Q_MS + HOUR_REVEAL_MS) + HOUR_Q_MS) h.counts[i] = hourCounts(h, i);
  if (ph.phase === 'results' && !h.done) finishHour(h);
}
function finishHour(h) {
  h.done = true;
  const areas = {}, list = [];
  for (const [pid, a] of Object.entries(h.ans)) {
    let pts = 0;
    for (let i = 0; i < HOUR_ROUNDS; i++) pts += hourPoints(h, i, a[i]);
    h.scores[pid] = pts;
    const p = players.get(pid);
    if (!p) continue;
    list.push([pid, pts]);
    addXp(p, 15 + Math.round(pts / 25));
    p.stats.hours = (p.stats.hours || 0) + 1;
    award(p, 'hour'); touchStreak(p);
    const ak = areaKey(p) || p.country;
    if (ak) areas[ak] = (areas[ak] || 0) + pts;
  }
  list.sort((a, b) => b[1] - a[1]);
  hourHistory.push({ key: h.key, start: h.start, players: list.length, top: list.slice(0, 3).map(([pid, pts]) => ({ name: (players.get(pid) || {}).name, pts })),
    areas: Object.entries(areas).sort((a, b) => b[1] - a[1]).slice(0, 5) });
  if (hourHistory.length > 60) hourHistory.shift();
  bump('hourPlayers', list.length);
  logEvent('brain hour finished', h.key + ': ' + list.length + ' players');
  dirty(); pushAll();
}
function hourInfo(p) {
  ensureHour();
  const h = hour;
  if (!h) return null;
  const t = now(), ph = hourPhase(h, t), lang = p.lang;
  const out = { key: h.key, start: h.start, phase: h.done ? 'results' : ph.phase, joined: Object.keys(h.joined).length, inIt: !!h.joined[p.id], qms: HOUR_Q_MS, rms: HOUR_REVEAL_MS, rounds: HOUR_ROUNDS };
  if (out.phase === 'live') {
    out.idx = ph.idx; out.open = ph.open; out.roundStart = ph.roundStart;
    out.round = G.publicRound(h.rounds[ph.idx], lang);
    out.round.crowd = h.rounds[ph.idx].kind === 'crowd';
    const mine = (h.ans[p.id] || [])[ph.idx];
    out.mine = mine ? mine.c : null;
    if (!ph.open) {
      out.counts = h.counts[ph.idx] || hourCounts(h, ph.idx);
      if (h.rounds[ph.idx].answer !== undefined) out.answer = h.rounds[ph.idx].answer;
      out.points = hourPoints(h, ph.idx, mine);
    }
    let total = 0;
    for (let i = 0; i < ph.idx + (ph.open ? 0 : 1); i++) total += hourPoints(h, i, (h.ans[p.id] || [])[i]);
    out.total = total;
  }
  if (out.phase === 'results') {
    const sc = Object.entries(h.scores).sort((a, b) => b[1] - a[1]);
    out.top = sc.slice(0, 10).map(([pid, pts], i) => Object.assign(card(players.get(pid)), { rank: i + 1, pts, me: pid === p.id }));
    out.myScore = h.scores[p.id] !== undefined ? h.scores[p.id] : null;
    out.myRank = sc.findIndex(([pid]) => pid === p.id) + 1;
    out.players = sc.length;
    const areas = {};
    for (const [pid, pts] of sc) { const o = players.get(pid); const ak = o && (areaKey(o) || o.country); if (ak) areas[ak] = (areas[ak] || 0) + pts; }
    out.areas = Object.entries(areas).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => ({ name: areaName(k, lang) || k, pts: v }));
    const nx = nextHourStart(h.start + HOUR_LEN + 1000);
    out.next = nx ? nx.start : null;
  }
  return out;
}

// ---------- email ----------
async function sendMail(to, subject, html) {
  if (!RESEND_API_KEY) { logEvent('email not sent (no RESEND_API_KEY)', to + ': ' + subject); return false; }
  try {
    const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: MAIL_FROM, to: [to], subject, html }) });
    if (!r.ok) { logEvent('email failed', to + ': ' + r.status + ' ' + (await r.text()).slice(0, 200)); return false; }
    bump('emails');
    return true;
  } catch (e) { logEvent('email failed', to + ': ' + e.message); return false; }
}
function mailHtml(title, text, link, button) {
  return '<div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;padding:24px;background:#FFF8E4;border:3px solid #1D1A3A;border-radius:16px;color:#1D1A3A">' +
    '<h1 style="margin:0 0 12px;font-size:24px">🧠 Same Brain?</h1><h2 style="font-size:18px">' + esc(title) + '</h2><p>' + esc(text) + '</p>' +
    '<p><a href="' + esc(link) + '" style="display:inline-block;background:#FF5D5D;color:#1D1A3A;font-weight:bold;padding:12px 18px;border-radius:12px;border:3px solid #1D1A3A;text-decoration:none">' + esc(button) + '</a></p>' +
    '<p style="font-size:12px;color:#5d597a">If the button does not work, copy this link: ' + esc(link) + '</p><p style="font-size:12px;color:#5d597a">If you did not ask for this, ignore this email.</p></div>';
}
const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 32).toString('hex');
function newToken(kind, email, ms) { const t = crypto.randomBytes(24).toString('hex'); tokens.set(t, { kind, email, exp: now() + ms }); return t; }
async function sendVerify(acct, base) {
  const t = newToken('verify', acct.email, 3 * 86400000);
  acct.lastVerifyLink = base + '/verify?t=' + t;
  return sendMail(acct.email, 'Confirm your email for Same Brain?', mailHtml('Confirm your email', 'Tap the button to confirm your email. Then you can ask for access to all games.', acct.lastVerifyLink, 'Confirm my email'));
}

// ---------- text filter for player-written content ----------
const CONTACT = /@|https?:|www\.|\.(com|net|org|me|io|co|app|ly|gg)\b|\b(whats\s*app|telegram|insta|instagram|snapchat|facebook|tik\s*tok|discord)\b|واتس|انستا|تلغرام/;
const EXPLICIT = /\b(sex|sexy|nude|nudes|naked|porn|dick|pussy|boobs|fuck\w*|shit|bitch)\b|سكس|عاهر|شرموط|زب|كس/;
function badText(t) {
  const s = String(t).toLowerCase();
  if ((s.match(/[0-9٠-٩]/g) || []).length >= 7) return true;
  return CONTACT.test(s) || EXPLICIT.test(s);
}

// ---------- actions ----------
const GAME_KEYS = Object.keys(G.GAMES);
function setLoc(p, lat, lng) {
  if (typeof lat !== 'number' || typeof lng !== 'number' || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) return false;
  p.lat = Math.round(lat * 1000) / 1000; p.lng = Math.round(lng * 1000) / 1000; p.hasLoc = true;
  return true;
}
function getMatch(p, id) { const m = matches.get(id); return m && (m.a === p.id || m.b === p.id) ? m : null; }
function leaveQueue(p) { const i = queue.findIndex((x) => x.pid === p.id); if (i >= 0) { clearTimeout(queue[i].timer); queue.splice(i, 1); } }
function needAccess(p, game) {
  const g = G.GAMES[game] || (game === 'party' ? G.PARTY : null);
  if (g && g.premium && !hasAccess(p)) return tr(p, gname(p, game) + ' is part of full access. Ask for free access on the Me tab.', gname(p, game) + ' من ضمن الدخول الكامل. اطلب دخول مجاني من صفحة أنا.');
  return null;
}

function act(p, body, req) {
  const other = typeof body.who === 'string' ? players.get(body.who) : null;
  const game = GAME_KEYS.includes(body.game) ? body.game : null;
  switch (body.type) {
    case 'setup': {
      if (typeof body.name !== 'string' || !ADJ.some((x) => body.name.startsWith(x) && NOUN.includes(body.name.slice(x.length)))) return tr(p, 'Pick one of the suggested names.', 'اختار اسم من الأسامي المقترحة.');
      if (!EMOJIS.includes(body.emoji) && !p.unlocked.includes(body.emoji)) return tr(p, 'Pick an avatar.', 'اختار أفاتار.');
      if (typeof body.country !== 'string' || !/^([A-Z]{2})?$/.test(body.country)) return tr(p, 'Pick your country.', 'اختار بلدك.');
      const area = typeof body.area === 'string' && (C.AREAS[body.country] || []).some((a) => a[0] === body.area) ? body.area : '';
      if (!p.setup) { bump('setups'); logEvent('new player', body.name + (body.country ? ' (' + body.country + ')' : ''), p.id); }
      p.name = body.name; p.emoji = body.emoji; p.country = body.country; p.area = area; p.setup = true;
      if (area) award(p, 'patriot');
      if (COLORS.includes(body.color)) p.color = body.color;
      break;
    }
    case 'lang': p.lang = body.lang === 'ar' ? 'ar' : 'en'; break;
    case 'area': {
      const area = typeof body.area === 'string' && (C.AREAS[p.country] || []).some((a) => a[0] === body.area) ? body.area : '';
      if (body.area && !area) return 'Unknown area.';
      p.area = area;
      if (area) award(p, 'patriot');
      break;
    }
    case 'loc':
      if (!setLoc(p, body.lat, body.lng)) return 'Bad location.';
      if (typeof body.radius === 'number') p.radius = Math.max(1, Math.min(100, Math.round(body.radius)));
      bump('radarOpens');
      break;
    case 'radius': if (typeof body.km === 'number' && isFinite(body.km)) p.radius = Math.max(1, Math.min(100, Math.round(body.km))); break;
    case 'locoff': p.hasLoc = false; p.lat = 0; p.lng = 0; break;

    case 'challenge': {
      if (!game) return tr(p, 'Pick a game.', 'اختار لعبة.');
      const lock = needAccess(p, game); if (lock) return lock;
      if (!other || other === p || !other.setup || blockedEither(p, other)) return tr(p, 'That player is not available.', 'هيدا اللاعب مش متوفّر.');
      if (!isFriend(p, other) && !nearEachOther(p, other) && !shareGroup(p, other)) return tr(p, 'You can challenge friends, group members or people nearby.', 'فيك تتحدّى أصحابك أو أعضاء مجموعتك أو حدا قريب.');
      const open = [...matches.values()].filter((m) => m.status === 'open' && !m.declined && ((m.a === p.id && m.b === other.id) || (m.b === p.id && m.a === other.id))).length;
      if (open >= 3) return tr(p, 'You already have three games going with ' + other.name + '.', 'عندك تلات ألعاب مفتوحة مع ' + other.name + '.');
      const via = isFriend(p, other) ? 'friend' : shareGroup(p, other) ? 'group' : 'radar';
      const m = newMatch(game, p, other, via);
      bump(via + 'Challenges');
      toast(other, tr(other, p.name + ' challenged you to ' + gname(other, game) + '.', p.name + ' تحدّاك بـ' + gname(other, game) + '.'));
      pushMatch(m);
      return { match: m.id };
    }
    case 'link': {
      if (!game) return tr(p, 'Pick a game.', 'اختار لعبة.');
      const lock = needAccess(p, game); if (lock) return lock;
      const m = newMatch(game, p, null, 'link');
      do { m.code = crypto.randomBytes(5).toString('base64url').replace(/[-_]/g, 'x').slice(0, 7); } while (codes.has(m.code));
      codes.set(m.code, m.id);
      bump('linksCreated'); pushAll();
      return { match: m.id, code: m.code };
    }
    case 'claim': {
      const code = String(body.code || '');
      if (code.startsWith('g')) return joinGroup(p, code.slice(1));
      const m = matches.get(codes.get(code));
      if (!m) return tr(p, 'This challenge link has expired.', 'هيدا الرابط انتهت صلاحيتو.');
      if (m.a === p.id || m.b === p.id) return { match: m.id };
      if (m.b) return tr(p, 'Someone already took this challenge. Ask for a new link.', 'حدا تاني أخد التحدّي. اطلب رابط جديد.');
      const a = players.get(m.a);
      if (a && blockedEither(a, p)) return tr(p, 'This challenge is not available.', 'التحدّي مش متوفّر.');
      m.b = p.id; m.plays[p.id] = { ans: [], done: false };
      bump('linksClaimed'); logEvent('link opened', (a ? a.name : '?') + ' -> ' + p.name, p.id);
      if (a) toast(a, tr(a, p.name + ' accepted your ' + gname(a, m.game) + ' link.', p.name + ' قبل رابط ' + gname(a, m.game) + '.'));
      dirty(); pushMatch(m);
      return { match: m.id };
    }
    case 'quick': {
      if (!game) return tr(p, 'Pick a game.', 'اختار لعبة.');
      const lock = needAccess(p, game); if (lock) return lock;
      const scope = ['nearby', 'country', 'global'].includes(body.scope) ? body.scope : 'global';
      if (scope === 'nearby' && !p.hasLoc) return tr(p, 'Turn on the radar to find people nearby.', 'شغّل الرادار لتلاقي ناس قراب.');
      if (scope === 'country' && !p.country) return tr(p, 'Set your country first.', 'حدّد بلدك أول.');
      leaveQueue(p);
      const i = queue.findIndex((x) => { const o = players.get(x.pid); return o && x.game === game && x.scope === scope && !blockedEither(p, o) && inScope(p, o, scope) && isOnline(o); });
      if (i >= 0) {
        const w = queue[i]; clearTimeout(w.timer); queue.splice(i, 1);
        const o = players.get(w.pid);
        const m = newMatch(game, o, p, 'quick');
        bump('quickPaired');
        sse(o, 'go', { match: m.id }); toast(o, tr(o, 'Matched with ' + p.name + '!', 'لقينالك ' + p.name + '!'));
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
        toast(p, tr(p, 'Nobody free right now, so a bot is playing you. Bot games give half points.', 'ما في حدا فاضي هلّق، فرح تلعب مع روبوت. ألعاب الروبوت بنص النقاط.'));
        pushAll();
      }, QUEUE_WAIT);
      queue.push(entry);
      bump('quickSearches');
      break;
    }
    case 'unqueue': leaveQueue(p); break;
    case 'bot': {
      if (!game) return tr(p, 'Pick a game.', 'اختار لعبة.');
      const lock = needAccess(p, game); if (lock) return lock;
      const m = newMatch(game, p, BOT('Robo' + pick(NOUN)), 'bot');
      pushAll();
      return { match: m.id };
    }
    case 'answer': {
      const m = getMatch(p, body.match);
      if (!m || m.status !== 'open' || m.declined) return tr(p, 'This game is closed.', 'هيدي اللعبة مسكّرة.');
      const mine = m.plays[p.id];
      if (!mine || mine.done) return tr(p, 'You already finished this game.', 'خلّصت هيدي اللعبة.');
      if (body.round !== mine.ans.length) return 'Out of step. Reload the game.';
      const r = m.rounds[body.round], n = r.o.en.length;
      const ok = (v) => v === null || (Number.isInteger(v) && v >= 0 && v < n);
      const c = body.choice === undefined ? null : body.choice;
      const g = m.game === 'guess' ? (body.guess === undefined ? null : body.guess) : undefined;
      if (!ok(c) || (g !== undefined && !ok(g))) return 'Bad answer.';
      const secs = G.GAMES[m.game].secs * 1000;
      const ms = Math.max(300, Math.min(secs, Math.round(Number(body.ms) || 0)));
      mine.ans.push({ c, g, ms: c === null ? secs : ms });
      if (mine.ans.length >= ROUNDS) {
        mine.done = true;
        const opp = m.plays[otherId(m, p.id)];
        if (opp && opp.done) finishMatch(m);
        else { const o = players.get(m.b === p.id ? m.a : m.b); if (o) toast(o, tr(o, p.name + ' finished their turn in ' + gname(o, m.game) + '. Your move!', p.name + ' خلّص دورو بـ' + gname(o, m.game) + '. دورك!')); }
      }
      dirty(); pushMatch(m);
      return { view: matchDetail(m, p.id) };
    }
    case 'seen': { const m = getMatch(p, body.match); if (m && m.status === 'done' && !m.seen[p.id]) { m.seen[p.id] = true; dirty(); } break; }
    case 'decline': {
      const m = getMatch(p, body.match);
      if (!m || m.a === p.id || m.status !== 'open') return 'Nothing to decline.';
      if (m.plays[p.id] && m.plays[p.id].ans.length) return tr(p, 'You already started this game.', 'بلّشت هيدي اللعبة.');
      m.declined = true; m.status = 'declined';
      const a = players.get(m.a);
      if (a) toast(a, tr(a, p.name + ' passed on ' + gname(a, m.game) + '.', p.name + ' اعتذر عن ' + gname(a, m.game) + '.'));
      dirty(); pushMatch(m);
      break;
    }
    case 'cancel': {
      const m = getMatch(p, body.match);
      if (!m || m.a !== p.id || m.status !== 'open') return 'Nothing to cancel.';
      if (m.code) codes.delete(m.code);
      matches.delete(m.id); dirty(); pushAll();
      break;
    }
    case 'react': {
      const m = getMatch(p, body.match);
      if (!m || m.status !== 'done' || !REACTIONS.includes(body.key)) return 'Cannot send that now.';
      if (m.reacts.filter((r) => r.from === p.id).length >= 3) return tr(p, 'Three reactions per game.', 'تلات ردود بكل لعبة.');
      m.reacts.push({ from: p.id, key: body.key });
      bump('reactions'); dirty(); pushMatch(m);
      break;
    }
    case 'rematch': {
      const m = getMatch(p, body.match);
      if (!m || m.status !== 'done') return 'No game to replay.';
      const g2 = GAME_KEYS.includes(body.game) ? body.game : m.game;
      const lock = needAccess(p, g2); if (lock) return lock;
      if (m.bot) { const n = newMatch(g2, p, BOT(m.bot), 'bot'); pushAll(); return { match: n.id }; }
      const o = players.get(otherId(m, p.id));
      if (!o || blockedEither(p, o)) return tr(p, 'They are not available.', 'مش متوفّر.');
      const n = newMatch(g2, p, o, isFriend(p, o) ? 'friend' : 'rematch');
      toast(o, tr(o, p.name + ' wants a rematch in ' + gname(o, g2) + '.', p.name + ' بدّو يعيد بـ' + gname(o, g2) + '.'));
      bump('rematches'); pushMatch(n);
      return { match: n.id };
    }

    case 'befriend': {
      if (!other || other === p || blockedEither(p, other)) return 'Player not found.';
      if (isFriend(p, other)) return tr(p, 'You are already friends.', 'إنتو أصحاب أصلاً.');
      const shared = shareGroup(p, other) || [...matches.values()].some((m) => m.status === 'done' && ((m.a === p.id && m.b === other.id) || (m.b === p.id && m.a === other.id)));
      if (!shared) return tr(p, 'Finish a game together first.', 'خلّصوا لعبة سوا أول.');
      if (p.friends.length >= 200) return tr(p, 'Your friends list is full.', 'لائحة أصحابك فلّت.');
      if ((other.asks || []).includes(p.id)) {
        p.friends.push(other.id); other.friends.push(p.id);
        other.asks = other.asks.filter((x) => x !== p.id); p.asks = (p.asks || []).filter((x) => x !== other.id);
        for (const x of [p, other]) { award(x, 'friend'); if (x.friends.length >= 5) award(x, 'social'); }
        toast(other, tr(other, 'You and ' + p.name + ' are now friends.', 'صرت إنت و' + p.name + ' أصحاب.'));
        bump('friendships'); logEvent('new friends', p.name + ' and ' + other.name, p.id);
      } else {
        p.asks = (p.asks || []).filter((x) => x !== other.id).concat(other.id).slice(-50);
        toast(other, tr(other, p.name + ' wants to add you as a friend.', p.name + ' بدّو يزيدك صاحب.'));
        bump('friendAsks');
      }
      dirty();
      break;
    }
    case 'unfriend':
      if (other) { p.friends = p.friends.filter((x) => x !== other.id); other.friends = other.friends.filter((x) => x !== p.id);
        p.asks = (p.asks || []).filter((x) => x !== other.id); other.asks = (other.asks || []).filter((x) => x !== p.id); dirty(); }
      break;
    case 'ignore': if (other) { other.asks = (other.asks || []).filter((x) => x !== p.id); dirty(); } break;

    case 'daily': {
      const d = today();
      daily[d] = daily[d] || {};
      if (daily[d][p.id]) return tr(p, 'You already played today\'s Daily Brain.', 'لعبت مخ اليوم.');
      if (!Array.isArray(body.answers) || body.answers.length !== ROUNDS) return 'Bad answers.';
      const rounds = G.dailyRounds(d);
      let score = 0, ms = 0;
      body.answers.forEach((a, i) => { const t = Math.max(300, Math.min(20000, Math.round(Number(a && a.ms) || 20000))); if (a && a.c === rounds[i].answer) score++; ms += t; });
      daily[d][p.id] = { score, ms, ans: body.answers.map((a) => (a && Number.isInteger(a.c) ? a.c : null)) };
      addXp(p, 10 + score * 6); touchStreak(p);
      if (score === ROUNDS) award(p, 'perfect');
      bump('dailyPlays'); logEvent('daily brain', p.name + ' ' + score + '/5', p.id);
      dirty();
      break;
    }

    case 'hourjoin': {
      ensureHour();
      if (!hour || hour.done) return tr(p, 'Brain Hour is over for today.', 'ساعة المخ خلصت اليوم.');
      const ph = hourPhase(hour, now());
      if (ph.phase === 'soon') return tr(p, 'The lobby opens 15 minutes before the start.', 'الصالة بتفتح قبل ربع ساعة.');
      if (!hour.joined[p.id]) { hour.joined[p.id] = now(); bump('hourJoins'); }
      break;
    }
    case 'hour': {
      ensureHour();
      const h = hour;
      if (!h || h.done) return tr(p, 'Brain Hour is over.', 'ساعة المخ خلصت.');
      const ph = hourPhase(h, now());
      if (ph.phase !== 'live' || !ph.open || body.round !== ph.idx) return tr(p, 'Too late for this question.', 'تأخّرت عهالسؤال.');
      const n = h.rounds[ph.idx].o.en.length;
      if (!Number.isInteger(body.choice) || body.choice < 0 || body.choice >= n) return 'Bad answer.';
      h.joined[p.id] = h.joined[p.id] || now();
      const a = (h.ans[p.id] = h.ans[p.id] || []);
      if (a[ph.idx]) return tr(p, 'Already answered.', 'جاوبت.');
      a[ph.idx] = { c: body.choice, ms: Math.min(HOUR_Q_MS, now() - ph.roundStart) };
      return { ok: true };
    }

    case 'party': { // a finished Shou Hayda?! session
      const lock = needAccess(p, 'party'); if (lock) return lock;
      const n = Math.max(0, Math.min(200, parseInt(body.cards, 10) || 0));
      p.stats.parties = (p.stats.parties || 0) + 1;
      addXp(p, Math.min(60, 10 + n)); award(p, 'party'); touchStreak(p);
      bump('partyGames'); bump('partyCards', n);
      logEvent('shou hayda played', p.name + ': ' + n + ' cards', p.id);
      dirty();
      break;
    }

    case 'groupnew': {
      const name = typeof body.name === 'string' ? body.name.trim().replace(/\s+/g, ' ') : '';
      if (name.length < 3 || name.length > 30 || badText(name)) return tr(p, 'Group names are 3 to 30 characters, nothing rude.', 'اسم المجموعة من ٣ لـ٣٠ حرف، بلا كلام بشع.');
      if ((p.groups || []).length >= 5) return tr(p, 'You can be in 5 groups at most.', 'فيك تكون بـ٥ مجموعات بالأكتر.');
      const g = { id: rid(5), name, owner: p.id, members: [p.id], created: now() };
      do { g.code = crypto.randomBytes(4).toString('base64url').replace(/[-_]/g, 'z').slice(0, 6); } while (groupCodes.has(g.code));
      groups.set(g.id, g); groupCodes.set(g.code, g.id);
      p.groups = (p.groups || []).concat(g.id);
      bump('groupsCreated'); logEvent('group created', name + ' by ' + p.name, p.id);
      dirty();
      return { group: g.id, code: g.code };
    }
    case 'groupleave': {
      const g = groups.get(body.group);
      if (!g || !g.members.includes(p.id)) return 'Not in that group.';
      leaveGroup(g, p);
      break;
    }
    case 'groupkick': {
      const g = groups.get(body.group);
      if (!g || g.owner !== p.id || !other || !g.members.includes(other.id) || other === p) return 'Not allowed.';
      leaveGroup(g, other);
      break;
    }

    case 'suggest': {
      const q = typeof body.q === 'string' ? body.q.trim().slice(0, 120) : '';
      const o = Array.isArray(body.o) ? body.o.map((x) => String(x || '').trim().slice(0, 60)).filter(Boolean) : [];
      if (q.length < 5 || o.length < 2 || o.length > 4) return tr(p, 'Write a question and 2 to 4 answers.', 'اكتب سؤال ومن ٢ لـ٤ أجوبة.');
      if ([q].concat(o).some(badText)) return tr(p, 'Keep it friendly, no contacts or links.', 'خلّيها لطيفة، بلا أرقام أو روابط.');
      if (submissions.filter((x) => x.pid === p.id && x.status === 'pending').length >= 5) return tr(p, 'You have 5 questions waiting for review already.', 'عندك ٥ أسئلة بانتظار المراجعة.');
      submissions.push({ id: rid(4), pid: p.id, by: p.name, lang: /[؀-ۿ]/.test(q) ? 'ar' : 'en', q, o, at: now(), status: 'pending' });
      bump('questionsSubmitted'); logEvent('question submitted', p.name + ': ' + q, p.id);
      dirty();
      break;
    }

    case 'access': { // ask for free full access
      const acct = p.account && accounts.get(p.account);
      if (!acct) return tr(p, 'Create an account first.', 'اعمل حساب أول.');
      if (!acct.verified) return tr(p, 'Confirm your email first. Check your inbox.', 'أكّد إيميلك أول. شوف بريدك.');
      if (!ACCESS[body.duration]) return 'Pick 1 day, 1 week or 1 month.';
      if (accessReqs.some((r) => r.pid === p.id && r.status === 'pending')) return tr(p, 'Your request is already waiting for approval.', 'طلبك بانتظار الموافقة.');
      accessReqs.push({ id: rid(4), pid: p.id, name: p.name, email: acct.email, duration: body.duration, at: now(), status: 'pending' });
      bump('accessRequests'); logEvent('access requested', p.name + ' (' + acct.email + ') for ' + body.duration, p.id);
      dirty();
      break;
    }

    case 'block':
    case 'report': {
      if (!other || other === p) return 'Player not found.';
      if (body.type === 'report') {
        reports.push({ id: rid(4), at: new Date().toISOString(), by: p.name, byId: p.id, about: other.name, aboutId: other.id, status: 'open' });
        bump('reports'); logEvent('report', p.name + ' reported ' + other.name, p.id);
      }
      if (!p.blocked.includes(other.id)) p.blocked.push(other.id);
      act(p, { type: 'unfriend', who: other.id });
      for (const m of matches.values()) if (m.status === 'open' && ((m.a === p.id && m.b === other.id) || (m.b === p.id && m.a === other.id))) { m.status = 'declined'; m.declined = true; }
      dirty();
      break;
    }
    default: return 'Unknown action.';
  }
  pushAll();
  return null;
}
function joinGroup(p, code) {
  const g = groups.get(groupCodes.get(code));
  if (!g) return tr(p, 'This group link no longer works.', 'رابط المجموعة ما عاد شغّال.');
  if (g.members.includes(p.id)) return { group: g.id };
  if (g.members.length >= 50) return tr(p, 'This group is full.', 'المجموعة فلّت.');
  if ((p.groups || []).length >= 5) return tr(p, 'You can be in 5 groups at most.', 'فيك تكون بـ٥ مجموعات بالأكتر.');
  g.members.push(p.id); p.groups = (p.groups || []).concat(g.id);
  const owner = players.get(g.owner);
  if (owner) toast(owner, tr(owner, p.name + ' joined ' + g.name + '.', p.name + ' انضمّ لـ' + g.name + '.'));
  bump('groupJoins'); dirty(); pushAll();
  return { group: g.id };
}
function leaveGroup(g, p) {
  g.members = g.members.filter((x) => x !== p.id);
  p.groups = (p.groups || []).filter((x) => x !== g.id);
  if (!g.members.length) { groups.delete(g.id); groupCodes.delete(g.code); }
  else if (g.owner === p.id) g.owner = g.members[0];
  dirty(); pushAll();
}

// ---------- persistence ----------
let saveTimer = null, saving = false, isDirty = false;
function dirty() { isDirty = true; if (!saveTimer) saveTimer = setTimeout(() => { saveTimer = null; save(); }, 4000); }
function snapshotData() {
  const h = hour ? { key: hour.key, start: hour.start, rounds: hour.rounds, joined: hour.joined, ans: hour.ans, counts: hour.counts, scores: hour.scores, done: hour.done } : null;
  const data = { v: 5, players: [...players.values()], matches: [...matches.values()], groups: [...groups.values()], accounts: [...accounts.values()],
    tokens: [...tokens.entries()], reports: reports.slice(-2000), accessReqs: accessReqs.slice(-3000), submissions, hourHistory, seasonsDone, daily, areaPts, settings, hour: h, since: stats.since };
  if (!store.usingDb()) data.statsDays = stats.days;
  return data;
}
async function save() {
  if (saving || !isDirty) return;
  saving = true; isDirty = false;
  const days = [...dirtyDays]; dirtyDays.clear();
  try { await store.saveState(snapshotData()); await store.saveDaily(stats.days, days); }
  catch (e) { isDirty = true; days.forEach((d) => dirtyDays.add(d)); console.error('Save failed:', e.message); }
  finally { saving = false; }
}
function restore(data) {
  for (const raw of data.players || []) {
    const fresh = makePlayer();
    const p = Object.assign(fresh, raw);
    p.stats = Object.assign(makePlayer().stats, raw.stats || {});
    p.stats.games = Object.assign({ same: 0, guess: 0, meld: 0, sprint: 0 }, (raw.stats || {}).games || {});
    if (!p.wk || typeof p.wk !== 'object') p.wk = { k: '', xp: 0 };
    if (!p.season || typeof p.season !== 'object') p.season = { s: 0, xp: 0 };
    players.set(p.id, p); recover.set(p.recovery, p.id);
  }
  for (const m of data.matches || []) {
    if (!Array.isArray(m.rounds) || !m.rounds[0] || !m.rounds[0].t) continue; // games from before v0.5 used another format
    matches.set(m.id, m);
    if (m.code && m.status === 'open' && !m.b) codes.set(m.code, m.id);
  }
  for (const g of data.groups || []) { groups.set(g.id, g); groupCodes.set(g.code, g.id); }
  for (const a of data.accounts || []) accounts.set(a.email, a);
  for (const [t, v] of data.tokens || []) if (v.exp > now()) tokens.set(t, v);
  reports = (data.reports || []).map((r) => Object.assign({ status: 'open', id: rid(4) }, r));
  accessReqs = data.accessReqs || []; submissions = data.submissions || []; hourHistory = data.hourHistory || []; seasonsDone = data.seasonsDone || [];
  daily = data.daily || {}; areaPts = data.areaPts || {};
  settings = Object.assign({ banner: null, hourOverride: null }, data.settings || {});
  if (data.hour && data.hour.rounds && data.hour.rounds[0] && data.hour.rounds[0].t) hour = Object.assign({ timers: [] }, data.hour);
  stats.since = data.since || (data.stats && data.stats.since) || stats.since;
  if (data.statsDays) stats.days = data.statsDays;
}
async function load() {
  const mode = await store.init(DATABASE_URL, DATA_FILE);
  const data = await store.loadState();
  if (data) restore(data);
  if (mode === 'database') {
    stats.days = (await store.loadDaily()) || {};
    if (data && data.stats) { await store.importOld(data.stats.events, data.stats.days); if (!Object.keys(stats.days).length && data.stats.days) stats.days = data.stats.days; }
    console.log('Database connected. ' + players.size + ' players, ' + matches.size + ' games loaded.');
  } else {
    if (data && data.stats && data.stats.days && !data.statsDays) stats.days = data.stats.days;
    console.log(data ? 'Loaded ' + players.size + ' players from ' + DATA_FILE : 'No saved data yet. Using ' + DATA_FILE + ' (set DATABASE_URL to use Postgres).');
  }
  if (!RESEND_API_KEY) console.log('Email is off: set RESEND_API_KEY to send verification emails. Until then, verify accounts from the admin area.');
}

// ---------- housekeeping ----------
function closeSeasons() {
  const cur = seasonOf();
  for (let s = Math.max(1, cur - 1); s < cur; s++) {
    if (seasonsDone.includes(s)) continue;
    const rows = [...players.values()].filter((p) => p.season.s === s && p.season.xp > 0).sort((a, b) => b.season.xp - a.season.xp).slice(0, 10);
    rows.forEach((p, i) => { p.medals = (p.medals || []).concat({ s, rank: i + 1 }); toast(p, tr(p, 'Season ' + s + ' is over. You finished #' + (i + 1) + '!', 'خلص الموسم ' + s + '. طلعت رقم ' + (i + 1) + '!')); });
    seasonsDone.push(s);
    logEvent('season closed', 'Season ' + s + ': ' + rows.map((p) => p.name).slice(0, 3).join(', '));
    dirty();
  }
}
setInterval(() => {
  const t = now();
  for (const m of [...matches.values()]) {
    const age = t - m.created;
    if ((m.status === 'open' && age > MATCH_TTL) || (m.status === 'declined' && age > 86400000) || (m.status === 'done' && t - (m.doneAt || m.created) > DONE_TTL)) {
      if (m.code) codes.delete(m.code);
      matches.delete(m.id); isDirty = true;
    }
  }
  for (const p of [...players.values()]) {
    if (isOnline(p)) p.lastSeen = t;
    if (p.xp === 0 && !p.friends.length && !p.account && t - p.lastSeen > IDLE_FORGET) { players.delete(p.id); recover.delete(p.recovery); isDirty = true; }
  }
  for (const d of Object.keys(daily)) if (d < new Date(t - 14 * 86400000).toISOString().slice(0, 10)) { delete daily[d]; isDirty = true; }
  for (const w of Object.keys(areaPts)) if (w < weekKey(t - 120 * 86400000)) { delete areaPts[w]; isDirty = true; }
  for (const [k, v] of tokens) if (v.exp < t) tokens.delete(k);
  closeSeasons();
  if (isDirty) dirty();
  pushAll();
}, 30000).unref();
let lastHourPhase = '';
setInterval(() => {
  hourTick();
  if (!hour) return;
  const ph = hourPhase(hour, now());
  const sig = hour.key + (hour.done ? 'done' : ph.phase + (ph.idx === undefined ? '' : ph.idx + (ph.open ? 'o' : 'r')));
  if (sig !== lastHourPhase) { lastHourPhase = sig; pushAll(); }
}, 250).unref();

// ---------- visits, limits, admin context ----------
function clientIp(req) { return String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim(); }
const isCrawler = (req) => /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|lighthouse|monitor/i.test(req.headers['user-agent'] || '');
function countVisit(req) {
  if (isCrawler(req)) return bump('crawlers');
  bump('visits');
  const d = today();
  if (uniques.day !== d) uniques = { day: d, seen: new Set() };
  const h = crypto.createHash('sha256').update(d + clientIp(req) + (req.headers['user-agent'] || '')).digest('hex').slice(0, 16);
  if (!uniques.seen.has(h)) { uniques.seen.add(h); bump('uniques'); }
}
const hits = new Map();
function limited(key, max, windowMs) {
  const t = now(), list = (hits.get(key) || []).filter((x) => t - x < windowMs);
  if (list.length >= max) { hits.set(key, list); return true; }
  list.push(t); hits.set(key, list);
  return false;
}
setInterval(() => { const t = now(); for (const [k, v] of hits) if (!v.some((x) => t - x < 3600000)) hits.delete(k); }, 600000).unref();

const adminCtx = {
  user: ADMIN_USER, password: ADMIN_PASSWORD, store, G, BADGES, mailOn: !!RESEND_API_KEY,
  get players() { return players; }, get matches() { return matches; }, get stats() { return stats; }, get daily() { return daily; },
  get reports() { return reports; }, get settings() { return settings; }, get accessReqs() { return accessReqs; }, get accounts() { return accounts; },
  get submissions() { return submissions; }, get groups() { return groups; }, get hourHistory() { return hourHistory; }, get hour() { return hour; }, get areaPts() { return areaPts; },
  isOnline, levelOf, today, yesterday, limited, clientIp, dirty, logEvent, pushAll, weekKey, areaName, seasonOf, nextHourStart, HOUR_TIME, HOUR_TZ,
  ban(id, on) {
    const p = players.get(id);
    if (!p) return false;
    p.banned = !!on;
    if (on) {
      leaveQueue(p);
      for (const m of matches.values()) if (m.status === 'open' && (m.a === p.id || m.b === p.id)) { m.status = 'declined'; m.declined = true; }
      for (const res of live.get(p.id) || []) res.end();
    }
    logEvent(on ? 'player suspended' : 'player restored', p.name, p.id);
    dirty(); pushAll();
    return true;
  },
  setBanner(text) { settings.banner = text ? { text: String(text).slice(0, 200), at: now() } : null; logEvent('announcement', text ? 'Set: ' + text : 'Removed'); dirty(); pushAll(); },
  decideAccess(id, action, duration) {
    const r = accessReqs.find((x) => x.id === id);
    if (!r) return;
    const p = players.get(r.pid);
    if (action === 'approve') {
      const ms = ACCESS[duration || r.duration] || ACCESS[r.duration];
      r.status = 'approved'; r.decidedAt = now(); r.until = now() + ms; r.duration = duration || r.duration;
      if (p) { p.accessUntil = Math.max(p.accessUntil, now()) + ms; r.until = p.accessUntil; toast(p, tr(p, '🎉 Full access approved! All games are open for you.', '🎉 انقبل طلبك! كل الألعاب مفتوحة إلك.')); }
      logEvent('access approved', r.name + ' ' + r.duration, r.pid);
    } else if (action === 'reject') { r.status = 'rejected'; r.decidedAt = now(); logEvent('access rejected', r.name, r.pid); }
    else if (action === 'revoke') {
      r.status = 'revoked'; r.decidedAt = now();
      if (p) { p.accessUntil = 0; toast(p, tr(p, 'Your full access has ended.', 'انتهى دخولك الكامل.')); }
      logEvent('access revoked', r.name, r.pid);
    }
    dirty(); pushAll();
  },
  grantAccess(pid, duration) {
    const p = players.get(pid);
    if (!p || !ACCESS[duration]) return;
    p.accessUntil = Math.max(p.accessUntil, now()) + ACCESS[duration];
    accessReqs.push({ id: rid(4), pid, name: p.name, email: p.account || '', duration, at: now(), status: 'approved', decidedAt: now(), until: p.accessUntil, byAdmin: true });
    toast(p, tr(p, '🎉 You got full access! All games are open.', '🎉 صار عندك دخول كامل! كل الألعاب مفتوحة.'));
    logEvent('access granted by admin', p.name + ' ' + duration, pid);
    dirty(); pushAll();
  },
  revokePlayer(pid) {
    const p = players.get(pid);
    if (!p) return;
    p.accessUntil = 0;
    accessReqs.filter((r) => r.pid === pid && r.status === 'approved').forEach((r) => { r.status = 'revoked'; r.decidedAt = now(); });
    toast(p, tr(p, 'Your full access has ended.', 'انتهى دخولك الكامل.'));
    logEvent('access revoked', p.name, pid);
    dirty(); pushAll();
  },
  verifyAccount(email) { const a = accounts.get(email); if (a) { a.verified = true; logEvent('account verified by admin', email); dirty(); pushAll(); } },
  decideQuestion(id, action, edit) {
    const s = submissions.find((x) => x.id === id);
    if (!s) return;
    if (edit && typeof edit.q === 'string' && edit.q.trim()) s.q = edit.q.trim().slice(0, 120);
    if (edit && Array.isArray(edit.o)) { const o = edit.o.map((x) => String(x || '').trim().slice(0, 60)).filter(Boolean); if (o.length >= 2) s.o = o.slice(0, 4); }
    s.status = action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : s.status;
    const p = players.get(s.pid);
    if (p && action === 'approve') { award(p, 'author'); addXp(p, 25); toast(p, tr(p, '✍️ Your question was approved and is now in the game!', '✍️ انقبل سؤالك وصار باللعبة!')); }
    logEvent('question ' + s.status, s.q);
    dirty(); pushAll();
  },
  startHourNow(minutes) {
    const start = now() + Math.max(1, minutes || 2) * 60000;
    const key = 'test-' + new Date(start).toISOString().slice(0, 16);
    settings.hourOverride = { key, start };
    hour = newHour(key, start);
    logEvent('brain hour scheduled by admin', new Date(start).toISOString());
    dirty(); pushAll();
  },
  cancelHourOverride() { settings.hourOverride = null; hour = null; ensureHour(); dirty(); pushAll(); }
};

// ---------- http ----------
function json(res, code, obj) { res.writeHead(code, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(obj)); }
function readBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 8192) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(raw || '{}')); } catch (e) { resolve(null); } });
    req.on('error', () => resolve(null));
  });
}
function readForm(req) {
  return new Promise((resolve) => { let raw = ''; req.on('data', (c) => { raw += c; if (raw.length > 4096) req.destroy(); }); req.on('end', () => resolve(new URLSearchParams(raw))); req.on('error', () => resolve(new URLSearchParams())); });
}
function auth(id, token) { const p = typeof id === 'string' ? players.get(id) : null; return p && typeof token === 'string' && p.token === token ? p : null; }
const BANNED = 'This account has been suspended. If you think this is a mistake, use Contact us.';
const siteUrl = (req) => SITE_URL || (req.headers['x-forwarded-proto'] || 'http').split(',')[0] + '://' + req.headers.host;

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
function simplePage(res, title, body, code) {
  res.writeHead(code || 200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end('<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>' + esc(title) + ' · Same Brain?</title>' +
    '<style>body{margin:0;background:#FFC93C;font-family:system-ui,sans-serif;color:#1D1A3A;display:flex;min-height:100vh;align-items:center;justify-content:center;padding:16px}' +
    '.c{background:#FFF8E4;border:3px solid #1D1A3A;border-radius:18px;box-shadow:5px 5px 0 #1D1A3A;padding:22px;max-width:420px;width:100%;display:grid;gap:12px}' +
    'a.b,button{display:inline-block;background:#FF5D5D;color:#1D1A3A;font-weight:800;padding:12px 18px;border-radius:12px;border:3px solid #1D1A3A;text-decoration:none;font:inherit;font-weight:800;cursor:pointer}' +
    'input{font:inherit;padding:11px;border:3px solid #1D1A3A;border-radius:12px;width:100%;box-sizing:border-box}h1{margin:0}</style></head><body><div class="c">' + body + '</div></body></html>');
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (req.method === 'GET' && (url.pathname === '/' || url.pathname === '/index.html')) { countVisit(req); return sendIndex(req, res); }
    if (req.method === 'GET' && /^\/c\/[A-Za-z0-9]{4,12}$/.test(url.pathname)) {
      const m = matches.get(codes.get(url.pathname.slice(3))), a = m && players.get(m.a);
      if (!isCrawler(req)) bump('linkVisits');
      countVisit(req);
      return sendIndex(req, res, a ? { title: a.name + ' challenged you to ' + G.GAMES[m.game].name.en + '! تحدّاك ' + a.name, text: G.GAMES[m.game].blurb.en + ' Free, no sign up, about a minute.' }
        : { title: 'Same Brain? Mind games with friends', text: 'This challenge has expired, but you can start a new game.' });
    }
    if (req.method === 'GET' && /^\/g\/[A-Za-z0-9]{4,10}$/.test(url.pathname)) {
      const g = groups.get(groupCodes.get(url.pathname.slice(3)));
      countVisit(req);
      return sendIndex(req, res, { title: g ? 'Join "' + g.name + '" on Same Brain?' : 'Same Brain? groups', text: 'Play mind games with your group and climb the weekly leaderboard.' });
    }
    if (req.method === 'GET' && url.pathname === '/healthz') return json(res, 200, { ok: true });
    if (req.method === 'GET' && url.pathname === '/robots.txt') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end(pages.robots(siteUrl(req))); }
    if (req.method === 'GET' && url.pathname === '/sitemap.xml') { res.writeHead(200, { 'Content-Type': 'application/xml' }); return res.end(pages.sitemap(siteUrl(req))); }
    if (req.method === 'GET' && pages.has(url.pathname)) { countVisit(req); bump('seoPageViews'); res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=600' }); return res.end(pages.render(url.pathname, siteUrl(req), GOOGLE_VERIFY)); }
    if (url.pathname === '/admin' || url.pathname.startsWith('/admin/')) return admin.handle(req, res, url, adminCtx);

    // ----- email links -----
    if (req.method === 'GET' && url.pathname === '/verify') {
      const t = tokens.get(url.searchParams.get('t') || '');
      if (!t || t.kind !== 'verify' || t.exp < now()) return simplePage(res, 'Link expired', '<h1>This link has expired</h1><p>Open the app, go to the Me tab and send a new confirmation email.</p><a class="b" href="/">Open Same Brain?</a>', 400);
      const a = accounts.get(t.email);
      if (a) { a.verified = true; tokens.delete(url.searchParams.get('t')); bump('verifications'); logEvent('email verified', a.email); dirty(); pushAll(); }
      return simplePage(res, 'Email confirmed', '<h1>✅ Email confirmed</h1><p>You can now ask for free access to all games from the Me tab.</p><p dir="rtl">تمّ تأكيد الإيميل. فيك هلّق تطلب دخول مجاني لكل الألعاب من صفحة أنا.</p><a class="b" href="/">Back to the game</a>');
    }
    if (url.pathname === '/reset') {
      const tk = url.searchParams.get('t') || '';
      const t = tokens.get(tk);
      if (!t || t.kind !== 'reset' || t.exp < now()) return simplePage(res, 'Link expired', '<h1>This link has expired</h1><p>Ask for a new one from the login screen.</p><a class="b" href="/">Open Same Brain?</a>', 400);
      if (req.method === 'POST') {
        const f = await readForm(req), pw = f.get('pw') || '';
        if (pw.length < 8) return simplePage(res, 'Reset password', '<h1>New password</h1><p style="color:#c22">Use at least 8 characters.</p><form method="post"><input type="password" name="pw" minlength="8" required autocomplete="new-password"><p><button>Save password</button></p></form>', 400);
        const a = accounts.get(t.email);
        if (a) { a.salt = rid(16); a.hash = hashPw(pw, a.salt); a.verified = true; tokens.delete(tk); logEvent('password reset', a.email); dirty(); }
        return simplePage(res, 'Password saved', '<h1>Password saved</h1><p>Log in with your new password from the start screen or the Me tab.</p><a class="b" href="/">Back to the game</a>');
      }
      return simplePage(res, 'Reset password', '<h1>New password</h1><form method="post"><input type="password" name="pw" minlength="8" required autocomplete="new-password" placeholder="At least 8 characters"><p><button>Save password</button></p></form>');
    }

    // ----- API: joining, accounts -----
    if (req.method === 'POST' && url.pathname === '/api/join') {
      const body = await readBody(req);
      if (!body || body.adult !== true) return json(res, 400, { error: 'You must confirm you are 18 or older.' });
      let p = auth(body.id, body.token);
      if (!p && typeof body.recovery === 'string') {
        const id = recover.get(body.recovery.trim().toUpperCase());
        p = id ? players.get(id) : null;
        if (!p) return json(res, 400, { error: 'That recovery code was not found. Check it and try again.' });
        logEvent('account restored', p.name, p.id);
      }
      if (p && p.banned) return json(res, 403, { error: BANNED });
      if (p) bump('returns');
      else {
        if (players.size >= MAX_PLAYERS) return json(res, 503, { error: 'Same Brain is full right now. Try again later.' });
        p = makePlayer();
        p.country = /^[A-Z]{2}$/.test(req.headers['cf-ipcountry'] || '') ? req.headers['cf-ipcountry'] : '';
        p.lang = body.lang === 'ar' ? 'ar' : 'en';
        players.set(p.id, p); recover.set(p.recovery, p.id);
        bump('newPlayers');
      }
      p.lastSeen = now(); markActive(p); offlineAt.set(p.id, now()); dirty();
      return json(res, 200, { id: p.id, token: p.token, names: nameSuggestions(), emojis: EMOJIS.concat(p.unlocked || []), colors: COLORS, country: p.country,
        areas: Object.fromEntries(Object.entries(C.AREAS).map(([cc, list]) => [cc, list.map((a) => ({ key: a[0], en: a[1], ar: a[2] }))])) });
    }
    if (req.method === 'POST' && url.pathname === '/api/register') {
      const b = await readBody(req), p = b && auth(b.id, b.token);
      if (!p) return json(res, 401, { error: 'Unknown player.' });
      if (limited('reg:' + clientIp(req), 5, 3600000)) return json(res, 429, { error: tr(p, 'Too many tries. Try again in an hour.', 'محاولات كتير. جرّب بعد ساعة.') });
      const email = String(b.email || '').trim().toLowerCase().slice(0, 200), pw = String(b.password || '');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json(res, 400, { error: tr(p, 'That email address does not look right.', 'الإيميل مش مزبوط.') });
      if (pw.length < 8) return json(res, 400, { error: tr(p, 'Use a password of at least 8 characters.', 'استعمل كلمة سر ٨ أحرف أو أكتر.') });
      if (p.account) return json(res, 400, { error: tr(p, 'This player already has an account.', 'هيدا اللاعب عندو حساب.') });
      if (accounts.has(email)) return json(res, 400, { error: tr(p, 'This email already has an account. Log in instead.', 'في حساب على هيدا الإيميل. سجّل دخول.') });
      const salt = rid(16);
      const a = { email, salt, hash: hashPw(pw, salt), verified: false, playerId: p.id, created: now() };
      accounts.set(email, a); p.account = email;
      const sent = await sendVerify(a, siteUrl(req));
      bump('registrations'); logEvent('account created', p.name + ' (' + email + ')', p.id);
      dirty(); pushAll();
      return json(res, 200, { ok: true, sent });
    }
    if (req.method === 'POST' && url.pathname === '/api/resend') {
      const b = await readBody(req), p = b && auth(b.id, b.token);
      if (!p || !p.account) return json(res, 401, { error: 'No account.' });
      if (limited('resend:' + p.id, 3, 3600000)) return json(res, 429, { error: tr(p, 'We sent a few already. Check your spam folder, or try again in an hour.', 'بعتنا كم واحد. شوف البريد المزعج أو جرّب بعد ساعة.') });
      const a = accounts.get(p.account);
      if (a.verified) return json(res, 200, { ok: true, sent: false });
      return json(res, 200, { ok: true, sent: await sendVerify(a, siteUrl(req)) });
    }
    if (req.method === 'POST' && url.pathname === '/api/login') {
      const b = await readBody(req);
      if (!b) return json(res, 400, { error: 'Bad request.' });
      if (limited('login:' + clientIp(req), 8, 15 * 60000)) return json(res, 429, { error: 'Too many tries. Wait 15 minutes.' });
      const a = accounts.get(String(b.email || '').trim().toLowerCase());
      if (!a || !crypto.timingSafeEqual(Buffer.from(hashPw(String(b.password || ''), a.salt), 'hex'), Buffer.from(a.hash, 'hex'))) return json(res, 400, { error: 'Wrong email or password.' });
      const p = players.get(a.playerId);
      if (!p) return json(res, 400, { error: 'This account has no player any more.' });
      if (p.banned) return json(res, 403, { error: BANNED });
      logEvent('login', p.name, p.id);
      return json(res, 200, { id: p.id, token: p.token });
    }
    if (req.method === 'POST' && url.pathname === '/api/forgot') {
      const b = await readBody(req);
      if (!b) return json(res, 400, { error: 'Bad request.' });
      if (limited('forgot:' + clientIp(req), 3, 3600000)) return json(res, 429, { error: 'Too many tries. Try again in an hour.' });
      const a = accounts.get(String(b.email || '').trim().toLowerCase());
      if (a) { const t = newToken('reset', a.email, 3600000); await sendMail(a.email, 'Reset your Same Brain? password', mailHtml('Reset your password', 'Tap the button to choose a new password. The link works for one hour.', siteUrl(req) + '/reset?t=' + t, 'Choose a new password')); }
      return json(res, 200, { ok: true }); // same answer either way, so nobody can test which emails exist
    }
    if (req.method === 'POST' && url.pathname === '/api/contact') {
      const body = await readBody(req);
      if (!body) return json(res, 400, { error: 'Bad request.' });
      const p = auth(body.id, body.token), ip = clientIp(req);
      if (limited('contact:' + ip, 5, 3600000) || (p && limited('contact:' + p.id, 3, 3600000))) return json(res, 429, { error: 'You have sent a few messages already. Please try again in an hour.' });
      const topic = ['idea', 'game', 'bug', 'question', 'player', 'access', 'other'].includes(body.topic) ? body.topic : 'other';
      const message = typeof body.message === 'string' ? body.message.trim().slice(0, 2000) : '';
      if (message.length < 5) return json(res, 400, { error: 'Write a little more so we understand.' });
      let email = typeof body.email === 'string' ? body.email.trim().slice(0, 200) : '';
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json(res, 400, { error: 'That email address does not look right. Leave it empty if you prefer.' });
      await store.addContact({ player: p ? p.id : null, playerName: p ? p.name : '', topic, message, email: email || (p && p.account) || null });
      bump('contacts'); logEvent('contact message', (p ? p.name : 'Visitor') + ' · ' + topic, p ? p.id : null);
      return json(res, 200, { ok: true });
    }
    if (req.method === 'GET' && url.pathname === '/api/names') return json(res, 200, { names: nameSuggestions() });

    if (req.method === 'GET' && url.pathname === '/api/events') {
      const p = auth(url.searchParams.get('id'), url.searchParams.get('token'));
      if (!p) return json(res, 401, { error: 'Unknown player.' });
      if (p.banned) return json(res, 403, { error: BANNED });
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'Connection': 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write('retry: 3000\n\n');
      if (!live.has(p.id)) live.set(p.id, new Set());
      live.get(p.id).add(res);
      markActive(p);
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
      if (p.banned) return json(res, 403, { error: BANNED });
      if (url.pathname === '/api/match') {
        const m = getMatch(p, url.searchParams.get('m'));
        if (!m) return json(res, 404, { error: tr(p, 'This game is no longer available.', 'هيدي اللعبة ما عادت موجودة.') });
        return json(res, 200, { view: matchDetail(m, p.id) });
      }
      if (url.pathname === '/api/board') {
        const kind = ['daily', 'season'].includes(url.searchParams.get('kind')) ? url.searchParams.get('kind') : 'xp';
        const scope = ['friends', 'nearby', 'country', 'global'].includes(url.searchParams.get('scope')) ? url.searchParams.get('scope') : 'global';
        return json(res, 200, board(p, kind, scope));
      }
      if (url.pathname === '/api/areas') return json(res, 200, areaBoard(p));
      if (url.pathname === '/api/daily') {
        const d = today(), mine = (daily[d] || {})[p.id];
        return json(res, 200, { day: d, done: !!mine, mine: mine || null,
          rounds: G.dailyRounds(d).map((r, i) => Object.assign(G.publicRound(r, p.lang), mine ? { answer: r.answer, picked: mine.ans ? mine.ans[i] : null } : {})) });
      }
      if (url.pathname === '/api/party') {
        const lock = needAccess(p, 'party');
        if (lock) return json(res, 403, { error: lock });
        bump('partyStarts');
        return json(res, 200, { cards: C.CARDS.map((c) => ({ en: c[0], ar: c[1], cat: c[2] })), cats: C.CARD_CATS, modes: C.MODES });
      }
      return json(res, 404, { error: 'Not found.' });
    }
    if (req.method === 'POST' && url.pathname === '/api/act') {
      const body = await readBody(req), p = body && auth(body.id, body.token);
      if (!p) return json(res, 401, { error: 'Unknown player.' });
      if (p.banned) return json(res, 403, { error: BANNED });
      if (body.type === 'card') { bump('cards'); return json(res, 200, { ok: true }); }
      const out = act(p, body, req);
      if (typeof out === 'string') return json(res, 400, { error: out });
      return json(res, 200, Object.assign({ ok: true }, out || {}));
    }
    json(res, 404, { error: 'Not found.' });
  } catch (e) {
    console.error(e);
    if (!res.headersSent) json(res, 500, { error: 'Server error.' });
  }
});

async function shutdown() { if (saveTimer) clearTimeout(saveTimer); isDirty = true; await save(); process.exit(0); }
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, shutdown);
load().then(() => { ensureHour(); server.listen(PORT, () => console.log('Same Brain? running on port ' + PORT + (ADMIN_PASSWORD ? '' : ' (admin area off: set ADMIN_PASSWORD)'))); })
  .catch((e) => { console.error('Could not start:', e.message); process.exit(1); });
