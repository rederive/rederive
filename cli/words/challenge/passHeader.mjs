// The first line of a graded adversarial pass: which pass, on which word, how many adversaries wrote something, how many
// distinct attack inputs were run and on how many builds, and how many inputs were not run because they are not values of
// the signature's types.
export function passHeader(f) {
  return `Adversarial pass ${f.pass} on ${f.name}: ${f.adversaries} adversar${f.adversaries === 1 ? 'y' : 'ies'}, ${f.ran} distinct attack inputs, run on ${f.builds} builds.${f.outside ? ` ${f.outside} more were not values of the signature's types, which the contract does not cover, and were not run.` : ''}`;
}
