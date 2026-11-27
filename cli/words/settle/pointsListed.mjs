// Which of a word's points rdv questions lists: every point when all are asked for, else the open ones followed by those put to the person and not yet decided.
export function pointsListed(points, all) {
  if (all) return points;
  return [...points.filter((p) => !p.by), ...points.filter((p) => p.by === 'person' && !p.decided)];
}
