// What a language variant scored on the canonical oracle, counting its envelope extension when it has one: full needs every answer of both.
export function canonicalTally(g, x) {
  const names = [...g.missNames, ...(x ? x.missNames.map((n) => `${n} (js extension)`) : [])];
  return {
    pass: g.heldoutPass, total: g.heldoutRan, full: g.exact && (!x || x.exact), miss: names.slice(0, 8), narrowed: g.frozenNarrowed + g.heldoutNarrowed,
    ext: x ? { pass: x.heldoutPass + x.frozenPass, ran: x.heldoutRan + x.frozenRan, exact: x.exact } : null,
  };
}
