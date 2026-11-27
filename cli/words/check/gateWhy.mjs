// What a bundle asks for that this rdv or this machine lacks, as one clause for the line that halts rdv check. Empty when it lacks nothing.
export function gateWhy(g) {
  return [
    g.missing.length ? `requires ${g.missing.join(', ')}; this rdv implements ${g.implemented.join(', ')}` : '',
    g.languages.length ? `carries ${g.languages.map((l) => 'lang:' + l).join(', ')}; this rdv harnesses ${g.harnessed.join(', ')}` : '',
    g.toolchains.length ? `carries ${g.toolchains.map((l) => 'lang:' + l).join(', ')}, whose toolchain is not on this machine (${g.hints.join('; ')})` : '',
  ].filter(Boolean).join('; ');
}
