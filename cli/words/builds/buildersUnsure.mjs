// What a graded build says of the points its builders were unsure about: how many, the first twelve, and where the rest are.
// Nothing when there are none.
export function buildersUnsure(name, asked, dir) {
  if (!asked.length) return [];
  const lines = [`\nThe builders were unsure about ${asked.length} point(s). They are yours to answer, from the contract (rdv questions ${name}):`, ...asked.slice(0, 12).map((q) => `    builder ${q.i}: ${q.text}`)];
  return asked.length > 12 ? [...lines, `    …and ${asked.length - 12} more (in ${dir}/room-*/questions.txt)`] : lines;
}
