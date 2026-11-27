// What rdv claude does before it starts Claude Code: refuse while an API key is set, else what it says first and whether it runs rdv init.
export function claudePlan(f) {
  if (f.apiKey && !f.allowKey) return { refusal: "rdv claude: refusing to launch — ANTHROPIC_API_KEY is set. Emitter fleets never run on API-key billing (rederive policy): unset ANTHROPIC_API_KEY, or pass --allow-api-key to override.", lines: [], runInit: false };
  const lines = [];
  if (f.install) lines.push('rdv claude: the install flag installs nothing — install sir-factory yourself (npm i -D sir-factory@^0.4.0).');
  if (f.absentLine !== null) lines.push(f.absentLine);
  if (!f.initialized) lines.push(f.init ? 'rdv claude: repo not initialized (no rederive.lock or managed CLAUDE.md section) — running rdv init...' : 'rdv claude: no rederive.lock in this repo — run `rdv init --yes` (or `rdv init --lang <lang> --type <type>`), or pass --init, first.');
  return { refusal: null, lines, runInit: !f.initialized && f.init };
}
