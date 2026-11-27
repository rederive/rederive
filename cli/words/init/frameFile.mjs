// One hook or seal file of rdv init's frame: the profile's own when it ships one, else the generic frame's, and the note saying which.
export function frameFile(profileBody, generic) {
  return profileBody === null ? { content: generic, label: 'generic frame', fromProfile: false } : { content: profileBody, label: 'profile hook', fromProfile: true };
}
