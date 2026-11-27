/**
 * rederive verdict core — the FUNCTIONAL, trust-critical decision logic of `rdv`.
 *
 * These are the units whose correctness EVERY rederive guarantee depends on: the code that
 * decides VERIFIED vs FAILED, and which re-derivation wins a quorum. They are pure
 * (FUNCTIONAL ⊅ EFFECT) — no fs, no network, no process, no clock — so they are oracle-able,
 * and they are the first intended members of the self-hosted package @rederive/rdv.
 *
 * The host still owns the runtime (node) and the SHA-256 primitive (node:crypto). Verifying the
 * substrate itself ("every byte verified") is a deliberate non-goal for rdv — it's the enterprise
 * / attested-execution extension, not the 99% path. See site → Open core.
 */
import { createHash } from 'node:crypto';

/**
 * JSON-safe normalization for structural comparison, and its inverse: the ONE legacy codec, cli/sir/legacy.mjs (selfhost #165:
 * this file had its own copy of both, and the copies had drifted). A LIVE call result can carry values JSON.stringify would throw
 * on (bigint) or corrupt (NaN, undefined, RegExp/Set/Map/typed-array/boxed); the stamped oracle stores `expected` in the same
 * tagged form, so the live `got` is spelled the same way before comparing.
 */
import { encodeLegacy as enc, decodeLegacy } from './sir/legacy.mjs';

/** DECODE a legacy (v0.4 codec) value to its native JS value — the oracle's args, and its expected value before comparison. */
export const revive = (v: any): any => decodeLegacy(v);

// Compare LIKE WITH LIKE: the artifact's native result against the oracle's expected value DECODED to native, both through enc.
// enc escapes a user map carrying a codec marker key ({__t:'obj', v}), so it is no longer idempotent on encoded tags — comparing
// enc(got) with enc(expected-as-stored) would wrap a stored {__t:'num', v:'-0'} as a user map (55 shipped packages failed that
// way for one build, 2026-10-26, before this line decoded the expected side first).
export const eq = (got: any, expected: any): boolean => JSON.stringify(enc(got)) === JSON.stringify(enc(revive(expected)));

/** Is this a captured-throw sentinel produced by the runner when a unit threw? */
export const threw = (x: any): boolean => !!x && typeof x === 'object' && !Array.isArray(x) && Object.hasOwn(x, '__throw');   // an OWN key (selfhost #58)

/** Per-vector verdict: a throw matches a throw; otherwise structural equality. */
export const vectorPass = (got: any, expected: any): boolean =>
  (threw(got) && threw(expected)) || eq(got, expected);

/**
 * Grade already-computed results against their vectors. PURE — the effectful step (running the
 * candidate to produce `gots`) lives at the edge in rdv; this is just the verdict.
 * `gots[i]` is the result (or throw-sentinel) for `vectors[i]`.
 */
export function grade(gots: any[], vectors: { name: string; expected: any }[]) {
  let pass = 0;
  const miss: string[] = [];
  for (let i = 0; i < vectors.length; i++) {
    if (vectorPass(gots[i], vectors[i].expected)) pass++;
    else if (miss.length < 8) miss.push(vectors[i].name);
  }
  return { pass, total: vectors.length, full: pass === vectors.length, miss };
}

/**
 * Quorum decision over graded emissions. PURE.
 * Quorum holds when at least `need` (default 2) emissions pass the FULL held-out set; the winner
 * is the first such emission (input order). One passing emission is luck; agreement is evidence.
 */
export function quorum(graded: { full: boolean }[], need: number) {
  // `need` is a count of agreeing emissions: an integer >= 1. Below that a quorum held with no winner (selfhost quorum,
  // 2026-10-26: quorum([], 0) said hasQuorum with winnerIdx undefined), so anything else throws. -1 is the one "no winner".
  // REQUIRED, no default (round 2): an omitted need quietly became 2 while null threw — "no value" had two outcomes by spelling.
  if (!Number.isInteger(need) || need < 1) throw new Error(`quorum: need must be an integer >= 1 (got ${need})`);
  const fullIdx = graded.map((g, i) => (g.full === true ? i : -1)).filter((i) => i >= 0);
  return {
    fullCount: fullIdx.length,
    hasQuorum: fullIdx.length >= need,
    winnerIdx: fullIdx.length >= need ? fullIdx[0] : -1,
  };
}

/** Content hash of bytes → hex. PURE given bytes; the SHA-256 algorithm is the host's. */
export const hashHex = (bytes: Buffer | string): string => createHash('sha256').update(bytes).digest('hex');

/** A pin is 64 lowercase hex; an absent, empty or malformed pin never matches — the ONE rule rdv's gates use (round 5b, #113: rdv
 *  had its own copy and the carried check a third). */
export const pinMatches = (actual: string, want: unknown): boolean => typeof want === 'string' && /^[0-9a-f]{64}$/.test(want) && actual === want;
/** Hash-match check. An ABSENT `want` (undefined / null) means "not pinned" → ok; anything else must BE a pin — 64 lowercase
 *  hex — or this throws (round 5, selfhost hash_ok: any falsy want — '', 0, false, NaN — skipped the check). Text is hashed as
 *  UTF-8 and must be well-formed: every lone surrogate encodes as U+FFFD, so two different texts would pass one pin. */
export const hashOk = (bytes: Buffer | string, want?: string | null): boolean => {
  if (want === undefined || want === null) return true;
  if (typeof want !== 'string' || !/^[0-9a-f]{64}$/.test(want)) throw new Error(`hashOk: a pin is 64 lowercase hex digits (got ${typeof want === 'string' ? JSON.stringify(want) : typeof want})`);
  if (typeof bytes === 'string' && !bytes.isWellFormed()) throw new Error('hashOk: text with a lone surrogate has no UTF-8 form of its own');
  return hashHex(bytes) === want;
};
