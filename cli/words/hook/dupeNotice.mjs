// What the edit hook says when a file defines a name the project dictionary already has somewhere else: each one with the
// word that is already there, and what to do. Shown once for each.
export function dupeNotice(rel, dupes) {
  return dupes.map((e) => `ALREADY IN THE DICTIONARY  ${rel} defines ${e.defined}, and the project already has:\n    ${e.sig}   in ${e.source}   [${e.label}]${e.about ? `\n    ${e.about}` : ''}`).join('\n')
    + '\n\nIf it does the same job, import the existing one and remove the new one. If it is deliberately different, give it a name that says how, or ask the person. This notice is shown once.';
}
