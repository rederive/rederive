// What rdv audit prints: what the project chose against what npm delivered, what can run code at install, and what ships a verifiable contract.
export function auditLines(a) {
  const dim = (text) => ({ tone: 'dim', text });
  const plain = (text) => ({ tone: 'plain', text });
  const lines = [
    [{ tone: 'bold', text: 'rdv audit' }, plain(`  ${a.name}@${a.version}   `), dim(a.source)],
    [plain('  you chose                 '), { tone: 'bold', text: String(a.deps) }, plain(` dependenc${a.deps === 1 ? 'y' : 'ies'} `), dim(`(+ ${a.dev} dev)`)],
    [plain('  npm delivered             '), { tone: 'warnBold', text: String(a.delivered) }, plain(' packages'), ...(a.splitKnown ? [plain('   '), dim(`(${a.runtime} runtime · ${a.devOnly} dev-only)`)] : [])],
    [plain('  install-time code rights  '), a.hooks ? { tone: 'badBold', text: String(a.hooks) } : { tone: 'good', text: '0' }, plain(' '), dim('packages carry preinstall/install/postinstall hooks')],
  ];
  if (a.hooks) lines.push([plain('  '), dim('  → ' + a.shown)]);
  lines.push([plain('  ship a verifiable contract '), a.verified ? { tone: 'goodBold', text: String(a.verified) } : { tone: 'bad', text: '0' }, plain(' '), dim(`of ${a.delivered}`)], []);
  if (!a.splitKnown) lines.push([dim('  tip: `npm i --package-lock-only --package-lock=true` writes the exact tree (runtime/dev split) without installing.')]);
  lines.push([dim('  the verify leg needs none of this: `rdv check` runs offline — node + the in-repo bundles, no install.')], [dim('  shrink the surface: https://rederive.ai/prompt.md  (verify · re-derive · de-dependency)')]);
  return lines;
}
