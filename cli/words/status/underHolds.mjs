// Whether a held function's source file is the path named by --under, or lies inside that folder.
export function underHolds(source, under) {
  return source === under || source.startsWith(under + '/');
}
