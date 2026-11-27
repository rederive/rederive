---
name: tools
description: What commands exist in a rederive-scaffolded repo, and who runs them. Load this before reaching for a role agent or a raw CLI invocation in a consumer repo — it is the map, not a workflow to execute.
---

# The tools in a rederive repo

This is a brief, not a workflow. Read it to know which command does which job before you run one or spawn a
role. The full loop (architect decides, roles operate) is `CLAUDE.md`'s job in the consumer repo — read that
too when one exists.

## The verifier — sir-factory, deterministic, no LLM

`tools/lab` (a repo-local wrapper) or `sir-factory` (the npm package directly, `npm i -D sir-factory@^0.5.0`; its judge
is rederive's own) is the verifier. The wrapper finds sir-factory via `SIR_FACTORY` (a checkout), the repo's
`node_modules`, or `sir-factory` on PATH, says so plainly when none exists, takes unit NAMES (`units/<unit>`), and sets
the observer feed for you. Called directly, sir-factory takes the unit DIRECTORY (`sir-factory grade units/<unit> …`).

| command | does |
|---|---|
| `prepare <unit> [--n 3] [--real <module>]` | encode the oracle, bind the language file(s), stage clean-room copies, write task cards + `runs/plan.json` |
| `grade <unit> --round N [--cap 3]` | run every emission through the harness, decide quorum, write `runs/decision.json` — `next` is `accept` \| `harden` \| `quarantine` \| `verifier-fault` |
| `void <unit> --lang L --round N --reason '…' [--restore]` | a round the VERIFIER spent (staging/driver fault) does not count against the cap |
| `checkpoint <unit> --step S …` | write `runs/STATUS.json` + append the observer feed — the only way anything but `prepare`/`grade` records progress |
| `validate <unit>` | the SIR family validates on its own (binding, schema, self-consistency, transcription-density lint) |
| `status [--watch N]` | every unit's step, emissions landed, what's next — reads `units/*/runs/STATUS.json` (`sir-factory status-v05`) |
| `doctor` | are the roles this repo names actually registered (`.claude/agents/*.md`), is sir-factory reachable (wrapper only) |

Deterministic means: never asks an LLM anything. It runs real code (the emission, the harness, the oracle
comparison) and reports facts. This is why it is a command, not a skill or an agent.

## The roles — spawn via the Agent tool, never as a raw process unless emitting

- **`rederive:sir-decomposer`** — the only role that reads original source (npm-sighted mode) or a design
  document (GREENFIELD mode, no package). Writes `sir/<unit>.sir` (+ language files, + oracle generator in
  GREENFIELD). Never spawned by the runner — a harden is a REPORT, the architect decides and re-spawns it.
- **`rederive:sir-unit-runner`** — drives `prepare` → spawns N `sir-reemitter-cr` per language, all at once →
  `grade` → reports VERIFIED / QUARANTINED / a harden request. Never writes a contract or an implementation.
- **`rederive:sir-reemitter-cr`** (Read+Write only) / **`rederive:sir-reemitter`** (Write only) — blind
  clean-room emitters. One of N whose outputs are compared for quorum; never see the original.
- Outside a session, `tools/emit <unit> <lang> <i>…` spawns emitters as fresh `claude -p --agent
  sir-reemitter-cr` processes instead (a fresh process always sees `.claude/agents`; refuses if
  `ANTHROPIC_API_KEY` is set — emitter fleets never bill an API key).

**The main agent decides; the roles operate.** Reading a divergence, accepting a harden, ratifying a
contract, freezing a ruling — those are the architect's (the session's, ultimately the requirement-giver's) acts. A role that
finds itself doing one of those STOPS and reports instead.

## `tools/install [--check] [<unit>…]`

Copies an accepted emission byte-exact into the consumer's installed tree (e.g. `crates/<unit>/` for a Rust
game repo) and records `INSTALLED.json` (files + hashes, the primary's SHA, the oracle's canonical SHA, the
round and quorum). `--check` re-hashes every installed unit against its record and against the CURRENT
primary — drift or a stale primary both fail. Never edit the installed tree by hand; edit the contract and
re-emit.

## `rdv reach`, `rdv deny`, `rdv denials` — risk and standing corrections

`rdv reach` reads the project's JavaScript and TypeScript and lists what touches credentials, the network, other
programs, routes, a database or files, the unheld functions first (it does not read Rust). `rdv deny "<what>" --reason
"<the giver's words>" --forbid <pattern> | --protect <paths> | --require-test <file[::name]> | --command "<cmd>"`
records a "no" that every later session is shown and that an edit cannot break; `rdv denials` checks them all. Only
the giver lifts one. Pending questions for the giver live in `RULINGS.md`; the intent contract is checked by showing
the giver each requirement beside the unit that computes it (skill greenfield-quorum, step 6.5).

## `tools/emit` — see Roles above; the out-of-session emitter spawn path.

## Locks — `rdv lock` and friends (deterministic, no LLM; the `lock` and `split` skills are the workflows)

`rdv lock <file> <function> --inputs …` runs a working function over inputs, records its answers as an ordinary v0.5 unit
under `.rederive/units/<unit>/`, and measures how many deliberate breaks those answers catch; the same command on a locked
function adds answers. Bare `rdv` re-runs every lock (exit 1 on a STOP). `rdv relock <name>` lists every changed answer and records
them only with `--accept --reason "<the person's words>"`: a change the person asked for is recorded on their words; one
their request does not explain is never recorded on the agent's judgment. `rdv show [name]` is the dictionary or one receipt.
A lock says "still does what it did", never "is right": it has recorded answers and no rules. Rules and a blind rebuild are
what turn a locked unit into a verified one.

## `rdv <subcommand>` — the CLI wrapper (npm, on PATH)

`rdv init --yes` (bare: the generic frame) or `rdv init --lang rust --type game` (a profile) scaffolds an empty or
existing repo (never overwrites a file it did not write; a bare `rdv init` without a TTY only PRINTS its plan — pass
`--yes`); `rdv doctor [--brief|--strict]` compares the live toolchain (sir-factory, rdv,
plugin versions) against `rederive.lock` and prints OK/DRIFT per row; `rdv claude […]` is the convenience
wrapper (report sir-factory → init if needed → `exec claude`); `rdv check <pkg-or-unit>` re-runs a unit's
held-out oracle against its shipped source, deterministic, no tokens.

## State that lives on disk, not in a transcript

- `units/<unit>/runs/STATUS.json` — the current step. `observer/events.jsonl` — the timeline
  (`SIR_FACTORY_EVENTS_FILE`, set by the wrapper).
- `rederive.lock` (repo root) — the judge lockfile: plugin version, sir-factory version+commit,
  rdv version, toolchain versions, profile. `rdv doctor` is the only thing that compares against it.
- `RULINGS.md` / `HARNESS-FEEDBACK.md` (repo root, profile-seeded) — decisions the giver made on purpose,
  and every place the harness itself got in the way and what changed at the source, with a fixture.

The judged never writes the judge: `sir/`, `oracles/` and `contracts/` are written by the
decomposer role or the architect, never by an emitter or the runner.
