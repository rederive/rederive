// What a builder of a Dart word is told about the file to write: the signature, the shapes it is given, and what the file may use.
export function dartRoomLines(signature, hasTypes) {
  return [
    `It must define the function at the top level of the file, with exactly this signature:   ${signature}`,
    ...(hasTypes ? [`The shapes it takes and answers are declared in types.dart, in your folder. Make  import 'types.dart';  the first import of your file, and do not declare those classes again. They are plain data: where the contract says the function changes what it is handed, change the fields of the value you were given.`] : []),
    `One self-contained Dart file. It may import${hasTypes ? " 'types.dart' and" : ''} the Dart core libraries only (dart:core, dart:math, dart:convert, dart:collection, dart:typed_data). No Flutter, no packages, no dart:io, no reading of the clock, no randomness, and nothing run when the file is loaded.`,
    'It is compiled with sound null safety: a value that may be absent has a type ending in ?, and the contract writes it "none". Where the contract says the function refuses or throws, throw (any object; a StateError or an ArgumentError is usual).',
    'A whole number is an int and a fraction is a double, even when it is whole (2.0, not 2). Return exactly the declared type.'];
}
