// A word diff as the review shows it: kept text plain, new text bold and underlined, removed text struck out.
import { htmlEscape } from './htmlEscape.mjs';
const WRAP = new Map([['=', ['', '']], ['+', ['<ins><b>', '</b></ins>']]]);
export function diffHtml(parts) {
  return parts.map((p) => { const [open, close] = WRAP.get(p.op) ?? ['<del>', '</del>']; return open + htmlEscape(p.text) + close; }).join('');
}
