// Admin area for Same Brain?: login, overview, history, log, messages, players, reports, announcement.
'use strict';
const crypto = require('crypto');

const TZ = process.env.ADMIN_TZ || 'UTC';
const sessions = new Map(); // token -> { exp, csrf }
const SESSION_MS = 12 * 3600 * 1000;

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hash = (v) => crypto.createHash('sha256').update(String(v)).digest();
const same = (a, b) => crypto.timingSafeEqual(hash(a), hash(b));
let fmt;
try { fmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
catch (e) { fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }); }
const when = (t) => (t ? fmt.format(new Date(t)) : '');
const dayStr = (t) => new Date(t).toISOString().slice(0, 10);
const addDays = (d, n) => new Date(Date.parse(d) + n * 86400000).toISOString().slice(0, 10);
const validDay = (d) => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && !isNaN(Date.parse(d));
const ago = (t) => {
  if (!t) return '';
  const s = Math.max(0, (Date.now() - t) / 1000);
  if (s < 90) return 'just now';
  if (s < 5400) return Math.round(s / 60) + ' min ago';
  if (s < 129600) return Math.round(s / 3600) + ' h ago';
  return Math.round(s / 86400) + ' days ago';
};
const TOPICS = { idea: 'Idea', game: 'New game idea', bug: 'Something is broken', question: 'Question', player: 'About a player', access: 'About access', other: 'Other' };

const COLS = [['uniques', 'Visitors'], ['visits', 'Visits'], ['crawlers', 'Bots'], ['newPlayers', 'New'], ['setups', 'Profiles'], ['returns', 'Returns'],
  ['activeReturning', 'Came back'], ['matches', 'Games'], ['matchesDone', 'Finished'], ['matches_same', 'Same Brain'], ['matches_guess', 'Guess Me'],
  ['matches_meld', 'Mind Meld'], ['matches_sprint', 'Sprint'], ['dailyPlays', 'Daily'], ['botMatches', 'vs bot'], ['quickSearches', 'Quick'],
  ['quickPaired', 'Paired'], ['linksCreated', 'Links'], ['linkVisits', 'Link opens'], ['linksClaimed', 'Links played'], ['friendChallenges', 'Friend games'],
  ['radarOpens', 'Radar on'], ['radarChallenges', 'Radar games'], ['friendships', 'Friends'], ['reactions', 'Reactions'], ['cards', 'Cards'],
  ['contacts', 'Messages'], ['reports', 'Reports'], ['registrations', 'Sign ups'], ['verifications', 'Verified'], ['accessRequests', 'Access asks'],
  ['hourJoins', 'Hour joins'], ['hourPlayers', 'Hour players'], ['partyGames', 'Shou Hayda'], ['groupsCreated', 'Groups'], ['groupJoins', 'Group joins'],
  ['questionsSubmitted', 'Questions'], ['seoPageViews', 'Game pages']];

// ---------- page frame ----------
const CSS = `
:root{--ink:#1d1a3a;--bg:#f5f3ee;--line:#e2ded3;--sun:#ffc93c;--coral:#ff5d5d;--mint:#2fcfa8;--sky:#6c8cff;--muted:#6b6880}
*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;background:var(--bg);color:var(--ink);font-size:14px;line-height:1.45}
a{color:#3b4bd6}header{background:var(--ink);color:#fff;padding:10px 18px;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center}
header b{font-size:16px;margin-right:8px}header a{color:#fff;text-decoration:none;padding:6px 8px;border-radius:8px;font-weight:600;font-size:13px}
header a.on{background:var(--sun);color:var(--ink)}header .sp{flex:1}header form{margin:0}
.n{background:var(--coral);color:var(--ink);border-radius:9px;padding:0 6px;font-size:11px;margin-left:4px}
main{padding:18px;max-width:1300px;margin:0 auto}h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:26px 0 8px}
.muted{color:var(--muted)}.tiles{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:10px;margin-top:12px}
.tile{background:#fff;border:1px solid var(--line);border-radius:10px;padding:10px 12px}.tile b{display:block;font-size:26px;font-variant-numeric:tabular-nums}
.tile.alert{border-color:var(--coral);background:#fff1ef}.grid2{display:grid;grid-template-columns:repeat(auto-fit,minmax(380px,1fr));gap:14px}
.box{background:#fff;border:1px solid var(--line);border-radius:10px;padding:12px 14px}.scroll{overflow-x:auto;background:#fff;border:1px solid var(--line);border-radius:10px}
table{border-collapse:collapse;width:100%;font-size:13px}th,td{padding:6px 10px;border-bottom:1px solid #eee;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
th:first-child,td.l,th.l{text-align:left}td.wrap{white-space:normal;text-align:left;min-width:260px}thead th{background:var(--ink);color:#fff;position:sticky;top:0}
tr.total td,tr.total th{font-weight:700;background:#fff3cf}form.inline{display:inline}
input[type=text],input[type=date],input[type=password],select,textarea{font:inherit;padding:7px 9px;border:1px solid #bbb;border-radius:8px;background:#fff}
textarea{width:100%;min-height:60px}button,.btn{font:inherit;font-weight:700;padding:7px 12px;border-radius:8px;border:1px solid var(--ink);background:var(--sun);color:var(--ink);cursor:pointer;text-decoration:none;display:inline-block}
button.plain,.btn.plain{background:#fff}button.red{background:var(--coral)}button.green{background:var(--mint)}
.filters{display:flex;flex-wrap:wrap;gap:8px;align-items:end;margin:10px 0}.filters label{display:flex;flex-direction:column;gap:3px;font-size:12px;font-weight:600}
.pill{display:inline-block;border-radius:999px;padding:1px 8px;font-size:12px;font-weight:700;border:1px solid var(--ink);background:#fff}
.pill.new{background:var(--coral)}.pill.read{background:var(--sky);color:#fff}.pill.done{background:var(--mint)}.pill.ban{background:var(--ink);color:#fff}
.msg{background:#fff;border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin-bottom:10px;display:grid;gap:8px}
.msg.new{border-left:5px solid var(--coral)}.msg p{margin:0;white-space:pre-wrap}.row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}
.chart{width:100%;height:auto;display:block}.bar{fill:var(--sky)}.bar2{fill:var(--mint)}.axis{fill:var(--muted);font-size:10px}
.login{max-width:340px;margin:12vh auto;background:#fff;border:1px solid var(--line);border-radius:14px;padding:22px;display:grid;gap:12px}
.login input{width:100%}.err{background:#fff1ef;border:1px solid var(--coral);border-radius:8px;padding:8px 10px}
.ok{background:#e8fbf5;border:1px solid var(--mint);border-radius:8px;padding:8px 10px;margin:10px 0}
.pager{margin:10px 0;display:flex;gap:8px}`;

function frame(title, tab, body, ctx, s, extra) {
  const tabs = [['', 'Overview'], ['days', 'History'], ['log', 'Log'], ['messages', 'Messages'], ['access', 'Access'], ['players', 'Players'], ['accounts', 'Accounts'],
    ['questions', 'Questions'], ['hour', 'Brain Hour'], ['groups', 'Groups'], ['reports', 'Reports'], ['announce', 'Announcement']];
  const pendingAccess = ctx.accessReqs.filter((r) => r.status === 'pending').length;
  const pendingQ = ctx.submissions.filter((q) => q.status === 'pending').length;
  const openReports = ctx.reports.filter((r) => r.status === 'open').length;
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex">' +
    '<title>' + esc(title) + ' · Same Brain? admin</title><style>' + CSS + '</style></head><body><header><b>🧠 Same Brain? admin</b>' +
    tabs.map((t) => '<a class="' + (t[0] === tab ? 'on' : '') + '" href="/admin' + (t[0] ? '/' + t[0] : '') + '">' + t[1] +
      (t[0] === 'messages' && extra.newMsgs ? '<span class="n">' + extra.newMsgs + '</span>' : '') +
      (t[0] === 'reports' && openReports ? '<span class="n">' + openReports + '</span>' : '') +
      (t[0] === 'access' && pendingAccess ? '<span class="n">' + pendingAccess + '</span>' : '') +
      (t[0] === 'questions' && pendingQ ? '<span class="n">' + pendingQ + '</span>' : '') + '</a>').join('') +
    '<span class="sp"></span><a href="/" target="_blank">Open app</a><form method="post" action="/admin/logout"><input type="hidden" name="csrf" value="' + s.csrf + '"><button class="plain">Log out</button></form></header>' +
    '<main>' + body + '</main></body></html>';
}
function table(head, rows, empty) {
  return '<div class="scroll"><table><thead><tr>' + head.map((h, i) => '<th' + (i === 0 || (Array.isArray(h) && h[1]) ? ' class="l"' : '') + '>' + esc(Array.isArray(h) ? h[0] : h) + '</th>').join('') +
    '</tr></thead><tbody>' + (rows.join('') || '<tr><td class="l" colspan="' + head.length + '">' + esc(empty) + '</td></tr>') + '</tbody></table></div>';
}
function barChart(title, days, values, cls) {
  const W = 620, H = 170, pad = 24, n = values.length, max = Math.max(1, ...values);
  const bw = (W - pad * 2) / n;
  let svg = '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(title) + '">';
  [0.5, 1].forEach((f) => { const y = H - pad - (H - pad * 2) * f; svg += '<line x1="' + pad + '" x2="' + (W - pad) + '" y1="' + y + '" y2="' + y + '" stroke="#eee"/><text class="axis" x="2" y="' + (y + 3) + '">' + Math.round(max * f) + '</text>'; });
  values.forEach((v, i) => {
    const h = (H - pad * 2) * (v / max), x = pad + i * bw + 1, y = H - pad - h;
    svg += '<rect class="' + (cls || 'bar') + '" x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(1, bw - 2).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="2"><title>' + days[i] + ': ' + v + '</title></rect>';
    if (i % 5 === 0 || i === n - 1) svg += '<text class="axis" text-anchor="middle" x="' + (x + bw / 2).toFixed(1) + '" y="' + (H - 6) + '">' + days[i].slice(5) + '</text>';
  });
  return '<div class="box"><b>' + esc(title) + '</b>' + svg + '</svg></div>';
}
function sumDays(stats, from, to, key) {
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) n += (stats.days[d] || {})[key] || 0;
  return n;
}

// ---------- pages ----------
function overview(ctx, s, extra) {
  const T = ctx.today(), all = [...ctx.players.values()].filter((p) => p.setup);
  const dT = ctx.stats.days[T] || {};
  const online = all.filter(ctx.isOnline);
  const openReports = ctx.reports.filter((r) => r.status === 'open').length;
  const activeToday = all.filter((p) => (p.days || []).includes(T)).length;
  const tiles = [
    ['Online now', online.length], ['Visitors today', dT.uniques || 0], ['Active players today', activeToday], ['New players today', dT.newPlayers || 0],
    ['Games finished today', dT.matchesDone || 0], ['Daily Brain today', Object.keys(ctx.daily[T] || {}).length], ['Players in total', all.length],
    ['Active last 7 days', all.filter((p) => (p.days || []).some((d) => d > addDays(T, -7))).length],
    ['<a href="/admin/messages?status=new">New messages</a>', extra.newMsgs, extra.newMsgs > 0], ['<a href="/admin/reports">Open reports</a>', openReports, openReports > 0],
    ['<a href="/admin/access">Access requests</a>', ctx.accessReqs.filter((r) => r.status === 'pending').length, ctx.accessReqs.some((r) => r.status === 'pending')],
    ['With full access now', all.filter((p) => p.accessUntil > Date.now()).length], ['Accounts', ctx.accounts.size],
    ['<a href="/admin/questions">Questions to review</a>', ctx.submissions.filter((q) => q.status === 'pending').length, ctx.submissions.some((q) => q.status === 'pending')]
  ];
  const days30 = []; for (let i = 29; i >= 0; i--) days30.push(addDays(T, -i));
  const v = (k) => days30.map((d) => (ctx.stats.days[d] || {})[k] || 0);
  const from7 = addDays(T, -6);
  // funnel for people who arrived in the last 7 days
  const fresh = [...ctx.players.values()].filter((p) => dayStr(p.created) >= from7);
  const played = fresh.filter((p) => Object.values(p.stats.games).reduce((a, b) => a + b, 0) > 0 || (p.days || []).length && Object.keys(ctx.daily).some((d) => ctx.daily[d][p.id]));
  const funnel = [['Unique visitors', sumDays(ctx.stats, from7, T, 'uniques')], ['Started (new player)', fresh.length], ['Made a profile', fresh.filter((p) => p.setup).length],
    ['Finished a game or Daily Brain', played.length], ['Came back another day', fresh.filter((p) => (p.days || []).length > 1).length]];
  const top = funnel[0][1] || 1;
  // retention by first day
  const cohorts = [];
  for (let i = 13; i >= 1; i--) {
    const d = addDays(T, -i), group = all.filter((p) => dayStr(p.created) === d);
    if (!group.length) continue;
    const d1 = group.filter((p) => (p.days || []).includes(addDays(d, 1))).length;
    const d7 = group.filter((p) => (p.days || []).some((x) => x > d && x <= addDays(d, 7))).length;
    cohorts.push('<tr><th>' + d + '</th><td>' + group.length + '</td><td>' + Math.round(d1 / group.length * 100) + '%</td><td>' + (i >= 7 ? Math.round(d7 / group.length * 100) + '%' : 'wait') + '</td></tr>');
  }
  const g7 = (k) => sumDays(ctx.stats, from7, T, k);
  const games = [['Same Brain', g7('matches_same')], ['Guess Me', g7('matches_guess')], ['Mind Meld', g7('matches_meld')], ['Brain Sprint', g7('matches_sprint')], ['Daily Brain', g7('dailyPlays')],
    ['Brain Hour players', g7('hourPlayers')], ['Shou Hayda?! sessions', g7('partyGames')]];
  const how = [['Quick match (searches)', g7('quickSearches')], ['Quick match paired with a person', g7('quickPaired')], ['Bot games', g7('botMatches')], ['Links sent', g7('linksCreated')],
    ['Links played', g7('linksClaimed')], ['Friend challenges', g7('friendChallenges')], ['Radar challenges', g7('radarChallenges')]];
  const countries = {};
  all.forEach((p) => { countries[p.country || '??'] = (countries[p.country || '??'] || 0) + 1; });
  return '<h1>Overview</h1><p class="muted">Times shown in ' + esc(TZ) + '. Daily counts run midnight to midnight UTC. Storage: ' + (ctx.store.usingDb() ? 'database' : 'local file') + '. Counting since ' + esc(String(ctx.stats.since).slice(0, 10)) + '.</p>' +
    '<div class="tiles">' + tiles.map((t) => '<div class="tile' + (t[2] ? ' alert' : '') + '"><b>' + t[1] + '</b>' + t[0] + '</div>').join('') + '</div>' +
    '<h2>Last 30 days</h2><div class="grid2">' + barChart('Unique visitors per day', days30, v('uniques')) + barChart('Games finished per day', days30, v('matchesDone'), 'bar2') +
    barChart('New players per day', days30, v('newPlayers')) + barChart('Daily Brain plays per day', days30, v('dailyPlays'), 'bar2') + '</div>' +
    '<div class="grid2"><div><h2>Funnel, last 7 days</h2>' + table(['Step', 'People', '% of visitors'], funnel.map((f) => '<tr><th>' + f[0] + '</th><td>' + f[1] + '</td><td>' + Math.min(100, Math.round(f[1] / top * 100)) + '%</td></tr>'), '') + '</div>' +
    '<div><h2>Do they come back?</h2>' + table(['First day', 'New players', 'Back next day', 'Back within 7 days'], cohorts.reverse(), 'Not enough history yet.') + '</div></div>' +
    '<div class="grid2"><div><h2>Games, last 7 days</h2>' + table(['Game', 'Started'], games.map((g) => '<tr><th>' + g[0] + '</th><td>' + g[1] + '</td></tr>'), '') + '</div>' +
    '<div><h2>How people find opponents, last 7 days</h2>' + table(['Way', 'Count'], how.map((g) => '<tr><th>' + g[0] + '</th><td>' + g[1] + '</td></tr>'), '') + '</div></div>' +
    '<div class="grid2"><div><h2>Players by country</h2>' + table(['Country', 'Players'], Object.entries(countries).sort((a, b) => b[1] - a[1]).slice(0, 20).map((c) => '<tr><th>' + esc(c[0]) + '</th><td>' + c[1] + '</td></tr>'), 'Nobody yet.') + '</div>' +
    '<div><h2>Online now</h2>' + table(['Player', 'Level', 'Country'], online.slice(0, 50).map((p) => '<tr><th><a href="/admin/player?id=' + esc(p.id) + '">' + esc(p.emoji + ' ' + p.name) + '</a></th><td>' + ctx.levelOf(p.xp) + '</td><td>' + esc(p.country) + '</td></tr>'), 'Nobody online.') + '</div></div>';
}

function daysPage(ctx, q) {
  const T = ctx.today();
  const to = validDay(q.get('to')) ? q.get('to') : T;
  const from = validDay(q.get('from')) ? q.get('from') : addDays(to, -29);
  const list = [];
  for (let d = to; d >= from && list.length < 400; d = addDays(d, -1)) list.push(d);
  const total = {};
  list.forEach((d) => { for (const k in ctx.stats.days[d] || {}) total[k] = (total[k] || 0) + ctx.stats.days[d][k]; });
  const row = (label, o, cls) => '<tr' + (cls ? ' class="' + cls + '"' : '') + '><th>' + esc(label) + '</th>' + COLS.map((c) => '<td>' + ((o || {})[c[0]] || 0) + '</td>').join('') + '</tr>';
  return { csv: [['day'].concat(COLS.map((c) => c[1]))].concat(list.map((d) => [d].concat(COLS.map((c) => (ctx.stats.days[d] || {})[c[0]] || 0)))).map((r) => r.join(',')).join('\n'),
    html: '<h1>Daily history</h1><p class="muted">Every count is kept for every day. Pick a range, or download it for Excel.</p>' +
      '<form class="filters" method="get"><label>From<input type="date" name="from" value="' + from + '"></label><label>To<input type="date" name="to" value="' + to + '"></label><button>Show</button>' +
      '<a class="btn plain" href="/admin/days?from=' + from + '&to=' + to + '&csv=1">Download CSV</a></form>' +
      '<div class="scroll"><table><thead><tr><th>Day</th>' + COLS.map((c) => '<th>' + c[1] + '</th>').join('') + '</tr></thead><tbody>' +
      row('Total', total, 'total') + list.map((d) => row(d, ctx.stats.days[d])).join('') + '</tbody></table></div>' };
}

async function logPage(ctx, q) {
  const f = { from: validDay(q.get('from')) ? q.get('from') : '', to: validDay(q.get('to')) ? q.get('to') : '', type: q.get('type') || '', text: (q.get('text') || '').slice(0, 100), page: Math.max(0, parseInt(q.get('page'), 10) || 0) };
  const r = await ctx.store.events(f);
  const link = (page) => '/admin/log?' + new URLSearchParams({ from: f.from, to: f.to, type: f.type, text: f.text, page: String(page) }).toString();
  return '<h1>Activity log</h1><p class="muted">Every event is kept in the database. Filter by day, type, or a name.</p>' +
    '<form class="filters" method="get"><label>From<input type="date" name="from" value="' + f.from + '"></label><label>To<input type="date" name="to" value="' + f.to + '"></label>' +
    '<label>Type<select name="type"><option value="">All</option>' + r.types.map((t) => '<option' + (t === f.type ? ' selected' : '') + '>' + esc(t) + '</option>').join('') + '</select></label>' +
    '<label>Contains<input type="text" name="text" value="' + esc(f.text) + '" placeholder="Player name"></label><button>Filter</button><a class="btn plain" href="/admin/log">Clear</a></form>' +
    table(['Time', ['What', 1], ['Details', 1], ['Player', 1]], r.rows.map((e) => {
      const p = e.player && ctx.players.get(e.player);
      return '<tr><th>' + when(e.at) + '</th><td class="l">' + esc(e.type) + '</td><td class="wrap">' + esc(e.detail) + '</td><td class="l">' + (p ? '<a href="/admin/player?id=' + esc(p.id) + '">' + esc(p.name) + '</a>' : '') + '</td></tr>';
    }), 'Nothing found.') +
    '<div class="pager">' + (f.page > 0 ? '<a class="btn plain" href="' + link(f.page - 1) + '">Newer</a>' : '') + (r.more ? '<a class="btn plain" href="' + link(f.page + 1) + '">Older</a>' : '') + '</div>';
}

async function messagesPage(ctx, q, s) {
  const status = ['new', 'read', 'done'].includes(q.get('status')) ? q.get('status') : '';
  const list = await ctx.store.contacts(status);
  const tabs = [['', 'All'], ['new', 'New'], ['read', 'Read'], ['done', 'Done']];
  return '<h1>Messages</h1><p class="muted">What players sent through Contact us. Mark them as you go; add a private note if useful.</p>' +
    '<div class="filters">' + tabs.map((t) => '<a class="btn' + (t[0] === status ? '' : ' plain') + '" href="/admin/messages' + (t[0] ? '?status=' + t[0] : '') + '">' + t[1] + '</a>').join('') + '</div>' +
    (list.length ? list.map((m) => {
      const p = m.player && ctx.players.get(m.player);
      return '<div class="msg ' + esc(m.status) + '"><div class="row"><span class="pill ' + esc(m.status) + '">' + esc(m.status) + '</span><b>' + esc(TOPICS[m.topic] || m.topic) + '</b>' +
        '<span class="muted">' + when(m.at) + ' · ' + (p ? '<a href="/admin/player?id=' + esc(p.id) + '">' + esc(p.name) + '</a>' : esc(m.player_name || 'Visitor (not playing yet)')) + '</span>' +
        (m.email ? '<a href="mailto:' + esc(m.email) + '?subject=' + encodeURIComponent('Same Brain? - your message') + '">' + esc(m.email) + '</a>' : '<span class="muted">no email given</span>') + '</div>' +
        '<p>' + esc(m.message) + '</p>' +
        '<form method="post" action="/admin/message" class="row"><input type="hidden" name="csrf" value="' + s.csrf + '"><input type="hidden" name="id" value="' + m.id + '">' +
        '<input type="hidden" name="back" value="' + esc(status) + '"><input type="text" name="note" value="' + esc(m.note) + '" placeholder="Private note" style="flex:1;min-width:200px">' +
        '<button class="plain" name="status" value="' + esc(m.status) + '">Save note</button>' +
        (m.status !== 'read' ? '<button class="plain" name="status" value="read">Mark read</button>' : '') +
        (m.status !== 'done' ? '<button class="green" name="status" value="done">Done</button>' : '<button class="plain" name="status" value="new">Reopen</button>') + '</form></div>';
    }).join('') : '<div class="box">No messages here.</div>');
}

function playersPage(ctx, q) {
  const text = (q.get('q') || '').trim().toLowerCase().slice(0, 60);
  const sort = ['recent', 'xp', 'games', 'new'].includes(q.get('sort')) ? q.get('sort') : 'recent';
  let list = [...ctx.players.values()].filter((p) => p.setup || p.banned);
  if (text) list = list.filter((p) => p.name.toLowerCase().includes(text) || p.id === text || (p.recovery || '').toLowerCase() === text || (p.country || '').toLowerCase() === text);
  const games = (p) => Object.values(p.stats.games).reduce((a, b) => a + b, 0);
  list.sort(sort === 'xp' ? (a, b) => b.xp - a.xp : sort === 'games' ? (a, b) => games(b) - games(a) : sort === 'new' ? (a, b) => b.created - a.created : (a, b) => b.lastSeen - a.lastSeen);
  const shown = list.slice(0, 300);
  return '<h1>Players</h1><p class="muted">' + list.length + ' players' + (list.length > 300 ? ', showing 300' : '') + '. Search by name, country code (LB) or recovery code.</p>' +
    '<form class="filters" method="get"><label>Search<input type="text" name="q" value="' + esc(q.get('q') || '') + '"></label><label>Sort<select name="sort">' +
    [['recent', 'Last seen'], ['xp', 'Most xp'], ['games', 'Most games'], ['new', 'Newest']].map((o) => '<option value="' + o[0] + '"' + (o[0] === sort ? ' selected' : '') + '>' + o[1] + '</option>').join('') +
    '</select></label><button>Search</button></form>' +
    table(['Player', 'Country', 'Level', 'XP', 'Games', 'Streak', 'Friends', 'Days active', 'Radar', 'Last seen', 'Joined', ['Status', 1]], shown.map((p) =>
      '<tr><th><a href="/admin/player?id=' + esc(p.id) + '">' + esc(p.emoji + ' ' + p.name) + '</a></th><td>' + esc(p.country) + '</td><td>' + ctx.levelOf(p.xp) + '</td><td>' + p.xp + '</td><td>' + games(p) +
      '</td><td>' + (p.streak.last >= ctx.yesterday() ? p.streak.count : 0) + '</td><td>' + p.friends.length + '</td><td>' + (p.days || []).length + '</td><td>' + (p.hasLoc ? 'on' : '') +
      '</td><td>' + (ctx.isOnline(p) ? '<b>online</b>' : ago(p.lastSeen)) + '</td><td>' + dayStr(p.created) + '</td><td class="l">' + (p.banned ? '<span class="pill ban">suspended</span>' : '') + '</td></tr>'), 'No players found.');
}

function playerPage(ctx, q, s, msg) {
  const p = ctx.players.get(q.get('id') || '');
  if (!p) return '<h1>Player not found</h1><p><a href="/admin/players">Back to players</a></p>';
  const games = p.stats.games;
  const ms = [...ctx.matches.values()].filter((m) => m.a === p.id || m.b === p.id).sort((a, b) => b.created - a.created).slice(0, 30);
  const name = (id) => { const o = ctx.players.get(id); return o ? '<a href="/admin/player?id=' + esc(o.id) + '">' + esc(o.name) + '</a>' : ''; };
  const rep = ctx.reports.filter((r) => r.aboutId === p.id || r.byId === p.id);
  return (msg ? '<div class="ok">' + esc(msg) + '</div>' : '') + '<h1>' + esc(p.emoji + ' ' + p.name) + ' ' + (p.banned ? '<span class="pill ban">suspended</span>' : '') + '</h1>' +
    '<p class="muted">Joined ' + when(p.created) + ' · last seen ' + (ctx.isOnline(p) ? 'online now' : ago(p.lastSeen)) + ' · country ' + esc(p.country || 'not set') + ' · radar ' + (p.hasLoc ? 'on (' + p.radius + ' km)' : 'off') + '</p>' +
    '<div class="tiles">' + [['Level', ctx.levelOf(p.xp)], ['XP', p.xp], ['Same Brain', games.same], ['Guess Me', games.guess], ['Mind Meld', games.meld], ['Brain Sprint', games.sprint],
      ['Wins', p.stats.wins], ['Friends', p.friends.length], ['Days active', (p.days || []).length], ['Badges', p.badges.length]].map((t) => '<div class="tile"><b>' + t[1] + '</b>' + t[0] + '</div>').join('') + '</div>' +
    '<h2>Actions</h2><form method="post" action="/admin/ban" class="row"><input type="hidden" name="csrf" value="' + s.csrf + '"><input type="hidden" name="id" value="' + esc(p.id) + '">' +
    (p.banned ? '<button class="green" name="on" value="0">Restore account</button>' : '<button class="red" name="on" value="1">Suspend account</button>') +
    '<span class="muted">A suspended player cannot play and disappears from radar, games and leaderboards.</span></form>' +
    '<h2>Full access</h2><p>' + (p.accessUntil > Date.now() ? 'Active until <b>' + when(p.accessUntil) + '</b>.' : 'No full access.') + ' Account: ' + (p.account ? esc(p.account) + (ctx.accounts.get(p.account) && ctx.accounts.get(p.account).verified ? ' (verified)' : ' (not verified)') : 'none') + '</p>' +
    '<form method="post" action="/admin/grant" class="row"><input type="hidden" name="csrf" value="' + s.csrf + '"><input type="hidden" name="pid" value="' + esc(p.id) + '">' +
    '<button class="green" name="duration" value="1d">Give 1 day</button><button class="green" name="duration" value="7d">Give 1 week</button><button class="green" name="duration" value="30d">Give 1 month</button>' +
    (p.accessUntil > Date.now() ? '<button class="red" name="duration" value="revoke">Revoke access</button>' : '') + '</form>' +
    '<h2>Reports involving this player</h2>' + table(['Time', ['Reported by', 1], ['About', 1], ['Status', 1]], rep.map((r) => '<tr><th>' + when(Date.parse(r.at)) + '</th><td class="l">' + (name(r.byId) || esc(r.by)) +
      '</td><td class="l">' + (name(r.aboutId) || esc(r.about)) + '</td><td class="l">' + esc(r.status) + '</td></tr>'), 'None.') +
    '<h2>Recent games</h2>' + table(['Started', ['Game', 1], ['Against', 1], ['How', 1], ['Status', 1]], ms.map((m) => '<tr><th>' + when(m.created) + '</th><td class="l">' + esc(ctx.G.GAMES[m.game].name) +
      '</td><td class="l">' + (m.bot ? 'bot' : name(m.a === p.id ? m.b : m.a) || 'link not opened') + '</td><td class="l">' + esc(m.via) + '</td><td class="l">' + esc(m.status) + '</td></tr>'), 'No games in the last 30 days.') +
    '<p class="muted">Days active: ' + esc((p.days || []).slice(-30).join(', ')) + '</p>';
}

function reportsPage(ctx, s, msg) {
  const open = ctx.reports.filter((r) => r.status === 'open').slice().reverse();
  const closed = ctx.reports.filter((r) => r.status !== 'open').slice(-50).reverse();
  const count = {};
  ctx.reports.forEach((r) => { if (r.aboutId) count[r.aboutId] = (count[r.aboutId] || 0) + 1; });
  const name = (id, fallback) => { const o = ctx.players.get(id); return o ? '<a href="/admin/player?id=' + esc(o.id) + '">' + esc(o.name) + '</a>' + (o.banned ? ' <span class="pill ban">suspended</span>' : '') : esc(fallback); };
  return (msg ? '<div class="ok">' + esc(msg) + '</div>' : '') + '<h1>Reports</h1><p class="muted">A report also blocks the two players from each other. Suspend if a player keeps getting reported.</p>' +
    table(['Time', ['Reported by', 1], ['About', 1], 'Total reports', ['Action', 1]], open.map((r) => '<tr><th>' + when(Date.parse(r.at)) + '</th><td class="l">' + name(r.byId, r.by) + '</td><td class="l">' + name(r.aboutId, r.about) +
      '</td><td>' + (count[r.aboutId] || 1) + '</td><td class="l"><form method="post" action="/admin/report" class="row"><input type="hidden" name="csrf" value="' + s.csrf + '"><input type="hidden" name="id" value="' + esc(r.id || '') + '">' +
      '<button class="red" name="action" value="ban">Suspend player</button><button class="plain" name="action" value="dismiss">Dismiss</button></form></td></tr>'), 'No open reports.') +
    '<h2>Handled</h2>' + table(['Time', ['Reported by', 1], ['About', 1], ['Outcome', 1]], closed.map((r) => '<tr><th>' + when(Date.parse(r.at)) + '</th><td class="l">' + name(r.byId, r.by) + '</td><td class="l">' + name(r.aboutId, r.about) + '</td><td class="l">' + esc(r.status) + '</td></tr>'), 'Nothing yet.');
}

function announcePage(ctx, s, msg) {
  const b = ctx.settings.banner;
  return (msg ? '<div class="ok">' + esc(msg) + '</div>' : '') + '<h1>Announcement</h1><p class="muted">A short message shown at the top of the app for every player until you remove it. Use it for new games, events or downtime.</p>' +
    '<div class="box">' + (b ? '<p><b>Showing now:</b> ' + esc(b.text) + ' <span class="muted">(since ' + when(b.at) + ')</span></p>' : '<p class="muted">No announcement is showing.</p>') +
    '<form method="post" action="/admin/announce" style="display:grid;gap:8px"><input type="hidden" name="csrf" value="' + s.csrf + '">' +
    '<textarea name="text" maxlength="200" placeholder="e.g. New this week: Mind Meld has 10 new categories!">' + esc(b ? b.text : '') + '</textarea>' +
    '<div class="row"><button name="do" value="set">Show to everyone</button>' + (b ? '<button class="plain" name="do" value="clear">Remove</button>' : '') + '</div></form></div>';
}

const DUR = { '1d': '1 day', '7d': '1 week', '30d': '1 month' };
function accessPage(ctx, s, msg) {
  const pending = ctx.accessReqs.filter((r) => r.status === 'pending').slice().reverse();
  const nowT = Date.now();
  const active = [...ctx.players.values()].filter((p) => p.accessUntil > nowT).sort((a, b) => a.accessUntil - b.accessUntil);
  const history = ctx.accessReqs.filter((r) => r.status !== 'pending').slice(-60).reverse();
  const plink = (id, name) => { const o = ctx.players.get(id); return o ? '<a href="/admin/player?id=' + esc(o.id) + '">' + esc(o.name) + '</a>' : esc(name); };
  return (msg ? '<div class="ok">' + esc(msg) + '</div>' : '') + '<h1>Full access</h1><p class="muted">Players with a confirmed email can ask for free access to the locked games (Guess Me, Shou Hayda?!). Approve for the time they asked, or pick another. You can revoke any time.</p>' +
    '<h2>Waiting for you</h2>' + table(['Asked', ['Player', 1], ['Email', 1], ['Asked for', 1], ['Decision', 1]], pending.map((r) => '<tr><th>' + when(r.at) + '</th><td class="l">' + plink(r.pid, r.name) +
      '</td><td class="l">' + esc(r.email) + '</td><td class="l">' + esc(DUR[r.duration] || r.duration) + '</td><td class="l"><form method="post" action="/admin/access" class="row"><input type="hidden" name="csrf" value="' + s.csrf + '"><input type="hidden" name="id" value="' + esc(r.id) + '">' +
      '<select name="duration">' + Object.keys(DUR).map((k) => '<option value="' + k + '"' + (k === r.duration ? ' selected' : '') + '>' + DUR[k] + '</option>').join('') + '</select>' +
      '<button class="green" name="action" value="approve">Approve</button><button class="plain" name="action" value="reject">Reject</button></form></td></tr>'), 'No requests waiting.') +
    '<h2>Active now</h2>' + table(['Until', ['Player', 1], ['Account', 1], ['Action', 1]], active.map((p) => '<tr><th>' + when(p.accessUntil) + '</th><td class="l">' + plink(p.id, p.name) + '</td><td class="l">' + esc(p.account || '') +
      '</td><td class="l"><form method="post" action="/admin/grant" class="row"><input type="hidden" name="csrf" value="' + s.csrf + '"><input type="hidden" name="pid" value="' + esc(p.id) + '"><button class="red" name="duration" value="revoke">Revoke</button></form></td></tr>'), 'Nobody has full access right now.') +
    '<h2>History</h2>' + table(['Asked', ['Player', 1], ['Asked for', 1], ['Outcome', 1], 'Decided'], history.map((r) => '<tr><th>' + when(r.at) + '</th><td class="l">' + plink(r.pid, r.name) + '</td><td class="l">' + esc(DUR[r.duration] || r.duration) +
      (r.byAdmin ? ' (given by you)' : '') + '</td><td class="l">' + esc(r.status) + (r.until && r.status === 'approved' ? ' until ' + when(r.until) : '') + '</td><td>' + when(r.decidedAt) + '</td></tr>'), 'Nothing yet.');
}
function accountsPage(ctx, s, q) {
  const text = (q.get('q') || '').trim().toLowerCase();
  let list = [...ctx.accounts.values()];
  if (text) list = list.filter((a) => a.email.includes(text));
  list.sort((a, b) => b.created - a.created);
  return '<h1>Accounts</h1><p class="muted">Players who registered with an email. ' + (ctx.mailOn ? 'Verification emails are sent automatically.' : '<b>Email sending is off</b> (no RESEND_API_KEY), so confirm accounts here, or copy the link and send it yourself.') + '</p>' +
    '<form class="filters" method="get" action="/admin/accounts"><label>Search email<input type="text" name="q" value="' + esc(q.get('q') || '') + '"></label><button>Search</button></form>' +
    table(['Created', ['Email', 1], ['Player', 1], ['Status', 1], ['Action', 1]], list.slice(0, 300).map((a) => {
      const p = ctx.players.get(a.playerId);
      return '<tr><th>' + when(a.created) + '</th><td class="l">' + esc(a.email) + '</td><td class="l">' + (p ? '<a href="/admin/player?id=' + esc(p.id) + '">' + esc(p.name) + '</a>' : '') + '</td><td class="l">' +
        (a.verified ? '<span class="pill done">verified</span>' : '<span class="pill new">not verified</span>') + '</td><td class="l">' + (a.verified ? '' :
        '<form method="post" action="/admin/verify" class="row"><input type="hidden" name="csrf" value="' + s.csrf + '"><input type="hidden" name="email" value="' + esc(a.email) + '"><button class="plain">Mark verified</button></form>' +
        (!ctx.mailOn && a.lastVerifyLink ? '<div class="muted" style="white-space:normal;max-width:380px;word-break:break-all">' + esc(a.lastVerifyLink) + '</div>' : '')) + '</td></tr>';
    }), 'No accounts yet.');
}
function questionsPage(ctx, s, msg) {
  const pending = ctx.submissions.filter((x) => x.status === 'pending');
  const done = ctx.submissions.filter((x) => x.status !== 'pending').slice(-80).reverse();
  return (msg ? '<div class="ok">' + esc(msg) + '</div>' : '') + '<h1>Player questions</h1><p class="muted">Questions players suggested for Same Brain, Guess Me and Brain Hour. Fix the wording if needed, then approve. Approved questions show the author\'s name in the game.</p>' +
    (pending.length ? pending.map((x) => '<div class="msg new"><div class="row"><span class="pill new">pending</span><b>' + esc(x.by) + '</b><span class="muted">' + when(x.at) + ' · ' + (x.lang === 'ar' ? 'Arabic' : 'English') + '</span></div>' +
      '<form method="post" action="/admin/question" style="display:grid;gap:6px"><input type="hidden" name="csrf" value="' + s.csrf + '"><input type="hidden" name="id" value="' + esc(x.id) + '">' +
      '<input type="text" name="q" value="' + esc(x.q) + '" dir="auto" style="width:100%;font-weight:700">' +
      [0, 1, 2, 3].map((i) => '<input type="text" name="o' + i + '" value="' + esc(x.o[i] || '') + '" dir="auto" placeholder="Answer ' + (i + 1) + (i > 1 ? ' (optional)' : '') + '">').join('') +
      '<div class="row"><button class="green" name="action" value="approve">Approve</button><button class="plain" name="action" value="reject">Reject</button></div></form></div>').join('') : '<div class="box">No questions waiting.</div>') +
    '<h2>Reviewed</h2>' + table(['When', ['By', 1], ['Question', 1], ['Answers', 1], ['Status', 1]], done.map((x) => '<tr><th>' + when(x.at) + '</th><td class="l">' + esc(x.by) + '</td><td class="wrap" dir="auto">' + esc(x.q) +
      '</td><td class="wrap" dir="auto">' + esc(x.o.join(' / ')) + '</td><td class="l">' + esc(x.status) + '</td></tr>'), 'Nothing yet.');
}
function hourPage(ctx, s, msg) {
  const h = ctx.hour, nowT = Date.now();
  const n = ctx.nextHourStart(nowT);
  const ovr = ctx.settings.hourOverride;
  return (msg ? '<div class="ok">' + esc(msg) + '</div>' : '') + '<h1>Brain Hour</h1><p class="muted">The live quiz runs every day at ' + esc(ctx.HOUR_TIME) + ' (' + esc(ctx.HOUR_TZ) + '). Change it with the BRAIN_HOUR environment variable, e.g. 20:30.</p>' +
    '<div class="tiles"><div class="tile"><b>' + (n ? when(n.start) : '-') + '</b>Next scheduled</div>' +
    (h ? '<div class="tile"><b>' + Object.keys(h.joined || {}).length + '</b>In the current one (' + esc(h.key) + ')</div><div class="tile"><b>' + (h.done ? 'finished' : (nowT < h.start ? 'waiting' : 'live')) + '</b>Status</div>' : '') + '</div>' +
    '<h2>Test it now</h2><form method="post" action="/admin/hour" class="row"><input type="hidden" name="csrf" value="' + s.csrf + '">' +
    '<select name="minutes"><option value="1">in 1 minute</option><option value="2" selected>in 2 minutes</option><option value="5">in 5 minutes</option><option value="15">in 15 minutes</option></select>' +
    '<button name="do" value="start">Start a Brain Hour</button>' + (ovr ? '<button class="plain" name="do" value="cancel">Back to the normal schedule</button>' : '') + '</form>' +
    '<p class="muted">Use this to try it with friends or to run a special event. Everyone online sees it on the Live tab.</p>' +
    '<h2>Past Brain Hours</h2>' + table(['Day', 'Players', ['Top 3', 1], ['Top areas', 1]], ctx.hourHistory.slice().reverse().map((x) => '<tr><th>' + esc(x.key) + '</th><td>' + x.players + '</td><td class="wrap">' +
      x.top.map((t) => esc(t.name + ' (' + t.pts + ')')).join(', ') + '</td><td class="wrap">' + x.areas.map((a) => esc(ctx.areaName(a[0], 'en') + ' ' + a[1])).join(', ') + '</td></tr>'), 'None yet.');
}
function groupsPage(ctx) {
  const list = [...ctx.groups.values()].sort((a, b) => b.members.length - a.members.length);
  const wk = ctx.weekKey(), w = ctx.areaPts[wk] || {};
  const areas = Object.entries(w).sort((a, b) => b[1] - a[1]).slice(0, 30);
  return '<h1>Groups and Area Wars</h1><h2>Area Wars this week (from ' + esc(wk) + ')</h2>' +
    table(['Area', 'Points'], areas.map((a) => '<tr><th>' + esc(ctx.areaName(a[0], 'en') + ' (' + a[0] + ')') + '</th><td>' + a[1] + '</td></tr>'), 'No points yet this week.') +
    '<h2>Groups</h2>' + table(['Created', ['Name', 1], 'Members', ['Owner', 1]], list.slice(0, 300).map((g) => {
      const o = ctx.players.get(g.owner);
      return '<tr><th>' + when(g.created) + '</th><td class="l">' + esc(g.name) + '</td><td>' + g.members.length + '</td><td class="l">' + (o ? '<a href="/admin/player?id=' + esc(o.id) + '">' + esc(o.name) + '</a>' : '') + '</td></tr>';
    }), 'No groups yet.');
}

function loginPage(error, configured) {
  return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Admin login · Same Brain?</title><style>' + CSS + '</style></head><body>' +
    '<form class="login" method="post" action="/admin/login"><h1>🧠 Same Brain? admin</h1>' +
    (!configured ? '<div class="err">The admin area is off. On Render, add an environment variable called ADMIN_PASSWORD, then redeploy.</div>' :
      (error ? '<div class="err">' + esc(error) + '</div>' : '') +
      '<label>Username<input type="text" name="user" autocomplete="username" required></label><label>Password<input type="password" name="pass" autocomplete="current-password" required></label><button>Log in</button>') +
    '</form></body></html>';
}

// ---------- request handling ----------
function cookieToken(req) { const m = /(?:^|;\s*)sbadm=([a-f0-9]{48})/.exec(req.headers.cookie || ''); return m ? m[1] : null; }
function session(req) {
  const t = cookieToken(req), s = t && sessions.get(t);
  if (!s || s.exp < Date.now()) { if (t) sessions.delete(t); return null; }
  s.exp = Date.now() + SESSION_MS;
  return s;
}
function parseForm(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 20000) req.destroy(); });
    req.on('end', () => resolve(new URLSearchParams(raw)));
    req.on('error', () => resolve(new URLSearchParams()));
  });
}
function send(res, code, html, headers) { res.writeHead(code, Object.assign({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY' }, headers || {})); res.end(html); }
function redirect(res, to, headers) { res.writeHead(303, Object.assign({ Location: to, 'Cache-Control': 'no-store' }, headers || {})); res.end(); }
const secure = (req) => String(req.headers['x-forwarded-proto'] || '').startsWith('https');

async function handle(req, res, url, ctx) {
  const p = url.pathname;
  const configured = !!ctx.password;
  if (p === '/admin/login') {
    if (req.method === 'POST' && configured) {
      const f = await parseForm(req);
      if (ctx.limited('adminlogin:' + ctx.clientIp(req), 6, 15 * 60000)) return send(res, 429, loginPage('Too many attempts. Wait 15 minutes and try again.', true));
      if (same(f.get('user') || '', ctx.user) && same(f.get('pass') || '', ctx.password)) {
        const token = crypto.randomBytes(24).toString('hex');
        sessions.set(token, { exp: Date.now() + SESSION_MS, csrf: crypto.randomBytes(16).toString('hex') });
        ctx.logEvent('admin login', 'from ' + ctx.clientIp(req));
        return redirect(res, '/admin', { 'Set-Cookie': 'sbadm=' + token + '; HttpOnly; Path=/admin; SameSite=Strict; Max-Age=' + SESSION_MS / 1000 + (secure(req) ? '; Secure' : '') });
      }
      ctx.logEvent('admin login failed', 'from ' + ctx.clientIp(req));
      return send(res, 401, loginPage('Wrong username or password.', true));
    }
    return send(res, 200, loginPage('', configured));
  }
  const s = session(req);
  if (!s) return redirect(res, '/admin/login');

  if (req.method === 'POST') {
    const f = await parseForm(req);
    if (f.get('csrf') !== s.csrf) return send(res, 403, 'This form expired. Go back, reload the page and try again.');
    if (p === '/admin/logout') { sessions.delete(cookieToken(req)); return redirect(res, '/admin/login', { 'Set-Cookie': 'sbadm=; Path=/admin; Max-Age=0' }); }
    if (p === '/admin/message') {
      await ctx.store.updateContact(parseInt(f.get('id'), 10), { status: f.get('status'), note: f.get('note') || '' });
      return redirect(res, '/admin/messages' + (f.get('back') ? '?status=' + encodeURIComponent(f.get('back')) : ''));
    }
    if (p === '/admin/ban') {
      ctx.ban(f.get('id'), f.get('on') === '1');
      return redirect(res, '/admin/player?id=' + encodeURIComponent(f.get('id')) + '&msg=' + (f.get('on') === '1' ? 'suspended' : 'restored'));
    }
    if (p === '/admin/report') {
      const r = ctx.reports.find((x) => x.id === f.get('id'));
      if (r) {
        if (f.get('action') === 'ban') { ctx.ban(r.aboutId, true); ctx.reports.forEach((x) => { if (x.aboutId === r.aboutId && x.status === 'open') x.status = 'suspended'; }); }
        else r.status = 'dismissed';
        ctx.dirty();
      }
      return redirect(res, '/admin/reports?msg=' + (f.get('action') === 'ban' ? 'suspended' : 'dismissed'));
    }
    if (p === '/admin/access') { ctx.decideAccess(f.get('id'), f.get('action'), f.get('duration')); return redirect(res, '/admin/access?msg=' + (f.get('action') === 'approve' ? 'approved' : 'rejected')); }
    if (p === '/admin/grant') {
      if (f.get('duration') === 'revoke') ctx.revokePlayer(f.get('pid')); else ctx.grantAccess(f.get('pid'), f.get('duration'));
      const back = (req.headers.referer || '').includes('/admin/access') ? '/admin/access' : '/admin/player?id=' + encodeURIComponent(f.get('pid'));
      return redirect(res, back + (back.includes('?') ? '&' : '?') + 'msg=' + (f.get('duration') === 'revoke' ? 'revoked' : 'granted'));
    }
    if (p === '/admin/verify') { ctx.verifyAccount(f.get('email')); return redirect(res, '/admin/accounts'); }
    if (p === '/admin/question') {
      ctx.decideQuestion(f.get('id'), f.get('action'), { q: f.get('q'), o: [0, 1, 2, 3].map((i) => f.get('o' + i)) });
      return redirect(res, '/admin/questions?msg=' + (f.get('action') === 'approve' ? 'qapproved' : 'qrejected'));
    }
    if (p === '/admin/hour') {
      if (f.get('do') === 'cancel') ctx.cancelHourOverride(); else ctx.startHourNow(parseInt(f.get('minutes'), 10) || 2);
      return redirect(res, '/admin/hour?msg=hour');
    }
    if (p === '/admin/announce') {
      ctx.setBanner(f.get('do') === 'clear' ? '' : (f.get('text') || '').trim());
      return redirect(res, '/admin/announce?msg=saved');
    }
    return send(res, 404, 'Not found.');
  }

  const q = url.searchParams;
  const extra = { newMsgs: await ctx.store.countNewContacts() };
  const msg = { suspended: 'Account suspended.', restored: 'Account restored.', dismissed: 'Report dismissed.', saved: 'Saved.', approved: 'Access approved. The player can play every game now.',
    rejected: 'Request rejected.', revoked: 'Access revoked.', granted: 'Access given.', qapproved: 'Question approved. It is in the game now.', qrejected: 'Question rejected.', hour: 'Brain Hour updated.' }[q.get('msg')] || '';
  if (p === '/admin' || p === '/admin/') return send(res, 200, frame('Overview', '', overview(ctx, s, extra), ctx, s, extra));
  if (p === '/admin/days') {
    const r = daysPage(ctx, q);
    if (q.get('csv')) { res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': 'attachment; filename="samebrain-daily.csv"' }); return res.end(r.csv); }
    return send(res, 200, frame('Daily history', 'days', r.html, ctx, s, extra));
  }
  if (p === '/admin/log') return send(res, 200, frame('Activity log', 'log', await logPage(ctx, q), ctx, s, extra));
  if (p === '/admin/messages') return send(res, 200, frame('Messages', 'messages', await messagesPage(ctx, q, s), ctx, s, extra));
  if (p === '/admin/players') return send(res, 200, frame('Players', 'players', playersPage(ctx, q), ctx, s, extra));
  if (p === '/admin/player') return send(res, 200, frame('Player', 'players', playerPage(ctx, q, s, msg), ctx, s, extra));
  if (p === '/admin/reports') return send(res, 200, frame('Reports', 'reports', reportsPage(ctx, s, msg), ctx, s, extra));
  if (p === '/admin/access') return send(res, 200, frame('Access', 'access', accessPage(ctx, s, msg), ctx, s, extra));
  if (p === '/admin/accounts') return send(res, 200, frame('Accounts', 'accounts', accountsPage(ctx, s, q), ctx, s, extra));
  if (p === '/admin/questions') return send(res, 200, frame('Questions', 'questions', questionsPage(ctx, s, msg), ctx, s, extra));
  if (p === '/admin/hour') return send(res, 200, frame('Brain Hour', 'hour', hourPage(ctx, s, msg), ctx, s, extra));
  if (p === '/admin/groups') return send(res, 200, frame('Groups', 'groups', groupsPage(ctx), ctx, s, extra));
  if (p === '/admin/announce') return send(res, 200, frame('Announcement', 'announce', announcePage(ctx, s, msg), ctx, s, extra));
  return send(res, 404, frame('Not found', '', '<h1>Page not found</h1>', ctx, s, extra));
}

module.exports = { handle };
