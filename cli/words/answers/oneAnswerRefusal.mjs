// Why rdv lock will not hold a function whose every recorded answer is the same: such a lock could notice nothing. With fewer
// than five recorded answers it is not refused here. none: the answers differ.
export function oneAnswerRefusal(recorded, distinct, failed, answer) {
  if (recorded < 5 || distinct !== 1) return null;
  return failed !== null ? `every input made it fail ("${failed}"), so there is nothing to compare. The inputs are probably the wrong shape for it.`
    : `it gave the same answer for every input (${answer}), so the lock could not notice a change. Add inputs that make it answer differently.`;
}
