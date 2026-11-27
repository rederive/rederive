// What a Dart type that stands for a SIR record is: a Dart record, a map of text to anything, or a class of the project.
export function dartShapeOf(isRecord, name) {
  if (isRecord) return 'record';
  return name === 'dynamic' || name === 'Map' ? 'map' : 'class';
}
