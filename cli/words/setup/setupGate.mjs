// What stands between rdv setup's plan and doing it: a dry run stops, --yes goes on, a terminal is asked, anything else stops at the plan.
export function setupGate(args, tty) {
  if (args.includes('--dry-run')) return 'dryRun';
  if (args.includes('--yes')) return null;
  return tty ? 'ask' : 'planOnly';
}
