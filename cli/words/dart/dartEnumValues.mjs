// The values of a Dart enum, in the order declared; null when the name is not an enum in this source. An enum crosses as
// text: the name of the value.
export function dartEnumValues(src, name) { const m = src.replace(/\/\/[^\n]*/g, '').match(new RegExp(`\\benum\\s+${name}\\b[^{]*\\{([^;}]*)`)); if (!m) return null; return m[1].split(',').map((x) => x.replace(/@\w+(\([^)]*\))?/g, '').trim().match(/^[A-Za-z_$][\w$]*/)?.[0]).filter(Boolean); }
