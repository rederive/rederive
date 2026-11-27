// What rdv lock --rules says once a word's rules are written: how many, what became of the build it had, and whether its
// answers were recorded again under a new signature.
export function rulesWrittenText(f) {
  const build = !f.built ? '' : f.change === 'unchanged' ? '. Nothing in it has changed, so its build and its adversarial passes stand'
    : f.change === 'earned' ? '. Every earlier rule stands word for word and the new ones are marked EARNED, so its build and its adversarial passes still stand' : '. The earlier build was graded against the old rules and no longer stands';
  const again = f.retyped === null ? '' : ` Its ${f.retyped.fit} answers were recorded again under the new SIG${f.retyped.fit < f.retyped.of ? ` (${f.retyped.of - f.retyped.fit} input(s) do not fit its types and are set aside)` : ''}.`;
  return `${f.count} rule(s) written for ${f.name}${build}.${again}`;
}
