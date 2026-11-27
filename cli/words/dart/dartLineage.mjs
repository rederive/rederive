// What a Dart class is built on, as far as the source in hand says: the class itself, then the class it extends, then the one
// that extends, for as long as each is declared in the source. outer is the first one that is not declared here (a class of
// another package: Equatable, a widget, a notifier), or null when the chain ends in a class built on nothing.
// A composition: what a class is built on is read by dartClassStanding. What it decides itself is only whether a name is
// declared here, and where a chain that comes round on itself ends.
import { dartNoComments } from './dartNoComments.mjs';
import { dartClassStanding } from './dartClassStanding.mjs';

export function dartLineage(world, cls) {
  const text = dartNoComments(world); const chain = [cls];
  for (;;) { const base = dartClassStanding(text, chain[chain.length - 1]).base;
    if (base === null) return { chain, outer: null };
    // a chain that comes round to a class already in it ends there: that class is said as what it is built on, and is not read again
    if (chain.includes(base)) return { chain, outer: base };
    // declared here: the word class, whitespace, then the name as a whole word (a dollar sign and a full stop are only themselves)
    if (!new RegExp(`\\bclass\\s+${base.replace(/[$.]/g, '\\$&')}(?![\\w$.])`).test(text)) return { chain, outer: base };
    chain.push(base); }
}
