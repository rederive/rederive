// Why one builder's work for a port cannot be graded: it wrote nothing, it does not build, or it fails the type check; none when it can be graded.
export function portBuildFault(b) {
  if (!b.wrote) return { missing: true, broken: null };
  if (b.prepareError !== null) return { missing: false, broken: b.prepareError.split('\n')[0] };
  if (b.typeChecked && !b.typeOk) return { missing: false, broken: b.typeReport };
  return null;
}
