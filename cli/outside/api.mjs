// What an HTTP API can answer, read from its OpenAPI document.
//
// When rdv locks a function that calls an API, it stands in for `fetch` and hands the function scripted
// replies. This module makes those replies by ENUMERATING what the document says one operation can answer
// (every status, every body shape the schemas allow, one change at a time), and checks real captured
// responses against the document so a wrong document is caught.
//
// It is evidence code. A reply labelled `documented` must be one the document allows: every body made here is
// checked against the schema before it is handed out, and one that does not fit is dropped (or, with
// { strict: true }, is an error). Nothing random, no clock: the same document gives the same list.
//
// Schemas are read as JSON Schema reads them (every allOf branch holds on its own, an untyped schema allows any
// type and null), with two readings kept ON PURPOSE because real services and real documents depend on them:
//   - `nullable: true` lets null through, whatever else the schema says: beside an enum that does not list
//     null, beside allOf / oneOf, or beside a $ref (OpenAPI 3.0.3 would have the enum, or the $ref, rule null
//     out; GitHub's document writes nullable that way and its API does send null there).
//   - A discriminator picks the one alternative its value names, and only that one is checked; oneOf's
//     "exactly one" is not applied to the others (two alternatives that both fit are not an error).
// Not judged: `format` (an annotation, as JSON Schema has it by default). A text body whose schema describes a
// structure (an XML or form body) is not judged either, and a reply made for one says so in its `why`.
//
// Plain .mjs with no npm dependencies (only node: builtins), and no import.meta: rdv bundles it into CJS.
import { createHash } from 'node:crypto';

// ───────────────────────────────────────── YAML ─────────────────────────────────────────
// A small YAML reader for what OpenAPI files use: block mappings and lists by indentation, plain / single /
// double-quoted scalars, flow [..] and {..}, literal | and folded > block scalars, comments, a leading ---.
// It refuses (throws naming the line) anchors, aliases, tags, directives, complex keys, several documents,
// tabs used as indentation, and anything else it is not sure of. It never guesses.

const ESCAPES = { 0: '\0', a: '\x07', b: '\b', t: '\t', '\t': '\t', n: '\n', v: '\v', f: '\f', r: '\r', e: '\x1b',
  ' ': ' ', '"': '"', '/': '/', '\\': '\\', N: '\x85', _: '\xa0', L: ' ', P: ' ' };
const MORE = Symbol('more');   // a flow collection ran out of text before it closed: read one more line

/** A plain scalar as YAML 1.2 (core schema) reads it. */
function scalarOf(s) {
  if (s === '' || s === '~' || /^(null|Null|NULL)$/.test(s)) return null;
  if (/^(true|True|TRUE)$/.test(s)) return true;
  if (/^(false|False|FALSE)$/.test(s)) return false;
  if (/^[-+]?[0-9]+$/.test(s)) return Number(s);
  if (/^0x[0-9a-fA-F]+$/.test(s)) return parseInt(s.slice(2), 16);
  if (/^0o[0-7]+$/.test(s)) return parseInt(s.slice(2), 8);
  if (/^[-+]?(\.[0-9]+|[0-9]+(\.[0-9]*)?)([eE][-+]?[0-9]+)?$/.test(s)) return Number(s);
  if (/^[-+]?\.(inf|Inf|INF)$/.test(s)) return s[0] === '-' ? -Infinity : Infinity;
  if (/^\.(nan|NaN|NAN)$/.test(s)) return NaN;
  return s;
}

/** Index of the quote that closes the one just before `from`, or -1 when this text does not close it. */
function closingQuote(t, from, q) {
  for (let k = from; k < t.length; k++) {
    if (q === '"' && t[k] === '\\') { k++; continue; }
    if (t[k] === q) { if (q === "'" && t[k + 1] === "'") { k++; continue; } return k; }
  }
  return -1;
}

// Set an own property; `__proto__` too (plain assignment would set the prototype and lose the key).
const define = (o, k, v) => { if (k === '__proto__') Object.defineProperty(o, k, { value: v, enumerable: true, writable: true, configurable: true }); else o[k] = v; return o; };

/** Read YAML text into a value. Throws an Error naming the line on anything it does not support.
 *  Mapping keys are kept as the text written (`200:` is the key "200", `1.0:` is "1.0", `null:` is "null"):
 *  they are names, and OpenAPI reads them as names. (yaml@2 would turn `1.0:` into "1" and `null:` into "".) */
export function readYaml(text, name = '') {
  const fail = (n, why) => { throw new Error(`${name ? name + ', ' : ''}YAML line ${n}: ${why}`); };
  const lines = String(text).replace(/^﻿/, '').split(/\r\n|\n|\r/);
  if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();   // the break that ends the last line starts no new line
  const L = lines.map((raw, k) => {
    const indent = raw.length - raw.replace(/^ +/, '').length;
    return { raw, num: k + 1, indent, text: raw.slice(indent).replace(/\s+$/, '') };
  });
  let i = 0;
  const decode = (s, num) => s.replace(/\\(x[0-9a-fA-F]{2}|u[0-9a-fA-F]{4}|U[0-9a-fA-F]{8}|[\s\S])/g, (m, e) => {
    if (e.length > 1) return String.fromCodePoint(parseInt(e.slice(1), 16));
    if (Object.hasOwn(ESCAPES, e)) return ESCAPES[e];
    return fail(num, `unknown escape \\${e} in a double-quoted value`);
  });
  const unquote = (s, num) => s[0] === "'" ? s.slice(1, -1).replace(/''/g, "'") : decode(s.slice(1, -1), num);
  // A quoted value given as its lines (without the quotes): one line break becomes a space, each empty line a
  // newline, a trailing \ joins with nothing. White space before a break is dropped, except an escaped one ("\ ").
  const fold = (segs, q, num) => {
    let out = '', blanks = 0, tight = false;
    segs.forEach((s, k) => {
      const last = k === segs.length - 1;
      if (k > 0) s = s.replace(/^[ \t]+/, '');
      if (!last) {
        const m = /[ \t]+$/.exec(s);
        if (m) s = q === '"' && /(^|[^\\])\\(\\\\)*$/.test(s.slice(0, m.index)) ? s.slice(0, m.index + 1) : s.slice(0, m.index);
      }
      if (k > 0 && !last && s === '') {
        if (tight) fail(num, 'an escaped line break (\\ at the end of a line) followed by an empty line: YAML readers disagree on what it means; write \\n instead');
        blanks++; return;
      }
      if (k > 0) out += blanks ? '\n'.repeat(blanks) : tight ? '' : ' ';
      blanks = 0; tight = false;
      if (q === '"' && !last && /(^|[^\\])(\\\\)*\\$/.test(s)) { s = s.slice(0, -1); tight = true; }
      out += q === '"' ? decode(s, num) : s.replace(/''/g, "'");
    });
    return out;
  };
  const isItem = (t) => /^-( |$)/.test(t);
  const noAnchors = (n) => fail(n, 'anchors (&), aliases (*) and tags (!) are not supported');

  // The next line that holds content (not blank, not only a comment), without consuming it.
  function next() {
    while (i < L.length && (L[i].text === '' || L[i].text.startsWith('#'))) i++;
    const ln = L[i];
    if (!ln) return null;
    if (ln.text.startsWith('\t')) fail(ln.num, 'a tab is used for indentation; YAML indents with spaces only');
    if (ln.indent === 0 && /^(---|\.\.\.)(\s|$)/.test(ln.text)) fail(ln.num, 'a second document (or a document marker) is not supported: one document per file');
    return ln;
  }

  // "key: rest" when this line starts a mapping entry, else null.
  function keyOf(ln) {
    const t = ln.text;
    if (t[0] === '"' || t[0] === "'") {
      const end = closingQuote(t, 1, t[0]);
      const m = end < 0 ? null : /^\s*:(\s|$)/.exec(t.slice(end + 1));
      return m ? { key: unquote(t.slice(0, end + 1), ln.num), rest: t.slice(end + 1 + m[0].length).trim() } : null;
    }
    if (/^[[{#]/.test(t) || isItem(t)) return null;
    if (/^[&*!]/.test(t)) noAnchors(ln.num);
    if (/^\?(\s|$)/.test(t)) fail(ln.num, 'complex keys (?) are not supported');
    if (/^[%@`]/.test(t)) fail(ln.num, `a plain key cannot start with ${t[0]}; put it in quotes`);
    for (let k = 0; k < t.length; k++) {
      if (t[k] === '#' && k > 0 && /\s/.test(t[k - 1])) return null;
      if (t[k] === ':' && (k + 1 === t.length || /\s/.test(t[k + 1]))) {
        const key = t.slice(0, k).trim();
        return key ? { key, rest: t.slice(k + 1).trim() } : null;
      }
    }
    return null;
  }

  // A node that starts on its own line, indented past `parent`; null when there is none.
  function parseNode(parent) {
    const ln = next();
    if (!ln || ln.indent <= parent) return null;
    if (isItem(ln.text)) return parseSeq(ln.indent);
    if (keyOf(ln)) return parseMap(ln.indent);
    i++;
    return parseValue(ln.text, ln, parent);
  }

  function parseSeq(col) {
    const out = [];
    for (let ln; (ln = next()) && ln.indent >= col;) {
      if (ln.indent > col) fail(ln.num, 'unexpected indentation inside a list');
      if (!isItem(ln.text)) break;
      const after = ln.text.slice(1), rest = after.trimStart(), at = col + 1 + after.length - rest.length;
      if (rest === '' || rest.startsWith('#')) { i++; out.push(parseNode(col)); continue; }
      if (isItem(rest) || keyOf({ ...ln, text: rest })) {
        ln.indent = at; ln.text = rest;   // read the item as if it began on its own line, at its own column
        out.push(isItem(rest) ? parseSeq(at) : parseMap(at));
        continue;
      }
      i++; out.push(parseValue(rest, ln, col));
    }
    return out;
  }

  function parseMap(col) {
    const out = {};
    for (let ln; (ln = next()) && ln.indent >= col;) {
      if (ln.indent > col) fail(ln.num, `unexpected indentation (a key was expected at column ${col + 1})`);
      if (isItem(ln.text)) fail(ln.num, 'a list item where a key was expected');
      const kv = keyOf(ln);
      if (!kv) fail(ln.num, 'expected "key: value" here');
      if (Object.hasOwn(out, kv.key)) fail(ln.num, `the key "${kv.key}" appears twice`);
      i++;
      let value;
      if (kv.rest === '' || kv.rest.startsWith('#')) {
        const nx = next();   // a list may sit at the key's own column ("key:\n- a")
        value = nx && nx.indent === col && isItem(nx.text) ? parseSeq(col) : parseNode(col);
      } else value = parseValue(kv.rest, ln, col);
      define(out, kv.key, value);
    }
    return out;
  }

  // A value that starts in the middle of a line (after "key:" or "- "). Lines that continue it must be
  // indented past `parent`.
  function parseValue(rest, ln, parent) {
    const c = rest[0];
    if ('&*!'.includes(c)) noAnchors(ln.num);
    if (c === '@' || c === '`' || c === '%') fail(ln.num, `a plain value cannot start with ${c}; put it in quotes`);
    if (/^\?(\s|$)/.test(rest)) fail(ln.num, 'complex keys (?) are not supported');
    if (/^-(\s|$)/.test(rest)) fail(ln.num, 'a list cannot start on the same line as its key');
    if (c === '|' || c === '>') return blockScalar(rest, ln, parent);
    if (c === '"' || c === "'") return quoted(rest, ln, parent);
    if (c === '[' || c === '{') return flow(rest, ln, parent);
    return plain(rest, ln, parent);
  }

  function plain(rest, ln, parent) {
    const cut = (s, num) => {   // drop a trailing comment; YAML forbids ": " inside a plain value
      const m = /(^|\s)#/.exec(s);
      const body = m ? s.slice(0, m.index).trimEnd() : s;
      if (/:(\s|$)/.test(body)) fail(num, 'a colon followed by a space inside a plain value; put the value in quotes');
      return { body, comment: !!m };
    };
    let { body: out, comment } = cut(rest, ln.num), blanks = 0;
    for (let j = i; !comment && j < L.length; j++) {   // a multi-line plain scalar: lines fold into spaces
      const n = L[j];
      if (n.text === '') { blanks++; continue; }
      if (n.indent <= parent || n.text.startsWith('#')) break;
      if (n.text.startsWith('\t')) fail(n.num, 'a tab is used for indentation; YAML indents with spaces only');
      if (n.indent === 0 && /^(---|\.\.\.)(\s|$)/.test(n.text)) break;
      const c = cut(n.text, n.num);
      out += (blanks ? '\n'.repeat(blanks) : ' ') + c.body;
      comment = c.comment; blanks = 0; i = j + 1;
    }
    return scalarOf(out);
  }

  function quoted(rest, ln, parent) {
    const q = rest[0], segs = [];
    // the line as written, trailing white space kept (it matters before an escaped line break: "a\ ")
    let text = rest + ln.raw.slice(ln.indent + ln.text.length), from = 1, num = ln.num;
    for (;;) {
      const end = closingQuote(text, from, q);
      if (end >= 0) {
        segs.push(text.slice(from, end));
        const after = text.slice(end + 1);
        if (after.trim() && !/^\s+#/.test(after)) fail(num, after.trim().startsWith('#') ? 'a comment needs a space before its #' : 'unexpected text after the closing quote');
        break;
      }
      segs.push(text.slice(from));
      const n = L[i];
      if (!n || (n.text !== '' && n.indent <= parent)) fail(ln.num, 'a quoted value is never closed');
      i++; num = n.num; text = n.raw; from = 0;
    }
    return fold(segs, q, num);
  }

  function blockScalar(rest, ln, parent) {
    const h = /^([|>])([+-]?)([1-9]?)([+-]?)(\s+#.*)?$/.exec(rest);
    if (!h || (h[2] && h[4])) fail(ln.num, `cannot read the block scalar header "${rest}"`);
    const folded = h[1] === '>', chomp = h[2] || h[4];
    // The content is every following line that is blank or indented at least as far as its first line, or,
    // with an indentation number (|2), as far as the parent's column plus that number.
    const lines = [];
    let j = i, indent = h[3] ? parent + Number(h[3]) : -1, lead = 0, leadAt = 0;   // the top level has parent -1, so |1 there means column 0
    for (; j < L.length; j++) {
      const r = L[j].raw;
      if (r.trim() === '') {   // an empty line, unless it holds spaces past the indentation: those are content
        if (indent >= 0 && L[j].indent >= indent && r.length > indent) { lines.push(r.slice(indent)); continue; }
        if (indent < 0 && r.length > lead) { lead = r.length; leadAt = L[j].num; }
        lines.push(null); continue;
      }
      if (indent < 0) {
        if (L[j].indent <= parent) break;
        indent = L[j].indent;
        if (lead > indent) fail(leadAt, 'a line of spaces at the start of a block scalar is indented past its first line of text');
      }
      if (L[j].indent < indent) break;
      lines.push(r.slice(indent));
    }
    i = j;
    let out = '', blanks = 0, started = false, prevMore = false;
    for (const s of lines) {
      if (s === null) { blanks++; continue; }
      const more = s[0] === ' ' || s[0] === '\t';
      if (!started) out += '\n'.repeat(blanks);
      else if (!folded || more || prevMore) out += '\n'.repeat(blanks + 1);
      else out += blanks ? '\n'.repeat(blanks) : ' ';
      out += s; blanks = 0; started = true; prevMore = more;
    }
    if (chomp === '-') return out;
    if (chomp === '+') return out + '\n'.repeat(started ? blanks + 1 : blanks);
    return started ? out + '\n' : '';
  }

  // A flow collection, possibly over several lines: re-read from the start with one more line until it closes.
  function flow(rest, ln, parent) {
    let src = rest;
    for (;;) {
      const v = parseFlow(src, ln.num);
      if (v !== MORE) return v;
      if (i >= L.length) fail(ln.num, `this ${rest[0]} is never closed`);
      if (L[i].text !== '' && L[i].indent <= parent && !/^[\]}]/.test(L[i].text)) fail(L[i].num, `a line that continues the ${rest[0]} opened on line ${ln.num} must be indented past its key`);
      src += '\n' + L[i++].raw;
    }
  }

  function parseFlow(src, num) {
    let p = 0;
    const ws = () => {
      for (;;) {
        while (p < src.length && /\s/.test(src[p])) p++;
        if (src[p] !== '#' || (p > 0 && !/\s/.test(src[p - 1]))) return;
        while (p < src.length && src[p] !== '\n') p++;
      }
    };
    const need = () => { if (p >= src.length) throw MORE; };
    const plainText = () => {
      const s = p;
      if (/^[-?:](\s|$)/.test(src.slice(p, p + 2))) fail(num, src[p] === '?' ? 'complex keys (?) are not supported' : `"${src[p]} " cannot start a value inside [ ] or { }; put it in quotes`);
      if ('%@`'.includes(src[p])) fail(num, `a plain value cannot start with ${src[p]}; put it in quotes`);
      while (p < src.length) {
        const d = src[p];
        if (',[]{}'.includes(d)) break;
        if (d === ':' && (p + 1 >= src.length || /[\s,[\]{}]/.test(src[p + 1]))) break;
        if (d === '#' && /\s/.test(src[p - 1])) break;
        p++;
      }
      return src.slice(s, p).replace(/\s*\n\s*/g, ' ').trim();
    };
    const quotedText = () => {
      const q = src[p], end = closingQuote(src, p + 1, q);
      if (end < 0) throw MORE;
      const segs = src.slice(p + 1, end).split('\n');
      p = end + 1;
      return fold(segs, q, num);
    };
    const node = () => {
      ws(); need();
      const c = src[p];
      if (c === '[') {
        p++; const out = [];
        for (;;) {
          ws(); need();
          if (src[p] === ']') { p++; return out; }
          out.push(node()); ws(); need();
          if (src[p] === ':') fail(num, 'a "key: value" pair inside [ ] is not supported');
          if (src[p] === ',') { p++; continue; }
          if (src[p] !== ']') fail(num, 'expected , or ] in a flow list');
        }
      }
      if (c === '{') {
        p++; const out = {};
        for (;;) {
          ws(); need();
          if (src[p] === '}') { p++; return out; }
          const q = src[p];
          if (q === '[' || q === '{') fail(num, 'complex keys are not supported');
          if ('&*!'.includes(q)) noAnchors(num);
          const k = q === '"' || q === "'" ? quotedText() : plainText();
          ws(); need();
          let v = null;
          if (src[p] === ':') { p++; ws(); need(); if (src[p] !== ',' && src[p] !== '}') v = node(); ws(); need(); }
          if (Object.hasOwn(out, String(k))) fail(num, `the key "${k}" appears twice`);
          define(out, String(k), v);
          if (src[p] === ',') { p++; continue; }
          if (src[p] !== '}') fail(num, 'expected , or } in a flow mapping');
        }
      }
      if (c === '"' || c === "'") return quotedText();
      if ('&*!'.includes(c)) noAnchors(num);
      if (',]}'.includes(c)) fail(num, `unexpected ${c}`);
      return scalarOf(plainText());
    };
    try {
      const v = node();
      ws();
      if (p < src.length) fail(num, 'unexpected text after the closing bracket');
      return v;
    } catch (e) { if (e === MORE) return MORE; throw e; }
  }

  // The document: optional leading comments and ---, then one node.
  while (i < L.length && (L[i].text === '' || L[i].text.startsWith('#'))) i++;
  if (L[i]?.text.startsWith('%')) fail(L[i].num, 'YAML directives (%) are not supported');
  if (L[i]?.indent === 0 && /^---(\s+#.*)?$/.test(L[i].text)) i++;
  else if (L[i]?.indent === 0 && /^---\s/.test(L[i].text)) fail(L[i].num, 'content on the --- line is not supported');
  const doc = parseNode(-1);
  const left = next();
  if (left) fail(left.num, 'unexpected content here (check the indentation)');
  return doc;
}

// ─────────────────────────────────────── the document ───────────────────────────────────────

// The first key that appears twice in one JSON object, or null. JSON.parse keeps the last silently; YAML input
// refuses a repeated key, and JSON input does the same.
function jsonDuplicate(t) {
  const stack = [];   // per open container: a Set of its keys (object) or null (array)
  let expectKey = false;
  for (let p = 0; p < t.length; p++) {
    const ch = t[p];
    if (ch === '"') {
      let q = p + 1, esc = false;
      for (; q < t.length && t[q] !== '"'; q++) if (t[q] === '\\') { q++; esc = true; }
      const top = stack[stack.length - 1];
      if (top && expectKey) {
        const key = esc ? JSON.parse(t.slice(p, q + 1)) : t.slice(p + 1, q);
        if (top.has(key)) return { key, line: t.slice(0, p).split('\n').length };
        top.add(key); expectKey = false;
      }
      p = q;
    } else if (ch === '{') { stack.push(new Set()); expectKey = true; }
    else if (ch === '[') stack.push(null);
    else if (ch === '}' || ch === ']') stack.pop();
    else if (ch === ',') expectKey = stack[stack.length - 1] instanceof Set;
  }
  return null;
}

/** Parse an OpenAPI 3.0 / 3.1 document from JSON or YAML text. Swagger 2.0 is refused. */
export function readSpec(text, name = '') {
  const t = String(text).replace(/^﻿/, '');
  const who = name ? `${name}: ` : '';
  let doc;
  if (t.trimStart().startsWith('{')) {
    try { doc = JSON.parse(t); } catch (e) { throw new Error(`${who}not valid JSON: ${e.message}`); }
    const dup = jsonDuplicate(t);
    if (dup) throw new Error(`${who}JSON line ${dup.line}: the key "${dup.key}" appears twice in one object`);
  } else doc = readYaml(t, name);
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) throw new Error(`${who}this is not an OpenAPI document (no top-level mapping)`);
  if (doc.swagger !== undefined) throw new Error(`${who}this is a Swagger ${doc.swagger} document. Only OpenAPI 3.0 and 3.1 are read; convert it to OpenAPI 3 first (for example with swagger2openapi).`);
  // `openapi: 3.0` unquoted is the number 3 to YAML (and 3.1 is 3.1): read a number as the version it was written as
  const v = typeof doc.openapi === 'number' ? (Number.isInteger(doc.openapi) ? doc.openapi.toFixed(1) : String(doc.openapi)) : String(doc.openapi ?? '');
  if (!/^3\.[01](\.|$)/.test(v)) throw new Error(`${who}${v ? `OpenAPI ${v} is not supported` : 'there is no "openapi:" version line'}; only OpenAPI 3.0 and 3.1 are read`);
  return doc;
}

const METHODS = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];
// Keys whose value is a map of NAMES (a property called "default" there is a name, not the keyword).
const MAPS = new Set(['properties', 'patternProperties', '$defs', 'definitions', 'dependentSchemas', 'responses', 'content', 'headers', 'links', 'callbacks', 'encoding', 'mapping']);
// Keys whose value is data, never schema: not resolved, kept as written. `value` is an Example object's data;
// x- extensions are the document author's own data.
const DATA = new Set(['example', 'default', 'enum', 'const', 'value', 'externalValue']);
const isData = (k) => DATA.has(k) || k.startsWith('x-');
// Keys that are prose: they change no answer (fingerprint strips them; beside a $ref they are dropped).
const isProse = (k) => k === 'description' || k === 'summary' || k === 'title' || k === '$comment' || k === 'externalDocs' || k.startsWith('x-');
const refName = new WeakMap();   // resolved object -> the $ref it came from (how the builder notices a cycle)
// resolved schema -> { oneOf: [the $ref each alternative was written as], anyOf: [...] }. Alternatives are named,
// and discriminators matched, by the reference AS WRITTEN: `Cat: { $ref: Feline }` listed as Cat is "Cat".
const WRITTEN = new WeakMap();

function lookup(spec, ref) {
  if (!ref.startsWith('#')) throw new Error(`only local $ref (#/...) is supported; found ${ref}`);
  let node = spec;
  for (const raw of ref.slice(1).split('/').slice(1)) {
    const k = decodeURIComponent(raw).replace(/~1/g, '/').replace(/~0/g, '~');
    if (!node || typeof node !== 'object' || !Object.hasOwn(node, k)) throw new Error(`$ref ${ref} points at nothing in the document`);
    node = node[k];
  }
  return node;
}

// Each $ref target is resolved ONCE per document and shared wherever it is used, so the resolved document is
// a graph, not a tree copied along every path (Stripe's mutually referring schemas would be exponential as a
// tree). A $ref met while its own target is still being resolved (a cycle) is left as { $ref } at that spot;
// the walkers follow it on demand.
const PENDING = Symbol('pending');
const memos = new WeakMap();   // document -> { refs: ref -> resolved target, ops: which -> operation }
const memoOf = (spec) => { let m = memos.get(spec); if (!m) memos.set(spec, (m = { refs: new Map(), ops: new Map() })); return m; };

function resolveRef(spec, ref) {
  const refs = memoOf(spec).refs;
  if (refs.has(ref)) { const v = refs.get(ref); return v === PENDING ? { $ref: ref } : v; }
  refs.set(ref, PENDING);
  const out = resolveTree(spec, lookup(spec, ref));
  if (out && typeof out === 'object' && !refName.has(out)) refName.set(out, ref);
  refs.set(ref, out);
  return out;
}

function resolveTree(spec, node, inMap = false) {
  if (Array.isArray(node)) return node.map((n) => resolveTree(spec, n));
  if (!node || typeof node !== 'object') return node;
  if (!inMap && typeof node.$ref === 'string') {
    const target = resolveRef(spec, node.$ref);
    const siblings = {};
    for (const [k, v] of Object.entries(node)) if (k !== '$ref' && !isProse(k)) define(siblings, k, v);
    if (!Object.keys(siblings).length) return target;
    // Keywords beside a $ref (3.1 allows them; 3.0 documents often write `nullable` there): both apply.
    // `nullable` goes on the whole, so it lets null through as it does anywhere else (see the top of the file).
    const { nullable, ...rest } = siblings;
    const out = { allOf: Object.keys(rest).length ? [target, resolveTree(spec, rest)] : [target] };
    if (nullable !== undefined) out.nullable = nullable;
    refName.set(out, node.$ref);
    return out;
  }
  const out = {};
  for (const [k, v] of Object.entries(node)) {
    if (inMap) define(out, k, resolveTree(spec, v));
    else if (isData(k) || (k === 'examples' && Array.isArray(v))) define(out, k, v);
    else define(out, k, resolveTree(spec, v, MAPS.has(k) || k === 'examples'));
  }
  if (!inMap) {
    const w = {};
    for (const kind of ['oneOf', 'anyOf']) if (Array.isArray(node[kind])) w[kind] = node[kind].map((n) => (n && typeof n.$ref === 'string' ? n.$ref : undefined));
    if (w.oneOf || w.anyOf) WRITTEN.set(out, w);
  }
  return out;
}

function listOperations(spec) {
  const ops = [];
  for (const [path, item0] of Object.entries(spec.paths || {})) {
    const item = item0 && typeof item0.$ref === 'string' ? lookup(spec, item0.$ref) : item0;
    for (const m of METHODS) if (item?.[m]) ops.push({ path, method: m.toUpperCase(), op: item[m], item, id: item[m].operationId });
  }
  return ops;
}

/** One operation, every local $ref resolved (shared, with { $ref } left where a schema refers back to itself).
 *  `which` is an operationId or "GET /users/{id}". The result is cached per document: do not change it. */
export function operationOf(spec, which) {
  const memo = memoOf(spec).ops, key = String(which);
  if (memo.has(key)) return memo.get(key);
  const ops = listOperations(spec);
  const label = (o) => (o.id ? `${o.id} (${o.method} ${o.path})` : `${o.method} ${o.path}`);
  let hits = ops.filter((o) => o.id === which);
  const m = hits.length ? null : /^\s*([A-Za-z]+)\s+(\S+)\s*$/.exec(key);
  if (m) hits = ops.filter((o) => o.method === m[1].toUpperCase() && o.path === m[2]);
  if (!hits.length) throw new Error(`the document has no operation "${which}"; it has: ${ops.length ? ops.map(label).join(', ') : 'none'}`);
  if (hits.length > 1) throw new Error(`"${which}" names ${hits.length} operations (${hits.map(label).join(', ')}); name one as "METHOD /path"`);
  const o = hits[0];
  const params = new Map();   // path-level parameters first; the operation's own replace them by (in, name)
  for (const p of [...(o.item.parameters || []), ...(o.op.parameters || [])]) {
    const r = resolveTree(spec, p);
    params.set(`${r?.in}:${r?.name}`, r);
  }
  const out = {
    id: o.id || `${o.method} ${o.path}`, method: o.method, path: o.path,
    parameters: [...params.values()],
    requestBody: o.op.requestBody === undefined ? null : resolveTree(spec, o.op.requestBody),
    responses: resolveTree(spec, o.op.responses || {}, true),
    raw: o,
  };
  Object.defineProperty(out, 'raw', { enumerable: false });   // the operation as written, for fingerprint
  memo.set(key, out);
  return out;
}

// ─────────────────────────────────────── shared helpers ───────────────────────────────────────

const canonical = (v) => JSON.stringify(v, (k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map((key) => [key, x[key]])) : x));
const same = (a, b) => a === b || (!!a && !!b && typeof a === 'object' && typeof b === 'object' && canonical(a) === canonical(b));
// Bodies hold JSON values only, so a plain recursive copy does (and is much faster than structuredClone).
const copy = (v) => (Array.isArray(v) ? v.map(copy) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copy(x)])) : v);
// Replies share the parts a variant did not change, so every body handed out is frozen: a caller that tries
// to change one gets an error instead of quietly changing another reply.
// The JSON of a frozen value never changes, so it is worked out once.
const jsonCache = new WeakMap();
const jsonOf = (v) => {
  if (!v || typeof v !== 'object' || !Object.isFrozen(v)) return JSON.stringify(v);
  let j = jsonCache.get(v);
  if (j === undefined) jsonCache.set(v, (j = JSON.stringify(v)));
  return j;
};
const freeze = (v) => { if (v && typeof v === 'object' && !Object.isFrozen(v)) { Object.freeze(v); for (const x of Object.values(v)) freeze(x); } return v; };
const kindOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v === 'number' ? (Number.isInteger(v) ? 'integer' : 'number') : typeof v);
const show = (v) => (typeof v === 'string' ? `"${v}"` : JSON.stringify(v));
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const fullRef = (v) => (String(v).startsWith('#') ? String(v) : `#/components/schemas/${v}`);
const altWord = (names, i) => `alternative ${i + 1}${names[i] ? ` (${names[i].split('/').pop()})` : ''}`;
const deref = (s, spec) => {
  for (let n = 0; isObj(s) && typeof s.$ref === 'string'; n++) {
    const t = resolveRef(spec, s.$ref);
    if (t === s || n > 64) throw new Error(`$ref ${s.$ref} refers only to itself`);
    s = t;
  }
  return s;
};
const tryResolve = (spec, ref) => { try { return deref(resolveRef(spec, ref), spec); } catch { return undefined; } };

// Which alternative a discriminator value picks: through `mapping` (by the reference as written, else by the
// schema it resolves to), else by an alternative's own written name. -1 when none.
function altIndexFor(spec, disc, list, names, value) {
  const mapped = disc.mapping?.[value];
  if (mapped !== undefined) {
    const ref = fullRef(mapped);
    let k = names.findIndex((n) => n === ref);
    if (k < 0) { const t = tryResolve(spec, ref); if (t !== undefined) k = list.findIndex((a) => a === t || (isObj(a) && typeof a.$ref === 'string' && tryResolve(spec, a.$ref) === t)); }
    return k;
  }
  return names.findIndex((n) => n && n.split('/').pop() === String(value));
}
// The discriminator value that picks alternative i, or undefined when none can be told.
function discValueFor(spec, disc, names, list, i) {
  for (const [k, v] of Object.entries(disc.mapping || {})) if (fullRef(v) === names[i]) return k;
  const t = isObj(list[i]) && typeof list[i].$ref === 'string' ? tryResolve(spec, list[i].$ref) : list[i];
  for (const [k, v] of Object.entries(disc.mapping || {})) if (tryResolve(spec, fullRef(v)) === t) return k;
  return names[i] ? names[i].split('/').pop() : undefined;
}

// ───────────────────────────────────────── checking ─────────────────────────────────────────
// The checker reads each schema as JSON Schema does, keyword by keyword: every allOf branch, every oneOf /
// anyOf alternative and the schema's own keywords are each checked against the value on their own. Nothing is
// merged, so no keyword can hide another. (The builder further down merges schemas to decide what to MAKE; what
// it makes is always run through this checker before it is called documented.)
//
// Not judged: `format` (an annotation, as JSON Schema treats it by default), `readOnly`, `contentMediaType`.

const plainKey = new Map();
const join = (path, key) => {
  if (typeof key === 'number') return `${path}[${key}]`;
  let ok = plainKey.get(key);
  if (ok === undefined) plainKey.set(key, (ok = /^[A-Za-z_$][\w$]*$/.test(key)));
  return ok ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`;
};
// Inside the checker a path is kept as { up, key } and only spelled out when a problem is reported.
const sub = (path, key) => ({ up: path, key });
const pathStr = (p) => (typeof p === 'string' ? p : join(pathStr(p.up), p.key));
const subStr = (path, key) => join(pathStr(path), key);
// (schema, value) pairs already found to fit. Values are never changed once made, and a variant shares every
// part it did not change with the full body, so checking a variant re-checks only the path it changed.
const passed = new WeakMap();
// A pattern is read with the u flag (JSON Schema's reading), else without it; null when JS can read it neither way.
const regexCache = new Map();
function regexOf(p) {
  let r = regexCache.get(p);
  if (r === undefined) { try { r = new RegExp(p, 'u'); } catch { try { r = new RegExp(p); } catch { r = null; } } regexCache.set(p, r); }
  return r;
}
const unreadable = (p) => `could not be judged: the documented pattern ${p} is not a regular expression this checker can read`;

const compiled = new WeakMap();
function compile(s) {
  let c = compiled.get(s);
  if (c) return c;
  const types = s.type === undefined ? null : [].concat(s.type);
  c = {
    s,
    types: types && types.filter((t) => t !== 'null'),
    typeNull: !!types?.includes('null'),
    nullable: s.nullable === true,
    names: WRITTEN.get(s) || {},
    pp: isObj(s.patternProperties) ? Object.entries(s.patternProperties).map(([p, sch]) => [p, regexOf(p), sch]) : null,
    wo: null,
  };
  if (isObj(s.properties)) for (const [k, p] of Object.entries(s.properties)) if (isObj(p) && (p.writeOnly === true || p.allOf?.some((b) => b?.writeOnly === true))) (c.wo ??= new Set()).add(k);
  compiled.set(s, c);
  return c;
}
const IN_PLACE_LIMIT = 64;   // schemas applied to the SAME value one inside another: past this, it is a cycle

/** Every way `v` does not fit schema `s` (resolved), as { path, problem } pushed to `out`. `wo` is the
 *  writeOnly property names known from schemas applied to this same value (allOf siblings): a response
 *  never carries them, so `required` does not ask for them. `depth` counts schemas applied in place. */
function checkNode(s, v, path, ctx, out, wo = null, depth = 0) {
  if (s === undefined || s === null || s === true) return out;
  if (s === false) { out.push({ path: pathStr(path), problem: 'is present, but the document allows nothing here' }); return out; }
  if (typeof s !== 'object' || Array.isArray(s)) return out;
  if (typeof s.$ref === 'string') s = deref(s, ctx.spec);
  if (!isObj(s)) return checkNode(s, v, path, ctx, out, wo, depth);
  if (depth > IN_PLACE_LIMIT) throw new Error(`a schema${refName.has(s) ? ` (${refName.get(s)})` : ''} contains itself through allOf/oneOf/anyOf/not/if with nothing in between, so no value can be judged against it`);
  const memo = ctx.memo && !wo && v && typeof v === 'object';
  if (memo && passed.get(s)?.has(v)) return out;
  const before = out.length;
  checkHere(compile(s), v, path, ctx, out, wo, depth);
  if (memo && out.length === before) { let set = passed.get(s); if (!set) passed.set(s, (set = new WeakSet())); set.add(v); }
  return out;
}
const fits = (s, v, ctx, wo = null, depth = 0) => !checkNode(s, v, '', ctx, [], wo, depth).length;

function checkHere(c, v, path, ctx, out, wo, depth) {
  const s = c.s;
  const say = (problem) => out.push({ path: pathStr(path), problem });
  if (v === null && c.nullable) return out;   // nullable: true lets null through (see the top of the file)
  const k = kindOf(v);
  if (c.types && !(c.types.includes(k) || (k === 'integer' && c.types.includes('number')) || (v === null && c.typeNull))) {
    if (v === null) { say('is null, but the document does not allow null here'); return out; }
    const what = { integer: 'a number', number: 'a number', array: 'a list', object: 'an object', string: 'a string', boolean: 'a boolean' }[k];
    say(`is ${what}${k === 'number' && c.types.includes('integer') ? ' with a fraction' : ''}, but the document says ${c.types.length ? c.types.join(' or ') : 'null'}`);
    return out;
  }
  if (Array.isArray(s.enum) && !s.enum.some((e) => same(e, v))) {
    say(v === null ? 'is null, but the document does not allow null here' : `${show(v)} is not one of the documented values (${s.enum.filter((e) => e !== null).map(show).join(', ')})`);
    return out;
  }
  if (Object.hasOwn(s, 'const') && !same(s.const, v)) { say(v === null ? 'is null, but the document does not allow null here' : `${show(v)} is not the one documented value ${show(s.const)}`); return out; }
  const here = c.wo ? (wo ? new Set([...wo, ...c.wo]) : c.wo) : wo;   // writeOnly names for schemas applied to this value
  if (k === 'object') checkObject(c, v, path, ctx, out, here, depth);
  else if (k === 'array') checkArray(c, v, path, ctx, out, depth);
  else if (k === 'string') {
    const len = [...v].length;
    if (s.minLength !== undefined && len < s.minLength) say(`is ${len} characters long, but the document says at least ${s.minLength}`);
    if (s.maxLength !== undefined && len > s.maxLength) say(`is ${len} characters long, but the document says at most ${s.maxLength}`);
    if (typeof s.pattern === 'string') {
      const re = regexOf(s.pattern);
      if (!re) say(unreadable(s.pattern));
      else if (!re.test(v)) say(`${show(v)} does not match the documented pattern ${s.pattern}`);
    }
  } else if (k === 'integer' || k === 'number') {
    const exMin = typeof s.exclusiveMinimum === 'number' ? s.exclusiveMinimum : s.exclusiveMinimum === true ? s.minimum : undefined;
    const exMax = typeof s.exclusiveMaximum === 'number' ? s.exclusiveMaximum : s.exclusiveMaximum === true ? s.maximum : undefined;
    if (typeof s.minimum === 'number' && s.exclusiveMinimum !== true && v < s.minimum) say(`is ${v}, below the documented minimum ${s.minimum}`);
    if (typeof s.maximum === 'number' && s.exclusiveMaximum !== true && v > s.maximum) say(`is ${v}, above the documented maximum ${s.maximum}`);
    if (exMin !== undefined && v <= exMin) say(`is ${v}, but the document says more than ${exMin}`);
    if (exMax !== undefined && v >= exMax) say(`is ${v}, but the document says less than ${exMax}`);
    if (s.multipleOf && Math.abs(v / s.multipleOf - Math.round(v / s.multipleOf)) > 1e-9) say(`is ${v}, not a multiple of ${s.multipleOf}`);
  }
  if (s.not !== undefined && fits(s.not, v, ctx, null, depth + 1)) say('matches a schema the document rules out (not)');
  if (Array.isArray(s.allOf)) for (const b of s.allOf) checkNode(b, v, path, ctx, out, here, depth + 1);
  if (Array.isArray(s.oneOf)) checkAlts(c, 'oneOf', v, path, ctx, out, here, depth);
  if (Array.isArray(s.anyOf)) checkAlts(c, 'anyOf', v, path, ctx, out, here, depth);
  if (s.if !== undefined) {
    const branch = fits(s.if, v, ctx, null, depth + 1) ? s.then : s.else;
    if (branch !== undefined) checkNode(branch, v, path, ctx, out, here, depth + 1);
  }
  return out;
}

function checkAlts(c, kind, v, path, ctx, out, wo, depth) {
  const s = c.s, list = s[kind], names = c.names[kind] || [];
  const say = (problem) => out.push({ path: pathStr(path), problem });
  const disc = kind === 'oneOf' || !Array.isArray(s.oneOf) ? s.discriminator : undefined;
  // A discriminator picks the one alternative to check (the others are not checked: see the top of the file).
  if (disc?.propertyName && isObj(v)) {
    const prop = disc.propertyName, val = v[prop];
    if (val === undefined) { out.push({ path: subStr(path, prop), problem: 'is missing, and it is the discriminator that picks the alternative' }); return; }
    const k = altIndexFor(ctx.spec, disc, list, names, val);
    if (k >= 0) { checkNode(list[k], v, path, ctx, out, wo, depth + 1); return; }
    if (!(disc.mapping?.[val] === undefined && list.some((a, i) => !names[i]))) {   // inline alternatives: fall through and count
      out.push({ path: subStr(path, prop), problem: `${show(val)} does not name any of the alternatives (${list.map((a, i) => altWord(names, i)).join(', ')})` });
      return;
    }
  }
  const results = [];
  let n = 0;
  for (let i = 0; i < list.length; i++) {   // anyOf stops at the first fit, oneOf at the second
    const r = checkNode(list[i], v, path, ctx, [], wo, depth + 1);
    results.push(r);
    if (!r.length && (++n > 1 || kind === 'anyOf')) break;
  }
  if (kind === 'oneOf' ? n === 1 : n >= 1) return;
  if (n > 1) { say('fits more than one of the oneOf alternatives, but oneOf needs exactly one'); return; }
  if (!list.length) { say(`fits none of the 0 ${kind} alternatives`); return; }
  const best = results.reduce((b, r, k) => (r.length < results[b].length ? k : b), 0);
  say(`fits none of the ${list.length} ${kind} alternatives (closest is ${altWord(names, best)}: ${results[best][0].path} ${results[best][0].problem})`);
}

function checkObject(c, v, path, ctx, out, wo, depth) {
  const s = c.s, props = isObj(s.properties) ? s.properties : {};
  const say = (problem) => out.push({ path: pathStr(path), problem });
  const keys = Object.keys(v);
  if (Array.isArray(s.required)) for (const r of s.required) {
    if (Object.hasOwn(v, r) || wo?.has(r)) continue;   // writeOnly never comes back
    out.push({ path: subStr(path, r), problem: 'is missing, but the document says it is required' });
  }
  if (typeof s.minProperties === 'number' && keys.length < s.minProperties) say(`has ${keys.length} properties, but the document says at least ${s.minProperties}`);
  if (typeof s.maxProperties === 'number' && keys.length > s.maxProperties) say(`has ${keys.length} properties, but the document says at most ${s.maxProperties}`);
  if (isObj(s.dependentRequired)) for (const [a, needs] of Object.entries(s.dependentRequired)) {
    if (!Object.hasOwn(v, a) || !Array.isArray(needs)) continue;
    for (const b of needs) if (!Object.hasOwn(v, b)) out.push({ path: subStr(path, b), problem: `is missing, but the document says it is required when ${a} is present` });
  }
  if (isObj(s.dependentSchemas)) for (const [a, ds] of Object.entries(s.dependentSchemas)) if (Object.hasOwn(v, a)) checkNode(ds, v, path, ctx, out, wo, depth + 1);
  if (c.pp) for (const [p, re] of c.pp) if (!re) say(`could not be judged against patternProperties: the documented pattern ${p} is not a regular expression this checker can read`);
  for (const key of keys) {
    const at = sub(path, key), val = v[key];
    if (s.propertyNames !== undefined) {
      const bad = checkNode(s.propertyNames, key, '', ctx, [], null, 0);
      if (bad.length) out.push({ path: pathStr(at), problem: `has a name the document does not allow (propertyNames: the name ${bad[0].problem})` });
    }
    let matched = false;
    if (Object.hasOwn(props, key)) { checkNode(props[key], val, at, ctx, out); matched = true; }
    if (c.pp) for (const [, re, ps] of c.pp) if (re?.test(key)) { checkNode(ps, val, at, ctx, out); matched = true; }
    if (matched) continue;
    if (s.additionalProperties === false) out.push({ path: pathStr(at), problem: 'is not declared in the document, which allows no other properties (additionalProperties: false)' });
    else if (isObj(s.additionalProperties)) checkNode(s.additionalProperties, val, at, ctx, out);
  }
  if (s.unevaluatedProperties !== undefined && s.unevaluatedProperties !== true) {
    const seen = evaluatedKeys(s, v, ctx, depth, true);
    for (const key of keys) {
      if (seen.has(key)) continue;
      if (s.unevaluatedProperties === false) out.push({ path: subStr(path, key), problem: 'is not declared in the document, which allows no other properties (unevaluatedProperties: false)' });
      else checkNode(s.unevaluatedProperties, v[key], sub(path, key), ctx, out);
    }
  }
}

// The property names of `v` that schema `s` (and the subschemas that apply and pass) evaluate, for
// unevaluatedProperties.
function evaluatedKeys(s, v, ctx, depth, self = false) {
  const seen = new Set();
  s = deref(s, ctx.spec);
  if (!isObj(s)) return seen;
  if (depth > IN_PLACE_LIMIT) throw new Error('a schema contains itself through allOf/oneOf/anyOf with nothing in between, so no value can be judged against it');
  const props = isObj(s.properties) ? s.properties : {}, pp = isObj(s.patternProperties) ? Object.keys(s.patternProperties).map(regexOf) : [];
  for (const key of Object.keys(v)) {
    if (Object.hasOwn(props, key) || pp.some((re) => re?.test(key)) || s.additionalProperties !== undefined || (!self && s.unevaluatedProperties !== undefined)) seen.add(key);
  }
  const add = (sub) => { for (const key of evaluatedKeys(sub, v, ctx, depth + 1)) seen.add(key); };
  for (const b of s.allOf || []) add(b);
  for (const kind of ['oneOf', 'anyOf']) for (const b of s[kind] || []) if (fits(b, v, ctx, null, depth + 1)) add(b);
  if (s.if !== undefined) { if (fits(s.if, v, ctx, null, depth + 1)) { add(s.if); if (s.then !== undefined) add(s.then); } else if (s.else !== undefined) add(s.else); }
  if (isObj(s.dependentSchemas)) for (const [a, ds] of Object.entries(s.dependentSchemas)) if (Object.hasOwn(v, a)) add(ds);
  return seen;
}

function checkArray(c, v, path, ctx, out, depth) {
  const s = c.s;
  const say = (problem) => out.push({ path: pathStr(path), problem });
  if (s.minItems !== undefined && v.length < s.minItems) say(`has ${v.length} items, but the document says at least ${s.minItems}`);
  if (s.maxItems !== undefined && v.length > s.maxItems) say(`has ${v.length} items, but the document says at most ${s.maxItems}`);
  if (s.uniqueItems === true && v.length > 1) {
    const seen = new Map();
    for (let n = 0; n < v.length; n++) {
      const x = v[n], key = x && typeof x === 'object' ? `o${canonical(x)}` : `${typeof x}:${String(x)}`;
      if (seen.has(key)) { say(`has the same item twice ([${seen.get(key)}] and [${n}]), but the document says the items are unique`); break; }
      seen.set(key, n);
    }
  }
  const prefix = Array.isArray(s.prefixItems) ? s.prefixItems : [];
  v.forEach((item, n) => {
    if (n < prefix.length) checkNode(prefix[n], item, sub(path, n), ctx, out);
    else if (s.items === false) out.push({ path: subStr(path, n), problem: 'is an extra item the document does not allow' });
    else if (s.items !== undefined && !Array.isArray(s.items)) checkNode(s.items, item, sub(path, n), ctx, out);
  });
  if (s.contains !== undefined) {
    let n = 0;
    for (const item of v) if (fits(s.contains, item, ctx)) n++;
    const min = typeof s.minContains === 'number' ? s.minContains : 1;
    if (n < min) say(`has ${n} item${n === 1 ? '' : 's'} that fit its "contains" schema, but the document says at least ${min}`);
    if (typeof s.maxContains === 'number' && n > s.maxContains) say(`has ${n} items that fit its "contains" schema, but the document says at most ${s.maxContains}`);
  }
  if (s.unevaluatedItems !== undefined && s.unevaluatedItems !== true) {
    const seen = evaluatedItems(s, v, ctx, depth, true);
    v.forEach((item, n) => {
      if (n < seen.upto || seen.idx.has(n)) return;
      if (s.unevaluatedItems === false) out.push({ path: subStr(path, n), problem: 'is an extra item the document does not allow (unevaluatedItems: false)' });
      else checkNode(s.unevaluatedItems, item, sub(path, n), ctx, out);
    });
  }
}

function evaluatedItems(s, v, ctx, depth, self = false) {
  const seen = { upto: 0, idx: new Set() };
  s = deref(s, ctx.spec);
  if (!isObj(s)) return seen;
  if (depth > IN_PLACE_LIMIT) throw new Error('a schema contains itself through allOf/oneOf/anyOf with nothing in between, so no value can be judged against it');
  if (Array.isArray(s.prefixItems)) seen.upto = s.prefixItems.length;
  if (s.items !== undefined || (!self && s.unevaluatedItems !== undefined)) seen.upto = Infinity;
  if (s.contains !== undefined) v.forEach((item, n) => { if (fits(s.contains, item, ctx)) seen.idx.add(n); });
  const add = (sub) => { const e = evaluatedItems(sub, v, ctx, depth + 1); seen.upto = Math.max(seen.upto, e.upto); for (const n of e.idx) seen.idx.add(n); };
  for (const b of s.allOf || []) add(b);
  for (const kind of ['oneOf', 'anyOf']) for (const b of s[kind] || []) if (fits(b, v, ctx, null, depth + 1)) add(b);
  if (s.if !== undefined) { if (fits(s.if, v, ctx, null, depth + 1)) { add(s.if); if (s.then !== undefined) add(s.then); } else if (s.else !== undefined) add(s.else); }
  return seen;
}

// ───────────────────────────────────────── media types ─────────────────────────────────────────

const mediaBase = (t) => String(t).split(';')[0].trim().toLowerCase();
// One JSON value per body: application/json and any */*+json (problem+json, vnd.github.v3+json, ...).
const isJson = (t) => /^[^/]+\/([^;]*[+.-])?json$/.test(mediaBase(t));
// One JSON value per line: each line is checked against the schema.
const isJsonLines = (t) => /^[^/]+\/(x-)?(ndjson|jsonl|jsonlines|json-seq|x-jsonlines)$/.test(mediaBase(t));
// The JSON media type a reply is built from, independent of the order the document lists them in:
// application/json if listed, else the first of the others in sorted order.
const jsonTypeOf = (types) => types.find((t) => mediaBase(t) === 'application/json') ?? types.filter(isJson).sort()[0];
// The non-JSON media type a reply is built from, likewise independent of order.
const textTypeOf = (types) => types.find((t) => mediaBase(t) === 'text/plain') ?? [...types].sort()[0];
// The documented media type a real content-type falls under: exact, else type/*, else */*. undefined when none.
function mediaFor(types, ct) {
  const b = mediaBase(ct), major = b.split('/')[0];
  return types.find((t) => mediaBase(t) === b) ?? types.find((t) => mediaBase(t) === `${major}/*`) ?? types.find((t) => mediaBase(t) === '*/*');
}
const headerOf = (headers, name) => {
  if (!isObj(headers)) return undefined;
  for (const [k, v] of Object.entries(headers)) if (k.toLowerCase() === name) return Array.isArray(v) ? v.join(', ') : String(v);
  return undefined;
};

// What a text body's schema says it holds, for reading the text: a string (or anything), a scalar written as
// text (number, integer, boolean), or a structure (object, list) that this checker cannot read from text.
function textShape(schema, spec) {
  const s = deref(schema, spec);
  if (!isObj(s)) return 'string';
  const types = s.type === undefined ? null : [].concat(s.type).filter((t) => t !== 'null');
  if (!types || types.includes('string')) {
    if (!types && Array.isArray(s.allOf)) { for (const b of s.allOf) { const r = textShape(b, spec); if (r !== 'string') return r; } }
    return 'string';
  }
  if (types.some((t) => t === 'number' || t === 'integer' || t === 'boolean')) return 'scalar';
  return 'structure';
}

// A text body against a non-JSON media type. [] when it fits, or when the schema describes a structure that
// text cannot be read as (an XML or form body): that is not judged, and the enumerator says so in its `why`.
function checkText(spec, mt, media, text, ctx) {
  const schema = media?.schema;
  if (schema === undefined) return [];
  if (isJsonLines(mt)) {
    const out = [];
    String(text).split('\n').forEach((line, n) => {
      if (!line.trim()) return;
      let v;
      try { v = JSON.parse(line); } catch { out.push({ path: `body[line ${n + 1}]`, problem: `is not JSON, but the document says ${mt} (one JSON value per line)` }); return; }
      checkNode(schema, v, `body[line ${n + 1}]`, ctx, out);
    });
    return out;
  }
  const shape = textShape(schema, spec);
  if (shape === 'structure') return [];
  let v = text;
  if (shape === 'scalar') { try { const x = JSON.parse(String(text).trim()); if (typeof x === 'number' || typeof x === 'boolean') v = x; } catch { /* left as text: the checker says what it is */ } }
  return checkNode(schema, v, 'body', ctx, []);
}

const noBodyStatus = (op, status) => op.method === 'HEAD' || status === 204 || status === 304;

/** The response key a status falls under: the exact code, else its range (4XX), else default. */
function responseKey(responses, status) {
  const keys = Object.keys(responses);
  return keys.find((k) => k === String(status)) ?? keys.find((k) => k.toUpperCase() === `${Math.floor(status / 100)}XX`) ?? (keys.includes('default') ? 'default' : null);
}

function checkBody(spec, op, resp, real, memo = false) {
  const ctx = { spec, memo };
  const content = resp?.content || {}, types = Object.keys(content);
  const hasJson = Object.hasOwn(real, 'json'), hasText = Object.hasOwn(real, 'text');
  if (!hasJson && !hasText) {
    if (types.length && !noBodyStatus(op, real.status)) return [{ path: 'body', problem: `is missing, but the document says this status sends ${types.join(' or ')}` }];
    return [];
  }
  if (!types.length) return [{ path: 'body', problem: 'came back, but the document says this status has no body' }];
  const asJson = (mt) => {   // the body against one JSON media type
    let json = real.json;
    if (!hasJson) { try { json = JSON.parse(real.text); } catch { return [{ path: 'body', problem: `is not JSON, but the document says ${mt}` }]; } }
    const schema = content[mt].schema;
    return schema === undefined ? [] : checkNode(schema, json, 'body', ctx, []);
  };
  const asText = (mt) => checkText(spec, mt, content[mt], hasText ? real.text : typeof real.json === 'string' ? real.json : JSON.stringify(real.json), ctx);
  const ct = headerOf(real.headers, 'content-type');
  if (ct !== undefined) {   // the response says what it is: hold it to that media type
    const mt = mediaFor(types, ct);
    if (mt === undefined) return [{ path: 'body', problem: `came back as ${mediaBase(ct)}, but the document lists only ${types.join(', ')}` }];
    return isJson(mt) ? asJson(mt) : asText(mt);
  }
  // No content-type: the body fits if it fits one documented media type; the problems shown are the JSON one's.
  const jsonTypes = types.filter(isJson), first = jsonTypeOf(types);
  if (hasJson && !jsonTypes.length && !types.some(isJsonLines)) return [{ path: 'body', problem: `is JSON, but the document lists only ${types.join(', ')}` }];
  const order = [...(first ? [first] : []), ...jsonTypes.filter((t) => t !== first).sort(), ...types.filter((t) => !isJson(t)).sort()];
  let shown = null;
  for (const mt of order) {
    const r = isJson(mt) ? asJson(mt) : hasJson && !isJsonLines(mt) ? null : asText(mt);
    if (r === null) continue;
    if (!r.length) return [];
    shown ??= r;
  }
  return shown ?? [];
}

/** [] when a real captured response fits the document, else [{ path, problem }] in plain words. The body is
 *  held to the media type its content-type header names (when the capture has headers), else to any one. */
export function checkReal(spec, which, real) {
  const op = operationOf(spec, which);
  if (real?.throws) return [];   // the request failed: there is no response to hold against the document
  const key = responseKey(op.responses, real.status);
  if (key === null) return [{ path: 'status', problem: `${real.status} is not in the document, which lists ${Object.keys(op.responses).join(', ') || 'no responses'}` }];
  return checkBody(spec, op, op.responses[key], real);
}

// ───────────────────────────────────────── making bodies ─────────────────────────────────────────
// flatten() turns one schema into a single plain shape the builder reads, merging allOf branches (and a base
// with one alternative) so it knows what to make:
//   _types  the non-null types allowed (null = anything), _null  whether null is written as allowed,
//   _props / _req / _addl  the object rules, _alts  oneOf/anyOf alternatives, _lo / _hi / _mult / _patterns /
//   _formats  the number and string rules of every part, _srcs  the schemas a value made here must fit,
//   _refs  the $refs this schema is made of (how the builder notices it is going round a cycle).
// The merge only steers what is made: a leaf is taken only if the checker finds it fits _srcs, and a whole
// body only if the checker finds it fits the response's schema. A { $ref } left at a cycle is followed when
// met; building stops at the second visit of a $ref already being built.

const ANY = Object.freeze({ _types: null, _null: false, _props: {}, _req: new Set(), _refs: [], _srcs: [], _patterns: [], _formats: [], _mult: [] });
const NONE = Object.freeze({ never: true, _refs: [], _srcs: [] });
const flatMemo = new WeakMap();
const FLATTENING = Symbol('flattening');
const tighterLo = (a, b) => (!a ? b : !b ? a : a.v > b.v ? a : b.v > a.v ? b : { v: a.v, ex: a.ex || b.ex });
const tighterHi = (a, b) => (!a ? b : !b ? a : a.v < b.v ? a : b.v < a.v ? b : { v: a.v, ex: a.ex || b.ex });
const maxOf = (x, y) => (x === undefined ? y : y === undefined ? x : Math.max(x, y));
const minOf = (x, y) => (x === undefined ? y : y === undefined ? x : Math.min(x, y));
const uniq = (xs) => [...new Set(xs)];

function flatten(s, ctx) {
  if (s === undefined || s === null || s === true) return ANY;
  if (s === false) return NONE;
  if (typeof s !== 'object') return ANY;
  if (typeof s.$ref === 'string') s = deref(s, ctx.spec);
  if (!isObj(s)) return flatten(s, ctx);
  const memo = flatMemo.get(s);
  if (memo === FLATTENING) throw new Error(`a schema${refName.has(s) ? ` (${refName.get(s)})` : ''} contains itself through allOf/oneOf/anyOf with nothing in between: no value can be made for it`);
  if (memo) return memo;
  flatMemo.set(s, FLATTENING);
  let f;
  try { f = flattenHere(s, ctx); } catch (e) { flatMemo.delete(s); throw e; }
  flatMemo.set(s, f);
  return f;
}

function flattenHere(s, ctx) {
  let f = { ...s };
  delete f.allOf; delete f.oneOf; delete f.anyOf;
  let types = s.type === undefined ? null : [].concat(s.type);
  let nul = s.nullable === true || !!types?.includes('null');
  if (types) types = types.filter((t) => t !== 'null');
  if (Array.isArray(s.enum)) {
    if (s.enum.includes(null) && (types === null || nul)) nul = true;
    f.enum = s.enum.filter((v) => v !== null);
    if (!f.enum.length) { types = []; delete f.enum; }
  }
  if (Object.hasOwn(s, 'const') && s.const === null) { nul = nul || types === null; types = []; delete f.const; }
  // what to MAKE when no type is written (the checker infers nothing: an untyped schema allows any type)
  if (!types && (s.properties || s.required || s.additionalProperties !== undefined || s.patternProperties || s.minProperties)) types = ['object'];
  if (!types && (s.items !== undefined || s.prefixItems || s.contains !== undefined)) types = ['array'];
  f._types = types; f._null = nul;
  f._props = { ...(s.properties || {}) };
  f._req = new Set(s.required || []);
  f._addl = s.additionalProperties ?? s.unevaluatedProperties;
  f._lo = typeof s.minimum === 'number' ? { v: s.minimum, ex: s.exclusiveMinimum === true } : undefined;
  if (typeof s.exclusiveMinimum === 'number') f._lo = tighterLo(f._lo, { v: s.exclusiveMinimum, ex: true });
  f._hi = typeof s.maximum === 'number' ? { v: s.maximum, ex: s.exclusiveMaximum === true } : undefined;
  if (typeof s.exclusiveMaximum === 'number') f._hi = tighterHi(f._hi, { v: s.exclusiveMaximum, ex: true });
  f._mult = typeof s.multipleOf === 'number' && s.multipleOf > 0 ? [s.multipleOf] : [];
  f._patterns = typeof s.pattern === 'string' ? [s.pattern] : [];
  f._formats = typeof s.format === 'string' ? [s.format] : [];
  f._refs = refName.has(s) ? [refName.get(s)] : [];
  f._srcs = [s];
  if (s.allOf?.length) {   // merge every branch in; null only when this schema or every branch allows it
    const bs = s.allOf.map((b) => flatten(b, ctx));
    for (const b of bs) { f = mergeFlat(f, b); if (f.never) return NONE; }
    f._null = nul || bs.every((b) => b._null);
    f._srcs = [s];
  }
  if (s.oneOf && s.anyOf) throw new Error('a schema with both oneOf and anyOf is checked, but no body is made for it');
  const kind = s.oneOf ? 'oneOf' : s.anyOf ? 'anyOf' : null;
  if (kind) {
    if (f._alts) throw new Error(`a schema with its own ${kind} that also takes in a oneOf/anyOf through allOf is checked, but no body is made for it`);
    const written = WRITTEN.get(s)?.[kind] || [];
    let alts = s[kind].map((raw, i) => ({ raw, f: flatten(raw, ctx), name: written[i] }));
    const nullOnly = (a) => a.f._types?.length === 0 && a.f._null;
    if (alts.some(nullOnly)) { f._null = true; alts = alts.filter((a) => !nullOnly(a)); }
    if (alts.length === 1 && !s.discriminator) {
      const m = mergeFlat(f, alts[0].f);
      if (m.never) return NONE;
      f = { ...m, _null: f._null || alts[0].f._null, _srcs: [s] };
    } else if (alts.length) { f._alts = alts; f._altKind = kind; f._names = s[kind].map((x, i) => written[i]); f._list = s[kind]; }
  }
  return f;
}

/** Both schemas at once (allOf, or a base with one alternative): every rule of both, tightened where that is
 *  exact (bounds, lengths, required, enum), listed where it is not (pattern, format, multipleOf). Annotations
 *  (example, default) are the outer one's (`a`). Only steers the builder: what is made is checked. */
function mergeFlat(a, b) {
  if (b.never || a.never) return NONE;
  if (Object.hasOwn(a, 'const') && Object.hasOwn(b, 'const') && !same(a.const, b.const)) return NONE;
  const m = { ...b, ...a };
  const meet = (x, y) => x.flatMap((t) => (y.includes(t) ? [t] : t === 'number' && y.includes('integer') ? ['integer'] : t === 'integer' && y.includes('number') ? ['integer'] : []));
  m._types = a._types === null ? b._types : b._types === null ? a._types : meet(a._types, b._types);
  // null passes both only if each allows it; a part with no type at all does not rule it out
  m._null = (a._null || a._types === null) && (b._null || b._types === null) && (a._null || b._null);
  m._props = { ...b._props };
  for (const [k, v] of Object.entries(a._props)) define(m._props, k, Object.hasOwn(b._props, k) ? { allOf: [b._props[k], v] } : v);
  m._req = new Set([...b._req, ...a._req]);
  m._addl = a._addl === false || b._addl === false ? false : isObj(a._addl) && isObj(b._addl) ? { allOf: [b._addl, a._addl] } : isObj(a._addl) ? a._addl : isObj(b._addl) ? b._addl : a._addl ?? b._addl;
  m._lo = tighterLo(a._lo, b._lo); m._hi = tighterHi(a._hi, b._hi);
  m._mult = uniq([...(a._mult || []), ...(b._mult || [])]);
  m._patterns = uniq([...(a._patterns || []), ...(b._patterns || [])]);
  m._formats = uniq([...(a._formats || []), ...(b._formats || [])]);
  for (const k of ['minLength', 'minItems', 'minProperties']) m[k] = maxOf(a[k], b[k]);
  for (const k of ['maxLength', 'maxItems', 'maxProperties']) m[k] = minOf(a[k], b[k]);
  m.uniqueItems = a.uniqueItems === true || b.uniqueItems === true || undefined;
  m.writeOnly = a.writeOnly === true || b.writeOnly === true || undefined;
  if (a.enum && b.enum) { m.enum = a.enum.filter((x) => b.enum.some((y) => same(x, y))); if (!m.enum.length) { m._types = []; delete m.enum; } }
  if (a.items !== undefined && b.items !== undefined) m.items = { allOf: [b.items, a.items] };
  if (isObj(a.patternProperties) && isObj(b.patternProperties)) {
    m.patternProperties = { ...b.patternProperties };
    for (const [p, ps] of Object.entries(a.patternProperties)) define(m.patternProperties, p, Object.hasOwn(b.patternProperties, p) ? { allOf: [b.patternProperties[p], ps] } : ps);
  }
  if (a._alts && b._alts) throw new Error('two oneOf/anyOf lists meeting through allOf are checked, but no body is made for them');
  const alts = a._alts ? a : b._alts ? b : null;
  m._alts = alts?._alts; m._altKind = alts?._altKind; m._names = alts?._names; m._list = alts?._list;
  m.discriminator = alts ? alts.discriminator : (a.discriminator ?? b.discriminator);
  m._refs = [...new Set([...(a._refs || []), ...(b._refs || [])])];
  m._srcs = [...new Set([...(a._srcs || []), ...(b._srcs || [])])];
  delete m._merged; delete m._as;
  return m;
}

const stripAlts = (f) => ({ ...f, _alts: null, _altKind: null, discriminator: undefined, _merged: undefined, _as: undefined });
// The base schema met with alternative i, made once per schema and kept.
const altMerged = (f, i) => ((f._merged ??= [])[i] ??= mergeFlat(stripAlts(f), f._alts[i].f));
const altLabel = (f, i) => altWord(f._names || [], i);

// build() walks a schema and returns the FULL value (every field it can fill) plus a list of edits, each one
// change to that value: { path, del: true } or { path, set }. A reply is the full body, or the full body with
// one edit applied. SKIP means no value can be made here (a recursion, or rules nothing synthesized fits).

// Why no value was made here. A required field that cannot be made makes its parent unmakeable too; an
// optional one is left out and named in the full body's `why`.
const RECURSIVE = Symbol('recursive'), NOFIT = Symbol('nofit'), LIMIT = Symbol('limit');
const isSkip = (r) => typeof r === 'symbol';
const ALT_ABORT = Symbol('alt-abort'), OVER = Symbol('over');
const ENUM_CAP = 8;
// Bounds, per status, so any document enumerates in bounded time and memory:
//   BODY_NODES  values in the full body; past it, optional fields are left out (and the `why` says so)
//   ALT_NODES   values spent on other oneOf/anyOf alternatives; past it, further alternatives are not made
//   DEPTH       nesting past which optional fields are left out (and the `why` says so)
//   edit limit  variants kept for the cap to pick among, shallowest first: 5 x cap (at least 200) boolean
//               flips, and as many other variants
const BODY_NODES = 4000, ALT_NODES = 4000, DEPTH = 24;
const FORMATS = { 'date-time': '2024-01-15T09:30:00Z', date: '2024-01-15', time: '09:30:00', uuid: '3fa85f64-5717-4562-b3fc-2c963f66afa6',
  email: 'user@example.com', 'idn-email': 'user@example.com', uri: 'https://example.com/resource', url: 'https://example.com/resource', iri: 'https://example.com/resource',
  'uri-reference': '/resource', hostname: 'example.com', ipv4: '192.0.2.1', ipv6: '2001:db8::1', byte: 'ZXhhbXBsZQ==', binary: 'binary', password: 'secret' };

const say = (path) => (path.length ? path.reduce((s, k) => (typeof k === 'number' ? `${s}[${k}]` : s ? join(s, k) : k), '') : 'the body');

// A string for a pattern made only of literals, classes and simple quantifiers; null when it is not that simple.
function fromPattern(p) {
  let s = p.startsWith('^') ? p.slice(1) : p;
  if (s.endsWith('$') && !s.endsWith('\\$')) s = s.slice(0, -1);
  const esc = (d) => (d === 'd' ? '0' : d === 'w' ? 'a' : d === 's' ? ' ' : /[.\-\\/+*?()[\]{}|^$]/.test(d) ? d : null);
  let out = '';
  for (let i = 0; i < s.length;) {
    let atom;
    if (s[i] === '[') {
      const j = s.indexOf(']', i + 2);
      if (j < 0 || s[i + 1] === '^') return null;
      atom = s[i + 1] === '\\' ? esc(s[i + 2]) : s[i + 1];
      i = j + 1;
    } else if (s[i] === '\\') { atom = esc(s[i + 1]); i += 2; } else if ('()|*+?{}^$'.includes(s[i])) return null;
    else { atom = s[i] === '.' ? 'a' : s[i]; i++; }
    if (atom == null) return null;
    let n = 1;
    if (s[i] === '?' || s[i] === '*') { n = 0; i++; } else if (s[i] === '+') i++;
    else if (s[i] === '{') { const m = /^\{(\d+)(,\d*)?\}/.exec(s.slice(i)); if (!m) return null; n = +m[1]; i += m[0].length; }
    out += atom.repeat(n);
  }
  return out;
}

// Candidate values for a leaf of type t, made from its rules; the first the checker accepts is used.
function synth(t, f) {
  if (t === 'boolean') return [false];
  if (t === 'object') return [{}];
  if (t === 'array') return [[]];
  if (t === 'integer' || t === 'number') {
    const step = t === 'integer' ? 1 : 0.5;
    const lo = f._lo ? f._lo.v + (f._lo.ex ? step : 0) : undefined;
    const hi = f._hi ? f._hi.v - (f._hi.ex ? step : 0) : undefined;
    const plain = t === 'integer' ? 1 : 1.5;
    let v = lo !== undefined ? lo : hi !== undefined ? Math.min(hi, plain) : plain;
    if (t === 'integer') v = Math.ceil(v);
    const ms = f._mult || [];
    if (!ms.length) return [v];
    const fix = (x) => Math.round(x * 1e9) / 1e9;
    const out = [];
    for (const m of [...ms, ms.reduce((x, y) => x * y, 1)]) { out.push(fix(Math.ceil(v / m) * m)); if (hi !== undefined) out.push(fix(Math.floor(hi / m) * m)); }
    return uniq(out);
  }
  if (t === 'string') {
    const out = [];
    for (const fm of f._formats || []) if (FORMATS[fm]) out.push(FORMATS[fm]);
    for (const p of f._patterns || []) { const x = fromPattern(p); if (x !== null) out.push(x); }
    if (!(f._patterns || []).length) {
      let s = 'example';
      while (s.length < (f.minLength ?? 0)) s += 'x';
      out.push(f.maxLength !== undefined ? s.slice(0, f.maxLength) : s);
    }
    return out;
  }
  return ['value'];
}

// The value for a leaf: const, example, examples[0], default, first enum value, else made from the rules. The
// first candidate the checker finds fits every schema it comes from wins; NOFIT when none does.
function pickLeaf(f, t, ctx) {
  const tries = [];
  if (Object.hasOwn(f, 'const')) tries.push(f.const);
  if (f.example !== undefined) tries.push(f.example);
  if (Array.isArray(f.examples) && f.examples.length) tries.push(f.examples[0]);
  if (f.default !== undefined) tries.push(f.default);
  if (f.enum?.length) tries.push(f.enum[0]);
  tries.push(...synth(t, f));
  const v = tries.find((x) => !isSkip(x) && x !== null && fitsSrcs(f, x, ctx)) ?? NOFIT;
  return v && typeof v === 'object' ? copy(v) : v;   // never hand out (or freeze) the document's own example
}
const fitsSrcs = (f, x, ctx) => (f._srcs || []).every((s) => fits(s, x, ctx.check));

const isFreeText = (f) => !f.enum && !Object.hasOwn(f, 'const') && !(f._formats || []).length && !(f._patterns || []).length && !(f.minLength > 0);

function newCtx(spec, cap = 40) {
  return { spec, check: { spec, memo: false }, editLimit: Math.max(200, 5 * cap), emptied: false, stack: [], pool: 'main', used: { main: 0, alt: 0 },
    sink: [], sites: [], left: [], limited: 0, droppedAlts: 0, droppedEdits: 0, depthLimit: DEPTH, trial: false };
}
const spend = (ctx, n = 1) => {
  ctx.used[ctx.pool] += n;
  if (ctx.pool === 'alt' && ctx.used.alt > ALT_NODES) throw ALT_ABORT;
  if (ctx.used.main > BODY_NODES * 5) throw new Error(`the body is too large to make: its required fields alone pass ${BODY_NODES * 5} values`);
};
const overBudget = (ctx, path) => {
  if (path.length > ctx.depthLimit) return true;
  const over = ctx.used[ctx.pool] > (ctx.pool === 'alt' ? ALT_NODES : BODY_NODES);
  if (over && ctx.trial && ctx.pool === 'main') throw OVER;   // this depth does not fit: try a shallower one
  return over;
};
// Edits go to one sink with absolute paths; `depth` is how deep the change is (variants are kept shallow first).
const addEdit = (ctx, e) => ctx.sink.push({ depth: e.path.length, ...e });
// An optional field left out: say which, and why.
function leftOut(ctx, path, r) {
  if (r === LIMIT) { ctx.limited++; return; }
  if (ctx.pool === 'main') ctx.left.push({ name: say(path), depth: path.length, why: r === RECURSIVE ? ['it refers back to itself', 'they refer back to themselves'] : ['no value made fits its rules', 'no value made fits their rules'] });
}

// build() walks a schema and returns { value } (the FULL value; its edits, each one change to it, go to
// ctx.sink) or a symbol saying why no value can be made. Entering a schema made of a $ref that is already
// being built further up (the second visit) stops there: null if it may be null, else RECURSIVE. When no value
// can be made, everything the attempt recorded is taken back.
function build(f, path, ctx) {
  const refs = f._refs || [];
  if (refs.some((r) => ctx.stack.includes(r))) return f._null ? { value: null } : RECURSIVE;
  const mark = [ctx.sink.length, ctx.sites.length, ctx.left.length, ctx.limited, ctx.emptied];
  ctx.stack.push(...refs);
  let r;
  try { r = buildHere(f, path, ctx); } finally { ctx.stack.length -= refs.length; }
  if (isSkip(r)) { ctx.sink.length = mark[0]; ctx.sites.length = mark[1]; ctx.left.length = mark[2]; ctx.limited = mark[3]; ctx.emptied = mark[4]; }
  return r;
}

// Alternative i of f, met with the base and with its discriminator value set.
function altSchema(f, i, ctx) {
  return ((f._as ??= [])[i] ??= altSchemaOf(f, i, ctx));
}
function altSchemaOf(f, i, ctx) {
  const a = f._alts[i];
  let m = { ...altMerged(f, i), _refs: a.f._refs };   // the base's own $refs are already on the stack
  const disc = f.discriminator?.propertyName, val = disc ? discValueFor(ctx.spec, f.discriminator, f._names || [], f._list || [], i) : undefined;
  if (val !== undefined) m = { ...m, _props: { ...m._props, [disc]: { enum: [val] } }, _req: new Set([...m._req, disc]) };
  return m;
}

// Build alternative i at `path` as a variant, from the alternatives' own pool: its value replaces the node,
// and each change inside it becomes one more variant.
function altVariant(f, i, path, ctx) {
  const pool = ctx.pool, sink = ctx.sink, inner = [];
  ctx.pool = 'alt'; ctx.sink = inner;
  let r;
  try { r = build(altSchema(f, i, ctx), path, ctx); } catch (e) { if (e !== ALT_ABORT || pool === 'alt') throw e; ctx.droppedAlts++; r = LIMIT; } finally { ctx.pool = pool; ctx.sink = sink; }
  if (isSkip(r)) return;
  const label = `${say(path)} is ${altLabel(f, i)}`;
  addEdit(ctx, { path, set: r.value, why: label });
  for (const e of inner) ctx.sink.push({ path, alt: r.value, inner: e, why: `${label}, ${e.why}`, branch: e.branch, depth: e.depth });
}

function buildHere(f, path, ctx) {
  if (f.never || f._types?.length === 0) return f._null ? { value: null } : NOFIT;
  spend(ctx);
  const done = (value) => {
    if (f._null) addEdit(ctx, { path, set: null, why: `${say(path)} is null` });
    return { value };
  };
  if (f._alts) {   // the first alternative that can be built is in the full body; the others are variants
    let first = -1, r;
    for (let i = 0; i < f._alts.length && first < 0; i++) {
      r = ctx.pool === 'alt' && ctx.used.alt > ALT_NODES ? LIMIT : build(altSchema(f, i, ctx), path, ctx);
      if (!isSkip(r)) first = i;
    }
    if (first < 0) return f._null ? { value: null } : NOFIT;
    if (first + 1 < f._alts.length) {
      if (ctx.pool === 'main') ctx.sites.push({ f, path, from: first + 1, stack: [...ctx.stack] });   // made later, shallowest first
      else for (let i = first + 1; i < f._alts.length; i++) {
        if (ctx.used.alt > ALT_NODES) { ctx.droppedAlts += f._alts.length - i; break; }
        altVariant(f, i, path, ctx);
      }
    }
    return done(r.value);
  }
  const t = f._types === null ? 'any' : f._types[0];
  if (t === 'object' && (Object.keys(f._props).length || f._req.size)) {
    const value = {};
    const names = [...Object.keys(f._props), ...[...f._req].filter((n) => !Object.hasOwn(f._props, n))];
    for (const n of names) {
      const ps = Object.hasOwn(f._props, n) ? flatten(f._props[n], ctx) : isObj(f._addl) ? flatten(f._addl, ctx) : ANY;
      if (ps.writeOnly) continue;   // a writeOnly field is never sent back in a response
      const at = [...path, n], req = f._req.has(n);
      const r = !req && overBudget(ctx, at) ? LIMIT : build(ps, at, ctx);
      if (isSkip(r)) { if (req) return r; leftOut(ctx, at, r); continue; }
      define(value, n, r.value);
      if (!req) addEdit(ctx, { path: at, del: true, why: `optional field ${say(at)} missing` });
    }
    return done(value);
  }
  if (t === 'object') {   // a free-form object: its example, else one entry of its value schema, else {}
    const v = pickLeaf(f, t, ctx);
    if (!isSkip(v) && (Object.keys(v).length || !isObj(f._addl))) return done(v);
    const entry = isObj(f._addl) ? flatten(f._addl, ctx) : f._addl === false ? null : ANY;
    const r = entry && !overBudget(ctx, path) ? build(entry, [...path, 'key'], ctx) : NOFIT;
    if (isSkip(r)) return isSkip(v) ? v : done(v);
    if (!isSkip(v)) addEdit(ctx, { path, set: {}, why: `${say(path)} is an empty object` });
    return done({ key: r.value });
  }
  if (t === 'array') {
    const min = f.minItems ?? 0, max = f.maxItems ?? Infinity;
    if (f.uniqueItems && min > 1) return NOFIT;
    const before = ctx.used[ctx.pool];
    const r = max === 0 || (min === 0 && overBudget(ctx, path)) ? null : build(flatten(f.items, ctx), [...path, 0], ctx);
    if (r === null || isSkip(r)) return min > 0 ? (r ?? LIMIT) : done([]);   // a list that cannot hold items is simply empty
    let n = f.uniqueItems ? 1 : Math.max(min, Math.min(2, max));
    if (n > 1 && min <= 1 && overBudget(ctx, path)) n = 1;
    spend(ctx, (ctx.used[ctx.pool] - before) * (n - 1));   // the copies count too
    if (min === 0) addEdit(ctx, { path, set: [], why: `${say(path)} is an empty list` });
    if (min <= 1 && n > 1) addEdit(ctx, { path, set: [r.value], why: `${say(path)} has one item` });
    return done(Array.from({ length: n }, (_, k) => (k ? copy(r.value) : r.value)));   // distinct objects per item
  }
  const v = pickLeaf(f, t, ctx);
  if (isSkip(v)) return v;
  for (const e of (f.enum || []).slice(0, ENUM_CAP)) if (!same(e, v)) addEdit(ctx, { path, set: copy(e), why: `${say(path)} is ${show(e)}` });
  // a boolean usually picks a branch in the caller: the other value is a variant, kept longest under the cap
  if (typeof v === 'boolean' && !f.enum && !Object.hasOwn(f, 'const')) addEdit(ctx, { path, set: !v, why: `${say(path)} ${!v}`, branch: true });
  if (t === 'string' && !ctx.emptied && typeof path.at(-1) === 'string' && isFreeText(f)) {
    ctx.emptied = true;
    addEdit(ctx, { path, set: '', why: `${say(path)} is the empty string` });
  }
  return done(v);
}

// The full body and its variants for one schema: build the full body; then the other oneOf/anyOf alternatives,
// shallowest first, from their own pool; then order every variant by how deep its change is and keep the
// first editLimit (boolean flips are all kept).
// The full body is built breadth-first by iterative deepening: every optional field down to depth 1, then 2,
// and so on, keeping the deepest that fits in BODY_NODES (or that leaves nothing out). So a big document gives
// a body with all its shallow fields, rather than one long chain down the first field.
function buildBody(schema, ctx0) {
  let ctx = null, r;
  for (let d = 1; d <= DEPTH; d++) {
    const c = newCtx(ctx0.spec);
    Object.assign(c, { editLimit: ctx0.editLimit, depthLimit: d, trial: true });
    let t;
    try { t = build(flatten(schema, c), [], c); } catch (e) { if (e === OVER) break; throw e; }
    ctx = c; r = t;
    if (isSkip(t) || !c.limited) break;   // nothing was left out for depth: this is the whole body
  }
  if (!ctx) {   // even one level is over the budget: fill in order until it runs out
    ctx = newCtx(ctx0.spec);
    Object.assign(ctx, { editLimit: ctx0.editLimit, depthLimit: 1 });
    r = build(flatten(schema, ctx), [], ctx);
  }
  ctx.trial = false;
  Object.assign(ctx0, ctx);
  ctx = ctx0;
  if (isSkip(r)) return r;
  const sites = ctx.sites.map((x, k) => ({ ...x, k })).sort((a, b) => a.path.length - b.path.length || a.k - b.k);
  const plainDepths = ctx.sink.filter((e) => !e.branch).map((e) => e.depth).sort((a, b) => a - b);
  const deepest = plainDepths.length >= ctx.editLimit ? plainDepths[ctx.editLimit - 1] : Infinity;   // past this, variants are cut anyway
  for (const { f, path, from, stack } of sites) {
    if (ctx.used.alt > ALT_NODES || path.length > deepest) { ctx.droppedAlts += f._alts.length - from; continue; }
    ctx.stack = [...stack];
    for (let i = from; i < f._alts.length; i++) {
      if (ctx.used.alt > ALT_NODES) { ctx.droppedAlts += f._alts.length - i; break; }
      altVariant(f, i, path, ctx);
    }
  }
  ctx.stack = [];
  const edits = ctx.sink.map((e, k) => ({ e, k })).sort((a, b) => a.e.depth - b.e.depth || a.k - b.k).map((x) => x.e);
  let flips = 0, plain = 0;
  const kept = edits.filter((e) => (e.branch ? ++flips : ++plain) <= ctx.editLimit);
  ctx.droppedEdits = edits.length - kept.length;
  return { value: r.value, edits: kept };
}

/** Apply one edit to a copy of `value`, which sits `skip` path segments below the body's root. An edit inside
 *  another alternative carries that alternative's value and the edit to make in it. */
function applyEdit(value, e, skip = 0) {
  // Only the containers along the path are copied; everything else is shared with `value` (nothing is ever
  // changed in place, and bodies are deep-copied before they are handed out).
  const p = e.path.slice(skip);
  const put = () => (e.inner ? applyEdit(e.alt, e.inner, e.path.length) : e.set);
  if (!p.length) return e.del ? undefined : put();
  const shallow = (x) => (Array.isArray(x) ? [...x] : { ...x });
  const out = shallow(value);
  let node = out;
  for (const k of p.slice(0, -1)) { const next = shallow(node[k]); if (Array.isArray(node)) node[k] = next; else define(node, k, next); node = next; }
  if (e.del) { if (Array.isArray(node)) node.splice(p.at(-1), 1); else delete node[p.at(-1)]; } else if (Array.isArray(node)) node[p.at(-1)] = put(); else define(node, p.at(-1), put());
  return out;
}

// What the full body left out, for its `why`: names grouped by reason, at most three named per reason.
function leftOutWords(ctx) {
  const parts = [];
  const groups = new Map();
  for (const x of [...ctx.left].sort((p, q) => p.depth - q.depth)) { const k = x.why[0]; if (!groups.has(k)) groups.set(k, { why: x.why, names: [] }); groups.get(k).names.push(x.name); }
  for (const { why, names } of groups.values()) parts.push(`${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''} (${names.length > 1 ? why[1] : why[0]})`);
  if (ctx.limited) parts.push(`${ctx.limited} optional field${ctx.limited > 1 ? 's' : ''} left out at the size limit (nothing deeper than ${ctx.depthLimit} level${ctx.depthLimit > 1 ? 's' : ''})`);
  return parts.length ? `, except ${parts.join(', ')}` : '';
}

// Which status number each response key is enumerated as: 404 as itself, 2XX as its first code not otherwise
// listed, default as 500 (or the next free code) — always one that checkReal reads back under the same key.
function statusesOf(responses) {
  const keys = Object.keys(responses);
  const exact = new Set(keys.filter((k) => /^\d{3}$/.test(k)).map(Number));
  const ranges = keys.filter((k) => /^[1-5]XX$/i.test(k));
  const out = [...exact].map((code) => ({ key: String(code), code, from: '' }));
  for (const r of ranges) {
    const d = Number(r[0]) * 100;
    const code = Array.from({ length: 100 }, (_, k) => d + k).find((c) => !exact.has(c));
    if (code !== undefined) out.push({ key: r, code, from: ` (from ${r.toUpperCase()})` });
  }
  if (keys.includes('default')) {
    const covered = (c) => exact.has(c) || ranges.some((r) => Number(r[0]) === Math.floor(c / 100));
    const code = [500, 400, 502, 503, 422, 409, 300].find((c) => !covered(c));
    if (code !== undefined) out.push({ key: 'default', code, from: " (the document's default response)" });
  }
  const rank = (c) => (c >= 200 && c < 300 ? 0 : 1);
  return out.sort((a, b) => rank(a.code) - rank(b.code) || a.code - b.code);
}

// A header value in OpenAPI's simple style: a list as a,b; an object as k,v,k,v (k=v,k=v with explode).
function simpleStyle(v, explode) {
  if (Array.isArray(v)) return v.map((x) => (x && typeof x === 'object' ? JSON.stringify(x) : String(x))).join(',');
  if (isObj(v)) return Object.entries(v).map(([k, x]) => (explode ? `${k}=${x}` : `${k},${x}`)).join(',');
  return String(v);
}

// The documented headers of a response: { headers, missing } where missing names the required ones no value
// could be made for.
function headersOf(resp, spec) {
  const h = {}, missing = [];
  for (const [name, hd] of Object.entries(resp?.headers || {})) {
    if (/^content-type$/i.test(name)) continue;
    const viaContent = !hd?.schema && isObj(hd?.content) ? Object.entries(hd.content)[0] : null;
    const schema = hd?.schema ?? viaContent?.[1]?.schema;
    if (schema === undefined) { if (hd?.required) missing.push(name); continue; }
    const ctx = newCtx(spec);
    let r;
    try { r = build(flatten(schema, ctx), [], ctx); } catch (e) { if (e === OVER || e === ALT_ABORT) r = LIMIT; else throw e; }
    if (isSkip(r) || r.value === null) { if (hd?.required) missing.push(name); continue; }
    define(h, name.toLowerCase(), viaContent ? (isJson(viaContent[0]) ? JSON.stringify(r.value) : String(r.value)) : typeof r.value === 'string' ? r.value : simpleStyle(r.value, hd.explode === true));
  }
  return { headers: h, missing };
}

// A text reply for a non-JSON media type: { text, checked } or null when the schema allows no text this can make.
function textReply(spec, op, resp, mt, media, code) {
  const ok = (text) => !checkBody(spec, op, resp, { status: code, headers: { 'content-type': mt }, text }).length;
  const examples = [media.example, ...Object.values(media.examples || {}).map((e) => e?.value)].filter((x) => typeof x === 'string');
  if (media.schema === undefined) return { text: examples[0] ?? 'text', checked: false, why: 'the document gives no schema' };
  if (isJsonLines(mt)) {
    const ctx = newCtx(spec), r = buildBody(media.schema, ctx);
    if (isSkip(r)) return null;
    const text = `${JSON.stringify(r.value)}\n`;
    return ok(text) ? { text, checked: true } : null;
  }
  if (textShape(media.schema, spec) === 'structure') return { text: examples[0] ?? 'text', checked: false, why: `its schema describes a structure, which is not read from ${mt} text` };
  for (const x of examples) if (ok(x)) return { text: x, checked: true };
  const ctx = newCtx(spec);
  const r = build(flatten(media.schema, ctx), [], ctx);
  if (!isSkip(r) && r.value !== null && ok(String(r.value))) return { text: String(r.value), checked: true };
  return null;
}

// Every documented reply, grouped by status, with notes on what could not be made. A status's variants are
// only turned into bodies (copied, de-duplicated, checked) up to `cap`, in the order the cap keeps them.
function enumerate(spec, which, strict, cap) {
  const op = operationOf(spec, which);
  const groups = [], notes = [];
  const refuse = (msg) => { if (strict) throw new Error(msg); notes.push(msg); };
  for (const { key, code, from } of statusesOf(op.responses)) {
    const resp = op.responses[key] || {};
    const ctx = newCtx(spec, cap);
    const { headers, missing } = headersOf(resp, spec);
    if (missing.length) { refuse(`${code}: no reply made: the required header${missing.length > 1 ? 's' : ''} ${missing.join(', ')} could not be made from ${missing.length > 1 ? 'their' : 'its'} schema`); continue; }
    const content = resp.content || {}, types = Object.keys(content), jsonType = jsonTypeOf(types);
    const items = [];
    if (noBodyStatus(op, code) || !types.length) items.push({ reply: { status: code, headers }, why: `${code}${from} as documented, no body` });
    else if (!jsonType) {
      const mt = textTypeOf(types), t = textReply(spec, op, resp, mt, content[mt], code);
      if (!t) { refuse(`${code}: no reply made: no ${mt} text this can make fits the document's schema`); continue; }
      items.push({ reply: { status: code, headers: { ...headers, 'content-type': mt }, text: t.text }, why: `${code}${from} as documented, a ${mt} body${t.checked ? '' : ` (text body not checked against the document: ${t.why})`}` });
    } else {
      const media = content[jsonType], h = { ...headers, 'content-type': jsonType };
      if (media.schema === undefined) {
        const ex = media.example !== undefined ? media.example : Object.values(media.examples || {})[0]?.value;
        items.push({ reply: { status: code, headers: h, json: copy(ex !== undefined ? ex : {}) }, why: `${code}${from} as documented (the document gives no schema)` });
      } else {
        let r;
        try { r = buildBody(media.schema, ctx); } catch (e) { if (strict) throw e; notes.push(`${code}: ${e.message}`); continue; }
        if (isSkip(r)) { notes.push(`${code}: no body could be made that fits the schema${r === RECURSIVE ? ' (a required field refers back to itself)' : ''}`); continue; }
        if (ctx.droppedAlts) notes.push(`${code}: ${ctx.droppedAlts} oneOf/anyOf alternatives not made as variants (size or variant limit)`);
        const limit = ctx.limited ? ` (${ctx.limited} optional field${ctx.limited > 1 ? 's' : ''} left out at the size limit)` : '';
        if (ctx.droppedEdits) notes.push(`${code}: ${ctx.droppedEdits} deeper variants not kept (limit ${ctx.editLimit})`);
        // Turn variants into bodies (shallowest first) until `cap` boolean flips and `cap` others fit; the cap
        // then decides how many of each this status keeps.
        const cands = [{ edit: null, why: `${code}${from}, every documented field present${leftOutWords(ctx)}`, at: 0 },
          ...r.edits.map((e, k) => ({ edit: e, why: `${code}${from}, ${e.why}${limit}`, flip: !!e.branch, at: k + 1 }))];
        freeze(r.value);
        const seen = new Set(), made = { full: [], flips: [], others: [] };
        const at = (v, path) => path.reduce((x, k) => (x == null ? undefined : x[k]), v);
        for (const c of cands) {
          const list = c.edit ? (c.flip ? made.flips : made.others) : made.full;
          if (list.length >= Math.max(1, cap)) continue;
          const json = c.edit ? freeze(applyEdit(r.value, c.edit)) : r.value;
          if (json === undefined) continue;
          if (c.edit) {   // a variant differs from the full body only under its path: compare just that part
            const now = at(json, c.edit.path), was = at(r.value, c.edit.path);
            const id = `${JSON.stringify(c.edit.path)}${c.edit.del ? ' gone' : `=${jsonOf(now)}`}`;
            if ((!c.edit.del && (now === was || jsonOf(now) === jsonOf(was))) || seen.has(id)) continue;
            seen.add(id);
          }
          const problems = checkBody(spec, op, resp, { status: code, headers: { 'content-type': jsonType }, json }, true);
          if (problems.length) {   // never hand out a "documented" body the document does not allow
            const msg = `${c.why}: the body made does not fit the document (${problems.slice(0, 3).map((p) => `${p.path} ${p.problem}`).join('; ')})`;
            if (strict) throw new Error(msg);
            notes.push(`dropped ${msg}`);
            continue;
          }
          list.push({ reply: { status: code, headers: h, json }, why: c.why, at: c.at });
        }
        if (!made.full.length) continue;
        groups.push({ code, from, full: made.full[0], flips: made.flips, others: made.others });
        continue;
      }
    }
    if (items.length) groups.push({ code, from, full: items[0], flips: [], others: items.slice(1) });
  }
  const has = (c) => groups.some((g) => g.code === c);
  const extras = [];
  if (!has(500)) extras.push({ reply: { status: 500, headers: { 'content-type': 'application/json' }, json: { error: 'internal server error' } }, why: '500 with a small error body: not in the document', documented: false });
  if (!has(429)) extras.push({ reply: { status: 429, headers: { 'retry-after': '1' } }, why: '429 too many requests, retry after 1 second: not in the document', documented: false });
  extras.push({ reply: { throws: { code: 'ECONNRESET', message: 'socket hang up' } }, why: 'the network fails: not in the document', documented: false });
  capGroups(groups, cap - extras.length);
  return { op, groups, extras, notes };
}

/** The scripted replies for one operation: [{ reply, why, documented }]. */
export function enumerateReplies(spec, which, { cap = 40, strict = false } = {}) {
  const { groups, extras } = enumerate(spec, which, strict, cap);
  return [...groups.flatMap((g) => g.items), ...extras];
}

// The cap. Every status keeps its full body; the status with the most replies gives one up at a time until
// the documented replies fit beside the extras. Within a status, boolean flips (a boolean usually picks a
// branch in the caller) take up to half its variant slots, and any the other variants cannot fill; within
// each kind the shallowest changes stay. What is kept is listed shallowest first.
function capGroups(groups, budget) {
  const size = groups.map((g) => 1 + g.flips.length + g.others.length);
  let total = size.reduce((a, b) => a + b, 0);
  while (total > Math.max(0, budget)) {
    let k = -1;
    for (let i = 0; i < size.length; i++) if (size[i] > 1 && (k < 0 || size[i] >= size[k])) k = i;
    if (k < 0) break;
    size[k]--; total--;
  }
  groups.forEach((g, i) => {
    const slots = size[i] - 1;
    const flips = Math.min(g.flips.length, Math.max(Math.ceil(slots / 2), slots - g.others.length));
    const kept = [g.full, ...g.flips.slice(0, flips), ...g.others.slice(0, slots - flips)].sort((a, b) => a.at - b.at);
    g.items = kept.map(({ at, ...x }) => ({ ...x, documented: true }));
  });
}

// ───────────────────────────────────────── fingerprint ─────────────────────────────────────────

// An Example object as data: its value (or where it lives), never its prose.
const exampleData = (x) => (isObj(x) ? (typeof x.$ref === 'string' ? { $ref: x.$ref } : { value: x.value, externalValue: x.externalValue }) : x);

// Strip prose before hashing: description, summary, title, $comment, externalDocs and x- extensions at keyword
// positions (not property names), and the same inside Example objects (their value is kept).
function stripProse(node, inMap = false) {
  if (Array.isArray(node)) return node.map((n) => stripProse(n));
  if (!node || typeof node !== 'object') return node;
  const out = {};
  for (const [k, v] of Object.entries(node)) {
    if (inMap) define(out, k, stripProse(v));
    else if (isProse(k)) continue;
    else if (k === 'examples' && isObj(v)) define(out, k, Object.fromEntries(Object.entries(v).map(([n, x]) => [n, exampleData(x)])));
    else define(out, k, DATA.has(k) || k === 'examples' ? v : stripProse(v, MAPS.has(k)));
  }
  return out;
}

/** sha256 of what this operation can answer: its responses and parameters as written, plus every component
 *  they reach through $ref (each once, by name; Example objects too), with prose stripped. Hashing the written
 *  form plus the reachable components keeps this linear in the document even where schemas refer to each other
 *  in cycles. Key order is part of what is hashed and nothing is sorted: the order of properties decides which
 *  variants the cap keeps, so a reordering is reported as a change rather than risk missing one. (The media type
 *  a reply is built from does not depend on order: application/json first, then the others sorted.) */
export function fingerprint(spec, which) {
  const op = operationOf(spec, which), o = op.raw;
  const params = new Map();
  for (const p of [...(o.item.parameters || []), ...(o.op.parameters || [])]) {
    const r = p && typeof p.$ref === 'string' ? lookup(spec, p.$ref) : p;
    params.set(`${r?.in}:${r?.name}`, p);
  }
  const own = stripProse({ parameters: [...params.values()], responses: o.op.responses || {} });
  const reached = {}, todo = [own];
  const reach = (ref) => {   // a schema, response, header or Example object: its prose stripped (an Example keeps its value)
    if (Object.hasOwn(reached, ref)) return;
    define(reached, ref, stripProse(lookup(spec, ref)));
    todo.push(reached[ref]);
  };
  const walk = (node, inMap = false) => {   // collect $refs, not looking inside data (example values, enums ...)
    if (Array.isArray(node)) return node.forEach((n) => walk(n));
    if (!node || typeof node !== 'object') return;
    for (const [k, v] of Object.entries(node)) {
      if (!inMap && k === '$ref' && typeof v === 'string') reach(v);
      else if (!inMap && k === 'examples' && isObj(v)) { for (const x of Object.values(v)) if (isObj(x) && typeof x.$ref === 'string') reach(x.$ref); }
      else if (inMap || !(DATA.has(k) || k === 'examples')) walk(v, !inMap && MAPS.has(k));
    }
  };
  while (todo.length) walk(todo.pop());
  return createHash('sha256').update(JSON.stringify({ ...own, components: reached })).digest('hex');
}

/** A short plain-text summary for a terminal: method and path, then one line per status. */
export function describe(spec, which, { cap = 40 } = {}) {
  const { op, groups, extras, notes } = enumerate(spec, which, false, cap);
  const n = (k) => `${k} ${k === 1 ? 'reply' : 'replies'}`;
  const lines = [`${op.method} ${op.path}${op.id !== `${op.method} ${op.path}` ? `  (${op.id})` : ''}`];
  for (const g of groups) lines.push(`  ${g.code}  ${n(g.items.length)}${g.from}`);
  lines.push(`  not in the document: ${extras.map((x) => (x.reply.throws ? 'network failure' : x.reply.status)).join(', ')}`);
  for (const note of notes) lines.push(`  note: ${note}`);
  return lines.join('\n');
}
