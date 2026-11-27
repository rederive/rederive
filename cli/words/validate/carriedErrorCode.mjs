// The error code for a language's carried data by its standing, or none when the data is attested.
export function carriedErrorCode(status) {
  if (status === 'attested') return null;
  return 'E_CARRIED_' + status.toUpperCase().replace(/-/g, '_');
}
