// THE ONE legacy codec (selfhost #165: there were three copies, in cli/verdict.mts, here, and as text in cli/remote/runner.mjs, and
// they had drifted). cli/verdict.mts imports both functions; the runner is handed their source. No imports and nothing from outside
// each function's own body, so that source runs anywhere.
// Promoted from sir-lab/v05-lang lib/legacy.mjs (#164): the js ENVELOPE EXTENSION oracle is graded by rdv too, so its codec lives here.
// Decode the v0.4 codec tags (sir-factory/lib/codec.mjs) to native JS values — used ONLY for a language's envelope-extension
// oracle (vectors whose values have no language-neutral meaning: boxed wrappers, plain objects, bigint, undefined...).
export function decodeLegacy(v) {
  if (Array.isArray(v)) return v.map(decodeLegacy);
  if (v && typeof v === 'object') {
    if (v.__t === 'undef') return undefined;
    if (v.__t === 'regex') return new RegExp(v.source, v.flags);
    if (v.__t === 'bigint') return BigInt(v.v);
    if (v.__t === 'num') { if (!['NaN', 'Infinity', '-Infinity', '-0'].includes(v.v)) throw new Error(`legacy num tag: ${JSON.stringify(v.v)} — the codec writes only NaN, Infinity, -Infinity, -0 (rederive selfhost #55)`); return Number(v.v); }
    if (v.__t === 'boxed') { const x = decodeLegacy(v.v); return v.k === 'Number' ? new Number(x) : v.k === 'String' ? new String(x) : new Boolean(x); }
    if (v.__t === 'set') return new Set((v.values || []).map(decodeLegacy));
    if (v.__t === 'map') return new Map((v.entries || []).map(([k, x]) => [decodeLegacy(k), decodeLegacy(x)]));
    if (v.__t === 'u8') return v.buf ? Buffer.from(v.bytes) : Uint8Array.from(v.bytes);   // buf:true = a Node Buffer (a Uint8Array subclass the package tells apart)
    if (v.__t === 'sparse') { const a = new Array(v.length); for (const [i, x] of (v.entries || [])) a[i] = decodeLegacy(x); return a; }
    if (v.__t === 'obj' && (v.v === null || typeof v.v !== 'object' || Array.isArray(v.v))) throw new Error('legacy obj tag: v must be a plain map (rederive selfhost #55)');
    // {__t:'obj'} = an escaped user map; any other map, one with a __t no row above names included, is copied key by key (own keys only)
    const src = v.__t === 'obj' ? v.v : v; const o = {}; for (const k of Object.keys(src)) Object.defineProperty(o, k, { value: decodeLegacy(src[k]), enumerable: true, writable: true, configurable: true }); return o;
  }
  return v;
}

// ENCODE to the same v0.4 tags (mirror of sir-factory/lib/codec.mjs encode) — used ONLY to write a language extension's `post`
// observation for a STATE unit; the language-neutral oracle never uses it.
export function encodeLegacy(v) {
  if (v === undefined) return { __t: 'undef' };
  if (typeof v === 'bigint') return { __t: 'bigint', v: v.toString() };
  if (Object.is(v, -0)) return { __t: 'num', v: '-0' };
  if (typeof v === 'number' && !Number.isFinite(v)) return { __t: 'num', v: String(v) };
  if (v instanceof RegExp) return { __t: 'regex', source: v.source, flags: v.flags };
  if (v instanceof Number || v instanceof String || v instanceof Boolean) return { __t: 'boxed', k: v.constructor.name, v: encodeLegacy(v.valueOf()) };
  if (v instanceof Set) return { __t: 'set', values: [...v].map(encodeLegacy) };
  if (v instanceof Map) return { __t: 'map', entries: [...v].map(([k, x]) => [encodeLegacy(k), encodeLegacy(x)]) };
  if (v instanceof Uint8Array) { try { return { __t: 'u8', bytes: Array.from(v), buf: typeof Buffer !== 'undefined' && Buffer.isBuffer(v) }; } catch { /* a byte-array look-alike with no storage behind it (clone@2 of a Uint8Array): spelled as a map, below */ } }
  if (Array.isArray(v)) { let sparse = false; for (let i = 0; i < v.length; i++) if (!(i in v)) { sparse = true; break; } if (!sparse) return v.map(encodeLegacy); const entries = []; for (let i = 0; i < v.length; i++) if (i in v) entries.push([i, encodeLegacy(v[i])]); return { __t: 'sparse', length: v.length, entries }; }
// own keys only (an own "__proto__" is a key, never the prototype); a map that carries a codec marker key (__t / __throw /
// __threw) is ESCAPED as {__t:'obj', v} so it can never read as a tag or a throw (rederive selfhost Tier 1 #18 #26 #31)
  if (v && typeof v === 'object') { const o = {}; for (const k of Object.keys(v)) { if (typeof v[k] === 'function') continue; Object.defineProperty(o, k, { value: encodeLegacy(v[k]), enumerable: true, writable: true, configurable: true }); } return (Object.hasOwn(v, '__t') || Object.hasOwn(v, '__throw') || Object.hasOwn(v, '__threw')) ? { __t: 'obj', v: o } : o; /* OWN marker keys only (rederive selfhost #67) */ }
  return v;
}
