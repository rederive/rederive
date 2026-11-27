// Why rdv build cannot stage builders for want of rules or of a place to build: code that is already here is built where it
// stands and needs only rules, given now or written before; anything else needs both --rules and --into. none: it may go on.
export function buildRulesRefusal(f) {
  if (f.keep) return !f.rulesGiven && f.heldRules === 0 ? `${f.name} has no written rules yet. Give them: rdv build ${f.name} --rules <rules.txt>` : null;
  return !f.intoGiven || !f.rulesGiven ? f.usage : null;
}
