// What a change of lockfile adds and bumps: the packages only the new one has, and those whose version differs.
export function lockDiff(base, head) {
  const was = new Map(base.map((d) => [d.name, d]));
  const added = [], bumped = [];
  for (const h of head) {
    const b = was.get(h.name);
    if (!b) added.push(h);
    else if (b.version !== h.version) bumped.push({ ...h, from: b.version });
  }
  return { added, bumped };
}
