// Why a harness process stopped in the middle of its calls, in words: it ran out of time, could not run, was killed, or exited.
export function harnessStopReason(s) {
  if (s.failed) return s.timedOut ? `it did not answer within ${s.seconds} seconds` : s.message;
  if (s.signal) return `the process was killed (${s.signal})`;
  return `the process stopped (exit ${s.status}): ${s.lastLine}`;
}
