// Is this what rdv keeps of an answer between runs? Anything else found in its place is not used.
export function savedAnswerOk(was) {
  return Boolean(was) && typeof was.tool === 'string' && typeof was.clean === 'boolean' && typeof was.seen?.modified === 'string' && typeof was.seen?.size === 'number';
}
