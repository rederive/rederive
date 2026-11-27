// Why rdv lock will not hold a function on fewer than five recorded answers: a lock needs enough answers to notice a change,
// unless the function can be given only a few inputs and every one of them is recorded. none: there are enough.
export function lockFewRefusal(f) {
  if (f.recorded >= 5) return null;
  if (f.all === null) return `Cannot lock ${f.name}: only ${f.recorded} input(s) could be recorded (${f.asideWhy ?? 'too few inputs'}). A lock needs enough answers to notice a change.`;
  if (!f.missing.length) return null;
  return `Cannot lock ${f.name}: it can be given only ${f.all} different input(s), and ${f.missing.length} of them ${f.missing.length === 1 ? 'is' : 'are'} not recorded: ${f.missing.slice(0, 8).join('  ')}${f.missing.length > 8 ? '  …' : ''}. Record every one of them and it is held completely.`;
}
