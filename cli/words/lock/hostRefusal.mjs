// Why a function cannot be locked when its contract says it is host-only for another language. None when the contract does not say so.
export function hostRefusal(name, fits, hostLang, lang) {
  if (fits !== 'elsewhere') return null;
  return `Cannot lock ${name}: its contract says it is host-only for ${hostLang}, and this is a ${lang} function.`;
}
