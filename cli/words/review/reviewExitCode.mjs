// The exit code of the review in a pull request's checks: it fails the check only when there is a Stop and it was asked to fail on Stops.
export function reviewExitCode(stops, failOn) {
  return stops && failOn === 'stop' ? 1 : 0;
}
