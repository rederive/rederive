// Why rdv build will not stage independent builds for a word because of where and what its code is: Go is not built yet, and
// a Dart word and a composition are built only where their code already stands. none: it may be staged.
export function buildWhereRefusal(f) {
  if (f.go) return `${f.name} is a Go function. Independent builds are not made for Go yet: it is held to its recorded answers, and that is all.`;
  if (f.dart && !f.keep) return `${f.name} is a Dart function, and a Dart word is built where its code already stands: write it, lock it (rdv lock <file.dart> <function> --sig …), then build.`;
  if (f.deps.length && !f.keep) return `${f.name} is composed from other words (DEPENDS-ON ${f.deps.join(', ')}). A composition is built where its code already stands, so that what it is handed is the project's own words: write it first, lock it, then build.`;
  return null;
}
