// What rdv config says after a setting is given a value: the warning for letting the coding agent declare words, and a plain line
// for a setting that no command acts on yet.
export function settingNotes(kind, said) {
  const warn = kind.key === 'declare.by' && said === 'agent';
  return [
    ...(warn ? ['WARNING declare.by is agent: the coding agent may declare a word working as expected on its own judgment. It may then record that with rdv attest, and the word stands as "ATTESTED by the coding agent, no person has declared it". It is never shown as accepted, and it does not meet --require accepted: only a person\'s rdv accept does.'] : []),
    ...(kind.followed ? [] : [`${kind.key} is recorded, and no command acts on it yet in this version of rdv: until one does, nothing changes in what rdv harden and rdv accept do.`]),
  ];
}
