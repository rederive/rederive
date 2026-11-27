// A point answered by naming a line of the contract (R2, ENVELOPE, …). The line must be a kind of line that decides
// behaviour, the contract must have it, and one sentence must say how it settles the point. The answer says what the point
// becomes, or why the row cannot stand.
export function settleLine(id, by, head, f, sentence) {
  const bad = head === 'DESCRIPTION' && f.composed ? `${id}: a composition's DESCRIPTION is a note and settles nothing. If the point is about what one of its words does, the answer is that word's: "by": "DEPENDS-ON <word>". If it is about how they are combined, name the rule`
    : !f.label ? `${id}: "by" names the line of the contract that answers it (R2, ENVELOPE, SCOPE, …), or "person". Got ${JSON.stringify(by)}`
      : !f.has ? `${id}: the contract has no ${head} line. If nothing in it answers this point, add a rule that does (marked EARNED) and record the contract again`
        : sentence === null ? `${id}: say in one sentence how ${by} settles it ("answer")` : null;
  return bad === null ? { bad: null, by, answer: sentence, decided: null } : { bad, by: null, answer: null, decided: null };
}
