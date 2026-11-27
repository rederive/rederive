// The deliberate breaks rdv makes at one operator of a function's code, to see whether its recorded answers would notice:
// an operator between two operands is swapped for its near neighbour, where it has one and was found between them; a "!"
// is taken away. Each break says where the code is changed, what is put there, and what that is called.
export function operatorBreaks(f) {
  if (['BinaryExpression', 'LogicalExpression'].includes(f.type) && f.swap !== null && f.at >= 0 && f.at < f.rightStart) return [{ start: f.at, end: f.at + f.operator.length, text: f.swap, what: `"${f.operator}" became "${f.swap}"` }];
  if (f.type === 'UnaryExpression' && f.operator === '!') return [{ start: f.start, end: f.start + 1, text: '', what: '"!" removed' }];
  return [];
}
