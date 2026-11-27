// The notes rdv writes at the end of a contract: who declared the word working, and how far it has been taken (built by
// independent builds, rules written and not yet built, or a bare lock with no rules).
export function unitNotes(accepted, built, rules) {
  const first = accepted ? [`NOTE declared working as expected by ${accepted.by} on ${accepted.at}. The rules are locked.`] : [];
  const second = built ? `NOTE built: ${built.agreed} of ${built.builders} independent builds, made from the rules and the visible answers only, matched every held-back answer. Its standing (pending, candidate, verified or accepted) is in lock.json.`
    : rules > 0 ? 'NOTE rules written; no independent rebuild has been graded yet.' : 'NOTE a lock: the answers were recorded by running the code as it stood, bugs included. No rule has been written and no independent rebuild has been made.';
  return [...first, second];
}
