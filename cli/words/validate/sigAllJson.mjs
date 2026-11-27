// Whether a SIG line gives no real type at all: it names at least one type, and every type it names is json.
export function sigAllJson(sig) {
  const types = sig.replace(/^[A-Za-z_][\w]*\s*\(/, '(').replace(/\b[A-Za-z_]\w*\s*:/g, ':').match(/[A-Za-z_][\w]*/g) ?? [];
  return types.length > 0 && types.every((w) => w === 'json');
}
