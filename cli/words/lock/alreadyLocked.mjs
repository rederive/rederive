// What rdv lock does when the function it is given is already locked: new rules are attached, more recorded answers are
// added, or, when it was given nothing to add, it is refused with what can be done instead.
export function alreadyLocked(f) {
  if (f.more) return { attach: f.rules, then: 'add', says: null };
  if (f.rules) return { attach: true, then: 'stop', says: null };
  return { attach: false, then: 'refuse', says: f.byName ? `${f.name} is already locked. To add recorded answers: rdv lock ${f.arg} --inputs <file>. To add real answers from outside: --anchors <file> --cite "<where from>". To see it: rdv show ${f.arg}`
    : `${f.name} is already locked. To add recorded answers give --inputs; to record a change in what it does: rdv relock ${f.name}` };
}
