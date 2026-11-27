// Two things about a Dart class that decide whether its methods can be held: whether it is abstract, and what it is built on
// (the name after extends), if anything. The text has its comments already taken out. A bound on a type parameter
// (class Box<T extends num>) is not what the class is built on.
export function dartClassStanding(world, cls) {
  const m = world.match(new RegExp(`\\bclass\\s+${cls}\\b([^{]*)`)); if (!m) return { isAbstract: false, base: null };
  // the header with everything between angle brackets taken out, innermost first, until none is left
  let header = m[1]; for (let prev = null; prev !== header;) { prev = header; header = header.replace(/<[^<>]*>/g, ' '); }
  return { isAbstract: new RegExp(`\\babstract\\s+(?:\\w+\\s+)*class\\s+${cls}\\b`).test(world), base: header.match(/\bextends\s+([A-Za-z_$][\w$.]*)/)?.[1] ?? null };
}
