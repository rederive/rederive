// Is this a list of real answers: rows that each give the arguments and either the expected answer or that the call throws?
export function anchorRowsOk(rows) {
  return Array.isArray(rows) && rows.every((r) => Boolean(r) && Array.isArray(r.args) && ('expected' in r || r.throws === true));
}
