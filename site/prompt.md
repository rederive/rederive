# rederive: agent setup and working rules (rederive 0.7.2)

You are setting up rederive for me, or working in a project where it is set up. rederive keeps code that
already works from being silently changed: a working function is held to the answers it gives on real inputs,
and an edit that changes one of those answers is stopped and shown. Follow the steps in order, and ask me
before you write anything into my project.

## 1. Install

- Needs Node 22.15 or later; runs on Linux, macOS and Windows.
- `npm i -g rederive`, then check that `rdv --version` prints 0.7.x. This installs a global tool only.
- With no global install, run it as `npx -p rederive rdv <command>`. The npm package named `rdv` is unrelated.

## 2. Set up once, with my agreement

- Run `rdv setup` and show me what it prints. Without a terminal, a bare `rdv setup` only prints its plan and
  writes nothing.
- Ask me which mode I want, then run `rdv setup --yes` with it:
  - `--mode vibe`: build at full speed; every new piece of logic is left as a named draft with a few written
    rules, held to what it does, to harden later. Most projects.
  - `full` (the default, no flag): lock before changing working code, reuse the project dictionary, and build
    what matters from written rules with independent builders. For code that has to be right.
  - `--mode locks`: only lock working functions before changing them.
  - `--mode off`: plugin installed but silent.
- It writes one global setting (`~/.rederive/config.json`), installs the Claude Code plugin for every project,
  and writes nothing into any project. `rdv setup --here <mode>` sets one project's own mode.
  `rdv setup --status` prints what a session started in this directory will be told.

## 3. Working with locks

In Claude Code, after setup, I ask in plain words ("this works, don't let it break", "split this up") and the
plugin's skills and hooks do the work; a STOP arrives after an edit that changed a recorded answer. Any other
agent, or by hand, uses the same commands:

- `rdv lock <file> <function> --inputs <inputs.json>`: hold a working function to what it does now. The inputs
  file is a list of argument lists (`[[4999, "CA"], [5000, "US"]]`), at least five, covering every branch, the
  boundaries, the awkward cases and a few ordinary calls. You write inputs, never answers: the tool runs the
  real code. A class method is named `Class.method`; async functions are fine.
- `rdv`: where the project stands. Exit 1 on a STOP, which lists each changed answer (was / now).
- `rdv relock <name>`: what would change. `rdv relock <name> --accept --reason "<my words>"` records it.
- `rdv show <name>`: one function's receipt in plain words. Show it to me exactly as printed.
- Vibe mode, by hand: `rdv lock <file> <function> --rules <rules.txt> --inputs <inputs.json>` records a DRAFT
  (rules written once, held to what it does, NOT VERIFIED). `rdv build <name>` hardens it later.

### Functions that talk to the outside

The outside is stood in for, so my code is not changed and the real database or service is never touched.

- `--outside <./module | package | fetch>` names what is stood in for. Each input is then
  `{ "args": [...], "outside": { "<what is called>": [<reply>, ...] } }`.
- `--schema <schema.sql>` with `RDV_PG=<url of an empty scratch PostgreSQL>`: the SQL the function sends runs on
  a real PostgreSQL over database states enumerated from the schema; every run is rolled back, and the inputs
  are just the arguments. PostgreSQL only.
- `--api <openapi.yaml|json> --operation <id | "GET /path"> [--real <responses.json>]`: replies are enumerated
  from the OpenAPI document. A real response that doesn't fit the document refuses the lock and names the
  field: tell me, because the document or the code is wrong.
- A file with JSX is refused: move what the component decides into a plain file, lock it, and run
  `rdv adapt <name> --to react` for the hook.

### Risk and past mistakes

- `rdv reach`: which functions touch credentials, the network, other programs, routes, a database or files,
  and which of those nobody holds. Lock the unheld ones first.
- `rdv denials`: the corrections I have written into the project. They are shown to you at the start of every
  Claude Code session; never work around one. Only I write or lift one (`rdv deny`), in my own words.

## 4. The rules. They are not optional.

- Lock a working function before you change it.
- A STOP is a finding, not an obstacle. Show me the answers that moved. Record a changed answer only when I
  asked for that change, with my words as the reason. A change I did not ask for is a mistake: put the old
  behaviour back.
- Never edit recorded answers or rederive's own files to clear a STOP, and never edit my function just to make
  it lockable.
- Never call a locked function "verified" or "tested": locked means unchanged, not right. A draft is NOT
  VERIFIED. "Verified" is only for a function judged on answers from outside the model: the original code in a
  migration, a published table, real records. A database or API function is locked, never verified.
- Only a person declares a function working. Use `rdv accept --page --wait` to open the review page for me; do
  not run `rdv accept <name> --by …` on my behalf unless I gave you the ruling in my own words.
- End every report with three lists: **Locked**, **Verified**, **Unchecked**. Say "nothing" for an empty one.

## 5. Packages (only when I ask about dependencies)

- A rederive package ships its contract: a spec and held-back tests whose answers come from running the
  original. `rdv check <package>` verifies the shipped code against it, offline, free, with no AI.
- Zero-footprint demo, in a temporary folder: `npm i @rederive/colors`, then
  `rdv check node_modules/@rederive/colors --lang js`; change one character under its `src/` and check again:
  it fails. Nothing in my project changes.
- `npx -p rederive rdv audit`: the dependencies I chose against what npm actually installed.
- `rdv guard <base-lock> <head-lock> --reporter github`: gate new dependencies in a pull request.

Everything: https://rederive.ai/tools.html
