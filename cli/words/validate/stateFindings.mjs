// What is wrong with how a contract declares the state it changes: its STATE line against its SIG arguments and its KIND.
export function stateFindings(state, kind, args) {
  const out = [];
  if (state !== null) {
    const m = state.match(/^mutates\s+(\w+)/);
    if (!m || args === null || !args.includes(m[1])) out.push({ tier: 'error', code: 'E_STATE_ARG', msg: `STATE must read 'mutates <arg>' naming a SIG argument: ${state}` });
    if (![null, '', 'STATE'].includes(kind)) out.push({ tier: 'error', code: 'E_STATE_KIND', msg: `STATE declared but KIND is ${kind}` });
  } else if (kind === 'STATE') out.push({ tier: 'warn', code: 'W_STATE_UNDECLARED', msg: 'KIND STATE without `STATE mutates <arg>` — the oracle observes result only' });
  return out;
}
