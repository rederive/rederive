// The lines of a pnpm lockfile that stand under its packages section and under its importers section.
export function pnpmSections(text) {
  const packages = [], importers = [];
  let section = '';
  for (const line of text.split('\n')) {
    if (/^[a-zA-Z]/.test(line)) section = line.split(':')[0];
    else if (section === 'packages') packages.push(line);
    else if (section === 'importers') importers.push(line);
  }
  return { packages, importers };
}
