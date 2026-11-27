// Why a function fits none of the three shapes (it decides, it composes, it touches the outside), or null when it fits one.
export function shapeMisfit(top, decisions, max, outside, calls) {
  if (decisions <= 1) return decisions > max ? 'much' : null;
  if (top) return 'top';
  if (decisions > max) return 'much';
  if (outside) return 'outside';
  return calls >= 2 ? 'mixed' : null;
}
