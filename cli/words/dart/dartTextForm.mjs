// What a SIR text stands for on the Dart side, from the Dart type declared: a DateTime, a Uri, a value of an enum, or a String.
export function dartTextForm(name, isEnum) {
  if (name === 'DateTime') return 'date';
  if (name === 'Uri') return 'uri';
  if (isEnum) return 'enum';
  return 'text';
}
