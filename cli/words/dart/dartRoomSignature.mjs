// The Dart signature a builder is asked to write: what it answers (void when nothing), its name, and its parameters with their types.
export function dartRoomSignature(ret, name, params) {
  return `${ret === null ? 'void' : ret} ${name}(${params.map((p) => `${p.type} ${p.name}`).join(', ')})`;
}
