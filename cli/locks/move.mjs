// rdv move: change where a word's files stand, and nothing else.
// A PATH IS AN ADDRESS. What a person declared working is a word's rules, its recorded answers and the build they were judged by; where
// the files stand is how the project is laid out, and may be changed without asking them again. So a move rewrites addresses only: the
// file's own path, the two lines of the contract rdv stamps the path into, the paths the record keeps, the cites that name the code
// "as it stood", and the relative import specifiers that lead to or from a moved file. It then looks at every held function of the
// project before and after, and when anything but an address differs (a rule, an answer, a signature, a standing, the record of a
// declaration, the code of a function) it puts every file back and refuses. All of a request is done, or none of it.
// Everything that DECIDES here is a word with a contract (cli/words: moveLineFault, moveRefusal, besideRefusal, specifierTarget,
// relativeSpecifier, sameButSpecifiers, targetFollows, readdressedContract, onlyLinesDiffer, movedCite, movedFingerprint, moveChanged).
// This file is the glue: it reads and writes files, asks git, parses source to find where specifiers are written, and calls the words.
import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, readdirSync, rmdirSync, statSync } from 'node:fs';
import { join, resolve, relative, dirname, extname, isAbsolute, sep } from 'node:path';
import { spawnSync } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';
import { parse as parseJs } from 'acorn';
import { moveLineFault } from '../words/move/moveLineFault.mjs';
import { moveRefusal } from '../words/move/moveRefusal.mjs';
import { besideRefusal } from '../words/move/besideRefusal.mjs';
import { specifierTarget } from '../words/move/specifierTarget.mjs';
import { relativeSpecifier } from '../words/move/relativeSpecifier.mjs';
import { sameButSpecifiers } from '../words/move/sameButSpecifiers.mjs';
import { targetFollows } from '../words/move/targetFollows.mjs';
import { readdressedContract } from '../words/move/readdressedContract.mjs';
import { onlyLinesDiffer } from '../words/move/onlyLinesDiffer.mjs';
import { movedCite } from '../words/move/movedCite.mjs';
import { movedFingerprint } from '../words/move/movedFingerprint.mjs';
import { moveChanged } from '../words/move/moveChanged.mjs';
import { importsOf } from '../words/shared/importsOf.mjs';

const SOURCE = /\.[mc]?[jt]sx?$/;
const TS = /\.[mc]?tsx?$/;
const NOT_PROJECT = /(^|\/)(node_modules|\.git|\.rederive|dist)(\/|$)/;
const ADDRESS_LINES = ['ANCHOR', 'PROVENANCE'];
const slash = (p) => p.split(sep).join('/');

/** Where the import specifiers of a source text are written: the stretch between the quotes of each import, export from, dynamic import and require, in order. Throws when the text cannot be read as a module. */
export function specifierSpans(text, ts = false) {
  const js = ts ? stripTypeScriptTypes(text, { mode: 'strip' }) : text;
  const ast = parseJs(js, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true });
  const spans = []; const quoted = (n) => { if (n?.type === 'Literal' && typeof n.value === 'string') spans.push({ start: n.start + 1, end: n.end - 1 }); };
  const NAMES_A_MODULE = ['ImportDeclaration', 'ExportNamedDeclaration', 'ExportAllDeclaration', 'ImportExpression'];
  const walk = (n) => {
    if (Array.isArray(n)) { for (const x of n) walk(x); return; }
    if (n === null || typeof n !== 'object') return;
    if (NAMES_A_MODULE.includes(n.type)) quoted(n.source);
    if (n.type === 'CallExpression' && n.callee?.type === 'Identifier' && n.callee.name === 'require') quoted(n.arguments[0]);
    for (const k of Object.keys(n)) walk(n[k]);
  };
  walk(ast.body);
  return spans.sort((a, b) => a.start - b.start);
}

/** The source files of the project an import may be written in: those git knows (tracked, or new and not ignored), or every one under the root where git cannot say. */
function projectSources(root) {
  const g = spawnSync('git', ['-C', root, 'ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  let files;
  if (g.status === 0) files = g.stdout.split('\0').filter(Boolean);
  else { files = []; const walk = (d) => { for (const n of readdirSync(join(root, d))) { const rel = d ? `${d}/${n}` : n; if (NOT_PROJECT.test(rel)) continue; let dir = false; try { dir = statSync(join(root, rel)).isDirectory(); } catch { continue; } if (dir) walk(rel); else files.push(rel); } }; walk(''); }
  return files.map(slash).filter((f) => SOURCE.test(f) && !NOT_PROJECT.test(f) && existsSync(join(root, f))).sort();
}
/** The file a word's inputs are kept in, where rdv can find one: inputs/<name>.json, or <code without its extension>.inputs.json beside the code. */
function inputsFileOf(root, lock) {
  const stem = lock.source.slice(0, lock.source.length - extname(lock.source).length);
  return [`inputs/${lock.export}.json`, `${stem}.inputs.json`].find((p) => existsSync(join(root, p))) ?? null;
}
/** A JSON file rewritten in the form it was written in (one line, or indented by one), or null where it was written some other way and is left alone. */
function jsonRewritten(text, change) {
  let was; try { was = JSON.parse(text); } catch { return null; }
  const form = [(v) => JSON.stringify(v) + '\n', (v) => JSON.stringify(v, null, 1) + '\n'].find((f) => f(was) === text);
  return form ? form(change(was)) : null;
}
/** What every held function gives and where it stands, worked out by a fresh rdv from the files as they are. */
function heldFacts(root) {
  const r = spawnSync(process.execPath, [...process.execArgv, process.argv[1], 'move', '--facts', '--root', root], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, env: { ...process.env, RDV_RESCAN: '1' } });
  try { return new Map(JSON.parse(r.stdout.trim().split('\n').at(-1)).map((f) => [f.unit, f])); } catch { return null; }
}

// ---- THE MOVE IS A LIST OF STEPS. Each step below does one thing to `m`, what is known of the move so far: the request as plans, every
// file as it will stand (`writes`, `gone`), the source files whose imports change (`code`), and whether each contract differs in its
// address lines only (`contracts`). Nothing is written before applied(); every step before it only reads.

/** What was asked, as plans: for each entry the word, where its three files are and where each is to go (paths from the root, none where nothing was asked). */
function plansOf(m, asked) {
  const norm = (p) => (p === undefined ? null : slash(relative(m.root, resolve(m.root, p))));
  return asked.map((e) => { const unit = m.kit.findUnit(m.root, e.name); const lock = m.locks.get(unit) ?? null;
    return { name: e.name, unit, lock, from: lock?.source ?? '', to: norm(e.to), rulesFrom: lock?.rulesFile?.path ?? null, rulesTo: norm(e.rules), inputsFrom: lock && inputsFileOf(m.root, lock), inputsTo: norm(e.inputs) }; });
}
/** Why the moves cannot be made as asked, known before anything is touched: the words moveRefusal and besideRefusal say it, from facts gathered here. */
function refusalsOf(m) {
  const inside = (p) => p !== '' && p !== '..' && !p.startsWith('../') && !isAbsolute(p);
  const times = (list, x) => list.filter((y) => y === x).length; const taken = (to, from) => to !== from && existsSync(join(m.root, to));
  const holders = new Map(); for (const l of m.locks.values()) holders.set(l.source, (holders.get(l.source) ?? 0) + 1);
  const unitsAsked = m.plans.map((p) => p.unit).filter(Boolean); const places = m.plans.flatMap((p) => [p.to, p.rulesTo, p.inputsTo]).filter(Boolean);
  const beside = (p, what, from, to) => besideRefusal({ name: p.name, what, from, to, inside: to === null || inside(to), twice: times(places, to) > 1, taken: to !== null && taken(to, from) });
  return m.plans.map((p) => moveRefusal({ name: p.name, held: p.unit !== null, from: p.from, to: p.to, others: (holders.get(p.from) ?? 1) - 1, inside: inside(p.to), sameKind: extname(p.from) === extname(p.to), twice: times(unitsAsked, p.unit) > 1 || times(places, p.to) > 1, taken: taken(p.to, p.from) })
    ?? beside(p, 'rules', p.rulesFrom, p.rulesTo) ?? beside(p, 'inputs', p.inputsFrom, p.inputsTo)).filter((why) => why !== null);
}
/** One source text with every relative import that leads to or from a moved file readdressed (a specifier that names no file of the project, or already leads where it should, is kept as written). */
function readdressed(m, file, text, spans) {
  let now = '', at = 0;
  for (const s of spans) { const spec = text.slice(s.start, s.end); const target = specifierTarget(file, spec);
    const stands = target === null || specifierTarget(m.after(file), spec) === m.after(target);
    now += text.slice(at, s.start) + (stands ? spec : relativeSpecifier(m.after(file), m.after(target))); at = s.end; }
  return now + text.slice(at);
}
/** Is `now` the text `was` with addresses changed and nothing else? Asked of the two texts alone, each read afresh: the same everywhere but in specifiers (the word sameButSpecifiers), and every specifier still names the file it named (the word targetFollows). */
function addressesOnly(m, file, was, now) {
  try { const a = specifierSpans(was, TS.test(file)), b = specifierSpans(now, TS.test(file));
    return sameButSpecifiers(was, now, a, b) !== null && a.every((x, i) => { const spec = was.slice(x.start, x.end), is = now.slice(b[i].start, b[i].end); const led = specifierTarget(file, spec);
      return led === null ? is === spec : targetFollows(led, specifierTarget(m.after(file), is), m.moved.get(led) ?? null); }); } catch { return false; }
}
/** The code: each moved file at its new address, and every source file of the project with an import that a move changes. → the refusals, if any file cannot be dealt with. */
function codeAfter(m) {
  const refused = [];
  for (const file of projectSources(m.root)) {
    const text = m.read(file); const here = m.moved.has(file); if (!here && !/['"]\.\.?\//.test(text)) continue;
    let spans = null; try { spans = specifierSpans(text, TS.test(file)); } catch { /* not a module this can read */ }
    if (spans === null) {   // such a file is left alone, unless a move would leave one of its imports wrong
      if (here || importsOf(text).some((s) => m.moved.has(specifierTarget(file, s) ?? ''))) refused.push(`${file} cannot be read as a module, so the imports in it cannot be readdressed.`);
      continue; }
    const now = readdressed(m, file, text, spans); if (!here && now === text) continue;
    m.code.set(file, { was: text, now, to: m.after(file), ok: addressesOnly(m, file, text, now) }); m.writes.set(m.after(file), now); if (here) m.gone.add(file);
  }
  for (const [file, c] of m.code) if (!c.ok) refused.push(`${file}: the imports in it cannot be readdressed without changing more than an address.`);
  return refused;
}
/** A contract with its address changed, checked: only its address lines differ (the word onlyLinesDiffer), and one the author wrote states what it stated. Its digest leaves out the lines rdv stamps and takes in an anchor the author wrote; a contract rdv wrote itself has no author's line in it. */
function contractMoved(m, p, text) {
  const now = readdressedContract(text, p.from, p.to);
  return { now, ok: onlyLinesDiffer(text, now, ADDRESS_LINES) && (!p.lock.authored || m.kit.digestOfText(now) === m.kit.digestOfText(text)) };
}
/** What stands in a moved word's unit folder: its contract, the language files bound to it, the cites of its recorded answers, and where a build of it is installed. */
function unitAfter(m, p) {
  const dir = m.dirOf(p.unit); const sirPath = `${dir}/sir/${p.unit}.sir`; const sir = m.read(sirPath); const c = contractMoved(m, p, sir); let ok = c.ok; m.writes.set(sirPath, c.now);
  // a language file is bound to its primary by the primary's fingerprint, which covers the address lines: it stays bound
  const bound = `PRIMARY-SHA256 ${m.kit.canonicalSha(sir)}`;
  for (const f of readdirSync(join(m.root, dir, 'sir')).filter((n) => n.startsWith(`${p.unit}.`) && n.endsWith('.sir')).map((n) => `${dir}/sir/${n}`)) { const t = m.read(f); if (f === sirPath || !t.includes(bound)) continue;
    const tNow = t.replace(bound, `PRIMARY-SHA256 ${m.kit.canonicalSha(c.now)}`); ok = ok && onlyLinesDiffer(t, tNow, ['PRIMARY-SHA256']); m.writes.set(f, tNow); }
  m.contracts.set(p.unit, ok);
  const rewrite = (f, change) => { if (!existsSync(join(m.root, f))) return; const t = jsonRewritten(m.read(f), change); if (t !== null) m.writes.set(f, t); };
  rewrite(`${dir}/oracle/inputs.json`, (v) => (Array.isArray(v?.batches) ? { ...v, batches: v.batches.map((b) => ({ ...b, cite: movedCite(b.cite ?? null, p.from, p.to) })) } : v));
  rewrite(`${dir}/build/plan.json`, (v) => (v?.into === p.from ? { ...v, into: p.to } : v));
}
/** The files a word keeps beside its code: its rules file (the author's copy of the contract, readdressed like it) and its inputs file, each at the path asked for. */
function besideAfter(m, p) {
  const rulesAt = p.rulesTo ?? p.rulesFrom;
  if (p.rulesFrom !== null && existsSync(join(m.root, p.rulesFrom)) && (p.to !== p.from || rulesAt !== p.rulesFrom)) { const c = contractMoved(m, p, m.read(p.rulesFrom));
    m.contracts.set(p.unit, (m.contracts.get(p.unit) ?? true) && c.ok); m.writes.set(rulesAt, c.now); if (rulesAt !== p.rulesFrom) m.gone.add(p.rulesFrom); }
  if (p.inputsTo !== null && p.inputsTo !== p.inputsFrom) { m.writes.set(p.inputsTo, readFileSync(join(m.root, p.inputsFrom))); m.gone.add(p.inputsFrom); }
}
/** One word's record after the move. Its paths and cites change when it moved (the word movedCite); a fingerprint of its file follows the file only where the code was what it named (the word movedFingerprint); and what was done is written in its history. → whether the fingerprint of its build was carried. */
function recordAfter(m, unit) {
  const lock = m.locks.get(unit); const p = m.planOf.get(unit) ?? null; const c = m.code.get(lock.source) ?? null; const dir = m.dirOf(unit);
  const wasSha = c && m.kit.sha(c.was), nowSha = c && m.kit.sha(c.now); const follow = (recorded, same) => (c === null ? recorded : movedFingerprint(recorded, same, nowSha));
  const builtWas = lock.verified?.sourceSha ?? null; const built = follow(builtWas, m.kit.sameCodeAs(m.root, lock, builtWas)); const carried = built !== builtWas;
  const entry = p !== null ? { moved: m.kit.today(), from: p.from, to: p.to, at: m.head, ...(p.rulesTo !== null && p.rulesTo !== p.rulesFrom ? { rules: { from: p.rulesFrom, to: p.rulesTo } } : {}), ...(carried ? { code: { from: builtWas, to: built } } : {}) }
    : { carried: m.kit.today(), why: 'the address of an import in its file was rewritten by rdv move', from: builtWas, to: built, at: m.head };
  const next = { ...lock,
    ...(p !== null ? { source: p.to, sources: lock.sources && lock.sources.map((s) => ({ ...s, cite: movedCite(s.cite, p.from, p.to) })), rulesFile: lock.rulesFile && { ...lock.rulesFile, path: p.rulesTo ?? lock.rulesFile.path } } : {}),
    verified: lock.verified && { ...lock.verified, sourceSha: built },
    strength: lock.strength && { ...lock.strength, sourceSha: follow(lock.strength.sourceSha, lock.strength.sourceSha === wasSha) },
    audits: lock.audits.map((a) => ({ ...a, sourceSha: follow(a.sourceSha, m.kit.sameCodeAs(m.root, lock, a.sourceSha)) })),
    history: p !== null || carried ? [...lock.history, entry] : lock.history };
  const text = m.kit.lockJson(next); if (text !== m.read(`${dir}/lock.json`)) m.writes.set(`${dir}/lock.json`, text);
  // how far a hardening had come, and the audit that was staged, are remembered against the file's fingerprint too
  for (const f of [`${dir}/harden.json`, `${dir}/audit/plan.json`].filter((x) => c !== null && existsSync(join(m.root, x)))) { const was = m.read(f);
    const t = jsonRewritten(was, (v) => (typeof v?.sourceSha === 'string' ? { ...v, sourceSha: follow(v.sourceSha, v.sourceSha === wasSha) } : v)); if (t !== null && t !== was) m.writes.set(f, t); }
  return carried;
}
/** What is held of one function apart from its addresses, each part as one text to compare: its rules, what its contract states, its signature and types, its recorded answers, the record of a declaration. */
function heldAs(m, unit) {
  const dir = m.kit.unitDir(m.root, unit); const lock = m.kit.readLock(m.root, unit); const tried = (work) => { try { return work(); } catch { return ''; } };
  const answers = tried(() => readdirSync(join(dir, 'oracles')).sort().map((f) => `${f}:${m.kit.sha(readFileSync(join(dir, 'oracles', f)))}`).join('|'));
  const sig = tried(() => JSON.parse(readFileSync(join(dir, 'oracles', `${unit}.json`), 'utf8')).sig); const digest = tried(() => m.kit.digestOfText(readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8')));
  return { rules: JSON.stringify(lock.rules), contract: `${lock.authored ? digest : ''}|${lock.rulesFile?.digest ?? ''}|${JSON.stringify(lock.contract)}`, signature: JSON.stringify([lock.sigNamed, lock.types, sig, lock.state, lock.export, lock.symbol]), answers, accepted: JSON.stringify(lock.accepted) };
}
/** Write every file as it will stand. → the way back: a function that puts every file as it was and takes away the folders this made. */
function applied(m) {
  const kept = new Map(); for (const p of new Set([...m.writes.keys(), ...m.gone])) kept.set(p, existsSync(join(m.root, p)) ? readFileSync(join(m.root, p)) : null);
  const made = []; const folder = (d) => { if (existsSync(d)) return; folder(dirname(d)); mkdirSync(d); made.push(d); };
  const putBack = () => { for (const [p, bytes] of kept) { if (bytes === null) rmSync(join(m.root, p), { force: true }); else { mkdirSync(dirname(join(m.root, p)), { recursive: true }); writeFileSync(join(m.root, p), bytes); } }
    for (const d of [...made].reverse()) { try { rmdirSync(d); } catch { /* something else stands in it */ } } m.kit.wrote(); };
  try { for (const p of m.gone) if (!m.writes.has(p)) rmSync(join(m.root, p));
    for (const [p, content] of m.writes) { folder(dirname(join(m.root, p))); writeFileSync(join(m.root, p), content); }
    m.kit.wrote(); } catch (e) { putBack(); throw e; }
  return putBack;
}
/** What the move changed besides addresses, for every held function of the project: the word moveChanged says it, from what was held before and is held now. */
function changedBy(m, was, before, now) {
  return m.units.flatMap((u) => { const a = was.get(u), b = heldAs(m, u), lock = m.locks.get(u); const c = m.code.get(lock.source);
    return moveChanged({ name: lock.export, rules: a.rules === b.rules, contract: a.contract === b.contract && (m.contracts.get(u) ?? true), signature: a.signature === b.signature, answers: a.answers === b.answers, code: c?.ok ?? true,
      gave: before.get(u)?.state === 'ok', gives: now.get(u)?.state === 'ok', standingWas: String(before.get(u)?.standing), standingIs: String(now.get(u)?.standing), accepted: a.accepted === b.accepted }); });
}
/** The moves are told to git as git mv would tell it, for the files git holds. */
function toldToGit(m) {
  const held = spawnSync('git', ['-C', m.root, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 }); const tracked = new Set(held.status === 0 ? held.stdout.split('\0') : []);
  const paths = m.plans.flatMap((p) => [[p.from, p.to], [p.rulesFrom, p.rulesTo], [p.inputsFrom, p.inputsTo]]).filter(([a, b]) => b !== null && a !== b && tracked.has(a)).flat();
  for (let i = 0; i < paths.length; i += 400) spawnSync('git', ['-C', m.root, 'add', '-A', '--', ...paths.slice(i, i + 400)], { encoding: 'utf8' });
}

/**
 * Move words. `asked` is the request as given: a list of { name, to, rules?, inputs? }. `kit` is what locks.mjs lends (reading a lock,
 * listing units, whether a word's code is what a fingerprint named, the digest of a contract).
 * → { refused: [lines] } with every file as it was, or { moved: [{ name, from, to }], readdressed: [files], carried, checked, held }.
 */
export function moveWords(kit, root, asked, { check = false } = {}) {
  const faults = asked.map((e, i) => moveLineFault(e, i + 1)).filter((x) => x !== null); if (faults.length) return { refused: faults };
  const units = kit.listUnits(root); const dirOf = (u) => slash(relative(root, kit.unitDir(root, u)));
  const m = { kit, root, units, dirOf, locks: new Map(units.map((u) => [u, kit.readLock(root, u)])), read: (p) => readFileSync(join(root, p), 'utf8'), head: kit.gitHead(root), writes: new Map(), gone: new Set(), code: new Map(), contracts: new Map() };
  m.plans = plansOf(m, asked); let refused = refusalsOf(m); if (refused.length) return { refused };
  m.moved = new Map(m.plans.filter((p) => p.to !== p.from).map((p) => [p.from, p.to])); m.after = (p) => m.moved.get(p) ?? p; m.planOf = new Map(m.plans.map((p) => [p.unit, p]));
  // every file as it will stand, worked out before any is written
  refused = codeAfter(m); if (refused.length) return { refused };
  for (const p of m.plans) { if (p.to !== p.from) unitAfter(m, p); besideAfter(m, p); }
  const carried = units.filter((u) => m.planOf.has(u) || m.code.has(m.locks.get(u).source)).filter((u) => recordAfter(m, u)).length;
  // every held function as it is now, then the files written, then every held function again
  const before = heldFacts(root); if (before === null) return { refused: ['rdv could not work out where the held functions stand before the move, so nothing was moved.'] };
  const was = new Map(units.map((u) => [u, heldAs(m, u)])); const putBack = applied(m);
  let changed; try { const now = heldFacts(root); changed = now === null ? ['rdv could not work out where the held functions stand after the move.'] : changedBy(m, was, before, now); } catch (e) { putBack(); throw e; }
  if (changed.length || check) putBack(); if (changed.length) return { refused: changed };
  if (!check) toldToGit(m);
  return { moved: m.plans.filter((p) => p.to !== p.from).map((p) => ({ name: p.lock.export, from: p.from, to: p.to })), readdressed: [...m.code].filter(([f, c]) => !m.moved.has(f) && c.now !== c.was).map(([f]) => f), carried, checked: check, held: units.length };
}
