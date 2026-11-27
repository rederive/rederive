// The version a package.json text gives for sir-factory: none when the text is not sir-factory's own package file.
export function factoryVersion(packageJson) {
  let pkg; try { pkg = JSON.parse(packageJson); } catch { return null; }
  if (pkg?.name !== 'sir-factory') return null;
  return pkg.version || 'unknown';
}
