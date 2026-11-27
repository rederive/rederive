// Whether a package that runs code at install is established enough for that to be a build step, and why.
export function hookEstablished(allowlisted, contributors, min) {
  if (allowlisted) return { yes: true, why: 'allowlisted native dep' };
  if (contributors !== null && contributors >= min) return { yes: true, why: `${contributors}+ contributors` };
  return { yes: false, why: contributors !== null ? `only ${contributors} contributor(s)` : 'contributors unknown (private/offline)' };
}
