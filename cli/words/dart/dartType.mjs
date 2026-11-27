// A Dart type as written, read into a tree: a name, its type arguments and whether it may be null; or a record, with its
// positional and its named fields. Only as much of Dart as a declaration uses. Anything else is not a Dart type, and throws.
export function dartType(text) { let i = 0; const s = text; const ws = () => { while (/\s/.test(s[i] ?? '')) i++; };
  const type = () => { ws(); let t;
    if (s[i] === '(') { i++; const pos = [], named = []; ws();   // a record type: (int, String) or ({int a, String b}) or (int, {String b})
      while (s[i] !== ')' && i < s.length) { if (s[i] === '{') { i++; ws(); while (s[i] !== '}' && i < s.length) { const ft = type(); ws(); const m = s.slice(i).match(/^[A-Za-z_$][\w$]*/); if (!m) throw new Error(`a record field has no name in ${text}`); i += m[0].length; named.push([m[0], ft]); ws(); if (s[i] === ',') i++; ws(); } if (s[i] !== '}') throw new Error(`not a Dart type: ${text}`); i++; } else { const ft = type(); ws(); const m = s.slice(i).match(/^[A-Za-z_$][\w$]*/); if (m && !/^[,)]/.test(s.slice(i))) i += m[0].length; pos.push(ft); } ws(); if (s[i] === ',') i++; ws(); }
      if (s[i] !== ')') throw new Error(`not a Dart type: ${text}`);   // a record that is never closed is not a type
      i++; t = { record: true, pos, named }; }
    else { const m = s.slice(i).match(/^[A-Za-z_$][\w$.]*/); if (!m) throw new Error(`not a Dart type: ${text}`); i += m[0].length; t = { name: m[0], args: [] }; ws();
      if (s[i] === '<') { i++; for (;;) { t.args.push(type()); ws(); if (s[i] === ',') { i++; continue; } break; } ws(); if (s[i] !== '>') throw new Error(`not a Dart type: ${text}`); i++; } }
    ws(); if (s[i] === '?') { i++; t.nullable = true; } return t; };
  const t = type(); ws(); if (i < s.length) throw new Error(`not a Dart type: ${text}`); return t; }
