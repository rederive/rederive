// Why a function cannot be locked when more of its inputs had to be set aside than could be recorded. None otherwise.
export function asideRefusal(name, aside, recorded, total, why) {
  if (aside <= recorded) return null;
  return `Cannot lock ${name}: ${aside} of ${total} inputs could not be recorded. ${why}.`;
}
