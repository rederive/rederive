// What to write in a project's definitions for an enum found in its source, so that a SIG can name it: the body of a TYPE line,
// "Planet = enum[mercury, venus]". null when the same enum is already declared and nothing is to be written. An enum that
// cannot be named in a SIG, and one that is already declared as something else, is refused by throwing, saying what to do.
const NAME = /^[A-Z][A-Za-z0-9_]*$/, VALUE = /^[A-Za-z_][A-Za-z0-9_]*$/;
export function enumDeclaration(name, values, declared) {
  if (!NAME.test(name)) throw new Error(`the enum ${name} cannot be named in a SIG: the name of a type starts with a capital letter and holds letters, digits and underscores only. Write the SIG yourself (--sig), with enum[…] where it stands`);
  if (!values.length) throw new Error(`the enum ${name} has no values`);
  const odd = values.find((v) => !VALUE.test(v));
  if (odd !== undefined) throw new Error(`the enum ${name} has a value that cannot be written in a SIG (${odd}): a value's name is letters, digits and underscores, not beginning with a digit`);
  const text = `${name} = enum[${values.join(', ')}]`;
  if (declared === null) return text;
  if (declared === text) return null;
  throw new Error(`${name} is already declared as  ${declared}  and the source says  ${text}. Change the definition to match the source (every word that uses it stops until it is recorded again), or write the SIG yourself (--sig)`);
}
