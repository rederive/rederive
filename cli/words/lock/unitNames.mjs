// Which unit each name stands for: a unit is found by its own name or by the name of its function, both in snake case, and of two
// units that answer to one name the first in the list is the one found.
import { snakeName } from '../shared/snakeName.mjs';
export function unitNames(units) {
  const names = Object.create(null);
  for (const [key, unit] of units.flatMap((u) => [[snakeName(u.unit), u.unit], [snakeName(u.export), u.unit]])) if (!(key in names)) names[key] = unit;
  return names;
}
