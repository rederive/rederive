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
import { rdv, inputs, GOOD_A, GOOD_B, pendingWord, splitPass, auditClean } from './locks.test.helpers.mts';
test('a split settled as an input the contract does not cover leaves the pass survived', () => {
  const { dir, settle } = splitPass(); settle('SIG', 'The SIG takes a country, and none is not a country the contract speaks of at all.'); auditClean(dir);
  assert.match(rdv(dir, ['show', 'shippingCost']).out, /^CANDIDATE {2}shippingCost/m);
});
test('an attack input that never answers is set aside and raised as a point; the grader does not wait on it', () => {
  const loops = (src: string) => src.replace('if (cents >= 5000) return 0;', 'if (cents === 777777) { for (;;) {} }\n  if (cents >= 5000) return 0;');
  const { dir, emit } = pendingWord(); emit(1, loops(GOOD_A)); emit(2, loops(GOOD_B)); assert.equal(rdv(dir, ['build', 'shippingCost', '--grade']).code, 0);
  assert.equal(rdv(dir, ['challenge', 'shippingCost']).code, 0); const room = join(dir, '.rederive/units/shipping_cost/challenge/room-1');
  writeFileSync(join(room, 'attack.json'), JSON.stringify([...Array.from({ length: 15 }, (_, i) => [4990 + i, 'US']), [777777, 'US'], ...Array.from({ length: 15 }, (_, i) => [10 + i, 'DE'])])); writeFileSync(join(room, 'questions.txt'), '');
  process.env.RDV_ATTACK_SECONDS = '2'; let g; try { g = rdv(dir, ['challenge', 'shippingCost', '--grade']); } finally { delete process.env.RDV_ATTACK_SECONDS; }
  assert.match(g.out, /30 distinct attack inputs/); assert.match(g.out, /1 input\(s\) were set aside because no answer came within 2 seconds/); assert.match(g.out, /No attack input split the builds/);
  assert.match(rdv(dir, ['questions', 'shippingCost']).out, /No build answered within 2 seconds for shippingCost\(777777, "US"\)/);
  assert.match(rdv(dir, ['show', 'shippingCost']).out, /^PENDING {2}shippingCost/m, 'an open point keeps it pending');
});
test('an attack input whose answer is too large to be evidence is run and not kept', () => {
  const wide = (src: string) => src.replace('if (cents >= 5000) return 0;', 'if (cents === 123456789) return 123456789012;\n  if (cents >= 5000) return 0;');
  const { dir, emit } = pendingWord(); emit(1, wide(GOOD_A)); emit(2, wide(GOOD_A)); assert.equal(rdv(dir, ['build', 'shippingCost', '--grade']).code, 0); const held = () => Number(rdv(dir, ['show', 'shippingCost']).out.match(/Held by: (\d+) recorded answers/)?.[1]); const before = held();
  assert.equal(rdv(dir, ['challenge', 'shippingCost']).code, 0); const room = join(dir, '.rederive/units/shipping_cost/challenge/room-1');
  writeFileSync(join(room, 'attack.json'), JSON.stringify([...Array.from({ length: 20 }, (_, i) => [6000 + i, 'US']), [123456789, 'US']])); writeFileSync(join(room, 'questions.txt'), '');
  process.env.RDV_MAX_ANSWER_BYTES = '50'; let g; try { g = rdv(dir, ['challenge', 'shippingCost', '--grade']); } finally { delete process.env.RDV_MAX_ANSWER_BYTES; }
  assert.match(g.out, /21 distinct attack inputs/); assert.match(g.out, /No attack input split the builds/);
  assert.match(g.out, /1 attack input\(s\) were run, and the builds agreed on them, but they are not kept as recorded answers: the answer to each is larger than 50 bytes \(the largest \d+ bytes, for shippingCost\(123456789, /);
  assert.equal(held(), before + 20, 'the twenty small answers are kept and the large one is not');
});
