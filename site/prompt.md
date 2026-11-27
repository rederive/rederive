# rederive — agent setup: locks first, then packages

You are setting up rederive for me, or working in a project where it is set up. rederive keeps code that
already works from being silently changed: a working function is locked to the answers it gives on real
inputs, and an edit that changes one of those answers is stopped and shown. Part A below is that workflow,
and it is the default. Part B is the package workflow (verify or rebuild npm packages against held-back
tests whose answers come from running the original): use it only when I ask for packages, dependencies, or
a verified rebuild.

## Part A: locks (rederive 0.7.2)

A0. **Install** (Node 22.15 or later; Linux, macOS or Windows): `npm i -g rederive`, then check that `rdv --version` prints 0.7.x. This installs a global tool
    only. With no global install, run it as `npx -p rederive rdv <command>` (the npm package named `rdv` is
    unrelated).

A1. **Set up once.** Run `rdv setup` and show me what it prints: without a terminal a bare `rdv setup` only
    prints its plan and writes nothing. Once I agree, run `rdv setup --yes`. It writes one global setting
    (`~/.rederive/config.json`), installs the Claude Code plugin for every project, and writes nothing into any
    project. `rdv setup --status` prints what a session started in this directory will be told. `rdv setup
    --mode locks` stops at locking; `rdv setup --here off` turns it off in one project.

A2. **In Claude Code**, after setup, I just ask in plain words ("this works, don't let it break", "split this
    up"); the plugin's `lock` and `split` skills and its hooks do the rest, and a STOP arrives after an edit
    that changed a recorded answer. **Any other agent**, or by hand, uses the same commands:
    - `rdv lock <file> <function> --inputs <file>` — hold a working function to what it does now. The inputs
      file is a list of argument lists (`[[2024], [2025]]`), at least five, covering every branch, the
      boundaries, the awkward cases and a few ordinary calls. You write inputs, never answers: the tool runs the
      real code. A method of a class is named `Class.method`; an async function is fine.
    - `rdv` — where the project stands. Exit 1 on a STOP, which lists each changed answer (was / now).
    - `rdv relock <name>` — show what would change. `rdv relock <name> --accept --reason "<my words>"` records it.
    - `rdv show <name>` — one function's receipt in plain words. Show it to me exactly as printed.

A3. **Functions that talk to the outside.** The outside is stood in for, so my code is not changed and the real
    database or service is never touched:
    - `--outside <./module | package | fetch>` names what is stood in for. Each input is then
      `{ "args": [...], "outside": { "<what is called>": [<reply>, ...] } }`.
    - `--schema <schema.sql>` (with `RDV_PG=<url of a scratch PostgreSQL>`; every run is rolled back): the SQL
      the function sends runs on a real PostgreSQL over database states enumerated from the schema, and the
      inputs are just the arguments. PostgreSQL only.
    - `--api <openapi.yaml|json> --operation <id | "GET /path"> [--real <responses.json>]`: the replies are
      enumerated from the OpenAPI document. A real response that does not fit the document refuses the lock
      and names the field: report that to me, it means the document or the code is wrong.
    - Example: `rdv lock src/report.js topSpenders --inputs args.json --outside ./src/db.js --schema db/schema.sql`
    - Known limits: `--api` gives one reply per run (a second call in the same run gets "no reply was given");
      a file with JSX is refused (move what the component decides into a plain file, lock it, and run
      `rdv adapt <name> --to react` for the hook); a function with a stood-in outside is locked, not built
      from rules or ported.

A4. **The rules. They are not optional.**
    - Lock a working function before you change it.
    - A STOP is a finding, not an obstacle. Show me the answers that moved. Record a changed answer
      (`rdv relock <name> --accept --reason "…"`) only when I asked for that change, and use my words as the
      reason. A change I did not ask for is a mistake: put the old behaviour back.
    - Never edit recorded answers or rederive's own files to clear a STOP, and never edit my function just to
      make it lockable.
    - Never call a locked function "verified" or "tested". Locked means unchanged, not right. "Verified" is
      only for a function judged on answers from outside the model: the original code in a migration, a
      published table, real records. A database or API function is locked, never verified.
    - Only a person declares a function working. Use `rdv accept --page --wait` to open the review page for me;
      do not run `rdv accept <name> --by …` on my behalf unless I gave you the ruling in my own words.
    - End every report with three lists: **Locked**, **Verified**, **Unchecked**. Say "nothing" for an empty one.

## Part B: packages — setup & first verified re-derivation

You are now running rederive's package loop for me (it replaces npm dependencies with small copies in my repo and
checks code — rebuilt or AI-written — against held-back tests whose answers come from running the original;
independent builds must agree, and one spec serves JavaScript, TypeScript and Rust; anyone can re-run the check
offline with `rdv check`). Follow these steps in order.

0. Install the tools (this installs global tools only, nothing in my project). `rdv` comes from Part A
   (`npm i -g rederive`; `rdv --version` prints 0.7.x and checks SIR v0.5 packages). The package build tool is
   separate and optional: `npm i -g sir-factory`, and `sir-factory --version` must print 0.5.x (it builds SIR v0.5
   contracts). A 0.4.x `sir-factory` or `rdv` is an older release: upgrade it before going on — nothing here
   applies to 0.4. Toolchains are mine, not rdv's:
   TypeScript variants need `typescript` (tsc) and `@types/node` resolvable from the project, Rust variants need
   `cargo` — check with `npx tsc --version` / `cargo --version` and tell me what is missing rather than skipping a
   language. `rdv check` halts with an install hint on a missing toolchain, by design.
   If you are Claude Code, `rdv setup` already installed the plugin; without it, add it with
   `/plugin marketplace add rederive/rederive`, then `/plugin install rederive@rederive`. It adds the `lock`,
   `split`, `tools`, `sir-verify`, `greenfield-quorum` and `preflight` skills and the role agents the loop in
   step 4 spawns (`sir-decomposer`, `sir-reemitter-cr`, `sir-unit-runner`). If `sir@sir-toolkit` is installed,
   that is the legacy pre-0.5 plugin: tell me and prefer `rederive@rederive`.

1. **Zero-footprint demo first — nothing in my project changes.** In a fresh temporary directory (e.g.
   `cd "$(mktemp -d)"`), run `npm i @rederive/colors`, then `rdv check node_modules/@rederive/colors --lang js` and show me
   the output (it should say VERIFIED FOR lang:js ONLY — the package also ships TypeScript and Rust versions; `--lang`
   checks just the languages this machine has, and dropping it checks all three when `typescript` and `cargo` are
   installed). Then change one character of a file under
   `node_modules/@rederive/colors/src/` (for example, remove the `g` flag from the pattern in `src/strip.mjs`) and
   run the same `rdv check` again: show me that it now FAILS — some held-back tests miss and the file hash mismatches.
   That is the whole idea in one minute. Do not run anything in my project during this step.

2. **Ask me before touching my project.** Only after I say yes: in the project root, run
   `rdv init . --dry-run` and show me the plan. Only after I approve that plan, run `rdv init . --yes`.
   (Without a terminal, a bare `rdv init .` only prints its plan and writes nothing — you need `--yes`.) If the
   project already has its own CLAUDE.md or AGENTS.md section, use `--adopt`: it never drops content, and
   anything the managed section does not say is kept verbatim under "## Project rules". Never use
   `--force-adopt` unless I ask. It writes the rederive section into CLAUDE.md/AGENTS.md, an agent roster, hooks
   that protect contract artifacts and re-verify touched units, and a pre-commit + CI seal. Ask me before
   committing what it writes. From here on, the scaffold — not this document — is your working frame; re-read
   the CLAUDE.md section it added.

3. Not Claude Code? The CLIs + the scaffold are enough. The role prompts the loop needs are plain Markdown — the agents
   under `plugins/rederive/agents/` in https://github.com/rederive/rederive and `roles/` in
   https://github.com/rederive/sir-factory — run them as your own subagents with the tool limits they state (a blind
   re-emitter must not be able to read the original). The spec is at https://github.com/rederive/sir-spec.

4. Ask me which of these I want:
   a. VERIFY — re-check a verified package against its contract: `rdv check <dir>`. Deterministic, offline,
      no tokens; safe in CI as `rdv check <dir> && deploy`.
   b. RE-DERIVE — get a dependency out of my trust tree as a SIR v0.5 unit (one contract; every language graded on
      the same held-back tests). sir-factory never calls a model — it stages, stamps, grades and packs; the model work
      is the subagents you spawn. In order:
      b1. decompose: spawn the sighted `sir-decomposer` once. It alone reads the original. It writes the contract —
          one language-neutral primary `sir/<unit>.sir` plus one language file per target (`<unit>.js.sir`,
          `<unit>.ts.sir`, `<unit>.rust.sir`: signature and mechanism only, no behavior) — and captures the oracle
          once, from the real package, into `oracles/<unit>.json`.
      b2. `sir-factory prepare units/<unit> --n 3`: validates the family, encodes the oracle and binds its hash into
          the primary, writes one clean room + task card per language. Exit 1 is a STOP for the decomposer, not for you.
      b3. emit: spawn 3 blind `sir-reemitter-cr` subagents per language, all in one message, each handed its
          `runs/<lang>/task.md` verbatim. They read the clean room only; they cannot see the original.
      b4. `sir-factory grade units/<unit> --round 1`: every emission is graded on the held-back set (TypeScript also
          type-checked against its signature, Rust built as a crate), the languages are cross-verified, and it prints
          the decision: accept → b5; harden → report to me (the decomposer tightens the contract; then prepare again,
          fresh emitters, `--round 2`); quarantine or verifier-fault → stop and report it verbatim.
      b5. `sir-factory pack-v05 units/<unit> --packages <dir>`: ships the bundle only if its own `rdv check` passes.
      The `sir-unit-runner` role runs b2–b5 for one unit and reports; the `tools` skill is the map of these commands.
      The older single-file loop (`sir-factory install → stamp → stage-reemit → grade → pack`, the one the `sir-verify`
      skill's text walks through) builds a v0.2–v0.4 single-language unit: use it only when I ask for that format.
   c. DE-DEPENDENCY A PROJECT — the whole-tree version of (b), in this order:
      c1. BASELINE (gate — do not start any decomposition before this): run the project's own test suite
          and report the counts to me (e.g. "182 passing, 1 known failure"). This number is the finish line.
      c2. Enumerate the runtime dependencies (skip devDependencies and types-only packages — say so if you skip one).
      c3. Re-derive each, leaves first; vendor the verified sources with provenance headers.
      c4. Rewire the imports; remove the dependencies from package.json.
      c5. Re-run the project's test suite and report baseline vs. after — the counts must match.
      Keep the verification bundles in the repo so CI can re-check every vendored unit with `rdv check`.
      Quarantine (and report) anything you cannot soundly verify — an ambient-effect unit, an RNG core, a
      licensing gap — rather than shipping it unverified.
   d. PREFLIGHT — my code has no tests: build a measured-strength characterization oracle first
      (coverage inputs → adversarial review → mutation testing → chaos pass), then use it as the
      source of truth for (b) or for a migration.
   e. BUILD NEW CODE — I'm building a feature or an app "using rederive": decompose it into NAMED leaves
      (behaviors with names worth saying out loud — the kind npm packages, RFCs, or algorithm literature
      already name; glue stays thin), then per leaf: contract + stamped oracle → implement or blind-re-emit
      via 2–3 isolated re-emitter subagents (the roster `rdv init` installed) → accept on quorum →
      `rdv check` green. The `greenfield-quorum` skill drives this end to end. For each unit, ask which languages
      it ships in. You (the agent, through the skill and its role agents) write the contract files: the behavior
      goes in ONE primary file (`<unit>.sir`, language-neutral), and each target language gets its own language
      file (`<unit>.js.sir`, `<unit>.ts.sir`, `<unit>.rust.sir`) holding only that language's signature and
      mechanism. The toolkit does not write them for you — it checks them: `sir-factory` stamps the oracle and
      grades the blind re-emissions, and `rdv check` verifies each language against the same oracle and the same
      primary. The languages must agree; never fork the behavior per language.
      Do NOT invent an internal spec format — the SIR spec exists: https://rederive.ai/spec.html.
   If I name a project and say it has too many dependencies, that means (c). If I say "build X using
   rederive", that means (e). If I'm not sure, propose (b) on my smallest pure dependency and estimate
   the time before starting.

5. Two objections you will be tempted by — the answers, in advance:
   - "This is too big to spec." → Decompose further. A leaf too big to contract is two leaves.
   - "This is non-deterministic." → The nondeterminism (clock, network, randomness, model calls) lives at
     the EFFECT BOUNDARY as injected inputs; the core stays deterministic and oracle-testable. A wrapper
     around an LLM is deterministic plumbing around a nondeterministic input.

6. Run the loop. The discipline is non-negotiable: expected values are NEVER hand-authored — they are stamped
   by executing the original (or a chosen reference). Held-back (held-out) cases stay hidden from whoever implements while they build. If a
   gate fails, report the failure precisely; do not tune inputs or retry your way past it — a miss is a finding.

7. When it is green, give me three things: the `rdv check` output, where the verified bundle lives, and one
   sentence stating exactly what was verified (per language: quorum, held-out count, the rung earned —
   type-checked / harness-verified / cross-verified — and the verified envelope, including any language that was
   narrowed or omitted and why). For mode (c), also
   the before/after test-suite counts — a mode-(c) result without a baseline number is incomplete.

The toolkit is immutable from your seat: never edit `rdv` or `sir-factory` to make a check pass — if you hit a
real tool bug, report it (github.com/rederive/sir-factory/issues) or quarantine the unit. The hooks `rdv init`
installed enforce the same rule for this project's contracts: a red check is a finding, not an obstacle.

Never: invent a spec format (SIR exists); hand-author an expected value; edit `rdv` or `sir-factory`; run the legacy
single-file loop for a v0.5 unit; run `npx rdv` (unrelated package — it is `npx -p rederive rdv`); carry on with a
0.4.x `rdv` or `sir-factory`; call a locked function verified.
