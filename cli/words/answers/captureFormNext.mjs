// In which form one recorded call is held, given what was found when it was written in the language-neutral form: that
// form, or the JavaScript form (and why the neutral form cannot hold it), or first one more run to see whether the answer
// depends on the order of a map's keys, which the neutral form does not keep.
export function captureFormNext(f) {
  if (!f.encoded) return { step: 'js', why: f.encodeError };
  if (!f.canon) return { step: 'js', why: f.canonError };
  if (!f.argsBack) return { step: 'js', why: 'an argument is a reserved shape (a tag or a throw marker) that the language-neutral form reads as the value it stands for' };
  const order = { null: { step: 'runReordered', why: null }, true: { step: 'neutral', why: null },
    false: { step: 'js', why: 'its answer depends on the order of a map\'s keys, which the language-neutral form does not keep' } };
  return { true: { step: 'neutral', why: null }, false: order[String(f.orderSame)] }[String(f.stateful)];
}
