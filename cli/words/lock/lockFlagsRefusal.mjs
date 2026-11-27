// Which options of rdv lock do not go together, given what was typed after each (none when the option was not given):
// --name records a word from a reference and --as names code already written here, so not both; and --rules is for code
// already written, so not with --name. none: they go together.
export function lockFlagsRefusal(name, as, rules) {
  if (name && as) return 'rdv lock: --name records a word from a reference, to be built elsewhere; --as names code that is already written here. Give one.';
  if (rules && name) return 'rdv lock: --rules is for code that is already written. For a word recorded from a reference with --name, the rules go to: rdv build <name> --rules <rules.txt> --into <file>';
  return null;
}
