// One unit's card on the page rdv vis writes: whether it is verified, its name and signature, its oracle counts, its known limits, its contract and its hashes.
export function visUnitCard(u) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const v = u.verified;
  return `
    <div class="unit">
      <div class="uhead"><span class="badge ${v ? 'ok' : 'no'}">${v ? 'VERIFIED ' + v.badge : 'unverified'}</span>
        <code class="uname">${esc(u.name)}</code> <span class="sig">${esc(u.sig)}</span> <span class="kind">${u.kind}</span></div>
      <div class="meta">oracle: <b>${v?.frozen ?? '?'}</b> frozen / <b>${v?.heldout ?? '?'}</b> held-out · quorum <b>${v?.quorum ?? '?'}</b> · zero-dep</div>
      ${u.limitations.map((l) => `<div class="limit">⚠ ${esc(l)}</div>`).join('')}
      <pre class="sir">${esc(u.sirText)}</pre>
      <div class="hashes">src <code>${u.srcSha.slice(0, 16)}</code> · oracle <code>${u.oracleSha.slice(0, 16)}</code> · spec <code>${u.specSha.slice(0, 16)}</code></div>
    </div>`;
}
