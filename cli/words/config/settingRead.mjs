// A setting's value as a settings file holds it, written the way it is typed on the command line (on, off, 3, vibe). none when
// the file's value is not the kind of value the setting holds.
export function settingRead(kind, raw) {
  const read = {
    onoff: () => (typeof raw === 'boolean' ? (raw ? 'on' : 'off') : null),
    whole: () => (Number.isInteger(raw) ? String(raw) : null),
    choice: () => (typeof raw === 'string' ? raw : null),
  };
  return read[kind.holds]();
}
