// The GitHub owner and repository a package's repository address names; none when it names none.
export function repoOf(url) {
  const m = url ? url.match(/github\.com[/:]([^/]+)\/([^/.#]+)/i) : null;
  return m ? { owner: m[1], repo: m[2] } : null;
}
