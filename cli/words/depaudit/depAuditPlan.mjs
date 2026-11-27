// What rdv audit does for a project: refuse when there is nothing to read, else where the installed packages are read from and how the result is shown.
export function depAuditPlan(f) {
  if (!f.hasPackageJson) return { refusal: `rdv audit: no package.json in ${f.dir}`, steps: [], source: '' };
  const show = f.asJson ? 'json' : 'report';
  if (f.lockEntries > 0) return { refusal: null, steps: ['useLock', 'inspect', show], source: 'package-lock.json' };
  if (!f.hasNodeModules) return { refusal: 'rdv audit: no package-lock.json and no node_modules — run npm install (or npm i --package-lock-only) first', steps: [], source: '' };
  return { refusal: null, steps: ['walk', 'inspect', show], source: 'node_modules walk (no lockfile — runtime/dev split unavailable)' };
}
