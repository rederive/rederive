// What the editor shows when the cursor rests on the hash of a contract's ORACLE line: what the hash is, and whether the test file hashes to it.
export function oracleHoverText(o) {
  const head = '**Oracle hash** — SHA-256 of the canonical string of the frozen and held-out vectors (§10x)\n\n';
  if (o === null) return `${head}✗ no oracle`;
  if (o.status === 'ok') return `${head}✓ \`${o.rel}\` hashes to this: ${o.frozen} frozen + ${o.heldout} held-out`;
  return `${head}✗ ${o.status}${o.vectors ? `: the vectors hash \`${o.vectors}\`` : ''}`;
}
