// A function that talks to a database or an API, locked with the outside stood in for (cli/outside/standin.mjs): each input
// carries the replies it is given, each answer holds what the function returned and the calls it made.
// Run: npx tsx --test cli/outside.test.mts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { project, RDV, NO_HOME } from './locks.test.helpers.mts';

const run = (cwd: string, args: string[]) => { const r = spawnSync(process.execPath, [...process.execArgv, RDV, ...args], { cwd, encoding: 'utf8', timeout: 120_000, env: { ...process.env, REDERIVE_HOME: NO_HOME } }); return { code: r.status, all: r.stdout + r.stderr }; };
const edit = (dir: string, file: string, from: string, to: string) => { const p = join(dir, file); const s = readFileSync(p, 'utf8'); assert.ok(s.includes(from), from); writeFileSync(p, s.replace(from, to)); };
// the real database module: loading it reaches for a host that does not exist, so a test that passes proves it was never loaded
const DB = "import net from 'node:net';\nnet.connect(5432, 'db.invalid');\nexport async function query() { throw new Error('the real database was reached'); }\nexport default { query };\n";
const USERS = `import { query } from './db.js';
export async function activeUserNames(minOrders) {
  const rows = await query('select name, orders from users where active = $1 order by name', [true]);
  if (rows.length === 0) { const e = new Error('nobody is active'); e.code = 'E_EMPTY'; throw e; }
  return rows.filter((r) => r.orders >= minOrders).map((r) => r.name.toUpperCase());
}
export async function userStatus(id) {
  const res = await fetch(\`https://api.example.com/users/\${id}\`, { headers: { accept: 'application/json' } });
  if (res.status === 404) return 'missing';
  if (!res.ok) { const e = new Error('upstream'); e.status = res.status; throw e; }
  const body = await res.json();
  return body.suspended ? 'suspended' : body.plan ?? 'free';
}
`;
const two = [{ name: 'ann', orders: 3 }, { name: 'bo', orders: 1 }];
const USERS_IN = JSON.stringify([{ args: [2], outside: { query: [two] } }, { args: [0], outside: { query: [two] } }, { args: [1], outside: { query: [[]] } }, { args: [5], outside: { query: [[{ name: 'cy', orders: 5 }]] } },
  { args: [1], outside: { query: [{ throws: { code: '57P01', message: 'terminating connection' } }] } }, { args: [9], outside: { query: [[{ name: 'di', orders: 2 }]] } }]);
const ok = (plan: unknown, suspended = false) => ({ status: 200, json: { ...(plan === undefined ? {} : { plan }), suspended } });
const STATUS_IN = JSON.stringify([{ args: [7], outside: { fetch: [ok('pro')] } }, { args: [7], outside: { fetch: [ok(undefined)] } }, { args: [7], outside: { fetch: [ok('pro', true)] } }, { args: [8], outside: { fetch: [{ status: 404 }] } },
  { args: [8], outside: { fetch: [{ status: 500, json: { error: 'boom' } }] } }, { args: [9], outside: { fetch: [{ throws: { code: 'ECONNRESET', message: 'socket hang up' } }] } }, { args: [9], outside: { fetch: [ok(null)] } }]);
const shop = () => project({ 'package.json': '{ "name": "t", "type": "module" }\n', 'src/db.js': DB, 'src/users.js': USERS, 'users.json': USERS_IN, 'status.json': STATUS_IN });

test('a function that queries a database is locked with the database module stood in for: the real module is never loaded, and the query it sends is held', () => {
  const dir = shop();
  const lk = run(dir, ['lock', 'src/users.js', 'activeUserNames', '--inputs', 'users.json', '--outside', './src/db.js']); assert.equal(lk.code, 0, lk.all); assert.match(lk.all, /^LOCKED {2}activeUserNames/);
  assert.match(lk.all, /Outside: \.\/src\/db\.js is stood in for\. Each input carries the replies it is given; each answer holds what the function returned and the calls it made\./);
  assert.match(lk.all, /Takes: {3}minOrders \(any JSON value\), replies \(any JSON value\)/); assert.match(lk.all, /"result":\["ANN"\]/); assert.match(lk.all, /Strength: catches \d+ of \d+/);
  assert.match(lk.all, /2 of its recorded errors carry a code/);   // its own E_EMPTY, and the database's 57P01 passed through
  assert.equal(run(dir, []).code, 0);
  // the query is part of what it does: another ORDER BY is a changed answer even where the rows given make the result the same
  edit(dir, 'src/users.js', 'order by name', 'order by orders'); const stop = run(dir, []); assert.equal(stop.code, 1, stop.all); assert.match(stop.all, /STOP {2}activeUserNames/); assert.match(stop.all, /now {2}\{"calls":\[\{"args":\["select name, orders from users where active = \$1 order by orders"/);
  edit(dir, 'src/users.js', 'order by orders', 'order by name'); edit(dir, 'src/users.js', 'r.orders >= minOrders', 'r.orders > minOrders'); assert.equal(run(dir, []).code, 1, 'and so is what it decides about the rows');
  // more inputs for it are read the same way
  edit(dir, 'src/users.js', 'r.orders > minOrders', 'r.orders >= minOrders'); writeFileSync(join(dir, 'more.json'), JSON.stringify([{ args: [3], outside: { query: [two] } }]));
  const more = run(dir, ['lock', 'activeUserNames', '--inputs', 'more.json']); assert.equal(more.code, 0, more.all); assert.match(more.all, /6 -> 7 recorded answers/);
});

test('a function that calls an API is locked with fetch stood in for: status codes, a missing key, a null, and a network failure are each an input', () => {
  const dir = shop();
  const lk = run(dir, ['lock', 'src/users.js', 'userStatus', '--inputs', 'status.json', '--outside', 'fetch,./src/db.js']); assert.equal(lk.code, 0, lk.all); assert.match(lk.all, /Outside: fetch, \.\/src\/db\.js are stood in for/);
  const show = run(dir, ['show', 'userStatus']).all; assert.match(show, /7 recorded answers/);
  assert.equal(run(dir, []).code, 0);
  edit(dir, 'src/users.js', "body.plan ?? 'free'", "body.plan || 'none'"); const stop = run(dir, []); assert.equal(stop.code, 1, stop.all); assert.match(stop.all, /"result":"free"\}\n\s+now {2}.*"result":"none"\}/);
  edit(dir, 'src/users.js', "body.plan || 'none'", "body.plan ?? 'free'"); edit(dir, 'src/users.js', 'e.status = res.status', 'e.status = 502'); const coded = run(dir, []); assert.equal(coded.code, 1); assert.match(coded.all, /was {2}an error with code 500\n\s+now {2}an error with code 502/);
  // building it from written rules is refused in words that say what can be built instead
  edit(dir, 'src/users.js', 'e.status = 502', 'e.status = res.status'); const b = run(dir, ['build', 'userStatus']); assert.equal(b.code, 1); assert.match(b.all, /userStatus calls the outside \(fetch, \.\/src\/db\.js\)\. It is locked and held with the outside stood in for/);
});

test('a file that connects when it is loaded, and was not named as outside, is said in words with what to do', () => {
  const dir = shop(); const r = run(dir, ['lock', 'src/users.js', 'userStatus', '--inputs', 'status.json', '--outside', 'fetch']);
  assert.match(r.all, /Something a loaded file started failed in the background: getaddrinfo E\w+ db\.invalid/); assert.match(r.all, /name that module so it is stood in for: rdv lock <file> <function> --inputs <file> --outside \.\/path\/to\/that\/module/);
});

test('a package is stood in for however it is used: a class made with new, a chain of calls, a default import, and a reply given at once', () => {
  const dir = project({ 'package.json': '{ "name": "t", "type": "module" }\n',
    'src/a.js': `import pg from 'pgx';
import { Pool } from 'pgx';
import knex from 'knexx';
const pool = new Pool({ host: 'never' }); const db = knex({ client: 'pg' });
export async function count(table) { const r = await pool.query('select count(*) as n from ' + table); const viaDefault = await new pg.Pool().query('select 1'); return r.rows[0].n + viaDefault.rows.length; }
export async function firstName(id) { const row = await db('users').where({ id }).first(); return row ? row.name : null; }
export function setting(key) { return pg.types.getTypeParser(key) ?? 'none'; }
`,
    'count.json': JSON.stringify([1, 2, 3, 4, 5].map((n) => ({ args: ['t' + n], outside: { 'Pool.query': [{ rows: [{ n }] }, { rows: [{}] }] } }))),
    'first.json': JSON.stringify([{ args: [1], outside: { 'knexx.where.first': [{ name: 'ann' }] } }, { args: [2], outside: { 'knexx.where.first': [{ returns: null }] } }, { args: [3], outside: { 'knexx.where.first': [{ name: 'bo' }] } }, { args: [4], outside: { 'knexx.where.first': [{ name: '' }] } }, { args: [5], outside: { 'knexx.where.first': [{ name: 'cy' }] } }]),
    'setting.json': JSON.stringify([20, 21, 23, 25, 700].map((k) => ({ args: [k], outside: { 'types.getTypeParser': [{ returns: 'p' + k, sync: true }] } }))) });
  for (const p of ['pgx', 'knexx']) { mkdirSync(join(dir, 'node_modules', p), { recursive: true }); writeFileSync(join(dir, 'node_modules', p, 'package.json'), `{ "name": "${p}", "main": "i.js" }\n`); }
  writeFileSync(join(dir, 'node_modules/pgx/i.js'), "class Pool { query() { throw new Error('the real pg was reached'); } }\nmodule.exports = { Pool, types: { getTypeParser() { throw new Error('real'); } } };\n");
  writeFileSync(join(dir, 'node_modules/knexx/i.js'), "module.exports = function knex() { throw new Error('the real knex was reached'); };\n");
  const c = run(dir, ['lock', 'src/a.js', 'count', '--inputs', 'count.json', '--outside', 'pgx,knexx']); assert.equal(c.code, 0, c.all); assert.match(c.all, /"to":"Pool\.query"/); assert.match(c.all, /"result":\d/);
  const f = run(dir, ['lock', 'src/a.js', 'firstName', '--inputs', 'first.json', '--outside', 'pgx,knexx']); assert.equal(f.code, 0, f.all); assert.match(f.all, /\{"args":\[\{"id":\d\}\],"to":"knexx\.where"\}/);
  const s = run(dir, ['lock', 'src/a.js', 'setting', '--inputs', 'setting.json', '--outside', 'pgx,knexx']); assert.equal(s.code, 0, s.all); assert.match(s.all, /"result":"p2\d"/);
  assert.equal(run(dir, []).code, 0);
  edit(dir, 'src/a.js', "where({ id })", "where({ id, deleted: false })"); const stop = run(dir, []); assert.equal(stop.code, 1); assert.match(stop.all, /STOP {2}firstName/);
});

test('a reply nothing asked for, and a call that was given no reply, are both seen', () => {
  const dir = shop(); writeFileSync(join(dir, 'odd.json'), JSON.stringify([...JSON.parse(USERS_IN), { args: [1], outside: { query: [two, two] } }, { args: [1], outside: { query: [] } }]));
  const lk = run(dir, ['lock', 'src/users.js', 'activeUserNames', '--inputs', 'odd.json', '--outside', './src/db.js']); assert.equal(lk.code, 0, lk.all);
  const o = JSON.parse(readFileSync(join(dir, '.rederive/units/active_user_names/oracle/observed.json'), 'utf8')); assert.deepEqual(o.outside, ['./src/db.js']); assert.ok(o.throws.some((t: { code: unknown }) => t.code === 'RDV_NO_REPLY'), 'a call with no reply is an error with a code of its own');
  assert.match(readFileSync(join(dir, '.rederive/units/active_user_names/oracles/active_user_names.json'), 'utf8'), /unused/);
});
