---
name: greenfield-quorum
description: >
  Build NEW code (a feature or an app) leaf-by-leaf as verified, ZERO-DEPENDENCY units — and surface the genuine
  decisions the ecosystem disagrees on so a human decides them on purpose instead of by accident. Use when
  implementing greenfield functionality whose sub-problems are NAMED behaviors the npm ecosystem already
  implements (slug, currency/number/date formatting, rounding, transliteration, parsing, pluralize, humanize,
  etc.). The flow: doesNotUnderstand-decompose the feature into named leaves + glue → for each leaf, discover a
  QUORUM of reference packages → run them (sandboxed) to find where they AGREE (the contract) and DISAGREE (the
  decisions) → surface only the GENUINE forks to the human at product altitude → ratify the intent contract (play
  the decomposition back in the giver's terms; no requirement dropped) BEFORE any oracle → stamp an oracle from the
  chosen reference → synthesize a verified zero-dep implementation via blind quorum → install. You keep the behavior;
  you ship none of the packages. NOT for pure-novel logic with no reference (that falls to property oracles /
  a human ruling) — see BOUNDARIES.
---

# greenfield-quorum

The insight: today `npm install <x>` grabs bytes you trust and ship, and it silently accepts every decision the
package's author baked in — you never even see a decision was made. This flow inverts that. It uses the ecosystem
for its **behavior** (run a quorum of implementations once, in a sandbox, to derive oracles and surface where they
disagree) not its **bytes** (you ship your own verified, zero-dep implementation). The disagreements become
*decisions you make on purpose*. The 650-dependencies problem and "how do I verify greenfield code" are the same
move: harvest npm safely.

You drive this leaf-by-leaf. Each leaf is a full pass of the loop below. Delegate the synthesis + verification to
the existing SIR machinery (the `sir-reemitter-cr` role agent, `sir-factory stamp`, `rdv check`); this skill owns
the two NEW parts — **reference discovery/quorum** and **the decision-surfacer**.

## The loop (per named leaf)

0. **DECOMPOSE (doesNotUnderstand).** Break the feature into NAMED LEAVES + GLUE. A leaf is a behavior with a
   name worth saying that the ecosystem likely implements (`money_round`, `format_currency`, `slug`). Glue is the
   orchestration that composes leaves; it has no reference and is verified by PROPERTIES (step 9). If a leaf has
   no name and no npm implementation, it is not a quorum leaf — see BOUNDARIES.

1. **DISCOVER the reference set.** Find 3–5 packages implementing the leaf (your knowledge + `npm search`).
   **Always include the platform builtin as a spec-anchor when one exists** (`Intl.NumberFormat`,
   `Intl.DateTimeFormat`, `Intl.PluralRules`, `URL`, `TextEncoder`). The builtin is the standard AND zero-dep —
   often the quorum reveals the packages are strictly worse than what's already in the runtime. And when the builtin embodies the ruling, it becomes the **implementation**, not merely the oracle anchor (step 8): you wrap it, you don't rebuild it.

2. **QUORUM STAMP (sandboxed).** In a throwaway dir: `npm init -y && npm i --ignore-scripts <the packages>`.
   Write ONE call-adapter per reference (each API differs — that's the discovery work) and a **stratified +
   CHAOS** input set (normal cases, boundaries, AND out-of-domain garbage — empty, wrong-type, non-finite,
   other-locale — because you only find the disagreements your inputs hit). Then let the helper do the mechanics:
   ```
   import { runQuorum, report } from '<this skill dir>/quorum.mjs';
   console.log(report(runQuorum(adapters, inputs)));
   ```
   It computes agreement, the disagreement set, and pairwise-agreement CLUSTERS.

3. **SPLIT.** Where all references agree = the **invariant contract** (the base behavior, not up for debate).
   Where they disagree = the **decision surface**.

4. **CHARACTERIZE + DISENTANGLE.** For each disagreement, name the AXIS in plain language (reason over the
   diverging outputs — the clusters tell you which references share a "school"). A single output can differ on
   several axes at once (case AND transliteration AND separator) — SEPARATE them into independent decisions.
   Then bucket each axis:
   - **OBVIOUS** → auto-resolve, capture the reasoning (e.g. a float-naive rounder that returns literally wrong
     money; a locale-blind formatter vs the standard). Do NOT ask the human about these.
   - **GENUINE CALL** → a real decision with real consequences. Save for step 5.
   - **DIFFERENT ALGORITHM** (clusters that implement different things, e.g. Damerau- vs classic-Levenshtein;
     pinyin vs drop for CJK) → this is ambiguity in the INTENT itself; surface as "which behavior did you mean?"

5. **SURFACE — only the genuine forks — via `AskUserQuestion`.** This is the crown of the flow. Obey all four:
   - **(a) Proven fork.** Never ask a question the quorum hasn't PROVEN is a real disagreement. No manufactured
     permission-asking — every question has a measured fork under it.
   - **(b) Product altitude.** You did the technical characterization upstream; the human sees "banker's vs
     half-up, and who requires which," never "IEEE-754 half-way ties." Resolve the technical part before asking.
   - **(c) Strip the obvious.** Only the genuine calls reach the human. Asking about auto-resolvable things is
     what makes a flow feel like nagging.
   - **(d) Frame as tradeoff + consequence, not preference.** Each option states what it optimizes and who needs
     it ("banker's: unbiased over many transactions; some tax authorities require it"). The human judges on what
     they care about, not on taste.

6. **RULINGS.** Record each answer as a **project ruling** (a small `RULINGS.md`). Rulings are reusable and
   inherited: index them by intent ("this project: locale-aware, de-DE; rounding: banker's, at-total") so the
   NEXT leaf that hits the same axis does not re-ask. The human is consulted once per *intent*, not per occurrence.

6.5. **THE INTENT CONTRACT — the hard stop before ANY oracle (build-level, runs ONCE).** A perfect oracle for
   the wrong contract verifies the wrong thing perfectly. So before you stamp a single oracle, play the
   decomposition back to the requirement-giver **in their terms** and freeze it. The scar this exists to stop
   (2026-08-13): "return the EVEN integers" was decomposed into a unit that returns "what the gate says is
   truthy" — it did NOT compute evenness. Three blind emitters built it identically; quorum went 3/3 and the
   requirement was *gone*. **Quorum measures whether builders converged; it cannot measure whether the contract
   kept the requirement.** Grade that here, as its own axis.
   - Write `<build>.contract.yaml`: the giver's ORIGINAL ask decomposed into `requirements` (each `text` in the
     giver's words, verbatim — NOT the technical restatement; that is the anti-steamroll anchor), each tagged
     `kind: domain | timing`, and each `satisfied_by:` the leaf/glue unit that computes it (step 0's leaves) —
     or `waived:` by a frozen ruling (`RULINGS.md`). List the `units` with `role: unit | glue | collaborator`.
   - Check it yourself, then show the giver: list each requirement in their own words beside the unit that computes it.
     Ratifying is the giver's act: record their name and the date in the contract only when they say yes.
   - **Do not ask them to ratify** while any requirement is `dropped` (no unit), `dangling` (a unit that does not
     exist), or `pushed-out` (DOMAIN work landed on a collaborator — the scar; the unit does all domain work, a
     collaborator only signals timing). Any of these means the DECOMPOSITION lost the requirement: go back to
     step 0 and fix it — never stamp around it. **No oracle is stamped (step 7) until the giver has ratified.** This is
     the one gate quorum cannot substitute for: `converge + unfaithful` is a distinct, expensive failure whose
     cause is the decomposer, and this is where it is caught.

7. **RECORD THE ANSWERS from the CHOSEN reference.** *Precondition: the build contract ratified (6.5). Never record
   answers for a requirement the contract dropped or pushed out.* In the sandbox, write one file that exports one
   function embodying the ruling: the chosen package with its configuration, or the builtin spec-anchor. Write the
   inputs (stratified + CHAOS; at least 60, because about one in three is held back from the builders and a build is
   judged only on those). Then, **from the project root**:
   ```
   rdv lock <sandbox>/ref.mjs ref --name <leaf> --inputs <inputs.json> --reference "<what the reference is, in words>" --about "<one plain sentence>"
   ```
   **Say where the answers come from, truthfully. It decides what the word may be called.**
   - You ran an existing implementation (a package, a builtin): pass `--reference "<what, and which version>"`.
   - You wrote the function yourself, from documents or from what you know: pass no `--reference`. That is a weak
     source, and the word will stand as PENDING, not verified, however well it builds. Do not dress it up.
   - The person has real answers (a table, an almanac page, last year's records): these are the strongest evidence
     there is. Put them in a file as `[{"args": [...], "expected": ...}]` and add them with
     `rdv lock <leaf> --anchors <file> --cite "<where they come from>"`. If the reference does not give a real answer,
     the command refuses: the reference is wrong, not the answer. When no implementation exists to run, **ask the
     person for twenty real answers before asking them anything else.**

   The answers are execution-derived, never hand-authored: `rdv lock` runs the reference and records what it does,
   garbage inputs included. Read what it recorded before going on. An answer that contradicts a ruling means the
   REFERENCE is misconfigured (a slug library that split `LÖWE` into `loe-we`): fix the reference and record again
   (`rdv relock <leaf> --accept --reason "<what was wrong with the reference>"`). Never fix an answer by hand.

8. **WRITE THE RULES, then BUILD (blind quorum).** Write the ruling as plain numbered sentences in a file: what the
   function does, including the quirks and what happens to garbage. Rules are behavior, not technique: no code, no
   library names, no language features. Then:
   ```
   rdv build <leaf> --rules <rules.txt> --into src/<leaf>.ts
   ```
   It writes the rules into the contract, stages one clean room per builder holding the rules and only the VISIBLE
   answers, and prints a prompt file per builder. Start the builders it names, all at once, each given the text of
   its own prompt file and nothing else. Prefer the builder that can only write files (`rederive:sir-reemitter`).
   Do not write a builder's file yourself, and do not show a builder the reference or another builder's work. Then:
   ```
   rdv build <leaf> --grade
   ```
   It grades every build on all the recorded answers with the one judge, and only if at least two builds match every
   held-back answer does it install the first of them, **byte for byte**, and mark the word VERIFIED.
   - **NOT VERIFIED** means the rules left room for two readings. Read where the builds differ, tighten the rule that
     covers those inputs, and run `rdv build` again. Never repair a builder's file.
   - **Never edit the installed file.** An edit, even a cosmetic one, takes the word from VERIFIED back to locked, and
     `rdv` will say so. To change behavior: change the ruling, record again, build again.

   **Read the standing on the receipt and use that word, never a stronger one.**
   - `VERIFIED`: at least five answers no builder saw came from outside the model.
   - `PENDING`: it follows the rules, and nothing outside the model says the rules are right. **This is not verified.**
     Get it real answers (`--anchors`), or run an adversarial pass: `rdv challenge <leaf>` stages adversaries who see
     the rules but not the code; start them as it says (write-only builders), then `rdv challenge <leaf> --grade`. It
     runs every build on their attack inputs and collects their questions as open points.
     **The questions are yours to answer, not the person's.** `rdv questions <leaf>` lists them. Answer each from the
     contract: name the line that settles it (a rule, the `ENVELOPE`, the `SCOPE`, a `TABLE`). If no line settles it,
     add a rule that does, marked `EARNED`, and record the contract again. Then `rdv settle <leaf> --answers <file>`.
     Mark a point for the person only when it is a real choice about what the product should do that nothing written
     decides; write it as one plain question, ask them, and record their answer. Never hand the person the list.
     A clean pass with no open point makes the word a `CANDIDATE`.
   - `CANDIDATE`: it survived an adversarial pass. It waits for the person.
   - `ACCEPTED`: the person declared it working as expected (`rdv accept <leaf> --by <their name>`), which locks the
     rules. **Only the person decides this. Never run `rdv accept` on your own judgment or before they say so.**

   **When the chosen reference is a platform builtin, WRAP it — do not reconstruct it.** A builtin (`Intl.*`,
   `crypto.randomUUID`, `URL`, `TextEncoder`, `structuredClone`) is part of the runtime, not a package, so a thin
   guarded wrapper over it is still zero-dependency AND definitionally correct: it cannot diverge from the standard
   it implements. A from-scratch reconstruction is only as correct as the inputs you sampled. (The currency run rebuilt
   `Intl` and got `ISK`/`CLF` minor units wrong: no held-out answer exercised them.) Write the wrapper directly and
   `rdv lock` it; say in your report that it is locked, wraps the builtin, and was not built blind. Reconstruct ONLY
   when you deliberately need runtime-independence, and then the inputs MUST cover the standard's FULL domain.

9. **GLUE by PROPERTIES.** The orchestration that composes verified leaves has no reference — check it with property
   tests (round-trip, idempotence, conservation, ordering, monotonicity) plus the project rulings that govern
   composition (e.g. "sum exact, round once at the total"). Lock the glue (`rdv lock`) once it works.

10. **THE RECORD SHIPS WITH THE CODE.** There is nothing to copy or package. `.rederive/` holds the rules, the recorded
    answers and the verdict, and belongs in git. `rdv` re-runs every check and exits 1 on a STOP, so it is the project's
    test for these words: add it to the test script or CI (`npx -p rederive rdv`). Do not duplicate the recorded answers
    into a second test suite. The dictionary now lists the leaf as VERIFIED, so the next session reuses it.

11. **REPORT with the receipt's own words:** what is verified or accepted, what is pending or candidate (built, not
    verified, and what it is waiting for), what is locked (held to what it does, including builtin wrappers and glue),
    and what is unchecked. Name any step you skipped, and why.

## SANDBOX discipline (non-negotiable)

You are running untrusted packages to derive oracles. Do it once, in an EPHEMERAL throwaway dir, with
`--ignore-scripts` (no install hooks), no credentials in the environment, ideally no network after install. Keep
ONLY the stamped vectors (they are data). DISCARD the packages — none of them ship. The install-hook worm cannot
touch a run-once-and-discard.

## BOUNDARIES (say which truth-source you are standing on)

- **Quorum covers NAMED leaves with references.** Genuinely novel logic (nobody has built it) has no quorum → it
  falls to a **property oracle** (step 9) or a **frozen human ruling**. Do not pretend a novel leaf is quorum-able.
- **Quorum is CONSENSUS, not TRUTH.** If every reference forked the same buggy gist, they agree on the wrong
  thing. Where a real standard exists (an RFC, ISO 4217, a builtin), anchor a `spec`-fidelity oracle to IT, not to
  package consensus. (The currency case: three packages "agreed" and were all wrong vs the Intl/ISO standard.)
- **You only find disagreements your inputs hit.** Weak inputs → missed forks. Throw CHAOS (out-of-domain) inputs;
  that is where silent-degradation decisions hide.
- Verification strength is unchanged by this skill: a leaf is only "verified" via held-out blind quorum, same as
  any recompose. This skill adds discovery + decisions in front of that; it does not weaken the gate.

## The payoff

Every leaf ships zero dependencies and is verified against a held-out oracle. Every ecosystem-disagreement
decision was made on purpose, framed as a real tradeoff, and recorded. The bug where a German site silently
strips German characters — or an invoice silently rounds with `toFixed` and half-up — is caught at AUTHORSHIP, as
a question you actually answer, not discovered in production.
