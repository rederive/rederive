// Is this node a calculation: arithmetic with a constant other than 0 or 1, or a call on Math?
const ARITH = ['+', '-', '*', '/', '%', '**'];
export function nodeCalculates(type, operator, leftConstant, rightConstant, mathCall) {
  if (mathCall) return true;
  if (type === 'BinaryExpression') return ARITH.includes(operator) && (leftConstant || rightConstant);
  return type === 'AssignmentExpression' && ARITH.includes(operator.slice(0, -1)) && rightConstant;
}
