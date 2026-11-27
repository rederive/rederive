// How a Dart class is made from the fields a SIG gives it: which fields go to its constructor, in its order, and which are set after.
export function dartCtorFill(cls, plan, fields) {
  const args = [];
  for (const p of plan) {
    if (!fields.includes(p.name)) {
      if (p.named) continue;
      return { refusal: `the constructor of ${cls} takes ${p.name ?? 'something with no name'}, which is not one of the fields the SIG gives it (${fields.join(', ')})`, args, rest: [] };
    }
    args.push({ name: p.name, named: p.named });
  }
  return { refusal: null, args, rest: fields.filter((n) => !args.some((a) => a.name === n)) };
}
