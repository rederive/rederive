// How one directive is named in the editor's outline, and the short text shown beside it.
export function symbolLabel(name, args, firstCont) {
  const pinned = name === 'PINNED'; const parts = args.split('=');
  const full = pinned ? parts.slice(1).join('=').trim() : args || firstCont || '';
  const points = Array.from(full);
  return { name: pinned ? `PINNED ${parts[0].trim()}` : name, detail: points.length > 60 ? points.slice(0, 59).join('') + '…' : full };
}
