// The packages an npm lockfile installs, one per name: the top-level copy when there is one, the first met otherwise.
export function npmLockDeps(entries, direct) {
  const byName = new Map();
  for (const e of entries) {
    const i = e.key.lastIndexOf('node_modules/');
    if (i === -1) continue;
    const name = e.key.slice(i + 13);
    if (!name) continue;
    if (!byName.has(name) || e.key === 'node_modules/' + name) byName.set(name, { name, version: e.version, hasInstallScript: e.hook, direct: direct.includes(name) });
  }
  return [...byName.values()];
}
