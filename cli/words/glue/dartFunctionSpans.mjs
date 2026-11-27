// Every function a piece of Dart code declares with a body, and where that body is: top-level functions, and the methods, getters,
// setters and constructors of a class, mixin, extension or enum. A function written inside another (a closure, a local function)
// is part of the one around it and is not listed. The code has its comments and strings already blanked (dartPlainCode), so a
// bracket is always a bracket. No parser: a function is a name, round brackets, and then a body in curly brackets or after an arrow.
const NOT_FUNCTIONS = new Set(['if', 'for', 'while', 'switch', 'catch', 'assert', 'return', 'super', 'this', 'await', 'throw', 'new', 'const', 'in', 'is', 'as', 'when', 'case', 'else', 'do', 'try', 'on', 'with', 'yield', 'get', 'set']);
const WORD = /[A-Za-z0-9_$]/; const SPACE = /[ \t\n\r]/;
export function dartFunctionSpans(code) {
  const out = []; const n = code.length;
  const skipSpace = (i) => { while (i < n && SPACE.test(code[i])) i++; return i; };
  const wordAt = (i) => { let j = i; while (j < n && WORD.test(code[j])) j++; return code.slice(i, j); };
  const wholeWordAt = (i, w) => code.startsWith(w, i) && !(i > 0 && WORD.test(code[i - 1])) && !(i + w.length < n && WORD.test(code[i + w.length]));
  // the closing bracket that matches the opening one at i (any of the three kinds counted together), or n when it never closes
  const closeOf = (i) => { let depth = 0; for (let j = i; j < n; j++) { const c = code[j]; if (c === '(' || c === '[' || c === '{') depth++; else if (c === ')' || c === ']' || c === '}') { depth--; if (depth === 0) return j; } } return n; };
  const lineOf = (i) => { let line = 1; for (let k = 0; k < i; k++) if (code[k] === '\n') line++; return line; };
  // the body that begins at or after i (i stands just after a function's round brackets, or after a getter's name): [start, end) or null
  const bodyFrom = (i) => { let j = skipSpace(i);
    for (const mark of ['async*', 'sync*', 'async']) if (code.startsWith(mark, j) && !WORD.test(code[j + mark.length] ?? ' ')) { j = skipSpace(j + mark.length); break; }
    if (code[j] === ':') { let depth = 0; j++; while (j < n) { const c = code[j]; if (c === '(' || c === '[') depth++; else if (c === ')' || c === ']') depth--; else if (depth === 0 && (c === '{' || c === ';')) break; j++; } }   // a constructor's initializers
    if (code[j] === '{') return [j, Math.min(closeOf(j) + 1, n)];
    if (code[j] === '=' && code[j + 1] === '>') { let depth = 0, k = j + 2; while (k < n) { const c = code[k]; if (c === '(' || c === '[' || c === '{') depth++; else if (c === ')' || c === ']' || c === '}') { if (depth === 0) break; depth--; } else if (c === ';' && depth === 0) { k++; break; } k++; } return [j, k]; }
    return null; };
  let i = 0, depth = 0, container = null, pending = null;   // pending: a container's name whose opening bracket has not come yet
  while (i < n) { const c = code[i]; const member = container === null ? depth === 0 : depth === 1;
    if (depth === 0 && container === null && pending === null) { const kind = ['class', 'mixin', 'extension', 'enum'].find((k) => wholeWordAt(i, k));
      if (kind) { let j = skipSpace(i + kind.length); let name = wordAt(j); if (kind === 'mixin' && name === 'class') { j = skipSpace(j + 5); name = wordAt(j); } if (kind === 'extension' && name === 'type') { j = skipSpace(j + 4); name = wordAt(j); }
        pending = name === '' || (kind === 'extension' && name === 'on') ? kind : name; i = j; continue; } }
    if (c === '{') { if (depth === 0 && pending !== null) { container = pending; pending = null; } depth++; i++; continue; }
    if (c === '}') { depth = Math.max(0, depth - 1); if (depth === 0) container = null; i++; continue; }
    if (c === ';' && depth === 0) pending = null;   // a word like class that was not the start of a container after all
    if (member && pending === null) {
      if (wholeWordAt(i, 'get')) { const j = skipSpace(i + 3); const name = wordAt(j); const body = name === '' ? null : bodyFrom(j + name.length);
        if (body) { out.push({ fn: container ? `${container}.${name}` : name, line: lineOf(j), start: body[0], end: body[1] }); i = body[1]; continue; } }
      if (c === '(') { let k = i - 1; while (k >= 0 && SPACE.test(code[k])) k--;
        if (k >= 0 && code[k] === '>') { let angle = 0; while (k >= 0) { if (code[k] === '>') angle++; else if (code[k] === '<') { angle--; if (angle === 0) break; } k--; } k--; while (k >= 0 && SPACE.test(code[k])) k--; }   // type parameters after the name
        let s = k; while (s >= 0 && WORD.test(code[s])) s--; const name = code.slice(s + 1, k + 1); const close = closeOf(i);
        const body = name !== '' && !NOT_FUNCTIONS.has(name) && !/^[0-9]/.test(name) && close < n ? bodyFrom(close + 1) : null;
        if (body) { out.push({ fn: container ? `${container}.${name}` : name, line: lineOf(s + 1), start: body[0], end: body[1] }); i = body[1]; continue; }
        i = Math.min(close + 1, n); continue; } }
    i++; }
  return out;
}
