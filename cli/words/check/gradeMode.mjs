// How rdv check reads the behaviour of a call when it grades JavaScript against an oracle: by ring, by interleaving, by trace, by result and arguments after, or by the value returned.
export function gradeMode(mode, observe) {
  if (mode === 'ring' || mode === 'par' || mode === 'trace') return mode;
  return observe === 'result+post' ? 'post' : 'value';
}
