// The deliberate breaks rdv makes at one condition or one written value of a function's code: a condition is forced to
// yes and to no; a true or false is turned over; a number is made one more; a text that is not empty is made empty. A
// pattern and an empty text are left alone.
export function literalBreaks(f) {
  if (['IfStatement', 'ConditionalExpression'].includes(f.type)) return [{ start: f.testStart, end: f.testEnd, text: 'true', what: 'condition forced to yes' }, { start: f.testStart, end: f.testEnd, text: 'false', what: 'condition forced to no' }];
  if (f.type !== 'Literal') return [];
  const one = (text, what) => [{ start: f.start, end: f.end, text, what }];
  return { boolean: one(f.becomes, `${f.was} became ${f.becomes}`), number: one(f.becomes, `${f.was} became ${f.becomes}`), text: f.empty || f.pattern ? [] : one("''", `text ${f.raw} became empty`), other: [] }[f.kind];
}
