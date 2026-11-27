// The fold the editor offers for one directive of a SIR file: its lines when it has more than one, marked as a comment for a NOTE.
export function directiveFold(name, start, end) {
  if (!(end > start)) return null;
  return name === 'NOTE' ? { startLine: start, endLine: end, kind: 'comment' } : { startLine: start, endLine: end };
}
