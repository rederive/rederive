// What the public registry adds to rdv guard's view of a package: a brand-new package is surfaced, an unknown one is noted and never blocks.
export function registrySignal(g, level) {
  const flags = [];
  let out = level;
  if (g !== null && g.ageDays !== null && g.ageDays < 30) { flags.push(`brand-new package (${Math.round(g.ageDays)}d old — typosquat window)`); out = level === 'green' ? 'yellow' : level; }
  if (g !== null && !g.known) flags.push('registry: unknown (private/offline — not blocking)');
  return { flags, level: out };
}
