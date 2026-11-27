// What a builder of a Rust word is told about the file to write: one module of the words crate, its native types, the shared types, and what it may use.
export function rustRoomBrief(f) {
  return [`WRITE one Rust source file at:\n  ${f.emit}/${f.unit}.rs`,
        `It is one module of a larger crate, not a crate: write no Cargo.toml, no lib.rs and no main. It defines pub fn ${f.unit}(…) with exactly the native signature in your language file; private helper functions in the same file are fine.`,
        'Native types: text is &str as an argument and String as a result; f64, i64, u64 and bool are themselves; "T | none" is Option<T>; a list is &[T] as an argument and Vec<T> as a result; a tuple is a tuple by value; a map or json value is &serde_json::Value as an argument and an owned serde_json::Value as a result.',
        ...(f.named.length ? [`${f.named.join(', ')}: declared in the crate's types module, which is already written (read ${f.typesPath}; do not copy or redeclare it). Begin your file with  use crate::types::{${f.named.join(', ')}};  A struct argument comes by reference; build the result with every field set.`] : []),
        `The standard library only${f.serde ? ' (and serde_json::Value, where the signature names it)' : ''}: no other crate, no unsafe, no I/O, no mod or include of another file.`].join('\n');
}
