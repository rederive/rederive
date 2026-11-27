// What is wrong with the arguments of rdv review, as the line it prints before it stops. None when they are in order.
export function reviewFault(base, format, failOn) {
  if (!base || base.startsWith('-')) return 'rdv review: --base <ref> is required, e.g. rdv review --base origin/main';
  if (!['markdown', 'summary', 'github', 'json'].includes(format) || !['stop', 'never'].includes(failOn)) return 'rdv review: --format markdown|summary|github|json, --fail-on stop|never';
  return null;
}
