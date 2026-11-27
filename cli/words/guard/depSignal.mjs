// What rdv guard holds against one added or bumped package from the lockfile alone: its install hook, and being a new direct choice nobody vouches for.
export function depSignal(hook, established, why, added, direct, verified) {
  const flags = [];
  let level = 'green';
  if (hook) {
    if (established) flags.push(`install hook — established (${why}), treated as a build step`);
    else { flags.push(`install hook on non-established package (${why}) — worm vector; allowlist it if it's a known-safe native dep`); level = 'red'; }
  }
  if (added && direct && !verified && level !== 'red') { flags.push('new unverified dependency'); level = 'yellow'; }
  return { flags, level };
}
