#!/usr/bin/env node
// sir-validate.mjs <unitDir> [--mode strict|legacy] [--enforce-density] [--json] — THE validator: one parse, three tiers.
//   ERROR    — facts, mechanically decidable; refuses stamp/pack; re-checked consumer-side. Exit code 1.
//   WARN     — deterministic heuristics (transcription density, note density, legacy forms). Advisory unless --enforce-density.
//   ADVISORY — Jev (semantic), a separate channel, never in the exit code.
//   facts    — what pack stamps FROM (primary sha over the canonical print, languages, features, carried, oracle).
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs'; import { keptIsCurrent } from '../words/shared/keptIsCurrent.mjs'; import { join, basename, resolve } from 'node:path';
import { family, lintFamily, carriedBinding, carriedTable, checkCarried, directive, pinCited } from './v05.mjs';
import { parse } from './sir-parse.mjs'; import { parseSig, parseTypeDecl, vectorSetSha, ENCODING, decode } from './canon.mjs'; import { dirname } from 'node:path';
import { numbersIn } from '../words/validate/numbersIn.mjs'; import { sigAllJson } from '../words/validate/sigAllJson.mjs'; import { scopeWaivesTypes } from '../words/validate/scopeWaivesTypes.mjs'; import { anchorIsOwnCode } from '../words/validate/anchorIsOwnCode.mjs'; import { ruleDebt } from '../words/validate/ruleDebt.mjs';
import { wordingUnstated } from '../words/validate/wordingUnstated.mjs'; import { unstatedTextNote } from '../words/validate/unstatedTextNote.mjs'; import { numbersKey } from '../words/validate/numbersKey.mjs'; import { familyErrorCode } from '../words/validate/familyErrorCode.mjs'; import { lintProblemCode } from '../words/validate/lintProblemCode.mjs'; import { carriedErrorCode } from '../words/validate/carriedErrorCode.mjs'; import { oracleFindings } from '../words/validate/oracleFindings.mjs'; import { declaredOracleSha } from '../words/validate/declaredOracleSha.mjs';
import { findingsDeduped } from '../words/validate/findingsDeduped.mjs'; import { unknownDirectiveCode } from '../words/validate/unknownDirectiveCode.mjs'; import { registerMisfit } from '../words/validate/registerMisfit.mjs'; import { noteDensity } from '../words/validate/noteDensity.mjs'; import { stateFindings } from '../words/validate/stateFindings.mjs'; import { tableKeys } from '../words/validate/tableKeys.mjs'; import { keyNamesKind } from '../words/validate/keyNamesKind.mjs'; import { keySeen } from '../words/validate/keySeen.mjs'; import { unexercisedRows } from '../words/validate/unexercisedRows.mjs';
export const PSEUDO = new Set(['LET', 'FOR', 'RETURN', 'NODE', 'CONTROL', 'ERROR', 'THROW-PATHS', 'BEHAVIORAL', 'OBSERVABLE', 'PURITY', 'FIREWALL', 'ELSE', 'TERMINATOR-SPLIT', 'STEP', 'GATE', 'IF', 'WHILE']);
export const META = new Set(['EMISSION', 'RE-EMITTER', 'EMISSION-CONTRACT', 'EMITTER-DIRECTIVE', 'EMISSION-INTERFACE', 'ABOUT', 'SETUP', 'FINALIZE']);

// THE TABLES OF VALUES EVERY OTHER CONTRACT STATES, READ ONCE. A unit whose rules hold a table is compared with every other unit's
// rules, and each comparison read and parsed the other contract again: with 500 units that was most of a full check. What a
// contract's rules hold is kept while the file system says the file is the one that was read (the word keptIsCurrent).
const RULE_TABLES = new Map();
const ruleText = (d) => [d.args, ...d.cont].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
function ruleTables(path) { let seen, txt; const kept = RULE_TABLES.get(path) ?? null;
  try { const st = statSync(path, { bigint: true }); seen = { modified: st.mtimeNs.toString(), size: Number(st.size) }; if (keptIsCurrent(kept === null ? null : kept.seen, seen)) return kept.keys; txt = readFileSync(path, 'utf8'); } catch { return null; }
  const keys = parse(txt).ast.filter((d) => /^R\d+$/.test(d.name)).map((d) => numbersKey(ruleText(d))); RULE_TABLES.set(path, { seen, keys }); return keys; }

export function validate(unitDir, { mode = 'strict', enforceDensity = false, gate = 0.10, unit: unitName = null, debt = false } = {}) {   // `unit`: a multi-unit bundle root (sir/<unit>.sir, oracles/<unit>.json) — the dir's basename otherwise
  const errors = [], warnings = [], advisories = [];
  const E = (code, where, line, msg = '') => errors.push({ code, where, line, msg: String(msg).slice(0, 120) });
  const W = (code, where, line, msg = '') => warnings.push({ code, where, line, msg: String(msg).slice(0, 120) });
  const unit = unitName ?? basename(resolve(unitDir)); const facts = { unit, mode };
  let fam;
  // a SIR file must be VALID UTF-8 before anything binds it (canonical_text, round 1). Reading it leniently would turn every
  // invalid byte sequence into U+FFFD, so two files differing only there would bind alike; decode the raw bytes strictly instead.
  const sirDir = join(unitDir, 'sir'); let unicodeOk = true; const strictUtf8 = new TextDecoder('utf-8', { fatal: true });
  if (existsSync(sirDir)) for (const f of readdirSync(sirDir).filter((x) => x.endsWith('.sir'))) { try { strictUtf8.decode(readFileSync(join(sirDir, f))); } catch { E('E_NOT_UNICODE', f, 0, 'not valid UTF-8: an invalid byte sequence would read as U+FFFD and bind like any other'); unicodeOk = false; } }
  if (!unicodeOk) return finish();
  try { fam = family(join(unitDir, 'sir'), unit); } catch (e) { E('E_NO_PRIMARY', 'primary', 0, e.message); return finish(); }
  for (const w of fam.warnings ?? []) W('W_LEGACY_BINDING', 'family:' + w.split(':')[0], 0, w);   // valid, but under-covers its primary: re-bind
  for (const err of fam.errors) E(familyErrorCode(err), 'family:' + err.split(':')[0], 0, err);   // keyed per file: every stale language file is its own declared error
  const files = [['primary', fam.primary, 'P'], ...Object.entries(fam.langs).map(([l, e]) => [l, e.text, 'L'])];
  for (const [where, text, reg] of files) { const r = validateText(text, { mode, reg }); for (const e of r.errors) E(e.code, where, e.line, e.msg); for (const w of r.warnings) W(w.code, where, w.line, w.msg); }
  const lint = lintFamily(fam, { maxDensity: gate });
  for (const p of lint.problems) {
    const code = lintProblemCode(p);
    if (code === 'SEEN') continue;   // already reported from fam.errors
    if (code === 'DENSITY') (enforceDensity ? E : W)(enforceDensity ? 'E_TRANSCRIPTION_DENSITY' : 'W_TRANSCRIPTION_DENSITY', 'primary', 0, p);
    else E(code, p.split(':')[0], 0, p);
  }
  facts.primarySha = fam.primarySha; facts.languages = Object.keys(fam.langs); facts.features = fam.features; facts.transcriptionDensity = +lint.transcription.density.toFixed(3);
  const decl = lint.carried;
  if (decl) {
    facts.carried = { name: decl.name, sha: decl.sha, perLanguage: {} };
    for (const [lang, e] of Object.entries(fam.langs)) {
      const b = carriedBinding(e.text); if (!b) { E('E_CARRIED_UNBOUND', lang, 0, decl.name); continue; }
      const base = b.module.split('/').pop(); const path = [join(unitDir, 'carried', base), join(unitDir, 'runs', base)].find(existsSync);
      if (!path) { E('E_CARRIED_MISSING', lang, 0, b.module); continue; }
      let table; try { table = carriedTable(lang, path, decl); }   // the declaration drives the reader: a SHAPE misfit is EXPLAINED, not a hash-mismatch
      catch (err) { facts.carried.perLanguage[lang] = 'unparseable'; E('E_CARRIED_UNPARSEABLE', lang, 0, err.message.startsWith(path) ? base + err.message.slice(path.length) : err.message); continue; }   // reported, never an abort
      let c; try { c = checkCarried(decl, table); } catch (e) { E('E_CARRIED_DECL', lang, 0, e.message); continue; }   // a refusal is reported, never a crash (#123)
      facts.carried.perLanguage[lang] = c.status;
      const code = carriedErrorCode(c.status); if (code !== null) E(code, lang, 0, `${c.status} (${c.sha.slice(0, 12)})`);
    }
  }
  if (debt) for (const d of contractDebt(unitDir, unit, fam.primary)) warnings.push({ code: d.code, where: 'primary', line: d.line ?? 0, msg: d.msg.slice(0, 120), detail: d.msg });
  const op = join(unitDir, 'oracles', `${unit}.json`);
  if (!existsSync(op)) W('W_NO_ORACLE', 'oracle', 0);
  else { const o = JSON.parse(readFileSync(op, 'utf8'));
    if (o.encoding !== ENCODING) W('W_ORACLE_LEGACY', 'oracle', 0, 'untyped — run tools/encode-oracle.mjs');
    else { const vs = vectorSetSha(o);
      for (const f of oracleFindings(String(o.canonicalSha256), vs, declaredOracleSha(directive(fam.primary, 'ORACLE') ?? null))) (f.tier === 'error' ? E : W)(f.code, f.where, 0, f.msg);
      facts.oracle = { frozen: o.frozen.length, heldout: o.heldout.length, sha: vs }; } }
  advisories.push({ tier: 'jev', status: (process.env.JEV_API_KEY || process.env.TYPESAFE_API_KEY || existsSync(process.env.JEV_ENV_FILE ?? join(process.env.HOME ?? '', 'jev-bakeoff', '.env'))) ? 'available via tools/jev_advisory.py (predict at prepare, triage at grade; advisory only)' : 'not run (no key) — never affects the exit code' });
  return finish();
  function finish() { const dedup = findingsDeduped(errors); return { ok: dedup.length === 0, errors: dedup, warnings, advisories, facts }; }
}
/** CONTRACT DEBT: what a contract that parses still lacks before someone else could build from it. Asked for with
 *  `debt: true` (rdv asks for a word it holds; a factory bundle is not held to it yet). Each is a coded warning; `rdv build`
 *  treats them as a refusal. They read the primary and the recorded vectors, and one looks at the sibling units.
 *    W_UNTYPED_SIG      a value typed json where a real type could be given
 *    W_NO_ENVELOPE      no ENVELOPE: nothing says which inputs the rules cover
 *    W_SELF_ANCHOR      anchored to its own code and nothing else
 *    W_OVERSIZED_RULE   one rule longer than 900 characters
 *    W_PROSE_TABLE      a rule carrying ten or more numbers, with no TABLE or PINNED in the contract
 *    W_UNSTATED_TEXT    wording in the recorded answers that no line of the contract states
 *    W_DUPLICATE_DATA   the same run of numbers written out in another unit's rules
 *    W_UNEXERCISED_ROW  a TABLE row whose key appears in no recorded vector, in a TABLE whose other keys do
 *  → [{ code, line, msg }] */
export const DEBT_CODES = ['W_UNTYPED_SIG', 'W_NO_ENVELOPE', 'W_SELF_ANCHOR', 'W_OVERSIZED_RULE', 'W_PROSE_TABLE', 'W_UNSTATED_TEXT', 'W_DUPLICATE_DATA', 'W_UNEXERCISED_ROW'];
export function contractDebt(unitDir, unit, primaryText) {
  const out = []; const ast = parse(primaryText).ast.filter((d) => d.kind !== 'comment'); const textOf = (d) => [d.args, ...d.cont].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  const rules = ast.filter((d) => /^R\d+$/.test(d.name)); if (!rules.length) return out;
  const one = (name) => ast.find((d) => d.name === name); const sig = one('SIG'), anchor = one('ANCHOR');
  // untyped means NOTHING is typed: every argument and the result are json. A word that really takes anything (a stored file of
  // unknown shape) and answers with a declared type has said what it takes; its ENVELOPE says why.
  // a word whose stated job is one language's own values (SCOPE host-only js: why) takes whatever that language has; there are no narrower types to give.
  // a function that really does take and answer any JSON value has no narrower type to give. The contract says so, with the reason: SCOPE any-json: <why>
  const waived = ast.some((d) => d.name === 'SCOPE' && scopeWaivesTypes(textOf(d)));
  if (!waived && sig && sigAllJson(textOf(sig))) out.push({ code: 'W_UNTYPED_SIG', line: sig.line, msg: 'the signature is untyped (json). Give a SIG line with real types, e.g. SIG name(amount: i64, country: text) -> i64 | none. If it truly takes and answers any JSON value, say so and why: SCOPE any-json: <why>' });
  if (!one('ENVELOPE')) out.push({ code: 'W_NO_ENVELOPE', msg: 'no ENVELOPE line saying which inputs the rules cover and which they do not' });
  if (anchorIsOwnCode(anchor ? textOf(anchor) : null)) out.push({ code: 'W_SELF_ANCHOR', line: anchor?.line, msg: 'it is anchored only to its own code. If it follows a spec or a package, name it (FIDELITY spec, ANCHOR <the document and section>) and mark what comes from it with CITED' });
  const held = ast.some((d) => d.name === 'TABLE' || d.name === 'PINNED');
  for (const r of rules) { const t = textOf(r); for (const d of ruleDebt(r.name, t.length, numbersIn(t).length, held)) out.push({ code: d.code, line: r.line, msg: d.msg }); }
  // the recorded vectors, both files, as values and as one searchable text
  const vectors = []; for (const f of [`${unit}.json`, `${unit}.js.json`]) { try { const o = JSON.parse(readFileSync(join(unitDir, 'oracles', f), 'utf8')); vectors.push(...o.frozen, ...o.heldout); } catch { /* none */ } }
  const plain = (v) => { try { return decode(v); } catch { return v; } };
  // wording is unstated when it holds a WORD the contract never uses and the call's own arguments did not supply: a sentence a rule
  // states in pieces around its numbers is stated, and so is text that only hands back part of what came in (rederive's own
  // points_line and blocks_of were both flagged by the first form of this check, which looked for the whole answer verbatim)
  { const stated = `${ast.map(textOf).join('\n')}\n${primaryText}`; const loose = new Set();
    // a word made where an inserted piece meets the input ("%0A" then "line" reads as the word "Aline") is the rule's piece and the
    // caller's text side by side, not new wording: it is accounted for when it splits into a part the contract states and a part (3 or more letters) that came in
    // a percent-escape the contract states (%0A) is the contract's own piece wherever it lands; its letters are not part of the word that follows it
    const walk = (v, given) => { if (typeof v === 'string') { if (wordingUnstated(v, stated, given)) loose.add(v); } else if (Array.isArray(v)) v.forEach((x) => walk(x, given)); else if (v && typeof v === 'object') Object.values(v).forEach((x) => walk(x, given)); };
    for (const c of vectors) { if (c.expected && typeof c.expected === 'object' && (c.expected.t === 'throw' || c.expected.__throw !== undefined)) continue; let given = ''; try { given = JSON.stringify(plain({ t: 'list', v: c.args })) ?? ''; } catch { try { given = JSON.stringify(c.args); } catch { /* nothing given */ } } walk(plain(c.expected), given); }
    if (loose.size) out.push({ code: 'W_UNSTATED_TEXT', msg: unstatedTextNote(loose.size, [...loose][0]) }); }
  { const mine = rules.map((r) => numbersKey(textOf(r))).filter((k) => k !== null);
    if (mine.length) { const parent = dirname(resolve(unitDir)); let names = []; try { names = readdirSync(parent); } catch { /* alone */ }
      for (const other of names) { if (other === basename(resolve(unitDir))) continue; const theirs = ruleTables(join(parent, other, 'sir', `${other}.sir`)); if (theirs === null) continue;
        if (theirs.some((k) => mine.includes(k))) { out.push({ code: 'W_DUPLICATE_DATA', msg: `it states the same table of values as ${other}. Keep the data in one unit and name it with DEPENDS-ON` }); break; } } } }
  // a whole number too large for a float reads back as a big integer, which JSON has no form for: it is written as its digits, so
  // that the answers stay one searchable text (this threw for encode_value, the throw was swallowed, and its debt went unchecked)
  { const hay = JSON.stringify(vectors.map((c) => [plain(c.args), plain(c.expected)]), (_k, v) => (typeof v === 'bigint' ? v.toString() : v));
    for (const t of ast.filter((d) => d.name === 'TABLE')) { const keys = tableKeys(t.cont); // a key is a literal value the answers can show, or several of them side by side ("list tuple"), or one written in quotes; a
      // table whose keys are mostly descriptions ("map without an own key toString") is not one this check can judge
      // a key that only names a KIND of value (number, scalar, list) is reached by values of that kind, which appear in the answers as themselves and never as that word
      const seen = keys.filter((k) => keySeen(k, hay) || keyNamesKind(k));
      // a key of three or more words is a description of a case, not a value: such a table is keyed by what happens, and is verified by reading
      const row = unexercisedRows(t.args, keys, seen); if (row !== null) out.push({ code: 'W_UNEXERCISED_ROW', line: t.line, msg: row }); } }
  return out;
}
/** ONE file's checks — the per-file half of validate(), shared with the editor (cli/lsp): the parse in `mode`, unknown names
 *  classified, the register (`reg` P = primary, L = language file), uncited pins, NOTE density, and for a primary SIG and
 *  STATE. → { errors, warnings }, each { code, line, msg } (line 1-based; 0 = the file). The family checks (binding, oracle,
 *  carried data) and the line lints stay in validate() / v05.mjs. */
export function validateText(text, { mode = 'strict', reg = 'P' } = {}) {
  const errors = [], warnings = []; const E = (code, line, msg = '') => errors.push({ code, line, msg }); const W = (code, line, msg = '') => warnings.push({ code, line, msg });
  const r = parse(text, { mode });
  for (const e of r.errors) E(e.code, e.line, e.msg);
  for (const w of r.warnings) {
    if (w.code === 'W_UNKNOWN_DIRECTIVE') { const n = w.msg; E(unknownDirectiveCode(n, [...PSEUDO], [...META]), w.line, n); }
    else W(w.code, w.line, w.msg);
  }
  let notes = 0, directives = 0;
  for (const d of r.ast) {
    if (d.kind === 'comment') continue; directives++; if (d.name === 'NOTE') notes++;
    const misfit = registerMisfit(d.name, d.register ?? null, reg); if (misfit !== null) E('E_REGISTER', d.line, misfit);
    if ((d.name === 'PINNED' || d.name === 'EARNED') && !pinCited(d)) E('E_UNCITED_PIN', d.line, d.args);   // the lint's own rule (#104)
  }
  { const dense = noteDensity(notes, directives); if (dense !== null) W('W_NOTE_DENSITY', 0, dense); }
  // v0.6: the named types this primary carries (TYPE Name = …), in order; a later one may use an earlier one, and the SIG may use any
  const env = new Map(); for (const d of r.ast) { if (d.name !== 'TYPE') continue; try { const t = parseTypeDecl([d.args, ...d.cont].join(' '), env); env.set(t.name, t.type); } catch (e) { E('E_TYPE', d.line, e.message); } }
  if (reg === 'P') { const sig = directive(text, 'SIG'); let parsed = null; if (!sig) E('E_NO_SIG', 0); else { try { parsed = parseSig(sig, env); } catch (e) { E('E_SIG', 0, e.message); } }
    // STATE units: `STATE mutates <arg>` must name a SIG argument; KIND STATE without it is a warning (the oracle would observe result only)
    const kind = directive(text, 'KIND'); const st = directive(text, 'STATE');
    for (const f of stateFindings(st || null, kind ?? null, parsed ? parsed.args.map((x) => x.name) : null)) (f.tier === 'error' ? E : W)(f.code, 0, f.msg); }
  return { errors, warnings };
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const a = process.argv.slice(2); const dir = a.find((x) => !x.startsWith('--')); const opt = (k) => { const i = a.indexOf(k); return i >= 0 ? a[i + 1] : undefined; };
  const r = validate(dir, { mode: opt('--mode') ?? 'strict', enforceDensity: a.includes('--enforce-density') });
  if (a.includes('--json')) console.log(JSON.stringify(r, null, 1));
  else { console.log(`sir-validate ${r.facts.unit} [${r.facts.mode}]: ${r.ok ? 'OK' : r.errors.length + ' ERROR(S)'}, ${r.warnings.length} warning(s)`);
    for (const e of r.errors) console.log(`  ERROR ${e.code} @${e.where}${e.line ? ':' + e.line : ''} ${e.msg}`);
    for (const w of r.warnings) console.log(`  warn  ${w.code} @${w.where}${w.line ? ':' + w.line : ''} ${w.msg}`);
    console.log(`  facts: primary ${String(r.facts.primarySha).slice(0, 12)}… languages [${(r.facts.languages || []).join(',')}] features [${(r.facts.features || []).join(',')}] density ${r.facts.transcriptionDensity}${r.facts.carried ? ` carried ${r.facts.carried.name}:${JSON.stringify(r.facts.carried.perLanguage)}` : ''}${r.facts.oracle ? ` oracle ${r.facts.oracle.frozen}+${r.facts.oracle.heldout} ${r.facts.oracle.sha.slice(0, 12)}…` : ''}`); }
  process.exit(r.ok ? 0 : 1);
}
