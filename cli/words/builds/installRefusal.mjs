// Why a verified build is not put in place: the file it would go to already exists with different contents and nobody said
// to replace it. none: it may be installed.
export function installRefusal(f) {
  return f.exists && !f.same && !f.replace ? `${f.into} already exists and is different. To put the verified build in its place: rdv build ${f.name} --grade --replace` : null;
}
