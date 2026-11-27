// One row of rdv locks for a held function: whether it still matches, its name, answers and file, and why it stopped.
export function locksRow(state, name, total, source, missCount, why) {
  const row = `${state === 'ok' ? 'ok  ' : 'STOP'}  ${name.padEnd(28)} ${String(total).padStart(4)} answers  ${source}`;
  if (state === 'ok') return row;
  return `${row}   (${state === 'changed' ? `${missCount} changed` : why})`;
}
