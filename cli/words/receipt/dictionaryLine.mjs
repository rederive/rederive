// One word's line in the project dictionary: its signature, then in brackets its standing and what holds it.
export function dictionaryLine(e) {
  return `  ${e.sig}   [${e.label}${e.seen ? ', types seen' : ''}${e.rules > 0 ? `, ${e.rules} rule(s)` : ''}, ${e.answers} recorded answers${e.strength !== null ? `, catches ${e.strength.caught}/${e.strength.total} breaks` : ''}${e.clock ? ', clock frozen' : ''}${e.changes !== null ? `, changes ${e.changes} in place` : ''}${e.partOf !== null ? `, part of ${e.partOf}` : ''}]`;
}
