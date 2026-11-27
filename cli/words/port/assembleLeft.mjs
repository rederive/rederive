// Why a word is left out of an assembled package, as one line: not ported, not verified, its graded file gone, or its contract changed since.
export function assembleLeft(name, lang, why) {
  if (why === 'notPorted') return `${name}   not ported`;
  if (why === 'notVerified') return `${name}   its port was graded and NOT verified`;
  if (why === 'fileGone') return `${name}   its graded file is not here any more (or it was graded as a whole crate, before words were modules): rdv port ${name} --lang ${lang}`;
  return `${name}   its contract changed after its port was graded: rdv port ${name} --lang ${lang}`;
}
