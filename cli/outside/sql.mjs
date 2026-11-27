// sql.mjs: treat one SQL query as a function whose answers come from a REAL
// PostgreSQL engine, run over small enumerated table states.
//
// Zero dependencies (node: builtins only). Everything reaches the engine over
// psql's STDIN, so `psql` may be local or `docker exec -i <name> psql ...`.
//
// Ground rule: this records evidence, so it must never report a wrong answer
// quietly. When something cannot be done faithfully it throws or rejects with
// a clear message instead of guessing.
//
// User SQL (the ddl and the query) is never lexed by psql: it is sent as ONE
// string literal and run with \gexec, so psql meta-commands (\! etc) and
// :variable interpolation inside user text are inert.

import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';

// ---------------------------------------------------------------------------
// Lexer. One pass that knows PostgreSQL's quoting: '...' (with ''), E'...'
// (backslash escapes), B'' X'' N'' U&'', "quoted idents", $tag$ dollar
// bodies $tag$, nested /* */ comments, -- comments, $n parameters.
// Tokens: { k: word|qident|string|dollar|param|num|op|punct, v, s, e, d }
// where v is lowercased for words, s/e are offsets, d is paren/bracket depth.
// ---------------------------------------------------------------------------

const ID_START = /[A-Za-z_\u0080-￿]/;
const ID_PART = /[A-Za-z0-9_$\u0080-￿]/;
const NUM = /(?:0[xX][0-9A-Fa-f_]+|0[oO][0-7_]+|0[bB][01_]+|(?:\d[\d_]*(?:\.[\d_]*)?|\.\d[\d_]*)(?:[eE][+-]?\d+)?)/y;
const DOLLAR_TAG = /\$(?:[A-Za-z_\u0080-￿][A-Za-z0-9_\u0080-￿]*)?\$/y;
const asciiLower = (s) => s.replace(/[A-Z]+/g, (m) => m.toLowerCase());

function sqlError(code, message) { const e = new Error(message); e.code = code; return e; }

// PostgreSQL's whitespace is exactly these five (scan.l: space [ \t\n\r\f]); it
// treats every byte >= 0x80 as an identifier character, so NBSP and the other
// Unicode spaces are NOT whitespace to it. Vertical tab became whitespace only
// in some server versions, and other control characters are not tokens at all,
// so text holding them is refused rather than lexed one way here and another
// way by the engine.
const PG_SPACE = (c) => c === ' ' || c === '\t' || c === '\n' || c === '\r' || c === '\f';
// eslint-disable-next-line no-control-regex
const BAD_CONTROL = /[\u0000-\u0008\u000b\u000e-\u001f\u007f]/;

function lex(sql) {
  if (typeof sql !== 'string') throw sqlError('RDV_SQL_LEX', 'SQL text must be a string');
  const bad = BAD_CONTROL.exec(sql);
  if (bad) throw sqlError('RDV_SQL_LEX', `SQL text holds control character U+${bad[0].charCodeAt(0).toString(16).padStart(4, '0').toUpperCase()} at offset ${bad.index}; PostgreSQL versions do not agree on how to read it`);
  if (!sql.isWellFormed()) throw sqlError('RDV_SQL_LEX', 'SQL text holds a lone UTF-16 surrogate, which cannot be sent faithfully');
  const out = [], n = sql.length;
  let i = 0, depth = 0;
  const push = (k, v, s, e) => {
    let d = depth;
    if (k === 'punct' && (v === '(' || v === '[')) depth++;
    else if (k === 'punct' && (v === ')' || v === ']')) d = depth = Math.max(0, depth - 1);
    out.push({ k, v, s, e, d });
  };
  const fail = (what, at) => { throw sqlError('RDV_SQL_LEX', `unterminated ${what} starting at offset ${at}`); };
  const readQuoted = (q, at, backslash) => { // returns [value, endOffset]
    let k = at + 1, val = '';
    for (;;) {
      if (k >= n) fail(q === "'" ? 'string literal' : 'quoted identifier', at);
      const ch = sql[k];
      if (backslash && ch === '\\') { val += sql[k + 1] ?? ''; k += 2; continue; }
      if (ch === q) { if (sql[k + 1] === q) { val += q; k += 2; continue; } return [val, k + 1]; }
      val += ch; k++;
    }
  };
  while (i < n) {
    const c = sql[i], d = sql[i + 1];
    if (PG_SPACE(c)) { i++; continue; }
    if (c === '-' && d === '-') { // ends at \n OR \r, as in PostgreSQL (non_newline [^\n\r])
      let j = i + 2; while (j < n && sql[j] !== '\n' && sql[j] !== '\r') j++;
      i = j; continue;
    }
    if (c === '/' && d === '*') {
      let lvl = 1, j = i + 2;
      while (j < n && lvl) {
        if (sql[j] === '/' && sql[j + 1] === '*') { lvl++; j += 2; }
        else if (sql[j] === '*' && sql[j + 1] === '/') { lvl--; j += 2; }
        else j++;
      }
      if (lvl) fail('block comment', i);
      i = j; continue;
    }
    // String literals, with their optional one-letter prefixes.
    let q = -1, bs = false;
    if (c === "'") q = i;
    else if ((c === 'E' || c === 'e') && d === "'") { q = i + 1; bs = true; }
    else if (/[BbXxNn]/.test(c) && d === "'") q = i + 1;
    else if ((c === 'U' || c === 'u') && d === '&' && (sql[i + 2] === "'" || sql[i + 2] === '"')) q = i + 2;
    if (q >= 0) {
      const [val, end] = readQuoted(sql[q], q, bs);
      push(sql[q] === '"' ? 'qident' : 'string', val, i, end); out.at(-1).x = q === i ? '' : asciiLower(c); i = end; continue;
    }
    if (c === '"') { const [val, end] = readQuoted('"', i, false); push('qident', val, i, end); i = end; continue; }
    if (c === '$') {
      if (/\d/.test(d ?? '')) {
        let k = i + 1; while (k < n && /\d/.test(sql[k])) k++;
        if (k < n && ID_PART.test(sql[k])) { // "$1abc": part of a longer token, not a parameter
          while (k < n && ID_PART.test(sql[k])) k++;
          // Older servers read "$1e'..'" as $1 then an E'' string (backslash escapes);
          // newer ones reject it. Where a quote follows, the two readings disagree
          // about where a string ends, so refuse.
          if (sql[k] === "'" || sql[k] === '"' || (sql[k] === '&' && (sql[k + 1] === "'" || sql[k + 1] === '"'))) {
            throw sqlError('RDV_SQL_LEX', `"${sql.slice(i, k)}" directly followed by a quote at offset ${i}: PostgreSQL versions disagree on how to read it`);
          }
          push('word', asciiLower(sql.slice(i, k)), i, k);
        } else push('param', Number(sql.slice(i + 1, k)), i, k);
        i = k; continue;
      }
      DOLLAR_TAG.lastIndex = i;
      const m = DOLLAR_TAG.exec(sql);
      if (m) {
        const close = sql.indexOf(m[0], i + m[0].length);
        if (close < 0) fail(`dollar-quoted text ${m[0]}`, i);
        push('dollar', sql.slice(i + m[0].length, close), i, close + m[0].length);
        i = close + m[0].length; continue;
      }
      push('op', '$', i, i + 1); i++; continue;
    }
    if (/\d/.test(c) || (c === '.' && /\d/.test(d ?? ''))) {
      NUM.lastIndex = i; const m = NUM.exec(sql);
      push('num', m[0], i, i + m[0].length); i += m[0].length; continue;
    }
    if (ID_START.test(c)) {
      let k = i + 1; while (k < n && ID_PART.test(sql[k])) k++;
      push('word', asciiLower(sql.slice(i, k)), i, k); i = k; continue;
    }
    if (c === ':' && d === ':') { push('op', '::', i, i + 2); i += 2; continue; }
    if ('()[],;.'.includes(c)) { push('punct', c, i, i + 1); i++; continue; }
    push('op', c, i, i + 1); i++;
  }
  return out;
}

const isW = (t, ...ws) => !!t && t.k === 'word' && ws.includes(t.v);
const isP = (t, p) => !!t && t.k === 'punct' && t.v === p;
const isIdent = (t) => !!t && (t.k === 'word' || t.k === 'qident');

// Index of the token closing the group opened at toks[i] ('(' or '[').
function closeOf(toks, i) {
  const want = toks[i].v === '(' ? ')' : ']';
  for (let j = i + 1; j < toks.length; j++) if (toks[j].d === toks[i].d && isP(toks[j], want)) return j;
  throw sqlError('RDV_SQL_LEX', `unbalanced "${toks[i].v}" at offset ${toks[i].s}`);
}

// Split tokens into top-level statements at ';'. A SQL-standard function body
// (BEGIN ATOMIC ... END) holds semicolons that do not end the statement.
// Only CREATE [OR REPLACE] FUNCTION/PROCEDURE can hold such a body: "begin atomic"
// anywhere else is ordinary names (a table "begin" aliased "atomic") and its
// semicolons end statements as usual.
const isRoutineHead = (cur) => isW(cur[0], 'create') && cur.slice(1, 4).some((t) => isW(t, 'function', 'procedure'));
function splitStatements(toks) {
  const out = []; let cur = [], atomic = false;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (!atomic && t.d === 0 && isW(t, 'begin') && isW(toks[i + 1], 'atomic') && isRoutineHead(cur)) atomic = true;
    else if (atomic && t.d === 0 && isW(t, 'end') && (isP(toks[i - 1], ';') || isW(toks[i - 1], 'atomic'))) atomic = false;
    if (isP(t, ';') && t.d === 0 && !atomic) { if (cur.length) out.push(cur); cur = []; continue; }
    cur.push(t);
  }
  if (atomic) throw sqlError('RDV_SQL_LEX', 'a BEGIN ATOMIC function body has no END');
  if (cur.length) out.push(cur);
  return out;
}

// Split toks[from..to) on commas at the given depth.
function splitTop(toks, from, to, depth) {
  const parts = []; let cur = [];
  for (let i = from; i < to; i++) {
    if (isP(toks[i], ',') && toks[i].d === depth) { parts.push(cur); cur = []; } else cur.push(toks[i]);
  }
  if (cur.length) parts.push(cur);
  return parts;
}

// A possibly schema-qualified name starting at toks[i]; keeps the bare last part.
function qname(toks, i) {
  if (!isIdent(toks[i])) return null;
  let name = toks[i].v;
  while (isP(toks[i + 1], '.') && isIdent(toks[i + 2])) { i += 2; name = toks[i].v; }
  return { name, next: i + 1 };
}

// Parse "WITH [RECURSIVE] name [(cols)] AS [NOT] [MATERIALIZED] (body) [SEARCH/CYCLE ...], ..."
// starting at toks[i] = WITH. Returns null when this WITH is not a CTE list
// (WITH ORDINALITY, WITH TIME ZONE, WITH (options), ...).
const STMT_START = ['select', 'insert', 'update', 'delete', 'values', 'table', 'merge', 'with'];
function withList(toks, i) {
  const base = toks[i].d; let j = i + 1;
  const recursive = isW(toks[j], 'recursive'); if (recursive) j++;
  const ctes = [];
  for (;;) {
    if (!isIdent(toks[j])) return null;
    const nameIdx = j++;
    if (isP(toks[j], '(')) j = closeOf(toks, j) + 1;
    if (!isW(toks[j], 'as')) return null;
    j++;
    if (isW(toks[j], 'not')) j++;
    if (isW(toks[j], 'materialized')) j++;
    if (!isP(toks[j], '(')) return null;
    const bodyEnd = closeOf(toks, j);
    ctes.push({ name: toks[nameIdx].v, nameIdx, bodyStart: j, bodyEnd });
    j = bodyEnd + 1;
    while (isW(toks[j], 'search', 'cycle')) {
      while (j < toks.length && toks[j].d >= base && !(toks[j].d === base && (isP(toks[j], ',') || isP(toks[j], '(') || isW(toks[j], ...STMT_START)))) j++;
    }
    if (isP(toks[j], ',') && toks[j].d === base) { j++; continue; }
    return { recursive, ctes, final: j };
  }
}

// What the statement is: kind of its final statement, RETURNING, outer ORDER BY.
function analyze(sql) {
  const toks = lex(sql);
  let params = 0;
  for (const t of toks) if (t.k === 'param') params = Math.max(params, t.v);
  const stmts = splitStatements(toks);
  const res = { toks, stmts, params, kind: 'other', returning: false, ordered: false, stmt: stmts[0] ?? [], finalIdx: 0, hasWith: false };
  if (stmts.length !== 1) return res;
  const st = stmts[0];
  let f = 0;
  for (;;) { // peel WITH lists and parentheses that wrap the whole rest
    if (isW(st[f], 'with')) {
      const w = withList(st, f); if (!w) return res;
      if (f === 0) { res.hasWith = true; res.finalIdx = w.final; }
      f = w.final; continue;
    }
    if (isP(st[f], '(') && closeOf(st, f) === st.length - 1) { f++; continue; }
    break;
  }
  const t = st[f];
  if (isP(t, '(') || isW(t, 'select', 'values', 'table')) res.kind = 'select';
  else if (isW(t, 'insert', 'update', 'delete')) res.kind = t.v;
  if (!t) return res;
  const base = t.d;
  for (let i = f; i < st.length; i++) {
    if (st[i].d !== base) continue;
    if (isW(st[i], 'returning')) res.returning = res.kind !== 'select';
    if (isW(st[i], 'order') && isW(st[i + 1], 'by') && st[i + 1].d === base) res.ordered = true;
  }
  // An ORDER BY inside INSERT ... SELECT does not order RETURNING rows.
  if (res.kind !== 'select') res.ordered = false;
  return res;
}

export function queryShape(query) {
  const a = analyze(query);
  return { kind: a.kind, returning: a.returning, ordered: a.ordered, params: a.params };
}

// ---------------------------------------------------------------------------
// Schema parser.
// ---------------------------------------------------------------------------

const TYPE_ALIASES = {
  int: 'integer', int4: 'integer', integer: 'integer', serial: 'integer', serial4: 'integer',
  int2: 'smallint', smallint: 'smallint', smallserial: 'smallint', serial2: 'smallint',
  int8: 'bigint', bigint: 'bigint', bigserial: 'bigint', serial8: 'bigint',
  bool: 'boolean', boolean: 'boolean', real: 'real', float4: 'real',
  float8: 'float8', 'double precision': 'float8', float: 'float8',
  decimal: 'numeric', numeric: 'numeric', dec: 'numeric',
  varchar: 'varchar', 'character varying': 'varchar', 'char varying': 'varchar',
  char: 'char', character: 'char', bpchar: 'char', text: 'text', citext: 'citext', name: 'text',
  timestamp: 'timestamp', 'timestamp without time zone': 'timestamp',
  timestamptz: 'timestamptz', 'timestamp with time zone': 'timestamptz',
  time: 'time', 'time without time zone': 'time', timetz: 'timetz', 'time with time zone': 'timetz',
  date: 'date', interval: 'interval', uuid: 'uuid', json: 'json', jsonb: 'jsonb', bytea: 'bytea',
  inet: 'inet', cidr: 'cidr', macaddr: 'macaddr', macaddr8: 'macaddr8', money: 'money',
  bit: 'bit', 'bit varying': 'varbit', varbit: 'varbit', xml: 'xml',
};
const SERIALS = new Set(['serial', 'serial4', 'serial2', 'serial8', 'smallserial', 'bigserial']);
const CONSTRAINT_WORDS = new Set(['constraint', 'not', 'null', 'default', 'primary', 'unique', 'references',
  'check', 'collate', 'generated', 'deferrable', 'initially', 'compression', 'storage']);

// Read a type from tokens: words (qualifier dropped), first (args), [] / ARRAY.
function readType(toks) {
  const words = []; let args = null, array = false;
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (isP(t, '(') || isP(t, '[')) {
      const end = closeOf(toks, i);
      if (t.v === '[') array = true;
      else if (!args) args = toks.slice(i + 1, end).filter((x) => x.k === 'num').map((x) => Number(x.v));
      i = end;
    } else if (isW(t, 'array')) array = true;
    else if (isP(t, '.')) words.pop();
    else if (isIdent(t)) words.push(t.v);
  }
  return { raw: words.join(' '), args: args ?? [], array };
}

function schemaError(msg) { return sqlError('RDV_SCHEMA', `parseSchema: ${msg}`); }

export function parseSchema(ddl) {
  const toks = lex(ddl);
  const enums = new Map(), domains = new Map(), tables = [], byName = new Map();
  const getTable = (name) => byName.get(name);

  // Skip USING INDEX TABLESPACE x / WITH (...) / INCLUDE (...) after a key or unique.
  const skipIndexParams = (st, i) => {
    for (;;) {
      if (isW(st[i], 'include', 'with') && isP(st[i + 1], '(')) i = closeOf(st, i + 1) + 1;
      else if (isW(st[i], 'using') && isW(st[i + 1], 'index') && isW(st[i + 2], 'tablespace')) i += 4;
      else return i;
    }
  };
  const colList = (st, i) => { // "(a, b)" at st[i] -> [names, next]
    if (!isP(st[i], '(')) throw schemaError(`expected a column list near offset ${st[i]?.s ?? 'end'}`);
    const end = closeOf(st, i);
    return [splitTop(st, i + 1, end, st[i].d + 1).map((p) => p[0].v), end + 1];
  };
  // REFERENCES t [(cols)] [MATCH x] [ON DELETE|UPDATE action [(cols)]]...
  const readReferences = (st, i) => {
    const q = qname(st, i); if (!q) throw schemaError('REFERENCES without a table name');
    i = q.next; let cols = null;
    if (isP(st[i], '(')) [cols, i] = colList(st, i);
    for (;;) {
      if (isW(st[i], 'match')) i += 2;
      else if (isW(st[i], 'on') && isW(st[i + 1], 'delete', 'update')) {
        i += 2;
        if (isW(st[i], 'no')) i += 2; else if (isW(st[i], 'set')) i += 2; else i += 1; // NO ACTION | SET NULL/DEFAULT | CASCADE | RESTRICT
        if (isP(st[i], '(')) i = closeOf(st, i) + 1;
      } else return { table: q.name, cols, next: i };
    }
  };
  // DEFERRABLE / NOT DEFERRABLE / INITIALLY x, shared by column and table constraints.
  const skipDeferral = (st, i) => {
    for (;;) {
      if (isW(st[i], 'deferrable')) i++;
      else if (isW(st[i], 'not') && isW(st[i + 1], 'deferrable')) i += 2;
      else if (isW(st[i], 'initially')) i += 2;
      else return i;
    }
  };

  // A table-level constraint (after an optional CONSTRAINT name). Returns true if handled.
  const tableConstraint = (table, el) => {
    let i = 0;
    if (isW(el[i], 'constraint')) i += 2;
    if (isW(el[i], 'primary') && isW(el[i + 1], 'key')) {
      const [cols] = colList(el, i + 2); table.primaryKey = cols;
      for (const c of cols) { const col = table.columns.find((x) => x.name === c); if (col) { col.primaryKey = true; col.notNull = true; } }
      return true;
    }
    if (isW(el[i], 'unique')) {
      i++; if (isW(el[i], 'nulls')) { i++; if (isW(el[i], 'not')) i++; i++; }
      const [cols] = colList(el, i); addUnique(table, cols); return true;
    }
    if (isW(el[i], 'foreign') && isW(el[i + 1], 'key')) {
      const [cols, j] = colList(el, i + 2);
      if (!isW(el[j], 'references')) throw schemaError(`FOREIGN KEY without REFERENCES in table "${table.name}"`);
      const r = readReferences(el, j + 1);
      table.foreignKeys.push({ columns: cols, table: r.table, refColumns: r.cols }); return true;
    }
    if (isW(el[i], 'check')) return true;
    // EXCLUDE is unreserved: "exclude text" is a column named exclude.
    if (isW(el[i], 'exclude') && (isW(el[i + 1], 'using') || isP(el[i + 1], '('))) return true;
    if (i > 0) throw schemaError(`unknown constraint in table "${table.name}" near offset ${el[i]?.s}`);
    return false;
  };
  const addUnique = (table, cols) => {
    if (!table.uniques.some((u) => u.join('\0') === cols.join('\0'))) table.uniques.push(cols);
    if (cols.length === 1) { const col = table.columns.find((x) => x.name === cols[0]); if (col) col.unique = true; }
  };

  const columnDef = (table, el) => {
    const name = el[0].v;
    let i = 1;
    while (i < el.length && !(el[i].d === el[0].d && isW(el[i], ...CONSTRAINT_WORDS))) i++;
    const ty = readType(el.slice(1, i));
    if (!ty.raw) throw schemaError(`column "${name}" in table "${table.name}" has no type`);
    const col = { name, type: null, notNull: false, primaryKey: false, unique: false, hasDefault: false, references: null, _type: ty };
    if (SERIALS.has(ty.raw) && !ty.array) { col.hasDefault = true; col.notNull = true; col.sequence = true; }
    while (i < el.length) {
      const t = el[i];
      if (isW(t, 'constraint')) i += 2;
      else if (isW(t, 'not') && isW(el[i + 1], 'null')) { col.notNull = true; i += 2; }
      else if (isW(t, 'null')) i++;
      else if (isW(t, 'default')) {
        col.hasDefault = true; const start = ++i; i++;
        while (i < el.length && !(el[i].d === el[0].d && isW(el[i], ...CONSTRAINT_WORDS))) i++;
        if (el.slice(start, i).some((x) => isW(x, 'nextval'))) col.sequence = true;
      } else if (isW(t, 'primary') && isW(el[i + 1], 'key')) {
        col.primaryKey = true; col.notNull = true; table.primaryKey = [name]; i = skipIndexParams(el, i + 2);
      } else if (isW(t, 'unique')) {
        i++; if (isW(el[i], 'nulls')) { i++; if (isW(el[i], 'not')) i++; i++; }
        col.unique = true; i = skipIndexParams(el, i);
      } else if (isW(t, 'references')) {
        const r = readReferences(el, i + 1);
        if (r.cols && r.cols.length !== 1) throw schemaError(`column "${name}" references ${r.cols.length} columns`);
        table.foreignKeys.push({ columns: [name], table: r.table, refColumns: r.cols }); i = r.next;
      } else if (isW(t, 'check')) {
        i = closeOf(el, i + 1) + 1; if (isW(el[i], 'no') && isW(el[i + 1], 'inherit')) i += 2;
      } else if (isW(t, 'generated')) {
        i++;
        if (isW(el[i], 'always')) i++; else if (isW(el[i], 'by') && isW(el[i + 1], 'default')) i += 2;
        if (!isW(el[i], 'as')) throw schemaError(`GENERATED without AS on column "${name}"`);
        i++;
        if (isW(el[i], 'identity')) {
          col.hasDefault = true; col.notNull = true; col.sequence = true; i++;
          if (isP(el[i], '(')) i = closeOf(el, i) + 1;
        } else if (isP(el[i], '(')) {
          // A stored generated column: the engine computes it, so no row may set it.
          col.hasDefault = true; col.generated = true; i = closeOf(el, i) + 1;
          if (isW(el[i], 'stored')) i++;
        } else throw schemaError(`cannot read GENERATED clause on column "${name}"`);
      } else if (isW(t, 'deferrable', 'initially') || (isW(t, 'not') && isW(el[i + 1], 'deferrable'))) i = skipDeferral(el, i);
      else if (isW(t, 'collate')) { const q = qname(el, i + 1); i = q ? q.next : i + 2; }
      else if (isW(t, 'compression', 'storage')) i += 2;
      else throw schemaError(`cannot read column "${name}" in table "${table.name}" near "${t.v}" (offset ${t.s})`);
    }
    return col;
  };

  const element = (table, el) => {
    if (!el.length) return;
    if (isW(el[0], 'like')) throw schemaError(`CREATE TABLE "${table.name}" (LIKE ...) is not supported`);
    if (tableConstraint(table, el)) return;
    if (!isIdent(el[0])) throw schemaError(`cannot read an element of table "${table.name}" at offset ${el[0].s}`);
    addColumn(table, columnDef(table, el));
  };
  const addColumn = (table, col) => { table.columns.push(col); if (col.unique) addUnique(table, [col.name]); };

  for (const st of splitStatements(toks)) {
    let i = 0;
    if (isW(st[0], 'create')) {
      i = 1;
      if (isW(st[i], 'or') && isW(st[i + 1], 'replace')) i += 2;
      if (isW(st[i], 'global', 'local')) i++;
      if (isW(st[i], 'temp', 'temporary', 'unlogged')) i++;
      if (isW(st[i], 'table')) {
        i++;
        if (isW(st[i], 'if') && isW(st[i + 1], 'not') && isW(st[i + 2], 'exists')) i += 3;
        const q = qname(st, i); if (!q) throw schemaError('CREATE TABLE without a name');
        i = q.next;
        if (!isP(st[i], '(')) throw schemaError(`CREATE TABLE "${q.name}" without a column list (OF / PARTITION OF / AS are not supported)`);
        const close = closeOf(st, i);
        if (st.slice(close + 1).some((t) => t.d === st[i].d && isW(t, 'inherits', 'as'))) throw schemaError(`CREATE TABLE "${q.name}" with INHERITS or AS is not supported`);
        if (byName.has(q.name)) throw schemaError(`table "${q.name}" is created twice`);
        const table = { name: q.name, columns: [], primaryKey: [], uniques: [], foreignKeys: [] };
        for (const el of splitTop(st, i + 1, close, st[i].d + 1)) element(table, el);
        tables.push(table); byName.set(table.name, table);
        continue;
      }
      if (isW(st[i], 'type')) {
        const q = qname(st, i + 1);
        if (q && isW(st[q.next], 'as') && isW(st[q.next + 1], 'enum') && isP(st[q.next + 2], '(')) {
          const end = closeOf(st, q.next + 2);
          enums.set(q.name, st.slice(q.next + 3, end).filter((t) => t.k === 'string').map((t) => t.v));
        }
        continue;
      }
      if (isW(st[i], 'domain')) {
        const q = qname(st, i + 1); if (!q) continue;
        let j = q.next; if (isW(st[j], 'as')) j++;
        let k = j; while (k < st.length && !(st[k].d === 0 && isW(st[k], ...CONSTRAINT_WORDS))) k++;
        const notNull = st.slice(k).some((t, x, a) => isW(t, 'not') && isW(a[x + 1], 'null'));
        domains.set(q.name, { type: readType(st.slice(j, k)), notNull });
        continue;
      }
      // CREATE UNIQUE INDEX ... ON t (plain columns): a uniqueness rule states must obey.
      if (isW(st[i], 'unique') && isW(st[i + 1], 'index')) {
        const on = st.findIndex((t) => isW(t, 'on'));
        if (on < 0) continue;
        let j = on + 1; if (isW(st[j], 'only')) j++;
        const q = qname(st, j); const table = q && getTable(q.name); if (!table) continue;
        j = q.next; if (isW(st[j], 'using')) j += 2;
        if (!isP(st[j], '(')) continue;
        const end = closeOf(st, j);
        const parts = splitTop(st, j + 1, end, st[j].d + 1);
        if (parts.every((p) => p.length === 1 && isIdent(p[0]))) addUnique(table, parts.map((p) => p[0].v));
        continue;
      }
      continue;
    }
    // ALTER TABLE: apply the simple structural actions; ignore ownership, RLS and the like.
    if (isW(st[0], 'alter') && isW(st[1], 'table')) {
      i = 2;
      if (isW(st[i], 'if') && isW(st[i + 1], 'exists')) i += 2;
      if (isW(st[i], 'only')) i++;
      const q = qname(st, i); if (!q) continue;
      const table = getTable(q.name); if (!table) continue;
      i = q.next; if (st[i]?.k === 'op' && st[i].v === '*') i++;
      if (isW(st[i], 'rename')) {
        if (isW(st[i + 1], 'to')) { byName.delete(table.name); table.name = st[i + 2].v; byName.set(table.name, table); }
        else {
          const j = isW(st[i + 1], 'column') ? i + 2 : i + 1;
          const col = table.columns.find((c) => c.name === st[j]?.v);
          if (col && isW(st[j + 1], 'to')) {
            const old = col.name; col.name = st[j + 2].v;
            const ren = (a) => a.map((c) => (c === old ? col.name : c));
            table.primaryKey = ren(table.primaryKey); table.uniques = table.uniques.map(ren);
            for (const fk of table.foreignKeys) fk.columns = ren(fk.columns);
            for (const t of tables) for (const fk of t.foreignKeys) if (fk.table === table.name && fk.refColumns) fk.refColumns = ren(fk.refColumns);
          }
        }
        continue;
      }
      for (const act of splitTop(st, i, st.length, 0)) {
        let j = 0;
        if (isW(act[j], 'add')) {
          j++;
          const isCol = isW(act[j], 'column'); if (isCol) j++;
          if (isCol || !tableConstraint(table, act.slice(j))) { if (isW(act[j], 'if')) j += 3; addColumn(table, columnDef(table, act.slice(j))); }
        } else if (isW(act[j], 'alter')) {
          j++; if (isW(act[j], 'column')) j++;
          const col = table.columns.find((c) => c.name === act[j]?.v); if (!col) continue;
          const rest = act.slice(j + 1);
          if (isW(rest[0], 'set') && isW(rest[1], 'not')) col.notNull = true;
          else if (isW(rest[0], 'drop') && isW(rest[1], 'not')) col.notNull = col.primaryKey;
          else if (isW(rest[0], 'set') && isW(rest[1], 'default')) { col.hasDefault = true; if (rest.some((x) => isW(x, 'nextval'))) col.sequence = true; }
          else if (isW(rest[0], 'drop') && isW(rest[1], 'default')) { col.hasDefault = !!col.generated; col.sequence = false; }
          else if (isW(rest[0], 'add') && isW(rest[1], 'generated')) { col.hasDefault = true; col.notNull = true; col.sequence = true; }
          else if (isW(rest[0], 'type') || (isW(rest[0], 'set') && isW(rest[1], 'data'))) {
            const from = isW(rest[0], 'type') ? 1 : 3;
            let k = from; while (k < rest.length && !isW(rest[k], 'using', 'collate')) k++;
            col._type = readType(rest.slice(from, k));
          }
        } else if (isW(act[j], 'drop') && (isW(act[j + 1], 'column') || isIdent(act[j + 1]))) {
          let k = j + 1; if (isW(act[k], 'column')) k++; if (isW(act[k], 'if')) k += 2;
          if (isW(act[j + 1], 'constraint')) continue; // dropping a rule only loosens it: states stay valid
          const name = act[k]?.v; table.columns = table.columns.filter((c) => c.name !== name);
          table.primaryKey = table.primaryKey.includes(name) ? [] : table.primaryKey;
          table.uniques = table.uniques.filter((u) => !u.includes(name));
          table.foreignKeys = table.foreignKeys.filter((fk) => !fk.columns.includes(name));
        }
      }
    }
  }

  // Resolve types (enum, domain, aliases) and foreign keys now that every statement is read.
  const resolveType = (col, ty, depth = 0) => {
    const dom = domains.get(ty.raw);
    if (dom && depth < 5) { if (dom.notNull) col.notNull = true; return resolveType(col, { ...dom.type, array: ty.array || dom.type.array }, depth + 1); }
    const arr = ty.array ? '[]' : '';
    if (enums.has(ty.raw)) { col.type = 'enum' + arr; col.values = [...enums.get(ty.raw)]; return; }
    const base = TYPE_ALIASES[ty.raw] ?? (ty.raw.startsWith('interval') ? 'interval' : ty.raw);
    col.type = base + arr;
    if ((base === 'varchar' || base === 'char') && ty.args.length) col.length = ty.args[0];
    if (base === 'char' && !ty.args.length) col.length = 1;
    if (base === 'numeric' && ty.args.length) { col.precision = ty.args[0]; col.scale = ty.args[1] ?? 0; }
    if (/^(timestamp|timestamptz|time|timetz)$/.test(base) && ty.args.length) col.precision = ty.args[0];
  };
  for (const t of tables) {
    for (const c of t.columns) { resolveType(c, c._type); delete c._type; }
    for (const fk of t.foreignKeys) {
      const parent = getTable(fk.table);
      if (!fk.refColumns) {
        if (!parent) { fk.refColumns = fk.columns.map(() => null); }
        else if (parent.primaryKey.length === fk.columns.length) fk.refColumns = [...parent.primaryKey];
        else throw schemaError(`foreign key ${t.name}(${fk.columns}) references "${fk.table}" whose primary key does not match`);
      }
      if (fk.refColumns.length !== fk.columns.length) throw schemaError(`foreign key ${t.name}(${fk.columns}) has a column count that does not match its reference`);
      fk.columns.forEach((c, k) => {
        const col = t.columns.find((x) => x.name === c);
        if (!col) throw schemaError(`foreign key names unknown column "${c}" in table "${t.name}"`);
        col.references = { table: fk.table, column: fk.refColumns[k] };
      });
    }
    for (const c of t.primaryKey) if (!t.columns.some((x) => x.name === c)) throw schemaError(`primary key names unknown column "${c}" in table "${t.name}"`);
  }
  return { tables };
}

// ---------------------------------------------------------------------------
// tablesIn: which schema tables a query reads or writes.
// ---------------------------------------------------------------------------

const FROMISH = ['from', 'join', 'into', 'update', 'table', 'only', 'using', 'references', 'truncate'];

export function tablesIn(query, schema) {
  const toks = lex(query);
  const names = new Set(schema.tables.map((t) => t.name));
  // Every CTE in the query, with the token range where its name shadows a table.
  const ctes = [], defIdx = new Set();
  toks.forEach((t, i) => {
    if (!isW(t, 'with')) return;
    const w = withList(toks, i); if (!w) return;
    let scopeEnd = i; while (scopeEnd < toks.length && toks[scopeEnd].d >= t.d && !(isP(toks[scopeEnd], ';') && toks[scopeEnd].d === 0)) scopeEnd++;
    for (const c of w.ctes) { ctes.push({ ...c, recursive: w.recursive, scopeEnd }); defIdx.add(c.nameIdx); }
  });
  const found = new Set();
  toks.forEach((t, i) => {
    if (!isIdent(t) || defIdx.has(i) || !names.has(t.v)) return;
    if (isP(toks[i - 1], '.')) { // x.name: a table only when x is a schema in a FROM-like position
      const before = toks[i - 3];
      if (!(isW(before, ...FROMISH) || isP(before, ','))) return;
    }
    const shadowed = ctes.some((c) => c.name === t.v && i < c.scopeEnd &&
      (i > c.bodyEnd || (c.recursive && i >= c.bodyStart)));
    if (!shadowed) found.add(t.v);
  });
  return schema.tables.filter((t) => found.has(t.name)).map((t) => t.name);
}

// ---------------------------------------------------------------------------
// Literals and parameter binding.
// ---------------------------------------------------------------------------

// A standard-conforming string literal: only ' is special and it is doubled,
// so no value can end the literal early. NUL bytes and lone surrogates cannot
// be sent faithfully (Postgres text rejects NUL; UTF-8 would mangle a lone
// surrogate), so they are refused rather than altered.
function quote(s) {
  if (s.includes('\u0000')) throw sqlError('RDV_LITERAL', 'a string with a NUL character cannot be stored in PostgreSQL text');
  if (!s.isWellFormed()) throw sqlError('RDV_LITERAL', 'a string with a lone UTF-16 surrogate cannot be sent faithfully');
  return "'" + s.replaceAll("'", "''") + "'";
}
const wrapNeg = (s) => (s.startsWith('-') ? `(${s})` : s); // so "5-$1" never becomes the comment "5--1"
// -0 keeps its sign: float columns store it ("-0"), integer and numeric read it as 0.
function numText(n) {
  if (!Number.isFinite(n)) return null;
  return Object.is(n, -0) ? '-0' : String(n);
}
function jsonText(v) {
  const s = JSON.stringify(v);
  if (s === undefined) throw sqlError('RDV_LITERAL', `value of type ${typeof v} has no JSON form`);
  return s;
}
// PostgreSQL array text: {"a","b",NULL,{"nested"}}; every non-null scalar is quoted.
function arrayText(arr) {
  return '{' + arr.map((x) => {
    if (x === null || x === undefined) return 'NULL';
    if (Array.isArray(x)) return arrayText(x);
    let s;
    if (typeof x === 'string') s = x;
    else if (typeof x === 'number') { s = numText(x) ?? (Number.isNaN(x) ? 'NaN' : x > 0 ? 'Infinity' : '-Infinity'); }
    else if (typeof x === 'boolean' || typeof x === 'bigint') s = String(x);
    else if (x instanceof Date) s = x.toISOString();
    else s = jsonText(x);
    return '"' + s.replace(/[\\"]/g, '\\$&') + '"';
  }).join(',') + '}';
}

export function literal(value, type) {
  const t = type == null ? null : String(type).toLowerCase();
  if (value === null || value === undefined) return 'NULL';
  if (t === 'json' || t === 'jsonb') return quote(jsonText(value));
  if (t && t.endsWith('[]')) {
    if (Array.isArray(value)) return quote(arrayText(value));
    if (typeof value === 'string') return quote(value); // already in array text form
    throw sqlError('RDV_LITERAL', `an array column (${t}) needs an array value`);
  }
  const textual = t && /^(text|varchar|char|citext|enum|uuid|date|time|timetz|timestamp|timestamptz|interval|inet|cidr|macaddr|bytea)$/.test(t);
  switch (typeof value) {
    case 'boolean': return textual ? quote(String(value)) : value ? 'TRUE' : 'FALSE';
    case 'bigint': return textual ? quote(value.toString()) : wrapNeg(value.toString());
    case 'number': {
      const s = numText(value);
      if (s === null) return quote(Number.isNaN(value) ? 'NaN' : value > 0 ? 'Infinity' : '-Infinity');
      // Unquoted, -0 is the integer expression -(0) and loses its sign.
      return textual || Object.is(value, -0) ? quote(s) : wrapNeg(s);
    }
    case 'string': return quote(value);
    case 'object': {
      if (value instanceof Date) {
        if (Number.isNaN(value.getTime())) throw sqlError('RDV_LITERAL', 'invalid Date');
        return quote(value.toISOString());
      }
      if (value instanceof Uint8Array) return quote('\\x' + Buffer.from(value).toString('hex'));
      if (Array.isArray(value)) return quote(arrayText(value));
      return quote(jsonText(value));
    }
    default: throw sqlError('RDV_LITERAL', `cannot write a ${typeof value} as SQL`);
  }
}

export function bindParams(query, params = []) {
  const toks = lex(query);
  let out = '', at = 0;
  for (const t of toks) {
    if (t.k !== 'param') continue;
    if (t.v < 1 || t.v > params.length || params[t.v - 1] === undefined) {
      throw sqlError('RDV_PARAM_MISSING', `query uses $${t.v} but no value was given for it`);
    }
    // A space when glued to the previous token, so "u&$1" never becomes the U&'' string u&'...'.
    const glued = query[t.s - 1] === '&';
    out += query.slice(at, t.s) + (glued ? ' ' : '') + literal(params[t.v - 1]);
    at = t.e;
  }
  return out + query.slice(at);
}

// ---------------------------------------------------------------------------
// Canonical JSON and faithful number reading.
// ---------------------------------------------------------------------------

export function sortedJson(value) {
  if (Array.isArray(value)) return '[' + value.map((v) => (v === undefined ? 'null' : sortedJson(v))).join(',') + ']';
  if (value && typeof value === 'object') {
    return '{' + Object.keys(value).sort().filter((k) => value[k] !== undefined)
      .map((k) => JSON.stringify(k) + ':' + sortedJson(value[k])).join(',') + '}';
  }
  if (Object.is(value, -0)) return '-0'; // JSON.stringify(-0) is "0": the sign would vanish from evidence
  const s = JSON.stringify(value);
  if (s === undefined) throw sqlError('RDV_JSON', `cannot write ${typeof value} as JSON`);
  return s;
}

// Decimal text -> "sign digits e exponent" with no redundant zeros, so two
// spellings of the same value compare equal ("1.50" and "1.5").
function decimalKey(s) {
  const m = /^(-?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(s);
  if (!m) return s;
  let digits = (m[2] + (m[3] ?? '')).replace(/^0+/, '');
  let exp = Number(m[4] ?? 0) - (m[3] ?? '').length;
  if (!digits) return '0';
  const trail = digits.length - digits.replace(/0+$/, '').length;
  digits = digits.slice(0, digits.length - trail); exp += trail;
  return `${m[1]}${digits}e${exp}`;
}

// Postgres json gives numeric/bigint values as JSON numbers. A JS number holds
// them exactly only up to ~15-17 significant digits. When the double does not
// stand for the same decimal value the engine wrote (a bigint past 2^53, a
// numeric with many digits), the exact text is kept as a STRING instead of a
// silently rounded number. Trailing zeros of a numeric's scale (1.50) are not
// kept: 1.50 reads as 1.5, the same value.
function parseEngineJson(text) {
  return JSON.parse(text, (key, v, ctx) => {
    if (typeof v !== 'number') return v;
    const src = ctx?.source;
    if (src === undefined) return v; // engines without source access: plain number
    return decimalKey(src) === decimalKey(String(v)) ? v : src;
  });
}

// ---------------------------------------------------------------------------
// Table states.
// ---------------------------------------------------------------------------

// Tables in parent-first order (FK parents before children), stable on schema
// order; tables unknown to the schema go last in the given order.
function parentFirst(schema, names) {
  const byName = new Map(schema.tables.map((t) => [t.name, t]));
  const want = new Set(names), order = [], mark = new Map();
  const visit = (n, path) => {
    if (mark.get(n) === 2) return;
    if (mark.get(n) === 1) throw sqlError('RDV_FK_CYCLE', `foreign keys form a cycle: ${[...path, n].join(' -> ')}`);
    mark.set(n, 1);
    for (const fk of byName.get(n)?.foreignKeys ?? []) if (fk.table !== n && want.has(fk.table)) visit(fk.table, [...path, n]);
    mark.set(n, 2); order.push(n);
  };
  for (const t of schema.tables) if (want.has(t.name)) visit(t.name, []);
  for (const n of names) if (!byName.has(n) && !order.includes(n)) order.push(n);
  return order;
}

const QUOTEY = 'it\'s "q" \\ ünï 漢字 🙂';
const LONG = 'z'.repeat(200);
// Per type: [ordinary, zero-ish, negative/early, large/late].
function sampleValues(col, where) {
  const t = col.type;
  if (t.endsWith('[]')) {
    const el = sampleValues({ ...col, type: t.slice(0, -2) }, where);
    return [[el[0]], [], [el[2]], [el[1], null, el[3]]];
  }
  const cut = (s) => (col.length ? Array.from(s).slice(0, col.length).join('') : s);
  const late = (p, suffix) => `9999-12-31T23:59:59${p != null && p < 6 ? '' : '.999999'}${suffix}`;
  switch (t) {
    case 'integer': return col.sequence ? [1, 1, 2, 1000] : [1, 0, -1, 2147483647];
    case 'smallint': return col.sequence ? [1, 1, 2, 1000] : [1, 0, -1, 32767];
    // 2^53-1: the largest bigint a JS number holds exactly.
    case 'bigint': return col.sequence ? [1, 1, 2, 1000] : [1, 0, -1, 9007199254740991];
    case 'numeric': {
      if (col.precision == null) return ['12.5', '0', '-1.5', '123456789012345678901234567890.123456789'];
      const int = col.precision - col.scale, sc = col.scale;
      if (int < 1) throw sqlError('RDV_STATES', `numeric(${col.precision},${sc}) on ${where} has no integer digits; cannot pick values`);
      const frac = (d) => (sc > 0 ? '.' + d : '');
      return [(int >= 2 ? '12' : '1') + frac('5'), '0', '-1' + frac('5'), '9'.repeat(int) + (sc > 0 ? '.' + '9'.repeat(sc) : '')];
    }
    case 'real': return [2.5, 0, -1.5, 1e30];
    case 'float8': return [2.5, 0, -1.5, 1e300];
    case 'money': return ['12.34', '0', '-1.5', '1000000'];
    case 'text': case 'varchar': case 'char': case 'citext': return ['alpha', '', QUOTEY, LONG].map(cut);
    case 'boolean': return [true, false, true, false];
    case 'enum': { const v = col.values; return [v[0], v[0], v[v.length - 1], v[1 % v.length]]; }
    case 'date': return ['2024-01-15', '1970-01-01', '0001-01-01', '9999-12-31'];
    case 'timestamp': return ['2024-01-15T10:30:00', '1970-01-01T00:00:00', '0001-01-01T00:00:00', late(col.precision, '')];
    case 'timestamptz': return ['2024-01-15T10:30:00Z', '1970-01-01T00:00:00Z', '0001-01-01T00:00:00Z', late(col.precision, 'Z')];
    case 'time': return ['10:30:00', '00:00:00', '00:00:01', col.precision != null && col.precision < 6 ? '23:59:59' : '23:59:59.999999'];
    case 'timetz': return ['10:30:00+00', '00:00:00+00', '00:00:01-12', '23:59:59+14'];
    case 'interval': return ['1 day', '0 seconds', '-1 days', '1000 years'];
    case 'uuid': return ['11111111-1111-1111-1111-111111111111', '00000000-0000-0000-0000-000000000000', '00000000-0000-0000-0000-000000000001', 'ffffffff-ffff-ffff-ffff-ffffffffffff'];
    case 'json': case 'jsonb': return [{ a: 1 }, {}, { n: -1, s: QUOTEY }, [1, 'x', null, true]];
    case 'bytea': return ['\\x01', '\\x', '\\x00ff', '\\xdeadbeef'];
    case 'inet': return ['192.168.0.1', '0.0.0.0', '::1', '255.255.255.255'];
    case 'cidr': return ['10.0.0.0/8', '0.0.0.0/0', '::1/128', '192.168.0.0/16'];
    case 'macaddr': return ['08:00:2b:01:02:03', '00:00:00:00:00:00', '01:23:45:67:89:ab', 'ff:ff:ff:ff:ff:ff'];
    default: throw sqlError('RDV_STATES', `no sample values for type "${t}" (${where})`);
  }
}

const NO_EQUALITY = new Set(['json', 'xml']);

// Rows for one table given its variant and the rows already built for its parents.
function buildRows(table, variant, built) {
  if (variant === 'empty') return { rows: [], desc: 'empty' };
  const cols = table.columns.filter((c) => !c.generated);
  const keyCols = new Set([...table.primaryKey, ...table.uniques.flat()]);
  const fkOf = new Map(); // column -> { fk, k }
  table.foreignKeys.forEach((fk) => fk.columns.forEach((c, k) => fkOf.set(c, { fk, k })));
  const nullable = (c) => !c.notNull && !c.primaryKey;
  const fkNullable = (fk) => fk.columns.every((c) => nullable(cols.find((x) => x.name === c) ?? { notNull: true }));
  // Parent rows each FK may point at: those whose referenced columns are all non-null.
  const parentRows = new Map();
  for (const fk of table.foreignKeys) {
    if (fk.table === table.name) continue;
    const p = built[fk.table];
    if (!p) throw sqlError('RDV_STATES', `table "${table.name}" references "${fk.table}", which is not in the state`);
    const ok = p.rows.filter((r) => fk.refColumns.every((rc) => r[rc] !== null && r[rc] !== undefined));
    if (!ok.length && !(variant === 'nulls' ? fkNullable(fk) : false)) {
      return { rows: [], desc: p.rows.length ? 'empty (no parent row to point at)' : 'empty (parent empty)', forced: true };
    }
    parentRows.set(fk, ok);
  }
  const n = variant === 'three' ? 3 : 1;
  // One non-key, non-FK column with equality gets a duplicated value in the three-row variant.
  const dupCol = variant === 'three'
    ? cols.find((c) => !keyCols.has(c.name) && !fkOf.has(c.name) && !NO_EQUALITY.has(c.type) && c.type !== 'boolean')?.name
    : undefined;
  const PATTERNS = [[0, 0, 1], [0, 1, 0], [1, 0, 0]];
  const fkIndex = new Map(table.foreignKeys.filter((fk) => fk.table !== table.name).map((fk, k) => [fk, k]));
  // An FK whose columns alone are unique must point at distinct parents.
  const aloneUnique = (fk) => [table.primaryKey, ...table.uniques].some((u) => u.length && u.every((c) => fk.columns.includes(c)));
  const rows = [];
  for (let i = 0; i < n; i++) {
    const row = {};
    for (const c of cols) {
      const f = fkOf.get(c.name);
      if (f && f.fk.table !== table.name) {
        const opts = parentRows.get(f.fk);
        if (variant === 'nulls' && fkNullable(f.fk)) { row[c.name] = null; continue; }
        if (!opts.length) { row[c.name] = null; continue; }
        const pat = aloneUnique(f.fk) ? [0, 1, 2] : PATTERNS[fkIndex.get(f.fk) % 3];
        row[c.name] = opts[pat[i] % opts.length][f.fk.refColumns[f.k]];
        continue;
      }
      if (f) continue; // self reference: filled below
      if (variant === 'nulls' && nullable(c)) { row[c.name] = null; continue; }
      const vals = sampleValues(c, `${table.name}.${c.name}`);
      const slot = variant === 'three' ? (c.name === dupCol && i === 2 ? 1 : i + 1) : 0;
      row[c.name] = vals[slot];
    }
    rows.push(row);
  }
  // Self references: row 0 points at nothing when allowed (else at itself), row i at row i-1.
  for (const fk of table.foreignKeys.filter((x) => x.table === table.name)) {
    rows.forEach((row, i) => {
      const target = i === 0 ? (fkNullable(fk) ? null : row) : rows[i - 1];
      fk.columns.forEach((c, k) => { row[c] = target ? target[fk.refColumns[k]] : null; });
    });
  }
  // Drop rows that would break a primary key or unique rule (e.g. a unique boolean).
  const sets = [table.primaryKey, ...table.uniques].filter((u) => u.length);
  const seen = sets.map(() => new Set());
  const kept = rows.filter((r) => {
    const keys = sets.map((u) => (u.some((c) => r[c] === null) ? null : sortedJson(u.map((c) => r[c]))));
    if (keys.some((k, x) => k !== null && seen[x].has(k))) return false;
    keys.forEach((k, x) => k !== null && seen[x].add(k));
    return true;
  });
  const words = ['empty', 'one row', 'two rows', 'three rows'];
  const desc = variant === 'nulls' ? 'one row, nullable columns null' : words[kept.length];
  return { rows: kept, desc };
}

export function enumerateStates(schema, tableNames, { cap = 48 } = {}) {
  const byName = new Map(schema.tables.map((t) => [t.name, t]));
  const closure = new Set(), stack = [...tableNames];
  while (stack.length) {
    const n = stack.pop();
    if (closure.has(n)) continue;
    const t = byName.get(n);
    if (!t) throw sqlError('RDV_STATES', `table "${n}" is not in the schema`);
    closure.add(n);
    for (const fk of t.foreignKeys) {
      if (!byName.has(fk.table)) throw sqlError('RDV_STATES', `table "${n}" references "${fk.table}", which the schema does not define`);
      stack.push(fk.table);
    }
  }
  const order = parentFirst(schema, [...closure]);
  const variantsOf = (n) => {
    const t = byName.get(n);
    const anyNullable = t.columns.some((c) => !c.generated && !c.notNull && !c.primaryKey);
    return anyNullable ? ['empty', 'one', 'nulls', 'three'] : ['empty', 'one', 'three'];
  };
  const build = (assign) => {
    const built = {}, parts = [];
    for (const n of order) { built[n] = buildRows(byName.get(n), assign[n], built); parts.push(`${n}: ${built[n].desc}`); }
    const state = {}; for (const n of order) state[n] = built[n].rows;
    return { label: parts.join('; '), state };
  };
  const assigns = [];
  assigns.push(Object.fromEntries(order.map((n) => [n, 'empty'])));
  const base = Object.fromEntries(order.map((n) => [n, 'three']));
  assigns.push(base);
  for (const n of order) for (const v of variantsOf(n)) if (v !== 'three') assigns.push({ ...base, [n]: v });
  const product = order.reduce((p, n) => p * variantsOf(n).length, 1);
  if (product <= cap) {
    let combos = [{}];
    for (const n of order) combos = combos.flatMap((c) => variantsOf(n).map((v) => ({ ...c, [n]: v })));
    assigns.push(...combos);
  }
  const out = [], seen = new Set();
  for (const a of assigns) {
    const s = build(a); const key = sortedJson(s.state);
    if (!seen.has(key)) { seen.add(key); out.push(s); }
  }
  return out;
}

// ---------------------------------------------------------------------------
// Running against the engine.
// ---------------------------------------------------------------------------

const quoteIdent = (s) => '"' + String(s).replaceAll('"', '""') + '"';
let runCounter = 0;

const WINDOWS = process.platform === 'win32';
const unixLines = (t) => (WINDOWS ? t.replace(/\r\n/g, '\n') : t);
// Spawn psql, feed the script on stdin, collect output. Never rejects.
function spawnPsql(psql, script, timeoutMs) {
  return new Promise((resolve) => {
    if (!Array.isArray(psql) || !psql.length) { resolve({ spawnError: new Error('psql must be a non-empty argv array') }); return; }
    let child;
    try {
      // on Windows psql has no /dev/null, writes its lines ending \r\n, and takes the console's code page unless it is told UTF-8
      child = spawn(psql[0], psql.slice(1), { stdio: ['pipe', 'pipe', 'pipe'], env: { PGCONNECT_TIMEOUT: '10', ...process.env, PSQLRC: WINDOWS ? 'NUL' : '/dev/null', PGCLIENTENCODING: 'UTF8' } });
    } catch (err) { resolve({ spawnError: err }); return; }
    const out = [], err = [];
    let timedOut = false, done = false;
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, timeoutMs);
    const finish = (r) => { if (done) return; done = true; clearTimeout(timer); resolve(r); };
    child.stdout.on('data', (b) => out.push(b));
    child.stderr.on('data', (b) => err.push(b));
    child.stdin.on('error', () => {}); // psql may exit before reading everything (e.g. no connection)
    child.on('error', (e) => finish({ spawnError: e }));
    child.on('close', (code, signal) => finish({
      code, signal, timedOut,
      // values come back as JSON, where a line break inside a value is written \\n: a raw \r\n is only ever psql ending a line
      stdout: unixLines(Buffer.concat(out).toString('utf8')), stderr: unixLines(Buffer.concat(err).toString('utf8')),
    }));
    child.stdin.end(script, 'utf8');
  });
}

// Settings first, so a user's psqlrc cannot change the output shape.
function preamble(nonce) {
  return [
    '\\set QUIET on', '\\set ON_ERROR_STOP on', '\\set VERBOSITY verbose', '\\set ECHO none',
    '\\pset pager off', '\\pset format unaligned', '\\pset tuples_only on', '\\pset footer off',
    '\\timing off', '\\encoding UTF8', `\\echo @@rdv:${nonce}:ready`,
  ];
}

// Run a script, split stdout into marked sections, and turn failures into errors.
async function runScript(psql, lines, nonce, timeoutMs) {
  const r = await spawnPsql(psql, lines.join('\n') + '\n', timeoutMs);
  if (r.spawnError) throw sqlError('ENGINE_UNREACHABLE', `could not start ${psql?.[0]}: ${r.spawnError.message}`);
  const sections = [];
  const prefix = `@@rdv:${nonce}:`;
  for (const line of r.stdout.split('\n')) {
    if (line.startsWith(prefix)) sections.push({ name: line.slice(prefix.length), lines: [] });
    else if (sections.length) sections.at(-1).lines.push(line);
  }
  const connected = sections.length > 0;
  const stderrHead = r.stderr.trim().split('\n').slice(0, 3).join(' | ');
  if (r.timedOut) throw sqlError('ENGINE_TIMEOUT', `the engine did not answer within ${timeoutMs} ms${connected ? '' : ' (never connected)'}; psql was killed`);
  if (!connected) throw sqlError('ENGINE_UNREACHABLE', `no database answered: ${stderrHead || `psql exited with ${r.code}`}`);
  const last = sections.at(-1).name;
  // psql exits non-zero on the first error (ON_ERROR_STOP); stderr is trusted
  // only then, and its LAST error block is the one that stopped the run (a
  // warning raised earlier could contain error-like text).
  if (r.code !== 0) {
    const m = [...r.stderr.matchAll(/(?:^|\n)[^\n]*?(ERROR|FATAL|PANIC):\s+([0-9A-Z]{5}): ([^\n]*)/g)].at(-1);
    const e = m ? sqlError(m[2], m[3]) : sqlError('ENGINE_FAILED', `psql exited with ${r.code} during "${last}": ${stderrHead}`);
    const rest = m ? r.stderr.slice(m.index) : '';
    const detail = /\nDETAIL:\s+([^\n]*)/.exec(rest); if (detail) e.detail = detail[1];
    const hint = /\nHINT:\s+([^\n]*)/.exec(rest); if (hint) e.hint = hint[1];
    e.step = last;
    if (e.code === '57014' && /statement timeout/.test(e.message)) { e.code = 'ENGINE_TIMEOUT'; }
    throw e;
  }
  return sections;
}

export async function engineVersion(psql) {
  const nonce = randomBytes(6).toString('hex');
  const sections = await runScript(psql, [...preamble(nonce), `SELECT current_setting('server_version');`, `\\echo @@rdv:${nonce}:done`], nonce, 20000);
  const v = sections.find((s) => s.name === 'ready')?.lines.find((l) => l.trim());
  if (!v) throw sqlError('ENGINE_FAILED', 'the server did not report its version');
  return `PostgreSQL ${v.trim().split(/\s+/)[0]}`;
}

// Refuse statements that would end, nest or escape our always-rolled-back transaction.
function guardStatements(stmts, what) {
  for (const st of stmts) {
    const w = st[0];
    if (isW(w, 'begin', 'start', 'commit', 'end', 'rollback', 'abort', 'savepoint', 'release') ||
        (isW(w, 'prepare') && isW(st[1], 'transaction')) ||
        (isW(w, 'copy') && st.some((t) => isW(t, 'stdin', 'stdout')))) {
      throw sqlError('RDV_UNSAFE_SQL', `${what} contains "${w.v.toUpperCase()}"; transaction control and COPY through psql are not allowed (the run is always one rolled-back transaction)`);
    }
  }
}

// The scratch schema stands in for "public": a qualifier public.x (as pg_dump
// writes everywhere) is pointed at the scratch schema, outside strings and
// comments, so nothing is created in or read from the real public schema.
//
// Beyond the plain qualifier, the schema is named in three other ways, and each
// is either retargeted or refused:
// - bare "public" where it names the schema: after SCHEMA (ON SCHEMA public,
//   SET SCHEMA public, CREATE EXTENSION .. SCHEMA public) and in a statement
//   about search_path (SET search_path = public, a function's SET clause).
//   Elsewhere a bare public is a column, an alias or the PUBLIC role, and stays.
// - a string that is exactly a relation name 'public.x' where the engine reads
//   it as one ('...'::regclass, nextval('...') and the like, as pg_dump writes):
//   retargeted. The same shape anywhere else is refused, as is a string
//   naming public in a search_path statement.
// - a dollar-quoted SQL or PL/pgSQL routine body: retargeted by the same rules,
//   recursively. Any other dollar body naming public is refused.
// What lexing cannot see (a name built at run time) is caught by the gate in
// runQuery: the run refuses to start while the real public schema holds any
// table, view, sequence or routine, so nothing there can be read or advanced.
const RELNAME_STR = /^(?:"public"|public)\.("(?:[^"]|"")+"|[A-Za-z_\u0080-￿][A-Za-z0-9_$\u0080-￿]*)$/i;
const RELNAME_FNS = new Set(['nextval', 'currval', 'setval', 'to_regclass', 'pg_get_serial_sequence', 'pg_relation_size',
  'pg_total_relation_size', 'pg_table_size', 'pg_indexes_size', 'has_table_privilege', 'has_sequence_privilege']);
function retargetPublic(sql, schemaIdent, what = 'the SQL') {
  const toks = lex(sql);
  const edits = []; // [start, end, text]
  const refuse = (construct, t) => {
    throw sqlError('RDV_UNSUPPORTED', `${what} names the public schema inside ${construct} at offset ${t.s}; ` +
      'it would reach the real public schema instead of the scratch one. Qualify the name outside the string, or drop the qualifier');
  };
  for (const st of splitStatements(toks)) {
    const grant = isW(st[0], 'grant', 'revoke') || (isW(st[0], 'alter') && isW(st[1], 'default') && isW(st[2], 'privileges'));
    const searchPath = st.some((t) => (isIdent(t) && t.v === 'search_path') || ((t.k === 'string' || t.k === 'dollar') && /search_path/i.test(t.v)));
    const routine = isRoutineHead(st) || isW(st[0], 'do');
    let lang = isW(st[0], 'do') ? 'plpgsql' : null;
    st.forEach((t, i) => { if (isW(t, 'language') && st[i + 1]) lang = asciiLower(String(st[i + 1].v)); });
    st.forEach((t, i) => {
      const prev = st[i - 1], next = st[i + 1];
      if (isIdent(t) && t.v === 'public') {
        if (isP(prev, '.')) return;
        if (isP(next, '.') || isW(prev, 'schema') || (searchPath && !grant)) edits.push([t.s, t.e, schemaIdent]);
        return;
      }
      if (t.k === 'string' && routine && isW(prev, 'as') && t.x === '' && /public/i.test(t.v)) { // AS '...' body
        if (lang !== 'sql' && lang !== 'plpgsql') refuse(`a ${lang ?? 'non-SQL'} routine body`, t);
        let body;
        try { body = retargetPublic(t.v, schemaIdent, `${what} (routine body)`); } catch (e) {
          if (e.code === 'RDV_UNSUPPORTED') throw e;
          refuse('a routine body that cannot be read', t);
        }
        edits.push([t.s, t.e, quote(body)]);
        return;
      }
      if (t.k === 'string' || (t.k === 'dollar' && !routine)) {
        const m = RELNAME_STR.exec(t.v);
        if (m) {
          const cast = st[i + 1]?.k === 'op' && st[i + 1].v === '::' &&
            (isW(st[i + 2], 'regclass') || (isW(st[i + 2], 'pg_catalog') && isP(st[i + 3], '.') && isW(st[i + 4], 'regclass')));
          const fnArg = isP(prev, '(') && isW(st[i - 2], ...RELNAME_FNS);
          if ((cast || fnArg) && t.k === 'string') edits.push([t.s, t.e, quote(`${schemaIdent}.${m[1]}`)]);
          else refuse(t.k === 'string' ? 'a string literal' : 'a dollar-quoted string', t);
        } else if (searchPath && /(^|[^A-Za-z0-9_$])"?public"?([^A-Za-z0-9_$]|$)/i.test(t.v)) refuse('a search_path string', t);
        return;
      }
      if (t.k === 'dollar' && /public/i.test(t.v)) {
        if (lang !== 'sql' && lang !== 'plpgsql') refuse(`a ${lang ?? 'non-SQL'} routine body`, t);
        const tagLen = (t.e - t.s - t.v.length) / 2;
        const tag = sql.slice(t.s, t.s + tagLen);
        let body;
        try { body = retargetPublic(t.v, schemaIdent, `${what} (routine body)`); } catch (e) {
          if (e.code === 'RDV_UNSUPPORTED') throw e;
          refuse('a routine body that cannot be read', t);
        }
        if (body.includes(tag)) refuse('a routine body', t);
        edits.push([t.s, t.e, tag + body + tag]);
      }
    });
  }
  let out = '', at = 0;
  for (const [s, e, text] of edits.sort((x, y) => x[0] - y[0])) { out += sql.slice(at, s) + text; at = e; }
  return out + sql.slice(at);
}

const STEP_TEXT = { prep: 'preparing the scratch schema', ddl: 'running the schema DDL', deferred: 'checking deferred constraints on the state rows' };

// Non-extension tables, views, sequences and routines in the real public schema.
const PUBLIC_OBJECTS = `SELECT c.relname::text AS name FROM pg_catalog.pg_class AS c JOIN pg_catalog.pg_namespace AS ns ON ns.oid = c.relnamespace
  WHERE ns.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm', 'S', 'f') AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_depend AS d
    WHERE d.classid = 'pg_catalog.pg_class'::pg_catalog.regclass AND d.objid = c.oid AND d.deptype = 'e')
  UNION ALL SELECT p.proname::text || '()' FROM pg_catalog.pg_proc AS p JOIN pg_catalog.pg_namespace AS ns ON ns.oid = p.pronamespace
  WHERE ns.nspname = 'public' AND NOT EXISTS (SELECT 1 FROM pg_catalog.pg_depend AS d
    WHERE d.classid = 'pg_catalog.pg_proc'::pg_catalog.regclass AND d.objid = p.oid AND d.deptype = 'e')`;

// Split psql output into the sections our markers open.
function sectionsOf(text, prefix) {
  const out = [];
  for (const line of text.split('\n')) {
    if (line.startsWith(prefix)) out.push({ name: line.slice(prefix.length), lines: [] });
    else if (out.length) out.at(-1).lines.push(line);
  }
  return out;
}

// The engine's error from one step's stderr. Warnings are switched off for user
// steps, so the FIRST error header in the step is the real one: text the
// engine echoes back (a DETAIL quoting a value, a message) comes after it and
// cannot pose as it.
const ERR_HEAD = /^(?:psql:.*?: )?(ERROR|FATAL|PANIC):  ([0-9A-Z]{5}): (.*)$/;
function engineError(lines) {
  const hi = lines.findIndex((l) => ERR_HEAD.test(l));
  if (hi < 0) return null;
  const m = ERR_HEAD.exec(lines[hi]);
  const e = sqlError(m[2], m[3]);
  for (const l of lines.slice(hi + 1)) {
    if (ERR_HEAD.test(l)) break;
    const d = /^DETAIL:  (.*)$/.exec(l); if (d && e.detail === undefined) e.detail = d[1];
    const h = /^HINT:  (.*)$/.exec(l); if (h && e.hint === undefined) e.hint = h[1];
  }
  return e;
}

// After a run whose end was never seen (killed, connection lost): drop the
// scratch schema if it exists. It can only exist if the run committed it, which
// means the transaction was escaped. Returns true / false / null (unknown).
async function dropLeftover(psql, sch) {
  const nonce = randomBytes(6).toString('hex'), S = quoteIdent(sch);
  try {
    const sections = await runScript(psql, [...preamble(nonce), "SET lock_timeout = '2s';", 'SET client_min_messages = error;',
      `\\echo @@rdv:${nonce}:left`, `SELECT pg_catalog.to_regnamespace(${quote(S)}) IS NOT NULL;`,
      `DROP SCHEMA IF EXISTS ${S} CASCADE;`, `\\echo @@rdv:${nonce}:done`], nonce, 10000);
    return sections.find((s) => s.name === 'left')?.lines.some((l) => l.trim() === 't') ?? null;
  } catch { return null; }
}

// Parameters are bound the way a driver binds untyped parameters: the statement
// is PREPAREd (so the engine infers each $n's type from its context, exactly as
// for a driver's Parse message) and EXECUTEd with every value as text. Returns
// null when there are no parameters (the statement is run as it is).
function paramArgs(toks, params, where) {
  if (!Array.isArray(params)) throw sqlError('RDV_PARAM_MISSING', `${where}: params must be an array`);
  for (const t of toks) {
    if (t.k === 'param' && (t.v < 1 || t.v > params.length || params[t.v - 1] === undefined)) {
      throw sqlError('RDV_PARAM_MISSING', `${where} uses $${t.v} but no value was given for it`);
    }
  }
  if (!params.length) return null;
  return params.map((v, k) => {
    if (v === undefined) throw sqlError('RDV_PARAM_MISSING', `${where}: parameter $${k + 1} is undefined`);
    return literal(v, 'text');
  }).join(', ');
}

// prelude: [{ query, params }] run in order after the state rows and before
// the query, inside the same transaction; their results are discarded. Deferred
// constraints are not checked between them (as in a real transaction they are
// checked at the end), but they are checked after the query.
// count: rows affected by insert/update/delete (the engine's own command tag,
// or the RETURNING rows, from the one execution); rows.length for a select.
// after: for insert/update/delete, every row of each table the statement names,
// of the tables that reference those, and of every table the statement changed
// in any other way (triggers, rules, views, functions); for a select, the tables
// it changed (a data-modifying WITH, a function), or null when it changed none.
export async function runQuery({ psql, ddl, query, params = [], state = {}, prelude = [], timeoutMs = 20000 }) {
  const setupError = (e, step) => {
    e.setup = true;
    const where = step.startsWith('state:') ? `inserting the state rows for table "${step.slice(6)}"` : (STEP_TEXT[step] ?? step);
    e.message = `setup failed while ${where}: ${e.message}`;
    return e;
  };
  // Everything that can be checked before reaching the engine is checked here.
  const nonce = randomBytes(6).toString('hex');
  const sch = `rdv_${process.pid}_${++runCounter}_${randomBytes(4).toString('hex')}`;
  const S = quoteIdent(sch);
  ddl = retargetPublic(ddl ?? '', S, 'the ddl');
  const ddlToks = lex(ddl);
  guardStatements(splitStatements(ddlToks), 'the ddl');
  const q = retargetPublic(query, S, 'the query');
  const a = analyze(q);
  if (a.stmts.length !== 1) throw sqlError('RDV_UNSUPPORTED', `the query must be exactly one statement (found ${a.stmts.length})`);
  guardStatements(a.stmts, 'the query');
  if (a.kind === 'other') throw sqlError('RDV_UNSUPPORTED', 'only SELECT, INSERT, UPDATE and DELETE queries can be run');
  const args = paramArgs(a.toks, params, 'the query');
  const isDml = a.kind !== 'select';
  if (!Array.isArray(prelude)) throw sqlError('RDV_UNSUPPORTED', 'prelude must be an array of { query, params }');
  const preludeRuns = prelude.map((p, i) => {
    try {
      const b = retargetPublic(p?.query ?? '', S, `prelude statement ${i}`);
      const pa = analyze(b);
      if (pa.stmts.length !== 1) throw sqlError('RDV_UNSUPPORTED', `prelude statement ${i} must be exactly one statement (found ${pa.stmts.length})`);
      guardStatements(pa.stmts, `prelude statement ${i}`);
      return { text: b.slice(pa.stmt[0].s, pa.stmt.at(-1).e), args: paramArgs(pa.toks, p?.params ?? [], `prelude statement ${i}`) };
    } catch (e) { e.prelude = i; throw e; }
  });
  const stateTables = Object.keys(state).filter((t) => (state[t] ?? []).length);
  let schema = { tables: [] };
  try { schema = parseSchema(ddl); } catch (e) { if (isDml || stateTables.length) throw setupError(e, 'ddl'); }
  const byName = new Map(schema.tables.map((t) => [t.name, t]));

  // --- The script. ON_ERROR_STOP is off: every statement is followed by a
  // check that, on error, rolls back and proves (or repairs) that nothing was
  // left: the scratch schema can only survive a ROLLBACK if it was committed.
  const P = `@@rdv:${nonce}:`;
  const L = [...preamble(nonce), '\\set ON_ERROR_STOP off'];
  const mark = (name) => L.push(`\\echo ${P}${name}`, `\\warn ${P}${name}`);
  const leftover = [`\\echo ${P}leftover`, `SELECT coalesce(pg_catalog.string_agg(name, ', '), '') FROM (${PUBLIC_OBJECTS}) AS o;`];
  const FAIL = [`\\echo ${P}failed`, `\\warn ${P}failed`, 'ROLLBACK;',
    `SELECT pg_catalog.to_regnamespace(${quote(S)}) IS NOT NULL AS rdv_left \\gset`,
    '\\if :rdv_left', `\\echo ${P}escaped`, `DROP SCHEMA IF EXISTS ${S} CASCADE;`, ...leftover, '\\endif', '\\q'];
  const run = (...stmts) => { for (const s of stmts) L.push(s, '\\if :ERROR', ...FAIL, '\\endif'); };
  // Defence in depth, independent of the lexer: the transaction that began the
  // run must still be the one in force. Its id is kept in a psql variable, out
  // of reach of anything the SQL can do.
  const guard = () => L.push('SELECT pg_catalog.txid_current() <> :rdv_txid AS rdv_esc \\gset', '\\if :rdv_esc',
    `\\echo ${P}escaped`, 'ROLLBACK;', `DROP SCHEMA IF EXISTS ${S} CASCADE;`, ...leftover, '\\q', '\\endif');
  // Settings that decide how the engine LEXES what we send next (and where
  // unqualified names go) are re-asserted before every step, so a SET in the
  // ddl or a prelude cannot change them.
  const REASSERT = ["SET client_encoding = 'UTF8';", 'SET standard_conforming_strings = on;', 'SET client_min_messages = error;', `SET search_path TO ${S};`];
  const ms = Math.max(1, Math.floor(timeoutMs));
  // Plain SET, not SET LOCAL: should the transaction be escaped anyway, the
  // limits and the search path (scratch schema only; public is never on it)
  // still hold for whatever runs before the guard stops the run.
  mark('prep');
  run('BEGIN;', 'SELECT pg_catalog.txid_current() AS rdv_txid \\gset',
    `SET statement_timeout = ${ms};`, `SET lock_timeout = ${ms};`, `SET idle_in_transaction_session_timeout = ${ms * 2};`,
    "SET TimeZone = 'UTC';", "SET DateStyle = 'ISO, YMD';", "SET IntervalStyle = 'postgres';",
    'SET extra_float_digits = 1;', "SET bytea_output = 'hex';", ...REASSERT.slice(0, 3));
  // The gate: nothing in the real public schema may be reachable at all.
  L.push(`SELECT EXISTS (${PUBLIC_OBJECTS}) AS rdv_pub \\gset`, '\\if :rdv_pub', `\\echo ${P}public_not_empty`,
    `SELECT pg_catalog.string_agg(name, ', ') FROM (${PUBLIC_OBJECTS}) AS o;`, 'ROLLBACK;', '\\q', '\\endif');
  // Changes are found from the engine's own per-transaction tuple counters.
  L.push("SELECT pg_catalog.current_setting('track_counts')::boolean AS rdv_tc \\gset", '\\if :rdv_tc', '\\else');
  run('SET track_counts = on;');
  L.push('\\endif');
  run(`CREATE SCHEMA ${S};`, `SET search_path TO ${S};`);
  mark('ddl');
  if (ddlToks.length) { run(...REASSERT, `SELECT ${quote(ddl)} \\gexec`); guard(); }

  // State rows, parents first. A key missing from a row means DEFAULT.
  let order;
  try { order = parentFirst(schema, stateTables); } catch (e) { throw setupError(e, 'state:' + stateTables.join(',')); }
  for (const tname of order) {
    const rows = state[tname], table = byName.get(tname);
    const cols = [...(table?.columns.map((c) => c.name) ?? [])].filter((c) => rows.some((r) => c in r));
    for (const r of rows) for (const k of Object.keys(r)) if (!cols.includes(k)) cols.push(k);
    const typeOf = (c) => table?.columns.find((x) => x.name === c)?.type ?? null;
    let values;
    try {
      values = rows.map((r) => '(' + cols.map((c) => (r[c] === undefined ? 'DEFAULT' : literal(r[c], typeOf(c)))).join(', ') + ')');
    } catch (e) { throw setupError(e, 'state:' + tname); }
    const T = `${S}.${quoteIdent(tname)}`;
    mark('state:' + tname);
    run(`INSERT INTO ${T} (${cols.map(quoteIdent).join(', ')}) OVERRIDING SYSTEM VALUE VALUES\n${values.join(',\n')};`);
    // Move sequences past the inserted keys, as if the rows had been inserted normally.
    for (const c of table?.columns ?? []) {
      if (!c.sequence) continue;
      run(`SELECT pg_catalog.setval(seq, m) FROM (SELECT pg_catalog.pg_get_serial_sequence(${quote(T)}, ${quote(c.name)}) AS seq, (SELECT max(${quoteIdent(c.name)}) FROM ${T}) AS m) AS x WHERE seq IS NOT NULL AND m >= 1;`);
    }
  }
  if (order.length) guard();
  // Deferred constraints would only be checked at COMMIT, which never comes: check them now.
  mark('deferred');
  run('SET CONSTRAINTS ALL IMMEDIATE;');

  // The query. Row-returning forms are wrapped so the engine hands back one JSON
  // document: rows in the engine's order (row_number over the CTE scan, which
  // keeps the inner ORDER BY), plus a flag for duplicate column names, which a
  // JSON object would silently collapse. Every name the wrapper adds carries the
  // run's nonce, and the row is taken as x.* (always the whole row, never a
  // column the query happens to call x).
  const st = a.stmt, text = q.slice(st[0].s, st.at(-1).e);
  const Q = `rdv_q_${nonce}`, R = `rdv_rows_${nonce}`;
  let runText = text;
  if (a.kind === 'select' || a.returning) {
    const tail = `,\n${R} AS (SELECT pg_catalog.to_json(x.*) AS j, pg_catalog.row_number() OVER () AS n FROM ${Q} AS x)\n` +
      `SELECT pg_catalog.json_build_object('dup', coalesce(pg_catalog.bool_or((SELECT pg_catalog.count(*) <> pg_catalog.count(DISTINCT k) FROM pg_catalog.json_object_keys(j) AS k)), false), ` +
      `'rows', coalesce(pg_catalog.json_agg(j ORDER BY n), '[]'::json)) FROM ${R}`;
    if (a.hasWith) {
      // Insert after the last CTE's last token, so a comment before the final
      // statement cannot swallow the added comma.
      const lastCte = st[a.finalIdx - 1];
      runText = q.slice(st[0].s, lastCte.e) + `,\n${Q} AS (\n${q.slice(st[a.finalIdx].s, st.at(-1).e)}\n)` + tail;
    } else runText = `WITH ${Q} AS (\n${text}\n)` + tail;
  }
  const statement = (name, sql, argList) => (argList === null
    ? { prep: [], exec: `SELECT ${quote(sql)} \\gexec` }
    : { prep: [`SELECT ${quote(`PREPARE ${name} AS ${sql}`)} \\gexec`], exec: `SELECT ${quote(`EXECUTE ${name}(${argList})`)} \\gexec` });
  preludeRuns.forEach((p, i) => {
    const s = statement(`rdv_p${i}_${nonce}`, p.text, p.args);
    mark('prelude:' + i); run(...REASSERT, ...s.prep, s.exec); guard();
  });
  // Tuple counters before the query, kept in a psql variable.
  mark('snap');
  run("SELECT coalesce(pg_catalog.json_object_agg(s.relid::text, s.n_tup_ins + s.n_tup_upd + s.n_tup_del), '{}'::json) AS rdv_snap FROM pg_catalog.pg_stat_xact_user_tables AS s \\gset");
  // A DML statement without RETURNING prints only its command tag ("UPDATE 2"),
  // which QUIET would hide: show it for this one statement.
  const tagged = isDml && !a.returning;
  const qs = statement(`rdv_q_${nonce}`, runText, args);
  mark('query');
  run(...REASSERT, ...qs.prep);
  if (tagged) L.push('\\set QUIET off');
  run(qs.exec);
  if (tagged) L.push('\\set QUIET on');
  run('SET CONSTRAINTS ALL IMMEDIATE;');
  guard();

  // After the statement: each schema table's rows when it is named (DML), or
  // when its tuple counters moved; then every changed table, so a change the
  // reads above do not cover is refused instead of going unrecorded.
  let named = new Set();
  if (isDml) {
    named = new Set(tablesIn(q, schema));
    for (let grew = true; grew;) {
      grew = false;
      for (const t of schema.tables) if (!named.has(t.name) && t.foreignKeys.some((fk) => named.has(fk.table))) { named.add(t.name); grew = true; }
    }
  }
  const moved = (rc) => `coalesce((SELECT pg_catalog.sum(s.n_tup_ins + s.n_tup_upd + s.n_tup_del) FROM pg_catalog.pg_stat_xact_user_tables AS s WHERE s.relid = ${rc}), 0)` +
    ` <> coalesce(((:'rdv_snap')::json ->> (${rc})::oid::text)::bigint, 0)`;
  schema.tables.forEach((t, i) => {
    const T = `${S}.${quoteIdent(t.name)}`, rc = `${quote(T)}::pg_catalog.regclass`;
    mark('after:' + i);
    run(`SELECT pg_catalog.json_build_object('c', ${moved(rc)}, 'r', CASE WHEN ${named.has(t.name)} OR ${moved(rc)} THEN ` +
      `coalesce((SELECT pg_catalog.json_agg(pg_catalog.to_json(x.*)) FROM ${T} AS x), '[]'::json) END);`);
  });
  mark('changed');
  run("SELECT coalesce(pg_catalog.json_agg(pg_catalog.json_build_object('s', s.schemaname, 't', s.relname)), '[]'::json) FROM pg_catalog.pg_stat_xact_user_tables AS s " +
    "WHERE s.n_tup_ins + s.n_tup_upd + s.n_tup_del <> coalesce(((:'rdv_snap')::json ->> s.relid::text)::bigint, 0);");
  guard();
  mark('done');
  run('ROLLBACK;');

  // --- Run it and read the outcome.
  const r = await spawnPsql(psql, L.join('\n') + '\n', timeoutMs);
  if (r.spawnError) throw sqlError('ENGINE_UNREACHABLE', `could not start ${psql?.[0]}: ${r.spawnError.message}`);
  const sections = sectionsOf(r.stdout, P), errSections = sectionsOf(r.stderr, P);
  const names = sections.map((s) => s.name);
  const stderrHead = r.stderr.trim().split('\n').slice(0, 3).join(' | ');
  const escaped = (step, left) => {
    const e = sqlError('RDV_TRANSACTION_ESCAPED', `the run left its always-rolled-back transaction during "${step}": a statement ended or replaced it, ` +
      `so its effects may have been committed. The scratch schema was dropped${left ? `; objects now in the real public schema: ${left}` : ''}`);
    e.step = step; return e;
  };
  const stepBefore = (k) => { for (let j = k - 1; j >= 0; j--) if (!['failed', 'escaped', 'leftover'].includes(sections[j].name)) return sections[j].name; return 'prep'; };
  const body = (name) => sections.find((s) => s.name === name)?.lines.join('\n').trim();
  if (r.timedOut) {
    const left = sections.length ? await dropLeftover(psql, sch) : false;
    if (left) throw escaped(sections.at(-1).name, '');
    throw sqlError('ENGINE_TIMEOUT', `the engine did not answer within ${timeoutMs} ms${sections.length ? '' : ' (never connected)'}; psql was killed`);
  }
  if (!sections.length) throw sqlError('ENGINE_UNREACHABLE', `no database answered: ${stderrHead || `psql exited with ${r.code}`}`);
  const esc = names.indexOf('escaped');
  if (esc >= 0) throw escaped(stepBefore(names.includes('failed') ? names.indexOf('failed') : esc), body('leftover'));
  if (names.includes('public_not_empty')) {
    throw sqlError('RDV_PUBLIC_NOT_EMPTY', `the real public schema holds ${body('public_not_empty')}; a run must not be able to read or advance anything there, ` +
      'so it needs a database whose public schema is empty (extension objects are fine)');
  }
  const fi = names.indexOf('failed');
  if (fi >= 0) {
    const step = stepBefore(fi);
    const ei = errSections.findIndex((s) => s.name === 'failed');
    const e = engineError(ei > 0 ? errSections[ei - 1].lines : []) ?? sqlError('ENGINE_FAILED', `psql reported an error during "${step}": ${stderrHead}`);
    e.step = step;
    if (e.code === '57014' && /statement timeout/.test(e.message)) e.code = 'ENGINE_TIMEOUT';
    if (step in STEP_TEXT || step.startsWith('state:')) throw setupError(e, step);
    if (step.startsWith('prelude:')) e.prelude = Number(step.slice(8));
    if (step.startsWith('after:') || step === 'changed') e.message = `reading the tables after the statement failed: ${e.message}`;
    throw e;
  }
  if (!names.includes('done')) {
    const left = await dropLeftover(psql, sch);
    if (left) throw escaped(sections.at(-1).name, '');
    throw sqlError('ENGINE_FAILED', `psql stopped during "${sections.at(-1).name}" before the run finished: ${stderrHead || `exit ${r.code}`}`);
  }
  const parse = (name) => {
    const txt = body(name);
    try { return parseEngineJson(txt); } catch { throw sqlError('ENGINE_FAILED', `could not read the engine's answer for "${name}": ${String(txt).slice(0, 200)}`); }
  };
  const bySorted = (x, y) => { const p = sortedJson(x), q2 = sortedJson(y); return p < q2 ? -1 : p > q2 ? 1 : 0; };

  let rows = null;
  if (a.kind === 'select' || a.returning) {
    const res = parse('query');
    if (res.dup) throw sqlError('RDV_DUPLICATE_COLUMN', 'the query returns two columns with the same name; give them distinct names so no value is lost');
    rows = res.rows;
    if (!a.ordered) rows.sort(bySorted); // the engine's arbitrary order is not behaviour
  }
  for (const c of parse('changed')) {
    if (c.s !== sch) throw sqlError('RDV_UNSUPPORTED', `the statement changed table ${c.s}.${c.t}, outside the scratch schema; that change cannot be recorded`);
    if (!byName.has(c.t)) throw sqlError('RDV_UNSUPPORTED', `the statement changed table "${c.t}", which the schema reader did not find in the ddl; that change cannot be recorded`);
  }
  let after = {};
  schema.tables.forEach((t, i) => {
    const res = parse('after:' + i);
    if (res.r !== null) after[t.name] = res.r.sort(bySorted);
  });
  if (!isDml && !Object.keys(after).length) after = null;
  let count;
  if (tagged) {
    const tags = (body('query') ?? '').split('\n').map((l) => /^(?:INSERT \d+|UPDATE|DELETE|MERGE) (\d+)$/.exec(l.trim())).filter(Boolean);
    if (tags.length !== 1) throw sqlError('ENGINE_FAILED', `could not read the affected-row count from the engine's answer: ${String(body('query')).slice(0, 200)}`);
    count = Number(tags[0][1]);
  } else count = rows.length; // RETURNING yields one row per affected row
  return { rows, after, count };
}
