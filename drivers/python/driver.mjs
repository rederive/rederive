// The Python driver for rdv (driver api 1). One zero-dependency package: this file and harness.py.
// A ported word is ONE module, <word>.py, defining one function of the same name, using the standard library only.
// It is loaded and called by harness.py in a separate Python process (python -I -S), over rdv's process protocol.
import { spawnSync } from 'node:child_process';
import { readdirSync, readFileSync, mkdirSync, copyFileSync, writeFileSync, rmSync } from 'node:fs';
import { join, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const KEYWORDS = new Set('False None True and as assert async await break class continue def del elif else except finally for from global if import in is lambda match case nonlocal not or pass raise return try type while with yield'.split(' '));
const python = () => process.env.RDV_PYTHON || 'python3';
const hint = (t) => { switch (t.k) {
  case 'i64': case 'u64': return 'int'; case 'f64': return 'float'; case 'text': return 'str'; case 'bool': return 'bool'; case 'none': return 'None'; case 'bytes': return 'bytes'; case 'json': return 'object';
  case 'list': return `list[${hint(t.item)}]`; case 'tuple': return `tuple[${t.items.map(hint).join(', ')}]`; case 'map': return `dict[str, ${hint(t.val)}]`; case 'record': return 'dict[str, object]';
  case 'union': return t.alts.map(hint).join(' | '); default: throw new Error(`the type ${t.k} has no Python form in this driver`); } };
const has = (t, k) => t.k === k || [...(t.alts ?? []), ...(t.items ?? []), ...(t.fields ?? []).map(([, ft]) => ft), ...(t.item ? [t.item] : []), ...(t.val ? [t.val] : [])].some((x) => has(x, k));

export default ({ snake, processCaller }) => {
  const ident = (n) => { const x = snake(n); return KEYWORDS.has(x) ? `${x}_` : x; };
  return {
    api: 1, id: 'python', name: 'Python', version: '0.1.0', files: ['*.py'], watch: ['.py', 'python', 'pip '],
    toolchain() {
      const r = spawnSync(python(), ['-c', 'import sys; print("%d.%d.%d" % sys.version_info[:3])'], { encoding: 'utf8' });
      if (r.status !== 0) return { ok: false, hint: `Python is not installed (${python()} does not run). Install Python 3.8 or later, or set RDV_PYTHON to the one to use` };
      const [maj, min] = r.stdout.trim().split('.').map(Number);
      return maj === 3 && min >= 8 ? { ok: true, found: `Python ${r.stdout.trim()}` } : { ok: false, hint: `${python()} is Python ${r.stdout.trim()}, and the harness needs 3.8 or later. Set RDV_PYTHON to a newer one` };
    },
    native({ unit, sig }) {
      if (sig.state) throw new Error('a word that changes one of its arguments has no Python signature in this driver yet');
      if (sig.args.some((a) => a.rest)) throw new Error('a word that takes "...rest" arguments has no Python signature in this driver yet');
      const all = [...sig.args.map((a) => a.type), sig.result]; const any = (k) => all.some((t) => has(t, k));
      return { sig: `def ${unit}(${sig.args.map((a) => `${ident(a.name)}: ${hint(a.type)}`).join(', ')}) -> ${hint(sig.result)}`,
        abi: `module shape: the artifact is ONE module, ${unit}.py, defining ${unit} at the top level, importing from the standard library only, with no I/O and nothing run at import. What it returns must be exactly the declared type: an int is not a float (1 is not 1.0), a bool is not an int, a list is not a tuple.${any('record') ? ' A record is a dict whose keys are exactly its declared field names; "no value" is None, never a missing key.' : ''}${any('none') ? ' none is None.' : ''}`,
        note: `Add a MECHANISM line for anything an emitter in Python would get wrong: / is true division and // floors toward minus infinity (it does not truncate), % takes the sign of the divisor, round() rounds halves to even, ints never overflow${any('text') ? ', and text is indexed by code point (not by UTF-16 unit)' : ''}.` };
    },
    room({ unit, emit }) {
      return [`WRITE one Python module at:\n  ${emit}/${unit}.py`,
        `It defines the function ${unit} at the top level, with exactly the signature in your language file. Make "from __future__ import annotations" its first line so the type hints load on every Python 3.`,
        'Standard library only: it is run with site-packages switched off. No I/O, no printing, nothing run at import, no reading of the clock or the environment, no randomness.',
        'Return exactly the declared type. A whole number is an int and never a float; a fraction is a float even when it is whole (2.0, not 2); a list is a list and a tuple a tuple; a record is a dict with exactly the declared keys; none is None.',
        'Where the contract says the function refuses or throws, raise an exception (any exception; ValueError is usual).'].join('\n');
    },
    artifact: (emit) => { let names = []; try { names = readdirSync(emit).filter((n) => n.endsWith('.py')); } catch { /* nothing written */ } return names.length === 1 ? join(emit, names[0]) : null; },
    async prepare(artifact, { unit, sig, work }) {
      // the verifier never writes into a builder's folder: the module is copied, and the copy is what is loaded and called
      const h = join(work, '.harness', basename(dirname(artifact))); rmSync(h, { recursive: true, force: true }); mkdirSync(h, { recursive: true });
      const copy = join(h, `${unit}.py`); copyFileSync(artifact, copy); copyFileSync(join(HERE, 'harness.py'), join(h, 'harness.py'));
      const sigPath = join(h, 'sig.json'); writeFileSync(sigPath, JSON.stringify({ args: sig.args.map((a) => a.type), result: sig.result }));
      const base = ['-I', '-S', '-B', join(h, 'harness.py')];
      const chk = spawnSync(python(), [...base, '--check', copy, unit, sigPath], { encoding: 'utf8', timeout: 30000 });
      const typeCheck = { applicable: true, ok: chk.status === 0, report: chk.status === 0 ? `loads, and defines ${unit}` : (chk.stderr.trim().split('\n').pop() || 'it does not load') };
      return { typeCheck, canonical: true, callBatch: typeCheck.ok ? processCaller({ cmd: python(), args: [...base, copy, unit, sigPath], cwd: h }, sig) : async () => { throw new Error(typeCheck.report); } };
    },
    defines(text) { const out = []; for (const m of text.matchAll(/^[ \t]*(?:async[ \t]+)?def[ \t]+([A-Za-z_][A-Za-z0-9_]*)[ \t]*\(/gm)) out.push(m[1]); return out; },
    // the project's words package: every graded module as it was graded, and an __init__ that offers them all
    assemble({ out, words, generatedBy }) {
      const written = []; const put = (rel, text) => { mkdirSync(out, { recursive: true }); writeFileSync(join(out, rel), text); written.push(rel); };
      for (const w of words) put(`${w.unit}.py`, readFileSync(w.artifact));   // byte for byte
      put('__init__.py', `# ${generatedBy} Do not edit: each word is the module that was graded, unchanged.\n${words.map((w) => `from .${w.unit} import ${w.unit}`).join('\n')}\n\n__all__ = [${words.map((w) => JSON.stringify(w.unit)).join(', ')}]\n`);
      const pkg = basename(out); const chk = spawnSync(python(), ['-I', '-S', '-B', '-c', `import sys; sys.path.insert(0, ${JSON.stringify(dirname(out))}); import ${pkg}`], { encoding: 'utf8', timeout: 30000 });
      return { written, generated: ['__init__.py'], ok: chk.status === 0, report: chk.status === 0 ? `the package imports (${pkg})` : `the package does not import: ${chk.stderr.trim().split('\n').pop()}`, use: `from ${pkg} import ${words.slice(0, 3).map((w) => w.unit).join(', ')}${words.length > 3 ? ', …' : ''}` };
    },
    use: ({ artifact }) => `The graded module is ${artifact}. To use it, build the project's words package from every graded word: rdv assemble --lang python --out <folder>`,
  };
};
