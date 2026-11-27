// Where a Go package sits: the path it is imported by, and the name of the folder its harness is kept in.
export function goPackagePlace(modulePath, rel) {
  return { importPath: rel ? `${modulePath}/${rel}` : modulePath, folder: (rel || 'root').replace(/[^A-Za-z0-9]+/g, '_') };
}
