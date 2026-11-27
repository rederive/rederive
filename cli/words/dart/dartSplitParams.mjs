// The parameters of a Dart function, cut apart: what stands between its round brackets, split at the commas that separate
// parameters. Each comes with whether it is a named one (written inside curly brackets) and whether it is an optional
// positional one (inside square brackets). A comma inside a type or inside a default value separates nothing.
export function dartSplitParams(inner) {
  const out = []; let named = false, optional = false, d = 0, lit = 0, cur = '', def = false;
  const push = () => { const p = cur.trim(); cur = ''; def = false; if (p) out.push({ text: p, named, optional }); };
  for (const ch of inner) { const open = d === 0 && lit === 0 && cur.trim() === '';
    if (open && ch === '{') { named = true; continue; } if (open && ch === '[') { optional = true; continue; }
    if (d === 0 && lit === 0 && (ch === '}' || ch === ']')) { push(); continue; }
    // a curly or square bracket met part-way through a parameter opens a default value that is itself a list or a map
    if (d === 0 && (ch === '{' || ch === '[')) lit++; else if (d === 0 && lit > 0 && (ch === '}' || ch === ']')) lit--;
    // an equals sign begins the parameter's default value. From there an angle bracket is a comparison, not part of a type.
    if (d === 0 && lit === 0 && ch === '=') def = true;
    if (ch === '(' || (ch === '<' && !def)) d++; else if (ch === ')' || (ch === '>' && !def)) d--;
    if (d === 0 && lit === 0 && ch === ',') { push(); continue; }
    cur += ch; }
  push(); return out;
}
