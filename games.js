// Game rules and round building for Same Brain?. Every round is stored in both languages.
'use strict';
const QUESTIONS = require('./questions.json');
const { MELD } = require('./content');

const ROUNDS = 5;

const GAMES = {
  same: { key: 'same', emoji: '🧠', secs: 15, coop: true, premium: false,
    name: { en: 'Same Brain', ar: 'نفس المخ' },
    blurb: { en: 'Answer the same silly questions. See how alike you think.', ar: 'جاوبوا على نفس الأسئلة وشوفوا قدّيش بتفكّروا متل بعض.' } },
  sprint: { key: 'sprint', emoji: '⚡', secs: 20, coop: false, premium: false,
    name: { en: 'Brain Sprint', ar: 'سباق المخ' },
    blurb: { en: 'Five quick puzzles. Most right answers wins, speed breaks ties.', ar: 'خمس ألغاز سريعة. الأكتر صح بيربح، والأسرع إذا تعادلتوا.' } },
  meld: { key: 'meld', emoji: '🪢', secs: 15, coop: true, premium: false,
    name: { en: 'Mind Meld', ar: 'توارد أفكار' },
    blurb: { en: 'Same category, twelve words. Pick the one they will pick.', ar: 'نفس الفئة و١٢ كلمة. اختار الكلمة يلّي رح يختارها.' } },
  guess: { key: 'guess', emoji: '🔮', secs: 20, coop: false, premium: true,
    name: { en: 'Guess Me', ar: 'حزّرني' },
    blurb: { en: 'Answer for yourself, then guess their answer. Who reads minds better?', ar: 'جاوب عن حالك وبعدين حزّر جوابو. مين بيقرا الأفكار أحسن؟' } }
};
// Party game played on one phone; not a two-player match, but locked the same way.
const PARTY = { key: 'party', emoji: '🎭', premium: true, name: { en: 'Shou Hayda?!', ar: 'شو هيدا؟!' },
  blurb: { en: 'Charades for your living room: act, describe, draw. Two teams, one phone.', ar: 'تمثيل وشرح ورسم بالسهرة. فريقين وتلفون واحد.' } };

const KINDS = {
  math: { en: 'Quick maths', ar: 'حساب سريع' }, next: { en: 'What comes next?', ar: 'شو بيجي بعدها؟' }, odd: { en: 'Odd one out', ar: 'مين مش من الجماعة؟' },
  big: { en: 'Biggest number', ar: 'أكبر رقم' }, count: { en: 'Quick count', ar: 'عدّ سريع' }, crowd: { en: 'Think like the crowd', ar: 'فكّر متل الأكترية' }
};

// ---------- seeded random ----------
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
function shuffle(r, arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function pickN(r, n, max) {
  const out = [];
  while (out.length < Math.min(n, max)) { const i = Math.floor(r() * max); if (!out.includes(i)) out.push(i); }
  return out;
}
function seedFrom(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const both = (s) => ({ en: s, ar: s });

// ---------- sprint puzzles ----------
function numOptions(r, answer, spread) {
  const set = new Set([answer]);
  let guard = 0;
  while (set.size < 4 && guard++ < 50) {
    const d = ri(r, 1, spread) * (r() < 0.5 ? -1 : 1);
    if (answer + d >= 0) set.add(answer + d);
  }
  let k = 1;
  while (set.size < 4) set.add(answer + spread + k++);
  return shuffle(r, [...set]);
}
const ODD_SETS = [
  ['🍎', '🍌', '🍇', '🍓', '🍍', '🥝', '🍒', '🍑'], ['🚗', '🚌', '🚲', '🚂', '🛵', '🚚', '🚜', '✈️'], ['🐶', '🐱', '🐭', '🐰', '🦊', '🐻', '🐼', '🐨'],
  ['⚽', '🏀', '🎾', '🏐', '🏈', '⚾', '🎱', '🏓'], ['🎸', '🎹', '🥁', '🎺', '🎻', '🪗', '🎷', '🪕'], ['🌧️', '☀️', '⛈️', '❄️', '🌈', '🌪️', '🌤️', '🌫️'],
  ['🥕', '🥦', '🌽', '🥒', '🍆', '🧅', '🥔', '🫑']
];
const COUNT_ITEMS = ['🐟', '⭐', '🍩', '🎈', '🦆', '🌵'];
const AR_DIGITS = (s) => String(s);

function sprintPuzzle(r) {
  const type = ri(r, 0, 4);
  const out = (kind, en, ar, opts, answer, extra) => Object.assign({ kind, t: { en, ar }, o: both(opts.map(String)), answer }, extra || {});
  if (type === 0) {
    const op = ri(r, 0, 2);
    let a, b, ans, text;
    if (op === 0) { a = ri(r, 12, 79); b = ri(r, 11, 59); ans = a + b; text = a + ' + ' + b; }
    else if (op === 1) { a = ri(r, 40, 120); b = ri(r, 11, a - 5); ans = a - b; text = a + ' − ' + b; }
    else { a = ri(r, 3, 12); b = ri(r, 4, 13); ans = a * b; text = a + ' × ' + b; }
    const opts = numOptions(r, ans, op === 2 ? 8 : 10);
    return out('math', text + ' = ?', text + ' = ؟', opts, opts.indexOf(ans));
  }
  if (type === 1) {
    const kind = ri(r, 0, 3);
    let seq, next;
    if (kind === 0) { const s = ri(r, 2, 20), d = ri(r, 3, 12); seq = [0, 1, 2, 3].map((i) => s + i * d); next = s + 4 * d; }
    else if (kind === 1) { const s = ri(r, 1, 4), m = ri(r, 2, 3); seq = [0, 1, 2, 3].map((i) => s * Math.pow(m, i)); next = s * Math.pow(m, 4); }
    else if (kind === 2) { const s = ri(r, 1, 5); seq = [0, 1, 2, 3].map((i) => (s + i) * (s + i)); next = (s + 4) * (s + 4); }
    else { const a = ri(r, 1, 4), b = ri(r, 2, 5); seq = [a]; let v = a; for (let i = 0; i < 3; i++) { v = i % 2 === 0 ? v + b : v * 2; seq.push(v); } next = v * 2; }
    const opts = numOptions(r, next, Math.max(4, Math.round(next * 0.15)));
    return out('next', seq.join(', ') + ', ?', seq.join('، ') + '، ؟', opts, opts.indexOf(next));
  }
  if (type === 2) {
    const g = ri(r, 0, ODD_SETS.length - 1);
    let o = ri(r, 0, ODD_SETS.length - 1);
    if (o === g) o = (o + 1) % ODD_SETS.length;
    const three = pickN(r, 3, ODD_SETS[g].length).map((i) => ODD_SETS[g][i]);
    const odd = ODD_SETS[o][ri(r, 0, ODD_SETS[o].length - 1)];
    const opts = shuffle(r, three.concat([odd]));
    return out('odd', 'Which one is not like the others?', 'مين مش متل الباقيين؟', opts, opts.indexOf(odd), { big: true });
  }
  if (type === 3) {
    const make = [
      () => { const d = ri(r, 2, 9), n = ri(r, 1, d - 1); return [n + '/' + d, n / d]; },
      () => { const p = ri(r, 5, 95); return [p + '%', p / 100]; },
      () => { const v = ri(r, 5, 95) / 100; return [String(v), v]; }
    ];
    let items, guard = 0;
    do { items = [0, 1, 2, 3].map(() => make[ri(r, 0, 2)]()); guard++; } while (guard < 30 && new Set(items.map((x) => x[1].toFixed(4))).size < 4);
    let best = 0;
    items.forEach((x, i) => { if (x[1] > items[best][1]) best = i; });
    return out('big', 'Which one is the biggest?', 'أي واحد هو الأكبر؟', items.map((x) => x[0]), best);
  }
  const target = COUNT_ITEMS[ri(r, 0, COUNT_ITEMS.length - 1)];
  const n = ri(r, 4, 9);
  const others = COUNT_ITEMS.filter((x) => x !== target);
  const row = [];
  for (let i = 0; i < n; i++) row.push(target);
  const fillers = ri(r, 6, 10);
  for (let i = 0; i < fillers; i++) row.push(others[ri(r, 0, others.length - 1)]);
  const opts = numOptions(r, n, 2);
  return out('count', 'How many ' + target + ' ?', 'كم ' + target + ' في؟', opts, opts.indexOf(n), { show: shuffle(r, row).join('') });
}

// ---------- rounds ----------
function questionRound(q, qid) {
  return { qid, t: { en: q.q, ar: q.qa || q.q }, o: { en: q.o, ar: q.oa || q.o }, by: q.by || null };
}
// extra: approved player questions, same shape as questions.json plus "by".
function buildRounds(game, seed, extra) {
  const r = rng(seed);
  if (game === 'same' || game === 'guess') {
    const pool = QUESTIONS.map((q, i) => [q, i]).concat((extra || []).map((q) => [q, 'u' + q.id]));
    return pickN(r, ROUNDS, pool.length).map((i) => questionRound(pool[i][0], pool[i][1]));
  }
  if (game === 'meld') {
    return pickN(r, ROUNDS, MELD.length).map((i) => {
      const order = shuffle(r, MELD[i][1].map((_, k) => k));
      return { mid: i, t: { en: MELD[i][0], ar: MELD[i][2] }, o: { en: order.map((k) => MELD[i][1][k]), ar: order.map((k) => MELD[i][3][k]) } };
    });
  }
  const out = [];
  for (let i = 0; i < ROUNDS; i++) out.push(sprintPuzzle(r));
  return out;
}
function dailyRounds(day) {
  const r = rng(seedFrom('daily-brain-' + day));
  const out = [];
  for (let i = 0; i < ROUNDS; i++) out.push(sprintPuzzle(r));
  return out;
}
// Brain Hour: ten rounds, crowd questions and puzzles taking turns.
function hourRounds(key, extra) {
  const r = rng(seedFrom('brain-hour-' + key));
  const pool = QUESTIONS.map((q, i) => [q, i]).concat((extra || []).map((q) => [q, 'u' + q.id]));
  const qs = pickN(r, 5, pool.length);
  const out = [];
  for (let i = 0; i < 10; i++) {
    if (i % 2 === 0) out.push(Object.assign(questionRound(pool[qs[i / 2]][0], pool[qs[i / 2]][1]), { kind: 'crowd' }));
    else out.push(sprintPuzzle(r));
  }
  return out;
}

function botTurn(game, round) {
  const n = round.o.en.length;
  const t = 2500 + Math.floor(Math.random() * 6000);
  if (game === 'sprint') {
    let c = round.answer;
    if (Math.random() >= 0.65) c = (round.answer + 1 + Math.floor(Math.random() * (n - 1))) % n;
    return { choice: c, ms: t };
  }
  if (game === 'guess') return { choice: Math.floor(Math.random() * n), guess: Math.floor(Math.random() * n), ms: t };
  return { choice: Math.floor(Math.random() * n), ms: t };
}

const L = (obj, lang) => (obj ? obj[lang] || obj.en : '');
// What a player may see before answering (no right answer).
function publicRound(round, lang) {
  const out = { text: L(round.t, lang), options: L(round.o, lang) };
  if (round.kind) out.kind = L(KINDS[round.kind], lang);
  if (round.show) out.show = round.show;
  if (round.big) out.big = true;
  if (round.by) out.by = round.by;
  return out;
}

module.exports = { ROUNDS, GAMES, PARTY, KINDS, buildRounds, dailyRounds, hourRounds, botTurn, publicRound, seedFrom, L, QUESTIONS };
