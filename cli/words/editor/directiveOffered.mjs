// Whether the editor offers a directive in a file: never a legacy one, and only one that belongs to this kind of file or to both kinds.
export function directiveOffered(entry, register) {
  const [r, k] = entry.split(':');
  return !(k === 'legacy' || (r !== 'B' && r !== register));
}
