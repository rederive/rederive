// rdv guard's verdict on a whole change of lockfile: the worst verdict on any one package.
export function guardOverall(levels) {
  if (levels.includes('red')) return 'red';
  return levels.includes('yellow') ? 'yellow' : 'green';
}
