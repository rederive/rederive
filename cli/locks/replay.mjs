// Hidden cases for a differential audit. An agent that has the old code can recompute any answer, so hiding answers hides
// nothing. What can be hidden is WHICH inputs get compared. These are drawn from a secret seed: the same seed gives the same
// cases (so a run can be repeated and audited), and without the seed there is no telling which they are. The values come
// from what the word has already been called with (its recorded inputs), recombined across arguments and nudged: the
// neighbours of its numbers, variations of its texts, reshuffled lists. Deterministic; no model.
import { createHmac } from 'node:crypto';

/** A stream of numbers in [0, 1) from a secret and a label. HMAC-SHA256 in counter mode: knowing outputs for one label says nothing about another. */
export function stream(seed, label) {
  let block = Buffer.alloc(0), at = 0, counter = 0;
  const next32 = () => { if (at + 4 > block.length) { block = createHmac('sha256', String(seed)).update(`${label}\n${counter++}`).digest(); at = 0; } const v = block.readUInt32BE(at); at += 4; return v; };
  const rnd = () => next32() / 4294967296;
  rnd.int = (n) => Math.floor(rnd() * n);
  rnd.pick = (list) => list[rnd.int(list.length)];
  return rnd;
}

const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
// a marker object ({"$date": …}, {"__t": …}) is one value, not a record to take apart
const atom = (v) => isObj(v) && Object.keys(v).some((k) => k.startsWith('$') || k === '__t');

function nudgeNumber(v, pool, rnd) {
  const others = pool.filter((x) => typeof x === 'number' && x !== v);
  const moves = [() => v + 1, () => v - 1, () => -v, () => v * 2, () => v / 2, () => v + 0.5, () => Math.floor(v), () => Math.ceil(v) + 1, () => v * 10, () => v - 0.001, () => v + 0.001];
  if (others.length) { const o = rnd.pick(others); moves.push(() => (v + o) / 2, () => Math.round((v + o) / 2), () => o + 1, () => o - 1, () => v + (o - v) * rnd()); }
  const out = rnd.pick(moves)(); return Number.isFinite(out) ? out : v;
}
function nudgeText(v, pool, rnd) {
  const others = pool.filter((x) => typeof x === 'string' && x !== v);
  const moves = [() => v.toUpperCase(), () => v.toLowerCase(), () => ` ${v}`, () => `${v} `, () => v.slice(0, -1), () => v.slice(1), () => v + v, () => '', () => v.split('').reverse().join('')];
  if (others.length) { const o = rnd.pick(others); moves.push(() => v + o, () => o.slice(0, Math.ceil(o.length / 2)) + v.slice(Math.floor(v.length / 2))); }
  return rnd.pick(moves)();
}
function nudge(v, pool, rnd, depth = 0) {
  if (typeof v === 'number') return nudgeNumber(v, pool, rnd);
  if (typeof v === 'string') return nudgeText(v, pool, rnd);
  if (typeof v === 'boolean') return !v;
  if (v === null || v === undefined || atom(v) || depth > 3) return v;
  if (Array.isArray(v)) {
    const a = clone(v); const inner = pool.filter(Array.isArray).flat();
    const moves = [() => a.reverse(), () => a.slice(1), () => a.slice(0, -1), () => [...a, ...a.slice(0, 1)], () => []];
    if (a.length) moves.push(() => { const i = rnd.int(a.length); a[i] = nudge(a[i], inner, rnd, depth + 1); return a; }, () => { const i = rnd.int(a.length); a[i] = nudge(a[i], inner, rnd, depth + 1); return a; });
    return rnd.pick(moves)();
  }
  const o = clone(v); const keys = Object.keys(o); if (!keys.length) return o;
  const k = rnd.pick(keys); const same = pool.filter((x) => isObj(x) && !atom(x) && Object.hasOwn(x, k)).map((x) => x[k]);   // its own key only: a key named like something every object carries (constructor, toString) found a function there, which cannot be copied
  o[k] = same.length > 1 && rnd() < 0.5 ? clone(rnd.pick(same)) : nudge(o[k], same, rnd, depth + 1);
  return o;
}

/**
 * `recorded` is the word's recorded inputs: a list of argument lists (plain JSON forms, markers included).
 * Returns up to `n` distinct argument lists that are NOT among the recorded ones: a call the word has seen is no test of anything new.
 */
export function hiddenCases(recorded, seed, label, n = 200) {
  const rows = recorded.filter(Array.isArray); if (!rows.length) return [];
  const width = rows.reduce((m, r) => Math.max(m, r.length), 0);
  const pools = Array.from({ length: width }, (_, j) => { const seen = new Map(); for (const r of rows) if (j < r.length) seen.set(JSON.stringify(r[j]), r[j]); return [...seen.values()]; });
  const rnd = stream(seed, label); const known = new Set(rows.map((r) => JSON.stringify(r))); const out = new Map();
  for (let tries = 0; out.size < n && tries < n * 30; tries++) {
    // most cases start from one real call and change part of it, so they stay near what the word is actually used for
    const base = clone(rnd.pick(rows)); const args = Array.from({ length: width }, (_, j) => (j < base.length ? base[j] : undefined));
    const changes = 1 + rnd.int(Math.min(2, width));
    for (let c = 0; c < changes; c++) { const j = rnd.int(width); const r = rnd(); args[j] = r < 0.45 ? clone(rnd.pick(pools[j])) : nudge(args[j] === undefined ? clone(rnd.pick(pools[j])) : args[j], pools[j], rnd); }
    while (args.length && args.at(-1) === undefined) args.pop();
    const key = JSON.stringify(args); if (key === undefined || known.has(key) || out.has(key)) continue;
    out.set(key, args);
  }
  return [...out.values()];
}
