// What the editor underlines on a contract's ORACLE line when its test file is not in order: the code, how serious, and the words.
export function oracleFinding(o) {
  const said = new Map([
    ['no-path', ['E_ORACLE_PATH', 'ORACLE names no file: write `ORACLE value -> oracles/<unit>.json CANONICAL-SHA256 <hex>`']],
    ['missing', ['W_NO_ORACLE', `${o.rel} does not exist`]],
    ['unparseable', ['E_ORACLE_JSON', `${o.rel} is not valid JSON: ${o.error}`]],
    ['legacy-encoding', ['W_ORACLE_LEGACY', `${o.rel} is untyped (not ${o.encoding}): run sir-factory encode-oracle`]],
    ['unhashable', ['E_ORACLE_FILE_SHA', `${o.rel}: the vectors cannot be hashed (${o.hashError})`]],
    ['file-sha', ['E_ORACLE_FILE_SHA', `${o.rel}: the file says ${o.fileSha}, its vectors hash ${o.vectors} — the oracle was edited after it was frozen`]],
    ['undeclared', ['W_ORACLE_UNDECLARED', `the ORACLE line declares no CANONICAL-SHA256 (the vectors hash ${o.vectors})`]],
    ['declared-sha', ['E_ORACLE_DECLARED_SHA', `the primary declares ${o.declared}, the vectors hash ${o.vectors} — the primary and the oracle disagree`]],
  ]).get(o.status);
  if (!said) return null;
  return { code: said[0], severity: said[0].startsWith('E_') ? 1 : 2, message: said[1] };
}
