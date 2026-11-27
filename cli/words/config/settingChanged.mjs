// The line rdv config prints for one setting it wrote: what it was in force as before, and what it is now.
export function settingChanged(key, was, now) {
  return was === now ? `  ${key}: ${now} (as it was)` : `  ${key}: ${was} -> ${now}`;
}
