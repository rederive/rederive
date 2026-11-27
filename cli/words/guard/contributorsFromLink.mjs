// How many contributors GitHub says a repository has, read from the Link header of a one-per-page listing; none when the header does not say.
export function contributorsFromLink(link) {
  const last = link ? link.match(/[?&]page=(\d+)>;\s*rel="last"/) : null;
  return last ? parseInt(last[1], 10) : null;
}
