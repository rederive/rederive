// The untrusted half of the remote verifier. It is handed a word's source text and a list of argument lists, runs the word
// on each in a child process, and returns one opaque string per case. It holds no secret and decides nothing: it never sees
// the seed, never sees the other version of the word, and never learns the verdict. Whatever the code under audit does in
// here, the only thing that leaves is its own outputs, and those go to the judge, not to the caller.
// The child gets an empty environment and its own temporary folder. One dependency: the legacy codec, whose source text is
// handed to the child, so the child still imports nothing of rdv.
import { spawn } from 'node:child_process';
import { decodeLegacy } from '../sir/legacy.mjs';

const MARK = '\n<<rdv-runner-result>>';
const CHILD = [
  "import { writeFileSync, mkdtempSync, mkdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { tmpdir } from 'node:os'; import { pathToFileURL } from 'node:url';",
  "let input = ''; for await (const c of process.stdin) input += c; const { code, exportName, cases, clock, ext, path, files } = JSON.parse(input);",
  // exit only once the result has been written out: exiting straight after the write cut off whatever the pipe had not taken yet
  "const done = (o) => new Promise(() => { process.stdout.write(" + JSON.stringify(MARK) + " + JSON.stringify(o), () => process.exit(0)); });",
  // a word that needs other files comes with them: each is written where it sat beside the word, under the one folder, the word's own file last
  "const dir = mkdtempSync(join(tmpdir(), 'word-')); const file = join(dir, path ?? ('word.' + ext));",
  "for (const f of [...(files ?? []), { path: file.slice(dir.length + 1), text: code }]) { const to = join(dir, f.path); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, f.text); }",
  "if (clock !== null && clock !== undefined) { const Real = Date; const at = Number(clock); globalThis.Date = class extends Real { constructor(...a) { if (a.length) super(...a); else super(at); } static now() { return at; } }; }",
  "const show = (v, seen = []) => { if (v === undefined) return 'u'; if (v === null) return 'null'; const t = typeof v;",
  "  if (t === 'number') return Object.is(v, -0) ? '-0' : String(v); if (t === 'string') return JSON.stringify(v); if (t === 'boolean') return String(v); if (t === 'bigint') return v + 'n'; if (t === 'function' || t === 'symbol') return t;",
  "  if (seen.includes(v)) return 'cycle'; const s = [...seen, v];",
  "  if (v instanceof Date) return 'D' + (Number.isNaN(v.getTime()) ? 'invalid' : v.toISOString()); if (Array.isArray(v)) return '[' + v.map((x) => show(x, s)).join(',') + ']';",
  "  if (v instanceof Map) return 'M[' + [...v].map(([k, x]) => show(k, s) + ':' + show(x, s)).join(',') + ']'; if (v instanceof Set) return 'S[' + [...v].map((x) => show(x, s)).join(',') + ']';",
  "  return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + show(v[k], s)).join(',') + '}'; };",
  // the arguments are read with rdv's own codec, the one the lock engine reads a recorded input with (selfhost #165: this file had
  // a copy of its own that knew two tags of ten, so a word taking a set, bytes or an escaped map was called with a tagged map)
  'const decode = (' + decodeLegacy.toString() + ');',
  // then a date marker becomes the real date, as it does at record time (a marker is a map of the one key $date holding text)
  "const plain = (v) => v !== null && typeof v === 'object' && [Object.prototype, null].includes(Object.getPrototypeOf(v));",
  "const dates = (v) => { if (Array.isArray(v)) return v.map(dates); if (!plain(v)) return v; const ks = Object.keys(v); if (ks.length === 1 && ks[0] === '$date' && typeof v.$date === 'string') return new Date(v.$date === 'invalid' ? NaN : v.$date);",
  "  const o = {}; for (const k of ks) Object.defineProperty(o, k, { value: dates(v[k]), enumerable: true, writable: true, configurable: true }); return o; };",
  "const revive = (v) => dates(decode(v));",
  "let fn; try { const m = await import(pathToFileURL(file).href); fn = exportName === 'default' ? m.default : m[exportName]; if (typeof fn !== 'function') throw new Error('no such export'); } catch (e) { await done({ error: 'it does not load, or does not export the function' }); }",
  // a function whose answer is a promise is waited for: what it settles to is the answer and a rejection is a throw. A throw is told apart by the code its error carries (code, else status, else statusCode), never by its wording
  "const codeOf = (e) => { if (e === null || typeof e !== 'object') return ''; for (const k of ['code', 'status', 'statusCode']) { const c = e[k]; if (typeof c === 'string' || (typeof c === 'number' && Number.isFinite(c))) return ':' + JSON.stringify(c); } return ''; };",
  "const outputs = []; for (const raw of cases) { let args; try { args = revive(raw); if (!Array.isArray(args)) { outputs.push('SKIP'); continue; } } catch { outputs.push('SKIP'); continue; } try { let r = fn(...args); if (r && typeof r.then === 'function') r = await r; outputs.push('V' + show(r) + '|' + show(args)); } catch (e) { outputs.push('THROW' + codeOf(e)); } }",
  'await done({ outputs });',
].join('\n');

/** Run one version of one word over the cases. Resolves to { outputs: string[] } or { error }. Never rejects.
 *  path and files (both none for a word sent on its own): where the word's file sits and the other files it needs, [{ path, text }];
 *  the judge has checked that no path leads out of the folder (the word companionsOk). */
export function runCode({ code, exportName, cases, clock = null, ext = 'mjs', path = null, files = null }, { timeoutMs = 20000 } = {}) {
  return new Promise((resolve) => {
    if (typeof code !== 'string' || typeof exportName !== 'string' || !Array.isArray(cases)) return resolve({ error: 'bad request' });
    const child = spawn(process.execPath, ['--input-type=module', '-e', CHILD], { env: { TZ: 'UTC' }, stdio: ['pipe', 'pipe', 'ignore'] });
    let out = ''; const timer = setTimeout(() => { child.kill('SIGKILL'); resolve({ error: 'it did not finish in time' }); }, timeoutMs);
    child.stdout.on('data', (d) => { out += d; if (out.length > 64 * 1024 * 1024) child.kill('SIGKILL'); });
    child.on('error', () => { clearTimeout(timer); resolve({ error: 'it could not be started' }); });
    child.on('close', () => { clearTimeout(timer); const at = out.lastIndexOf(MARK); if (at < 0) return resolve({ error: 'it stopped before finishing' }); try { resolve(JSON.parse(out.slice(at + MARK.length))); } catch { resolve({ error: 'it stopped before finishing' }); } });
    child.stdin.on('error', () => {}); child.stdin.end(JSON.stringify({ code, exportName, cases, clock, ext: /^(mjs|js|ts|mts)$/.test(ext) ? ext : 'mjs', path, files }));
  });
}
