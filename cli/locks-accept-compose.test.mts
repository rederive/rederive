// Tests for `rdv lock` and its companions (cli/locks/locks.mjs): record, check, relock, the refusals, the frozen clock,
// the date seam, in-place changes, inputs traced from a locked parent, strength, and the Claude Code hook.
// Each test drives the real CLI in a throwaway project, because the commands load the person's code, register module
// hooks and exit with a status: the behavior under test is the process, not a function.
// Run: npx tsx --test cli/locks.test.mts
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, mkdirSync, existsSync, readdirSync, utimesSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, spawn } from 'node:child_process';
import { RDV, project, NO_HOME, rdv, inputs, openPage, bare, MANY, GOOD_A, GOOD_B, WRONG, staged, pendingWord, auditClean, RULES } from './locks.test.helpers.mts';
test('an adversarial pass and a clean audit make a pending word a CANDIDATE; a person\'s declaration makes it ACCEPTED and locks the rules', async () => {
  const { dir, emit } = pendingWord(); emit(1, GOOD_A); emit(2, GOOD_B); assert.equal(rdv(dir, ['build', 'shippingCost', '--grade']).code, 0);
  const st = rdv(dir, ['challenge', 'shippingCost']); assert.equal(st.code, 0, st.all); assert.match(st.out, /Adversarial pass 1 on shippingCost\. Start 2 adversaries/);
  const prompt = readFileSync(join(dir, '.rederive/units/shipping_cost/challenge/prompt-1.txt'), 'utf8'); assert.match(prompt, /You are an adversary/); assert.match(prompt, /^R1 An order of 5000 cents/m); assert.doesNotMatch(prompt, /gen\.mjs|function shippingCost/);
  const room = (i: number) => join(dir, `.rederive/units/shipping_cost/challenge/room-${i}`);
  writeFileSync(join(room(1), 'attack.json'), JSON.stringify([...Array.from({ length: 30 }, (_, i) => [4990 + i, i % 2 ? 'US' : 'us']), [5, null], ['x', 'US'], [1, 'US', 'extra']]));
  writeFileSync(join(room(1), 'questions.txt'), '1. Is "US" matched exactly, or in any casing?\n2. What happens to a negative amount?\n');
  writeFileSync(join(room(2), 'questions.txt'), '1. Are cents always whole numbers?\n');
  const g = rdv(dir, ['challenge', 'shippingCost', '--grade']); assert.equal(g.code, 0, g.all);
  assert.match(g.out, /2 adversaries, 32 distinct attack inputs, run on 2 builds\. 1 more were not values of the signature's types, which the contract does not cover, and were not run\./); assert.ok(existsSync(join(dir, '.rederive/units/shipping_cost/challenge/splits.json')));   // this word's signature is untyped, so only the call with an argument too many is outside it assert.match(g.out, /No attack input split the builds/);
  // the questions are the coding agent's to answer, and the word is not a candidate while one is open
  assert.match(g.out, /The adversaries asked 3 question\(s\); 3 are new points\. They are yours to answer, from the contract, and shippingCost is not a candidate until none is open/);
  assert.match(g.out, /^PENDING {2}shippingCost/m); assert.match(g.out, /It has survived 1 adversarial pass\(es\), and 3 point\(s\) raised along the way are not answered/);
  const early2 = rdv(dir, ['accept', 'shippingCost', '--by', 'Lane']); assert.equal(early2.code, 1); assert.match(early2.all, /it stands as PENDING/);
  const q = rdv(dir, ['questions', 'shippingCost']); assert.equal(q.code, 1); assert.match(q.out, /3 point\(s\) were raised by builders and adversaries: 0 settled by the contract, 0 put to the person, 3 open/); assert.match(q.out, / {2}1\. \(adversary, pass 1\) Is "US" matched exactly, or in any casing\?/); assert.match(q.out, /"by" names the line of the contract that answers it/);
  const answers = (rows: unknown[]) => { writeFileSync(join(dir, 'answers.json'), JSON.stringify(rows)); return rdv(dir, ['settle', 'shippingCost', '--answers', 'answers.json']); };
  const bad = answers([{ q: 1, by: 'R9', answer: 'the ninth rule says so, honestly' }, { q: 2, by: 'because', answer: 'it seemed right to me at the time' }, { q: 3, by: 'R1', answer: 'yes' }, { q: 44, by: 'R1', answer: 'there is no such point at all' }]);
  assert.equal(bad.code, 1); assert.match(bad.all, /Nothing was recorded\. 4 answer\(s\) cannot stand/); assert.match(bad.all, /point 1: the contract has no R9 line/); assert.match(bad.all, /point 2: "by" names the line of the contract/); assert.match(bad.all, /point 3: say in one sentence how R1 settles it/); assert.match(bad.all, /point 44: there is no point with that number/);
  const part = answers([{ q: 1, by: 'R2', answer: 'R2 says the country is exactly "US", so any other casing pays the other rate.' }]); assert.equal(part.code, 0, part.all); assert.match(part.out, /1 settled by the contract, 0 put to the person, 2 open/); assert.match(rdv(dir, ['show', 'shippingCost']).out, /^PENDING/m);
  const rest = answers([{ q: 2, by: 'person', answer: 'Should an order with a negative amount be refused, or charged like any small order as it is now?' }, { q: 3, by: 'R1', answer: 'R1 compares the amount with 5000 and does not need it to be whole.' }]); assert.equal(rest.code, 0, rest.all);
  assert.match(rest.out, /2 settled by the contract, 1 put to the person \(1 not yet answered\), 0 open/); assert.match(rest.out, /For the person to decide \(1\)[^\n]*\n {2}2\. Should an order with a negative amount be refused/); assert.match(rest.out, /^PENDING {2}shippingCost/m);
  // surviving attack is half of it: the code must also have been read back against its contract, as it is now
  assert.match(rest.out, /It has survived 1 adversarial pass\(es\)\. Its code as it is now has not been read back against its contract and found to say the same: rdv audit shippingCost/);
  const notYet = rdv(dir, ['accept', 'shippingCost', '--by', 'Lane']); assert.equal(notYet.code, 1); assert.match(notYet.all, /readers of its code as it is now have found nothing its contract does not say \(rdv audit shippingCost\)/);
  auditClean(dir); const cand = rdv(dir, ['show', 'shippingCost']); assert.match(cand.out, /^CANDIDATE {2}shippingCost/m); assert.match(cand.out, /It has survived 1 adversarial pass\(es\), and readers of its code found nothing its contract does not say\. It now waits for a person/); assert.match(cand.out, /Audits: 1 \(1 clean\)\. Last, \d{4}-\d\d-\d\d: 1 reader\(s\) of the code, 0 difference\(s\) from the contract claimed, 0 run, 0 stood\./);
  // the person is asked only what is theirs to decide, and is not asked to wade through the rest
  const mine = rdv(dir, ['accept', 'shippingCost', '--by', 'Lane']); assert.equal(mine.code, 1); assert.match(mine.all, /shippingCost has 1 question\(s\) that are yours to decide before you declare it:\n {2}2\. Should an order with a negative amount be refused/); assert.match(mine.all, /--as-is/);
  // THE REVIEW PAGE: one file, nothing chosen for the person, copy only when every word has a choice and every refusal a reason;
  // what they paste back is checked against the word as it stands, and is the declaration
  { const made = rdv(dir, ['accept', '--page']); assert.equal(made.code, 0, made.all); assert.match(made.out, /1 word\(s\) for a person to rule on/); assert.match(made.out, /Never write or change a rulings text yourself/);
    const html = readFileSync(join(dir, '.rederive/review/accept.html'), 'utf8'); assert.doesNotMatch(html, /<script[^>]+src=|<link|https?:\/\//, 'the page loads nothing from anywhere');
    const page = openPage(html); assert.equal(page.checked().length, 0, 'nothing is chosen for the person'); assert.equal(page.byId('copy').disabled, true);
    assert.match(page.text(), /Yours to decide, and not yet decided: Should an order with a negative amount be refused/);
    page.pick(0, 'no'); page.byId('who').set('Lane'); assert.equal(page.byId('copy').disabled, true, 'a refusal needs a reason'); assert.match(page.byId('hint').textContent, /1 refusal\(s\) have no reason/);
    page.why(0).set('  a negative amount   should be refused '); assert.equal(page.byId('copy').disabled, false);
    const no = page.byId('out').value; assert.match(no, /^rdv accept rulings by: Lane\nNOT ACCEPTED shippingCost @[0-9a-f]{10}: a negative amount should be refused$/);
    writeFileSync(join(dir, 'pasted.txt'), no); const refusedIt = rdv(dir, ['accept', '--rulings', 'pasted.txt']); assert.equal(refusedIt.code, 0, refusedIt.all);
    assert.match(refusedIt.out, /NOT accepted \(1\)\. These are the person's words[^\n]*\n {2}shippingCost: a negative amount should be refused/); assert.match(rdv(dir, ['show', 'shippingCost']).out, /^CANDIDATE {2}shippingCost/m);
    page.pick(0, 'yes'); const yes = page.byId('out').value; assert.match(yes, /^rdv accept rulings by: Lane\nACCEPTED shippingCost @[0-9a-f]{10}$/);
    // a ruling on a word that is not what the page showed, a text with no name, and a mended text are all refused, and nothing is recorded
    writeFileSync(join(dir, 'pasted.txt'), yes.replace(/@[0-9a-f]{10}/, '@0000000000')); const stale = rdv(dir, ['accept', '--rulings', 'pasted.txt']); assert.equal(stale.code, 1); assert.match(stale.all, /Nothing was recorded[\s\S]*shippingCost has changed since the page was built/);
    writeFileSync(join(dir, 'pasted.txt'), yes.replace('by: Lane', 'by: ')); assert.equal(rdv(dir, ['accept', '--rulings', 'pasted.txt']).code, 1); assert.match(rdv(dir, ['show', 'shippingCost']).out, /^CANDIDATE {2}shippingCost/m);
    writeFileSync(join(dir, 'pasted.txt'), yes); const ok = rdv(dir, ['accept', '--rulings', 'pasted.txt']); assert.equal(ok.code, 0, ok.all); assert.match(ok.out, /Rulings by Lane, kept as given in \.rederive\/review\/rulings-\d{4}-\d\d-\d\d(-\d+)?\.txt/); assert.match(ok.out, /Declared working as expected, and their rules locked \(1\): shippingCost/);
    const shown = rdv(dir, ['show', 'shippingCost']); assert.match(shown.out, /^ACCEPTED {2}shippingCost/m); assert.match(shown.out, /Declared working as expected by Lane on \d{4}-\d\d-\d\d \(it stood as candidate\): "ACCEPTED shippingCost @[0-9a-f]{10}"/);
    const again = rdv(dir, ['accept', '--rulings', 'pasted.txt']).out; assert.match(again, /Already declared \(1\): shippingCost/); assert.match(again, /kept as given in \.rederive\/review\/rulings-\d{4}-\d\d-\d\d-\d+\.txt/, 'a later text the same day is kept beside the earlier ones, never over them');
    assert.equal(rdv(dir, ['accept', '--page']).code, 1, 'nothing is left to put to a person');
    assert.equal(rdv(dir, ['accept', 'shippingCost', '--reopen', '--by', 'Lane', '--reason', 'the test goes on to declare it by hand']).code, 0); }
  // SERVED AND WAITED ON: rdv serves the page on this machine alone and waits; the page sends its rulings straight back, with a token
  // only the page was given. A post without the token, or from another site's page, is turned away; a stale one records nothing and
  // the wait goes on; the one that stands is recorded as a pasted text would be, and the wait ends.
  { const p = spawn(process.execPath, [...process.execArgv, RDV, 'accept', '--page', '--wait', '--no-open', '--root', dir], { cwd: dir, env: { ...process.env, REDERIVE_HOME: NO_HOME } }); let said = ''; p.stdout.on('data', (d) => { said += d; }); p.stderr.on('data', (d) => { said += d; });
    const ended = new Promise<number | null>((ok) => p.on('exit', ok));
    try { const url = await new Promise<string>((ok, no) => { const t = setInterval(() => { const m = said.match(/http:\/\/127\.0\.0\.1:\d+\//); if (m) { clearInterval(t); ok(m[0]); } }, 50); setTimeout(() => { clearInterval(t); no(new Error('rdv never said where the page is: ' + said)); }, 60_000); });
      const html = await (await fetch(url)).text(); const data = JSON.parse(html.match(/<script id="review-data" type="application\/json">([\s\S]*?)<\/script>/)![1]); assert.match(html, /id="send"/); assert.equal(data.submit.token.length, 48);
      const post = async (body: unknown, headers: Record<string, string> = {}) => { const r = await fetch(url + 'rulings', { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) }); return { status: r.status, body: await r.json() as any }; };
      const line = `rdv accept rulings by: Lane\nNOT ACCEPTED shippingCost @${data.words[0].stamp}: said from the page`;
      assert.equal((await post({ text: line })).status, 403, 'no token'); assert.equal((await post({ token: 'x'.repeat(48), text: line })).status, 403); assert.equal((await post({ token: data.submit.token, text: line }, { origin: 'http://elsewhere.example' })).status, 403, 'another site may not post here');
      const stale = await post({ token: data.submit.token, text: line.replace(/@[0-9a-f]{10}/, '@0000000000') }); assert.equal(stale.body.ok, false); assert.match(stale.body.refused[0], /has changed since the page was built/);
      const ok = await post({ token: data.submit.token, text: line }); assert.equal(ok.body.ok, true); assert.match(ok.body.summary, /NOT accepted \(1\)[^\n]*\n {2}shippingCost: said from the page/);
      assert.equal(await ended, 0); assert.match(said, /Waiting for them to press "Record my rulings"/); assert.match(said, /shippingCost: said from the page/);
    } finally { p.kill(); } }
  assert.equal(answers([{ q: 2, by: 'person', decided: 'charge it like any small order' }]).code, 0);
  const acc = rdv(dir, ['accept', 'shippingCost', '--by', 'Lane', '--note', 'matches how we charge today']); assert.equal(acc.code, 0, acc.all);
  assert.match(acc.out, /^ACCEPTED {2}shippingCost/m); assert.match(acc.out, /Declared working as expected by Lane on \d{4}-\d\d-\d\d \(it stood as candidate\): "matches how we charge today"\. The rules are locked/); assert.match(acc.out, /3 point\(s\) were raised by builders and adversaries: 2 settled by the contract, 1 put to the person, 0 open/);
  assert.match(rdv(dir, ['questions', 'shippingCost', '--all']).out, /decided by the person: charge it like any small order/);
  assert.match(readFileSync(join(dir, '.rederive/units/shipping_cost/sir/shipping_cost.sir'), 'utf8'), /^NOTE declared working as expected by Lane on/m);
  const locked = rdv(dir, ['build', 'shippingCost', '--rules', 'rules.txt', '--into', 'src/shippingCost.mjs', '--loose']); assert.equal(locked.code, 1); assert.match(locked.all, /The rules for shippingCost are locked: Lane declared it working as expected/);
  assert.equal(rdv(dir, ['accept', 'shippingCost', '--reopen', '--by', 'Lane', '--reason', 'adding a Canada rate']).code, 0);
  assert.match(bare(dir).out, /ok {4}shippingCost\s+candidate/);
});
test('a draft: code written once to written rules is held and says NOT VERIFIED; rdv build hardens it where it stands', () => {
  const draftSrc = GOOD_A.replace(/\n$/, '\nexport const unrelated = 1;\n');
  const dir = project({ 'src/shippingCost.mjs': draftSrc, 'rules.txt': RULES });
  const d = rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', MANY)]); assert.equal(d.code, 0, d.all);
  assert.match(d.out, /^DRAFT {2}shippingCost {3}src\/shippingCost\.mjs/m); assert.match(d.out, /Written once, to 2 written rule\(s\)\. NOT VERIFIED/); assert.match(d.out, /To harden it: rdv build shippingCost/); assert.match(d.out, /Rules \(written; no build has been tested against them yet\):\n {4}Rule 1: An order of 5000 cents/);
  const st = rdv(dir, ['status', '--require', 'candidate']); assert.equal(st.code, 1); assert.match(st.out, /Built to written rules, not hardened yet:\s+1 draft/); assert.match(st.out, /ok {4}shippingCost\s+draft/);
  const b = rdv(dir, ['build', 'shippingCost', '--n', '2', '--loose']); assert.equal(b.code, 0, b.all); assert.match(b.out, /Start 2 independent builders/);
  const prompt = readFileSync(join(dir, '.rederive/units/shipping_cost/build/prompt-1.txt'), 'utf8'); assert.match(prompt, /^R1 An order of 5000 cents/m); assert.doesNotMatch(prompt, /if \(cents >= 5000\)/);
  const room = (i: number) => join(dir, `.rederive/units/shipping_cost/build/room-${i}/emit.mjs`);
  writeFileSync(room(1), GOOD_B); writeFileSync(room(2), WRONG);
  const miss = rdv(dir, ['build', 'shippingCost', '--grade']); assert.equal(miss.code, 1); assert.match(miss.out, /NOT VERIFIED\. 1 of 2 builds matched/);
  assert.match(bare(dir).out, /ok {4}shippingCost\s+draft/, 'a failed hardening leaves it a draft');
  writeFileSync(room(2), GOOD_B.replace('cents >= 5000', '!(cents < 5000)'));
  const g = rdv(dir, ['build', 'shippingCost', '--grade']); assert.equal(g.code, 0, g.all);
  assert.match(g.out, /2 independent builds agree with src\/shippingCost\.mjs on every answer\. It stays as it is\./); assert.match(g.out, /^PENDING {2}shippingCost/m); assert.match(g.out, /stays in place/); assert.match(g.out, /Rules \(tested\):/);
  assert.equal(readFileSync(join(dir, 'src/shippingCost.mjs'), 'utf8'), draftSrc, 'the draft file is not replaced');
  assert.equal(rdv(dir, ['challenge', 'shippingCost']).code, 0);
});

test('a rules file is one rule per line; an indented line continues the rule above; the first says what a draft is for', () => {
  const lines = 'R1: shippingCost takes an order amount in cents and a country and answers the shipping cost in cents. It never fails.\nAn order of 5000 cents or more ships free:\n  the answer is 0.\n\nOtherwise the answer is 500 when the country is exactly "US".\n- Every other country costs 1500, as in the 1#2 case.\n';
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.txt': lines });
  const d = rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', MANY)]); assert.equal(d.code, 0, d.all);
  assert.match(d.out, /Written once, to 4 written rule\(s\)/); assert.match(d.out, /Rule 2: An order of 5000 cents or more ships free: the answer is 0\./); assert.match(d.out, /Rule 4: Every other country costs 1500, as in the 1#2 case\./, 'a # inside a word is left alone');
  assert.match(d.out, /What it is for \(a note, not tested\): shippingCost takes an order amount in cents and a country and answers the shipping cost in cents\.\n/);
});
test('a word made of other words is built by a composer: handed the words, refused if it decides or imports', () => {
  const src = 'export function band(n) { return n > 100 ? 3 : n > 10 ? 2 : n > 0 ? 1 : 0; }\nexport function label(b) { return b === 3 ? "gold" : b === 2 ? "silver" : b === 1 ? "bronze" : "none"; }\nexport function medal(n) { return label(band(n)); }\n';
  const dir = project({ 'src/medal.mjs': src, 'medal.sir': 'SIG medal(n: i64) -> text\nENVELOPE n is any whole number.\nDEPENDS-ON band, label\nDESCRIPTION The medal for a score.\nBEHAVIOR\nR1 The answer is label of the band of n.\n' });
  const many = Array.from({ length: 60 }, (_, i) => [i * 5 - 20]); const bands = [[0], [1], [2], [3], [4], [-1], [7], [8], [9], [10], [11], [12], [13], [14], [15], [16], [17], [18], [19], [20]];
  assert.equal(rdv(dir, ['lock', 'src/medal.mjs', 'band', '--inputs', inputs(dir, 'b.json', many)]).code, 0); assert.equal(rdv(dir, ['lock', 'src/medal.mjs', 'label', '--inputs', inputs(dir, 'l.json', bands)]).code, 0);
  const l = rdv(dir, ['lock', 'src/medal.mjs', 'medal', '--rules', 'medal.sir', '--inputs', inputs(dir, 'm.json', many)]); assert.equal(l.code, 0, l.all);
  // a composed word stands no higher than what it calls: words that are only locked are debt on it
  assert.match(rdv(dir, ['show', 'medal']).out, /it is composed from band, which is LOCKED\. A composed word stands no higher than what it calls/);
  const st = rdv(dir, ['build', 'medal', '--loose']); assert.equal(st.code, 0, st.all); assert.match(st.out, /This is a COMPOSITION of band, label: each builder is handed those words to call and may decide at most once/);
  const room = (i: number) => join(dir, '.rederive/units/medal/build', `room-${i}`); const briefText = readFileSync(join(room(1), 'BRIEF.md'), 'utf8');
  assert.match(briefText, /You are a COMPOSER/); assert.match(briefText, /import \{ band, label \} from '\.\/words\.mjs'/); assert.match(briefText, /band\(n: json\)/, 'the words are shown by signature'); assert.doesNotMatch(briefText, /n > 100/, 'and never by their code');
  assert.match(readFileSync(join(room(1), 'words.mjs'), 'utf8'), /^export \{ band \} from "file:.*src\/medal\.mjs";\nexport \{ label \} from /);
  writeFileSync(join(room(1), 'emit.mjs'), "import { band, label } from './words.mjs';\nexport function medal(n) { return label(band(n)); }\n");
  writeFileSync(join(room(2), 'emit.mjs'), "import { band, label } from './words.mjs';\nexport function medal(n) { const b = band(n); return label(b); }\n");
  writeFileSync(join(room(3), 'emit.mjs'), 'export function medal(n) { return n > 100 ? "gold" : n > 10 ? "silver" : n > 0 ? "bronze" : "none"; }\n');
  const g = rdv(dir, ['build', 'medal', '--grade']); assert.match(g.out, /builder 3: is not a composition and was not run: it decides 3 times: a composition calls words and decides at most once\. What it decides belongs in a word of its own/);
  assert.match(g.out, /Built 3 times independently[^\n]*2 of 3 matched all 19 held-back answers/, 'a composer that was refused still counts as one that tried');
  // and one that reaches past the words it was handed is refused before it runs
  assert.equal(rdv(dir, ['build', 'medal', '--loose']).code, 0); for (const i of [1, 2]) writeFileSync(join(room(i), 'emit.mjs'), "import { band, label } from './words.mjs';\nexport function medal(n) { return label(band(n)); }\n");
  writeFileSync(join(room(3), 'emit.mjs'), "import { band, label } from './words.mjs';\nimport { readFileSync } from 'node:fs';\nexport function medal(n) { return label(band(n)); }\n");
  assert.match(rdv(dir, ['build', 'medal', '--grade']).out, /builder 3: is not a composition and was not run: it imports node:fs: a composition imports the words it was handed and nothing else/);
  // a point about what a word does is that word's to answer; the description is a note and settles nothing here
  { const b3 = rdv(dir, ['build', 'medal', '--loose']); assert.equal(b3.code, 0, b3.all); } for (const i of [1, 2, 3]) writeFileSync(join(room(i), 'emit.mjs'), "import { band, label } from './words.mjs';\nexport function medal(n) { return label(band(n)); }\n");
  writeFileSync(join(room(1), 'questions.txt'), 'Is a score of exactly 100 gold or silver?\n'); rdv(dir, ['build', 'medal', '--grade']);
  const qn = Number(rdv(dir, ['questions', 'medal']).out.match(/^\s+(\d+)\. \(builder/m)?.[1]); assert.ok(qn > 0);
  const stg = rdv(dir, ['settle', 'medal', '--stage']); assert.equal(stg.code, 0, stg.all); const sb = readFileSync(join(dir, '.rederive/units/medal/settle/BRIEF.md'), 'utf8');
  assert.match(sb, /This contract is a COMPOSITION of band and label/); assert.match(sb, /"DEPENDS-ON band", "DEPENDS-ON label"/); assert.match(sb, /never DESCRIPTION/); assert.match(readFileSync(join(dir, '.rederive/units/medal/settle/questions.txt'), 'utf8'), /exactly 100 gold or silver/);
  const no = rdv(dir, ['settle', 'medal', '--answers', inputs(dir, 'a1.json', [{ q: qn, by: 'DESCRIPTION', answer: 'The description says it is the medal for a score.' }])]); assert.equal(no.code, 1); assert.match(no.all, /a composition's DESCRIPTION is a note and settles nothing/);
  const yes = rdv(dir, ['settle', 'medal', '--answers', inputs(dir, 'a2.json', [{ q: qn, by: 'DEPENDS-ON band', answer: 'Which band a score of 100 falls in is for band to say.' }])]); assert.equal(yes.code, 0, yes.all);
  // THE DIAL. How much a composition may decide is the project's setting; a build can be staged at another, and what does not fit shows
  const two = "import { band, label } from './words.mjs';\nexport function medal(n) { const b = band(n); return b > 5 ? 'x' : b < -5 ? 'y' : label(b); }\n";
  { const b4 = rdv(dir, ['build', 'medal', '--loose', '--decisions', '2']); assert.equal(b4.code, 0, b4.all); assert.match(b4.out, /may decide at most 2 times \(this build's setting; the project's is 1\)/); assert.match(readFileSync(join(room(1), 'BRIEF.md'), 'utf8'), /Your file may decide at most 2 times/);
    for (const i of [1, 2, 3]) writeFileSync(join(room(i), 'emit.mjs'), two); assert.match(rdv(dir, ['build', 'medal', '--grade']).out, /3 of 3 matched all/, 'two decisions are let through at a setting of 2'); }
  { assert.equal(rdv(dir, ['build', 'medal', '--loose']).code, 0); for (const i of [1, 2, 3]) writeFileSync(join(room(i), 'emit.mjs'), two); assert.match(rdv(dir, ['build', 'medal', '--grade']).out, /builder 1: is not a composition and was not run: it decides 2 times: a composition calls words and decides at most once/, 'and refused at the project\'s setting of 1'); }
  writeFileSync(join(dir, '.rederive/config.json'), JSON.stringify({ composition: { decisions: 0 } })); assert.match(readFileSync(join(dir, 'src/medal.mjs'), 'utf8'), /return label\(band\(n\)\)/);
  assert.doesNotMatch(rdv(dir, ['show', 'medal']).out, /its code decides/, 'label(band(n)) decides nothing, so it fits the tightest setting');
  // WE BUILT WHAT WE SAID WE BUILT: code that gives the same answers without calling the words is not the composition
  writeFileSync(join(dir, 'src/medal.mjs'), src.replace('export function medal(n) { return label(band(n)); }', 'export function medal(n) { return label(n > 100 ? 3 : n > 10 ? 2 : n > 0 ? 1 : 0); }'));
  { const all = rdv(dir, ['locks']); assert.equal(all.code, 0, all.all); } const sh = rdv(dir, ['show', 'medal']).out;
  assert.match(sh, /its contract says it is made of band and label, and its code \(src\/medal\.mjs\) does not call band\. Either the code calls the word, or the contract does not name it/); assert.match(sh, /it is a composition and its code decides 3 times/);
});
test('a composition has no footprint of its own: what changes, a word changes, and the order of the calls is held by what is left behind', () => {
  const shop = 'export function canAfford(wallet, cost) { return cost >= 0 && wallet.coins >= cost; }\nexport function spend(wallet, cost) { wallet.coins -= cost; wallet.spent += cost; return wallet.coins; }\nexport function buy(wallet, cost) { if (!canAfford(wallet, cost)) return false; spend(wallet, cost); return true; }\nexport function refund(wallet, cost) { if (!canAfford(wallet, 0)) return false; wallet.coins += cost; return true; }\n';
  const W = 'record[coins: i64, spent: i64]'; const calls: unknown[] = []; for (const c of [0, 1, 5, 10, 100, -3]) for (const sp of [0, 7]) for (const cost of [0, 1, 5, 6, 10, 11, 100, -1, -5, 50]) calls.push([{ coins: c, spent: sp }, cost]);
  const rules = (sig: string, dep: string, body: string) => `SIG ${sig}\nENVELOPE wallet is a record of two whole numbers and cost is a whole number.\nDEPENDS-ON ${dep}\nDESCRIPTION A shop.\nBEHAVIOR\n${body}\n`;
  const dir = project({ 'src/shop.mjs': shop, 'a.sir': rules(`can_afford(wallet: ${W}, cost: i64) -> bool`, 'none', 'R1 True when cost is zero or more and coins are at least cost.'), 's.sir': rules(`spend(wallet: ${W}, cost: i64) -> i64`, 'none', 'R1 Coins go down by cost and spent goes up by cost; the answer is the coins after.'),
    'b.sir': rules(`buy(wallet: ${W}, cost: i64) -> bool`, 'canAfford, spend', 'R1 When canAfford is false the answer is false and spend is not called.\nR2 Otherwise spend is called and the answer is true.'), 'r.sir': rules(`refund(wallet: ${W}, cost: i64) -> bool`, 'canAfford', 'R1 When canAfford is false for a cost of zero the answer is false.\nR2 Otherwise coins go up by cost and the answer is true.') });
  for (const [w, f] of [['canAfford', 'a.sir'], ['spend', 's.sir'], ['buy', 'b.sir'], ['refund', 'r.sir']]) { const l = rdv(dir, ['lock', 'src/shop.mjs', w, '--rules', f, '--inputs', inputs(dir, 'in.json', calls)]); assert.equal(l.code, 0, l.all); }
  // the footprint was seen when the words were recorded, and a composer is told it
  assert.match(readFileSync(join(dir, '.rederive/units/spend/sir/spend.sir'), 'utf8'), /^STATE mutates wallet$/m); const st = rdv(dir, ['build', 'buy', '--loose']); assert.equal(st.code, 0, st.all);
  const room = (i: number) => join(dir, '.rederive/units/buy/build', `room-${i}`); const bf = readFileSync(join(room(1), 'BRIEF.md'), 'utf8'); assert.match(bf, /canAfford\([^\n]*\n {6}It changes nothing it is handed\./); assert.match(bf, /spend\([^\n]*\n {6}IT CHANGES its argument wallet/);
  const head = "import { canAfford, spend } from './words.mjs';\nexport function buy(wallet, cost) { ";
  writeFileSync(join(room(1), 'emit.mjs'), `${head}spend(wallet, cost); if (!canAfford(wallet, cost)) return false; return true; }\n`);                       // the words in the wrong order
  writeFileSync(join(room(2), 'emit.mjs'), `${head}if (!canAfford(wallet, cost)) return false; wallet.coins -= cost; wallet.spent += cost; return true; }\n`);   // the change made behind the word's back
  writeFileSync(join(room(3), 'emit.mjs'), `${head}return canAfford(wallet, cost); }\n`);                                                                      // the word that changes it never called
  const g = rdv(dir, ['build', 'buy', '--grade']).out;
  assert.match(g, /builder 1: visible \d+\/\d+, held back \d+\/\d+ {3}MISSES/, 'the wrong order is caught by what was left in the wallet'); assert.match(g, /builder 2: is not a composition and was not run: it changes wallet itself\. A composition has no footprint of its own/);
  assert.match(g, /builder 3: is not a composition and was not run: it does not call spend\. A composition calls every word its contract names/);
  // an adversary is pointed at the change, because that is where the order shows
  assert.equal(rdv(dir, ['build', 'buy', '--loose']).code, 0); for (const i of [1, 2, 3]) writeFileSync(join(room(i), 'emit.mjs'), `${head}if (!canAfford(wallet, cost)) return false; spend(wallet, cost); return true; }\n`);
  assert.match(rdv(dir, ['build', 'buy', '--grade']).out, /3 of 3 matched all/); assert.equal(rdv(dir, ['challenge', 'buy']).code, 0);
  assert.match(readFileSync(join(dir, '.rederive/units/buy/challenge/prompt-1.txt'), 'utf8'), /One of these words CHANGES what it is handed\. That is where the order of the calls shows/);
  // held code is held to the same: refund changes the wallet itself, and no word it names changes anything
  const rf = rdv(dir, ['show', 'refund']).out; assert.match(rf, /it is a composition and its code changes wallet itself\. A composition has no footprint of its own/);
  assert.match(rf, /it is recorded as changing its argument wallet, and none of the words it is made of \(canAfford\) changes anything/);
});
