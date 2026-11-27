// A Dart return type with the Future around it taken off: Future<T> and FutureOr<T> are T, and are marked as answered later.
// Any other type is itself. A held function is awaited either way; the mark says only what was written.
export function dartUnwrapFuture(ret) {
  const m = ret.match(/^Future(?:Or)?\s*<([\s\S]*)>$/);
  return m ? { type: m[1].trim(), isAsync: true } : { type: ret, isAsync: false };
}
