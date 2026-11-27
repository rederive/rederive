// The Cargo.toml of the words crate rdv assembles for a Rust project: its name, and serde_json only when a word's signature needs it.
export function rustCargoToml(crate, serde) {
  return `[package]\nname = "${crate}"\nversion = "0.1.0"\nedition = "2021"\n\n[lib]\nname = "${crate}"\npath = "src/lib.rs"\n\n[dependencies]\n${serde ? 'serde_json = "1"\n' : ''}\n[workspace]\n`;
}
