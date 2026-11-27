// What is wrong with a mode given to rdv setup, as the line it prints before it stops. None when the mode is one it knows.
export function modeFault(flag, value, modes) {
  if (!value || !modes.includes(value)) return `rdv setup ${flag}: one of ${modes.join(', ')}`;
  return null;
}
