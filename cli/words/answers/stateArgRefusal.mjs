// Why a function cannot be locked for the arguments it changes in place: a lock can watch one argument, and this one
// changes more. none when it changes one or none.
export function stateArgRefusal(names) {
  return names.length > 1 ? `it changes more than one of its arguments in place (${names.join(', ')}). A lock can watch one. Have it return what it builds instead.` : null;
}
