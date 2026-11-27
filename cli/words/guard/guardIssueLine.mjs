// The line rdv guard writes for one package in a GitHub or Azure DevOps log; none when that reporter says nothing about it.
export function guardIssueLine(reporter, level, name, version, flags) {
  const what = `${name}@${version} — ${flags.join('; ')}`;
  if (reporter === 'github') return `::${level === 'red' ? 'error' : level === 'yellow' ? 'warning' : 'notice'} title=dep-guard::${what}`;
  if (level === 'green') return null;
  return `##vso[task.logissue type=${level === 'red' ? 'error' : 'warning'}]dep-guard: ${what}`;
}
