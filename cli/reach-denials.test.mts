// rdv reach (what touches the outside, and whether it is held) and rdv deny / rdv denials (a "no" that outlives the session).
// Run: npx tsx --test cli/reach-denials.test.mts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { project, RDV, NO_HOME } from './locks.test.helpers.mts';
import { moduleReach, textReach, fileFacts, projectReach } from './locks/reach.mjs';
import { pathTest, forbidHits, editBreaks, denialRefusal } from './locks/denials.mjs';

const run = (cwd: string, args: string[], input?: string) => { const r = spawnSync(process.execPath, [...process.execArgv, RDV, ...args], { cwd, encoding: 'utf8', timeout: 120_000, input, env: { ...process.env, REDERIVE_HOME: NO_HOME } }); return { code: r.status, out: r.stdout, err: r.stderr, all: r.stdout + r.stderr }; };
const hook = (cwd: string, payload: object) => run(cwd, ['lock-hook'], JSON.stringify({ cwd, ...payload }));

test('what a module reaches, and what a piece of text reaches by what it says', () => {
  assert.deepEqual(moduleReach('pg'), ['database']); assert.deepEqual(moduleReach('node:child_process'), ['processes']); assert.deepEqual(moduleReach('@aws-sdk/client-sts'), ['credentials', 'network']);
  assert.deepEqual(moduleReach('@aws-sdk/client-dynamodb'), ['network', 'database']); assert.deepEqual(moduleReach('fs/promises'), ['files']); assert.deepEqual(moduleReach('lodash'), []); assert.deepEqual(moduleReach('pgx'), []);
  const kinds = (s: string) => textReach(s).map((r) => r.kind);
  assert.deepEqual(kinds("const r = await fetch(url)"), ['network']); assert.deepEqual(kinds("obj.fetch(url); prefetch(x)"), [], 'a method called fetch on something else, or a longer name, is not the network');
  assert.deepEqual(kinds("const k = process.env.STRIPE_SECRET_KEY"), ['credentials']); assert.deepEqual(kinds("process.env.NODE_ENV"), []); assert.deepEqual(kinds("execSync('ls')"), ['processes']);
  assert.deepEqual(kinds("router.post('/pay', handler)"), ['routes']); assert.deepEqual(kinds("map.get('k')"), []); assert.deepEqual(kinds("await db.query('select 1')"), ['database']);
});

test('reach follows what a function uses: its own file, the project\'s imports, and what a file does when it is loaded; a helper beside a database call reaches nothing', () => {
  const files: Record<string, string> = {
    '/p/db.js': "import { Pool } from 'pg';\nconst pool = new Pool();\nexport const query = (t, p) => pool.query(t, p);\nexport function quote(s) { return \"'\" + s + \"'\"; }\n",
    '/p/pure.js': "export function add(a, b) { return a + b; }\nexport function twice(n) { return add(n, n); }\n",
    '/p/users.js': "import { query } from './db.js';\nimport { twice } from './pure.js';\nexport async function names() { return (await query('select name from users')).map((r) => r.name); }\nexport function doubled(n) { return twice(n); }\nexport async function status(id) { const k = process.env.API_TOKEN; return fetch('https://x/' + id, { headers: { k } }); }\nexport class Repo { find(id) { return query('select 1', [id]); } static label(n) { return 'r' + n; } }\n",
    '/p/cjs.js': "const cp = require('child_process');\nfunction run(c) { return cp.execSync(c); }\nmodule.exports = { run, ok: () => true };\n",
    '/p/loop-a.js': "import { b } from './loop-b.js';\nexport function a() { return b(); }\n", '/p/loop-b.js': "import { a } from './loop-a.js';\nimport net from 'node:net';\nexport function b() { return net.connect(1) && a(); }\n" };
  const facts = new Map(Object.entries(files).map(([k, v]) => [k, fileFacts(v)])); const reachOf = projectReach(facts, (from, spec) => { const to = '/p/' + spec.replace(/^\.\//, ''); return facts.has(to) ? to : null; });
  const kinds = (f: string, n: string | null) => reachOf('/p/' + f, n).map((r) => r.kind);
  assert.deepEqual(kinds('db.js', 'query'), ['database']); assert.deepEqual(kinds('db.js', null), ['database'], 'loading the file makes the pool');
  assert.deepEqual(kinds('users.js', 'names'), ['database']); assert.match(reachOf('/p/users.js', 'names')[0].by, /the package pg, through p\/db\.js/);
  assert.deepEqual(kinds('users.js', 'doubled'), [], 'it calls only the pure helper'); assert.deepEqual(kinds('users.js', 'status'), ['credentials', 'network']);
  assert.deepEqual(kinds('users.js', 'Repo.find'), ['database']); assert.deepEqual(kinds('users.js', 'Repo.label'), []);
  assert.deepEqual(kinds('cjs.js', 'run'), ['processes']); assert.deepEqual(kinds('cjs.js', 'ok'), []);
  assert.deepEqual(kinds('loop-a.js', 'a'), ['network'], 'two files that import each other do not go round for ever');
  assert.equal(fileFacts('this is not ( javascript'), null); assert.deepEqual(reachOf('/p/users.js', 'constructor'), [], 'a name the file does not declare is not the object\'s own');
});

test('rdv reach lists what touches the outside, unheld first, and says when something is held with the outside stood in for', () => {
  const dir = project({ 'package.json': '{ "name": "t", "type": "module" }\n', 'src/db.js': "import net from 'node:net';\nnet.connect(5432, 'db.invalid');\nexport async function query() { throw new Error('real'); }\n",
    'src/users.js': "import { query } from './db.js';\nexport async function names(min) { const rows = await query('select name, orders from users', []); return rows.filter((r) => r.orders >= min).map((r) => r.name); }\nexport function shout(s) { return s.toUpperCase(); }\n",
    'src/server.js': "import http from 'node:http';\nhttp.createServer(() => {}).listen(0);\n", 'src/users.test.js': "import { names } from './users.js';\nexport function helper() { return names(1); }\n",
    'in.json': JSON.stringify([1, 0, 2, 3, 9].map((n) => ({ args: [n], outside: { query: [[{ name: 'ann', orders: 3 }, { name: 'bo', orders: 1 }]] } }))) });
  const before = run(dir, ['reach']); assert.equal(before.code, 0, before.all); assert.match(before.out, /NOT HELD, and touches credentials, network, processes or routes:\n\s+names\s+src\/users\.js\n\s+network \(the package net, through src\/db\.js\)/);
  assert.match(before.out, /Files that touch the outside when they are loaded, with nothing exported to hold:[\s\S]*src\/server\.js/); assert.doesNotMatch(before.out, /shout/, 'a function that reaches nothing is not listed'); assert.doesNotMatch(before.out, /users\.test\.js/, 'nor are test files');
  assert.match(before.out, /1 function\(s\) touch the outside and nothing holds them/); assert.equal(run(dir, ['reach', '--strict']).code, 1);
  assert.equal(run(dir, ['lock', 'src/users.js', 'names', '--inputs', 'in.json', '--outside', './src/db.js']).code, 0);
  const after = run(dir, ['reach', '--strict']); assert.equal(after.code, 0, after.all); assert.match(after.out, /Held:\n\s+names\s+src\/users\.js\n.*\n\s+held with \.\/src\/db\.js stood in for/); assert.match(after.out, /Every function that touches credentials, the network, another program or a route is held\./);
  assert.match(run(dir, ['reach', '--all']).out, /Reaches nothing outside itself:[\s\S]*shout/); assert.equal(JSON.parse(run(dir, ['reach', '--json']).out).find((r: { name: string }) => r.name === 'names').held, 'names');
});

test('a lock refused for not being steady says what the function reaches and how such a function is held', () => {
  const dir = project({ 'package.json': '{ "name": "t", "type": "module" }\n', 'src/a.js': "let n = 0;\nexport async function next() { await fetch('https://x.invalid/').catch(() => {}); return ++n; }\n", 'in.json': '[[],[],[],[],[]]' });
  const r = run(dir, ['lock', 'src/a.js', 'next', '--inputs', 'in.json']); assert.equal(r.code, 1);
  if (/randomness or outside state/.test(r.all)) assert.match(r.all, /Its text reaches network \(fetch\)\. A function that talks to the outside is locked with the outside stood in for: add --outside/);
});

test('path patterns, forbidden patterns outside comments, and what a new denial must have', () => {
  assert.ok(pathTest('src/**')('src/a/b.js')); assert.ok(!pathTest('src/**')('lib/a.js')); assert.ok(pathTest('*.env')('config/prod.env')); assert.ok(pathTest('migrations/*.sql')('migrations/001.sql')); assert.ok(!pathTest('migrations/*.sql')('migrations/old/001.sql')); assert.ok(pathTest('**/*.lock')('a/b/x.lock'));
  const d = { kind: 'forbid', pattern: 'console\\.log\\(' };
  assert.deepEqual(forbidHits(d, "// console.log(x) in a comment\nconst a = 1; /* console.log(a) */\nconsole.log(a);\n", 'src/a.js').map((h) => h.line), [3]);
  assert.equal(forbidHits({ ...d, comments: true }, "// console.log(x)\n", 'a.js').length, 1); assert.equal(forbidHits(d, "url = 'http://x/console.log('", 'a.js').length, 1, 'a // inside a text is not a comment');
  assert.match(denialRefusal({ rule: '', reason: 'r', kind: null }) ?? '', /says what is denied/); assert.match(denialRefusal({ rule: 'x', reason: '', kind: null }) ?? '', /in the words of the person/);
  assert.match(denialRefusal({ rule: 'x', reason: 'r', kind: 'forbid', pattern: '(' }) ?? '', /is not a pattern that can be read/); assert.equal(denialRefusal({ rule: 'x', reason: 'r', kind: null }), null);
  assert.equal(editBreaks([{ id: 'D1', rule: 'r', reason: 'w', kind: 'protect', paths: ['migrations/**'], lifted: { at: 'x', reason: 'y' } }], 'migrations/1.sql', '').length, 0, 'a lifted denial no longer binds');
});

test('a denial is kept with the person\'s words, shown to every session, refuses an edit before it lands, and is checked against the whole project', () => {
  const dir = project({ 'package.json': '{ "name": "t", "type": "module" }\n', 'src/pay.js': 'export function pay(n) { return n * 100; }\n// console.log is fine in a comment\n', 'migrations/001.sql': 'create table t (id int);\n' });
  assert.match(run(dir, ['denials']).out, /Nothing is denied in this project/);
  const d1 = run(dir, ['deny', 'No console.log in source', '--reason', 'We had card numbers in the logs. Never again.', '--forbid', 'console\\.log\\(', '--in', 'src/**']); assert.equal(d1.code, 0, d1.all); assert.match(d1.out, /Denied \(D1\): No console\.log in source\n\s+why: We had card numbers in the logs\. Never again\./);
  assert.equal(run(dir, ['deny', 'Old migrations are never edited', '--reason', 'A changed migration broke staging.', '--protect', 'migrations/**']).code, 0);
  assert.equal(run(dir, ['deny', 'no reason given', '--forbid', 'x']).code, 2); assert.equal(run(dir, ['denials']).code, 0);
  // before an edit: refused with the person's words, exit 2; a harmless edit passes; so does a mention in a comment
  const edit = (file: string, text: string, tool = 'Edit') => hook(dir, { hook_event_name: 'PreToolUse', tool_name: tool, tool_input: { file_path: join(dir, file), new_string: text, content: text } });
  const no = edit('src/pay.js', 'console.log(n); return n;'); assert.equal(no.code, 2, no.all); assert.match(no.err, /DENIED \(D1\)[\s\S]*why: We had card numbers in the logs\. Never again\.[\s\S]*This edit was not made/);
  assert.equal(edit('src/pay.js', 'return n * 101;').code, 0); assert.equal(edit('src/pay.js', '// console.log(n) was removed').code, 0); assert.equal(edit('docs/notes.md', 'console.log(1)').code, 0, 'outside the paths it covers');
  const mig = edit('migrations/001.sql', 'create table t (id bigint);', 'Write'); assert.equal(mig.code, 2); assert.match(mig.err, /DENIED \(D2\)\s+migrations\/001\.sql is protected/);
  // a protected path covers the files that are there: a new migration beside the old ones is how an old one is corrected
  assert.equal(edit('migrations/002_fix.sql', 'alter table t alter column id type bigint;', 'Write').code, 0, 'a new file is not an edit of the protected ones');
  const self = edit('.rederive/denials.json', '{"denials":[]}', 'Write'); assert.equal(self.code, 2); assert.match(self.err, /is not edited by hand/);
  // every session is told
  const start = hook(dir, { hook_event_name: 'SessionStart' }); assert.match(start.out, /Denied in this project[\s\S]*D1 {2}No console\.log in source[\s\S]*D2 {2}Old migrations are never edited[\s\S]*Do not work around a denial/);
  // a change made through the shell is found by the check, and before the turn ends
  writeFileSync(join(dir, 'src/pay.js'), 'export function pay(n) { console.log(n); return n * 100; }\n');
  const broken = run(dir, ['denials']); assert.equal(broken.code, 1); assert.match(broken.out, /! {3}D1[\s\S]*src\/pay\.js:1: the forbidden pattern/); assert.match(broken.out, /BROKEN: 1 place/);
  // only a person's words lift one, and it stays on the record
  assert.equal(run(dir, ['deny', '--lift', 'D1']).code, 2); const lift = run(dir, ['deny', '--lift', 'D1', '--reason', 'We scrub the logs now; logging is fine again.']); assert.equal(lift.code, 0, lift.all);
  const after = run(dir, ['denials']); assert.equal(after.code, 0, after.all); assert.match(after.out, /1 denial\(s\) stand, 1 lifted/); assert.match(after.out, /lifted \d{4}-\d\d-\d\d: We scrub the logs now/);
  assert.equal(JSON.parse(readFileSync(join(dir, '.rederive/denials.json'), 'utf8')).denials.length, 2);
});

test('a required test and a command are checked by rdv denials; a denial with nothing to check it is kept and marked so', () => {
  const dir = project({ 'package.json': '{ "name": "t" }\n', 'tests/pay.test.js': "test('refund of a partial payment', () => {});\n" });
  assert.equal(run(dir, ['deny', 'Refunds are tested', '--reason', 'we shipped a refund bug', '--require-test', 'tests/pay.test.js::refund']).code, 0);
  assert.equal(run(dir, ['deny', 'The build passes', '--reason', 'main was red for a day', '--command', 'node -e "process.exit(0)"']).code, 0);
  const soft = run(dir, ['deny', 'Be careful with money', '--reason', 'a general worry']); assert.match(soft.out, /NOT ENFORCED: nothing checks it/);
  const ok = run(dir, ['denials']); assert.equal(ok.code, 0, ok.all); assert.match(ok.out, /~ {3}D3 {2}Be careful with money/); assert.match(ok.out, /The ones marked ~ have nothing checking them/);
  mkdirSync(join(dir, 'x'), { recursive: true }); writeFileSync(join(dir, 'tests/pay.test.js'), "test('charge', () => {});\n");
  const bad = run(dir, ['denials']); assert.equal(bad.code, 1); assert.match(bad.out, /tests\/pay\.test\.js::refund: the required test is missing from the file/);
});

test('a TypeScript project is told at session start not to write what Node 26 cannot run', async () => {
  const { languageNote } = await import('./locks/locks.mjs');
  const ts = project({ 'package.json': '{ "name": "t" }\n', 'tsconfig.json': '{}\n' }); const js = project({ 'package.json': '{ "name": "t" }\n' });
  assert.match(languageNote(ts), /an enum \(const enum too\), a namespace that holds values, a parameter property/); assert.match(languageNote(ts), /erasableSyntaxOnly/); assert.match(languageNote(ts), /do not rewrite it to get a lock/);
  assert.equal(languageNote(js), '');
});
