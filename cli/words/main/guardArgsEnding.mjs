// How rdv guard ends before it starts when it was not given two lockfiles: its usage line, and exit code 2.
export function guardArgsEnding(base, head) {
  if (!base || !head || base.startsWith('--')) return { lines: [{ to: 'out', kind: 'text', text: 'usage: rdv guard <base-lock> <head-lock> [--reporter human|github|ado|json]' }], code: 2 };
  return null;
}
