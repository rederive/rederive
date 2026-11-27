// How a command ends before it starts when its arguments are at fault: the fault on the error output, and exit code 2.
export function faultEnding(fault) {
  if (fault === null) return null;
  return { lines: [{ to: 'err', kind: 'text', text: fault }], code: 2 };
}
