// The steps rdv questions takes: show its usage or say the name is not held, print the points as JSON, or list them and, while any is open, say how to answer and end in failure.
export function questionsPlan(f) {
  if (!f.held) return [f.named === null ? 'refuseUsage' : 'refuseNotHeld'];
  if (f.json) return ['printJson'];
  const open = f.open > 0;
  return ['sayPoints', 'sayEach', ...(open ? ['sayHowToAnswer', 'exitOpen'] : ['exitOk'])];
}
