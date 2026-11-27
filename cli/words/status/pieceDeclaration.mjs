// Which statement a top-level piece is read as when its names are asked for: an export that holds a declaration is that declaration.
export function pieceDeclaration(st, held) {
  return (st.kind === 'ExportNamedDeclaration' || st.kind === 'ExportDefaultDeclaration') && held ? held : st;
}
