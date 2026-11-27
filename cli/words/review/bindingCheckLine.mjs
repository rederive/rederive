// What the review says about one language file of a new contract: bound to it, or what is wrong with its binding.
export function bindingCheckLine(lang, status) {
  if (status === 'ok') return `✅ ${lang} file bound to this contract.`;
  return `🛑 ${lang} file ${status ?? 'missing'}.`;
}
