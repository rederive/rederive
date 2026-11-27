// What is done next with one input while its answers are being recorded, given what is known of it so far: set it aside (and
// why), refuse the whole function (and why), run it (a first time, again on a second clock, again with the clock frozen),
// or record it. It is asked again after each run with what that run showed.
export function captureInputNext(f) {
  if (f.unreadable !== null) return { step: 'aside', why: `input not readable: ${f.unreadable}`, clock: false };
  if (f.count !== null) return { step: 'aside', why: f.count, clock: false };
  if (!f.ran) return { step: 'runFirst', why: null, clock: false };
  if (f.stops) return { step: 'refuse', why: f.threw, clock: false };
  if (f.notHanded) return { step: 'aside', why: f.threw, clock: false };
  const second = { step: 'runSecond', why: null, clock: false };
  const isAsync = { step: 'refuse', why: 'it is async (returns a promise). Locks cover plain functions for now.', clock: false };
  const frozen = { null: { step: 'runFrozen', why: null, clock: false }, true: { step: 'record', why: null, clock: true },
    false: { step: 'refuse', why: 'it gave two different answers for the same input even with the clock frozen. It uses randomness or outside state, so there is nothing stable to lock.', clock: false } };
  const steady = { null: second, true: { step: 'record', why: null, clock: false }, false: frozen[String(f.frozen)] };
  return { true: { null: second, true: isAsync, false: isAsync }, false: steady }[String(f.async)][String(f.same)];
}
