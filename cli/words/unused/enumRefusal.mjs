// Why a text is not a value of an enum, or none when it is one of the enum's values.
export function enumRefusal(value, oneOf) {
  if (oneOf.includes(value)) return null;
  return `not one of ${oneOf.join(', ')}: ${JSON.stringify(value)}`;
}
