// rdv guard's verdict on one added or bumped package: green, yellow or red, and the reasons in the order they are shown.
import { hookEstablished } from './hookEstablished.mjs';
import { depSignal } from './depSignal.mjs';
import { registrySignal } from './registrySignal.mjs';
export function guardVerdict(d, g) {
  const verified = d.name.startsWith('@rederive/');
  const est = hookEstablished(d.allowlisted, d.contributors, d.min);
  const dep = depSignal(d.hook, est.yes, est.why, d.added, d.direct, verified);
  const reg = registrySignal(g, dep.level);
  return { level: reg.level, flags: [...(verified ? ['rederive-verified'] : []), ...dep.flags, ...reg.flags] };
}
