// The language file rdv port writes for a word: its unit, language, binding to the primary, native signature and ABI, and a note.
export function portLangFile(unit, lang, bind, sig, abi, note) {
  return [`UNIT ${unit}`, `LANG ${lang}`, bind, `SIG ${sig}`, `ABI ${abi}`, `NOTE written by rdv port from the primary's signature.${note !== null ? ` ${note}` : ''}`].join('\n') + '\n';
}
