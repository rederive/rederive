// The declaration of a Dart function as written: a top-level function, or a method, a static method or a getter of a class,
// a mixin, an extension or an enum (Name.member). → { ret, isAsync, params: [{ type, name, named, optional }], className, onType, isStatic, isGetter? }
// A composition: the comments and annotations are taken out, the container is found, the places that could be the declaration
// are listed, and the first whose return type dartType can read is the one. What is not a function this can read throws.
import { dartNoComments } from './dartNoComments.mjs';
import { dartNoAnnotations } from './dartNoAnnotations.mjs';
import { dartContainerBody } from './dartContainerBody.mjs';
import { dartFunctionCandidates } from './dartFunctionCandidates.mjs';
import { dartSplitParams } from './dartSplitParams.mjs';
import { dartParamOf } from './dartParamOf.mjs';
import { dartGetterOf } from './dartGetterOf.mjs';
import { dartUnwrapFuture } from './dartUnwrapFuture.mjs';
import { dartType } from './dartType.mjs';

export function dartDeclaration(src, symbol) {
  const text = dartNoAnnotations(dartNoComments(src)); const dot = symbol.indexOf('.');
  const cls = dot < 0 ? null : symbol.slice(0, dot); const fn = symbol.slice(dot + 1);
  let body = text, onType = null;
  if (cls !== null) { const c = dartContainerBody(text, cls); if (c === null) throw new Error(`there is no class, mixin, extension or enum ${cls} in this file`); body = c.body; if (c.on !== null) onType = dartType(c.on); }
  for (const cand of dartFunctionCandidates(body, fn)) { const r = dartUnwrapFuture(cand.ret); let ret; try { ret = dartType(r.type); } catch { continue; }
    const params = dartSplitParams(cand.inner).map((p) => { const q = dartParamOf(symbol, p.text); return { type: dartType(q.type), name: q.name, named: p.named, optional: p.optional }; });
    return { ret, isAsync: r.isAsync, params, className: cls, onType, isStatic: cand.isStatic }; }
  const g = dartGetterOf(body, fn);
  // a getter whose type dartType cannot read is not one this reads: it falls through to the refusal below
  if (g !== null) { const r = dartUnwrapFuture(g.ret); let ret = null; try { ret = dartType(r.type); } catch { /* not a type */ } if (ret !== null) return { ret, isAsync: r.isAsync, params: [], className: cls, onType, isStatic: g.isStatic, isGetter: true }; }
  throw new Error(`there is no function ${symbol} in this file with its return type written (a held function says what it answers)`);
}
