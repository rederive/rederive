// The packages a pnpm lockfile installs, from the keys of its packages and importers sections and the project's build grants.
export function pnpmDeps(packageKeys, importerKeys, onlyBuilt) {
  const byName = new Map();
  for (const k of packageKeys) {
    const at = k.lastIndexOf('@');
    if (at > 0 && !byName.has(k.slice(0, at))) byName.set(k.slice(0, at), { name: k.slice(0, at), version: k.slice(at + 1), direct: false, hasInstallScript: false });
  }
  const groups = ['dependencies', 'devDependencies', 'optionalDependencies', 'peerDependencies'];
  for (const name of new Set(importerKeys.filter((n) => !groups.includes(n)))) {
    if (byName.has(name)) byName.get(name).direct = true;
    else byName.set(name, { name, version: '', direct: true, hasInstallScript: false });
  }
  for (const name of onlyBuilt) if (byName.has(name)) byName.get(name).hasInstallScript = true;
  return [...byName.values()];
}
