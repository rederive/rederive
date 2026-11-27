// How a harness calls one held Dart function: on what, by what name, and with which arguments.
export function dartCallExpression(c) {
  const skip = c.self ? 1 : 0;
  const passed = c.isGetter ? '' : `(${c.params.map((p, i) => (p.named ? `${p.name}: ` : '') + c.names[i + skip]).join(', ')})`;
  const on = c.self ? c.names[0] : c.className === null ? 'target' : c.isStatic ? `target.${c.className}` : `target.${c.className}()`;
  return `${on}.${c.fn}${passed}`;
}
