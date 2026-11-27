// A WORD WHOSE HOME IS GO. rdv holds a function by running it: for JavaScript it imports the module, and for Go it builds a small
// program beside the project (inside its module, so it can import the package) and talks to it over the process protocol. The Go
// side is drivers/go/harness.go; this file builds it and gives the rest of rdv what it has for any held function: something to call.
//
// The harness is asked for every argument as it was left ("posts"), and what it sends back is written into the caller's own values,
// so a Go function that changes what it is handed (through a pointer, a slice, a map) is seen to do so by the same check that sees
// it in JavaScript. Nothing about STATE is declared to the harness: it is observed.
import { spawnSync } from 'node:child_process';
import { goPackageRefusal } from '../words/go/goPackageRefusal.mjs';
import { goPackagePlace } from '../words/go/goPackagePlace.mjs';
import { goHarnessProgram } from '../words/go/goHarnessProgram.mjs';
import { goAnswerError } from '../words/go/goAnswerError.mjs';
import { goBuildFailure } from '../words/go/goBuildFailure.mjs';
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname, relative, sep } from 'node:path';
import { encode, decode, parseSig } from '../sir/canon.mjs';
import { HARNESS_GO } from './go-harness.mjs';

const go = () => process.env.RDV_GO || 'go';
const textOrNone = (x) => (typeof x === 'string' ? x : null);
export const isGo = (source) => /\.go$/.test(source);

/** The module a Go file belongs to: the nearest go.mod above it. → { dir, path } */
function moduleOf(file) { let d = dirname(file); for (;;) { const m = join(d, 'go.mod'); if (existsSync(m)) { const p = readFileSync(m, 'utf8').match(/^module[ \t]+(\S+)/m); if (!p) throw new Error(`${m} names no module`); return { dir: d, path: p[1] }; } const up = dirname(d); if (up === d) throw new Error(`${file} is not inside a Go module (no go.mod above it)`); d = up; } }

/** A function is named as it is in Go: Decompress, or Course.Pack for a method (called with its receiver as the first argument). */

/** Every Go function this project holds in one package directory, read from the locks: the harness for a package serves them all. */
function heldIn(root, pkgDir) { const out = new Map(); const units = join(root, '.rederive', 'units'); let names = []; try { names = readdirSync(units); } catch { /* nothing held yet */ }
  for (const u of names) { try { const l = JSON.parse(readFileSync(join(units, u, 'lock.json'), 'utf8')); if (isGo(l.source ?? '') && dirname(join(root, l.source)) === pkgDir) out.set(l.symbol ?? l.export, true); } catch { /* not a lock */ } }
  return out; }

// ONE PROGRAM FOR EACH PACKAGE, BUILT ONCE IN A RUN. A program for each held function meant a build and a link for each: a tenth of a
// second apiece when nothing had changed, and every one of them linked again when a shared file did. The functions of one package
// are served by one program, which is told which to call; within one run of rdv it is built once, however many of them are checked.
const built = new Map();

/** Build the harness for the package a function is in. → the program to run; it is given the function's name as its argument. */
export function buildHarness(root, source, symbol) {
  const file = join(root, source); if (!existsSync(file)) throw new Error(`${source} is gone`);
  const mod = moduleOf(file); const pkgDir = dirname(file); const refused = goPackageRefusal(source, readFileSync(file, 'utf8'));
  if (refused !== null) throw new Error(refused);
  const rel = relative(mod.dir, pkgDir).split(sep).join('/'); const { importPath, folder } = goPackagePlace(mod.path, rel);
  const symbols = [...new Set([...heldIn(root, pkgDir).keys(), symbol])].sort(); const main = goHarnessProgram(importPath, symbols);   // a name that is not Go is refused before anything is written
  const dir = join(mod.dir, '.rederive', 'harness', folder); const bin = join(dir, 'harness');
  const key = `${dir}\n${main}`; if (built.get(dir) === key && existsSync(bin)) return bin;
  mkdirSync(dir, { recursive: true }); const put = (name, text) => { const f = join(dir, name); let old = null; try { old = readFileSync(f, 'utf8'); } catch { /* not there yet */ } if (old !== text) writeFileSync(f, text); };
  put('harness.go', HARNESS_GO); put('main.go', main);
  // go build decides what is stale: it sees every file of every package the functions reach, which nothing here could. Asking it
  // once a run costs a fraction of a second when nothing changed, and is never wrong about a file this did not think to look at.
  const b = spawnSync(go(), ['build', '-o', bin, `./${relative(mod.dir, dir).split(sep).join('/')}`], { cwd: mod.dir, encoding: 'utf8', timeout: 300000 });
  if (b.error) throw new Error(`Go is not installed (${go()} does not run). Install Go, or set RDV_GO to the one to use`);
  if (b.status !== 0) throw new Error(goBuildFailure(source, b.stderr || b.stdout));
  built.set(dir, key); return bin;
}

/** What the harness sent back for an argument, written into the caller's own value, so that a change the Go function made is there to be seen. */
function writeBack(mine, theirs) {
  if (mine instanceof Uint8Array && theirs instanceof Uint8Array) { if (mine.length === theirs.length) mine.set(theirs); return; }
  if (Array.isArray(mine) && Array.isArray(theirs)) { mine.length = 0; for (const x of theirs) mine.push(x); return; }
  if (mine && theirs && typeof mine === 'object' && typeof theirs === 'object' && !Array.isArray(mine) && !Array.isArray(theirs)) { for (const k of Object.keys(mine)) if (!(k in theirs)) delete mine[k]; for (const k of Object.keys(theirs)) { if (mine[k] && typeof mine[k] === 'object' && theirs[k] && typeof theirs[k] === 'object' && Array.isArray(mine[k]) === Array.isArray(theirs[k]) && (mine[k] instanceof Uint8Array) === (theirs[k] instanceof Uint8Array)) writeBack(mine[k], theirs[k]); else mine[k] = theirs[k]; } }
}

/** The held Go function as something to call: one process a call, which is slow and is exactly what a lock is recorded from. */
export function goFunction(root, lock, sigText) {
  const symbol = lock.symbol ?? lock.export; const bin = buildHarness(root, lock.source, symbol); const sig = parseSig(sigText);
  return (...args) => {
    let line; try { line = JSON.stringify(sig.args.map((a, i) => encode(args[i], a.type))); } catch (e) { throw Object.assign(new Error(`this input is not a value of the types the function takes: ${e.message}`), { harness: true }); }
    const r = spawnSync(bin, [symbol], { input: line + '\n', encoding: 'utf8', maxBuffer: 1 << 28, timeout: 120000 });
    if (r.error) throw new Error(r.error.code === 'ETIMEDOUT' ? 'it did not answer within 120 seconds' : String(r.error.message));
    let v; try { v = JSON.parse(r.stdout.trim().split('\n')[0]); } catch { throw new Error(`the Go program stopped without an answer: ${String(r.stderr).trim().split('\n').pop() ?? ''}`.slice(0, 200)); }
    const bad = goAnswerError(textOrNone(v.throw), textOrNone(v.miss), textOrNone(v.harness));
    if (bad) throw (bad.harness ? Object.assign(new Error(bad.message), { harness: true }) : new Error(bad.message));
    for (let i = 0; i < args.length; i++) { const p = v.ok?.posts?.[i]; if (p && args[i] !== null && typeof args[i] === 'object') { try { writeBack(args[i], decode(p)); } catch { /* an argument this cannot read back is left as it was handed over */ } } }
    return decode(v.ok.result);
  };
}
