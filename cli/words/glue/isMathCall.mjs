// Is this node a call of something on the plain name Math?
export function isMathCall(n) {
  return n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && n.callee.object.type === 'Identifier' && n.callee.object.name === 'Math';
}
