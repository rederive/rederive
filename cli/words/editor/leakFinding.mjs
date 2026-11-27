// What the editor underlines where a contract and its language files say each other's part: language in a contract, behaviour in a language file.
export function leakFinding(isPrimary, what) {
  if (isPrimary) return { code: 'E_LANGUAGE_LEAK', message: `language leak — ${what}: the primary is language-neutral; say it in a language file's ABI or MECHANISM` };
  return { code: 'E_REGISTER', message: 'behavior in a language file: rules belong to the primary; a language file says how (ABI, MECHANISM, PINNED)' };
}
