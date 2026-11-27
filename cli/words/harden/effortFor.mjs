// How many builders, adversaries and readers a word is hardened with, and how many askers read its contract first. A project sets it
// (.rederive/config.json, "effort"): a word whose code decides few things can be given fewer agents. Never fewer than two builders (one
// build agrees with nothing), one adversary, one reader. Askers may be none: asking first is the one part a project may turn off.
export function effortFor(decisions, effort) {
  const s = decisions <= effort.smallUpTo ? effort.small : effort.full;
  return { builders: Math.max(2, s.builders), adversaries: Math.max(1, s.adversaries), readers: Math.max(1, s.readers), askers: Math.max(0, s.askers) };
}
