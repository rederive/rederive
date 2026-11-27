// Are two versions of a source file the same text everywhere but inside their import specifiers? none when they are not (another
// number of specifiers, or any difference outside them); otherwise the specifiers that differ, in order, as written before and now.
export function sameButSpecifiers(before, after, spansBefore, spansAfter) {
  if (spansBefore.length !== spansAfter.length) return null;
  const changed = []; let a = 0, b = 0;
  for (let i = 0; i < spansBefore.length; i++) {
    const x = spansBefore[i], y = spansAfter[i];
    if (before.slice(a, x.start) !== after.slice(b, y.start)) return null;
    const was = before.slice(x.start, x.end), now = after.slice(y.start, y.end);
    if (was !== now) changed.push({ was, now });
    a = x.end; b = y.end;
  }
  return before.slice(a) === after.slice(b) ? changed : null;
}
