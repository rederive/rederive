// The digest of its vectors that a contract's ORACLE line declares; none when it declares none.
export function oracleDeclared(args) {
  const m = args.match(/CANONICAL-SHA256\s+([0-9a-f]{64})/);
  return m ? m[1] : null;
}
