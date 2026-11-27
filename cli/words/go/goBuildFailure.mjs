// What is said when a Go file with a held function does not build: the first line the compiler wrote that is about the code.
export function goBuildFailure(source, output) {
  const first = output.trim().split('\n').filter((l) => !/^#/.test(l))[0];
  return `${source} does not build: ${first ?? 'go build failed'}`;
}
