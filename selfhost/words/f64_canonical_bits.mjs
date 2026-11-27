// f64_canonical_bits: a COMPOSITION of two words. Its contract (rules/f64CanonicalBits.sir) names them, and this is the calls.
import { f64fromBits } from '../../cli/sir/canon.mjs';
import { f64Bits } from './f64_bits.mjs';
export function f64CanonicalBits(raw) { return f64Bits(f64fromBits(raw)); }
