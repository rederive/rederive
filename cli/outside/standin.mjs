// THE OUTSIDE, HANDED IN. A function that talks to a database or an API is not a function of its arguments alone: it is a function
// of its arguments and of what the outside answered. So the outside is stood in for. Each recorded input carries the replies the
// function is to be given, and each recorded answer holds what the function returned and the calls it made, in order. A change in
// what it asks for (another query, another URL, a call it no longer makes) is then a changed answer like any other.
//
// A stand-in is one object that can be anything the code treats it as: called, constructed, or read from at any depth
// (db.query(...), new Pool().query(...), prisma.user.findMany(...), knex('users').where(...).first()). Every call is noted under
// its path. A call whose path was given replies takes the next one; a call whose path was given none answers with another
// stand-in, so a chain can go on to the call that was scripted.
const REG = (globalThis.__rdvOutside ??= { current: null, made: new Map() });

/** A reply as the function will receive it. { throws: { code, message } } fails the call; { status, json | text, headers } is an
 *  HTTP response; { returns: v } or any other value is that value. Replies arrive as promises unless the reply says sync: true. */
function deliver(reply) {
  const plain = reply !== null && typeof reply === 'object' && !Array.isArray(reply);
  const sync = plain && reply.sync === true; const give = (v) => (sync ? v : Promise.resolve(v));
  if (plain && reply.throws !== undefined) { const t = reply.throws ?? {}; const e = Object.assign(new Error(String(t.message ?? 'the outside failed')), t.code !== undefined ? { code: t.code } : {}, t.status !== undefined ? { status: t.status } : {});
    if (sync) throw e; return Promise.reject(e); }
  if (plain && typeof reply.status === 'number' && !('returns' in reply)) { const headers = { ...(reply.json !== undefined ? { 'content-type': 'application/json' } : {}), ...(reply.headers ?? {}) };
    const body = reply.json !== undefined ? JSON.stringify(reply.json) : reply.text !== undefined ? String(reply.text) : null; const bodiless = [101, 204, 205, 304].includes(reply.status);
    return give(new Response(bodiless ? null : body, { status: reply.status, headers })); }
  return give(structuredClone(plain && 'returns' in reply ? reply.returns : reply));
}

/** An argument as it is written down: plain data stays, and what cannot be written is named rather than dropped. */
function noted(v, depth = 0) {
  if (v === undefined) return { __t: 'undef' }; if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? v : String(v); if (typeof v === 'bigint') return `${v}n`;
  if (typeof v === 'function') return '<function>'; if (typeof v === 'symbol') return '<symbol>'; if (depth > 20) return '<deeper>';
  if (Array.isArray(v)) return v.map((x) => noted(x, depth + 1));
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? '<invalid date>' : v.toISOString(); if (v instanceof URL) return v.href;
  if (typeof Headers === 'function' && v instanceof Headers) return Object.fromEntries([...v.entries()].sort());
  if (v instanceof Uint8Array) return `<${v.length} bytes>`;
  if (typeof v.toJSON === 'function') { try { return noted(v.toJSON(), depth + 1); } catch { /* as an object */ } }
  const o = {}; for (const k of Object.keys(v).sort()) { if (v[k] !== undefined) o[k] = noted(v[k], depth + 1); } return o;
}

function called(path, args) {
  const cur = REG.current; if (!cur) return standIn(path);   // while the file is being loaded nothing is recorded: a pool made at the top of a file is just a stand-in
  // SQL is noted with its spacing evened out: laying a query out over more lines is not a change in what is asked
  const q0 = sqlOf(args); const even = evenSql;
  cur.calls.push({ to: path, args: args.map((a, i) => (q0 && i === 0 ? (typeof a === 'string' ? even(a) : noted({ ...a, text: even(a.text) })) : noted(a))) });
  // with a real engine behind the stand-in, a call that hands over SQL is answered by running that SQL: nobody writes the rows
  if (cur.engine) { const q = sqlOf(args); if (q) return cur.engine(q.text, q.params, path); }
  const queue = cur.replies[path]; if (queue === undefined) return standIn(path);
  const n = cur.used[path] ?? 0; cur.used[path] = n + 1;
  if (n >= queue.length) { const e = Object.assign(new Error(`call ${n + 1} to ${path} was given no reply (${queue.length} given)`), { code: 'RDV_NO_REPLY' }); throw e; }
  return deliver(queue[n]);
}

/** SQL with its spacing evened out: every run of spaces and line breaks outside a quoted text or name becomes one space. What is
 *  inside quotes is left exactly as it is, and a statement that uses dollar quoting is left alone altogether. Two statements that
 *  are alike after this ask the engine the same thing. */
export function evenSql(text) {
  if (/\$[A-Za-z_]*\$/.test(text)) return text.trim();
  let out = '', quote = null, gap = false;
  for (let i = 0; i < text.length; i++) { const c = text[i];
    if (quote) { out += c; if (c === quote) { if (text[i + 1] === quote) { out += text[++i]; } else quote = null; } continue; }
    if (/\s/.test(c)) { gap = true; continue; }
    if (gap && out) out += ' '; gap = false; out += c; if (c === "'" || c === '"') quote = c; }
  return out;
}

/** The SQL a call hands over, when it does: query(text, params) or query({ text, values }). null for any other call. */
function sqlOf(args) {
  const a = args[0]; const isSql = (t) => typeof t === 'string' && /^\s*(with|select|insert|update|delete)\b/i.test(t);
  if (isSql(a)) return { text: a, params: Array.isArray(args[1]) ? args[1] : [] };
  if (a !== null && typeof a === 'object' && isSql(a.text)) return { text: a.text, params: Array.isArray(a.values) ? a.values : [] };
  return null;
}

/** The stand-in for one path. The same path is always the same object, so code that compares or caches it sees one thing. */
export function standIn(path) {
  if (REG.made.has(path)) return REG.made.get(path);
  const p = new Proxy(function () {}, {
    get(_, k) { if (typeof k === 'symbol' || k === 'then' || k === 'toJSON') return undefined;
      if (k === 'bind') return () => p; if (k === 'call') return (_this, ...a) => called(path, a); if (k === 'apply') return (_this, a) => called(path, [...(a ?? [])]);
      return standIn(path ? `${path}.${k}` : k); },
    apply(_, __, args) { return called(path, args); },
    construct() { return standIn(path); },   // new Pool(config): the object made is the same stand-in, and what is asked of it is what is noted
    has() { return true; }, set() { return true; },
  });
  REG.made.set(path, p); return p;
}
REG.standIn = standIn;

/** The replies of one input, as a map from path to the list of replies for that path. Throws when it is not such a map. */
export function readReplies(given) {
  if (given === undefined || given === null) return {};
  if (typeof given !== 'object' || Array.isArray(given)) throw Object.assign(new Error('the replies of an input are a map: the name of what is called, to the list of replies it gives in order'), { harness: true });
  const out = {}; for (const [k, v] of Object.entries(given)) { if (!k.startsWith('$')) out[k] = Array.isArray(v) ? v : [v]; } return out;   // a key that starts with $ is not a reply: $state is the state of the database the engine starts from
}

/** fn, with the outside stood in for: called as fn(...args, replies), it answers { result, calls } and, when replies were given
 *  that nothing asked for, { unused } too. A promise is followed. `globals` are the global names stood in for (fetch).
 *  engineFor(state), when given, makes the function that answers SQL for one run, starting from that state of the database. */
export function withOutside(fn, globals = [], engineFor = null) {
  return (...all) => {
    const given = all.pop(); const cur = { replies: readReplies(given), used: {}, calls: [], engine: engineFor ? engineFor(given?.$state ?? {}) : null }; const kept = globals.map((g) => [g, globalThis[g]]);
    const begin = () => { REG.current = cur; for (const g of globals) globalThis[g] = standIn(g); };
    const end = () => { REG.current = null; for (const [g, v] of kept) globalThis[g] = v; };
    const answer = (result) => { const unused = {}; for (const [k, q] of Object.entries(cur.replies)) { const left = q.length - (cur.used[k] ?? 0); if (left > 0) unused[k] = left; }
      return { result, calls: cur.calls, ...(Object.keys(unused).length ? { unused } : {}) }; };
    begin(); let later = false;
    try { const r = fn(...all); if (r && typeof r.then === 'function') { later = true; return r.then((v) => { end(); return answer(v); }, (e) => { end(); throw e; }); } return answer(r); } finally { if (!later) end(); }
  };
}

/** The source of the module that takes the place of an outside module: its default export and each named export are stand-ins.
 *  A named export X and the X read off the default are the same path, so `import { Pool }` and `pg.Pool` are noted alike. */
export function standInSource(label, names) {
  const ok = names.filter((n) => /^[A-Za-z_$][\w$]*$/.test(n) && n !== 'default');
  return [`const S = globalThis.__rdvOutside.standIn;`, `const whole = new Proxy(S(${JSON.stringify(label)}), { get(t, k) { return typeof k === 'string' && k !== 'then' ? S(k) : undefined; }, apply(t, self, a) { return S(${JSON.stringify(label)})(...a); }, construct(t, a) { return new (S(${JSON.stringify(label)}))(...a); } });`,
    'export default whole;', ...ok.map((n) => `export const ${n} = S(${JSON.stringify(n)});`), ''].join('\n');
}
