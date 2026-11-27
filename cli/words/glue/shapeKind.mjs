// Which of the shapes a function outside the dictionary has: a list of steps or a composition, a misfit, an edge that touches the outside, or a leaf.
export function shapeKind(list, misfit, outside, calls) {
  if (list) return 'composite';
  if (misfit) return 'misfit';
  return outside ? 'edge' : calls ? 'composite' : 'leaf';
}
