// Why rdv lock will not record a function under the signature it was given: most of the inputs do not fit its types. A
// signature rdv worked out itself, and a word whose contract says its job is values only this language has, are not refused.
export function lockFitRefusal(f) {
  if (f.sigInferred || f.hostHere || f.ext - f.reserved <= f.shared) return null;
  return `Cannot lock ${f.name}: only ${f.shared} of ${f.total} inputs fit the signature given (${f.why ?? 'the rest are outside its types'}). Either the signature is not what this word takes, or these inputs are not what it is given: put right whichever is wrong. If this word's whole job is values that only ${f.lang} has, say so in its contract:  SCOPE host-only ${f.lang}: <why>`;
}
