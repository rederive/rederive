// Dart source with its annotations taken out (@override, @MappableField(hook: Hook())): brackets inside brackets and all.
// Each annotation becomes one space, so what stood on either side of it stays apart.
export function dartNoAnnotations(text) { let out = '', i = 0; while (i < text.length) { const m = text[i] === '@' && text.slice(i).match(/^@[A-Za-z_$][\w$.]*\s*/); if (!m) { out += text[i++]; continue; } i += m[0].length; if (text[i] === '(') { let d = 0; do { if (text[i] === '(') d++; else if (text[i] === ')') d--; i++; } while (i < text.length && d); } out += ' '; } return out; }
