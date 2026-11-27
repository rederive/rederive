// Why rdv lock cannot hold a Go or Dart function without being told its signature: a Go function's types are not read from
// its code, and a Dart function's are read from its declaration where that can be done. none: the signature is known.
export function sigRefusal(f) {
  if (f.given) return null;
  if (f.lang === 'go') return `${f.name} is a Go function. Say what it takes and answers, in SIR types, so that it can be called: --sig "${f.snake}(data: bytes) -> bytes"   (string is text, []byte is bytes, int kinds are i64, uint kinds u64, a slice is list[…], a struct is record[…], a returned error is a throw and is not written)`;
  if (f.lang === 'dart' && f.unread !== null) return `${f.name} is a Dart function, and what it takes and answers could not be read from its declaration: ${f.unread}. Say it in SIR types: --sig "${f.snake}(amount: i64, country: text) -> i64"   (String is text, int is i64, double is f64, Uint8List is bytes, List<T> is list[…], Map<String, T> is map[text, …], T? is "… | none", a class or a record is record[field: type, …] with the class's own field names, dynamic for JSON is json; a Future is awaited, and a throw is a refusal and is not written)`;
  return null;
}
