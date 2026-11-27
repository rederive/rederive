// The names a file's held words are written with: each held function, what it calls in the file, what those call, and every function written inside one of them.
export function wordReach(mine, fns) {
  const last = (n) => n.split('.').at(-1);
  const reached = new Set(); const queue = [...mine];
  while (queue.length) {
    const n = queue.pop(); if (reached.has(n)) continue; reached.add(n);
    for (const f of fns) {
      if (last(f.fn) === last(n)) queue.push(...f.calls);
      if (f.fn.startsWith(`${n}.`)) queue.push(last(f.fn));
    }
  }
  return [...reached].sort();
}
