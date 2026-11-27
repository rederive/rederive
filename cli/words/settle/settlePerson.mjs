// A point answered "by": "person". Either the person has decided it (their words are recorded), or it is put to them as one
// plain sentence. The answer says what the point becomes, or why the row cannot stand.
export function settlePerson(id, pointText, pointAnswer, decided, sentence) {
  if (typeof decided === 'string' && decided.trim()) return { bad: null, by: 'person', answer: pointAnswer ?? pointText, decided: decided.trim() };
  if (sentence === null) return { bad: `${id}: a point for the person needs the question in one plain sentence ("answer")`, by: null, answer: null, decided: null };
  return { bad: null, by: 'person', answer: sentence, decided: null };
}
