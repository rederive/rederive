// The keys of a TABLE that the recorded answers can be searched for: the first cell of each row, unless it is one character or a number.
export function tableKeys(rows) {
  return rows.map((row) => row.split('|')[0].trim()).filter((k) => k.length > 1 && !/^-?\d+(\.\d+)?([eE][+-]?\d+)?$/.test(k));
}
