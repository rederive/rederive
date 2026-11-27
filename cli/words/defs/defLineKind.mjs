// What one line of a definitions file is: the head of a definition (with its name), another line at the left margin, a blank line, an AS-OF line, or any other indented line.
export function defLineKind(line) {
  const head = line.match(/^(TYPE|PINNED|TABLE)[ \t:]+([A-Za-z_][A-Za-z0-9_]*)/);
  if (head) return { kind: 'head', name: head[2] };
  if (line.trim() === '') return { kind: 'blank', name: null };
  if (!/^[ \t]/.test(line)) return { kind: 'top', name: null };
  if (/^[ \t]+AS-OF(\s|$)/.test(line)) return { kind: 'asOf', name: null };
  return { kind: 'body', name: null };
}
