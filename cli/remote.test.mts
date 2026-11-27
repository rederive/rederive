// Tests for the remote verifier (cli/remote/) and `rdv replay --remote`: the judge answers yes or no per word and nothing
// else, the runner holds no secret, and the client sends a word only when it can stand on its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
// @ts-ignore — plain .mjs modules
import { verify, handle } from './remote/verifier.mjs';
// @ts-ignore
import { runCode } from './remote/runner.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)); const RDV = join(HERE, 'rdv.mts');
const SHIP = `export function shippingCost(cents, country) {\n  if (cents >= 5000) return 0;\n  if (country === "US") return 500;\n  return 1500;\n}\n`;
const SUBTLE = SHIP.replace('cents >= 5000', 'Math.floor(cents) >= 5001 || cents === 5000');   // differs only between 5000 and 5001
const MANY = Array.from({ length: 40 }, (_, i) => [[0, 1, 77, 4999, 5000, 5001, 9999, -1][i % 8], ['US', 'CA', '', 'us', 'DE'][i % 5]]);
const word = (head: string, base: string | null = SHIP) => ({ name: 'shippingCost', exportName: 'shippingCost', ext: 'mjs', clock: null, recorded: MANY, base, head });

test('the runner runs a word over cases and returns one opaque string each; it has no environment to read', async () => {
  const r = await runCode({ code: SHIP, exportName: 'shippingCost', cases: [[5000, 'US'], [1, 'US'], [1, 'CA']] });
  assert.deepEqual(r.outputs, ['V0|[5000,"US"]', 'V500|[1,"US"]', 'V1500|[1,"CA"]']);
  process.env.RDV_REPLAY_SEED = 'must-not-be-visible';
  const spy = await runCode({ code: 'export function f() { return Object.keys(process.env).filter((k) => k !== "TZ" && !k.startsWith("__CF")).join(",") + "|" + (process.env.RDV_REPLAY_SEED ?? "none"); }', exportName: 'f', cases: [[]] });
  delete process.env.RDV_REPLAY_SEED; assert.equal(spy.outputs[0], 'V"|none"|[]');
  assert.match((await runCode({ code: 'export function f() { for (;;) {} }', exportName: 'f', cases: [[]] }, { timeoutMs: 1500 })).error, /did not finish/);
  assert.match((await runCode({ code: 'this is not code', exportName: 'f', cases: [[]] })).error, /does not load/);
  assert.deepEqual((await runCode({ code: 'export function f(a) { if (a) throw new Error("x"); return Promise.resolve(1); }', exportName: 'f', cases: [[1], [0]] })).outputs, ['THROW', 'V1|[0]']);   // a promise is waited for: what it settles to is the answer
  assert.deepEqual((await runCode({ code: 'export async function f(a) { if (a) throw Object.assign(new Error("x"), { code: "E_A" }); return 2; }', exportName: 'f', cases: [[1], [0]] })).outputs, ['THROW:"E_A"', 'V2|[0]']);   // and a throw is told apart by its code
});

// Found on rederive's own unitHead (2026-11-24): the child printed its results and exited at once, so anything past what the
// pipe held (about 64 KB) was cut off and read as "it stopped before finishing". 29 words were never judged, and a cut that
// fell on the later version alone read as NO.
test('the runner hands back all of a large result, not what fitted in the pipe before it exited', async () => {
  const big = 'x'.repeat(4000); const cases = Array.from({ length: 200 }, (_, i) => [big + i]);
  for (let round = 0; round < 5; round++) {
    const r = await runCode({ code: 'export function f(a) { return a + a; }', exportName: 'f', cases });
    assert.equal(r.error, undefined); assert.equal(r.outputs.length, 200); assert.ok(r.outputs[199].endsWith('199"]'));
  }
});

test('the judge answers yes or no per word and nothing else: no case, no count, no id', async () => {
  const opts = { seed: 'held-elsewhere', run: runCode, n: 300 };
  const same = await verify({ round: 1, words: [word(SHIP.replace('return 1500', 'return 1000 + 500'))] }, opts);
  assert.deepEqual(same, { ok: true, words: [{ name: 'shippingCost', verdict: 'yes' }] });
  const changed = await verify({ round: 1, words: [word(SUBTLE)] }, opts);
  assert.deepEqual(changed, { ok: false, words: [{ name: 'shippingCost', verdict: 'no' }] });
  assert.deepEqual((await verify({ round: 1, words: [word(SHIP, null)] }, opts)).words[0].verdict, 'new');
  assert.equal((await verify({ round: 1, words: [word('export const shippingCost = 3;')] }, opts)).words[0].verdict, 'no', 'a head that does not load does not behave as it did');
  assert.equal((await verify({ round: 1, words: [word(SHIP, 'broken (')] }, opts)).words[0].verdict, 'refused');
  assert.equal((await verify({ round: 1, words: [word('export function shippingCost() { return Math.random(); }', 'export function shippingCost() { return Math.random(); }')] }, opts)).words[0].verdict, 'refused', 'nothing stable to compare');
  assert.match((await verify({ words: [] }, opts)).error, /between 1 and/);
});

test('the judge runs a word together with the files it brings, each text sent once, and refuses a path that leads out', async () => {
  const dep = 'export function twice(n) { return n * 2; }\n', dep2 = 'export function twice(n) { return n + n + (n > 900 ? 1 : 0); }\n';
  const word = "import { twice } from '../lib/twice.mjs';\nexport function f(n) { return twice(n) + 1; }\n"; const recorded = Array.from({ length: 60 }, (_, i) => [i * 37]);
  const w = (over: object) => ({ name: 'f', exportName: 'f', ext: 'mjs', recorded, base: word, head: word, basePath: 'src/f.mjs', headPath: 'src/f.mjs', baseFiles: [['lib/twice.mjs', 'a']], headFiles: [['lib/twice.mjs', 'a']], ...over });
  const ask = async (word: object, blobs: object = { a: dep, b: dep2 }) => (await verify({ round: '1', blobs, words: [word] }, { seed: 's', run: runCode, n: 200 })).words[0].verdict;
  assert.equal(await ask(w({})), 'yes');
  assert.equal(await ask(w({ headFiles: [['lib/twice.mjs', 'b']] })), 'no', 'the word is the same text; the file it calls is not');
  assert.equal(await ask(w({ headPath: '../f.mjs' })), 'refused'); assert.equal(await ask(w({ headFiles: [['/etc/x', 'a']] })), 'refused'); assert.equal(await ask(w({ baseFiles: [['lib/../../x.mjs', 'a']] })), 'refused');
  assert.equal(await ask(w({ headFiles: [['lib/twice.mjs', 'constructor']] })), 'refused', 'a key that names no text sent');
  assert.equal(await ask(w({ headPath: undefined })), 'refused', 'files without a path'); assert.equal(await ask(w({ baseFiles: [], headFiles: [] })), 'refused', 'the earlier version cannot run without its file');
});

// Found on rederive's own requestWordOk (2026-11-24): its file had not changed, and under load the runner failed for its later
// version alone, which read as NO. A run that could not be made is no evidence about the word.
test('the judge never answers no because the runner failed: only a later version that itself broke is a change', async () => {
  const code = 'export function f(n) { return n + 1; }\n'; const recorded = Array.from({ length: 40 }, (_, i) => [i * 11]);
  const req = { round: '1', words: [{ name: 'f', exportName: 'f', ext: 'mjs', recorded, base: code, head: code + '// later\n' }] };
  const failing = (why: string) => (job: any) => (job.code.includes('// later') ? Promise.resolve({ error: why }) : runCode(job));
  for (const why of ['the runner failed', 'the runner could not be reached', 'it stopped before finishing', 'it could not be started']) assert.equal((await verify(req, { seed: 's', run: failing(why), n: 50 })).words[0].verdict, 'refused', why);
  for (const why of ['it does not load, or does not export the function', 'it did not finish in time']) assert.equal((await verify(req, { seed: 's', run: failing(why), n: 50 })).words[0].verdict, 'no', why);
  assert.equal((await verify(req, { seed: 's', run: runCode, n: 50 })).words[0].verdict, 'yes');
});

test('the door: a token is required, and the answer over HTTP is the same yes or no', async () => {
  const env = { seed: 's', token: 'let-me-in', run: runCode, n: 100 };
  assert.equal((await handle({ method: 'POST', authorization: 'Bearer wrong', body: '{}' }, env)).status, 401);
  assert.equal((await handle({ method: 'POST', authorization: undefined, body: '{}' }, env)).status, 401);
  assert.equal((await handle({ method: 'GET', authorization: 'Bearer let-me-in', body: '' }, env)).status, 405);
  assert.equal((await handle({ method: 'POST', authorization: 'Bearer let-me-in', body: 'not json' }, env)).status, 400);
  const ok = await handle({ method: 'POST', authorization: 'Bearer let-me-in', body: JSON.stringify({ round: 2, words: [word(SHIP)] }) }, env);
  assert.equal(ok.status, 200); assert.deepEqual(ok.body, { ok: true, words: [{ name: 'shippingCost', verdict: 'yes' }] });
});

test('rdv replay --remote: sends each word, with the files it needs, prints yes or NO, and shows no case', async () => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), 'rdv-remote-'))); mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'src/shippingCost.mjs'), SHIP); writeFileSync(join(dir, 'src/total.mjs'), `import { shippingCost } from './shippingCost.mjs';\nexport function total(cents, country) { return cents + shippingCost(cents, country); }\n`);
  writeFileSync(join(dir, 'in.json'), JSON.stringify(MANY));
  const rdv = (args: string[], env: Record<string, string> = {}) => { const r = spawnSync(process.execPath, [...process.execArgv, RDV, ...args, '--root', dir], { cwd: dir, encoding: 'utf8', timeout: 120_000, env: { ...process.env, REDERIVE_HOME: join(dir, 'no-home'), ...env } }); return { code: r.status, out: r.stdout, all: r.stdout + r.stderr }; };
  assert.equal(rdv(['lock', 'src/shippingCost.mjs', 'shippingCost', '--inputs', 'in.json']).code, 0); assert.equal(rdv(['lock', 'src/total.mjs', 'total', '--inputs', 'in.json']).code, 0);
  const git = (...a: string[]) => spawnSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { encoding: 'utf8' }); git('init', '-q'); git('add', '-A'); assert.equal(git('commit', '-qm', 'base').status, 0);
  const server = spawn(process.execPath, [join(HERE, '..', 'infra', 'verifier', 'local.mjs')], { env: { ...process.env, RDV_REPLAY_SEED: 'only-the-verifier-has-this', RDV_VERIFIER_TOKEN: 'tok', RDV_CASES: '300' }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    const url: string = await new Promise((resolve, reject) => { server.stdout.on('data', (d) => { const m = String(d).match(/listening (\S+)/); if (m) resolve(m[1]); }); server.on('exit', () => reject(new Error('the local verifier did not start'))); });
    const yes = rdv(['replay', 'HEAD', '--remote', url], { RDV_VERIFIER_TOKEN: 'tok' }); assert.equal(yes.code, 0, yes.all);
    assert.match(yes.out, /Held-out audit by 127\.0\.0\.1:\d+/); assert.match(yes.out, /yes {9}shippingCost {2}behaves as it did/); assert.match(yes.out, /yes {9}total {9}behaves as it did/, 'a word that imports another file is sent together with it');
    writeFileSync(join(dir, 'src/shippingCost.mjs'), SUBTLE); assert.equal(rdv(['status']).code, 0, 'the recorded answers do not notice');
    const no = rdv(['replay', 'HEAD', '--remote', url], { RDV_VERIFIER_TOKEN: 'tok' }); assert.equal(no.code, 1, no.all);
    assert.match(no.out, /NO {10}shippingCost {2}does not behave as it did/); assert.match(no.out, /NO {10}total {9}does not behave as it did/, 'and a word that calls the changed one behaves differently too'); assert.doesNotMatch(no.out, /5000|\d+ of \d+|before|\[[0-9a-f]{8}/, 'no case, count or id');
    assert.equal(rdv(['replay', 'HEAD', '--remote', url], { RDV_VERIFIER_TOKEN: 'wrong' }).code, 1);
    assert.equal(rdv(['replay', 'HEAD', '--remote', url], { RDV_VERIFIER_TOKEN: '' }).code, 2);
    // set up once: after it, a bare `rdv replay` asks the verifier, the session is told about it, and the end of a turn checks by itself
    const home = join(dir, 'home'); mkdirSync(home); writeFileSync(join(home, 'verifier-token'), 'tok\n'); const H = { REDERIVE_HOME: home, RDV_VERIFIER_TOKEN: '' };
    const setup = rdv(['setup', '--verifier', url], H); assert.equal(setup.code, 0, setup.all); assert.match(setup.out, /Held-out verifier: http:\/\/127\.0\.0\.1/); assert.match(setup.out, /token read from .*verifier-token/);
    assert.equal(rdv(['setup', '--verifier', 'not a url'], H).code, 2);
    writeFileSync(join(dir, '.rederive/config.json'), '{ "mode": "vibe" }\n');
    const start = spawnSync(process.execPath, [...process.execArgv, RDV, 'lock-hook'], { cwd: dir, encoding: 'utf8', input: JSON.stringify({ hook_event_name: 'SessionStart', cwd: dir }), env: { ...process.env, ...H } });
    assert.match(start.stdout, /A held-out verifier is set up for this machine\. Before you report a change that was meant to keep what a word does[^\n]*run: rdv replay/); assert.match(start.stdout, /Do not look for the cases/);
    const bareReplay = rdv(['replay'], H); assert.equal(bareReplay.code, 1, bareReplay.all); assert.match(bareReplay.out, /Held-out audit by 127\.0\.0\.1:\d+: HEAD against/); assert.match(bareReplay.out, /NO {10}shippingCost/);
    assert.match(rdv(['replay', 'shippingCost'], H).out, /NO {10}shippingCost/, 'a held name in place of a commit means the last commit');
    assert.match(rdv(['replay', '--local'], H).out, /Differential audit: HEAD/, '--local keeps it on this machine');
    assert.match(rdv(['status'], H).out, /Held-out verifier: 127\.0\.0\.1:\d+ {3}\(rdv replay asks it\)/);
    const stop = () => spawnSync(process.execPath, [...process.execArgv, RDV, 'lock-hook'], { cwd: dir, encoding: 'utf8', input: JSON.stringify({ hook_event_name: 'Stop', cwd: dir }), env: { ...process.env, ...H } });
    stop();   // the first end of turn takes the glue that is already here as the starting point; it may also run the check
    writeFileSync(join(dir, 'src/shippingCost.mjs'), SUBTLE + '// touched\n');
    const caught = stop(); assert.equal(caught.status, 2, caught.stdout + caught.stderr); assert.match(caught.stderr, /NO {10}shippingCost {2}does not behave as it did/); assert.match(caught.stderr, /This check ran by itself because a held word changed since the last commit while the recorded answers did not/);
    assert.equal(stop().status, 0, 'said once for each version of the file');
    writeFileSync(join(dir, 'src/shippingCost.mjs'), SHIP + '// tidied\n'); assert.equal(stop().status, 0, 'a change that keeps behaviour passes quietly');
    // what an agent does in answer to a notice is a new version, and it is checked too, even though the turn was already stopped once
    const again = (active: boolean) => spawnSync(process.execPath, [...process.execArgv, RDV, 'lock-hook'], { cwd: dir, encoding: 'utf8', input: JSON.stringify({ hook_event_name: 'Stop', cwd: dir, stop_hook_active: active }), env: { ...process.env, ...H } });
    git('add', '-A'); assert.equal(git('commit', '-qm', 'tidied').status, 0);   // a commit starts the count again
    writeFileSync(join(dir, 'src/shippingCost.mjs'), SUBTLE + '// answered a notice\n');
    const second = again(true); assert.equal(second.status, 2, second.stderr); assert.match(second.stderr, /NO {10}shippingCost/); assert.match(second.stderr, /checked at most 3 times between commits/);
    // …and a yes-or-no cannot be searched against: after three checks a word is not asked about again until the next commit
    writeFileSync(join(dir, 'src/shippingCost.mjs'), SUBTLE + '// a second try\n'); assert.equal(again(false).status, 2);
    writeFileSync(join(dir, 'src/shippingCost.mjs'), SUBTLE + '// a third try\n'); assert.equal(again(false).status, 2);
    writeFileSync(join(dir, 'src/shippingCost.mjs'), SUBTLE + '// a fourth try\n');
    const spent = again(false); assert.equal(spent.status, 2, spent.stderr); assert.match(spent.stderr, /HELD-OUT CHECK USED UP {2}shippingCost: changed again after being checked 3 times since the last commit/); assert.doesNotMatch(spent.stderr, /Held-out audit by/);
    assert.equal(again(false).status, 0, 'said once');
    // a word the recorded answers already caught is not sent: the STOP has said it, and a check would be spent to learn nothing
    git('add', '-A'); git('commit', '-qm', 'again'); writeFileSync(join(dir, 'src/shippingCost.mjs'), SHIP.replace('return 1500', 'return 1600'));
    const stopped = again(false); assert.equal(stopped.status, 2); assert.match(stopped.stderr, /STOP {2}shippingCost/); assert.doesNotMatch(stopped.stderr, /Held-out audit/);
    const after = again(true); assert.equal(after.status, 0, after.stderr);
    assert.equal(rdv(['setup', '--verifier', 'off'], H).code, 0); assert.doesNotMatch(rdv(['status'], H).out, /Held-out verifier/);
  } finally { server.kill(); }
});
