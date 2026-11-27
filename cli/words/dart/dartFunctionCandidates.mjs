// Every place in a piece of Dart where a name is followed by an opening round bracket and what is written before it could be
// a return type: for each, whether it is marked static, the return type as written, and what stands between its round brackets.
// A call of the function, or a use of it in an expression, has no type before it and is left out. The text has its comments
// and annotations already taken out.
export function dartFunctionCandidates(body, fn) {
  const re = new RegExp(`(?<![\\w$.])${fn}\\s*(?:<[^>(]*>)?\\s*\\(`, 'g'); const out = []; let m;
  while ((m = re.exec(body))) {
    // what is written before the name, back to where the statement before it ended (and no further back than 400 characters)
    const seg = body.slice(Math.max(0, m.index - 400), m.index).split(/;|\}[ \t]*\n|\{[ \t]*\n|\n[ \t]*\n/).pop().trim();
    const mods = seg.match(/^((?:static|external|abstract)\s+)*/)[0]; const ret = seg.slice(mods.length).trim();
    if (!ret || /^(return|await|new|const|final|var|if|else|throw|get|set|=>)\b/.test(ret) || /[=(]$|=>/.test(ret.replace(/\([^()]*\)/g, ''))) continue;
    // what stands between the brackets: up to the bracket that closes the one after the name. Round, square and curly brackets
    // are counted. Angle brackets are not: a type cannot hide a round bracket, and a default value may hold a comparison (a > b).
    let i = m.index + m[0].length, depth = 1; const start = i;
    while (i < body.length && depth) { const ch = body[i]; if ('([{'.includes(ch)) depth++; else if (')]}'.includes(ch)) depth--; i++; }
    out.push({ isStatic: /\bstatic\b/.test(mods), ret, inner: body.slice(start, depth === 0 ? i - 1 : i) });
  }
  return out;
}
