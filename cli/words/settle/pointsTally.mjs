// Where the points raised by builders and adversaries stand: how many there are, how many the contract settled, how many
// were put to the person (and how many of those still wait for an answer), and how many nobody has answered.
export function pointsTally(points) {
  const open = points.filter((p) => p.by === null).length;
  const person = points.filter((p) => p.by === 'person').length;
  const waiting = points.filter((p) => p.by === 'person' && !p.decided).length;
  return { all: points.length, settled: points.length - open - person, person, waiting, open };
}
