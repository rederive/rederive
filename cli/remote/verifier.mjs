// The trusted half of the remote verifier: the judge. It holds the seed, draws the hidden cases, has each version of each
// word run somewhere that holds no secret (runner.mjs), compares what came back, and answers yes or no per word. Nothing
// else leaves: no case, no count, no case id, no answer. One bit per word per request is the whole channel back to whoever
// asked, which is the point: the one asking is the coding agent.
//
// `run` is how a version gets run: locally in a child process, or on a second Lambda with no secrets and no way out.
import { timingSafeEqual, createHash } from 'node:crypto';
import { hiddenCases } from '../locks/replay.mjs';
import { requestWordOk } from '../words/replay/requestWordOk.mjs';
import { companionsOk } from '../words/replay/companionsOk.mjs';
import { caseTally } from '../words/replay/caseTally.mjs';
import { wordVerdict } from '../words/replay/wordVerdict.mjs';
import { runOutcome } from '../words/replay/runOutcome.mjs';

const MAX_WORDS = 60;

/** req: { round, blobs, words: [{ name, exportName, ext, clock, recorded, base, head, headPath, headFiles, basePath, baseFiles }] }.
 *  A word that needs other files brings them: headPath is where its own file sits, headFiles a list of [path, key] where key names a
 *  text in blobs (a text many words need is sent once); the same for the earlier version. A word on its own sends none of the four.
 *  Returns { ok, words: [{ name, verdict }] }. */
export async function verify(req, { seed, run, n = 200 }) {
  if (!seed) throw new Error('the verifier has no seed');
  if (!req || !Array.isArray(req.words) || !req.words.length || req.words.length > MAX_WORDS) return { error: `send between 1 and ${MAX_WORDS} words` };
  const round = String(req.round ?? '1').slice(0, 64); const results = [];
  const blobs = req.blobs ?? {}; const withTexts = (list) => (Array.isArray(list) ? list.map((e) => ({ path: e?.[0], text: Object.hasOwn(blobs, String(e?.[1])) ? blobs[e[1]] : undefined })) : list ?? null);
  for (const w of req.words) {
    const headFiles = withTexts(w?.headFiles), baseFiles = withTexts(w?.baseFiles);
    // whether the paths and files that came with it may be written out is the word companionsOk; one that may not is refused, never run
    if (!requestWordOk(w) || !companionsOk(w.headPath ?? null, headFiles) || !companionsOk(w.basePath ?? null, baseFiles)) { results.push({ name: String(w?.name ?? '?').slice(0, 200), verdict: 'refused' }); continue; }
    if (w.base === null) { results.push({ name: w.name, verdict: 'new' }); continue; }
    const cases = hiddenCases(w.recorded, seed, `${w.name}\n${round}`, n);
    if (!cases.length) { results.push({ name: w.name, verdict: 'refused' }); continue; }
    const job = (code, path, files) => run({ code, exportName: w.exportName, cases, clock: w.clock ?? null, ext: w.ext ?? 'mjs', path: path ?? null, files });
    // the earlier version twice: a case it does not answer the same way both times is no test of anything
    const [a, a2, b] = await Promise.all([job(w.base, w.basePath, baseFiles), job(w.base, w.basePath, baseFiles), job(w.head, w.headPath, headFiles)]);
    // which run failed, and whether that says anything about the word, is the word runOutcome: a later version that itself broke is a
    // change; a run that could not be made (the runner unreachable, cut off) is not, and is answered refused, never no
    const came = runOutcome(a.error ?? null, a2.error ?? null, b.error ?? null, b.outputs?.length ?? 0, cases.length); const baseFailed = came === 'unjudged', headFailed = came === 'headBroke';
    // a version that did not run has no outputs to count: the verdict is decided by which one failed
    const tally = baseFailed || headFailed ? { compared: 0, differ: 0 } : caseTally(a.outputs, a2.outputs, b.outputs, cases.length);
    results.push({ name: w.name, verdict: wordVerdict(baseFailed, headFailed, tally.compared, tally.differ) });
  }
  return { ok: results.every((r) => r.verdict !== 'no'), words: results };
}

/** Constant-time check of a bearer token against the one the verifier was deployed with. */
export function tokenOk(given, expected) {
  if (!expected || typeof given !== 'string') return false;
  const h = (s) => createHash('sha256').update(s).digest(); return timingSafeEqual(h(given), h(expected));
}

/** The whole HTTP behaviour, independent of where it is hosted. Returns { status, body }. */
export async function handle({ method, authorization, body }, { seed, token, run, n }) {
  if (method !== 'POST') return { status: 405, body: { error: 'POST a list of words' } };
  if (!tokenOk(String(authorization ?? '').replace(/^Bearer\s+/i, ''), token)) return { status: 401, body: { error: 'not allowed' } };
  let req; try { req = typeof body === 'string' ? JSON.parse(body) : body; } catch { return { status: 400, body: { error: 'the request is not JSON' } }; }
  const out = await verify(req, { seed, run, n });
  return { status: out.error ? 400 : 200, body: out };
}
