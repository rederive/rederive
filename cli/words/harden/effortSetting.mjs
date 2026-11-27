// The project's setting for how many agents harden a word (.rederive/config.json, "effort"), read over the defaults: what the
// project does not say is the default. A setting that is not whole numbers is refused (none), not guessed at.
const DEFAULT_EFFORT = { smallUpTo: 2, small: { builders: 2, adversaries: 1, readers: 1, askers: 0 }, full: { builders: 3, adversaries: 2, readers: 2, askers: 1 } };
export function effortSetting(e) {
  const m = { ...DEFAULT_EFFORT, ...(e ?? {}) }; const small = { ...DEFAULT_EFFORT.small, ...(m.small ?? {}) }; const full = { ...DEFAULT_EFFORT.full, ...(m.full ?? {}) };
  const nums = [m.smallUpTo, small.builders, small.adversaries, small.readers, small.askers, full.builders, full.adversaries, full.readers, full.askers];
  if (!nums.every(Number.isInteger)) return null;
  return { smallUpTo: m.smallUpTo, small: { builders: small.builders, adversaries: small.adversaries, readers: small.readers, askers: small.askers }, full: { builders: full.builders, adversaries: full.adversaries, readers: full.readers, askers: full.askers } };
}
