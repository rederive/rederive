// What rdv check tells the person to do about a bundle it halted on: install a toolchain or upgrade rdv, and which languages can be checked meanwhile.
export function haltAdvice(toolchains, languages, missing, carried, dirShown) {
  const installOnly = toolchains.length > 0 && !languages.length && !missing.length;
  const ready = installOnly ? carried.filter((l) => !toolchains.includes(l)) : [];
  return {
    advice: installOnly ? 'Install it to verify' : 'Upgrade rdv to verify',
    orCheck: ready.length ? `\n  Or check only the languages you have: rdv check ${dirShown} --lang ${ready.join(',')}` : null,
  };
}
