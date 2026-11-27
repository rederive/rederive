// Logic outside the dictionary. The cheapest way for an agent to avoid a spec is to put the logic somewhere no spec looks:
// an "it is only glue" function that quietly holds a price, a rate or a rule of the product. This counts, for every
// function in the project that is not a held word, the decisions it makes (if, ?:, switch case, && || ??, comparisons)
// and the calculations it does (arithmetic with a constant other than 0 or 1, Math.* calls). Deterministic; no model; and
// no judgment either: drawing code calculates too. It makes the amount visible and says where it grew.
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';
import { parse as parseJs } from 'acorn';
import { dartLogicIn } from '../words/glue/dartLogicIn.mjs';
import { dartFileKind } from '../words/glue/dartFileKind.mjs';
import { nodeDecides } from '../words/glue/nodeDecides.mjs';
import { isConstantNode } from '../words/glue/isConstantNode.mjs';
import { isMathCall } from '../words/glue/isMathCall.mjs';
import { nodeCalculates } from '../words/glue/nodeCalculates.mjs';
import { keyName } from '../words/glue/keyName.mjs';
import { nameStep } from '../words/glue/nameStep.mjs';
import { shapeMisfit } from '../words/glue/shapeMisfit.mjs';
import { shapeKind } from '../words/glue/shapeKind.mjs';
import { partOfWord } from '../words/glue/partOfWord.mjs';
import { wordReach } from '../words/glue/wordReach.mjs';
import { keptThisRun } from '../words/shared/keptThisRun.mjs';

const SOURCE = /\.(?:[mc]?js|[mc]?ts)$/;
const SKIP = /(^|\/)(node_modules|dist|build|out|coverage|vendor|tests?|__tests__|\.rederive|\.git|\.next|\.claude)\/|\.(test|spec|config|min)\.[^/]+$|\.d\.[mc]?ts$/;

// WHICH FILES ARE THE PRODUCT. By default every source file git knows that is not a test, a build output or a dependency. A project
// that also keeps other code in the repository (builders' scratch work, old runs, experiments, examples) says which folders are the
// product in .rederive/config.json:  { "source": ["cli/", "drivers/"] }  (and "notSource" for folders inside those to leave out).
// Without that, everything a repository holds is measured as if it were the product, and the measure says nothing.
function scopeOf(root) { try { const c = JSON.parse(readFileSync(join(root, '.rederive', 'config.json'), 'utf8')); const list = (x) => (Array.isArray(x) ? x.filter((y) => typeof y === 'string' && y).map((y) => y.replace(/^\.\//, '')) : []); return { source: list(c.source), notSource: list(c.notSource) }; } catch { return { source: [], notSource: [] }; } }
const inScope = (scope, f) => (!scope.source.length || scope.source.some((p) => f === p || f.startsWith(p.endsWith('/') ? p : `${p}/`))) && !scope.notSource.some((p) => f === p || f.startsWith(p.endsWith('/') ? p : `${p}/`));
// git is asked which files there are once for a project in a run: each measure (sources, Dart, other languages, shape) used to ask again
// (and again after rdv itself has written a file: locks.mjs says so through filesWritten)
const LISTED = { kept: null, git: null, writes: 0 };
export function filesWritten() { LISTED.writes++; }
function gitListing(root) { if (!keptThisRun(LISTED.kept, root, LISTED.writes)) { LISTED.git = spawnSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }); LISTED.kept = { root, writes: LISTED.writes }; } return LISTED.git; }
function productFiles(root, kind) {
  const g = gitListing(root);
  let files;
  if (g.status === 0) files = g.stdout.split('\n').filter(Boolean);
  else { files = []; const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); const rel = relative(root, p); if (SKIP.test(rel + '/')) continue; let st; try { st = statSync(p); } catch { continue; } if (st.isDirectory()) walk(p); else files.push(rel); } }; walk(root); }
  const scope = scopeOf(root);
  return files.map((f) => f.split('\\').join('/')).filter((f) => kind.test(f) && !SKIP.test(f) && inScope(scope, f) && existsSync(join(root, f))).sort();
}
export function sourceFiles(root) { return productFiles(root, SOURCE); }
const OTHER = /\.(py|rs|go|c|h|cc|cpp|java|kt|rb|php|cs|swift|sh)$/;
/** Source files of the product in languages this measure cannot read (it reads JavaScript and TypeScript): named, never passed over. */
export function unmeasuredFiles(root) { return productFiles(root, OTHER); }
/** The Dart files of the product. What kind each is (a tool wrote it, it needs Flutter, plain) is the word dartFileKind. */
export function dartFiles(root) { return productFiles(root, /\.dart$/); }

const COMPARE = new Set(['<', '>', '<=', '>=', '==', '===', '!=', '!==']);
const ARITH = new Set(['+', '-', '*', '/', '%', '**']);
const isFn = (n) => n && (n.type === 'FunctionExpression' || n.type === 'ArrowFunctionExpression');
// WHERE A NAME COMES FROM. The nodes that can name a function or add a part to the path of names, and for each: which kind of
// naming it is, where its label is written, where the function it may hold is, and whether it holds one. What that makes of the
// node (a named function, a part of the path, nothing) is the word nameStep.
const NAMING = new Map(Object.entries({
  FunctionDeclaration: { naming: 'fn', label: (n) => n.id?.name, fn: (n) => n, isFn: () => true },
  VariableDeclarator: { naming: 'var', label: (n) => (n.id.type === 'Identifier' ? n.id.name : null), fn: (n) => n.init, isFn: (n) => isFn(n.init) },
  Property: { naming: 'member', label: (n) => keyName(n.key), fn: (n) => n.value, isFn: (n) => isFn(n.value) },
  MethodDefinition: { naming: 'member', label: (n) => keyName(n.key), fn: (n) => n.value, isFn: (n) => isFn(n.value) },
  PropertyDefinition: { naming: 'member', label: (n) => keyName(n.key), fn: (n) => n.value, isFn: (n) => isFn(n.value) },
  ClassDeclaration: { naming: 'class', label: (n) => n.id?.name, fn: () => null, isFn: () => false },
  AssignmentExpression: { naming: 'assign', label: (n) => (n.left.type === 'MemberExpression' ? keyName(n.left.property) : null), fn: (n) => n.right, isFn: (n) => isFn(n.right) },
}));
const UNNAMING = { naming: null, label: () => null, fn: () => null, isFn: () => false };

/** Every function in one source text with what it decides and calculates. Nested unnamed functions count toward the one around them. */
export function logicIn(src, { ts = false } = {}) {
  const js = ts ? stripTypeScriptTypes(src, { mode: 'strip' }) : src;
  const ast = parseJs(js, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowHashBang: true });
  const found = new Map();
  const bump = (owner, what) => { const e = found.get(owner.name) ?? found.set(owner.name, { fn: owner.name, line: owner.line, decisions: 0, calculations: 0 }).get(owner.name); e[what]++; };
  const visit = (n, owner, path) => {
    if (!n || typeof n.type !== 'string') return;
    let next = owner, here = path;
    const how = NAMING.get(n.type) ?? UNNAMING; const step = nameStep(how.naming, how.label(n), how.isFn(n));
    if (step.step === 'named') next = { name: [...path, step.name].join('.'), line: how.fn(n).loc.start.line };
    else if (step.step === 'inside') here = [...path, step.name];
    if (nodeDecides(n)) bump(next, 'decisions');
    else if (nodeCalculates(n.type, n.operator, isConstantNode(n.left), isConstantNode(n.right), isMathCall(n))) bump(next, 'calculations');
    const inner = next !== owner ? [] : here;   // inside a named function, names start over
    for (const v of Object.values(n)) { if (Array.isArray(v)) { for (const c of v) visit(c, next, inner); } else if (v && typeof v.type === 'string') visit(v, next, inner); }
  };
  visit(ast, { name: '(top level)', line: 1 }, []);
  return [...found.values()].map((e) => ({ ...e, score: e.decisions + e.calculations }));
}

/** The names a source text exports. A function that a word's file keeps to itself is part of that word, not glue. */
export function exportedNames(src, { ts = false } = {}) {
  const ast = parseJs(ts ? stripTypeScriptTypes(src, { mode: 'strip' }) : src, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true }); const names = new Set();
  for (const n of ast.body) {
    if (n.type === 'ExportDefaultDeclaration') { names.add('default'); if (n.declaration?.id?.name) names.add(n.declaration.id.name); }
    if (n.type !== 'ExportNamedDeclaration') continue;
    for (const sp of n.specifiers ?? []) if (sp.local?.name) names.add(sp.local.name);
    const d = n.declaration; if (d?.id?.name) names.add(d.id.name); for (const v of d?.declarations ?? []) if (v.id?.type === 'Identifier') names.add(v.id.name);
  }
  return names;
}

/** The whole project. `words` is [{ source, fn }]: the functions that are held, which are not glue. */
export function projectLogic(root, words = []) {
  const held = new Set(words.map((w) => `${w.source}#${w.fn}`)); const glue = [], inWords = [], unread = [];
  for (const file of sourceFiles(root)) {
    let list, exported, reached = null; const ts = /\.[mc]?ts$/.test(file); const mine = words.filter((w) => w.source === file).map((w) => w.fn); const wordFile = mine.length > 0;
    try { const text = readFileSync(join(root, file), 'utf8'); if (text.length > 600_000) continue; list = logicIn(text, { ts }); exported = wordFile ? exportedNames(text, { ts }) : null;
      // WHAT A WORD IS WRITTEN WITH. In a word's file, a function the file does not export counts as part of a word only when a held
      // function of that file reaches it: it calls it, or calls something that does, or the function is written inside it. A helper
      // of some other, unheld function in the same file is not how any word is written (rederive's own Rust driver holds six small
      // words; every unexported function of that 500-line file used to be counted as stated because of them).
      if (wordFile) reached = wordReach(mine, shapeIn(text, { ts }));
    } catch { unread.push(file); continue; }
    const exportedList = wordFile ? [...exported] : null, reachedList = wordFile ? reached : [];
    for (const e of list) { if (!e.score) continue; const own = partOfWord(e.fn, held.has(`${file}#${e.fn}`), exportedList, reachedList, mine); (own ? inWords : glue).push({ file, ...e }); }
  }
  // DART. Measured from the text by the word dartLogicIn. A file a tool wrote is nobody's logic and is left out. A function in a file
  // that imports Flutter is marked: it cannot be held where it is (a held word runs on the Dart VM), so what it decides has to be
  // moved into a plain file first. That is the number a Flutter project needs before anything else.
  for (const file of dartFiles(root)) { let text; try { text = readFileSync(join(root, file), 'utf8'); } catch { unread.push(file); continue; }
    if (text.length > 600_000) continue; const kind = dartFileKind(file, text); if (kind === 'generated') continue;
    let list; try { list = dartLogicIn(text); } catch { unread.push(file); continue; }
    for (const e of list) { const score = e.decisions + e.calculations; if (score) (held.has(`${file}#${e.fn}`) ? inWords : glue).push({ file, ...e, score, ...(kind === 'flutter' ? { flutter: true } : {}) }); } }
  glue.sort((a, b) => b.score - a.score || (a.file + a.fn < b.file + b.fn ? -1 : 1));
  const sum = (l) => l.reduce((n, e) => n + e.score, 0);
  return { glue, glueScore: sum(glue), wordScore: sum(inWords), unread, flutterScore: sum(glue.filter((e) => e.flutter)) };
}

// ---- shape. Forth's discipline, checked: a definition is small, and it does one of three things. It DECIDES (a leaf: a few
// decisions, calling nothing else of the project's), or it COMPOSES (it calls the project's words, and decides at most once
// itself), or it touches the OUTSIDE (reads a key, writes the screen, reads the clock; and decides at most once). A function
// that does two of these is where logic hides: the deciding cannot be named, held or reused while it is tangled with the
// calling and the drawing. A total can be argued with. A ceiling per function cannot, and the only way to meet it is to
// factor and name, which is the point. Deterministic; no model.
const OUTSIDE_OBJECTS = new Set(['console', 'process', 'fs', 'document', 'window', 'localStorage', 'sessionStorage', 'navigator', 'performance', 'readline', 'child_process']);
const OUTSIDE_CALLS = new Set(['setTimeout', 'setInterval', 'setImmediate', 'clearTimeout', 'clearInterval', 'fetch', 'require', 'requestAnimationFrame', 'alert', 'prompt']);
const LISTS = new Set(['seq', 'pipe', 'compose', 'flow']);
const MUTATORS = new Set(['push', 'pop', 'shift', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'copyWithin', 'set', 'add', 'delete', 'clear']);
const rootName = (n) => { while (n && n.type === 'MemberExpression') n = n.object; return n?.type === 'Identifier' ? n.name : n?.type === 'ThisExpression' ? 'this' : null; };

/** The text of one top-level function of a source file, as written (with `export` when it has one), or null when the file does
 *  not write a function of that name out. For showing a reader one function and nothing that stands beside it. */
export function functionText(src, name, { ts = false } = {}) {
  const js = ts ? stripTypeScriptTypes(src, { mode: 'strip' }) : src; let ast; try { ast = parseJs(js, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowHashBang: true }); } catch { return null; }
  for (const top of ast.body) { const d = top.type === 'ExportNamedDeclaration' || top.type === 'ExportDefaultDeclaration' ? top.declaration : top; if (!d) continue;
    if (d.type === 'FunctionDeclaration' && d.id?.name === name) return src.slice(top.start, top.end);
    if (d.type === 'VariableDeclaration' && d.declarations.some((v) => v.id.type === 'Identifier' && v.id.name === name && isFn(v.init))) return src.slice(top.start, top.end); }
  return null; }
/** Every named function of one source text: what it decides and calculates, which names it calls, what of the outside it touches. */
export function shapeIn(src, { ts = false } = {}) {
  const ast = parseJs(ts ? stripTypeScriptTypes(src, { mode: 'strip' }) : src, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowHashBang: true });
  const found = new Map(); const get = (o) => found.get(o.name) ?? found.set(o.name, { fn: o.name, line: o.line, decisions: 0, compares: 0, calculations: 0, calls: new Set(), outside: new Set(), list: false, params: new Set(), writes: new Set() }).get(o.name);
  const visit = (n, owner, path) => {
    if (!n || typeof n.type !== 'string') return; let next = owner, here = path; const e = () => get(next);
    const takes = (fn) => { for (const prm of fn.params ?? []) { const id = prm.type === 'Identifier' ? prm : prm.type === 'AssignmentPattern' && prm.left.type === 'Identifier' ? prm.left : prm.type === 'RestElement' && prm.argument.type === 'Identifier' ? prm.argument : null; if (id) get(next).params.add(id.name); } };
    const named = (name, fn) => { next = { name: [...path, name].join('.'), line: fn.loc.start.line }; get(next); takes(fn); };
    if (n.type === 'FunctionDeclaration' && n.id) { next = { name: [...path, n.id.name].join('.'), line: n.loc.start.line }; get(next); takes(n); }
    else if (n.type === 'VariableDeclarator' && n.id.type === 'Identifier') { if (isFn(n.init)) named(n.id.name, n.init);
      else if (n.init?.type === 'CallExpression' && n.init.callee.type === 'Identifier' && LISTS.has(n.init.callee.name) && n.init.arguments.length && n.init.arguments.every((a) => a.type === 'Identifier')) { const l = get({ name: [...path, n.id.name].join('.'), line: n.loc.start.line }); l.list = true; for (const a of n.init.arguments) l.calls.add(a.name); return; }
      else here = [...path, n.id.name]; }
    else if ((n.type === 'Property' || n.type === 'MethodDefinition' || n.type === 'PropertyDefinition') && keyName(n.key)) { if (isFn(n.value)) named(keyName(n.key), n.value); else here = [...path, keyName(n.key)]; }
    else if (n.type === 'ClassDeclaration' && n.id) here = [...path, n.id.name];
    else if (n.type === 'AssignmentExpression' && isFn(n.right) && n.left.type === 'MemberExpression' && keyName(n.left.property)) named(keyName(n.left.property), n.right);
    // a decision here is a place the path can go two ways (if, ?:, a switch case, && || ??). The comparison inside an `if` is
    // part of that one decision, so it is not counted again: the ceiling is in units a person would count.
    if (n.type === 'IfStatement' || n.type === 'ConditionalExpression' || n.type === 'LogicalExpression' || (n.type === 'SwitchCase' && n.test)) e().decisions++;
    else if (n.type === 'BinaryExpression' && COMPARE.has(n.operator)) e().compares++;   // a bare comparison is a small decision of its own (a predicate); it does not count toward the ceiling
    else if (n.type === 'BinaryExpression' && ARITH.has(n.operator) && (isConstantNode(n.left) || isConstantNode(n.right))) e().calculations++;
    else if (n.type === 'AssignmentExpression' && ARITH.has(n.operator.slice(0, -1)) && isConstantNode(n.right)) e().calculations++;
    // WHAT IT CHANGES ITSELF: a write through a name (x.hp = 1, x.n++, delete x.k, x.items.push(y)). Whether x was handed to the function
    // or made inside it is the reader's to tell from `params`.
    if (n.type === 'AssignmentExpression' && n.left.type === 'MemberExpression' && !isFn(n.right) && rootName(n.left) && owner) e().writes.add(rootName(n.left));
    else if (n.type === 'UpdateExpression' && n.argument.type === 'MemberExpression' && rootName(n.argument) && owner) e().writes.add(rootName(n.argument));
    else if (n.type === 'UnaryExpression' && n.operator === 'delete' && n.argument.type === 'MemberExpression' && rootName(n.argument) && owner) e().writes.add(rootName(n.argument));
    else if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && MUTATORS.has(keyName(n.callee.property)) && rootName(n.callee) && owner && !OUTSIDE_OBJECTS.has(rootName(n.callee))) e().writes.add(rootName(n.callee));
    if (n.type === 'CallExpression' || n.type === 'NewExpression') { const c = n.callee; const root = rootName(c);
      if (c.type === 'Identifier') { if (OUTSIDE_CALLS.has(c.name)) e().outside.add(c.name); else e().calls.add(c.name); }
      else if (c.type === 'MemberExpression') { if (OUTSIDE_OBJECTS.has(root)) e().outside.add(root); else if (root === 'Math' && keyName(c.property) === 'random') e().outside.add('Math.random'); else if (root === 'Date' && keyName(c.property) === 'now') e().outside.add('the clock'); else if (root === 'Math') e().calculations++; else if (keyName(c.property)) e().calls.add(keyName(c.property)); }
      if (n.type === 'NewExpression' && c.type === 'Identifier' && c.name === 'Date' && !n.arguments.length) e().outside.add('the clock'); }
    const inner = next !== owner ? [] : here;
    for (const v of Object.values(n)) { if (Array.isArray(v)) { for (const c of v) visit(c, next, inner); } else if (v && typeof v.type === 'string') visit(v, next, inner); }
  };
  visit(ast, { name: '(top level)', line: 1 }, []);
  return [...found.values()].map((x) => ({ ...x, calls: [...x.calls], outside: [...x.outside], params: [...x.params], writes: [...x.writes], changes: [...x.writes].filter((w) => x.params.has(w)) }));
}

/** The whole project against the three shapes. `words` are the held functions: they are leaves by contract and are not judged here. */
export function projectShape(root, words = [], { max = 6 } = {}) {
  const held = new Set(words.map((w) => `${w.source}#${w.fn}`)); const wordNames = new Set(words.map((w) => w.fn)); const all = [], unread = [];
  for (const file of sourceFiles(root)) { try { const text = readFileSync(join(root, file), 'utf8'); if (text.length > 600_000) continue; const ts = /\.[mc]?ts$/.test(file); const exported = words.some((w) => w.source === file && !w.word) ? exportedNames(text, { ts }) : null;
      for (const f of shapeIn(text, { ts })) all.push({ file, ...f, word: held.has(`${file}#${f.fn}`) || (exported !== null && !exported.has(f.fn.split('.')[0])) }); } catch { unread.push(file); } }
  const yours = new Set(all.filter((f) => f.fn !== '(top level)').map((f) => f.fn.split('.').at(-1))); for (const w of wordNames) yours.add(w);
  const judged = [];
  for (const f of all) { if (f.word) continue; const calls = f.calls.filter((c) => yours.has(c) && c !== f.fn.split('.').at(-1)); const logic = f.decisions + f.calculations + f.compares; if (!logic && !calls.length && !f.outside.length) continue;
    const why = f.list ? null : shapeMisfit(f.fn === '(top level)', f.decisions, max, f.outside.length, calls.length);
    const kind = shapeKind(f.list, why, f.outside.length, calls.length);
    judged.push({ ...f, calls, kind, why }); }
  judged.sort((a, b) => b.decisions - a.decisions || (a.file + a.fn < b.file + b.fn ? -1 : 1));
  return { judged, unread, max, words: all.filter((f) => f.word && f.fn !== '(top level)').length };
}
