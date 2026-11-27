// What rdv locks does first: refuse a --require it does not know, or go on to grade what is held.
export function locksStart(need, allowed) {
  if (need !== null && !allowed.includes(need)) return ['refuseRequire'];
  return ['grade'];
}
