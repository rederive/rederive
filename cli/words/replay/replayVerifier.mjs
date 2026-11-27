// Which held-out verifier rdv replay asks, if any. One named on the command line is asked. Otherwise the one that was set up
// is asked, unless a seed was given or --local says to judge on this machine. none: the audit runs on this machine.
export function replayVerifier(named, local, seedGiven, setUp) {
  return named ?? (!local && !seedGiven ? setUp : null);
}
