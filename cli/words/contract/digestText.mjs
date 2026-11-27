// The text a contract's fingerprint is taken over: what the author said, and nothing about how it was laid out. Two rules
// files with the same rules, description, envelope, other directives, fidelity, anchor and signature give the same text.
export function digestText(rules, description, envelope, dirs, fidelity, anchor, sig) {
  return JSON.stringify([rules, description, envelope, dirs.map((d) => ({ name: d.name, lines: d.lines })), fidelity, anchor, sig === null ? null : sig.replace(/\s+/g, '')]);
}
