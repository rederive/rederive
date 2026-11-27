// THE PROCESS PROTOCOL (driver api 1). A language that cannot be called inside this process is called through a harness the
// driver builds: a program in that language that reads one call per line and writes one answer per line. Nothing on the line
// is a JavaScript value. Arguments and answers are the canonical tagged trees the recorded answers are already stored in
// (sir-canonical-v1), so a harness written in Python or C needs no knowledge of JavaScript, and the judge compares what the
// harness wrote with what was recorded, tree against tree.
//
//   to the harness, one line per call:     [<tagged arg>, <tagged arg>, …]
//   from the harness, one line per call:   {"ok": <tagged result>}
//                                          {"ok": {"result": <tagged>, "post": <tagged>}}      a word that changes an argument (STATE)
//                                          {"throw": "<message>"}                              the word refused, raised, or died
//                                          {"miss": "<why>"}                                   it answered with a value the declared type cannot hold
//                                          {"harness": "<why>"}                                the harness could not carry this call in or out
//
// A "miss" is the word's fault and is graded as a wrong answer. A "harness" line is the driver's limit, never the word's: the
// call is set aside and counted on its own (narrowed), exactly as the Rust driver's are.
import { spawnSync } from 'node:child_process';
import { canonicalString, decode } from '../sir/canon.mjs';
import { harnessStopReason } from '../words/grade/harnessStopReason.mjs';
import { harnessStopOutcome } from '../words/grade/harnessStopOutcome.mjs';
import { harnessStopSeen } from '../words/grade/harnessStopSeen.mjs';

/** Whether a value has the outer form of a tagged tree: a map with a text under t. A word (rules/isTagged.sir). */
export function isTagged(v) { return v !== null && typeof v === 'object' && !Array.isArray(v) && typeof v.t === 'string'; }
/** A value a harness wrote, let through only if it is a canonical tagged tree. A COMPOSITION of isTagged, decodeValue and
 *  canonicalString (rules/checkedValue.sir): it decides once. What a well-formed tree is, is decodeValue's to say: a tree it cannot
 *  decode (an unknown kind, a value of the wrong shape) is not an answer, and is refused here instead of being graded as a wrong one. */
export function checkedValue(v) { if (!isTagged(v)) throw new Error('not a tagged value'); canonicalString(v); decode(v); return v; }

/** One line a harness wrote, sorted by the protocol: either it is settled already (a throw, a miss, a line the harness could not
 *  carry, or a line that is no answer at all), or it carries a value still to be checked. A word (rules/answerLine.sir). */
export function answerLine(line) {
  let v; try { v = JSON.parse(line); } catch { return { final: { __miss: `it wrote a line that is not an answer: ${line.slice(0, 80)}` } }; }
  const keys = v !== null && typeof v === 'object' && !Array.isArray(v) ? Object.keys(v) : [];
  if (keys.length === 1 && keys[0] === 'throw' && typeof v.throw === 'string') return { final: { t: 'throw', msg: v.throw } };
  if (keys.length === 1 && keys[0] === 'miss' && typeof v.miss === 'string') return { final: { __miss: v.miss } };
  if (keys.length === 1 && keys[0] === 'harness' && typeof v.harness === 'string') return { final: { __narrowed: `harness: ${v.harness}` } };
  if (keys.length !== 1 || keys[0] !== 'ok') return { final: { __miss: `it wrote a line that is not an answer: ${line.slice(0, 80)}` } };
  return { ok: v.ok };
}
/** What is answered for a value that is not a well-formed tree: a miss, saying why in at most 100 characters. A word (rules/missOf.sir). */
export function missOf(why) { return { __miss: `its answer is not a value of the declared type (${String(why).slice(0, 100)})` }; }
/** One line a harness wrote, read as the answer to one call. state: the word changes an argument, so an answer carries result and post.
 *  A COMPOSITION of answerLine, checkedValue and missOf (rules/readAnswer.sir), built at a setting of two decisions: whether the line
 *  is settled already, and whether the answer is one value or a result with what was left. */
export function readAnswer(line, state) {
  const a = answerLine(line); if (!('ok' in a)) return a.final;
  try { return state ? { t: 'record', v: [['result', checkedValue(a.ok?.result)], ['post', checkedValue(a.ok?.post)]] } : checkedValue(a.ok); }
  catch (e) { return missOf(e.message); }
}

const MAX_RESTARTS = 64;
/** callBatch over a harness command. It is given the calls as tagged trees and answers with tagged trees (prepared.canonical).
 *  A process that stops in the middle of a batch has answered the call it was on by not returning (a throw); the calls after it
 *  are run in a fresh process, never set aside: a word that dies on its first call must not be graded on that call alone.
 *  Only the harness SAYING it could not carry a call sets it aside. A line that is not the protocol is a wrong answer. */
export function processCaller({ cmd, args = [], cwd, env, timeout = 120000 }, sig) {
  const read = readAnswer;
  return async (argsList, { state } = {}) => {
    const results = new Array(argsList.length); let at = 0, restarts = 0;
    while (at < argsList.length) {
      const r = spawnSync(cmd, args, { cwd, env: env ?? process.env, input: argsList.slice(at).map((a) => JSON.stringify(a)).join('\n') + '\n', encoding: 'utf8', maxBuffer: 1e8, timeout });
      const lines = String(r.stdout ?? '').split('\n'); if (lines.at(-1) === '') lines.pop();
      const answered = Math.min(lines.length, argsList.length - at); for (let j = 0; j < answered; j++) results[at + j] = read(lines[j], state);
      at += answered; if (at >= argsList.length) break;
      const stop = harnessStopSeen(r, timeout); const why = harnessStopReason(stop);
      const next = harnessStopOutcome(stop.failed, stop.timedOut, ++restarts, MAX_RESTARTS);
      if (next === 'not-started') { for (; at < argsList.length; at++) results[at] = { __narrowed: `harness: it could not be started: ${why}`.slice(0, 200) }; break; }   // the harness itself, not the word
      results[at++] = { t: 'throw', msg: why.slice(0, 200) };
      if (next === 'give-up') { for (; at < argsList.length; at++) results[at] = { __miss: 'the process kept stopping; the rest were not run' }; }
    }
    return results;
  };
}
