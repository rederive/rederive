// How a held Go function is named in the program that calls it: Name, or Type.Method for a method (called with its receiver first).
export function goCallExpression(symbol) {
  const m = symbol.match(/^([A-Za-z_]\w*)\.([A-Za-z_]\w*)$/);
  if (m) return `(*target.${m[1]}).${m[2]}`;
  if (!/^[A-Za-z_]\w*$/.test(symbol)) throw new Error(`${symbol} is not a Go function name (Name, or Type.Method)`);
  return `target.${symbol}`;
}
