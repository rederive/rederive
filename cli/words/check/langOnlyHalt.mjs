// Why rdv check --lang cannot go ahead: the bundle does not carry a language that was asked for. None when it can.
export function langOnlyHalt(only, carried) {
  const absent = only.filter((l) => !carried.includes(l));
  if (carried.length && !absent.length) return null;
  return `--lang ${only.join(',')}: ${carried.length ? `this bundle carries no lang:${absent.join(', lang:')} (it carries ${carried.map((l) => 'lang:' + l).join(', ')})` : 'this bundle has no per-language variants'}`;
}
