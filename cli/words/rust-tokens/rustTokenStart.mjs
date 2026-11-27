// Which kind of token begins a piece of Rust source, from its first characters.
export function rustTokenStart(head) {
  if (/^b?r#*"/.test(head)) return 'rawString';
  if (/^b?"/.test(head)) return 'string';
  if (head.startsWith("'")) return 'quote';
  if (/^[0-9]/.test(head)) return 'number';
  if (/^[A-Za-z_]/.test(head)) return 'word';
  if (/^(?:=>|->|::|\.\.)/.test(head)) return 'twoPunct';
  return 'punct';
}
