// One row of rdv's status for a held function: whether it still matches, its name, standing, answers, strength and file, in columns.
export function statusRow(ok, name, width, standing, total, strength, source) {
  return `  ${ok ? 'ok  ' : 'STOP'}  ${name.padEnd(width)}  ${standing.padEnd(9)} ${String(total).padStart(4)} answers  ${strength.padEnd(22)}  ${source}`;
}
