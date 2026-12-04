// Storage for Same Brain?
// With DATABASE_URL: game state is one JSON row, and logs, daily counts and contact
// messages each get their own table so their history is kept and can be searched.
// Without it (testing on your computer): everything goes into one JSON file.
'use strict';
const fs = require('fs');
const path = require('path');

let db = null;
let file = null;
const mem = { events: [], contacts: [], nextContact: 1 }; // file mode only
const MEM_EVENTS = 5000;

async function init(databaseUrl, dataFile) {
  file = dataFile;
  if (!databaseUrl) return 'file';
  let Pool;
  try { Pool = require('pg').Pool; } catch (e) { throw new Error('DATABASE_URL is set but the "pg" package is missing. Run npm install.'); }
  if (!/^postgres(ql)?:\/\//.test(databaseUrl.trim())) throw new Error('DATABASE_URL must start with postgresql:// (check for quote marks or spaces).');
  const local = /localhost|127\.0\.0\.1/.test(databaseUrl);
  db = new Pool({ connectionString: databaseUrl.trim(), ssl: local ? false : { rejectUnauthorized: true }, max: 4, idleTimeoutMillis: 30000 });
  db.on('error', (e) => console.error('Database connection error:', e.message));
  await db.query(`
    CREATE TABLE IF NOT EXISTS samebrain_state (id int PRIMARY KEY, data text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now());
    CREATE TABLE IF NOT EXISTS sb_events (id bigserial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), type text NOT NULL, detail text NOT NULL DEFAULT '', player text);
    CREATE INDEX IF NOT EXISTS sb_events_at ON sb_events (at DESC);
    CREATE TABLE IF NOT EXISTS sb_daily (day date NOT NULL, key text NOT NULL, value int NOT NULL, PRIMARY KEY (day, key));
    CREATE TABLE IF NOT EXISTS sb_contact (id serial PRIMARY KEY, at timestamptz NOT NULL DEFAULT now(), player text, player_name text, topic text NOT NULL,
      message text NOT NULL, email text, status text NOT NULL DEFAULT 'new', note text NOT NULL DEFAULT '');
  `);
  return 'database';
}
const usingDb = () => !!db;

// ---------- game state ----------
async function loadState() {
  if (db) {
    const r = await db.query('SELECT data FROM samebrain_state WHERE id = 1');
    return r.rows.length ? JSON.parse(r.rows[0].data) : null;
  }
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    mem.events = data._events || [];
    mem.contacts = data._contacts || [];
    mem.nextContact = mem.contacts.reduce((m, c) => Math.max(m, c.id + 1), 1);
    return data;
  } catch (e) { return null; }
}
async function saveState(obj) {
  if (db) {
    await db.query('INSERT INTO samebrain_state (id, data, updated_at) VALUES (1, $1, now()) ON CONFLICT (id) DO UPDATE SET data = $1, updated_at = now()', [JSON.stringify(obj)]);
    return;
  }
  obj._events = mem.events;
  obj._contacts = mem.contacts;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file + '.tmp', JSON.stringify(obj));
  fs.renameSync(file + '.tmp', file);
}

// ---------- daily counters ----------
async function loadDaily() {
  if (!db) return null; // file mode keeps them inside the state
  const r = await db.query("SELECT to_char(day, 'YYYY-MM-DD') AS day, key, value FROM sb_daily");
  const days = {};
  for (const row of r.rows) { (days[row.day] = days[row.day] || {})[row.key] = row.value; }
  return days;
}
async function saveDaily(days, which) {
  if (!db) return;
  const rows = [];
  for (const d of which) for (const k in days[d] || {}) rows.push([d, k, days[d][k]]);
  if (!rows.length) return;
  const vals = rows.map((_, i) => '($' + (i * 3 + 1) + ', $' + (i * 3 + 2) + ', $' + (i * 3 + 3) + ')').join(',');
  await db.query('INSERT INTO sb_daily (day, key, value) VALUES ' + vals + ' ON CONFLICT (day, key) DO UPDATE SET value = EXCLUDED.value', rows.flat());
}

// ---------- activity log ----------
function event(type, detail, player) {
  const e = { at: Date.now(), type, detail: detail || '', player: player || null };
  if (db) {
    db.query('INSERT INTO sb_events (type, detail, player) VALUES ($1, $2, $3)', [type, e.detail.slice(0, 500), e.player])
      .catch((err) => console.error('Log write failed:', err.message));
  } else {
    mem.events.push(e);
    if (mem.events.length > MEM_EVENTS) mem.events.shift();
  }
}
async function events(q) {
  const limit = 100, offset = Math.max(0, (q.page || 0) * limit);
  if (db) {
    const where = [], args = [];
    if (q.from) { args.push(q.from); where.push('at >= $' + args.length + '::date'); }
    if (q.to) { args.push(q.to); where.push("at < ($" + args.length + "::date + interval '1 day')"); }
    if (q.type) { args.push(q.type); where.push('type = $' + args.length); }
    if (q.text) { args.push('%' + q.text + '%'); where.push('detail ILIKE $' + args.length); }
    const w = where.length ? ' WHERE ' + where.join(' AND ') : '';
    const rows = await db.query('SELECT extract(epoch from at) * 1000 AS at, type, detail, player FROM sb_events' + w + ' ORDER BY at DESC LIMIT ' + (limit + 1) + ' OFFSET ' + offset, args);
    const types = await db.query('SELECT DISTINCT type FROM sb_events ORDER BY type');
    return { rows: rows.rows.slice(0, limit).map((r) => ({ at: Number(r.at), type: r.type, detail: r.detail, player: r.player })),
      more: rows.rows.length > limit, types: types.rows.map((r) => r.type) };
  }
  let list = mem.events.slice().reverse();
  if (q.from) list = list.filter((e) => new Date(e.at).toISOString().slice(0, 10) >= q.from);
  if (q.to) list = list.filter((e) => new Date(e.at).toISOString().slice(0, 10) <= q.to);
  if (q.type) list = list.filter((e) => e.type === q.type);
  if (q.text) { const t = q.text.toLowerCase(); list = list.filter((e) => e.detail.toLowerCase().includes(t)); }
  return { rows: list.slice(offset, offset + limit), more: list.length > offset + limit, types: [...new Set(mem.events.map((e) => e.type))].sort() };
}

// ---------- contact messages ----------
async function addContact(c) {
  if (db) {
    await db.query('INSERT INTO sb_contact (player, player_name, topic, message, email) VALUES ($1, $2, $3, $4, $5)',
      [c.player, c.playerName, c.topic, c.message, c.email]);
    return;
  }
  mem.contacts.push({ id: mem.nextContact++, at: Date.now(), player: c.player, player_name: c.playerName, topic: c.topic, message: c.message, email: c.email, status: 'new', note: '' });
}
async function contacts(status) {
  if (db) {
    const r = await db.query('SELECT id, extract(epoch from at) * 1000 AS at, player, player_name, topic, message, email, status, note FROM sb_contact' +
      (status ? ' WHERE status = $1' : '') + ' ORDER BY at DESC LIMIT 300', status ? [status] : []);
    return r.rows.map((x) => Object.assign(x, { at: Number(x.at) }));
  }
  return mem.contacts.filter((c) => !status || c.status === status).slice().reverse();
}
async function countNewContacts() {
  if (db) { const r = await db.query("SELECT count(*)::int AS n FROM sb_contact WHERE status = 'new'"); return r.rows[0].n; }
  return mem.contacts.filter((c) => c.status === 'new').length;
}
async function updateContact(id, fields) {
  const status = ['new', 'read', 'done'].includes(fields.status) ? fields.status : null;
  const note = typeof fields.note === 'string' ? fields.note.slice(0, 1000) : null;
  if (db) {
    if (status) await db.query('UPDATE sb_contact SET status = $1 WHERE id = $2', [status, id]);
    if (note !== null) await db.query('UPDATE sb_contact SET note = $1 WHERE id = $2', [note, id]);
    return;
  }
  const c = mem.contacts.find((x) => x.id === id);
  if (c) { if (status) c.status = status; if (note !== null) c.note = note; }
}

// One-time move of logs kept by older versions inside the game state.
async function importOld(oldEvents, oldDays) {
  if (!db) { if (oldEvents && !mem.events.length) mem.events = oldEvents.map((e) => Object.assign({ player: null }, e)); return; }
  const n = await db.query('SELECT (SELECT count(*) FROM sb_events)::int AS e, (SELECT count(*) FROM sb_daily)::int AS d');
  if (oldEvents && oldEvents.length && n.rows[0].e === 0) {
    for (const e of oldEvents) await db.query('INSERT INTO sb_events (at, type, detail) VALUES (to_timestamp($1 / 1000.0), $2, $3)', [e.at, e.type, e.detail || '']);
  }
  if (oldDays && n.rows[0].d === 0) await saveDaily(oldDays, Object.keys(oldDays));
}

module.exports = { init, usingDb, loadState, saveState, loadDaily, saveDaily, event, events, addContact, contacts, countNewContacts, updateContact, importOld };
