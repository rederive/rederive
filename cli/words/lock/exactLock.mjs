// A lock as an EXACT record: every field always there, and "no value" written none. A lock file written by an older rdv, or
// by a command that only set what it needed, leaves fields out; read through this word, every reader sees one shape, so no
// reader has to ask of each field whether it exists. (A record whose fields come and go multiplies the cases every function
// that takes it must handle; the lock was the last such record in rederive, and the one every command reads.)
// A field this word does not know is kept under `extra`, so nothing a newer rdv wrote is lost by an older one.
const KNOWN = ['unit', 'source', 'export', 'symbol', 'reference', 'lang', 'lockedAt', 'git', 'relocks', 'sigInferred', 'sigNamed', 'types', 'sources', 'setAside', 'clock', 'seams', 'state', 'rules', 'rulesFile', 'contract', 'authored', 'strength', 'outside', 'ports', 'buildRounds', 'verified', 'points', 'questions', 'questionsFor', 'challenges', 'audits', 'accepted', 'history', 'from', 'extra'];
const text = (v) => (typeof v === 'string' ? v : null);
const str = (v) => (typeof v === 'string' ? v : '');
const num = (v) => (typeof v === 'number' && Number.isSafeInteger(v) ? v + 0 : 0);   // + 0: negative zero is read as 0
const rec = (v) => (v !== null && typeof v === 'object' && !Array.isArray(v) ? v : null);
const list = (v, each) => (Array.isArray(v) ? v.map(each) : []);
const listOrNone = (v, each) => (Array.isArray(v) ? v.map(each) : null);
const texts = (v) => list(v, str);
export function exactLock(raw) {
  const l = rec(raw) ?? {};
  const s = rec(l.state), rf = rec(l.rulesFile), c = rec(l.contract), st = rec(l.strength), v = rec(l.verified), a = rec(l.accepted), f = rec(l.from), ty = rec(l.types), po = rec(l.ports), ex = rec(l.extra) ?? {};
  const extra = { ...ex }; for (const k of Object.keys(l)) if (!KNOWN.includes(k)) extra[k] = l[k];
  return {
    unit: str(l.unit), source: str(l.source), export: str(l.export), symbol: text(l.symbol), reference: text(l.reference), lang: text(l.lang) ?? 'js', lockedAt: str(l.lockedAt), git: text(l.git) || null,
    relocks: list(l.relocks, (r) => ({ at: str(r?.at), changed: num(r?.changed), of: num(r?.of), from: text(r?.from), reason: text(r?.reason) })),
    sigInferred: l.sigInferred === true, sigNamed: text(l.sigNamed),
    types: Object.fromEntries(Object.keys(ty ?? {}).map((k) => [k, str(ty[k])])),
    sources: listOrNone(l.sources, (m) => ({ id: num(m?.id), class: str(m?.class), cite: text(m?.cite), at: str(m?.at), afterBuild: m?.afterBuild === true })),
    setAside: list(l.setAside, (x) => ({ name: str(x?.name), why: str(x?.why) })), clock: text(l.clock), seams: texts(l.seams),
    state: s ? { index: num(s.index), arg: str(s.arg) } : null,
    rules: list(l.rules, str), rulesFile: rf ? { path: str(rf.path), digest: text(rf.digest) } : null,
    contract: c ? { description: text(c.description), envelope: text(c.envelope), fidelity: text(c.fidelity), anchor: text(c.anchor), dirs: list(c.dirs, (d) => ({ name: str(d?.name), lines: texts(d?.lines) })) } : null,
    authored: l.authored === true,
    strength: st ? { at: str(st.at), sourceSha: str(st.sourceSha), caught: num(st.caught), total: num(st.total), hung: num(st.hung), missed: list(st.missed, (x) => ({ line: num(x?.line), what: str(x?.what), text: str(x?.text) })) } : null,
    outside: list(l.outside, (o) => ({ why: str(o?.why), n: num(o?.n) })),
    ports: Object.fromEntries(Object.keys(po ?? {}).map((k) => { const p = rec(po[k]) ?? {}; const d = rec(p.driver);
      return [k, { at: str(p.at), rounds: num(p.rounds), verified: p.verified === true, agreed: num(p.agreed), builders: num(p.builders), heldBack: num(p.heldBack), setAside: num(p.setAside), decision: text(p.decision),
        driver: d ? { id: str(d.id), version: str(d.version), sha256: text(d.sha256), builtIn: d.builtIn === true } : null, artifacts: texts(p.artifacts) }]; })),
    buildRounds: num(l.buildRounds),
    verified: v ? { at: str(v.at), builders: num(v.builders), agreed: num(v.agreed), visible: num(v.visible), heldBack: num(v.heldBack), builder: num(v.builder), kept: v.kept === true, loose: num(v.loose), questions: num(v.questions), sourceSha: text(v.sourceSha) } : null,
    points: list(l.points, (p) => ({ id: num(p?.id), from: str(p?.from), text: str(p?.text), by: text(p?.by), answer: text(p?.answer), decided: text(p?.decided) })),
    questions: list(l.questions, (q) => q), questionsFor: text(l.questionsFor),
    challenges: list(l.challenges, (x) => ({ at: str(x?.at), adversaries: num(x?.adversaries), inputs: num(x?.inputs), disagreements: num(x?.disagreements), questions: num(x?.questions), clean: x?.clean === true })),
    audits: list(l.audits, (x) => ({ at: str(x?.at), readers: num(x?.readers), claimed: num(x?.claimed), ran: num(x?.ran), notBorneOut: num(x?.notBorneOut), differences: num(x?.differences), clean: x?.clean === true, sourceSha: str(x?.sourceSha), contractSha: text(x?.contractSha) })),
    accepted: a ? { by: str(a.by), at: str(a.at), was: text(a.was), note: text(a.note), points: num(a.points), undecided: num(a.undecided), openQuestions: num(a.openQuestions) } : null,
    history: list(l.history, (h) => h),
    from: f ? { unit: text(f.unit), word: str(f.word), calls: num(f.calls), added: num(f.added) } : null,
    extra,
  };
}
