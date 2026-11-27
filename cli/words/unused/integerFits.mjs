// Whether a whole number, written in decimal digits, fits the integer type named: i64 is signed 64-bit, u64 unsigned 64-bit.
export function integerFits(kind, digits) {
  const b = BigInt(digits);
  const lo = kind === 'i64' ? -(2n ** 63n) : 0n, hi = kind === 'i64' ? 2n ** 63n - 1n : 2n ** 64n - 1n;
  return !(b < lo || b > hi);
}
