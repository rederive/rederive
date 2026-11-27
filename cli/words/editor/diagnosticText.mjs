// The words the editor shows for a validator finding: what is wrong and what to write instead, by the finding's code.
const EXPLAIN = {
  E_COMMENT: (m) => `${m || 'a `#` comment'} — v0.5 has no comments: prose lives in DESCRIPTION / NOTE / RATIONALE`,
  E_NO_DIRECTIVE: () => 'text before the first directive: every line is a directive or an indented continuation of one',
  E_UNINDENTED_CONTINUATION: () => 'not a directive at column 0: indent the line to continue the directive above',
  E_ORPHAN_CONTINUATION: () => 'an indented line with no directive above it',
  E_LEGACY_COLON: (m) => `\`${m}:\` is the legacy spelling: write \`${m}\` without the colon`,
  W_LEGACY_COLON: (m) => `\`${m}:\` is the legacy spelling: write \`${m}\` without the colon`,
  E_PSEUDOCODE: (m) => `${m} is pseudocode, not a directive: state the behavior as a numbered rule (R<n>) under BEHAVIOR`,
  E_EMITTER_META: (m) => `${m} is an instruction to an emitter, not contract: a SIR says what the unit does, never how to write it`,
  E_UNKNOWN_DIRECTIVE: (m) => `${m} is not in the SIR vocabulary (§23a)`,
  E_UNCITED_PIN: () => 'a pin must name what earned it: add `CITED <rule or source>` (or `EARNED round-<n> heldout <vector>`)',
  E_NO_SIG: () => 'a primary needs a SIG', E_SIG: (m) => m,
  W_LEGACY_COMMENT: () => 'legacy `#` comment (strict v0.5 refuses it: use NOTE or RATIONALE)',
  W_LEGACY_TRAILING_COMMENT: () => 'legacy trailing `#` comment (strict v0.5 refuses it: make it a CITED attribute or a NOTE)',
  W_UNINDENTED_CONTINUATION: () => 'legacy unindented continuation (strict v0.5 refuses it: indent the line)',
};
export function diagnosticText(code, msg) {
  return EXPLAIN[code] ? EXPLAIN[code](msg) : msg || code;
}
