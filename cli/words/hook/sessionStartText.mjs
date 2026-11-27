// What a session is told when it starts: the standing instructions for the project's mode, the note about its languages, how
// to run rdv here when the one on PATH will not do, and the project dictionary. Empty parts are left out. none: nothing to say.
export function sessionStartText(standing, language, how, dictionary) {
  const parts = [standing, language, how, dictionary || (standing ? 'Project dictionary: empty. Nothing is locked yet.' : '')].filter((p) => p !== '');
  return parts.length ? parts.join('\n\n') : null;
}
