// Why a value typed for a setting is refused, as one plain sentence naming the key and what it may be. none when it is allowed.
export function settingFault(key, kind, said) {
  if (kind === null) return `rdv config: there is no setting called ${key}. To see every setting: rdv config`;
  const n = Number(said);
  const ok = {
    choice: () => kind.choices.includes(said),
    onoff: () => ['on', 'off'].includes(said),
    whole: () => /^(0|-?[1-9][0-9]{0,6})$/.test(said) && n >= kind.min && n <= kind.max,
  };
  return ok[kind.holds]() ? null : `rdv config: ${key} may be ${kind.may}; "${said}" is not.`;
}
