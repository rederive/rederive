// What one parameter of a Dart function declares: its type as written and its name. A parameter that is a function, or has
// no type written, cannot be handed plain data, and throws saying so. symbol is the function's name, used in the messages.
export function dartParamOf(symbol, piece) {
  const p = piece.trim().replace(/^((required|final|covariant|late)\s+)+/, '').replace(/\s*=[\s\S]*$/, '');
  if (/\bFunction\b/.test(p)) throw new Error(`${symbol} takes a function (${p.replace(/\s+/g, ' ').slice(0, 60)}), and a function is not data. A held function takes and answers plain values: hold the part that decides, and leave the calling back to what uses it`);
  const m = p.match(/^([\s\S]*?)\s*([A-Za-z_$][\w$]*)$/); const type = m ? m[1].trim().replace(/^(this|super)\.$/, '') : '';
  if (!type) throw new Error(`the parameter "${p}" of ${symbol} has no type written: a held function says what it takes`);
  return { type: type.replace(/\s+/g, ' '), name: m[2] };
}
