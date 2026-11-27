// One point raised by a builder or an adversary as rdv questions lists it: its number, who raised it, what it asks, and how it was answered.
export function pointText(id, from, text, by, answer, decided) {
  const head = `  ${String(id).padStart(3)}. (${from}) ${text}`;
  if (by === null) return head;
  if (by !== 'person') return `${head}\n         ${by}: ${answer}`;
  return `${head}\n         ${decided !== null ? `decided by the person: ${decided}` : `for the person: ${answer}`}`;
}
