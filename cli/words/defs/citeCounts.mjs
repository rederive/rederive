// The line of rdv defs that counts the definitions by where each comes from: spec, package, document, decision, assumption.
export function citeCounts(classes) {
  return `\n${classes.length} definition(s): ${['spec', 'package', 'document', 'decision', 'assumption'].map((c) => `${classes.filter((x) => x === c).length} ${c}`).join(', ')}.`;
}
