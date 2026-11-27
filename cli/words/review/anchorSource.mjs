// The name the review uses for where a contract's answers were captured: the first word of its anchor.
export function anchorSource(anchor) {
  return (anchor ?? 'the original package').split(/\s+/)[0];
}
