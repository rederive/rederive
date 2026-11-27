// What is noted of a function outside the dictionary when the shape of the code is watched: a misfit by its reason, a small
// deciding function nobody holds, or nothing.
export function shapeWatch(kind, why, list, decisions, calculations) {
  if (kind === 'misfit') return { tag: why, weight: decisions + (why === 'much' ? 0 : 100) };
  return kind === 'leaf' && !list && (decisions >= 2 || calculations >= 2) ? { tag: 'unheld', weight: decisions + calculations } : null;
}
