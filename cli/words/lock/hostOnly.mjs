// Does a contract say its word's job is values that only one language has? An author says it on a SCOPE line:
//   SCOPE host-only js: it reads values the v0.4 codec stored, which are JavaScript values
// Such a word is held and built like any other, on answers recorded in that language's own form; it cannot be made in another
// language, and the tool does not take calls outside the signature's types as a sign the signature is wrong.
export function hostOnly(dirs) {
  for (const d of dirs) {
    if (d.name !== 'SCOPE' || !d.lines.length) continue;
    const m = d.lines[0].match(/^host-only[ \t]+([a-z0-9]+)[ \t]*:(.*)$/);
    if (!m) continue;
    const why = m[2].replace(/^[ \t]+|[ \t]+$/g, '');
    if (why) return { lang: m[1], why };
  }
  return null;
}
