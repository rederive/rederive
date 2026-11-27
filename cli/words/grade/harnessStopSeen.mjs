// What is read off a harness process that stopped before answering every call: whether it failed to run, timed out, what the system said, and the last line it wrote to its error stream.
export function harnessStopSeen(r, timeout) {
  return { failed: Boolean(r.error), timedOut: r.error?.code === 'ETIMEDOUT', message: r.error ? String(r.error.message ?? r.error) : '', seconds: Math.round(timeout / 1000), signal: r.signal ?? null, status: r.status ?? null, lastLine: String(r.stderr ?? '').trim().split('\n').pop() ?? '' };
}
