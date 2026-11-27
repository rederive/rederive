// Where a Dart import or export points: into a package, into the Dart core libraries, or at a file beside the one that names it.
export function dartImportTarget(uri) {
  const pm = uri.match(/^package:([^/]+)\/(.*)$/);
  if (pm) return { kind: 'package', pkg: pm[1], path: pm[2] };
  if (/^dart:/.test(uri)) return { kind: 'core', pkg: null, path: null };
  return { kind: 'relative', pkg: null, path: uri };
}
