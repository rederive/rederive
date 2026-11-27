// Whether one SCOPE line says, with a reason, that the word has no narrower types to give: it is host-only, or takes any JSON.
export function scopeWaivesTypes(scope) {
  return /host-only[ \t]+[a-z0-9]+[ \t]*:[ \t]*\S/.test(scope) || /any-json[ \t]*:[ \t]*\S/.test(scope);
}
