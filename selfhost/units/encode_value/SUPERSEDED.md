# encode_value — superseded by SIR v0.6, now held under .rederive/units/encode_value

SIR v0.6 made a record exact: a declared field the value lacks is no longer read as the absent value, and a member the
type does not declare is no longer dropped; both throw (cli/sir/canon.mjs, 2026-11-12). Five of this unit's 64 stamped
vectors recorded the old behaviour, so the live kernel stopped reproducing them. The change was deliberate; what was
wrong is that it was made without re-recording this unit.

The contract was carried over with R4, R8, R13 and OUT-OF-DOMAIN rewritten for exact records (rules/encodeValue.sir),
and the word is recorded and rebuilt through `rdv` (`rdv show encodeValue`). These files stay as the evidence of the
v0.5 behaviour and its three-language rebuild. The regression test skips a superseded unit only while its successor is
held under .rederive/units.
