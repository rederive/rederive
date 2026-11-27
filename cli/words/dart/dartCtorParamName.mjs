// The name of one parameter of a Dart constructor: the field it sets. this.x, super.x, int x, required this.x and
// this.x = 0 are all x. null when the piece ends with no name.
export function dartCtorParamName(piece) {
  const p = piece.replace(/\s*=[\s\S]*$/, '').trim(); const m = p.match(/([A-Za-z_$][\w$]*)$/);
  return m ? m[1] : null;
}
