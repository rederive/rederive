// Why a word's code cannot be moved as asked, said before anything is touched; none when it can.
export function moveRefusal(m) {
  const rows = [
    [!m.held, `nothing called ${m.name} is held here.`],
    [m.others > 0, `${m.name} is held in ${m.from}, which holds ${m.others} other held function(s). rdv move moves a word that has its file to itself; this one stays where it stands.`],
    [!m.inside, `${m.to} is not a path inside this project.`],
    [!m.sameKind, `${m.name} is ${m.from}, and ${m.to} is another kind of file. A move changes the address and nothing else.`],
    [m.twice, `${m.name}, or ${m.to}, is named more than once in this request.`],
    [m.taken, `${m.to} is already there. Nothing is written over.`],
  ];
  const hit = rows.find((r) => r[0]);
  return hit ? hit[1] : null;
}
