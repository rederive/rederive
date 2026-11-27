// What rdv port --grade prints after a round, as an ordered list of steps: the verdict, then how to use the port or where the builds differ, then what the builders asked.
export function portGradeReport(verified, asked) {
  return ['sayVerdict', ...(verified ? ['sayUse'] : ['sayDiffers', 'sayTighten']), ...(asked > 0 ? ['sayAsked'] : []), 'exitByVerdict'];
}
