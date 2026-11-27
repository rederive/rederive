// Which of two map keys comes first: -1, 1 or 0, comparing the texts by their UTF-16 code units.
export function codeUnitOrder(x, y) {
  return x < y ? -1 : x > y ? 1 : 0;
}
