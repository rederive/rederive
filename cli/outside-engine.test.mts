// What stands behind a stand-in: a real PostgreSQL answering the SQL a function sends, over states of the database enumerated
// from the schema; and an OpenAPI document its replies are enumerated from. Run: npx tsx --test cli/outside-engine.test.mts
// The database tests need a PostgreSQL at RDV_TEST_PG (default postgresql://postgres:rdv@localhost:55440/postgres) and skip without one.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { project, RDV, NO_HOME } from './locks.test.helpers.mts';

const PG = process.env.RDV_TEST_PG ?? 'postgresql://postgres:rdv@localhost:55440/postgres';
const run = (cwd: string, args: string[], env: Record<string, string | undefined> = {}) => { const r = spawnSync(process.execPath, [...process.execArgv, RDV, ...args], { cwd, encoding: 'utf8', timeout: 240_000, env: { ...process.env, REDERIVE_HOME: NO_HOME, RDV_PG: undefined, RDV_PSQL: undefined, ...env } as NodeJS.ProcessEnv }); return { code: r.status, all: r.stdout + r.stderr }; };
const edit = (dir: string, file: string, from: string, to: string) => { const p = join(dir, file); const s = readFileSync(p, 'utf8'); assert.ok(s.includes(from), from); writeFileSync(p, s.replace(from, to)); };
const engineUp = spawnSync('psql', [PG, '-At', '-c', 'select 1'], { encoding: 'utf8', timeout: 8000 }).stdout?.trim() === '1';
// THESE TESTS HAVE A DATABASE OF THEIR OWN. The engine refuses a database that holds tables of its own, and other test files put
// tables into the shared one while they run: sharing it made a lock here see the database change under it, now and then.
const psqlAt = (url: string, q: string) => spawnSync('psql', [url, '-At', '-c', q], { encoding: 'utf8', timeout: 20000 });
const OWN_DB = `rdv_engine_tests_${process.pid}`; const ENGINE = PG.replace(/\/[^/?]+(\?.*)?$/, `/${OWN_DB}$1`);
if (engineUp) psqlAt(PG, `create database ${OWN_DB}`);
after(() => { if (engineUp) psqlAt(PG, `drop database if exists ${OWN_DB} with (force)`); });

const SCHEMA = `CREATE TABLE users (id integer PRIMARY KEY, name text NOT NULL, email text UNIQUE, active boolean NOT NULL DEFAULT true);
CREATE TABLE orders (id integer PRIMARY KEY, user_id integer NOT NULL REFERENCES users(id), total_cents integer NOT NULL, note text);
`;
const DB = "import net from 'node:net';\nnet.connect(5432, 'db.invalid');\nexport async function query() { throw new Error('the real database was reached'); }\n";
const REPORT = `import { query } from './db.js';
export async function topSpenders(minCents) {
  const rows = await query('select u.name, coalesce(sum(o.total_cents), 0)::int as spent from users u left join orders o on o.user_id = u.id where u.active group by u.id, u.name order by spent desc, u.name', []);
  const kept = rows.filter((r) => r.spent >= minCents);
  return kept.length === 0 ? { top: null, names: [] } : { top: kept[0].name, names: kept.map((r) => r.name) };
}
export async function deactivate(id) {
  const open = await query('select count(*)::int as n from orders where user_id = $1', [id]);
  if (open[0].n > 0) { const e = new Error('has orders'); e.code = 'E_HAS_ORDERS'; throw e; }
  const changed = await query('update users set active = false where id = $1 and active returning id', [id]);
  const left = await query('select count(*)::int as n from users where active', []);
  return { changed: changed.length === 1, activeLeft: left[0].n };
}
export async function addUser(id, name) { await query('insert into users (id, name) values ($1, $2)', [id, name]); return 'added'; }
`;
const shop = () => project({ 'package.json': '{ "name": "t", "type": "module" }\n', 'db/schema.sql': SCHEMA, 'src/db.js': DB, 'src/report.js': REPORT, 'top.json': '[[0],[1],[100000]]', 'de.json': '[[1],[2],[999]]', 'add.json': '[[1,"zed"],[5000,"new"]]' });
const lockArgs = (fn: string, inputs: string) => ['lock', 'src/report.js', fn, '--inputs', inputs, '--outside', './src/db.js', '--schema', 'db/schema.sql'];

test('a function that queries a database is locked against a real engine: the states are enumerated from the schema and nobody writes a row', { skip: engineUp ? false : `no PostgreSQL at ${PG}` }, () => {
  const dir = shop(); const lk = run(dir, lockArgs('topSpenders', 'top.json'), { RDV_PG: ENGINE }); assert.equal(lk.code, 0, lk.all); assert.match(lk.all, /^LOCKED {2}topSpenders/);
  assert.match(lk.all, /Engine: {2}the rows its SQL gets are what PostgreSQL 1\d\.\d+ answered, over states of the database enumerated from \.\/db\/schema\.sql\. Nobody wrote them\./);
  const n = Number(/Held by: (\d+) recorded answers/.exec(lk.all)?.[1]); assert.ok(n >= 20, `three argument rows over the enumerated states: ${n}`); assert.match(lk.all, /Strength: catches \d+ of \d+/);
  // what the engine answered is kept, so a check needs no engine
  const offline = run(dir, []); assert.equal(offline.code, 0, offline.all);
  // laying the query out differently is not a change; asking another question is, and the engine says what the new one answers
  edit(dir, 'src/report.js', 'where u.active group by', 'where u.active     group   by'); { const sp = run(dir, []); assert.equal(sp.code, 0, `spacing alone: ${sp.all}`); }
  edit(dir, 'src/report.js', 'where u.active     group   by', 'group by'); const stop = run(dir, [], { RDV_PG: ENGINE }); assert.equal(stop.code, 1, stop.all); assert.match(stop.all, /STOP {2}topSpenders/);
  // a statement it has never run, with no engine to ask, is an error with a code and words for it, never a guess
  edit(dir, 'src/report.js', 'order by spent desc, u.name', 'order by u.name'); const none = run(dir, []); assert.equal(none.code, 1); assert.match(none.all, /a statement it sends has not been run before and no engine is set\. Set RDV_PG/);
});

test('statements in one run see each other, a failed one changes nothing, and the engine\'s own error code comes through', { skip: engineUp ? false : `no PostgreSQL at ${PG}` }, () => {
  const dir = shop(); const lk = run(dir, lockArgs('deactivate', 'de.json'), { RDV_PG: ENGINE }); assert.equal(lk.code, 0, lk.all);
  const cases = JSON.parse(readFileSync(join(dir, '.rederive/units/deactivate/oracles/deactivate.json'), 'utf8')); const all = JSON.stringify([...cases.frozen, ...cases.heldout]);
  assert.match(all, /"changed"\],\s*true|changed.{0,40}true/, 'a user was deactivated in some state'); assert.match(lk.all, /E_HAS_ORDERS/);
  // the count after the update is one lower than the active users the state began with: the third statement saw the second
  const add = run(dir, lockArgs('addUser', 'add.json'), { RDV_PG: ENGINE }); assert.equal(add.code, 0, add.all);
  const obs = JSON.parse(readFileSync(join(dir, '.rederive/units/add_user/oracle/observed.json'), 'utf8')); assert.ok(obs.throws.some((t: { code: unknown }) => t.code === '23505'), 'a duplicate key is the engine\'s 23505, held as a code');
  assert.equal(obs.sql.schema, './db/schema.sql'); assert.match(obs.sql.engine, /^PostgreSQL 1\d/);
});

test('--schema without an engine set is refused in words that say what to set and that nothing is kept in it', () => {
  const dir = shop(); const r = run(dir, lockArgs('topSpenders', 'top.json')); assert.equal(r.code, 1, r.all); assert.match(r.all, /the rows a query gives are asked of a real PostgreSQL, and none is set\. Set RDV_PG to the URL of an EMPTY scratch PostgreSQL database/); assert.match(r.all, /every run is rolled back and nothing is kept in it/);
  const bad = run(dir, lockArgs('topSpenders', 'top.json'), { RDV_PG: 'postgresql://postgres:x@localhost:1/none' }); assert.equal(bad.code, 1); assert.match(bad.all, /could not be reached/);
});

const SPEC = `openapi: 3.0.3
info: { title: Users, version: 1.0.0 }
paths:
  /users/{id}:
    get:
      operationId: getUser
      parameters:
        - { name: id, in: path, required: true, schema: { type: integer } }
      responses:
        '200':
          description: the user
          content:
            application/json:
              schema: { $ref: '#/components/schemas/User' }
        '404':
          description: no such user
          content:
            application/json:
              schema: { type: object, required: [code], properties: { code: { type: string } } }
components:
  schemas:
    User:
      type: object
      required: [id, suspended]
      properties:
        id: { type: integer }
        suspended: { type: boolean }
        plan: { type: string, enum: [free, pro, team], nullable: true }
        nickname: { type: string }
`;
const STATUS = `export async function userStatus(id) {
  const res = await fetch(\`https://api.example.com/users/\${id}\`, { headers: { accept: 'application/json' } });
  if (res.status === 404) return 'missing';
  if (!res.ok) { const e = new Error('upstream'); e.status = res.status; throw e; }
  const body = await res.json();
  return body.suspended ? 'suspended' : body.plan ?? 'free';
}
`;
const api = () => project({ 'package.json': '{ "name": "t", "type": "module" }\n', 'openapi.yaml': SPEC, 'src/users.js': STATUS, 'args.json': '[[7]]',
  'real.json': '[{"status":200,"json":{"id":7,"suspended":false,"plan":"pro"}}]', 'real-bad.json': '[{"status":200,"json":{"id":7,"suspended":false,"plan":"enterprise"}}]' });
const apiArgs = ['lock', 'src/users.js', 'userStatus', '--inputs', 'args.json', '--api', 'openapi.yaml', '--operation', 'getUser'];

test('a function that calls an API is locked on replies enumerated from the document, and the receipt says what that is worth', () => {
  const dir = api(); const lk = run(dir, apiArgs); assert.equal(lk.code, 0, lk.all); assert.match(lk.all, /^LOCKED {2}userStatus/);
  assert.match(lk.all, /API: {5}\d+ replies enumerated from \.\/openapi\.yaml for getUser: what the document says can come back, which is not evidence that it does\. 3 more that no document lists \(a 500, a 429, the network failing\)\. No real response has been checked against it\./);
  const cases = readFileSync(join(dir, '.rederive/units/user_status/oracles/user_status.json'), 'utf8');
  for (const want of ['"result"', 'missing', 'suspended', 'free']) assert.ok(cases.includes(want), `some reply reaches ${want}`);
  assert.match(lk.all, /recorded errors carry a code/); assert.equal(run(dir, []).code, 0);
  edit(dir, 'src/users.js', "body.plan ?? 'free'", "body.plan || 'none'"); assert.equal(run(dir, []).code, 1, 'a null plan and a missing plan are both among the replies');
});

test('a real response that does not fit the document refuses the lock and names the field; one that fits is recorded', () => {
  const dir = api(); const bad = run(dir, [...apiArgs, '--real', 'real-bad.json']); assert.equal(bad.code, 1, bad.all);
  assert.match(bad.all, /A real response does not fit openapi\.yaml for getUser\. The document is wrong or out of date for this operation/); assert.match(bad.all, /response 1 \(status 200\): body\.plan: .*enterprise/); assert.match(bad.all, /Nothing was recorded/);
  const ok = run(dir, [...apiArgs, '--real', 'real.json']); assert.equal(ok.code, 0, ok.all); assert.match(ok.all, /1 real response\(s\) were checked against the document and recorded\./);
});

test('a new version of the document that changes what the operation can answer stops the function until it is recorded from the new one; an edit to its prose does not', () => {
  const dir = api(); assert.equal(run(dir, apiArgs).code, 0);
  edit(dir, 'openapi.yaml', 'description: the user', 'description: the user record'); assert.equal(run(dir, []).code, 0, 'prose');
  edit(dir, 'openapi.yaml', 'enum: [free, pro, team]', 'enum: [free, pro, team, enterprise]'); const stop = run(dir, []); assert.equal(stop.code, 1, stop.all);
  assert.match(stop.all, /\.\/openapi\.yaml now says something else about getUser than it did when this function's replies were enumerated from it/); assert.match(stop.all, /rdv lock userStatus --inputs <its arguments> --api \.\/openapi\.yaml --operation "getUser"/);
  const again = run(dir, ['lock', 'userStatus', '--inputs', 'args.json', '--api', 'openapi.yaml', '--operation', 'getUser']); assert.equal(again.code, 0, again.all); assert.match(again.all, /recorded answers/);
  assert.equal(run(dir, []).code, 0); assert.ok(readFileSync(join(dir, '.rederive/units/user_status/oracles/user_status.json'), 'utf8').includes('enterprise'), 'the new value is among its replies now');
});

test('a database that holds tables of its own is refused before anything is recorded: the engine is only ever an empty scratch database', { skip: engineUp ? false : `no PostgreSQL at ${PG}` }, () => {
  // a database of its own, so the table it holds is never seen by the other test files using the shared one at the same time
  const name = `rdv_not_empty_${process.pid}`; const own = PG.replace(/\/[^/?]+(\?.*)?$/, `/${name}$1`); const sql = (url: string, q: string) => spawnSync('psql', [url, '-At', '-c', q], { encoding: 'utf8', timeout: 15000 });
  sql(PG, `create database ${name}`); sql(own, 'create table public.orders_of_its_own (id int)');
  try { const dir = shop(); const r = run(dir, lockArgs('topSpenders', 'top.json'), { RDV_PG: own }); assert.equal(r.code, 1, r.all); assert.match(r.all, /the database at RDV_PG is not empty/); assert.match(r.all, /an EMPTY scratch PostgreSQL database/);
    assert.ok(!r.all.includes('LOCKED'), 'nothing was recorded'); }
  finally { sql(PG, `drop database if exists ${name} with (force)`); }
});

test('what the document says that no reply can be made for is said at the lock; a captured response with no status is refused in words', () => {
  const dir = api();
  // a 200 whose required field can only be itself: no body can be made for it, and the lock says so (the 404 is still covered)
  writeFileSync(join(dir, 'loop.yaml'), SPEC.replace("schema: { $ref: '#/components/schemas/User' }", "schema: { $ref: '#/components/schemas/Loop' }").replace('    User:', '    Loop:\n      type: object\n      required: [next]\n      properties:\n        next: { $ref: \'#/components/schemas/Loop\' }\n    User:'));
  const lk = run(dir, ['lock', 'src/users.js', 'userStatus', '--inputs', 'args.json', '--api', 'loop.yaml', '--operation', 'getUser']);
  assert.match(lk.all, /rdv lock --api: not covered: 200: no body could be made that fits the schema \(a required field refers back to itself\)/);
  writeFileSync(join(dir, 'real-odd.json'), '[{"json":{"id":7}}, null]');
  const bad = run(dir, [...apiArgs, '--real', 'real-odd.json']); assert.equal(bad.code, 2, bad.all); assert.match(bad.all, /response 1 in real-odd\.json has no status/); assert.doesNotMatch(bad.all, /TypeError|at .*locks\.mjs/);
});
