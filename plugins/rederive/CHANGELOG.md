# Changelog — rederive (Claude Code plugin)

One line (or a short list) per released version. A version here MUST match `.claude-plugin/plugin.json`'s
`version` AND the `rederive` entry's `version` in the repo-root `.claude-plugin/marketplace.json` — see
README.md's "Versioning" section for why that pairing is load-bearing, not just bookkeeping.

## 0.7.2

Ships with `rederive` 0.7.2 on npm (the package carries this plugin, so the CLI and the plugin a person gets cannot differ).

- **`rdv reach`**: what touches the outside (credentials, the network, other programs, routes, a database, files), read
  from the project's JavaScript and TypeScript, the functions nobody holds first.
- **`rdv deny` / `rdv denials`**: a person's "no", kept in the project in their words with something that checks it. A new
  PreToolUse hook refuses an edit that breaks one before it lands; every session is shown the standing ones.
- **Node 26.** Node 26 runs TypeScript only by removing its types, so a file with an enum, a namespace that holds values, a
  parameter property or `import = require` cannot be locked as written there. The refusal now says that and what to do.
  The package also says the Node it needs (22.15), where it said 18.20.
- **A normal user is no longer told about sir-factory or the profile init.** `rdv setup` does not look for sir-factory;
  `rdv claude` names it only in a project built on a profile; `rdv doctor` in a project with no `rederive.lock` says
  nothing is wrong, where it said to run `rdv init`; and a session in a project that is not set up is pointed at
  `rdv setup`, where it was pointed at `rdv init --lang <l> --type <t>`.
- **typikon is no longer looked for, reported or wired.** `rdv init`, `rdv setup` and `rdv claude` say nothing of it,
  `rederive.lock` no longer records it (an older lock that does is read and the field ignored), and the rust-game profile
  (now 0.5.2) no longer ships `tools/typikon`, `typikon.yaml` or its Stop hook.

- The `lock` skill covers what real projects have: an async function (what its promise settles to is the answer), a method
  of a class (`Class.method`: a function of the object's fields), and a function inside a component file (move what it decides
  to a plain file, lock that, and `rdv adapt <name> --to react` writes the hook).
- The `lock` skill locks a function that talks to a database or an API with the outside stood in for (`--outside`): against a
  real PostgreSQL over states enumerated from the schema (`--schema`), on replies enumerated from an OpenAPI document
  (`--api`), or on replies written in the inputs file. It says in its report which of the three it was.
- An error is held by its code, never its wording.

## 0.7.1

- `/rederive:config`: a menu over `rdv config` (presets, hardening steps, agents, who may declare a word working).

## 0.7.0

Language drivers. The core (contracts, types, recorded answers, standings, grading) knows no target language; everything
about one language is behind a driver, and a driver is installed on its own.

- `rdv port <name> --lang <language>` works for any language with a driver. The driver supplies the native signature,
  what a builder is told to write, how the result is checked and called, and how a function of that language is
  recognised in source. Rust is the built-in driver; `drivers/python` is the first installable one.
- `rdv driver` lists the languages this machine can port to; `rdv driver add <folder | package>` installs a driver into
  `~/.rederive/drivers/<id>/` (copied, checked before it replaces anything, no dependencies allowed);
  `rdv driver remove <id>`. A driver never comes from the project or from a bundle being checked.
- The process protocol (`cli/lang/process.mjs`): a harness in the target language reads calls and writes answers as the
  canonical tagged trees the answers are stored in, one per line. A process that dies has answered that call by not
  returning, and the rest run in a fresh process; a line that is not the protocol is a wrong answer.
- A named record (`TYPE Fighter = record[…]`) is a real type in the target language. In Rust it is a struct with named
  fields in the words crate's `types` module, generated from the declarations; every word that takes a Fighter takes
  the same Fighter, and there is no width limit. The judge always grades against its own generated copy. An unnamed record is still a tuple of at most 8, and the refusal now says to name it (it used to say to
  narrow the word, which sent an agent off to rewrite 26 signatures).
- A ported word is a module, not a package. A Rust builder writes one file, `<word>.rs`, with no `Cargo.toml` (so it cannot
  bring a dependency); the judge wraps it in a scratch crate of the same shape to grade it. `rdv assemble --lang <language>
  --out <folder>` then builds what a project consumes: one crate (or Python package) holding every graded word unchanged,
  the named types once, and a generated `lib.rs` carrying each word's rules as doc comments. `--check` says whether any
  word in it has been edited since. Struct derives follow the fields (`Copy`, `Eq`, `Hash` where they hold).
- A port's receipt records which driver graded it, its version and its fingerprint.
- The hand-translation check asks each driver which files are its language's and what they define, so it covers every
  installed language.
- An installed driver's id is a language for the validator; a language file for a language with no driver here is refused.

BREAKING
- `rdv port` no longer uses `sir-factory`. It stages its own clean room and grades with this rdv's judge. The staging
  folder moved from `port/rust/<unit>/runs/rust/` to `port/<lang>/`; builders staged before this change must be staged
  again. Ports already graded keep their standing.
- `rdv check` on a bundle still grades only the built-in languages (js, ts, rust).

## 0.6.4

- `rdv port` finds `sir-factory` beside the running node when it is not on the PATH. In a live session an agent's shell
  did not have it, the port was refused, and the agent went back to translating by hand. The refusal now says a missing
  tool is a reason to stop and tell the person, not to translate by hand.

## 0.6.3

- A held word written in Rust by hand is found and reported to the agent: right after the shell command or edit that
  wrote it (the after-edit hook now also sees shell commands that mention Rust), and at the end of the turn. A word with
  a graded port is not reported. Found necessary in a live session: an agent told in its instructions not to translate
  by hand did so anyway.

## 0.6.2

- Full mode's session instructions describe named types too. Before, only vibe mode's did.

## 0.6.1

- The session instructions say how to port: `rdv port <name> --lang rust` for each word, never a hand translation, and
  what to do when a word is refused. Before, porting was pointed at the package-rederivation skill.

## 0.6.0

SIR v0.6, first part: named types and exact records.

- `TYPE Name = <type>` declares a shape once, in a file under `types/`. A contract's `SIG` refers to it by name
  (`f: Fighter`). The tool stamps the declaration into every unit that uses it, so a unit stays self-contained and its
  fingerprint covers the type. `rdv types` lists the types and the words that use each.
- A record is exact. A declared field that is absent is no longer read as `none`, and a field the type does not declare
  is no longer dropped: either one puts the call outside the type, and the receipt says how many and why.
- A signature that most of a word's recorded calls do not fit is refused.
- A changed type stops every word that uses it until each is recorded again. `rdv status` reports it once per type,
  with the words affected.
- `rdv port` gives sir-factory a copy with the type written out, since the shipped factory reads SIR v0.5.

Not in this part: a named type as a shared struct in Rust (the harness still carries a record as a tuple of at most
eight values).

## 0.5.36

- `rdv port`: a record or list result gets its real Rust type (a tuple in declared field order, by the judge's table);
  before, it was written as `null`. A signature with a record wider than the eight values the Rust harness can carry is
  refused, with the advice that a word should take the fields it needs. A `json` nested inside a typed record no longer
  blocks a port; a top-level `json` still does.

## 0.5.35

- `rdv port <name> --lang rust`: the same word in Rust. It writes `<unit>.rust.sir` from the word's typed signature (the
  judge's own type mapping; a Rust keyword used as a parameter name gets a trailing underscore) and stages independent
  builders with `sir-factory`, which type-checks their crates and grades them on the held-back answers.
  `rdv port <name> --lang rust --grade` records the result on the word. A word with an untyped signature is refused.
- A unit's other language files are rebound when its primary changes.

## 0.5.34

- The shape of the code is checked without being asked. When a session starts, what already fits no shape is noted as the
  starting point; at the end of each turn the agent is told, once per function, about anything that turn added or made
  worse: functions that fit none of the three shapes, and small deciding functions that nothing holds. This replaces the
  "logic in no word" notice. The starting point is kept outside the project.
- `rdv status` reports how many functions outside the dictionary fit none of the shapes.
- The session instructions describe the three shapes and say to work top down.

## 0.5.33

- The words layer of 0.5.32 is withdrawn. A game's whole tick was rewritten with it and played identically, but ran
  about 2.4 times slower: binding arguments by name and threading one record through every step costs at run time.
  `rdv words` is gone. `rdv glue --shape` stays, and still recognises `seq(a, b, c)`.

## 0.5.31

- `rdv glue --shape` (a prototype): each function outside the dictionary is held against three shapes. It decides (a
  leaf: at most `--max` decisions, 6 by default, calling nothing else of the project), it composes (calls the project's
  words and decides at most once; `seq(a, b, c)` is recognised as a list of words), or it touches the outside (keys,
  screen, clock, randomness) and decides at most once. A function that fits none is listed with why. Exit 1 if any.
- Test folders are no longer counted as logic in no word.

## 0.5.30

- Questions from builders and adversaries are the coding agent's to answer. They become **points** on the word:
  `rdv questions <name>` lists them and `rdv settle <name> --answers <file>` records an answer for each, which must name
  a line that exists in the contract (a rule, `ENVELOPE`, `SCOPE`, `TABLE`, …). A point no line answers gets a rule added
  for it, marked `EARNED`; a contract that only gains `EARNED` rules keeps its build and its adversarial passes.
- A word is not a `CANDIDATE` while a point is open.
- Only a point marked for the person reaches them, as one plain question. `rdv accept` lists those and waits for an
  answer (or `--as-is`); it no longer reports a count of unread questions.

## 0.5.29

Found in the first full session a Sonnet agent ran on the authored-contract format:

- A rule written `R1: …` is taken as `R1 …`. Before, the whole contract was refused with `E_LEGACY_COLON`.
- "Logic added this turn" is now measured from the start of the session. Before, the starting point was taken at the end
  of the first turn, so a project built in one turn was never told about any of its logic outside the dictionary.

## 0.5.28

- A word's contract is now a SIR primary file the author writes, not a rules file compiled into one. The tool stamps the
  lines it owns (`UNIT`, `KIND`, `STATE`, the `ORACLE` line, its own `NOTE`) and fills a line only where the author left
  one out; order, wording and wrapping are kept. The stamped text is written back to the author's file: one contract.
- `FIDELITY` and `ANCHOR` are the author's to state. A word with no authority named is anchored to its own code and says so.
- Each authored word gets its language file (`<unit>.js.sir`: `LANG`, `PRIMARY-SHA256`, the native `SIG`, `ABI`, and the
  widening when answers were recorded outside the abstract types). A hand-edited one is kept; only its binding moves.
- Contract debt is a set of coded lints in the validator (`W_UNTYPED_SIG`, `W_NO_ENVELOPE`, `W_SELF_ANCHOR`,
  `W_OVERSIZED_RULE`, `W_PROSE_TABLE`, `W_UNSTATED_TEXT`, `W_DUPLICATE_DATA`, `W_UNEXERCISED_ROW`), asked for with
  `debt: true`. `W_UNEXERCISED_ROW` is a table row no recorded answer reaches.
- What builders were unsure about stays on the word as open points, and counts as debt until the contract changes.
- A unit written this way was taken by `sir-factory prepare` and graded `accept` by `sir-factory grade` unchanged.

## 0.5.27

- A rules file is now a flavor of SIR. Besides rules (one per line, or `R1 R2 …`; an indented line continues the one
  above) it may carry `SIG`, `ENVELOPE`, `DESCRIPTION`, `PINNED`, `TABLE`, `INVARIANT`, `SCOPE` and `DEPENDS-ON`, written
  exactly as in a full contract. They roll up into the unit's `.sir` unchanged and are read by the strict validator.
- A `SIG` line with real types records the word's answers again under those types.
- Contract debt: `rdv show <name>` and `rdv status` list what a draft's contract still lacks (untyped signature, no
  envelope, a rule that says several things, a table written as prose, wording in the answers that no rule states, the
  same data in two words). `rdv build` refuses a contract with debt unless given `--loose`, and the receipt then says so.
- Builders are asked to write down what was unclear; `rdv build --grade` shows it.
- A `#` inside a word in a rule (`1#2`) is no longer rewritten.

## 0.5.26

- The end-of-turn held-out check no longer asks the verifier about a word the recorded answers already caught (a STOP):
  the agent has been told, and a check was being spent to learn nothing.

## 0.5.25

Found in the first live session with the verifier set up:

- A helper that a word's own file keeps to itself (not exported) counts as part of the word, not as logic in no word.
  Before, tidying a word into helpers drew a notice, and the agent folded the helpers back in.
- The held-out check now runs even when the same turn drew a glue notice, and again on what the agent did in answer to
  a notice. Before, a glue notice suppressed it for the whole turn.
- Each word is checked at most three times between commits; after that the agent is told the check is used up and must
  tell the person. A yes-or-no that can be asked without limit can be searched against.

## 0.5.24

- `rdv setup --verifier <url>` remembers a held-out verifier (the token stays in its file). After it, `rdv replay` with no
  arguments asks the verifier about every held word against the last commit.
- Sessions are told to run the held-out check before reporting a change that was meant to keep behaviour.
- At the end of a turn, a held word whose file changed since the last commit while its recorded answers did not is
  checked with the verifier automatically, once for each version of the file. A NO goes back to the agent.

## 0.5.23

- `rdv replay <base> --remote <url>`: the audit judged by a verifier elsewhere. It holds the seed, draws the cases, and
  answers yes or no per word; no case, count or id comes back. `infra/verifier/` has the service: a judge and a runner
  (two small Lambda functions), a local copy for trying it, and a deploy script.

## 0.5.22

- `rdv replay <base commit>`: a differential audit. Each held word is run as it was at the base commit and as it is now,
  on hidden cases drawn from a secret seed (`--seed` or `RDV_REPLAY_SEED`; a one-time seed if none is given), and what
  changed is reported. `--coarse` shows counts and salted case ids only, for an agent. Nothing is stored: the base commit
  is the oracle.

## 0.5.21

- The spec moves with the behaviour. On a word with written rules, `rdv relock --accept` is refused unless it is given
  `--rules <file>` holding rules that actually changed. The person's words stay as the reason.
- A lock remembers the rules file it was recorded from. If that file no longer says what was recorded, the word is in STOP
  until it is recorded again (`rdv lock <name> --rules <file>`). Rewrapping a rule is not a change.
- `rdv glue` lists the logic that is in no word: every function outside the dictionary, by how much it decides and
  calculates. `rdv status` shows the total beside what the words hold.
- At the end of a turn that added logic outside the dictionary, the agent is told once, by function, and must either make
  it a word or name it in its report as glue.

## 0.5.20

- The dictionary gives each word its types, what it is for and example calls. For a word recorded without `--sig`, the
  types are read off its visible recorded answers and marked "types seen"; a declared signature is shown as declared.

## 0.5.19

- Rules written as paragraphs (a blank line between them) are separate rules. Before, a rules file with no numbering
  was read as one long rule.
- A draft recorded without `--about` takes its first rule's opening sentence as its description.

## 0.5.18

- Vibe mode (`rdv setup --mode vibe`, or `--here vibe` for one project): the session splits a feature into named words,
  writes a few rules for each, has one subagent write each word from its rules, and records it as a DRAFT.
- DRAFT standing: `rdv lock <file> <function> --rules <rules.txt> --inputs <inputs.json>`. Held to what it does; says
  NOT VERIFIED. `rdv lock <name> --rules <rules.txt>` writes rules for a function that is only locked.
- `rdv build <name>` with no `--into` hardens a draft or a locked function where it stands: independent builders work
  from the rules, and if two match every held-back answer the existing file stays and the word becomes PENDING.

## 0.5.17

- `rdv status` counts functions held as they are (locked, no written rules) apart from words built to rules but not
  hardened (pending, candidate) and hardened words (accepted, verified).
- `rdv status --require candidate|accepted|verified [--under <path>]` is a release gate: exit 1 and a list of what falls
  short. A locked function never meets it.

## 0.5.16
- **A built word is no longer called verified just for building** (Lane's ruling, 2026-11-10, after two experiments in
  `experiments/v06-*`: five independent readers of an ambiguous document agreed with each other and were all wrong, and 26
  real answers fixed all of them). Every recorded answer now carries its source, and the receipt lists the sources like
  references. A word judged only on weak sources stands as PENDING, which is not verified; an adversarial pass
  (`rdv challenge`) makes it a CANDIDATE; only a person makes it ACCEPTED (`rdv accept <name> --by <who>`), which locks its
  rules. VERIFIED is kept for words with outside evidence: an implementation that was run, real answers someone supplied
  (`--anchors … --cite …`), or a construction. `greenfield-quorum` says how to state a source truthfully, to ask the person
  for real answers first, and never to run `rdv accept` for them. The standing brief says the same.

## 0.5.15
- **`rdv build`: the mechanical half of a verified part is a command, not something each agent reinvents.** In a live run
  the agent got the decisions right, then wrote its own grader, kept no contract, edited the winning file after grading,
  and left `rdv` knowing nothing about the result. `greenfield-quorum` steps 7 to 11 now use three commands: `rdv lock
  <reference> <fn> --name <leaf>` records the answers from the chosen reference; `rdv build <leaf> --rules … --into …`
  writes the rules into the contract and stages a clean room per builder; `rdv build <leaf> --grade` grades with the one
  judge, installs the winner byte for byte and marks the word VERIFIED. An edit to the installed file takes it back to
  locked, visibly. The skill no longer copies the recorded answers into a second test suite, and says what to do when
  `typikon` is not installed.

## 0.5.14
- A lock taken before a change must include the cases that change is about. In a live run the agent locked every weekday
  except the one it was about to change, so nothing tripped, nothing needed recording, and the receipt carried no trace
  that Friday had ever behaved differently. The standing brief and the `lock` skill now say so.

## 0.5.13
- **A change the person asked for is recorded on their words, not held up for a second permission** (Lane's ruling,
  2026-11-10). Before, every STOP ended with "keep the new behavior, or undo?", so any requested change to behavior made the
  agent ask permission for the thing it had just been told to do. Now: if EVERY changed answer is one the request calls for,
  the agent records it (`rdv relock <name> --accept --reason "<their words>"`; the reason is required and stays on the
  receipt) and reports which answers changed. If any changed answer is not explained by the request, nothing is recorded:
  it is a mistake to fix or a question to ask. A refactor or split that changes any answer is always a mistake. `rdv relock`
  now lists every changed answer so the whole change can be judged. The standing brief, the `lock` skill and all three hook
  messages say the same thing.

## 0.5.12
- The lock commands are two verbs and two views (needs the matching `rdv`): `rdv lock` (new, or more inputs for a locked
  function), `rdv relock`, bare `rdv` (where the project stands) and `rdv show [name]` (the dictionary, or one receipt).
  No signature to write, and a lock measures its own strength, so the `lock` and `split` skills lose a step each and no
  longer teach the type vocabulary. The older spellings (`locks`, `lock-add`, `strength`, `receipt`, `dictionary`) still
  work and are no longer taught.

## 0.5.11
- `bin/rdv`: a launcher on the session shell's PATH that hands over to the `rdv` that `rdv setup` recorded, so a machine
  with no `rdv` of its own still has one in a session. A plugin's `bin/` comes AFTER the machine's own PATH (measured), so
  an older global `rdv` still answers first; for that case the session-start brief now names the exact command to run
  instead. A session is never told to use a command that does not work on the machine it is on.

## 0.5.10
- The lock hooks try every `rdv` the machine offers (the project's own, a `rederive.lock` path, the one `rdv setup`
  recorded, PATH) and the first that knows `lock-hook` answers. An older copy earlier in the list is skipped, never obeyed:
  a project that pins rederive 0.5.x used to switch the hooks off for itself and be told, falsely, that it had locked
  functions. Found on the first real `rdv setup`.
- `tests/session-start.test.mjs` no longer reads the machine's real `~/.rederive` (it failed on any machine that had run
  `rdv setup`).

## 0.5.9
- **Lock what works** (the start of the v0.6 front door; needs an `rdv` that has `rdv lock`, and Node 22.15+). Two skills:
  `lock` holds a working function to what it does today (`rdv lock` runs it over inputs, records the answers, and any
  edit that changes them is a STOP), and `split` breaks a large locked function into named parts, proves the split
  against the lock, and locks each part from the real calls the parent makes. Both speak in plain words: locked, recorded
  answers, changed.
- Three hooks through one wrapper, `hooks/locks.mjs` → `rdv lock-hook`: SessionStart hands the agent the whole project
  dictionary (every locked word, with "reuse before you write"); PostToolUse checks a locked file right after an edit;
  Stop checks once more before the turn ends, because an edit made through the shell never passes the edit hook. The
  wrapper is silent without locks, without `rdv`, or with an `rdv` too old to know `lock-hook` (its usage text never
  reaches a session). `tests/locks-hook.test.mjs` holds that.
- **Set up once.** After `rdv setup`, SessionStart gives every session the method as a short standing instruction, in any
  project, with no `rdv init` and nothing written into the repo. The hooks run the `rdv` that setup recorded in
  `~/.rederive/config.json`, ahead of whatever is first on PATH. A project's own `.rederive/config.json` (`rdv setup --here
  off`) silences all three hooks there.
- SessionStart no longer tells a project that only has locks (no `rederive.lock`) to run `rdv init --lang … --type …`.

## 0.5.8
- Every `sir-factory` version pin reads 0.5: `sir-unit-runner` (≥ 0.5.0, was ≥ 0.4.0 — the number that read as "the
  v0.4 loop") and the rust-game profile's CLAUDE section (`sir-factory@^0.5.0`; profile 0.5.1).
- `sir-verify` no longer names `sir-factory-runner` (an agent this plugin never shipped): the roster entry is
  `sir-unit-runner` for the v0.5 loop, and Step 2 says plainly that it walks the LEGACY single-file loop
  (SIR v0.2–v0.4) and points v0.5 units at `sir-unit-runner` + the `tools` skill. A full v0.5 rewrite of the skill is
  still to do.

## 0.5.7
- **sir-factory is renumbered 0.4.0 → 0.5.0 with no code change**: its major.minor now tracks the SIR spec version it
  targets (0.5.x builds v0.5 units; the legacy loop inside still builds v0.2–v0.4 units). "sir-factory 0.4" next to
  rederive 0.5.x / plugin 0.5.x / spec v0.5 read as "the v0.4 loop" and convinced a context-free agent the v0.5 loop
  was not on npm. The tools skill now pins `sir-factory@^0.5.0`.

## 0.5.6
- The public v0.5 loop is **sir-factory** (npm `sir-factory` ≥ 0.4.0); the private SIR v0.5 lab (`@rederive/lab`) is not
  published and nothing here depends on it any more. The runner role is renamed `sir-lab-runner` → **`sir-unit-runner`**
  and drives `sir-factory prepare / grade / checkpoint / void` (same contract: one unit, N `sir-reemitter-cr` per language
  from the task cards, never a decomposer, report-then-act, round cap, artifacts confirmed on disk before grading,
  out-of-cleanroom replies quoted). A consumer whose CLAUDE.md names `rederive:sir-lab-runner` re-runs `rdv init`.
- rust-game profile: `tools/lab` / `tools/emit` call sir-factory (resolved from `SIR_FACTORY`, the repo's `node_modules`,
  or PATH; missing → a plain `npm i -D sir-factory@^0.4.0` hint, exit 3); `tools/lab status` is `sir-factory status-v05`,
  `validate` is `sir-factory validate`; the observer feed is `SIR_FACTORY_EVENTS_FILE`. `profile.json` requires
  `sir-factory@^0.4.0`. The CI seal installs `sir-factory` from npm (pinned by `rederive.lock`'s `factory.version`, else
  `^0.4.0`) and fails closed until 0.4.0 is published. `verify-changed` reports an unreachable verifier as such, not as a
  stale binding.
- `/rederive:status`, `/rederive:doctor`, `/rederive:init`, the `tools` skill, the decomposer (bind / validate /
  encode-oracle via sir-factory; v0.5 exemplars from `examples/v05/`) and the READMEs say sir-factory where they said the lab.

## 0.5.5
- v0.5 currency, no contract changes: the rust-game profile's `tools/lab` / `tools/emit` resolve the lab from `SIR_LAB` or
  the `sir-lab` on PATH (no `~/sir-lab/v05-lang` default) and say plainly when neither exists; `tools/typikon` uses the
  `typikon` on PATH or a `TYPIKON` checkout (no `~/typikon` default) and its advisory `stop-hook` passes with a one-line
  note when typikon is absent; the CI seal fails closed with a plain reason when `@rederive/lab` cannot be installed.
- `/rederive:init` runs `rdv init --yes` (a bare init off a TTY only prints its plan); the `sir-decomposer` OUTPUT rule
  says a v0.5 SIR carries NO comments (`#` is `E_COMMENT`, which `rdv check` now enforces) and marks `minimal.sir` /
  `complex.sir` as v0.4-register density calibration; `@rederive/lab` and typikon are named as not yet published.

## 0.5.4
- `examples/v05/*.{js,ts,rust}.sir` re-bound: `PRIMARY-SHA256` now hashes the primary's canonicalText (a formatting-only
  normalization) instead of its canonical print, which under-covered the primary (found by rederive's re-derivation of its own
  binding hash, selfhost/units/canonical_print). Contracts unchanged.

## 0.5.3
- v0.5 exemplars re-proven for the SIR v0.5 Phase 1 gate, fresh blind 3/3 in js, ts and rust each:
  `examples/v05/min_indent.{sir,js.sir,ts.sir,rust.sir}` (new: the minimal exemplar's unit re-cut cold into the v0.5
  register, round 1, cross-verified 2000/2000) and `get_rgb.sir` + `.rust.sir` refreshed to the hardened primary (R9
  signed zero, EARNED round-1 heldout v7; R5 percent alpha as x 0.01; 3 rounds, cross-verified 2000/2000).

## 0.5.2
- profile no longer ships its own test fixture (#15): `rdv init` copies everything under
  `profiles/rust-game/` verbatim into a consumer repo, so `profiles/rust-game/tests/profile-hooks.test.mjs`
  was landing as a stray `tests/profile-hooks.test.mjs` in every real consumer. Moved to
  `plugins/rederive/tests/profile-hooks.test.mjs`, alongside the plugin's other tests; nothing under
  `profiles/rust-game/` is a test file any more.

## 0.5.1
- SessionStart hook probes `rdv` instead of trusting it by name — never prints raw usage/help text into a
  session's context when a stale binary is resolved, and prints exactly one line either way (#12).
- `.rederive/guard-contracts.mjs` (rust-game profile): the landed-emission deny is per-file, not
  per-directory (a two-write Rust emitter landing `Cargo.toml` then `src/lib.rs` no longer gets its second
  write denied), and now matches single-file js/ts emissions (`emit_1.mjs`, `emit_2.ts`), not just
  directory-shaped rust crates.
- `.rederive/verify-changed.mjs` (rust-game profile): no longer prints a false FAIL for a changed product
  crate (`sim`, `shell`, `bots`, `tube`) that was never installed as a unit — only a real unit's crate is
  checked.
- `CLAUDE.section.md` (rust-game profile): new "What is enforced vs advisory" section stating plainly what
  the guard can and can't see.

## 0.5.0
- Initial ship: the `rederive` marketplace + plugin move the Claude-side kit out of the legacy
  `sir@sir-toolkit` plugin — roles (`sir-decomposer` with GREENFIELD mode, `sir-reemitter`/`-cr`,
  `sir-lab-runner`), skills (`greenfield-quorum`, `sir-verify`, `preflight`, `tools`), commands
  (`/rederive:init`, `/rederive:doctor`, `/rederive:status`), a SessionStart hook, v0.5-register examples,
  and the `rust-game` profile extracted from a real Rust game repo.
