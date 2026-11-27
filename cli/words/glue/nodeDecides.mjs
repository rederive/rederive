// Is this node of a syntax tree a decision: an if, a conditional, a logical operator, a switch case with a test, or a comparison?
const ALWAYS = ['IfStatement', 'ConditionalExpression', 'LogicalExpression'];
const COMPARE = ['<', '>', '<=', '>=', '==', '===', '!=', '!=='];
export function nodeDecides(n) {
  return ALWAYS.includes(n.type) || (n.type === 'SwitchCase' && Boolean(n.test)) || (n.type === 'BinaryExpression' && COMPARE.includes(n.operator));
}
