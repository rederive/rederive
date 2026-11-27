// SIR editor analysis — the ONE engine behind `rdv lsp` (any LSP editor) and the VS Code extension (github.com/rederive/vscode-sir, which bundles it from npm).
// Every judgment is rdv's own: the per-file validator (validateText), the v0.5 lints, the PRIMARY-SHA256 binding and the
// oracle hashes — the editor never holds a second opinion, so what it underlines is what `rdv check` refuses.
// Pure over (path, text, ctx): ctx.read(path) → text | null (an open buffer first, then disk), ctx.list(dir) → file names,
// ctx.mode 'auto' | 'strict' | 'legacy'. Positions are LSP's: 0-based line, UTF-16 character (a JS string index).
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, basename, join, resolve } from 'node:path';
import { parse, canonicalSha, canonicalText, DIRECTIVES } from '../sir/sir-parse.mjs';
import { legacyPrintSha } from '../sir/legacy-print.mjs';
import { validateText } from '../sir/validate.mjs';
import { LANGS, boundSha, transcriptionLint, leakLint, pinLint, schemaLint, carriedDeclared, carriedBinding } from '../sir/v05.mjs';
import { vectorSetSha, ENCODING, TYPES } from '../sir/canon.mjs';
import { MEANINGS } from '../sir/directive-table.mjs';
import { linkSections } from './spec-sections.mjs';
import { familyFile } from '../words/shared/familyFile.mjs';
// what the editor says is decided by held words; the functions here read the document and its family, hand the words
// the facts and put their answers where the editor wants them
import { readingMode } from '../words/editor/readingMode.mjs';
import { oracleFileStatus } from '../words/editor/oracleFileStatus.mjs';
import { oracleHashStatus } from '../words/editor/oracleHashStatus.mjs';
import { oracleFinding } from '../words/editor/oracleFinding.mjs';
import { bindingFinding } from '../words/editor/bindingFinding.mjs';
import { familyFinding } from '../words/editor/familyFinding.mjs';
import { warningSeverity } from '../words/editor/warningSeverity.mjs';
import { diagnosticText } from '../words/editor/diagnosticText.mjs';
import { densityWarning } from '../words/editor/densityWarning.mjs';
import { leakFinding } from '../words/editor/leakFinding.mjs';
import { bindingHoverText } from '../words/editor/bindingHoverText.mjs';
import { oracleHoverText } from '../words/editor/oracleHoverText.mjs';
import { ruleHover } from '../words/editor/ruleHover.mjs';
import { hoverTarget } from '../words/editor/hoverTarget.mjs';
import { hashHoverKind } from '../words/editor/hashHoverKind.mjs';
import { valueHoverKind } from '../words/editor/valueHoverKind.mjs';
import { ruleNameExpected } from '../words/editor/ruleNameExpected.mjs';
import { completionPlace } from '../words/editor/completionPlace.mjs';
import { directiveOffered } from '../words/editor/directiveOffered.mjs';
import { rebindFix } from '../words/editor/rebindFix.mjs';
import { spellingFix } from '../words/editor/spellingFix.mjs';
import { legacyNameFix } from '../words/editor/legacyNameFix.mjs';
import { bindingsLens } from '../words/editor/bindingsLens.mjs';
import { bindingLens } from '../words/editor/bindingLens.mjs';
import { oracleLens } from '../words/editor/oracleLens.mjs';
import { ruleRefs as rulesNamed } from '../words/editor/ruleRefs.mjs';
import { wordAt } from '../words/editor/wordAt.mjs';
import { definitionKind } from '../words/editor/definitionKind.mjs';
import { directiveFold } from '../words/editor/directiveFold.mjs';
import { behaviorBlocks } from '../words/editor/behaviorBlocks.mjs';
import { symbolLabel } from '../words/editor/symbolLabel.mjs';
import { diagnosticChecks } from '../words/editor/diagnosticChecks.mjs';
import { lensesShown } from '../words/editor/lensesShown.mjs';
import { completionKind } from '../words/editor/completionKind.mjs';
// kept under its old name for those who import it from here (a declaration, so no held function of this file takes it as its own code)
export const ruleRefs = rulesNamed;

export const SEVERITY = { error: 1, warning: 2, info: 3, hint: 4 };   // LSP DiagnosticSeverity
const TAG_DEPRECATED = 2;
export const diskContext = (open = new Map(), mode = 'auto') => ({
  mode,
  read: (p) => (open.has(p) ? open.get(p) : existsSync(p) ? readFileSync(p, 'utf8') : null),
  list: (d) => { try { return readdirSync(d); } catch { return []; } },
});

// ---- the document and its family ---------------------------------------------------------------------------------------
export function load(path, text, ctx) {
  const dir = dirname(path), base = basename(path); const m = familyFile(base);   // the family() reader's own pattern: <unit>.<lang>.sir
  const unit = m ? m.unit : base.replace(/\.sir$/, ''), role = m ? 'language' : 'primary', lang = m ? m.lang : null;
  const langFiles = ctx.list(dir).map((f) => ({ f, fam: familyFile(f) })).filter((x) => x.fam && x.fam.unit === unit).map((x) => ({ lang: x.fam.lang, path: join(dir, x.f) })).sort((a, b) => a.lang.localeCompare(b.lang));
  const v05 = role === 'language' || langFiles.length > 0;   // a v0.5 family is held to the strict register; a lone v0.1–v0.4 primary is read as legacy
  const mode = readingMode(ctx.mode, v05);
  const primaryPath = join(dir, `${unit}.sir`);
  return { path, text, dir, unit, role, lang, langFiles, v05, mode, primaryPath, root: basename(dir) === 'sir' ? dirname(dir) : dir,
    lines: text.split(/\r\n|\r|\n/), ast: parse(text, { mode }).ast.filter((d) => d.kind !== 'comment') };
}
const primaryText = (doc, ctx) => (doc.role === 'primary' ? doc.text : ctx.read(doc.primaryPath));
const safeSha = (text) => { try { return canonicalSha(text); } catch { return null; } };
const shortSha = (h) => (h ? h.slice(0, 12) + '…' : '—');
// a directive's lines: its own, then every continuation up to the next directive (trailing blank lines excluded)
function spanOf(doc, i) {
  const d = doc.ast[i]; const next = doc.ast[i + 1]; let end = (next ? next.line : doc.lines.length + 1) - 2;
  while (end > d.line - 1 && !doc.lines[end].trim()) end--;
  return { start: d.line - 1, end };
}
const lineRange = (doc, line0) => { const l = doc.lines[line0] ?? ''; const s = l.length - l.trimStart().length; return { start: { line: line0, character: s }, end: { line: line0, character: l.length } }; };
const firstLine = (doc, name) => { const d = doc.ast.find((x) => x.name === name); return d ? d.line - 1 : 0; };

/** PRIMARY-SHA256 against the primary's canonical text: ok | stale | legacy | unbound | no-primary. */
export function bindingOf(langText, ptext) {
  const bound = boundSha(langText);
  if (ptext === null) return { status: 'no-primary', bound, primarySha: null };
  const primarySha = safeSha(ptext);
  if (!bound) return { status: 'unbound', bound, primarySha };
  if (bound === primarySha) return { status: 'ok', bound, primarySha };
  let legacy = false; if (primarySha !== null) { try { legacy = bound === legacyPrintSha(ptext); } catch {} }   // an unhashable primary (a lone surrogate) is never 'legacy': the legacy print would collide it
  return { status: legacy ? 'legacy' : 'stale', bound, primarySha };
}

const oracleMemo = new Map();
// what one oracle file holds, worked out once for each text of it
function oracleFile(path, text) {
  const hit = oracleMemo.get(path); if (hit && hit.text === text) return hit.o;
  let o = { ok: false };
  try { const j = JSON.parse(text); o = { ok: true, encoding: j.encoding, fileSha: j.canonicalSha256, frozen: j.frozen?.length ?? 0, heldout: j.heldout?.length ?? 0 };
    if (j.encoding === ENCODING) { try { o.vectors = vectorSetSha(j); } catch (e) { o.vectorsError = e.message; } } }
  catch (e) { o = { ok: false, error: e.message }; }
  oracleMemo.set(path, { text, o }); return o;
}
/** The primary's ORACLE line against the oracle file: the file's own hash, and the hash the primary declares (§10x). */
export function oracleOf(doc, ctx) {
  const i = doc.ast.findIndex((d) => d.name === 'ORACLE'); if (i < 0) return null;
  const d = doc.ast[i]; const value = [d.args, ...d.cont].join(' ');
  const rel = value.match(/->\s*(\S+)/)?.[1] ?? null; const declared = value.match(/CANONICAL-SHA256\s+([0-9a-f]{64})/)?.[1] ?? null;
  const out = { line: d.line - 1, rel, declared, path: rel ? resolve(doc.root, rel) : null };
  const text = rel ? ctx.read(out.path) : null; const o = text === null ? null : oracleFile(out.path, text);
  const status = oracleFileStatus(Boolean(rel), text !== null, Boolean(o?.ok), o?.encoding === ENCODING, !o?.vectorsError);
  if (!o) return { ...out, status };
  if (!o.ok) return { ...out, status, error: o.error };
  return { ...out, ...o, status: status ?? oracleHashStatus(o.vectors === o.fileSha, declared, o.vectors ?? null) };
}
// an oracle as the words that speak about it take it: every part a text or a number, hashes cut short
const orEmpty = (v) => v ?? '';
const oracleShown = (o) => ({ status: o.status, rel: orEmpty(o.rel), error: orEmpty(o.error), encoding: ENCODING, hashError: orEmpty(o.vectorsError), fileSha: shortSha(o.fileSha), vectors: shortSha(o.vectors), declared: shortSha(o.declared) });
const oracleCounted = (o) => ({ status: o.status, rel: orEmpty(o.rel), frozen: o.frozen ?? 0, heldout: o.heldout ?? 0, vectors: o.vectors ?? null });
/** The primary's rules: R<n> → { line (0-based), text, cited }. */
export function rulesOf(ptext) {
  const rules = new Map(); if (ptext === null) return rules;
  for (const d of parse(ptext).ast) if (/^R\d+$/.test(d.name)) rules.set(d.name, { line: d.line - 1, text: [d.args, ...d.cont].filter(Boolean).join(' '), cited: d.attrList.map(([k, v]) => `${k} ${v}`) });
  return rules;
}
// ---- diagnostics -------------------------------------------------------------------------------------------------------
const say = (code, msg) => linkSections(diagnosticText(code, msg)).replace(/\[(§[^\]]+)\]\([^)]*\)/g, '$1');   // a diagnostic is plain text: keep the § mark, drop the link
const LEGACY_NAMES = { SIR: 'UNIT', VARIANT: 'FIDELITY', 'CARRIED-DATA': 'CARRIED', NOTES: 'NOTE', 'GUARD-PINNED': 'PINNED' };

export function diagnostics(path, text, ctx) {
  const doc = load(path, text, ctx); const out = []; const seen = new Set();
  const push = (severity, code, line0, message, extra = {}) => { const k = `${code}|${line0}|${extra.key ?? ''}`; if (seen.has(k)) return; seen.add(k);
    out.push({ range: extra.range ?? lineRange(doc, line0), severity, code, source: 'rdv', message, ...(extra.tags ? { tags: extra.tags } : {}), ...(extra.data ? { data: extra.data } : {}) }); };
  const reg = doc.role === 'primary' ? 'P' : 'L';
  // 1. the validator's own per-file checks (a file-level finding, line 0, is placed on the directive it is about)
  const where = { E_SIG: 'SIG', E_STATE_ARG: 'STATE', E_STATE_KIND: 'KIND', W_STATE_UNDECLARED: 'KIND', W_NOTE_DENSITY: 'UNIT' };
  const at = (e) => (e.line ? e.line - 1 : where[e.code] ? firstLine(doc, where[e.code]) : 0);
  const ptext = primaryText(doc, ctx);
  let decl = null;
  const checks = {
    validator: () => { const v = validateText(text, { mode: doc.mode, reg }); for (const e of v.errors) push(SEVERITY.error, e.code, at(e), say(e.code, e.msg)); for (const w of v.warnings) push(warningSeverity(doc.mode, w.code), w.code, at(w), say(w.code, w.msg)); },
    legacyNames: () => { for (const d of doc.ast) if (d.kind === 'legacy' && LEGACY_NAMES[d.name]) push(SEVERITY.hint, 'W_LEGACY_DIRECTIVE', d.line - 1, `${d.name} is read, never written: v0.5 writes ${LEGACY_NAMES[d.name]}`, { tags: [TAG_DEPRECATED] }); },
    // 2. the v0.5 line lints (the validator runs them family-wide in lintFamily; here they keep their lines)
    carried: () => { if (ptext !== null) { try { decl = carriedDeclared(ptext); } catch (e) { if (doc.role === 'primary') push(SEVERITY.error, 'E_LINT', firstLine(doc, 'CARRIED'), `carried data: ${e.message}`); } } },
    lineLints: () => {
      for (const h of leakLint(text, { isPrimary: doc.role === 'primary' }).hits) { const f = leakFinding(doc.role === 'primary', h.what); push(SEVERITY.error, f.code, h.line - 1, f.message); }
      for (const h of pinLint(text).hits) push(SEVERITY.error, 'E_UNCITED_PIN', h.line - 1, say('E_UNCITED_PIN'));
      for (const h of schemaLint(text, decl?.name).hits) push(SEVERITY.error, 'E_CARRIED_AS_DEPENDENCY', h.line - 1, linkSections(h.what).replace(/\[(§[^\]]+)\]\([^)]*\)/g, '$1'));
    },
    codeShape: () => {
      const t = transcriptionLint(text);
      for (const h of t.hits) push(SEVERITY.info, 'I_CODE_SHAPE', h.line - 1, `code shape in the contract (${h.what}): a primary states behavior, not an implementation`);
      const dense = densityWarning(t.density, t.hitLines); if (dense !== null) push(SEVERITY.warning, 'W_TRANSCRIPTION_DENSITY', firstLine(doc, 'UNIT'), dense);
    },
    // 3. the family: binding, language registry, oracle
    languageFamily: () => familyOfLanguage(doc, text, ptext, push),
    primaryFamily: () => familyOfPrimary(doc, text, ctx, push),
  };
  for (const c of diagnosticChecks(doc.role, Boolean(doc.v05), doc.mode)) checks[c]();
  return out.sort((a, b) => a.range.start.line - b.range.start.line || a.severity - b.severity);
}
// a language file's own place in its family: its language, and its binding to the primary
function familyOfLanguage(doc, text, ptext, push) {
  if (!LANGS.has(doc.lang)) push(SEVERITY.error, 'E_LANG_REGISTRY', 0, `'${doc.lang}' is not in the closed language registry (${[...LANGS].join(', ')})`);
  const declared = doc.ast.find((d) => d.name === 'LANG');
  if (declared && declared.args !== doc.lang) push(SEVERITY.error, 'E_FAMILY', declared.line - 1, `LANG ${declared.args} ≠ the filename's language ${doc.lang}`);
  const b = bindingOf(text, ptext);
  const f = bindingFinding({ status: b.status, unit: doc.unit, bound: shortSha(b.bound), primary: shortSha(b.primarySha), langLine: declared ? declared.line - 1 : null, shaLine: firstLine(doc, 'PRIMARY-SHA256') });
  if (f) push(SEVERITY.error, f.code, f.line, f.message, f.rebind ? { data: { primarySha: b.primarySha } } : {});
}
// a primary's family: each language file's binding to it, and its oracle
function familyOfPrimary(doc, text, ctx, push) {
  for (const f of doc.langFiles) {
    if (!LANGS.has(f.lang)) { push(SEVERITY.error, 'E_LANG_REGISTRY', 0, `${basename(f.path)}: '${f.lang}' is not in the closed language registry (${[...LANGS].join(', ')})`); continue; }
    const lt = ctx.read(f.path); if (lt === null) continue; const b = bindingOf(lt, text);
    const found = familyFinding(basename(f.path), b.status, shortSha(b.bound)); if (found) push(SEVERITY.warning, found.code, firstLine(doc, 'UNIT'), found.message, { key: f.path });
  }
  const o = oracleOf(doc, ctx); const found = o ? oracleFinding(oracleShown(o)) : null;
  if (found) push(found.severity, found.code, o.line, found.message);   // never a quick fix: a hash that disagrees is a finding, not a typo
}
// ---- hover -------------------------------------------------------------------------------------------------------------
const REGISTER = { P: 'primary', L: 'language file', B: 'primary and language files' };
const KINDNAME = { lb: 'load-bearing — a claim the oracle or a gate checks', pr: 'prose — an unverified prior, never graded', legacy: 'legacy — read, never written' };
const ATTRS = {
  CITED: 'Attribute: what earned the rule or pin it follows — a rule (`CITED R2`), a fidelity (`CITED FIDELITY package`) or a source. Every PINNED needs one (§23a rule 4).',
  EARNED: 'What earned a rule or pin after an observed divergence: `EARNED round-<n> heldout <vector>`.',
  ANCHOR: 'What the contract (or this line) is anchored to (§12); `ref(<lang>:…)` is the §12x cross-language anchor.',
};
const TYPE_DOC = {
  text: 'Unicode text: a sequence of Unicode scalar values (`cu: utf8`). A lone surrogate has no neutral form; only the js extension can hold one.',
  bytes: 'A byte string, carried as canonical base64.', bool: '`true` or `false`.', none: 'The absent value. Equals only `none`.',
  i64: 'A signed 64-bit integer, exact (a decimal string on the wire).', u64: 'An unsigned 64-bit integer, exact.',
  f64: 'An IEEE-754 double. The 16 hex digits of its bits are normative: `-0` ≠ `+0`, every NaN is one NaN, no tolerance.',
  json: 'none | bool | f64 | text | list[json] | map[text, json] — no undefined, functions or dates (those are envelope facts).',
  tuple: '`tuple[A, B, …]`: a fixed-length sequence, one type per position.', list: '`list[T]`: any number of values of one type.',
  map: '`map[K, V]`: entries sorted by key (a text key by UTF-16 code units).', record: '`record[name: T, …]`: named fields, in declared order.',
};
const VALUE_DOC = {
  KIND: { FUNCTIONAL: 'The result depends only on the arguments (§1).', STATE: 'The unit mutates an argument; the oracle observes `{result, post}` (§11).', EFFECT: 'The unit crosses a `<domain>.<verb>` boundary; graded by a trace oracle (§7, §15).' },
  FIDELITY: { package: 'Reproduce the package exactly, quirks included (§12).', spec: 'Follow the cited standard; where the package deviates from it, the spec wins (§12).' },
  'ORACLE-CLASS': { deterministic: 'Expected values are fixed outputs (§15).', trace: 'Expected values are traces across the declared seam (§15).' },
};
// the rule the cursor is on: `R2`, or the one number of a range under it (`R1-R4` at the 4 → R4)
function ruleAt(line, ch) {
  const ref = ruleRefs(line).find((x) => ch >= x.start && ch <= x.end); if (!ref) return null;
  const sub = [...line.slice(ref.start, ref.end).matchAll(/R?(\d+)/g)].find((m) => ch >= ref.start + m.index && ch <= ref.start + m.index + m[0].length);
  return { name: sub ? `R${sub[1]}` : ref.name, start: ref.start, end: ref.end };
}
const md = (value) => ({ kind: 'markdown', value });
function directiveDoc(name) {
  const entry = DIRECTIVES[name] ?? (/^R\d+$/.test(name) ? 'P:lb' : null); if (!entry) return null;
  const [r, k] = entry.split(':'); const meaning = /^R\d+$/.test(name) ? 'One numbered rule under `BEHAVIOR`.' : MEANINGS[name];
  return `**${name}** · ${KINDNAME[k]} · ${REGISTER[r]}\n\n${linkSections(meaning)}`;
}
export function hover(path, text, pos, ctx) {
  const doc = load(path, text, ctx); const line = doc.lines[pos.line] ?? ''; const w = wordAt(line, pos.character); if (!w) return null;
  const range = (s, e) => ({ start: { line: pos.line, character: s }, end: { line: pos.line, character: e } });
  const said = (value) => ({ contents: md(value), range: range(w.start, w.end) });
  const own = doc.ast.find((d) => d.line - 1 === pos.line); const holder = holderOf(doc, pos.line);
  // a rule, alone or inside a range (`R1-R4`) — except a primary's own `R<n>` at column 0, which gets the directive hover
  const ref = ruleAt(line, pos.character);
  const target = hoverTarget(ref?.name ?? null, own?.name ?? null, w.word, w.start, Boolean(ATTRS[w.word]));
  if (target === 'rule') { const rules = rulesOf(primaryText(doc, ctx)); const r = rules.get(ref.name);
    const named = refsOf(doc, ref.name, ctx).filter((x) => !(x.path === doc.primaryPath && x.line === r?.line)).map((x) => ({ file: basename(x.path), line: x.line }));
    return { contents: md(ruleHover(ref.name, r ?? null, named)), range: range(ref.start, ref.end) }; }
  if (target === 'directive') { const d = directiveDoc(w.word); if (d) return said(d + (/^R\d+$/.test(w.word) ? '\n\n' + ruleHover(w.word, rulesOf(primaryText(doc, ctx)).get(w.word) ?? null, []).split('\n').slice(2).join('\n') : '')); }
  if (target === 'attribute') return said(`**${w.word}**\n\n${linkSections(ATTRS[w.word])}`);
  const hash = hashHoverKind(w.word, holder?.name ?? null, doc.role);
  const kind = hash ?? valueHoverKind(holder?.name ?? null, doc.role, Boolean(holder && VALUE_DOC[holder.name]?.[w.word]), Boolean(TYPE_DOC[w.word]) && w.start > 0, LANGS.has(w.word));
  const shows = {
    binding: () => { const b = bindingOf(text, primaryText(doc, ctx)); return bindingHoverText(b.status, doc.unit, b.primarySha); },
    oracle: () => { const o = oracleOf(doc, ctx); return oracleHoverText(o ? oracleCounted(o) : null); },
    hash: () => 'A SHA-256 (64 lowercase hex digits).',
    value: () => `**${holder.name} ${w.word}**\n\n${linkSections(VALUE_DOC[holder.name][w.word])}`,
    type: () => `**${w.word}** · abstract type (§10x)\n\n${linkSections(TYPE_DOC[w.word])}`,
    language: () => `**${w.word}** — a language in the closed registry (${[...LANGS].join(', ')})`,
  };
  return kind === null ? null : said(shows[kind]());
}
// the directive a line belongs to (its own line or one of its continuations)
function holderOf(doc, line0) { let h = null; for (const d of doc.ast) { if (d.line - 1 > line0) break; h = d; } return h; }

// ---- navigation --------------------------------------------------------------------------------------------------------
export function definition(path, text, pos, ctx) {
  const doc = load(path, text, ctx); const line = doc.lines[pos.line] ?? ''; const holder = holderOf(doc, pos.line);
  const ref = ruleAt(line, pos.character); const r = ref ? rulesOf(primaryText(doc, ctx)).get(ref.name) : undefined;
  const top = (p) => [{ path: p, line: 0, character: 0 }];
  const leads = {
    rule: () => [{ path: doc.primaryPath, line: r.line, character: 0 }],
    primary: () => (ctx.read(doc.primaryPath) === null ? [] : top(doc.primaryPath)),
    oracle: () => { const o = oracleOf(doc, ctx); return o?.path && ctx.read(o.path) !== null ? top(o.path) : []; },
    carried: () => { const b = carriedBinding(text); const base = b ? b.module.split('/').pop() : null; const p = b ? [join(doc.root, 'carried', base), join(doc.root, 'runs', base)].find((x) => ctx.read(x) !== null) : null; return p ? top(p) : []; },
    none: () => [],
  };
  return leads[definitionKind(Boolean(r), doc.role, holder?.name ?? null)]();
}
/** Every line in the family that names a rule (alone or in a range), the rule's own line first. */
export function references(path, text, pos, ctx) {
  const doc = load(path, text, ctx); const ref = ruleAt(doc.lines[pos.line] ?? '', pos.character); return ref ? refsOf(doc, ref.name, ctx) : [];
}
function refsOf(doc, name, ctx) {
  const files = [[doc.primaryPath, primaryText(doc, ctx)], ...doc.langFiles.map((f) => [f.path, f.path === doc.path ? doc.text : ctx.read(f.path)])];
  const out = [];
  for (const [p, t] of files) { if (t === null) continue; t.split(/\r\n|\r|\n/).forEach((l, i) => { for (const r of ruleRefs(l)) if (r.name === name) out.push({ path: p, line: i, character: r.start, endCharacter: r.end }); }); }
  return out;
}

// ---- outline, folding --------------------------------------------------------------------------------------------------
const SYMBOL = { File: 1, Module: 2, Namespace: 3, Class: 5, Method: 6, Property: 7, Field: 8, Interface: 11, Function: 12, Constant: 14, String: 15, Array: 18, Struct: 23, Event: 24 };
const symbolKind = (n) => (/^R\d+$/.test(n) ? SYMBOL.Function : { UNIT: SYMBOL.Module, SIG: SYMBOL.Interface, BEHAVIOR: SYMBOL.Namespace, PINNED: SYMBOL.Constant, EARNED: SYMBOL.Constant, CARRIED: SYMBOL.Struct, ORACLE: SYMBOL.Event, TABLE: SYMBOL.Array,
  NOTE: SYMBOL.String, DESCRIPTION: SYMBOL.String, RATIONALE: SYMBOL.String, PROVENANCE: SYMBOL.String, SCOPE: SYMBOL.String, INVARIANT: SYMBOL.String, ABI: SYMBOL.Class, MECHANISM: SYMBOL.Method }[n] ?? SYMBOL.Property);
const clip = (s, n = 60) => (Array.from(s).length > n ? Array.from(s).slice(0, n - 1).join('') + '…' : s);
export function documentSymbols(path, text, ctx) {
  const doc = load(path, text, ctx); const out = []; let behavior = null;
  doc.ast.forEach((d, i) => {
    const { start, end } = spanOf(doc, i); const isRule = /^R\d+$/.test(d.name);
    const label = symbolLabel(d.name, d.args, d.cont[0] ?? null);
    const sym = { name: label.name, detail: label.detail, kind: symbolKind(d.name),
      range: { start: { line: start, character: 0 }, end: { line: end, character: (doc.lines[end] ?? '').length } }, selectionRange: { start: { line: start, character: 0 }, end: { line: start, character: d.name.length } }, children: [] };
    if (isRule && behavior) { behavior.children.push(sym); behavior.range.end = sym.range.end; return; }
    behavior = d.name === 'BEHAVIOR' ? sym : null; out.push(sym);
  });
  return out;
}
export function foldingRanges(path, text, ctx) {
  const doc = load(path, text, ctx); const out = [];
  const items = doc.ast.map((d, i) => { const { start, end } = spanOf(doc, i); return { name: d.name, start, end }; });
  const blocks = behaviorBlocks(items); const close = (i) => { for (const b of blocks) if (b.after === i) out.push({ startLine: b.startLine, endLine: b.endLine }); };
  items.forEach((d, i) => { const f = directiveFold(d.name, d.start, d.end); if (f) out.push(f); close(i); });
  close(items.length); return out;
}

// ---- completion --------------------------------------------------------------------------------------------------------
const COMPLETION = { Keyword: 14, Snippet: 15, Value: 12, Reference: 18, TypeParameter: 25, EnumMember: 20 };
export function completion(path, text, pos, ctx) {
  const doc = load(path, text, ctx); const line = (doc.lines[pos.line] ?? '').slice(0, pos.character);
  const holder = holderOf(doc, pos.line); const { place, head } = completionPlace(line, holder?.name === 'SIG' && doc.role === 'primary');
  const items = {
    directive: () => directiveItems(doc, ctx),
    rules: () => [...rulesOf(primaryText(doc, ctx))].map(([n, r]) => ({ label: n, kind: COMPLETION.Reference, detail: clip(r.text, 80), documentation: md(r.text) })),
    values: () => Object.entries(VALUE_DOC[head]).map(([v, d]) => ({ label: v, kind: COMPLETION.EnumMember, documentation: md(linkSections(d)) })),
    languages: () => [...LANGS].map((l) => ({ label: l, kind: COMPLETION.EnumMember })),
    types: () => [...TYPES, 'tuple', 'list', 'map', 'record'].map((t) => ({ label: t, kind: COMPLETION.TypeParameter, documentation: md(linkSections(TYPE_DOC[t])), ...(['tuple', 'list', 'map', 'record'].includes(t) ? { insertText: `${t}[\${1}]`, insertTextFormat: 2 } : {}) })),
    none: () => [],
  };
  return items[completionKind(place, ruleNameExpected(line), head, Boolean(VALUE_DOC[head]))]();
}
// at the start of a line: every directive this kind of file may write, and for a primary its next rule
function directiveItems(doc, ctx) {
  const reg = doc.role === 'primary' ? 'P' : 'L'; const items = [];
  for (const [name, entry] of Object.entries(DIRECTIVES)) { if (!directiveOffered(entry, reg)) continue; const [r, k] = entry.split(':');
    const item = { label: name, kind: COMPLETION.Keyword, detail: `${k === 'lb' ? 'load-bearing' : 'prose'} · ${REGISTER[r]}`, documentation: md(linkSections(MEANINGS[name])), insertText: name + ' ' };
    if (name === 'PINNED') Object.assign(item, { kind: COMPLETION.Snippet, insertText: 'PINNED ${1|regex,charset,grammar,text,set,const,names,number|} ${2:NAME} = ${3:literal} CITED ${4:R1}', insertTextFormat: 2 });
    if (name === 'ORACLE') Object.assign(item, { kind: COMPLETION.Snippet, insertText: `ORACLE value -> oracles/${doc.unit}.json CANONICAL-SHA256 \${1:hash}`, insertTextFormat: 2 });
    if (name === 'UNIT') item.insertText = `UNIT ${doc.unit}`;
    if (name === 'LANG' && doc.lang) item.insertText = `LANG ${doc.lang}`;
    if (name === 'PRIMARY-SHA256') { const sha = safeSha(primaryText(doc, ctx) ?? ''); if (sha && ctx.read(doc.primaryPath) !== null) { item.insertText = `PRIMARY-SHA256 ${sha}`; item.detail = `bind to ${doc.unit}.sir as it is now (${shortSha(sha)})`; } }
    items.push(item); }
  if (doc.role === 'primary') { const n = Math.max(0, ...doc.ast.filter((d) => /^R\d+$/.test(d.name)).map((d) => +d.name.slice(1))) + 1; if (doc.ast.some((d) => d.name === 'BEHAVIOR')) items.unshift({ label: `R${n}`, kind: COMPLETION.Keyword, detail: 'the next rule', insertText: `R${n} `, sortText: '0' }); }
  return items;
}
// ---- formatting, fixes, lenses -----------------------------------------------------------------------------------------
/** The binding normal form (§23b) as the layout: it can only change what the binding already ignores, so a formatted file
 *  keeps its hash — and every language file stays bound. → the new text, or null when there is nothing to change. */
export function format(text) { let t; try { t = canonicalText(text); } catch { return null; } return t === text ? null : t; }
export function codeActions(path, text, diags, ctx) {
  const doc = load(path, text, ctx); const out = [];
  for (const d of diags) {
    const l0 = d.range.start.line, l = doc.lines[l0] ?? '';
    const fixes = [rebindFix({ code: d.code, line: l0, text: l, primarySha: d.data?.primarySha ?? null, unit: doc.unit }), spellingFix(d.code, l0, l), legacyNameFix(d.code, l0, l, LEGACY_NAMES)];
    for (const f of fixes.filter(Boolean)) out.push({ title: f.title, diagnostic: d, edits: [{ range: f.range, newText: f.newText }] });
  }
  return out;
}
/** One line of state above the lines a reviewer checks: the family's bindings, the oracle, this file's binding. */
export function codeLenses(path, text, ctx) {
  const doc = load(path, text, ctx); const out = [];
  const o = doc.role === 'primary' ? oracleOf(doc, ctx) : null;
  const shows = {
    bindings: () => { const parts = doc.langFiles.map((f) => { const t = ctx.read(f.path); return { lang: f.lang, path: f.path, status: t === null ? 'unreadable' : bindingOf(t, text).status }; }); out.push({ line: firstLine(doc, 'UNIT'), ...bindingsLens(parts.map((p) => ({ lang: p.lang, status: p.status }))), command: 'sir.open', arguments: parts.map((p) => p.path) }); },
    legacyNote: () => { out.push({ line: firstLine(doc, 'UNIT'), title: 'single-file SIR (pre-v0.5): read in the legacy register' }); },
    oracle: () => { out.push({ line: o.line, ...oracleLens(o.status, o.frozen ?? 0, o.heldout ?? 0), ...(o.path && ctx.read(o.path) !== null ? { command: 'sir.open', arguments: [o.path] } : {}) }); },
    binding: () => { const b = bindingOf(text, primaryText(doc, ctx)); out.push({ line: firstLine(doc, 'PRIMARY-SHA256'), ...bindingLens(b.status, doc.unit, Boolean(b.primarySha), shortSha(b.primarySha)), ...(ctx.read(doc.primaryPath) !== null ? { command: 'sir.open', arguments: [doc.primaryPath] } : {}) }); },
  };
  for (const l of lensesShown(doc.role, doc.langFiles.length, doc.v05 === false, doc.mode, o !== null)) shows[l]();
  return out;
}
