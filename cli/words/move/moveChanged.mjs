// What a move would change of one held function besides its address. A move that changes any of these is refused; an empty list
// means the function is held exactly as it was.
export function moveChanged(f) {
  const rows = [
    [!f.rules, 'its rules would change'],
    [!f.contract, 'its contract would change in more than its address'],
    [!f.signature, 'its signature or its types would change'],
    [!f.answers, 'its recorded answers would change'],
    [!f.code, 'its code would change in more than the address of an import'],
    [f.gave && !f.gives, 'it would no longer give its recorded answers'],
    [f.standingWas !== f.standingIs, `it stands as ${f.standingWas} and would stand as ${f.standingIs}`],
    [!f.accepted, 'the record of who declared it working would change'],
  ];
  return rows.filter((r) => r[0]).map((r) => `${f.name}: ${r[1]}.`);
}
