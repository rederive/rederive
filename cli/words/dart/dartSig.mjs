// THE SIG, READ FROM THE DECLARATION. A Dart function says its own types, so nobody has to type them again.
// A composition: the declaration is read, what the function is called on is settled, every class and enum its types mention
// is looked up, and each type is said in SIR. world is the source the classes are looked for in: the file itself, with the
// files of its package that it imports.
import { dartDeclaration } from './dartDeclaration.mjs';
import { dartReceiver } from './dartReceiver.mjs';
import { dartTypeTable } from './dartTypeTable.mjs';
import { dartSirOf } from './dartSirOf.mjs';

export function dartSig(src, symbol, name, world = src) {
  const decl = dartDeclaration(src, symbol); const recv = dartReceiver(decl, world);
  const types = [...(recv === null ? [] : [recv]), ...decl.params.map((p) => p.type), decl.ret]; const table = dartTypeTable(world, types);
  const args = [...(recv === null ? [] : [`self: ${dartSirOf(recv, table)}`]), ...decl.params.map((p) => `${p.name}: ${dartSirOf(p.type, table)}`)];
  return `${name}(${args.join(', ')}) -> ${dartSirOf(decl.ret, table)}`;
}
