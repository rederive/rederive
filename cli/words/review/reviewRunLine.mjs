// The one line the review logs when it has posted to a pull request: what it did with the comment, how many line notes, how many Stops.
export function reviewRunLine(updated, notes, inline, stops) {
  return `sir-review: comment ${updated ? 'updated' : 'posted'}, ${notes ? inline : 0} line note(s), ${stops} stop(s)`;
}
