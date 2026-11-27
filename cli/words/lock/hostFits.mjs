// Whether a contract that says its word is host-only for one language fits the language the code is in. TypeScript code
// fits a contract that says JavaScript. none: the contract does not say host-only.
export function hostFits(hostLang, lang) {
  if (hostLang === null) return 'none';
  return hostLang === lang || (hostLang === 'js' && lang === 'ts') ? 'here' : 'elsewhere';
}
