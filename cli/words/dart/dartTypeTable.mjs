// What each class or enum is that a set of Dart types mentions, and that their fields mention in turn: an enum, a class with
// its fields, its own and those of the classes it is built on that are declared here (each a name and a type as dartType reads it), a class that cannot be read as plain data (with why), or a name
// that is declared nowhere in the source. A composition: it gathers and decides nothing about what a type means in SIR.
import { dartTypeNames } from './dartTypeNames.mjs';
import { dartEnumValues } from './dartEnumValues.mjs';
import { dartAllFields } from './dartAllFields.mjs';
import { dartType } from './dartType.mjs';

export function dartTypeTable(world, types) {
  // the entries are kept by name in a list of their own and made into a map at the end, so that no name (not even one that
  // means something to the language this is written in) is anything but a name
  const entries = new Map(); const queue = types.flatMap((t) => dartTypeNames(t));
  while (queue.length) { const name = queue.shift(); if (entries.has(name)) continue;
    if (dartEnumValues(world, name) !== null) { entries.set(name, { kind: 'enum' }); continue; }
    let fields; try { fields = dartAllFields(world, name); } catch (e) { entries.set(name, typeof e?.message === 'string' ? { kind: 'refused', why: e.message } : { kind: 'refused' }); continue; }   // what was thrown with no words of its own leaves no why
    if (fields === null) { entries.set(name, { kind: 'missing' }); continue; }
    const read = fields.map(([n, t]) => [n, dartType(t)]); entries.set(name, { kind: 'class', fields: read });
    for (const [, t] of read) queue.push(...dartTypeNames(t)); }
  return Object.fromEntries(entries);
}
