// DENIALS: a "no" that outlives the session it was said in.
//
// A correction given in one session is gone with that session's context. The next agent, or the same one tomorrow, makes the
// same mistake, and the person says the same thing again. A denial is that correction written down in the project, in the
// person's own words, with something a machine can check:
//
//     forbid     a pattern that must not appear in files matching some paths
//     protect    files nobody edits without the person lifting the denial. It is about the files that are there: a new file
//                beside them is not an edit of them (a new migration is how an old one is corrected)
//     require    a test that must exist (a file, or a file and a test's name)
//     command    anything that must exit 0
//
// A denial with none of these is still kept and shown to every session; it is listed as not enforced, because nothing checks it.
// The same records are read in three places: `rdv denials` checks the whole project, the edit hook refuses an edit before it
// lands, and every session is told them at its start. None of them knows or cares which session wrote the denial.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { spawnSync } from 'node:child_process';

export const KINDS = ['forbid', 'protect', 'require', 'command'];
const SKIP = new Set(['.git', 'node_modules', '.rederive', 'dist', 'build', 'out', 'coverage', '.next', '.venv', 'venv', '__pycache__', 'vendor', 'target']);

/** A path pattern as a test: ** any folders, * anything but a slash, ? one character; a pattern with no slash matches the name
 *  at any depth (so "*.env" means every such file, wherever it is). */
export function pathTest(glob) {
  const g = String(glob).replace(/^\.\//, ''); let re = '';
  for (let i = 0; i < g.length; i++) { const c = g[i];
    if (c === '*' && g[i + 1] === '*') { re += g[i + 2] === '/' ? '(?:.*/)?' : '.*'; i += g[i + 2] === '/' ? 2 : 1; }
    else if (c === '*') re += '[^/]*'; else if (c === '?') re += '[^/]'; else re += c.replace(/[.+^${}()|[\]\\]/g, '\\$&'); }
  const whole = new RegExp(`^${g.includes('/') ? '' : '(?:.*/)?'}${re}$`);
  return (path) => whole.test(String(path).split(sep).join('/').replace(/^\.\//, ''));
}
const matchesAny = (globs, rel) => (globs ?? []).some((g) => pathTest(g)(rel));

/** The records of a project: [] when it has none. A file that cannot be read is an error, never "no denials". */
export function readDenials(root) {
  const file = join(root, '.rederive', 'denials.json'); if (!existsSync(file)) return [];
  let d; try { d = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { throw new Error(`.rederive/denials.json cannot be read (${String(e.message).split('\n')[0]}). It is the project's record of what was denied; restore it from git.`); }
  if (!Array.isArray(d?.denials)) throw new Error('.rederive/denials.json has no list of denials. Restore it from git.');
  return d.denials;
}
export const standing = (denials) => denials.filter((d) => !d.lifted);

/** What a new denial must have to be recorded; null when it may be. */
export function denialRefusal(d) {
  if (!String(d.rule ?? '').trim()) return 'a denial says what is denied, in a sentence: rdv deny "<what must not happen>" --reason "<the person\'s words>"';
  if (!String(d.reason ?? '').trim()) return 'a denial keeps why, in the words of the person who said no: --reason "<their words>". It is what the next session is shown.';
  if (d.kind === 'forbid') { if (!d.pattern) return '--forbid takes the pattern that must not appear'; try { new RegExp(d.pattern, 'm'); } catch (e) { return `--forbid: "${d.pattern}" is not a pattern that can be read (${String(e.message).replace(/^Invalid regular expression: /, '')})`; } }
  if (d.kind === 'protect' && !(d.paths ?? []).length) return '--protect takes the paths nobody edits: --protect "migrations/**,*.lock"';
  if (d.kind === 'require' && !d.test) return '--require-test takes the test that must exist: --require-test tests/pay.test.js or tests/pay.test.js::refunds';
  if (d.kind === 'command' && !d.run) return '--command takes the command that must exit 0';
  return null;
}

function* filesUnder(root, dir = root) {
  let names; try { names = readdirSync(dir); } catch { return; }
  for (const n of names.sort()) { if (SKIP.has(n)) continue; const p = join(dir, n); let st; try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) yield* filesUnder(root, p); else if (st.isFile() && st.size < 2_000_000) yield p; }
}
// a comment may say the forbidden thing (it is how the denial gets explained in the code); code may not
const uncommented = (text, rel) => (/\.(?:[cm]?[jt]sx?|go|rs|java|c|h|cpp|cs|swift|kt|dart|php)$/.test(rel) ? text.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`\\])\/\/.*$/gm, '$1')
  : /\.(?:py|rb|sh|ya?ml|toml|tf)$/.test(rel) ? text.replace(/(^|\s)#.*$/gm, '$1') : text);

/** Where a forbidden pattern appears in a text: [{ line, text }]. */
export function forbidHits(d, text, rel) {
  const re = new RegExp(d.pattern, 'm'); const scan = d.comments ? text : uncommented(text, rel); const hits = [];
  scan.split('\n').forEach((line, i) => { if (re.test(line)) hits.push({ line: i + 1, text: line.trim().slice(0, 100) }); });
  return hits;
}

/** Every place the project breaks a denial that stands: [{ id, rule, reason, where, what, advise }]. `commands` false leaves the
 *  command denials out (they can be slow, and a hook must be quick). */
export function checkDenials(root, denials, { commands = true } = {}) {
  const out = []; const forbids = standing(denials).filter((d) => d.kind === 'forbid');
  const say = (d, where, what) => out.push({ id: d.id, rule: d.rule, reason: d.reason, where, what, advise: d.advise === true });
  if (forbids.length) for (const file of filesUnder(root)) { const rel = relative(root, file).split(sep).join('/'); let text = null;
    for (const d of forbids) { if (!matchesAny(d.in ?? ['**'], rel)) continue; text ??= (() => { try { return readFileSync(file, 'utf8'); } catch { return ''; } })();
      for (const h of forbidHits(d, text, rel)) say(d, `${rel}:${h.line}`, `the forbidden pattern ${d.pattern} appears: ${h.text}`); } }
  for (const d of standing(denials)) {
    if (d.kind === 'require') { const [path, name] = String(d.test).split('::'); const f = join(root, path);
      if (!existsSync(f)) say(d, path, 'the required test file is missing');
      else if (name && !new RegExp(`(?:test|it|describe)\\s*\\(\\s*['"\`][^'"\`]*${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}|(?:def|func|fn|function)\\s+${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(readFileSync(f, 'utf8'))) say(d, `${path}::${name}`, 'the required test is missing from the file'); }
    if (d.kind === 'command' && commands) { const r = spawnSync(d.run, { shell: true, cwd: root, encoding: 'utf8', timeout: 120_000 });
      if (r.status !== 0) say(d, `$ ${d.run}`, `exit ${r.status ?? 'none (timed out)'}: ${String(r.stderr || r.stdout || '').trim().split('\n').slice(-2).join(' ').slice(0, 200)}`); }
  }
  return out;
}

/** What an edit about to be made would break: [{ id, rule, reason, what, advise }]. rel is the file's path from the project's
 *  root; content is the new text the edit writes (the whole file for a write, the new part for an edit); exists is whether
 *  the file is already there (a protected path covers the files that exist, not new ones beside them). */
export function editBreaks(denials, rel, content, exists = true) {
  const out = [];
  for (const d of standing(denials)) {
    if (d.kind === 'protect' && exists && matchesAny(d.paths, rel)) out.push({ id: d.id, rule: d.rule, reason: d.reason, advise: d.advise === true, what: `${rel} is protected: nobody edits it until the person lifts this` });
    if (d.kind === 'forbid' && matchesAny(d.in ?? ['**'], rel)) { const h = forbidHits(d, String(content ?? ''), rel)[0]; if (h) out.push({ id: d.id, rule: d.rule, reason: d.reason, advise: d.advise === true, what: `what is being written has the forbidden pattern ${d.pattern}: ${h.text}` }); }
  }
  return out;
}

/** How a denial is checked, in words. */
export function howChecked(d) {
  if (d.kind === 'forbid') return `the pattern ${d.pattern} must not appear${d.in ? ` in ${d.in.join(', ')}` : ''}`;
  if (d.kind === 'protect') return `nobody edits the files at ${d.paths.join(', ')} (a new file there is not an edit)`;
  if (d.kind === 'require') return `the test ${d.test} must exist`;
  if (d.kind === 'command') return `\`${d.run}\` must exit 0`;
  return 'NOT ENFORCED: nothing checks it, so it holds only as long as it is read';
}

/** The lines every session is shown about the project's denials; [] when there are none. */
export function denialLines(denials) {
  const live = standing(denials); if (!live.length) return [];
  return ['Denied in this project (a person said no, and it stands until a person lifts it):',
    ...live.map((d) => `  ${d.id}  ${d.rule}\n        why: ${d.reason}   (${d.at})\n        ${d.advise ? 'advice only: ' : ''}${howChecked(d)}`),
    'Do not work around a denial. If one is in the way of what the person asked for, say so and let them lift it: rdv deny --lift <id> --reason "<their words>".'];
}
