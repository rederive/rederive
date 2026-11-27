// What rdv lock does next when a contract is given for a function that is already locked, given what is known so far: refuse
// (a word only recorded from a reference, rules locked by a person's declaration, a file with no rules), read the rules
// file, read the signatures, or go on: write the contract in beside the recorded answers, or, when the contract gives a
// signature that is not the recorded one, record the answers again under it. It is asked again after each reading.
export function attachNext(f) {
  if (f.recordedOnly) return { step: 'refuse', says: `${f.name} is recorded from a reference and not built yet. Its rules go to: rdv build ${f.name} --rules <rules.txt> --into <file>`, exit: 1 };
  if (f.acceptedBy !== null) return { step: 'refuse', says: `The rules for ${f.name} are locked: ${f.acceptedBy} declared it working as expected on ${f.acceptedAt}. To change them, reopen it first: rdv accept ${f.name} --reopen --by <name> --reason "<why>"`, exit: 1 };
  if (!f.read) return { step: 'readRules', says: null, exit: 0 };
  if (f.rules < 1) return { step: 'refuse', says: 'rdv lock: the rules file has no rules. Write one plain sentence per line, or R1 R2 … lines.', exit: 2 };
  if (f.recorded === null) return { step: 'readSig', says: null, exit: 0 };
  const same = f.sig === null || f.sig.replace(/\s+/g, '') === f.recorded.replace(/\s+/g, '');
  return { step: { true: 'rewrite', false: 'retype' }[String(same)], says: null, exit: 0 };
}
