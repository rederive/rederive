---
name: lock
description: >
  Hold a working function to what it does today, so no later edit (yours or the person's) can silently change it.
  Use when the person says "lock this", "this works, don't break it", "protect this", or before you refactor,
  split up, or rewrite code that currently works. Also use when a STOP arrives from the lock hook.
---

# Lock what works

A lock records what a function actually does, by running it, and stops any edit that changes those answers.
It says "this still does what it did". It never says "this is right".

The person should not need any new vocabulary. Say "locked", "recorded answers", "changed". Do not say
SIR, oracle, held-out, quorum or unit to them unless they ask.

## Locking a function

1. **Pick the function.** It must be exported and give the same answer for the same input. An async function is fine (what its promise settles to is the answer). A method of an exported class is named `Class.method`: its first input is the object's fields as a plain object, and what the method leaves in them is recorded too. If it
   lives inside a component file (JSX), move what it decides into a function in a plain `.ts` or `.js` file,
   lock that, and let the component call it: `rdv adapt <name> --to react` writes the hook. If it
   talks to a database or an API, lock it with the outside stood in for: `--outside <the module it goes
   through, a package, or fetch>`. Where the project has a schema file and `RDV_PG` is set (an empty scratch database: never the project's own), add
   `--schema <file>` and give only the arguments: the rows come from a real engine. Where it has an OpenAPI
   document, add `--api <file> --operation <id>` and give only the arguments: the replies are enumerated
   from the document. Otherwise write the replies in the inputs file
   (`{ "args": [...], "outside": { "query": [[...rows]] } }`), covering: nothing found, one, several, a null
   in each field the code reads, and the outside failing with its error code. Say in your report which of the
   three it was, in those words. If it reads the clock, randomness or a file, say so plainly and offer to lock
   the pure part underneath it instead. Do not force it.

2. **No signature is needed.** Every argument and the answer are treated as plain data, and the parameter names
   are read from the source. (An optional `--sig "name(arg: type) -> type"` tightens the types, using `text`,
   `bool`, `i64`, `f64`, `none`, `json`, `list[T]`, `record[field: T]`, `T | none`. Leave it off unless the person
   asks for stricter types.)

3. **Write the inputs, never the answers.** A JSON file holding a list of argument lists: `[[2024], [2025]]`.
   The tool runs the real code to get every answer. You never type an expected value. Aim for 30 or more
   inputs, built from four sources:
   - every branch in the code, taken both ways, and every boundary at, just below and just above;
   - the awkward cases of the domain: empty, zero, negative, very large, odd casing, stray whitespace,
     duplicates, the values that interact;
   - garbage the function was never designed for: wrong words, empty lists, absurd numbers;
   - a handful of ordinary, realistic calls.
   If you are locking because a change is coming, **include the cases that change is about**. Recording what
   the function does today for exactly those inputs is what lets the change show up as a before and after.
   Leaving them out so that nothing trips is hiding the change, and it is the one thing a lock exists to show.
   Special numbers are written `{"__t":"num","v":"NaN"}` (also `Infinity`, `-Infinity`, `-0`); a missing
   argument is `{"__t":"undef"}`.

   **What can be recorded.** Plain values: text, numbers, yes/no, nothing, lists and objects of those. Dates are
   handled for you at the boundary, so never wrap or edit the person's function to make it lockable:
   - a JS `Date` argument is written `{"$date": "2025-01-31T23:30:00.000Z"}`;
   - a dayjs value is `{"$dayjs": "<same form>"}`, a moment value `{"$moment": "<same form>"}`;
   - an invalid date is `{"$date": "invalid"}`.
   Date objects in the answer are recorded the same way. Everything runs in the UTC time zone. Other class
   instances (a database row object, a `Map` of class instances, a DOM node) cannot be recorded: the tool will
   refuse and name the kind. Report that to the person. Do not work around it by changing their code.

   **Functions that change an argument in place** are handled too. If a function fills in or edits one of
   its arguments, the lock notices and records both what it returns and what that argument looks like
   afterwards. Give it the argument in its starting state. A function that changes two or more arguments is
   refused.

4. **Lock it.**
   ```
   rdv lock <file> <functionName> --inputs <inputs.json> --about "<one plain sentence>"
   ```
   The `--about` sentence is shown as a note, marked untested. Keep it to what the function is for.

5. **Read the strength line on the receipt.** The lock measures itself: it makes small wrong changes inside the
   function and counts how many the recorded answers catch. Each one that slips past is listed with its line.
   For each, either write an input that makes that line matter and add it with the same command
   (`rdv lock <functionName> --inputs <more.json>`), or, if the change truly cannot alter any answer, say so to
   the person in one line. Do not chase a change that makes no difference, and never edit the function to raise
   the number.

6. **Show the person the receipt exactly as printed.** Do not paraphrase it and do not add claims to it.
   If it lists inputs that could not be recorded, say so.

If the tool refuses (async, different answers for the same input, too few recordable inputs, the same answer
for every input, every input failing), relay the reason
as given. A refusal is a finding, not something to work around.

## After a change the person asked for

A lock taken before a change holds the old behavior. It says nothing about the new behavior you just added,
because no recorded input exercises it. So after the change:

1. `rdv` must still match, unless the change was meant to alter recorded answers. Then it is a STOP: follow
   "When a STOP arrives" below.
2. Write inputs that exercise the new behavior and add them: `rdv lock <functionName> --inputs <file>`. The
   receipt it prints includes the strength, measured again.

If you skip step 2, say so in your report: the new behavior is unchecked.

The inputs file is only read once. The lock keeps its own copy, so write it to a temporary file and do not add
it to the project.

## When a STOP arrives

A STOP means recorded answers changed. Run `rdv relock <functionName>` to see every changed answer, then sort
them into two piles:

- **Explained by what the person asked for.** They asked for the clinic to close at 3pm on Fridays, and the
  Friday answers lost their late slots.
- **Not explained by it.** A Saturday answer changed too, or an error message, or a rounding.

Then:

- **Every changed answer is in the first pile:** record it. The person is the authority on what they asked for,
  so do not ask permission a second time.
  `rdv relock <functionName> --accept --reason "<their own words>"`
  Use their words, not your summary. The reason stays on the receipt permanently. In your report, say which
  answers changed, with a before and after for at least one.
- **Anything is in the second pile:** record nothing. If it is a mistake in your edit, fix the edit. If you
  cannot tell whether they would want it, show them that answer, was and now, and ask. Use `AskUserQuestion`.
- **You were refactoring, splitting or tidying and nothing was supposed to change:** every changed answer is a
  mistake. Fix or undo the edit. Never relock.

Never edit anything under `.rederive/`, and never weaken or delete a lock to get past a STOP. If a lock has to
go, that is the person's decision.

## The dictionary

Every locked function is a word in the project's dictionary. You are given the whole dictionary when a session
starts; `rdv show` prints it again. Before writing a function, look there first and import the existing word if
it does the job. If you are told ALREADY IN THE DICTIONARY, either switch to the existing word or rename yours to
say how it differs, and ask the person if you are unsure which.

## The whole command set

- `rdv` shows where the project stands: every lock, whether it still matches, and its strength. Exit 1 on a STOP.
- `rdv lock <file> <function> --inputs <file>` locks; the same command with a locked function adds answers.
- `rdv relock <function>` lists every changed answer; `--accept --reason "<their words>"` records a change the
  person asked for.
- `rdv show [function]` prints the dictionary, or one receipt.
- `.rederive/` belongs in git. It is the record.

## What comes after a lock

A lock is the first rung: the function is held to what it does. Two more exist, and you offer them only when the
person asks for more than a lock:

- **Splitting** a large locked function into named parts and proving the split against the lock (skill
  `rederive:split`).
- **Built from rules:** rules are written for the word, and independent builders who see only the rules and some
  of the answers rebuild it (`rdv build`, driven by the skill `rederive:greenfield-quorum`). What it may then be
  called depends on where its answers came from: verified if some came from outside the model, otherwise pending
  until it survives an adversarial pass and the person declares it working as expected.

## What touches the outside

`rdv reach` reads the project's own files and lists the functions that touch credentials, the network, other programs,
routes, a database or files, with the ones nobody holds first. Run it when the person asks what is at risk, what should be
locked first, or before a larger change. A function it lists as not held and touching the outside is the first to offer to
lock (with `--outside`, as above). It reads text and runs nothing: say so, and do not call its list complete.

## When the person says no

When the person corrects you with a rule that should hold from now on ("never log card numbers", "don't touch the
migrations", "stop using moment"), record it, so the next session is told and cannot repeat the mistake:

```
rdv deny "<what must not happen, as a sentence>" --reason "<their own words>" --forbid '<pattern>' --in 'src/**'
rdv deny "<what>" --reason "<their words>" --protect 'migrations/**'
rdv deny "<what>" --reason "<their words>" --require-test tests/pay.test.js::refund
```

- The reason is the person's words, never yours. If they gave no reason, ask for one sentence.
- Give it something that checks it whenever one exists (`--forbid`, `--protect`, `--require-test`, `--command`). One with
  nothing checking it is still kept and shown, and is marked not enforced: say so.
- TypeScript: in new code write no enum, no namespace that holds values, no parameter property and no `import x = require()`.
  From Node 26 on Node cannot run them, so `rdv` cannot lock a file that has one. Working code that already has one is
  not rewritten to get a lock: lock it on Node 22.15 to 25 or lock the built JavaScript, and say which.
- `--protect` covers the files that are there. A new file beside them is not an edit of them: a new migration is how an old
  one is corrected.
- Tell them it was recorded and how it is checked. `rdv denials` shows every one, checked against the project.
- An edit that breaks a denial is refused before it lands, with the person's words. Do the work another way. If the denial
  is in the way of what they asked for, tell them and let them decide. Only the person lifts one
  (`rdv deny --lift <id> --reason "<their words>"`): never lift it yourself, never edit `.rederive/denials.json`, and never
  work around it through the shell.

