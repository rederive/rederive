// The words of a recorded answer that contract debt asks about: runs of three or more letters, once the escapes are set aside.
export function wordingWords(v, stated) {
  const noPercent = v.replace(/%[0-9A-Fa-f]{2}/g, (e) => (stated.includes(e) ? ' ' : e));
  const plain = noPercent.replace(/\\u(?:[0-9A-Fa-f]{4}|\{[0-9A-Fa-f]+\})/g, ' ');
  return plain.match(/[A-Za-z]{3,}/g) ?? [];
}
