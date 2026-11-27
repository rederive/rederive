// What the editor says in a contract about one of its language files that is not bound to it as it now reads.
export function familyFinding(file, status, bound) {
  if (status === 'ok') return null;
  const what = status === 'stale' ? `bound to an earlier primary (${bound}): review it against this primary and re-bind it` : status === 'unbound' ? 'not bound to this primary (no PRIMARY-SHA256)' : 'bound by the legacy print hash: re-bind it';
  return { code: 'W_FAMILY_' + status.toUpperCase(), message: `${file} is ${what}` };
}
