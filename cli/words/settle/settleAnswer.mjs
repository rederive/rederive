// What rdv settle makes of one row of an answers file for the point it names: what the row names is read, each kind of
// answer says what it would make of the point, and the kind the row gives decides which of them stands.
import { settleBy } from './settleBy.mjs';
import { sentenceOf } from './sentenceOf.mjs';
import { settleRoute } from './settleRoute.mjs';
import { settlePerson } from './settlePerson.mjs';
import { settleDependsOn } from './settleDependsOn.mjs';
import { settleLine } from './settleLine.mjs';
export function settleAnswer(r, point, deps, lines) {
  const how = settleBy(r); const sentence = sentenceOf(r.answer);
  const made = { person: settlePerson(point.id, point.text, point.answer, r.decided, sentence), dependsOn: settleDependsOn(point.id, how.by, how.word, deps, sentence),
    line: settleLine(point.id, how.by, how.head, { label: how.label, composed: deps.length > 0, has: lines.includes(how.head) }, sentence) };
  return made[settleRoute(how.by, how.head)];
}
