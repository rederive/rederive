// What a bundle's shape needs that this rdv or this machine lacks, as the short label rdv check shows. None when it lacks nothing.
export function needsLabel(missing, languages, toolchains) {
  if (!missing.length && !languages.length && !toolchains.length) return null;
  return `needs ${[...missing, ...languages.map((l) => `language ${l}`), ...toolchains.map((l) => `a ${l} toolchain`)].join(', ')}`;
}
