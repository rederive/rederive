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
import { project, rdv, inputs, MANY, GOOD_A, GOOD_B, WRONG, staged, pendingWord, RULES } from './locks.test.helpers.mts';

test('an attack input on which the builds disagree fails the pass: the rules allow two behaviours, and the word stays pending', () => {
  const { dir, emit } = pendingWord(3); emit(1, GOOD_A); emit(2, GOOD_B); emit(3, WRONG); assert.equal(rdv(dir, ['build', 'shippingCost', '--grade']).code, 0);   // 2 of 3 matched; the third stays on disk
  rdv(dir, ['challenge', 'shippingCost', '--n', '1']);
  writeFileSync(join(dir, '.rederive/units/shipping_cost/challenge/room-1/attack.json'), JSON.stringify(Array.from({ length: 25 }, (_, i) => [4990 + i, 'us'])));
  const g = rdv(dir, ['challenge', 'shippingCost', '--grade']); assert.equal(g.code, 1);
  assert.match(g.out, /builds that followed the same rules give different answers\. The rules allow two behaviours here/); assert.match(g.out, /builder 3 gave/); assert.match(g.out, /^PENDING {2}shippingCost/m);
});

test('Dart is measured from its text: a file a tool wrote is left out, and what a Flutter file decides is marked as not holdable where it is', () => {
  const plain = `int fee(int cents, bool member) {\n  if (member && cents >= 10000) {\n    return cents * 15;\n  }\n  return 0;\n}\n`;
  const widget = `import 'package:flutter/material.dart';\n\nint columns(double width) {\n  if (width >= 900 || width <= 100) {\n    return 3;\n  }\n  return 1;\n}\n`;
  const made = `// GENERATED CODE - DO NOT MODIFY BY HAND\nint made(int a) {\n  if (a >= 2 && a <= 9) {\n    return 1;\n  }\n  return 0;\n}\n`;
  const dir = project({ 'lib/fee.dart': plain, 'lib/grid.dart': widget, 'lib/model.g.dart': made.replace('// GENERATED CODE - DO NOT MODIFY BY HAND\n', ''), 'lib/api.dart': made, '.rederive/config.json': '{ "mode": "vibe" }\n' });
  const g = rdv(dir, ['glue']); assert.equal(g.code, 0, g.all);
  assert.match(g.out, /lib\/fee\.dart:1 {2}fee$/m, 'a plain Dart function is listed, and not marked'); assert.match(g.out, /lib\/grid\.dart:3 {2}columns {3}\[needs Flutter\]$/m);
  assert.doesNotMatch(g.out, /made/, 'neither a file named as a tool\'s output nor one that says it was generated is measured');
  assert.match(g.out, /\[needs Flutter\]: \d+ of these \d+ decisions and calculations are in Dart files that import Flutter/);
  const noFlutter = project({ 'lib/fee.dart': plain, '.rederive/config.json': '{ "mode": "vibe" }\n' }); assert.doesNotMatch(rdv(noFlutter, ['glue']).out, /needs Flutter/, 'a project with no Flutter is told nothing about it');
});

test('points an adversarial pass raised are marked as an earlier build\'s when the passes are set aside, so the next pass 1 is not judged on them', () => {
  const { dir, emit } = pendingWord(3); emit(1, GOOD_A); emit(2, GOOD_B); emit(3, WRONG); assert.equal(rdv(dir, ['build', 'shippingCost', '--grade']).code, 0);
  rdv(dir, ['challenge', 'shippingCost', '--n', '1']);
  writeFileSync(join(dir, '.rederive/units/shipping_cost/challenge/room-1/attack.json'), JSON.stringify(Array.from({ length: 25 }, (_, i) => [4990 + i, 'us'])));
  assert.equal(rdv(dir, ['challenge', 'shippingCost', '--grade']).code, 1);
  const at = () => JSON.parse(readFileSync(join(dir, '.rederive/units/shipping_cost/lock.json'), 'utf8'));
  const before = at().points.filter((p: { from: string }) => p.from === 'adversary, pass 1').length; assert.ok(before > 0, 'the split is a point of pass 1');
  writeFileSync(join(dir, 'rules.txt'), RULES + '3. The country is compared as written: "us" is not "US".\n'); const l = rdv(dir, ['lock', 'shippingCost', '--rules', 'rules.txt']); assert.equal(l.code, 0, l.all);
  const after = at(); assert.equal(after.points.filter((p: { from: string }) => p.from === 'adversary, pass 1').length, 0, 'no point still carries the number the next pass will use');
  assert.equal(after.points.filter((p: { from: string }) => p.from === 'adversary, pass 1, of an earlier build').length, before, 'they are kept, and say where they came from');
});

test('rdv harden takes a word through in two waits: builders, adversaries and readers together, then the differ and the settler, then the grades', () => {
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.txt': RULES, '.rederive/config.json': '{ "mode": "vibe" }\n' }); const u = join(dir, '.rederive/units/shipping_cost');
  assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  const one = rdv(dir, ['harden', 'shippingCost', '--loose']); assert.equal(one.code, 0, one.all);
  assert.match(one.out, /start these 4 agents now, all at once/); assert.match(one.out, /builder 2: .*room-2\/BRIEF\.md/); assert.match(one.out, /adversary 1: .*prompt-1\.txt/); assert.match(one.out, /reader 1: .*reader-1\/BRIEF\.md/);
  assert.match(one.out, /Staffed with 2 builders, 1 adversary and 1 reader/, 'a word that decides little is staffed as small');
  const wait = rdv(dir, ['harden', 'shippingCost']); assert.match(wait.out, /still waiting for agents\. Builders 0 of 2, adversaries 0 of 1, readers 0 of 1/); assert.ok(existsSync(join(u, 'build/room-1/BRIEF.md')), 'waiting stages nothing again');
  writeFileSync(join(u, 'build/room-1/emit.mjs'), GOOD_A); writeFileSync(join(u, 'build/room-2/emit.mjs'), GOOD_B);
  writeFileSync(join(u, 'challenge/room-1/attack.json'), JSON.stringify(Array.from({ length: 25 }, (_, i) => [4990 + i, 'US'])));
  writeFileSync(join(u, 'audit/reader-1/read.sir'), 'R1 5000 or more answers 0.\nR2 Otherwise "US" answers 500.\nR3 Otherwise 1500.\n');
  assert.match(rdv(dir, ['harden', 'shippingCost']).out, /still waiting for agents\. Builders 2 of 2, adversaries 0 of 1, readers 1 of 1/, 'an adversary that has written its attack and not yet its questions has not finished');
  writeFileSync(join(u, 'challenge/room-1/questions.txt'), '1. Is a country in small letters still "US"?\n');
  const two = rdv(dir, ['harden', 'shippingCost']); assert.equal(two.code, 0, two.all); assert.match(two.out, /2 of 2 matched/); assert.match(two.out, /No attack input split the builds/);
  assert.match(two.out, /start these 2 agents now/); assert.match(two.out, /differ: .*audit\/DIFF\.md/); assert.match(two.out, /settler: .*settle\/BRIEF\.md/);
  assert.match(rdv(dir, ['harden', 'shippingCost']).out, /still waiting for agents\. The differ has not written its file, and the settler has not/);
  const point = JSON.parse(readFileSync(join(u, 'lock.json'), 'utf8')).points.find((p: { by: string | null }) => !p.by);
  writeFileSync(join(u, 'audit/differences.txt'), 'NONE\n'); writeFileSync(join(u, 'settle/answers.json'), JSON.stringify([{ q: point.id, by: 'SIG', answer: 'a country in small letters is another text, and is not "US"' }]));
  const three = rdv(dir, ['harden', 'shippingCost']); assert.equal(three.code, 0, three.all); assert.match(three.out, /found nothing the contract does not say/); assert.match(three.out, /1 settled by the contract, 0 put to the person, 0 open/, three.out);
  const four = rdv(dir, ['harden', 'shippingCost']); assert.match(four.out, /^[A-Z]+ {2}shippingCost/m, 'run again with nothing to do, it shows where the word stands'); assert.doesNotMatch(four.out, /start these/);
  // what is already answered goes to the next adversary, so it is not asked again
  assert.equal(rdv(dir, ['challenge', 'shippingCost']).code, 0); const prompt = readFileSync(join(u, 'challenge/prompt-1.txt'), 'utf8');
  assert.match(prompt, /ALREADY ANSWERED \(1\)/); assert.match(prompt, /SIG: a country in small letters is another text, and is not "US"/);
  // an edit to the code starts the hardening again
  writeFileSync(join(dir, 'src/shippingCost.mjs'), GOOD_A + '// a note\n'); assert.match(rdv(dir, ['harden', 'shippingCost', '--loose']).out, /start these 4 agents now/);
});

test('where the setting asks for it, askers read a contract for gaps before anything is built, and what they ask is answered first', () => {
  const made = () => { const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.txt': RULES, '.rederive/config.json': '{ "mode": "vibe", "effort": { "small": { "askers": 1 } } }\n' }); assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0); return dir; };
  const dir = made(); const u = join(dir, '.rederive/units/shipping_cost');
  const one = rdv(dir, ['harden', 'shippingCost', '--loose']); assert.equal(one.code, 0, one.all); assert.match(one.out, /before anything is built, one asker reads its contract for gaps/); assert.match(one.out, /asker 1: .*ask\/room-1\/BRIEF\.md/);
  assert.doesNotMatch(one.out, /builder 1/); assert.ok(!existsSync(join(u, 'build/plan.json')), 'nothing is built while the contract is being asked about');
  const brief = readFileSync(join(u, 'ask/room-1/BRIEF.md'), 'utf8'); assert.match(brief, /===== THE RULES =====/); assert.match(brief, /SOME RECORDED ANSWERS/); assert.doesNotMatch(brief, /export function/, 'an asker is never shown the code');
  assert.match(rdv(dir, ['harden', 'shippingCost']).out, /still waiting for the askers\. 0 of 1 have written their file/);
  writeFileSync(join(u, 'ask/room-1/questions.txt'), '1. Is a country in small letters still "US"? One reading answers 500, the other 1500.\n');
  const two = rdv(dir, ['harden', 'shippingCost']); assert.equal(two.code, 0, two.all); assert.match(two.out, /the askers raised 1 question\(s\) about its contract before anything was built, 1 of them new/); assert.match(two.out, /Answer them now/); assert.doesNotMatch(two.out, /start these/);
  const points = JSON.parse(readFileSync(join(u, 'lock.json'), 'utf8')).points; assert.equal(points.length, 1); assert.equal(points[0].from, 'asker, before any build'); assert.match(points[0].text, /small letters/);
  const three = rdv(dir, ['harden', 'shippingCost', '--loose']); assert.match(three.out, /start these 4 agents now, all at once/, 'once asked, the next run builds'); assert.doesNotMatch(three.out, /asker/);
  // a contract that is changed to answer them is not asked about again
  writeFileSync(join(dir, 'rules.txt'), RULES + 'A country is compared exactly: "us" is not "US".\n'); assert.equal(rdv(dir, ['lock', 'shippingCost', '--rules', 'rules.txt']).code, 0);
  assert.match(rdv(dir, ['harden', 'shippingCost', '--loose']).out, /start these 4 agents now/);
  // askers with nothing to ask cost one wait and no stop: the build is staged in the same run
  const quiet = made(); const q = join(quiet, '.rederive/units/shipping_cost'); rdv(quiet, ['harden', 'shippingCost', '--loose']); writeFileSync(join(q, 'ask/room-1/questions.txt'), 'nothing to ask\n');
  const on = rdv(quiet, ['harden', 'shippingCost', '--loose']); assert.match(on.out, /the askers found nothing to ask about its contract/); assert.match(on.out, /start these 4 agents now/);
});

test('an attack file that cannot be read is not a pass: nothing is recorded for it, and rdv harden stages the adversaries again', () => {
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.txt': RULES, '.rederive/config.json': '{ "mode": "vibe" }\n' }); const u = join(dir, '.rederive/units/shipping_cost');
  assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  assert.equal(rdv(dir, ['harden', 'shippingCost', '--loose']).code, 0);
  writeFileSync(join(u, 'build/room-1/emit.mjs'), GOOD_A); writeFileSync(join(u, 'build/room-2/emit.mjs'), GOOD_B);
  writeFileSync(join(u, 'challenge/room-1/attack.json'), 'Here are my inputs: [[4990, "US"], [5000, "CA"]] and more'); writeFileSync(join(u, 'challenge/room-1/questions.txt'), '1. Is a country in small letters still "US"?\n');
  writeFileSync(join(u, 'audit/reader-1/read.sir'), 'R1 5000 or more answers 0.\nR2 Otherwise "US" answers 500.\nR3 Otherwise 1500.\n');
  const one = rdv(dir, ['harden', 'shippingCost']); assert.equal(one.code, 1, one.all);
  assert.match(one.out, /No attack input was run \(1 attack file\(s\) could not be read as JSON\), so this is not a pass/); assert.doesNotMatch(one.out, /No attack input split the builds|too few to count as a pass/);
  assert.match(one.out, /start these 1 agents now/); assert.match(one.out, /adversary 1: .*prompt-1\.txt/); assert.doesNotMatch(one.out, /differ: |settler: /, 'it does not go on to the differ');
  const lock = () => JSON.parse(readFileSync(join(u, 'lock.json'), 'utf8')); assert.deepEqual(lock().challenges, [], 'no pass is recorded'); assert.ok(lock().points.length >= 1, 'its question is kept');
  const shown = rdv(dir, ['show', 'shippingCost']).out; assert.match(shown, /^PENDING {2}shippingCost/m); assert.doesNotMatch(shown, /survived|Adversarial passes: /);
  assert.match(rdv(dir, ['harden', 'shippingCost']).out, /still waiting for agents\. Builders 2 of 2, adversaries 0 of 1, readers 1 of 1/, 'it waits for the adversary staged again');
  // graded on its own, the same file is refused the same way, with its own exit status
  writeFileSync(join(u, 'challenge/room-1/attack.json'), '{ not json'); writeFileSync(join(u, 'challenge/room-1/questions.txt'), 'nothing to ask\n');
  const alone = rdv(dir, ['challenge', 'shippingCost', '--grade']); assert.equal(alone.code, 3, alone.all); assert.match(alone.out, /so this is not a pass: nothing is recorded for it/); assert.deepEqual(lock().challenges, []);
  // once the adversary writes a file that can be read, the hardening goes on
  writeFileSync(join(u, 'challenge/room-1/attack.json'), JSON.stringify(Array.from({ length: 25 }, (_, i) => [4990 + i, 'US'])));
  const two = rdv(dir, ['harden', 'shippingCost']); assert.equal(two.code, 0, two.all); assert.match(two.out, /No attack input split the builds/); assert.match(two.out, /differ: .*audit\/DIFF\.md/); assert.equal(lock().challenges.length, 1); assert.equal(lock().challenges[0].clean, true);
});

test('how many agents harden a word is the project\'s setting, and one run can ask for more or fewer', () => {
  const made = (config: string) => { const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.txt': RULES, '.rederive/config.json': config });
    assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0); return dir; };
  assert.match(rdv(made('{ "mode": "vibe", "effort": { "smallUpTo": -1, "full": { "askers": 0 } } }\n'), ['harden', 'shippingCost', '--loose']).out, /Staffed with 3 builders, 2 adversaries and 2 readers/, 'with no word counted as small, every word gets the full number');
  assert.match(rdv(made('{ "mode": "vibe", "effort": { "small": { "builders": 4, "readers": 3 } } }\n'), ['harden', 'shippingCost', '--loose']).out, /Staffed with 4 builders, 1 adversary and 3 readers/, 'what the setting leaves out keeps its usual value');
  assert.match(rdv(made('{ "mode": "vibe", "effort": { "full": { "askers": 0 } } }\n'), ['harden', 'shippingCost', '--loose', '--effort', 'full']).out, /Staffed with 3 builders, 2 adversaries and 2 readers/);
  assert.match(rdv(made('{ "mode": "vibe" }\n'), ['harden', 'shippingCost', '--loose', '--effort', 'full']).out, /one asker reads its contract for gaps/, 'at full effort a contract is asked about before it is built, unless the setting says nobody asks');
  const frac = rdv(made('{ "mode": "vibe", "effort": { "small": { "askers": 0.5 } } }\n'), ['harden', 'shippingCost', '--loose']); assert.equal(frac.code, 1); assert.match(frac.all, /"effort" must be whole numbers/);
  assert.match(rdv(made('{ "mode": "vibe", "effort": { "smallUpTo": -1 } }\n'), ['harden', 'shippingCost', '--loose', '--effort', 'small']).out, /Staffed with 2 builders, 1 adversary and 1 reader/);
  const bad = rdv(made('{ "mode": "vibe", "effort": { "smallUpTo": "few" } }\n'), ['harden', 'shippingCost', '--loose']); assert.equal(bad.code, 1); assert.match(bad.all, /"effort" must be whole numbers/);
  assert.match(rdv(made('{ "mode": "vibe" }\n'), ['harden', 'shippingCost', '--effort', 'tiny']).all, /--effort is small or full/);
});

test('a split that an earlier pass also reported is still a point of the pass that found it again, so that pass can be settled and survived', () => {
  const { dir, emit } = pendingWord(3); emit(1, GOOD_A); emit(2, GOOD_B); emit(3, WRONG); assert.equal(rdv(dir, ['build', 'shippingCost', '--grade']).code, 0);
  const attack = () => { rdv(dir, ['challenge', 'shippingCost', '--n', '1']); writeFileSync(join(dir, '.rederive/units/shipping_cost/challenge/room-1/attack.json'), JSON.stringify(Array.from({ length: 25 }, (_, i) => [4990 + i, 'us']))); return rdv(dir, ['challenge', 'shippingCost', '--grade']); };
  const at = () => JSON.parse(readFileSync(join(dir, '.rederive/units/shipping_cost/lock.json'), 'utf8')); const splitsOf = (n: number) => at().points.filter((p: { from: string; text: string }) => p.from === `adversary, pass ${n}` && /^Builds that followed the same rules/.test(p.text)).length;
  assert.equal(attack().code, 1); const first = splitsOf(1); assert.ok(first > 0); assert.equal(first, at().challenges[0].disagreements);
  assert.equal(attack().code, 1); assert.equal(at().challenges.length, 2); assert.equal(splitsOf(2), at().challenges[1].disagreements, 'the second pass has a point for every input that split it, though the first pass reported the same inputs');
});

test('a settler\'s answer whose "by" is not accepted does not void the others: the rest are recorded and the one left out is named', () => {
  const dir = project({ 'src/shippingCost.mjs': GOOD_A, 'rules.txt': RULES, '.rederive/config.json': '{ "mode": "vibe" }\n' }); const u = join(dir, '.rederive/units/shipping_cost');
  assert.equal(rdv(dir, ['lock', 'src/shippingCost.mjs', 'shippingCost', '--rules', 'rules.txt', '--inputs', inputs(dir, 'in.json', MANY)]).code, 0);
  assert.equal(rdv(dir, ['harden', 'shippingCost', '--loose']).code, 0);
  writeFileSync(join(u, 'build/room-1/emit.mjs'), GOOD_A); writeFileSync(join(u, 'build/room-2/emit.mjs'), GOOD_B);
  writeFileSync(join(u, 'challenge/room-1/attack.json'), JSON.stringify(Array.from({ length: 30 }, (_, i) => [4990 + i, i % 2 ? 'US' : 'us'])));
  writeFileSync(join(u, 'challenge/room-1/questions.txt'), '1. Is a country in small letters still "US"?\n2. Are cents whole?\n3. What of a negative amount?\n');
  writeFileSync(join(u, 'audit/reader-1/read.sir'), 'R1 5000 or more answers 0.\nR2 Otherwise "US" answers 500.\nR3 Otherwise 1500.\n');
  assert.equal(rdv(dir, ['harden', 'shippingCost']).code, 0);
  // the brief says what "by" may be, from the labels this contract has, and that a wrong type is settled by SIG
  const brief = readFileSync(join(u, 'settle/BRIEF.md'), 'utf8'); assert.match(brief, /WHAT "by" MAY BE, and nothing else: the label of a rule as it stands in the contract \(R1, R2, …\), or one of these, written exactly so: [A-Z, -]*SIG/); assert.match(brief, /not TYPE/); assert.match(brief, /is settled by "SIG"/);
  writeFileSync(join(u, 'audit/differences.txt'), 'NONE\n');
  writeFileSync(join(u, 'settle/answers.json'), JSON.stringify([{ q: 1, by: 'R2', answer: 'R2 says the country is exactly "US", so small letters pay the other rate.' }, { q: 2, by: 'TYPE', answer: 'The type of cents says it is a whole number, so it is always whole.' }, { q: 3, by: 'R1', answer: 'R1 compares the amount with 5000 and nothing else, so a negative amount is under it.' }]));
  const close = rdv(dir, ['harden', 'shippingCost']);   // rdv harden shows the line
  assert.match(close.all, /1 answer\(s\) were NOT recorded, because they cannot stand as written; the other 2 were recorded\. Put these right and record them again:\n {2}point 2: "by" names the line of the contract/); assert.match(close.all, /2 settled by the contract, 0 put to the person, 1 open/);
  const points = JSON.parse(readFileSync(join(u, 'lock.json'), 'utf8')).points; assert.equal(points.filter((p: { by?: string }) => p.by).length, 2, 'the two that can stand are recorded');
  // with nothing that can stand, nothing is recorded, as before
  writeFileSync(join(dir, 'none.json'), JSON.stringify([{ q: 2, by: 'TYPE', answer: 'The type of cents says it is a whole number, so it is always whole.' }, { q: 99, by: 'R1', answer: 'there is no such point at all here' }]));
  const none = rdv(dir, ['settle', 'shippingCost', '--answers', 'none.json']); assert.equal(none.code, 1); assert.match(none.all, /Nothing was recorded\. 2 answer\(s\) cannot stand:/);
  // one of two: the good one is recorded, the exit status still says something was left out
  writeFileSync(join(dir, 'one.json'), JSON.stringify([{ q: 2, by: 'R9', answer: 'the ninth rule says so, honestly it does' }, { q: 2, by: 'R1', answer: 'R1 compares the amount with 5000 and does not need it to be whole.' }]));
  const one = rdv(dir, ['settle', 'shippingCost', '--answers', 'one.json']); assert.equal(one.code, 1); assert.match(one.all, /3 settled by the contract, 0 put to the person, 0 open/); assert.match(one.all, /1 answer\(s\) were NOT recorded[^\n]*the other 1 were recorded/);
});
