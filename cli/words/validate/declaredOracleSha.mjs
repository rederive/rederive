// The hash a contract's ORACLE line declares for its recorded answers, or none when it declares none.
export function declaredOracleSha(oracle) {
  return (oracle ?? '').match(/CANONICAL-SHA256\s+([0-9a-f]{64})/)?.[1] ?? null;
}
