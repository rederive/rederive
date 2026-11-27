// The fields a Dart class declares, each with its type as written: [name, type]. null when the source declares no such class.
// A class that keeps something private, or has a member that is not plain data, cannot be handed over, and throws saying which.
// A composition: the comments and annotations are taken out, the class's statements are found, and each is asked what field it
// declares. What it decides itself is only that a field's type must be one dartType can read, and that a class with no field
// of its own may have them in a factory constructor (dartFactoryOf).
import { dartNoComments } from './dartNoComments.mjs';
import { dartNoAnnotations } from './dartNoAnnotations.mjs';
import { dartClassStatements } from './dartClassStatements.mjs';
import { dartFieldOf } from './dartFieldOf.mjs';
import { dartFactoryOf } from './dartFactoryOf.mjs';
import { dartSplitParams } from './dartSplitParams.mjs';
import { dartParamOf } from './dartParamOf.mjs';
import { dartType } from './dartType.mjs';

export function dartClassFields(src, cls) {
  const statements = dartClassStatements(dartNoAnnotations(dartNoComments(src)), cls); if (statements === null) return null;
  const out = [];
  for (const st of statements) { const f = dartFieldOf(cls, st); if (f === null) continue;
    try { dartType(f[1]); } catch { throw new Error(`the class ${cls} has a member this cannot read as plain data (${f[1].slice(0, 50)} ${f[0]})`); }
    out.push(f); }
  if (out.length) return out;
  // a class that declares no field of its own may write its fields in a factory constructor that hands on to another class
  // (freezed does): then they are that constructor's parameters, read as any parameters are
  for (const st of statements) { const inner = dartFactoryOf(cls, st); if (inner === null) continue;
    for (const p of dartSplitParams(inner)) { const q = dartParamOf(cls, p.text);
      try { dartType(q.type); } catch { throw new Error(`the class ${cls} has a member this cannot read as plain data (${q.type.slice(0, 50)} ${q.name})`); }
      out.push([q.name, q.type]); }
    return out; }
  return out;
}
