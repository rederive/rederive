// What is done with a line of a case in a differ's file once what follows its key has been read as JSON: kept as the input, as the
// answer, or as the other call to compare with; or the case is marked unusable; or the line is not one the file may hold.
export function diffCaseTaken(key, ok, list) {
  if (key === 'INPUT') return list ? 'input' : 'badCase';
  if (key === 'SAME-AS' || key === 'DIFFERENT-FROM') return list ? 'other' : 'odd';
  return ok ? 'value' : 'odd';
}
