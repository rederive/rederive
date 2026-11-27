// Why a word cannot be ported to another language as its contract stands, or none: no rules, a host-only job, or an untyped signature.
export function portRefusal(f) {
  if (f.rules <= 0) return `${f.name} has no written rules, so there is nothing for a builder in another language to build from. Give it a contract first: rdv lock ${f.name} --rules <file>`;
  if (f.hostLang !== null) return `${f.name} is not ported: its contract says its job is values that only ${f.hostLang} has (${f.hostWhy}). Another language's version of it would be a different word, with its own contract.`;
  if (f.untyped) return `${f.name} cannot be ported yet: its signature is untyped (${f.sig}). A builder in another language needs real types. Give its contract a SIG line with them and record it again: rdv lock ${f.name} --rules ${f.rulesPath ?? '<file>'}`;
  return null;
}
