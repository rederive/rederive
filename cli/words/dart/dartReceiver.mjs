// What a Dart function is called on, as a Dart type, or null when there is nothing to hand over: a top-level or static function
// is called on nothing, a member of an extension on the type the extension is on, a member of a class on the class when it has
// fields, its own or those of a class it is built on that is declared in the same source. A composition: where the function stands is
// settled by dartReceiverGate, what the class is built on outside this source by dartLineage, and its fields by dartAllFields.
import { dartNoComments } from './dartNoComments.mjs';
import { dartClassStanding } from './dartClassStanding.mjs';
import { dartReceiverGate } from './dartReceiverGate.mjs';
import { dartAllFields } from './dartAllFields.mjs';
import { dartLineage } from './dartLineage.mjs';
import { dartEnumValues } from './dartEnumValues.mjs';

export function dartReceiver(decl, world) {
  // a declaration that leaves out what is read here is not one dartDeclaration answers, and is refused: left out is not none
  for (const part of ['className', 'isStatic', 'onType']) if (!Object.hasOwn(decl, part)) throw new Error(`the declaration leaves out ${part}, so it is not one dart_declaration answers: what is not there is not read as none`);
  if (decl.className === null) return null;
  const standing = dartClassStanding(dartNoComments(world), decl.className);   // a comment that says "abstract class" does not make one
  // what the gate is told the class is built on is the first class of its chain that is not written here: one that is, is read
  const outer = dartLineage(world, decl.className).outer;
  const gate = dartReceiverGate(decl.className, decl.isStatic, decl.onType !== null, standing.isAbstract, outer);
  if (gate === 'on') return decl.onType;
  if (gate === 'none') return null;
  // a member of an enum is called on one of its values, which crosses as its name
  if (dartEnumValues(world, decl.className) !== null) return { name: decl.className, args: [] };
  const fields = dartAllFields(world, decl.className);
  if (fields !== null && fields.length) return { name: decl.className, args: [] };
  // a class with nothing in it is made on the spot, and is not an argument; unless it is built on another, which holds what is not written here
  if (outer !== null) throw new Error(`the class ${decl.className} is built on ${outer}, so what it holds is not written in it and cannot be handed over. Hold the part that decides as a function of plain data`);
  return null;
}
