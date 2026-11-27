// What rdv itself adds to a contract's ENVELOPE: that the clock was frozen when the answers were recorded, and that dates
// cross the boundary as instants in UTC. none when the function reads no clock and takes or gives no date.
export function toolEnvelope(clock, seams) {
  if (!clock && !seams.length) return null;
  return [clock ? `with the clock frozen at ${clock} (it reads the current time; its answers at any other time are not recorded)` : null,
    seams.length ? `with every date (${seams.join(', ')}) crossing the boundary as an ISO-8601 instant, in the UTC time zone (its answers in any other zone are not recorded)` : null].filter((x) => x !== null).join('; ') + '.';
}
