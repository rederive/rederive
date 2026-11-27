// The top of a word's receipt: its standing, and what that standing rests on. This is what a person reads first, so every
// sentence is fixed text keyed to a fact; nothing here is written by a model.
export function receiptHead(f) {
  const v = f.built; const out = [];
  const builtLine = v ? `  Built ${v.builders} times independently from the ${f.rules} written rule(s) and ${v.visible} visible answers. ${v.agreed} of ${v.builders} matched all ${v.heldBack} held-back answers they never saw.${v.kept ? ' The code that was already here gives every one of those answers too, and stays in place.' : ''}${v.loose ? ` The contract still had ${v.loose} item(s) of debt when it was built (--loose).` : ''}${v.questions ? ` The builders were unsure about ${v.questions} point(s).` : ''}` : '';
  if (f.standing === 'VERIFIED') {
    out.push(`VERIFIED  ${f.name}   ${f.source}`, builtLine);
    out.push(`  ${f.outsideAnswers} of the answers no builder saw are outside evidence (see where its answers come from, below). That the rules are the rules you want is still yours to say: rdv accept ${f.name} --by <name>`);
  } else if (f.standing === 'ACCEPTED') {
    const a = f.accepted;
    out.push(`ACCEPTED  ${f.name}   ${f.source}`, builtLine);
    out.push(`  Declared working as expected by ${a.by} on ${a.at}${a.was ? ` (it stood as ${a.was.toLowerCase()})` : ''}${a.note ? `: "${a.note}"` : ''}. The rules are locked.`);
  } else if (f.standing === 'ATTESTED by the coding agent, no person has declared it') {
    const t = f.attested;
    out.push(`ATTESTED by the coding agent  ${f.name}   ${f.source}`, builtLine);
    out.push('  NOT VERIFIED. The code follows the written rules, but nothing outside the model says the rules are right: every answer it was judged on has a weak source.');
    out.push(`  Attested by the coding agent on ${t.at}: "${t.note}". No person has declared it working as expected: it is not accepted, and it does not meet --require accepted. A person declares it: rdv accept ${f.name} --by <name>`);
  } else if (f.standing === 'PENDING' || f.standing === 'CANDIDATE') {
    out.push(`${f.standing}  ${f.name}   ${f.source}`, builtLine);
    out.push('  NOT VERIFIED. The code follows the written rules, but nothing outside the model says the rules are right: every answer it was judged on has a weak source.');
    const clean = f.passes.filter((c) => c.clean).length;
    out.push(f.standing === 'CANDIDATE' ? `  It has survived ${clean} adversarial pass(es), and readers of its code found nothing its contract does not say. It now waits for a person to declare it working as expected: rdv accept ${f.name} --by <name>`
      : clean && f.openPoints ? `  It has survived ${clean} adversarial pass(es), and ${f.openPoints} point(s) raised along the way are not answered. They are the coding agent's to answer: rdv questions ${f.name}`
      : clean && !f.cleanAudit ? `  It has survived ${clean} adversarial pass(es). Its code as it is now has not been read back against its contract and found to say the same: rdv audit ${f.name}`
      : `  Next, any of: real answers from outside (rdv lock ${f.name} --anchors <file> --cite "<where from>"); an adversarial pass (rdv challenge ${f.name}) and an audit (rdv audit ${f.name}). A person declares it only after that.`);
    if (f.passes.length) { const last = f.passes.at(-1); out.push(`  Adversarial passes: ${f.passes.length} (${clean} clean). Last, ${last.at}: ${last.inputs} attack inputs, ${last.disagreements} where the builds disagreed, ${last.questions} question(s) raised.`); }
    if (f.audits.length) { const last = f.audits.at(-1); out.push(`  Audits: ${f.audits.length} (${f.audits.filter((a) => a.clean).length} clean). Last, ${last.at}: ${last.readers} reader(s) of the code, ${last.claimed} difference(s) from the contract claimed, ${last.ran} run, ${last.differences} stood.`); }
  } else if (f.standing === 'DRAFT') {
    out.push(`DRAFT  ${f.name}   ${f.source}`);
    out.push(`  Written once, to ${f.rules} written rule(s). NOT VERIFIED: nothing has checked that the code follows the rules, or that the rules are right.`);
    out.push(`  It is held to what it does now, so a later edit cannot change it unnoticed. To harden it: rdv build ${f.name}`);
  } else if (f.recordedOnly) {
    out.push(`RECORDED  ${f.name}   answers from ${f.reference}`);
    out.push(`  Nothing is built yet. Next: rdv build ${f.name} --rules <rules.txt> --into <file>`);
  } else {
    out.push(`LOCKED  ${f.name}   ${f.source}`);
    if (v) out.push(`  It was built and graded on ${v.at}, and the file has been edited since, so it is held only to its recorded answers again.`);
    out.push(`  Held to what it did on ${f.lockedAt}${f.git ? ` (git ${f.git})` : ''}, bugs included.`);
    out.push('  Nobody has checked that this behavior is right, only that it has not changed.');
  }
  return out;
}
