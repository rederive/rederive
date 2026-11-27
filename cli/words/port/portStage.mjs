// The steps that stage a port's builders: refuse a signature the language cannot carry or too few held-back answers, else write the language file (or only move its binding when someone has worked on it), validate, and stage the room.
export function portStage(nativeError, heldBack, langFile) {
  if (nativeError !== null) return ['refuseNative'];
  if (heldBack < 5) return ['refuseFewHeldBack'];
  const ours = langFile === null || /^NOTE written by rdv port/m.test(langFile);
  return [ours ? 'writeLangFile' : 'rebindLangFile', 'validate', 'stageRoom', 'writeCard', 'writePlan', 'sayStaged'];
}
