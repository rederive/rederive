// THE PART OF A FILE A FUNCTION IS MADE OF. A file may hold many held functions, and an edit to one of them is not an edit to the
// others. This answers, for one function of a JavaScript or TypeScript source, the text it is made of: its own declaration, every
// top-level declaration of the file that it names, directly or through another, and every top-level statement that is not a
// declaration at all (code run when the file is loaded may touch anything, so it always counts). Each piece exactly as written, in
// the order they stand in the file, joined by a line feed. null when the file declares no such name at its top level.
// A name is counted as used wherever it is written inside a piece, whatever it means there: too much is taken, never too little.
import { stripTypeScriptTypes } from 'node:module';
import { parse as parseJs } from 'acorn';
import { pieceDeclaration } from '../words/status/pieceDeclaration.mjs';
import { declaredNames } from '../words/status/declaredNames.mjs';
import { piecesTaken } from '../words/status/piecesTaken.mjs';

const namesIn = (node, out = new Set()) => { if (Array.isArray(node)) { for (const x of node) namesIn(x, out); return out; }
  if (node === null || typeof node !== 'object') return out; if (node.type === 'Identifier' && typeof node.name === 'string') out.add(node.name);
  for (const k of Object.keys(node)) if (k !== 'type' && k !== 'start' && k !== 'end') namesIn(node[k], out); return out; };

// what the words are told of one statement: its kind, its own name, the names its bindings write, the local names it brings in
const facts = (n) => ({ kind: n.type, ownName: n.id?.name ?? null, bound: (n.declarations ?? []).flatMap((d) => [...namesIn(d.id)]), locals: (n.specifiers ?? []).map((sp) => sp.local?.name) });

export function wordCode(src, name, ts = false) {
  const js = ts ? stripTypeScriptTypes(src, { mode: 'strip' }) : src;
  const ast = parseJs(js, { ecmaVersion: 'latest', sourceType: 'module', allowHashBang: true });
  // each top-level statement: the names it declares (null for one that only runs), every name written in it, and its text as written
  const pieces = ast.body.map((st) => { const outer = facts(st);
    return { declares: declaredNames(pieceDeclaration(outer, st.declaration ? facts(st.declaration) : null), outer), uses: [...namesIn(st)], text: js.slice(st.start, st.end) }; });
  return piecesTaken(pieces, name);
}
