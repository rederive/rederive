// What rdv check prints at the head of one unit: verified or failed with its name and signature, then the v0.5 lint when the bundle is held to it.
export function unitHead(ok, name, sig, lint) {
  const head = [{ tone: 'plain', text: '  ' }, ok ? { tone: 'good', text: '✓ VERIFIED' } : { tone: 'bad', text: '✗ FAILED' }, { tone: 'plain', text: '  ' }, { tone: 'bold', text: name }, { tone: 'plain', text: ' ' }, { tone: 'dim', text: sig }];
  if (lint === null) return [head];
  const line = [{ tone: 'plain', text: '     v0.5 lint ' }, lint.ok ? { tone: 'good', text: 'strict OK' } : { tone: 'bad', text: `${lint.errors.length} ERROR(S)` }];
  for (const e of lint.errors.slice(0, 8)) line.push({ tone: 'bad', text: `\n       ${e.code} @${e.where}${e.line !== null ? ':' + e.line : ''}${e.msg !== null ? ' ' + e.msg : ''}` });
  if (lint.errors.length > 8) line.push({ tone: 'dim', text: `\n       … ${lint.errors.length - 8} more (sir-validate for the full list)` });
  return [head, line];
}
