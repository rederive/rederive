// LANGUAGE DRIVERS (api 1). The core of rdv knows nothing about any target language: the contract (the primary .sir), the
// types, the recorded answers, the standings and the grading are the same for all of them. Everything that IS about one
// language is behind a driver, and a driver is installed on its own, so a Rust project carries nothing for Python.
//
// A driver is one zero-dependency package: a folder holding package.json ({ name, version }) and driver.mjs, whose default
// export is a function taking the KIT (the helpers below, so a driver imports nothing from rdv) and returning:
//
//   api        1
//   id         the language id, as in <unit>.<id>.sir and --lang <id>                       'python'
//   name       how the language is named to a person                                         'Python'
//   files      git pathspecs for the language's source files                                 ['*.py']
//   watch      words that mean a shell command may have written such a file                  ['.py', 'python']
//   toolchain()                         -> { ok, found? , hint? }       is the compiler or interpreter here, and if not, what to install
//   native({ unit, sig })               -> { sig, abi, note? }          the native signature a builder must export, from the abstract one;
//                                                                       throws, with the reason in plain words, for a signature it cannot carry
//   room({ unit, sig, emit })           -> text                         what a builder is told to write, and where (emit is its folder)
//   artifact(emit)                      -> path | null                  the thing to grade in a builder's folder, or null if nothing was written
//   prepare(artifact, { unit, sig, work }) -> { typeCheck, callBatch, canonical? }
//                                                                       check it statically where the language can, and make it callable.
//                                                                       A driver that calls in-process answers with JavaScript values; one that
//                                                                       runs a harness uses kit.processCaller and sets canonical: true
//   defines(text)                       -> [names]                      the functions a source file in this language defines (the search for
//                                                                       hand-written copies of a word, and later for code to hold where it stands)
//   use({ unit, artifact })             -> text                         one line: how a project uses the graded artifact
//   shared?({ unit, sig })              -> { dir, files } | null        what every builder reads and none writes (the named types), staged beside them
//   assemble?({ out, name, words, generatedBy }) -> { written, generated, ok, report, use }
//                                                                       build what a project in this language actually consumes (one crate, one
//                                                                       package) from every graded word, each copied unchanged; words is
//                                                                       [{ unit, word, artifact, sig, about, rules }]. A word is a module of it.
//
// WHERE DRIVERS COME FROM. The ones built into this rdv, then ~/.rederive/drivers/<id>/ (rdv driver add <folder|package>).
// Never the project being worked on and never a bundle being checked: a driver is part of the judge, and the thing being
// judged does not get to supply it. Each port's receipt records which driver graded it and that driver's fingerprint.
import { readFileSync, readdirSync, existsSync, mkdirSync, rmSync, cpSync, writeFileSync, statSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { parseSig, parseType, typeText, sigText } from '../sir/canon.mjs';
import { processCaller } from './process.mjs';
import { snakeName } from '../words/shared/snakeName.mjs';
import { driverFault } from '../words/drivers/driverFault.mjs';
import { nonEmptyTexts } from '../words/drivers/nonEmptyTexts.mjs';
import { driversHome, installedDrivers, DRIVER_ID as ID } from './installed.mjs';
export { driversHome, installedDrivers };
import { driver as rustDriver } from './rust.mjs';

export const DRIVER_API = 1;
const snake = snakeName;
/** What a driver is handed instead of importing from rdv. Additions are allowed within an api number; removals are not. */
export const KIT = Object.freeze({ api: DRIVER_API, snake, parseSig, parseType, typeText, sigText, processCaller });

const SHAPE = { id: 'string', name: 'string', version: 'string', toolchain: 'function', native: 'function', room: 'function', artifact: 'function', prepare: 'function', defines: 'function', use: 'function' };
/** Throws, naming what is wrong, unless `d` is a driver this rdv can use. */
export function checkDriver(d, where) {
  const o = d && typeof d === 'object' ? d : null; const kinds = {}; for (const k of Object.keys(SHAPE)) kinds[k] = typeof o?.[k];
  const fault = driverFault(where, { isObject: Boolean(o), apiOk: o?.api === DRIVER_API, api: `${o?.api}`, speaks: DRIVER_API, kinds, idOk: ID.test(o?.id), id: JSON.stringify(o?.id) ?? 'undefined', badLists: ['files', 'watch'].filter((k) => !nonEmptyTexts(o?.[k])) });
  if (fault !== null) throw new Error(fault);
  return d;
}

// js and ts are the languages rdv itself runs in: a word is held in them directly (rdv lock), never ported to them by a driver.
export const HOST_LANGUAGES = ['js', 'ts'];
const BUILT_IN = new Map([['rust', rustDriver]]);
/** Every file of a driver folder, in a fixed order, as one fingerprint: what graded a port can be named exactly. */
export function driverSha(dir) {
  const h = createHash('sha256'); const walk = (d) => { for (const n of readdirSync(d).sort()) { if (n === 'node_modules' || n.startsWith('.')) continue; const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else { h.update(relative(dir, p)); h.update('\0'); h.update(readFileSync(p)); h.update('\0'); } } };
  walk(dir); return h.digest('hex');
}
/** Every language a word can be ported to here: built in, then installed. */
export const portLanguages = (env = process.env) => [...new Set([...BUILT_IN.keys(), ...installedDrivers(env).map((d) => d.id)])];

const loaded = new Map();
/** The driver for a language, or null when there is none here. An installed driver replaces a built-in of the same id (that is
 *  how a built-in is upgraded without a new rdv). Throws when a driver is present and broken. */
export async function loadDriver(id, env = process.env) {
  const key = `${driversHome(env)}\0${id}`; if (loaded.has(key)) return loaded.get(key);
  const inst = installedDrivers(env).find((d) => d.id === id); let d = null;
  if (inst) { const mod = await import(pathToFileURL(join(inst.dir, 'driver.mjs')).href); if (typeof mod.default !== 'function') throw new Error(`${inst.dir}/driver.mjs: a driver's default export is a function that returns the driver`);
    d = checkDriver(mod.default(KIT), `${inst.dir}/driver.mjs`); if (d.id !== id) throw new Error(`${inst.dir}: the folder is named ${id} and the driver calls itself ${d.id}`);
    d = { ...d, version: inst.version, origin: { installed: inst.dir, package: inst.package, sha256: driverSha(inst.dir) } }; }
  else if (BUILT_IN.has(id)) d = { ...checkDriver(BUILT_IN.get(id)(KIT), `the built-in ${id} driver`), origin: { builtIn: true } };
  loaded.set(key, d); return d;
}
export async function allDrivers(env = process.env) { const out = []; for (const id of portLanguages(env)) { try { const d = await loadDriver(id, env); if (d) out.push(d); } catch { /* a broken driver is reported where it is asked for by name */ } } return out; }

// the words the plugin's hook looks for in a shell command before it starts rdv at all (it cannot load a driver itself)
const writeWatch = async (env) => { const words = [...new Set((await allDrivers(env)).flatMap((d) => d.watch))]; mkdirSync(driversHome(env), { recursive: true }); writeFileSync(join(driversHome(env), 'watch.json'), JSON.stringify(words) + '\n'); };

/** Install a driver from a folder, a packed tarball, or a package name npm can fetch. It is loaded and checked BEFORE it replaces
 *  anything, and it is copied (never linked): what graded a port yesterday is not changed by editing a checkout today. */
export async function addDriver(spec, env = process.env) {
  let src = resolve(spec); let tmp = null;
  if (!existsSync(src) || !statSync(src).isDirectory()) {   // not a folder: let npm fetch or unpack it, without installing anything it depends on
    tmp = join(tmpdir(), `rdv-driver-${process.pid}-${Date.now()}`); mkdirSync(tmp, { recursive: true });
    const p = spawnSync('npm', ['pack', existsSync(src) ? src : spec, '--silent', '--pack-destination', tmp], { encoding: 'utf8', cwd: tmp }); const tgz = readdirSync(tmp).find((f) => f.endsWith('.tgz'));
    if (p.status !== 0 || !tgz) { rmSync(tmp, { recursive: true, force: true }); throw new Error(`${spec} is not a folder, and npm could not fetch it as a package: ${String(p.stderr ?? '').trim().split('\n').pop() ?? ''}`); }
    const x = spawnSync('tar', ['-xzf', join(tmp, tgz), '-C', tmp], { encoding: 'utf8' }); if (x.status !== 0) { rmSync(tmp, { recursive: true, force: true }); throw new Error(`could not unpack ${tgz}`); }
    src = join(tmp, 'package');
  }
  try {
    if (!existsSync(join(src, 'driver.mjs'))) throw new Error(`${spec} has no driver.mjs: it is not a language driver`);
    let pkg = {}; try { pkg = JSON.parse(readFileSync(join(src, 'package.json'), 'utf8')); } catch { /* optional */ }
    if (pkg.dependencies && Object.keys(pkg.dependencies).length) throw new Error(`${spec} declares dependencies (${Object.keys(pkg.dependencies).join(', ')}). A driver is part of the judge and brings no other code with it`);
    const mod = await import(`${pathToFileURL(join(src, 'driver.mjs')).href}?add=${Date.now()}`); if (typeof mod.default !== 'function') throw new Error(`${spec}/driver.mjs: a driver's default export is a function that returns the driver`);
    const d = checkDriver(mod.default(KIT), `${spec}/driver.mjs`); if (HOST_LANGUAGES.includes(d.id)) throw new Error(`${d.id} is a language rdv holds words in directly; it takes no driver`);
    const dst = join(driversHome(env), d.id); const replaced = existsSync(dst); rmSync(dst, { recursive: true, force: true }); mkdirSync(dst, { recursive: true });
    cpSync(src, dst, { recursive: true, filter: (p) => !/(^|\/)(node_modules|\.git)(\/|$)/.test(relative(src, p)) });
    for (const k of [...loaded.keys()]) if (k.endsWith(`\0${d.id}`)) loaded.delete(k);
    await writeWatch(env);
    return { id: d.id, name: d.name, version: String(pkg.version ?? '0.0.0'), dir: dst, sha256: driverSha(dst), replaced, toolchain: d.toolchain() };
  } finally { if (tmp) rmSync(tmp, { recursive: true, force: true }); }
}
export async function removeDriver(id, env = process.env) {
  const dst = join(driversHome(env), id); if (!ID.test(id) || !existsSync(dst)) return false;
  rmSync(dst, { recursive: true, force: true }); for (const k of [...loaded.keys()]) if (k.endsWith(`\0${id}`)) loaded.delete(k); await writeWatch(env); return true;
}
