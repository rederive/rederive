// What rdv glue says of logic in Dart files that import Flutter, where nothing can be held; none when there is none.
export function flutterNote(flutter, all) {
  if (flutter <= 0) return null;
  return `\n[needs Flutter]: ${flutter} of these ${all} decisions and calculations are in Dart files that import Flutter. Nothing there can be held where it is: a held word is run on the Dart VM, where Flutter does not exist. Move what decides into a file that imports no Flutter, and hold it there. (Dart is counted from the text as the formatter lays it out; a switch expression's arms and an operator's body are not counted.)`;
}
