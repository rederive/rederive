// What rdv check reports for one variant: its held-out score, whether its hashes match, and how many answers it was judged on.
export function heldOutSegs(h) {
  const score = `${h.pass}/${h.total}`;
  return [
    { tone: 'plain', text: 'held-out ' },
    h.good ? { tone: 'good', text: score } : { tone: 'bad', text: score + (h.miss.length ? ` miss=[${h.miss.join(',')}]` : '') },
    { tone: 'plain', text: '   hashes ' },
    h.hashes ? { tone: 'good', text: 'match' } : { tone: 'bad', text: `MISMATCH (src:${h.src} oracle:${h.oracle} sir:${h.sir} spec:${h.spec})` },
    { tone: 'plain', text: '   ' },
    { tone: 'dim', text: `(${h.frozen} frozen / ${h.total} held-out, ${h.kind})` },
  ];
}
