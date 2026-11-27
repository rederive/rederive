// Whether a project's mode is one in which rederive builds with the session (vibe or full), and not only watches.
export function buildsMode(mode) {
  return mode === 'vibe' || mode === 'full';
}
