// Is this node a number written out, other than 0 and 1, with any number of minus signs in front?
export function isConstantNode(n) {
  if (n?.type === 'UnaryExpression' && n.operator === '-') return isConstantNode(n.argument);
  return n?.type === 'Literal' && typeof n.value === 'number' && n.value !== 0 && n.value !== 1;
}
