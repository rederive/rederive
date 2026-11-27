// The body of the project dictionary: each word's line under the name of its file, the file named once where it changes, with what the word is for and examples of it below when there are any.
export function dictionaryBody(entries) {
  const out = []; let file = null;
  for (const e of entries) {
    if (e.source !== file) { file = e.source; out.push(file); }
    out.push(e.line);
    if (e.about !== '') out.push(`      for: ${e.about}`);
    if (e.examples.length > 0) out.push(`      e.g. ${e.examples.join('     ')}`);
  }
  return out;
}
