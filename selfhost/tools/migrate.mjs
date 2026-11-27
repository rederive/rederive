// selfhost/tools/migrate.mjs [unit …] — bring rederive's self-hosted kernel units into the rdv flow (.rederive/units), keeping each
// one's contract and its input generator. For each unit under selfhost/units:
//   selfhost/words/<unit>.mjs   the word as a named function: the unit's seam applied to the LIVE module
//   rules/<word>.sir            its primary with the tool-owned lines taken out (rdv stamps its own)
//   inputs/<word>.json          its generator's inputs, in rdv's input form
// then `rdv lock`. A unit already held under .rederive/units is given its rules and inputs, not locked a second time.
// Prints one line per unit and writes selfhost/MIGRATION.json. Nothing here grades a rebuild: a migrated word is a DRAFT.
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

const HERE = dirname(fileURLToPath(import.meta.url)); const REPO = join(HERE, '..', '..'); const N = 300;
const camel = (u) => u.replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
// a kernel word whose whole job is values only JavaScript has says so in its contract, so rdv holds it on those values (the word hostOnly reads this line)
const HOST_ONLY = { legacy_grade: 'js: it grades answers stored by the v0.4 codec, most of which are JavaScript values with no language-neutral form (the absent value, a keyed collection, a byte array, a list with holes) or maps shaped like the codec\'s own tags' };
const HELD_ALREADY = { parse_sig: 'parseSig', parse_type: 'parseType' };   // locked from cli/sir/canon.mjs before this
const rdv = (args) => spawnSync(join(REPO, 'node_modules/.bin/tsx'), [join(REPO, 'cli/rdv.mts'), ...args], { cwd: REPO, encoding: 'utf8', timeout: 600000 });
const { encodeLegacy } = await import(pathToFileURL(join(REPO, 'cli/sir/legacy.mjs')).href);
const rnd0 = () => ((a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; })(1);
const only = process.argv.slice(2); const report = [];
for (const d of ['selfhost/words', 'rules', 'inputs']) mkdirSync(join(REPO, d), { recursive: true });
for (const unit of readdirSync(join(REPO, 'selfhost/units')).sort()) {
  if (only.length && !only.includes(unit)) continue; const dir = join(REPO, 'selfhost/units', unit); const row = { unit };
  try {
    if (existsSync(join(dir, 'SUPERSEDED.md'))) { row.state = 'superseded'; report.push(row); console.log(`${unit.padEnd(22)} superseded, left as it is`); continue; }
    const word = HELD_ALREADY[unit] ?? camel(unit); row.word = word; const seamText = readFileSync(join(REPO, 'selfhost/seams', `${unit}.mjs`), 'utf8'); const module = seamText.match(/export const module = '([^']+)'/)[1];
    // the contract: tool-owned lines out (and their continuation lines), everything an author wrote kept
    const out = []; let skip = false; for (const l of readFileSync(join(dir, 'sir', `${unit}.sir`), 'utf8').split('\n')) { if (/^(UNIT|KIND|ORACLE-CLASS|ORACLE|PROVENANCE|STATE)\b/.test(l)) { skip = true; continue; } if (skip && /^[ \t]/.test(l)) continue; skip = false; out.push(l); }
    if (HOST_ONLY[unit]) { while (out.length && !out.at(-1).trim()) out.pop(); out.push(`SCOPE host-only ${HOST_ONLY[unit]}`, ''); }
    const rules = `rules/${word}.sir`; writeFileSync(join(REPO, rules), out.join('\n').replace(new RegExp(`^SIG ${unit}\\(`, 'm'), `SIG ${unit}(`));
    const { genInputs } = await import(pathToFileURL(join(dir, 'sir', `${unit}.inputs.mjs`)).href); const seen = new Set(), rows = []; let unwritable = 0;
    for (const a of genInputs(N, rnd0()).slice(0, N)) { let e; try { e = encodeLegacy(a); } catch { unwritable++; continue; } const k = JSON.stringify(e); if (!seen.has(k)) { seen.add(k); rows.push(e); } }
    const inputs = `inputs/${word}.json`; writeFileSync(join(REPO, inputs), JSON.stringify(rows)); row.inputs = rows.length; if (unwritable) row.unwritable = unwritable;
    let r;
    if (HELD_ALREADY[unit]) { r = rdv(['lock', word, '--rules', rules]); if (r.status === 0) r = rdv(['lock', word, '--inputs', inputs]); }
    else {
      writeFileSync(join(REPO, 'selfhost/words', `${unit}.mjs`), `// ${unit}: the word as rederive's own code composes it. The seam (selfhost/seams/${unit}.mjs) says how; the module is the live one.\nimport * as m from '../../${module}';\nimport { make } from '../seams/${unit}.mjs';\nexport const ${word} = make(m);\n`);
      // A seam that only hands its arguments on to a function of the same name IS that function: the word is held where the function
      // lives, in the product's own module, so the measure of what is stated counts it. The wrapper stays for the regression test.
      const fwd = seamText.match(/make = \(m\) => \(([\w, .]*)\) => m\.(\w+)\(\1\)/); const direct = Boolean(fwd); const asWord = direct && fwd[2] !== word ? ['--as', word] : [];   // a forwarding seam is the function itself, whatever the function is called there
      const held = existsSync(join(REPO, '.rederive/units', unit, 'lock.json')) ? JSON.parse(readFileSync(join(REPO, '.rederive/units', unit, 'lock.json'), 'utf8')) : null;
      if (held && held.source === (direct ? module : `selfhost/words/${unit}.mjs`)) { r = rdv(['lock', word, '--rules', rules]); if (r.status === 0) r = rdv(['lock', word, '--inputs', inputs]); }
      else r = rdv(['lock', direct ? module : `selfhost/words/${unit}.mjs`, direct ? fwd[2] : word, ...asWord, '--rules', rules, '--inputs', inputs]);
    }
    const text = `${r.stdout ?? ''}${r.stderr ?? ''}`; row.code = r.status;
    row.standing = text.match(/^(DRAFT|LOCKED|PENDING|CANDIDATE|VERIFIED|ACCEPTED)\b/m)?.[1] ?? null;
    row.answers = Number(text.match(/Held by: (\d+) recorded answers/)?.[1] ?? text.match(/-> (\d+) recorded answers/)?.[1] ?? 0); row.heldBack = Number(text.match(/(\d+) of them are held back/)?.[1] ?? 0);
    row.outside = text.match(/Outside its types: ([^\n]*)/)?.[1]?.slice(0, 160) ?? null; row.notCovered = text.match(/Not covered: ([^\n]*)/)?.[1]?.slice(0, 160) ?? null; row.debt = Number(text.match(/Contract debt \((\d+)\)/)?.[1] ?? 0);
    if (r.status !== 0) row.error = text.trim().split('\n').slice(0, 6).join(' / ').slice(0, 600);
  } catch (e) { row.code = -1; row.error = String(e?.message ?? e).slice(0, 400); }
  report.push(row);
  console.log(`${unit.padEnd(22)} ${row.code === 0 ? (row.standing ?? '?').padEnd(8) : 'FAILED  '} ${String(row.answers ?? '').padStart(4)} answers ${String(row.heldBack ?? '').padStart(4)} held back${row.debt ? `  debt ${row.debt}` : ''}${row.outside ? `  | outside: ${row.outside.slice(0, 60)}` : ''}${row.notCovered ? `  | not covered: ${row.notCovered.slice(0, 60)}` : ''}${row.error ? `\n    ${row.error}` : ''}`);
}
if (!only.length) writeFileSync(join(REPO, 'selfhost/MIGRATION.json'), JSON.stringify(report, null, 1) + '\n');
