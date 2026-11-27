// Why the rules file or the inputs file of a word cannot be moved as asked, said before anything is touched; none when it can, and
// none when no move of it was asked.
export function besideRefusal(b) {
  if (b.to === null) return null;
  const rows = [
    [b.from === null, `${b.name} has no ${b.what} file that rdv can find, so there is none to move.`],
    [!b.inside, `${b.to} is not a path inside this project.`],
    [b.twice, `${b.to} is named more than once in this request.`],
    [b.taken, `${b.to} is already there. Nothing is written over.`],
  ];
  const hit = rows.find((r) => r[0]);
  return hit ? hit[1] : null;
}
