// The contract rdv itself writes for a function that was locked with no written contract of its own: its lines, in order.
// What is not known is left out (no STATE line for a function that changes no argument, no ENVELOPE, DESCRIPTION or
// BEHAVIOR with nothing to say); the envelope joins what the author said with what rdv itself adds.
export function draftContract(f) {
  return [`UNIT ${f.unit}`, `KIND ${f.kind}`, 'FIDELITY package', `ANCHOR ${f.anchor}`, 'ORACLE-CLASS deterministic', `SIG ${f.sig}`,
    ...(f.stateArg !== null ? [`STATE mutates ${f.stateArg}`] : []),
    ...(f.envelope !== null || f.toolEnvelope ? [`ENVELOPE ${[f.envelope, f.toolEnvelope].filter((x) => x).join('; ')}`] : []),
    ...f.dependsOn.map((d) => `DEPENDS-ON ${d}`),
    ...(f.description !== null ? [`DESCRIPTION ${f.description}`] : []),
    f.oracle,
    ...(f.rules.length ? ['BEHAVIOR', ...f.rules.map((r, k) => `R${k + 1} ${r}`)] : []),
    ...f.written, ...f.notes, `PROVENANCE locked by rdv lock from ${f.source}`];
}
