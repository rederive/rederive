// Why a word's recorded inputs cannot be recorded again under a new signature: a signature most of the recorded calls do not
// fit is the wrong signature, or the wrong calls. none: they fit well enough.
export function sigRefitRefusal(f) {
  const tail = ' Either the signature is not what this word takes, or its recorded inputs are not what it is given: put right whichever is wrong. Nothing was recorded.';
  if (f.ext > f.shared) return `Under that SIG only ${f.shared} of ${f.total} recorded inputs fit its types (${f.outsideWhy ?? 'they are outside the declared types'}).${tail}`;
  const fit = f.shared + f.ext;
  if (fit < 5 || f.aside > fit) return `Under that SIG only ${fit} of ${f.total} recorded inputs fit its types (${f.asideWhy ?? 'too few inputs'}).${tail}`;
  return null;
}
