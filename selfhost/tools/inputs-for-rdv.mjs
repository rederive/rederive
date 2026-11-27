// run a selfhost input generator the way selfhost/stamp.mjs does and write an rdv inputs file. An inputs file is in the legacy
// tag form (that is how it says undefined, NaN, a bigint, or a literal map that merely looks like a tag), so every argument list
// goes through encodeLegacy, exactly as the stamp wrote it.
import { pathToFileURL } from 'node:url'; import { writeFileSync } from 'node:fs';
const [repo, gen, out, nArg] = process.argv.slice(2); const { genInputs } = await import(pathToFileURL(gen).href); const { encodeLegacy } = await import(pathToFileURL(`${repo}/cli/sir/legacy.mjs`).href);
const rnd = ((a) => () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; })(1);
const n = Number(nArg ?? 72); const seen = new Set(), rows = []; let bad = 0;
for (const a of genInputs(n, rnd).slice(0, n)) { let e; try { e = encodeLegacy(a); } catch { bad++; continue; } const k = JSON.stringify(e); if (!seen.has(k)) { seen.add(k); rows.push(e); } }
writeFileSync(out, JSON.stringify(rows)); console.log(`${rows.length} distinct inputs written${bad ? `, ${bad} could not be written down` : ''}`);
