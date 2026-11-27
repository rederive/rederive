// The names a top-level piece declares, or null for a piece that is no declaration (it only runs).
export function declaredNames(inner, outer) {
  if (inner.kind === 'FunctionDeclaration' || inner.kind === 'ClassDeclaration') return inner.ownName === null ? [] : [inner.ownName];
  if (inner.kind === 'VariableDeclaration') return inner.bound;
  return outer.kind === 'ImportDeclaration' ? outer.locals : null;
}
