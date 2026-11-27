// rdv guard's report for a person: the verdict, each package worth naming with its reasons, the rest rolled up, and what a build check will show.
export function guardHumanLines(g) {
  const dot = { green: 'good', yellow: 'warn', red: 'bad' };
  const check = { green: ['success', 'pass'], yellow: ['neutral', 'warning'], red: ['failure', 'error + exit 1'] };
  const lines = [[{ tone: 'plain', text: '\n  ' }, { tone: dot[g.overall], text: '●' }, { tone: 'plain', text: ' ' }, { tone: 'bold', text: 'dep-guard: ' + g.overall.toUpperCase() }, { tone: 'plain', text: '   ' }, { tone: 'dim', text: `(${g.added} added, ${g.bumped} bumped)` }, { tone: 'plain', text: '\n' }]];
  let rolled = 0;
  for (const r of g.results) {
    if (!r.direct && r.level !== 'red') { rolled++; continue; }
    const line = [{ tone: 'plain', text: '  ' }, { tone: dot[r.level], text: '●' }, { tone: 'plain', text: ` ${r.name}@${r.version}` }];
    if (r.from) line.push({ tone: 'dim', text: ' (from ' + r.from + ')' });
    if (!r.direct) line.push({ tone: 'dim', text: ' [transitive]' });
    lines.push(line);
    for (const f of r.flags) lines.push([{ tone: 'plain', text: '      ' }, { tone: 'dim', text: '· ' + f }]);
  }
  if (rolled) lines.push([{ tone: 'plain', text: '\n  ' }, { tone: 'dim', text: `+ ${rolled} transitive dep(s) added, none tripped a hard signal (rolled up).` }]);
  lines.push([{ tone: 'plain', text: '\n  ' }, { tone: 'dim', text: `GitHub check: ${check[g.overall][0]}  ·  ADO: ${check[g.overall][1]}` }, { tone: 'plain', text: '\n' }]);
  return lines;
}
