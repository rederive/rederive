// What is done with the calls still waiting when a harness process stops before answering them all.
export function harnessStopOutcome(failed, timedOut, restarts, most) {
  if (failed && !timedOut) return 'not-started';
  return restarts > most ? 'give-up' : 'go-on';
}
