---
name: split
description: >
  Break one large working function into named, reusable parts without changing what it does, and add each part to
  the project dictionary. Use when the person says "split this up", "clean this up", "this function is too big",
  "DRY this", or when you are about to add to a function that already does several jobs.
---

# Split a large function into named parts

The large function is locked first. That lock is the proof: after the split it must still give every recorded
answer. Each part is then locked using the real calls the large function makes to it, so nobody invents the
parts' inputs.

Say "parts", "locked", "recorded answers" to the person. Do not say SIR, oracle, leaf or unit unless they ask.

## Steps

1. **Lock the whole function first** (the `lock` skill). If it is already locked, run `rdv` and confirm it
   matches. A function that reads the clock is held with the clock frozen; the receipt says so. If it cannot be
   locked at all (async, random, talks to the outside), stop and tell the person: there is no proof available
   for a split, and it is their call whether to go ahead without one.

2. **Read the dictionary before naming anything** (`rdv show`). Any job the function does that an existing
   word already does is not a new part. It is a call to the existing word.

3. **Find the parts.** A part earns a name when all of these hold:
   - it does one job you can say in a sentence without "and";
   - it has a name a person in this business would use out loud;
   - it takes plain values (dates are fine) and returns its result, with no clock, randomness, network, files or
     database. Prefer a part that returns what it builds over one that edits an argument in place: both can be
     locked, but the first is easier to reuse and to read;
   - it is big enough to be worth a name. One operator or one property read is not a part.
   What is left over is the function itself: the order the parts are called in, and anything that touches the
   outside world. Leave that where it is.

4. **Tell the person the parts before you edit**, one line each: the name and what it does. Names become the
   project's vocabulary, so this is the moment they can rename one. Proceed unless they object.

5. **Split.** Write each part as `export function name(...)` (a declaration, not an arrow function, so its calls
   can be watched). Change the large function to call the parts. Do not change behavior, tidy an odd case, or
   fix a bug you notice on the way: note it for the person instead. A STOP after an edit means the split
   changed an answer. Fix the split; never relock to make it pass.

6. **Prove it.** `rdv` must report the large function still matches.

7. **Lock each part from real calls.**
   ```
   rdv lock <file> <partName> --from <parentFunctionName> --about "<one plain sentence>"
   ```
   If a part saw too few distinct calls, add more with `--inputs <file>` alongside `--from`. A part with only a
   handful of recorded answers is weakly held: say which ones, and add inputs that cover its branches.

8. **Read each part's strength line** on the receipt it printed, and close the gaps as the `lock` skill
   describes. Parts inherit whatever the large function's inputs happened to exercise, so this is where weak
   ones show up.

9. **Show the dictionary** (`rdv show`) exactly as printed, and list anything you noticed but did not change.

## What not to do

- Do not split a function that is not locked and call the result safe.
- Do not make a part out of something only this function could ever want unless it makes the function readable.
  Too many narrow words make the dictionary useless.
- Do not move a part to another file in the same step. Split first, prove it, then move.
