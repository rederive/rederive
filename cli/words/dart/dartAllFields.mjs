// The fields a Dart class holds, its own and those of every class it is built on that is declared in the same source: [name, type],
// the fields of the class furthest up first, its own last. null when the source declares no such class. A field that a class
// further down declares again is left out where it stood above: it is held once, as the class furthest down wrote it.
// A composition: the chain is read by dartLineage and each class's own fields by dartClassFields; it decides nothing about either.
import { dartClassFields } from './dartClassFields.mjs';
import { dartLineage } from './dartLineage.mjs';

export function dartAllFields(world, cls) {
  const own = dartClassFields(world, cls); if (own === null) return null;
  const above = dartLineage(world, cls).chain.slice(1).reverse();
  const lists = [...above.map((c) => dartClassFields(world, c) ?? []), own];
  return lists.flatMap((list, i) => list.filter((f) => !lists.slice(i + 1).some((lower) => lower.some((g) => g[0] === f[0]))));
}
