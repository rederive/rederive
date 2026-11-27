# The words of rdv

Each word is one exported function in a file of its own, with its contract and its recorded inputs beside it:

    cli/words/<area>/<name>.mjs           the code
    cli/words/<area>/<name>.sir           its contract (the copy rdv stamps; the record is .rederive/units/<unit>/)
    cli/words/<area>/<name>.inputs.json   the inputs it was recorded on

An area is the part of rdv that uses the word, named as someone using rdv would name it: a command (`lock`, `builds`
for rdv build, `challenge`, `audit`, `harden`, `settle`, `accept`, `status`, `replay`, `port`, `defs`, `move`, `hook`,
`check`, `guard`, `init`, `setup`, `doctor`), the editor and the review (`editor`, `review`, `server`), a language
(`dart`, `go`, `rust`, `rust-tokens`, `grade`, `drivers`), or what a contract is made and checked with (`contract`,
`answers`, `validate`). A word that several parts use is in `shared`; one that nothing imports is in `unused`. An area
is flat: no folder for a single word. (`builds` and not `build`: rdv's own measure passes over a folder named build.)

A path is an address. To move a word, use `rdv move <name> <new path> [--rules <path>] [--inputs <path>]`: it rewrites
the addresses and nothing else, and refuses if anything a person declared working would change.

Functions that are held where they stand, outside this folder (in cli/lang, cli/sir, cli/lsp, cli/locks, selfhost/words),
keep their contracts in rules/ and their inputs in inputs/.
