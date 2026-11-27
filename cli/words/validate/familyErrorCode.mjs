// The error code for one problem a family of SIR files reports about a language file's binding to its primary.
export function familyErrorCode(err) {
  if (/STALE/.test(err)) return 'E_STALE_BINDING';
  if (/registry/.test(err)) return 'E_LANG_REGISTRY';
  if (/no PRIMARY-SHA256/.test(err)) return 'E_UNBOUND';
  return 'E_FAMILY';
}
