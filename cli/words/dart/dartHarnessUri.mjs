// How a harness imports a Dart file of the project: by its package name when the file is under lib, else by a path.
export function dartHarnessUri(packageName, rel, path) {
  return rel.startsWith('lib/') ? `package:${packageName}/${rel.slice(4)}` : path;
}
