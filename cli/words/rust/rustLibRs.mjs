// The lib.rs of the words crate rdv assembles for a Rust project: each graded word as a module, documented by what it is for and its rules, and offered by name.
export function rustLibRs(f) {
  const doc = (w) => [w.about, ...w.rules].filter(Boolean).flatMap((l) => l.split('\n')).map((l) => `/// ${l}`.trimEnd()).join('\n');
  return `// ${f.generatedBy} Do not edit: each word is the file that was graded, unchanged.\n#![forbid(unsafe_code)]\n${f.named ? 'pub mod types;\npub use types::*;\n' : ''}\n${f.words.map((w) => `mod ${w.unit};\n${doc(w)}\npub use ${w.unit}::${w.unit};\n`).join('\n')}`;
}
