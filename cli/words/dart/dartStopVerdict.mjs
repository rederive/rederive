// What to say when a Dart harness stopped: a program that does not build is refused for good, any other stop is reported as it is.
export function dartStopVerdict(why, what) {
  if (/\(exit 254\)|Error: |Can't |isn't defined|Try correcting/.test(why)) return { refuse: true, message: `${what}, or the harness written for it, does not build: ${why.replace(/^the process stopped \(exit \d+\): /, '').slice(0, 500)}` };
  return { refuse: false, message: why.slice(0, 300) };
}
