// What rdv locks does once everything is graded, as an ordered list of steps: an early end when there is one, otherwise the full report.
import { locksShortcut } from './locksShortcut.mjs';
import { locksReport } from './locksReport.mjs';
export function locksPlan(f) {
  return locksShortcut(f) ?? locksReport(f);
}
