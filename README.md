# rederive

**Two commands, and Claude Code can't silently break code that already works.**

```
npm i -g rederive
rdv setup
```

Then open Claude Code in any project and build as usual. When an edit changes what a working function
does, the agent is stopped and shown exactly which answers moved. If you asked for the change, it is recorded
with your words as the reason. If you did not, it is a mistake, and it is caught before you see it.

## What that looks like

A function that works:

```js
export function shippingCost(cents, country) {
  if (cents >= 5000) return 0;
  if (country === 'US') return 500;
  return 1500;
}
```

Hold it to what it does now. rederive runs it on real inputs and records the answers; nobody types an
expected value.

```
$ rdv lock src/shipping.js shippingCost --inputs inputs.json
LOCKED  shippingCost   src/shipping.js
  Held to what it did on 2026-11-25, bugs included.
  Nobody has checked that this behavior is right, only that it has not changed.
  Held by: 5 recorded answers, captured by running the code.
  Strength: catches 11 of 11 deliberate breaks.
```

Later, an edit changes an answer:

```
$ rdv
STOP  shippingCost in src/shipping.js
  It no longer does what it was locked to do: 1 of 5 recorded answers changed.
    shippingCost(4999, "CA")
        was  1500
        now  1200
```

It was asked for, so it is recorded, and the receipt keeps the reason:

```
$ rdv relock shippingCost --accept --reason "international shipping is now 12 dollars"
  Where its answers come from:
     [1]    4  this code's own behavior (holds it steady; not evidence it is right)
     [2]    1  a person's decision: international shipping is now 12 dollars
```

In Claude Code you type none of this. After `rdv setup` the agent locks before it changes working code,
gets the STOP after an edit, and ends every report with three lists: what is locked, what is verified, and
what is unchecked.

## Honest by construction

A lock says "still does what it did". It never says "is right", and the receipt uses those words. Every
function has a standing, and a weaker one is never shown as a stronger one:

| Standing | What it means |
|---|---|
| **locked** | It still gives the answers it gave when recorded. |
| **candidate** | Built from written rules by independent builders, attacked and audited; waiting for a person. |
| **verified** | Judged on answers that come from outside the model: an existing implementation, a published table, real records. |
| **accepted** | A person declared it working as expected. |

## Moving off old code: verified against the original

The same machinery migrates code. Run the original on real inputs and keep what it gives as the answers.
Write down what it does as rules, each cited to the line it came from. Builders who never see the original
write the new code from the rules alone, and are judged on answers they were never shown.

That is what "verified" means here: the new code matches what the original actually did, and the builders
could not have copied it. You are left with the new code and a written contract for every function.
See [From locked to verified](#from-locked-to-verified-rdv-build) and
[The same word in another language](#the-same-word-in-another-language-rdv-port).

## What you need

- Node 22.15 or later. Checked on Linux with Node 22.15, 22.17, 22.18, 22.23, 23.11, 24, 25 and 26, and on macOS with Node 22, 24 and 25.
  From Node 26 on, Node runs TypeScript only by removing its types. A file with an enum, a namespace that holds values, a
  parameter property or `import x = require()` cannot be locked as written there: `rdv` says so, and you lock it on Node
  22.15 to 25 or lock the JavaScript your build makes. `rdv` carries no TypeScript compiler.
  On Windows the first-use steps and the real-database steps pass on a clean machine (Node 22.15 and 24); a Claude
  Code session has not been tried there.
- Claude Code, for the "it just works in my sessions" part. The `rdv` command line works without it.
- JavaScript or TypeScript. Plain and async functions are locked, and so is a method of a class (`Cart.total`).
  An error is held by its code, not its wording. Building from written rules and porting (to Rust, built in, and
  Python, an installable driver) cover plain functions.
- TypeScript is read as projects write it: enums, types imported without the word `type`, `./x.js` imports
  that are really `x.ts`, tsconfig path aliases. A file with JSX is not read (see React, below).
- Databases and APIs: a function that talks to one is locked with it stood in for (`--outside ./src/db.js`, a
  package, or `fetch`), and the query or request it sends is held along with its answer. With `--schema` the
  SQL is run on a real PostgreSQL over database states enumerated from the schema; with `--api` the replies
  are enumerated from an OpenAPI document and real responses are checked against it. See "Functions that
  talk to the outside" below.
- React: rederive is not for layout. What a component decides goes in a function in a plain file, locked, and
  `rdv adapt <name> --to react` writes the hook that calls it (a remembered value, state with one action, or
  data/error/loading for an async function).
- A lock needs at least five inputs.

## What touches the outside, and what a person has said no to

Two commands look at risk and at past mistakes, where a lock looks at behaviour:

```
rdv reach                          # which functions touch credentials, the network, other programs, routes, a database or files
rdv deny "No card numbers in logs" --reason "We leaked them last month." --forbid 'console\.log\(.*card' --in 'src/**'
rdv denials                        # every denial, checked against the project
```

- **`rdv reach`** reads the project's own JavaScript and TypeScript (it runs nothing) and follows what each exported function
  uses, through the project's imports, to what it can touch. The functions that touch the outside and that nobody holds are
  listed first: care goes where recording answers is cheap unless something says where it is needed. `--strict` exits 1 while
  any is unheld, for CI.
- **`rdv deny`** writes a correction into the project in the person's own words, with something that checks it: a pattern that
  must not appear, paths nobody edits, a test that must exist, or a command that must pass. Every Claude Code session is shown
  the standing denials when it starts, an edit that breaks one is refused before it lands, and `rdv denials` checks the whole
  project (exit 1 when one is broken). Only a person's words lift one, and the record of it stays.

## Functions that talk to the outside

A function that queries a database or calls an API is a function of its arguments **and of what the outside
answered**. rederive stands in for the outside, so the person's code is not changed and the real database or
service is never touched:

```
rdv lock src/report.js topSpenders --inputs args.json --outside ./src/db.js --schema db/schema.sql
rdv lock src/users.js userStatus  --inputs args.json --api openapi.yaml --operation getUser --real captured.json
```

- **A database.** With `--schema`, every SQL statement the function sends is run on a real PostgreSQL
  (`RDV_PG=<url>`: an empty scratch database, the same major version as production; it refuses a database that
  holds tables of its own, and every run is rolled back) against
  small states of the database enumerated from the schema: empty tables, one row, a null in every column that
  allows one, duplicates, boundary values, foreign keys kept. Nobody writes a row. A statement sees what the
  ones before it did, and the engine's own error code (`23505`) comes through as the error's code. What the
  engine answered is kept, so a later check needs the engine only for a statement it has not seen.
- **An API.** With `--api`, the replies are enumerated from the OpenAPI document: every documented status, each
  optional key missing, each nullable field null, each enum value, plus three no document lists (a 500, a 429,
  the network failing). That is what the document *says*; the receipt says so and never calls it evidence. A
  real captured response (`--real`) is checked against the document first, and one that does not fit refuses
  the lock and names the field: that is how a wrong document is found. When a new version of the document
  changes what the operation can answer, every function recorded from the old one is stopped by name until it
  is recorded again.
- **Anything else.** Without either, the inputs file gives the replies by hand:
  `{ "args": [7], "outside": { "query": [[{ "name": "ann" }]] } }`.

The recorded answer holds what the function returned **and the calls it made**, so another query, another URL
or a call it no longer makes is a changed answer. Not yet: building such a function from written rules (what it
decides can be split out and built), engines other than PostgreSQL, and functions that make more than one API
call per run with `--api`.

## Also in here: packages you can verify

rederive began as a trust-nothing package manager, and that is still here. A SIR package ships its
**contract** (a structural spec in `sir/` and a **held-out oracle** in `oracles/`) and not bytes you have to
trust. A consumer either **verifies** the shipped implementation against that contract, or **rebuilds** it
locally from the spec.

```
npm registry:   you install a prebuilt artifact and TRUST the publisher (and everyone upstream).
rederive:       you get a spec + a held-out oracle. You verify the bytes, or regenerate them yourself.
```

> **Open core, for real.** The CLI, the SIR format, the verified-recompose loop, and the public
> catalog are Apache-2.0 and stay that way. What's open and what we'll ever charge for — and the
> things we promise *never* to do to the community — are written down and binding in
> **[The rederive Promise](STEWARDSHIP.md)**.

## Set it up once: `rdv setup`

```
npm i -g rederive
rdv setup
```

That is the whole install. `rdv setup` writes one global setting (`~/.rederive/config.json`), installs the Claude Code
plugin for every project, and records which `rdv` it was run from so the plugin's hooks always use that one. It writes
nothing into any project. From then on, open Claude Code in any project and build as usual: each session starts with the
method as a short standing instruction (lock before changing working code, reuse the project dictionary, build what matters
as verified parts, leave screens and wiring alone, and end every report with what is locked, verified and unchecked).

`rdv setup --mode locks` stops at locking; `--mode off` keeps the plugin installed but silent. `rdv setup --here off` turns
it off in one project. `rdv setup --status` prints exactly what a session in the current directory will be told. A bare
`rdv setup` prints its plan and writes nothing unless it is at a terminal or given `--yes`.

`rdv init` is still the explicit, per-repo scaffold for a language profile. Setup is the default that needs none.

## A per-project scaffold: `rdv init`, `rdv doctor`, `rdv claude`

Install the CLI with `npm i -g rederive` (or run it once with `npx -p rederive rdv …` — the npm name `rdv` belongs to an
unrelated package). `rdv --help` is a short front page; `rdv help --all` lists every command.

`rdv init --yes [--lang <lang> --type <type>]` scaffolds a project: the CLAUDE.md/AGENTS.md marker section,
contract-guard + verify hooks, agent roster, and pre-commit + CI seal are written every time. A **bare `rdv init`
only prints its plan** unless it runs at a TTY (where it asks y/N) or you pass `--yes` — so in scripts, CI, and agent
sessions use `rdv init --yes` (`--dry-run` prints the plan for either form). With
`--lang`/`--type` it additionally copies the matching profile (e.g. `rust-game`) write-once — it never
overwrites a file it didn't write — wires `extraKnownMarketplaces`/`enabledPlugins` into `.claude/settings.json`, and stamps a `rederive.lock` recording
the exact plugin/sir-factory/rdv/toolchain versions it found. `rdv doctor [--brief] [--strict]` re-probes
that same judge and reports `OK`/`DRIFT`/`MISSING` per component (`--brief` for a one-line status suitable
for a SessionStart hook; `--strict` exits 1 on any drift, suitable for CI). `rdv claude [args…]` is the
no-CLI-required on-ramp: it reports whether the optional `sir-factory` (the v0.5 unit loop; `npm i -D sir-factory`) is found — it installs nothing — runs `rdv init` if the repo is not
initialized yet and you passed `--init`, refuses to launch when
`ANTHROPIC_API_KEY` is set (emitter fleets shouldn't run on API-key billing — pass `--allow-api-key` to
override), and then execs the real `claude` with your arguments untouched.

## Lock what works: `rdv lock`

The shortest way in, and it needs no setup: take a function that works today and hold it to what it does.

```
rdv lock src/money.ts roundTotal --inputs inputs.json   # hold it to what it does now
rdv                                                     # where the project stands; exit 1 on a STOP
rdv relock roundTotal                                   # show an intended change; --accept --reason "…" records it
rdv show roundTotal                                     # its receipt in plain words (rdv show: every locked word)
```

Two verbs and two views. There is no signature to write: every argument and the answer are treated as plain data, and the
parameter names are read from the source (`--sig "name(arg: type) -> type"` is an optional tightening).

`rdv lock` runs the real function over the inputs and records the answers; nobody types an expected value. Any later edit
that changes an answer is a **STOP** that shows what it was and what it is now. A lock claims "still does what it did",
never "is right": the receipt says so in those words.

- **A lock is an ordinary SIR v0.5 unit** (`.rederive/units/<unit>/`: a primary with no `BEHAVIOR` rules yet, plus the
  oracle), graded by the same judge as everything else here. Writing its rules and rebuilding it blind is what later makes
  it a verified unit.
- **Real code is met where it is.** A function that reads the clock is held on a frozen clock. Dates (`Date`, dayjs,
  moment) cross the boundary as instants, so no wrapper is needed. A function that changes an argument in place is
  recorded as `{result, post}` (`KIND STATE`). TypeScript, `tsconfig` path aliases and extensionless imports load as a
  bundler would load them. The contract's `ENVELOPE` line states each of these.
- **It refuses rather than pretend.** Async functions, randomness, the same answer for every input, every input failing,
  and values that are not plain data are each refused with the reason.
- **Parts from a parent.** `rdv lock <file> <part> --sig … --from <lockedParent>` records a part from the real calls a
  locked function makes to it. That is how a large function is split into named parts and proved unchanged.
- **Strength is measured without asking.** Every lock makes one small wrong change at a time inside the function and
  counts how many its recorded answers catch. The receipt names each one that slips past by line. Running `rdv lock` again
  on a locked function with more inputs adds them (it refuses if a recorded answer would change) and measures again.
- **In Claude Code** the `rederive` plugin's `lock` and `split` skills drive this from a plain request ("this works, don't
  let it break"), and its hooks hand the agent the project dictionary at session start and raise the STOP after an edit.

Needs Node 22.15 or later, and the package says so (`engines`), so npm warns when it is installed on an older Node. `rdv setup`, `init`, `doctor`, `check`, `guard` and `audit` still run on Node 18.20 and 20 (checked on 18.20.0 and 20.19.0); everything else refuses there with one plain line. JavaScript and TypeScript only, so far.

## From locked to verified: `rdv build`

A lock holds a function to what it does. A **verified** word goes further: rules are written for it, and independent
builders who see only the rules and some of the answers rebuild it from scratch.

```
rdv lock sandbox/ref.mjs ref --name slug --inputs inputs.json   # record answers from something that behaves as you want
rdv build slug --rules rules.txt --into src/slug.ts             # rules into the contract; a clean room per builder
#   ... the builders write their files ...
rdv build slug --grade                                          # grade, install the winner unchanged, mark it VERIFIED
```

`--grade` uses the same judge as everything else here. A word is VERIFIED only if at least two builds match every
held-back answer, which no builder saw. The winner is installed byte for byte; editing it afterwards takes the word back to
locked, and `rdv` says so. Fewer than two matching builds installs nothing and shows where they differ, which is where
the rules leave room for two readings. In Claude Code the `greenfield-quorum` skill drives this, including the part no
command can do: finding where existing libraries disagree and asking the person only about that.

## Build fast, harden later: vibe mode

```
rdv setup --mode vibe        # every project      (rdv setup --here vibe: this project only)
```

In vibe mode a Claude Code session builds a feature this way without being asked: it splits the feature into named
words plus glue, writes a few plain rules for each new word, has one subagent write each word from its rules alone, and
records it:

```
rdv lock src/lateFee.mjs lateFee --rules rules.txt --inputs inputs.json      # DRAFT
```

A **draft** is held to what it does, so a later edit cannot change it unnoticed, and it is in the dictionary for reuse.
It says NOT VERIFIED: nothing has checked that the code follows its rules. Nothing stops to be hardened along the way.

When a draft is worth hardening:

```
rdv build lateFee            # independent builders work from the rules alone, never seeing the draft
rdv build lateFee --grade    # two of them matching every held-back answer makes it PENDING; the draft file stays
```

From there the path is the one below: an adversarial pass, real answers from outside, a person's declaration.
`rdv lock <name> --rules <rules.txt>` writes rules for a function that was only locked, which makes it a draft too.

## A word's contract is a SIR file

The contract a word is recorded with is a SIR primary file, written by a person or an agent, and it is a subset of SIR
in the plain sense: a valid SIR file with fewer directives in it. It can start as a few rules. It becomes a full
definition by adding the lines a factory-made contract has.

```
FIDELITY spec
ANCHOR docs/rates.md §2 "Shipping" — the 2025 rate card
SIG shipping_cost(cents: f64, country: text) -> i64
ENVELOPE cents is any number and country any text; anything else is outside these rules.
R1 An order at or above FREE_FROM cents ships free: the answer is 0.
R2 Below FREE_FROM, the answer is the RATE for the country,
   and the RATE for OTHER when the country is not in the table.
PINNED number FREE_FROM = 5000 CITED R1 — the 2025 rate card
TABLE RATE — country (matched exactly) | cents CITED §2
  US    | 500
  OTHER | 1500
INVARIANT the answer is 0, 500 or 1500 and never anything else.
SCOPE IN: R1-R2. OUT: tax, currency.
```

```
rdv lock src/shippingCost.mjs shippingCost --rules rules/shippingCost.sir --inputs inputs.json
```

The tool does not translate the file. It stamps the lines it owns (`UNIT`, `KIND`, `STATE`, the `ORACLE` line and its
hash, its own `NOTE`), fills in a line only where the author left one out, and writes the result back to the author's
file, so there is one contract in one place. Order, wording and wrapping stay the author's. Beside it the tool writes
the word's language file (`<unit>.js.sir`), bound to the primary by its hash. The unit that results is an ordinary SIR
v0.5 unit: `sir-factory prepare` and `sir-factory grade` take it as it is.

Two shorthands are kept for a first draft: a line that is not a directive is taken as the next rule, and `BEHAVIOR`
may be left out.

A draft may be missing most of a full contract. What it lacks is its **contract debt**: coded lints in the validator,
listed by `rdv show <name>` and counted by `rdv status`.

| lint | what it means |
|---|---|
| `W_UNTYPED_SIG` | a value typed `json` where a real type could be given |
| `W_NO_ENVELOPE` | nothing says which inputs the rules cover |
| `W_SELF_ANCHOR` | anchored to its own code and nothing else |
| `W_OVERSIZED_RULE` | one rule longer than 900 characters |
| `W_PROSE_TABLE` | a table of values written inside a rule |
| `W_UNSTATED_TEXT` | wording in the recorded answers that no line states |
| `W_DUPLICATE_DATA` | the same data written out in another unit |
| `W_UNEXERCISED_ROW` | a table row that no recorded answer reaches |

Hardening collects the debt: `rdv build` refuses a contract that has any unless told `--loose`, and the receipt then
says so. What the builders were unsure about is kept on the word as open points, and counts as debt until the contract
changes; a rule added to settle one says where it came from with `EARNED`.

## A word made of other words: composition

A leaf word decides things and calls nothing. A word that calls other words is a different kind of thing and is built by a
different kind of builder. Its contract names the words it is made of, and says only how they are combined:

```
SIG buy(wallet: Wallet, cost: i64) -> bool
DEPENDS-ON canAfford, spend
R1 When canAfford answers false the answer is false and spend is not called.
R2 Otherwise spend is called with the wallet and the cost, and the answer is true.
```

`rdv build buy` then stages **composers**. A composer is handed the words to call, with each word's signature, what it is
for, and whether it changes what it is handed. It is never shown a word's rules or its code. What it writes is read before
it is run and refused if it imports anything else, leaves out a word its contract names, changes a value itself, or decides
more than the project allows.

- **A composition has no footprint of its own.** Whatever changes, a word changes it, and that word's contract says so
  (`STATE mutates wallet`). A word that changes its argument is recorded with the argument as it was left, so calling the
  words in the wrong order is caught by the recorded answers.
- **It stands no higher than what it calls.** A word it names that is not yet a candidate is debt on it.
- **Its code is the calls.** A function that gives the same answers by reaching past the words is not made of them, and is
  not a candidate.
- **A question about what a word does is that word's.** A point is settled with `"by": "DEPENDS-ON spend"`; a composition's
  description settles nothing. Adversaries are told to attack the wiring: the order, what is handed on, what happens on a throw.
- **It goes stale when what it was handed changes**: a word's signature, what it is for, what it covers, or what it changes.

**How fine to split is a dial.** `"composition": { "decisions": 1 }` in `.rederive/config.json` is the default: every
decision but one lives in a leaf, which is slow to build and gives pieces that can be used again. A higher number lets a
composition carry more of the deciding, for fewer and larger pieces. `rdv build <name> --decisions 3` stages one build at
another setting and writes it on the word. Turn the project's setting down and every composition that decides more shows as debt.

## The same word in another language: rdv port

```
rdv driver                                  # the languages this machine can port to
rdv port attackPhase --lang rust            # writes attack_phase.rust.sir and stages blind builders
rdv port attackPhase --lang rust --grade    # checks and grades what they built
```

A SIR unit is a primary plus one file per language. `rdv port` writes the language file from the word's typed signature
(`SIG pub fn attack_phase(move_: &str, t: i64) -> String`), stages a clean room holding the contract, that file and the
answers builders may see, and grades each builder's work on the answers held back from them. The builders never see the
existing code. The result goes on the word's receipt, with the driver that graded it. A word whose signature still says
`json` is refused: a builder in another language needs real types, which is one more reason to clear that contract debt.

A ported word is a module, not a package. A Rust builder writes one file, `fighter_ages.rs`; the judge wraps it in a
scratch crate to grade it. When the words are graded, one command builds what a Rust project actually uses:

```
rdv assemble --lang rust --out rust/game_words --name game-words
rdv assemble --lang rust --out rust/game_words --check     # has any word in it been edited since
```

```
rust/game_words/Cargo.toml
rust/game_words/src/lib.rs            generated: every word offered, its rules as doc comments
rust/game_words/src/types.rs          generated from defs/*.def.sir
rust/game_words/src/fighter_ages.rs   the file that was graded, byte for byte
```

```rust
use game_words::{Fighter, fighter_ages, ai_choose};
```

A shape declared once as a named type is a real type on the other side too: `TYPE Fighter = record[hp: i64, walkDir:
i64, queued: text | none, …]` becomes `pub struct Fighter { pub hp: i64, pub walk_dir: i64, pub queued: Option<String>,
… }` in the crate's `types` module, so a word reads `pub fn fighter_ages(f: &Fighter, next_attack_phase: &str) ->
Fighter` however many fields the type has. An unnamed record is a tuple and stays narrow: a shape wide enough to need
names should have one.

### Language drivers

Nothing in the core knows a target language. The contract, the types, the recorded answers, the standings and the
grading are the same for all of them; what is about one language sits behind a driver, and a driver is installed on its
own, so a Rust project carries nothing for Python.

```
rdv driver add ./drivers/python             # or a packed .tgz, or a package name npm can fetch
rdv port attackPhase --lang python
```

A driver is one zero-dependency package: `package.json` and `driver.mjs`, whose default export takes a kit of helpers
and returns the driver (`cli/lang/drivers.mjs` has the contract in full):

| member | what it answers |
| --- | --- |
| `id`, `name`, `files`, `watch` | the language id, its name, which source files are its, which shell words may write them |
| `toolchain()` | is the compiler or interpreter here, and what to install if not |
| `native({unit, sig})` | the native signature a builder must export, or the reason this signature cannot be carried |
| `room({unit, sig, emit})` | what a builder is told to write, and where |
| `artifact(emit)` | the thing to grade in a builder's folder |
| `prepare(artifact, ctx)` | check it statically where the language can, and make it callable |
| `defines(text)` | the functions a source file defines (the search for hand-written copies of a word) |
| `use({unit, artifact})` | how a project uses what was graded |

A driver calls either in this process, answering in plain values, or through a harness it builds in its own language
that speaks the process protocol (`cli/lang/process.mjs`): calls and answers cross as the canonical tagged trees the
recorded answers are stored in, so the harness needs no knowledge of JavaScript and the judge compares tree with tree.
Drivers are loaded from this rdv and from `~/.rederive/drivers/`, never from the project or from a bundle being
checked: a driver is part of the judge.

## Named types (SIR v0.6)

A shape that many words share is declared once, in `defs/<name>.def.sir`, with where it comes from:

```
TYPE Fighter = record[id: i64, x: i64, hp: i64, trail: f64, state: text,
  queued: text | none, chain: list[text], walkDir: i64 | none]
  CITED document docs/DESIGN.md, section "A fighter"
```

and a contract refers to it by name: `SIG fighter_ages(f: Fighter, nextAttackPhase: text) -> Fighter`.

- **A record is exact.** Every field is always there, and "no value" is written `none`. A record missing a declared field,
  or carrying one the type does not declare, is outside the type. A field that may or may not exist multiplies the
  shapes a record can take, and that is where edge cases come from.
- **Each unit carries the declaration.** The tool stamps the `TYPE` line into the unit's primary, above its `SIG`, so the
  unit is self-contained and its fingerprint covers the type.
- **A change to a type is a large change, and shows as one.** Every word that uses it stops until it is recorded again
  under the new definition. `rdv status` says so once per type and names the words; `rdv defs` lists every definition,
  where it came from and who uses it.
- **Every definition says where it comes from.** `CITED` is one of spec, package, document, decision or assumption. An
  assumption is allowed and is listed, so it can be found later. A citation of a file in the project, or of an installed
  package, carries a fingerprint (`AS-OF`, written by `rdv defs --stamp`): when that file or package changes, the
  definition is named as cited from something that has changed, until someone reads it again (`rdv defs --restamp <name>`).

### Shared tables

A table that several contracts stand on is declared once in the same way:

```
TABLE RATE by country
  US -> 500
  CA -> 900
  OTHER -> 1500
  CITED decision the owner 2026-11-16: the rate card
```

A contract that uses it carries a `TABLE` of the same name, because a builder reads one file and must see the rows. The
tool holds each copy to the declaration: a copy whose rows differ is contract debt naming the table and the word, `rdv
defs` exits 1 while any copy is out of step, and `rdv defs --sync <word>` writes the declared rows into that word's
rules file. The contract has then changed, so the word is recorded and built again.

rederive's own contracts are why this exists. Four of them each wrote out the parser's list of directive names by hand,
and when v0.6 added `TYPE` to the parser none of the four gained it. Nothing said so until readers of the code happened
on it, one word at a time.

## Keeping the rules true

Written rules rot in two ways, and an agent will take both if it can: change the code and leave the rules, or put the
logic somewhere no rules look.

- **A changed answer needs a changed rule.** On a word with written rules, `rdv relock <name> --accept --reason "…"` is
  refused unless it also gets `--rules <file>` with rules that actually differ. A changed answer means a rule changed or
  a rule was missing.
- **A rules file that drifts is a STOP.** The lock remembers the file its rules came from. If that file stops saying
  what was recorded, `rdv` reports it like a changed answer until `rdv lock <name> --rules <file>` records it again.
- **Shape is checked without being asked.** Outside the dictionary a function does one of three things: it decides (a few
  decisions, six at most, calling nothing else of the project), it composes (calls the project's functions and decides at
  most once), or it touches the outside (keys, the screen, the clock, randomness) and decides at most once. `rdv glue
  --shape` lists what fits none, and `rdv status` counts it. What is already there when a session starts is the starting
  point; at the end of each turn the agent is told once about anything that turn added or made worse, and about small
  deciding functions that nothing holds. `rdv glue` still gives the plain count of logic in no word.

The count cannot tell a rule of the product from drawing maths. It makes the amount visible and makes the choice explicit.

Two things keep the count honest. In a word's own file, a function the file does not export counts as part of a word
only when a held function reaches it (calls it, calls something that does, or contains it); a helper of some other
function in the same file is not how any word is written. And a word that is held through a few lines of adapter (the real
function is handed a buffer, or answers a set, which no recorded answer can hold) is counted for the real function only
when the project says which one, in `.rederive/config.json`: `"standsFor": { "languagesOf": ["cli/features.mjs#languagesOf"] }`.
`rdv glue` lists what is counted that way.

## A differential audit: rdv replay

Everything a lock holds back sits in the repository, where the agent that wrote the change can read it, and that agent
chose the inputs. `rdv replay` judges a change on cases it has never seen and cannot predict:

```
rdv replay main                         # every held word: what it did at main against what it does now
rdv replay main lateFeeCents --n 1000
rdv replay main --coarse                # counts only: what an agent may be shown
```

```
  same     daysBetween    200 hidden cases
  CHANGED  lateFeeCents   9 of 200 hidden cases
      lateFeeCents(40000, 300, false)
          before  4000
          now     4040
```

An agent with the old code can recompute any answer, so the answers are not what is hidden: the inputs are. They are
drawn from a seed (`--seed`, or the `RDV_REPLAY_SEED` variable; with neither, a one-time seed that is not kept), by
recombining and nudging the values the word has already been called with. The same seed and round give the same cases.
Nothing is stored anywhere: the base commit is the oracle, recomputed each time. A case shown to anyone is spent, so
the next audit uses another `--round`.

The hiding only holds where the agent cannot read the seed, which on a developer's own machine is nowhere. Run it in
CI with the seed as a secret, give the agent the `--coarse` output and the reviewer the full one:

```yaml
# .github/workflows/replay.yml
on: pull_request
jobs:
  replay:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
        with: { fetch-depth: 0 }
      - uses: actions/setup-node@v4
        with: { node-version: 24 }
      - run: npm ci && npx rdv replay "$(git merge-base origin/${{ github.base_ref }} HEAD)" --round ${{ github.run_number }}
        env: { RDV_REPLAY_SEED: "${{ secrets.RDV_REPLAY_SEED }}" }
```

Compare with where the branch left the main line, not with the previous push: against the previous push a break is red
once and green ever after, and the commit that fixes it is the one that shows red.

It covers held words only, and only behaviour that was meant to stay the same: a new word has no earlier version to
compare with, and an intended change shows up as a difference for a person to read.

## A verifier the agent cannot see into: rdv replay --remote

On the machine where an agent works, nothing can be hidden from it. So the judge lives elsewhere:

```
RDV_VERIFIER_TOKEN=… rdv replay main --remote https://<your verifier>
```

```
Held-out audit by abc123.lambda-url.us-east-1.on.aws: main against the files as they are now.

  yes         daysBetween    behaves as it did, on cases held where this machine cannot see them
  NO          lateFeeCents   does not behave as it did
```

Each word's two versions and its recorded inputs are sent. The verifier draws the hidden cases from a seed only it
holds and answers **yes or no per word**. No case, no count and no case id comes back: one bit per word is the whole
channel to whoever asked.

Set it up once and it is part of the method:

```
rdv setup --verifier https://<your verifier>     # the token is read from ~/.rederive/verifier-token
rdv replay                                       # every held word against the last commit, judged by the verifier
```

After that a session is told to run the held-out check before it reports a change that was meant to keep behaviour.
It also runs by itself: at the end of a turn, a held word whose file changed since the last commit, while its recorded
answers did not, is sent to the verifier once for each version of the file, and a NO goes back to the agent.

The service is two small functions (`infra/verifier/`):

- the **judge** holds the seed and the caller's token, draws the cases, compares, and answers;
- the **runner** runs the code under audit. It has no secrets, a role that can do nothing, and a network with no route
  out, so code that tries to read the seed or send the cases somewhere finds neither.

`infra/verifier/deploy.sh` deploys both to AWS with `sam`; `node infra/verifier/local.mjs` runs the same thing on your
own machine for trying it (which hides nothing).

What it does not do yet: a word that imports other files is not sent; whoever calls it supplies both versions, so its
answer is a check for the agent, and the gate that counts still has to fetch the code itself by commit; and nothing
limits how often it can be asked beyond two requests at a time.

## What a built word may be called

Building proves the code follows the written rules on answers its builders never saw. Whether those answers are right
depends on where they came from, so every recorded answer carries its source, and the receipt lists them like the
references of a paper:

```
  Where its answers come from:
     [1]   61  an existing implementation that was run: @sindresorhus/slugify 2.2 (npm), per RULINGS.md   2026-11-10
     [2]   26  real answers from outside: League Almanac, years 1201 to 1226                             2026-11-10
     [3]    9  a person's decision: the clinic now closes at 3pm on Fridays                             2026-11-12
     [4]   62  this code's own behavior (holds it steady; not evidence it is right) (added after it was built)
```

| standing | what it means |
|---|---|
| **verified** | at least five answers no builder saw came from outside the model: an implementation that was run, real answers someone supplied, or a construction from the definition |
| **draft** | written once to written rules and held to what it does. Nothing has checked that it follows them. **Not verified** |
| **pending** | it follows the rules, and nothing outside the model says the rules are right. **Not verified** |
| **candidate** | pending, and it has survived an adversarial pass (`rdv challenge`), readers of its code found nothing its contract does not say (`rdv audit`), and no question about it is open |
| **accepted** | a person declared it working as expected (`rdv accept <name> --by <who>`). That locks the rules; `--reopen` unlocks them, on the record |

Builders and adversaries ask questions: where the rules are silent or open to two readings. Those are the coding
agent's to answer, not the person's. They sit on the word as **points**; `rdv questions <name>` lists them and
`rdv settle <name> --answers <file>` records an answer for each, naming the line of the contract that settles it. A
point no line answers gets a rule added, marked `EARNED`. Only a real product decision is put to the person, as one
plain question. A word is not a candidate while a point is open.

A strong source has to be named (`--reference "…"`, or `--anchors <file> --cite "…"`); a function written for the purpose
is recorded as what it is. Real answers the code does not give are refused, never bent to fit. A change a person asks for
moves the answers it changed to "a person's decision", in their words. `rdv accept` is refused for a word nothing has
tried to break.

A project does not have to be hardened all at once. `rdv status` counts three groups apart: functions **held as they are**
(locked, nobody has written rules for them), words **built to written rules but not hardened yet** (pending, candidate),
and **hardened** words (accepted, verified). To make a standing a release condition:

```
rdv status --require accepted                  # exit 1 unless every word is accepted or verified
rdv status --require verified --under src/billing
```

`--require` takes `candidate`, `accepted` or `verified`. A locked function never meets it: holding behaviour steady is
not an analysis of it.

### Reading the code back: rdv audit <name>

A build shows that code written from the rules gives the recorded answers. It cannot show that the rules say everything
the existing code does. An audit goes the other way:

```sh
rdv audit shippingCost --n 2      # stage two readers: each is given the code (and what it imports) and no contract
#   ... each reader writes down what the function does, rule by rule ...
rdv audit shippingCost --diff     # stage one differ: it is given the contract and the two readings, never the code
rdv audit shippingCost --grade    # every claimed difference that comes with a case is RUN against the code
```

A difference that the code bears out is a point on the word until the contract says it, or the code is fixed. An audit
belongs to the contract and the code it compared: editing the function's file, or changing a rule or a table of the
contract, makes it stale, and the word is no longer a candidate until it is audited again. Rules added to answer a
question (marked `EARNED`) leave it standing.

## The commands

| command | what it does | tokens |
|---|---|---|
| `rdv` | where this project stands: every lock, whether it still matches, its strength, and how many stand where. Exit 1 on a STOP. `rdv status --require <standing> [--under <path>]` is a release gate. | none |
| `rdv lock <file> <function>` | hold a working function to what it does now; with `relock` and `show` (see above). Deterministic. | none |
| `rdv check <pkg>`   | re-run each unit's **held-out oracle** against `src/`, and verify the recorded **content hashes**. Deterministic. | none |
| `rdv vis <pkg>`     | (re)generate `vis.html` — what's in the package, each unit's kind/signature/proof, provenance, limitations. | none |
| `rdv resynth <pkg>` | **rebuild `src/` locally** from `sir/` + `oracles/` via N isolated quorum workers (original deleted), then re-verify. v0.1–v0.4 bundles; a v0.5 bundle with language variants halts (re-derive it with `sir-factory`). | torches tokens |
| `rdv audit [dir]`   | declared vs delivered: the **real** dependency surface of a project (lockfile or `node_modules`), install hooks included. `--json` for machines. | none |
| `rdv guard <base-lock> <head-lock>` | gate a PR's dependency **adds** (npm/pnpm) → green/yellow/red; RED = an install hook on a non-established dep. `--reporter github\|ado\|json`. | none |

`check` is the load-bearing trust primitive — and it's deterministic and free. The oracle is held-out
(the implementation never saw it), so passing it is evidence of *behavior*, not of matching a snapshot. A v0.5
bundle is also held to the strict v0.5 SIR rules (no comments, register, leak and pin lints, binding) — a lint
error fails the unit, whatever it grades.

## Languages & toolchains

A v0.5 unit can ship **language variants** — `sir/<unit>.sir` (the language-neutral primary) plus
`sir/<unit>.<lang>.sir` and a `lang:<lang>` implementation — each graded on the **same** canonical oracle through a
verifier-owned driver. `rdv check` harnesses three:

| variant | needs on your machine | rung it can earn |
|---|---|---|
| `lang:js`   | nothing beyond Node | harness-verified |
| `lang:ts`   | `typescript` + `@types/node` resolvable from the bundle or your project (`npm i -D typescript @types/node`) | type-checked (`tsc --strict` + SIG conformance) → harness-verified |
| `lang:rust` | `cargo` on PATH ([rustup.rs](https://rustup.rs)) | type-checked (`cargo check`) → harness-verified |

rdv bundles no compiler: when a bundle carries a variant whose toolchain is missing, `check` **halts** and names the
install hint rather than skipping the variant. A language outside these three halts the same way.

## A second mode: verified normalization (`rdv normalize`)

The catalog re-derives a unit from a *compact* contract. But some code has no compact contract — a
2,000-line promise machine, a stateful HTTP client, a concurrent coordinator. For those you don't delete the
original; you **keep it running as the oracle**, propose a firewall-clean factoring, and verify the new
structure reproduces the original on **generated, held-out scenarios it never saw**. You modernize a tangle
and prove you didn't change its behavior. (Mode 1 guards against hallucination; Mode 2 guards against an
incomplete refactor.)

It reaches the parts that defeat a compact contract: timers verify on **virtual time**, the event loop is
injected and replayed, and genuinely **concurrent** code is verified by owning the message scheduler and
checking the space of interleavings — exhaustively for small inputs, **partial-order-reduced** beyond.

**Status (honest):** the *method* is validated on real modules — `debug`, `q`, `request`'s redirect state
machine (256/256 on generated + held-out scenarios), `p-map` (concurrency contract verified across the whole
interleaving space for small inputs, POR-scaled beyond). `rdv normalize` as a one-command workflow is **being
built — it is not a shipping CLI command yet.**

## Why it's a supply-chain defense

The oracle is an **independent source of truth nobody upstream can edit**. Tamper with the shipped
`src/` — a sabotage, a malicious patch, a subtle regression — and `check` catches it two ways at once:

```
$ rdv check packages/colors          # after flipping one character in src/strip.js
  ✗ FAILED  strip
     held-out 5/10 miss=[ho_combined_sgr_leading,ho_csi_clear_screen,…]   hashes MISMATCH (src:false …)
  VERIFICATION FAILED — do not trust this src; rebuild with: rdv resynth packages/colors
```

The behavioral oracle catches *what changed*; the content hash catches *that anything changed at all*.

## First package: `@rederive/colors`

A verified-recompose of **`colors@1.4.0`** — the last release before the [Jan-2022 maintainer
sabotage](https://github.com/Marak/colors.js) of `colors`/`faker` that broke thousands of builds.
The exact case this model is for: an abandoned-but-load-bearing package you can't trust to a maintainer.

- **`strip`** — zero-dependency, quorum-verified (3/3), 10 frozen / 10 held-out. Behavior-locked to
  the original *including its limitation*: it removes only single-parameter SGR codes — CSI/OSC
  terminal-injection escapes survive (see `packages/colors/README.md`). The oracle documents that,
  so the contract is honest about what the code does and doesn't do.

From a **checkout of this repo** (the npm scripts below exist only here, not in the installed package):

```bash
npm install            # dev deps (tsx, esbuild)
npm run check          # rdv check packages/colors  → ✓ VERIFIED
npm run vis            # writes packages/colors/vis.html
```

## Package layout

```
packages/<name>/
  sir.manifest.json   provenance (source + sha256), units[], per-unit oracle/src/sir hashes, verify status
  sir/<unit>.sir      the spec skeleton (kind, signature, oracle pointer; original deleted)
  oracles/<unit>.json frozen (in-prompt) + held-out (graded) vectors — expecteds stamped by EXECUTION
  src/<unit>.js       the verified, quorum-passed, zero-dep implementation
  vis.html            generated by `rdv vis`
  package.json        zero-dep
```

## Status (honest)

- `check` + `vis` — deterministic, done, self-contained: the published CLI is one bundled file with no runtime
  dependencies (a `lang:ts` / `lang:rust` variant additionally needs that toolchain — see above).
- `resynth` — the local token-torching rebuild. The re-emit substrate is **not wired into this CLI**:
  a plain CLI can't spawn Claude Code subagents. Drive it via the **`sir-verify` skill** from the
  `rederive` Claude Code plugin (`/plugin marketplace add rederive/rederive` → `/plugin install rederive@rederive`,
  see below), or a direct Messages-API worker; then `rdv check` must pass and the manifest `srcSha256` is updated.
  v0.5 language-variant bundles are re-derived with `sir-factory` (`prepare → emit → grade → pack-v05`), not `resynth`. `rdv build`
  (AOT/native) is reserved.
- Built on the SIR verified-recompose toolkit (decompile → kind-graph → held-out oracle → quorum re-emit).

## The ecosystem

| artifact | what | where |
|---|---|---|
| `rdv` (this repo) | the trust-nothing verifier | [npm `rederive`](https://www.npmjs.com/package/rederive) |
| `sir-factory` | the build orchestrator (the v0.5 unit loop: `prepare` / `grade` / `pack-v05`) | [npm](https://www.npmjs.com/package/sir-factory) · [repo](https://github.com/rederive/sir-factory) |
| `rederive` plugin | Claude Code skills & agents (`sir-verify`, `preflight`, `greenfield-quorum`, the SIR roles) | `plugins/rederive/` in this repo (`rederive@rederive`) |
| SIR Schema | the normative spec (v0.5) | [repo](https://github.com/rederive/sir-spec) · [narrative](https://rederive.ai/spec.html) |

## Claude Code plugin

The `rederive` marketplace and plugin now live in this repo: `.claude-plugin/marketplace.json` at the root,
plugin at `plugins/rederive/` (SIR v0.5: the `sir-decomposer` / `sir-reemitter(-cr)` / `sir-unit-runner` roles,
the `greenfield-quorum` / `sir-verify` / `preflight` / `tools` skills, `/rederive:init` · `/rederive:doctor` ·
`/rederive:status`, and language+type profiles such as `rust-game`). Add the marketplace and install with:
```
/plugin marketplace add rederive/rederive
/plugin install rederive@rederive
```
For local development against a checkout instead of GitHub, add it by path — a relative path must start with
`./` or `../`, or use an absolute path (see the [plugin install docs](https://code.claude.com/docs/en/plugins/install.md#add-a-marketplace)):
```
/plugin marketplace add /path/to/your/rederive-checkout
/plugin install rederive@rederive
```
The previous `sir@sir-toolkit` plugin ([`rederive/sir-toolkit`](https://github.com/rederive/sir-toolkit)) is
now **legacy**: its skills and examples moved here, and new work should target `rederive@rederive`.
