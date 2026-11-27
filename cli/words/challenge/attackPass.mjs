// What a graded adversarial pass amounts to, and what is said of it. A pass that ran no attack input has shown nothing: it is
// not a pass, whatever the reason no input ran. A pass on which builds split, or with fewer than twenty inputs, is a pass that
// was not survived. Only a pass of twenty or more inputs with no split is clean.
export function attackPass(f) {
  if (f.ran === 0 && f.slow === 0) {
    const why = f.unreadable > 0 ? `${f.unreadable} attack file(s) could not be read as JSON` : f.outside > 0 ? `none of the ${f.outside} attack input(s) written is a value of the signature's types` : 'no attack input was written';
    return { kind: 'nothing', says: `\nNo attack input was run (${why}), so this is not a pass: nothing is recorded for it, and it shows nothing about ${f.name}. Stage the adversaries again: rdv challenge ${f.name}` };
  }
  if (f.splits > 0) return { kind: 'split', says: `Tighten the rule that covers these and build again. ${f.name} stays pending.` };
  if (f.ran < 20) return { kind: 'few', says: `\nOnly ${f.ran} attack inputs were written, which is too few to count as a pass. ${f.name} stays pending.` };
  return { kind: 'clean', says: '\nNo attack input split the builds.' };
}
