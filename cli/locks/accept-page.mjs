// THE REVIEW PAGE. Declaring a word working as expected is the one thing only a person does, and they agree to what they have
// read, not to an agent's summary. rdv writes one page from the lock files: each word that has earned a declaration, with what it
// is for, its rules, what it was judged on and its whole receipt beside the choice. Nothing is chosen for the person. The page is
// one file: it loads nothing from anywhere and writes nothing of its own. What they send back from it is the act: pressed straight back to an rdv that is serving the page and waiting (rdv accept --page --wait), or copied out and pasted (the word
// acceptRulings reads it, against what the project holds at that moment).
// Everything the page shows is put there as text from the data block, never as markup.
const SHELL = String.raw`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Words to declare</title>
<style>
:root{--bg:#f7f6f2;--fg:#1e2126;--muted:#5d636d;--line:#d9d6ce;--surface:#fff;--green:#2b7a4b;--green-bg:#e4f3e9;--red:#b4322b;--red-bg:#fbe5e3;--amber:#9a6b00;--amber-bg:#fbf1d6;
 --ui:system-ui,-apple-system,"Segoe UI",sans-serif;--doc:Georgia,"Times New Roman",serif;--mono:ui-monospace,Menlo,Consolas,monospace}
@media (prefers-color-scheme:dark){:root{--bg:#17191d;--fg:#e8e6e0;--muted:#a3a8b1;--line:#33373e;--surface:#1f2227;--green:#8fd1a6;--green-bg:#1d3a28;--red:#f0938c;--red-bg:#47231f;--amber:#e6c270;--amber-bg:#3d3214;color-scheme:dark}}
html,body{margin:0;background:var(--bg);color:var(--fg);font-family:var(--ui);font-size:15px;line-height:1.5}
.wrap{max-width:980px;margin:0 auto;padding:24px 16px 80px}
h1{font-size:1.5rem;font-weight:600;margin:0 0 4px}.sub{color:var(--muted);margin:0 0 16px}
.how,.who,.out{background:var(--surface);border:1px solid var(--line);border-radius:6px;padding:12px 16px;margin:0 0 16px}
.how p{margin:0 0 6px}.how p:last-child{margin:0}
.who input{font:inherit;padding:4px 8px;border:1px solid var(--line);border-radius:4px;background:var(--bg);color:var(--fg);width:min(100%,320px)}
.tally{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px;font-size:.85rem}.tally span{padding:3px 9px;border-radius:999px;border:1px solid var(--line);background:var(--surface)}
.card{background:var(--surface);border:1px solid var(--line);border-left:5px solid var(--amber);border-radius:6px;padding:12px 16px;margin:0 0 14px}
.card.yes{border-left-color:var(--green)}.card.no{border-left-color:var(--red)}.card.left{border-left-color:var(--line)}
.card h2{font-family:var(--mono);font-size:1.05rem;margin:0;overflow-wrap:anywhere}
.meta{color:var(--muted);font-size:.82rem;margin:2px 0 8px;overflow-wrap:anywhere}.meta code{font-family:var(--mono)}
.about{font-family:var(--doc);font-size:1rem;margin:0 0 8px}
.ev{margin:0 0 8px;padding:0 0 0 18px;font-size:.9rem}.ev li{margin:0 0 2px}
.q{background:var(--amber-bg);border-left:4px solid var(--amber);padding:6px 10px;margin:0 0 8px;font-size:.9rem}
ol.rules{font-family:var(--doc);margin:0 0 8px;padding-left:26px}ol.rules li{margin:0 0 6px;overflow-wrap:anywhere}
details{margin:0 0 8px}summary{cursor:pointer;color:var(--muted);font-size:.9rem}
pre{font-family:var(--mono);font-size:.78rem;white-space:pre-wrap;overflow-wrap:anywhere;background:var(--bg);border:1px solid var(--line);border-radius:4px;padding:8px;margin:6px 0 0}
.rule{border:1px solid var(--line);border-radius:4px;padding:6px 10px;font-size:.9rem}.rule label{display:block;margin:3px 0}.rule input[type=radio]{margin-right:6px}
.why{font:inherit;font-size:.88rem;display:block;width:100%;box-sizing:border-box;margin:4px 0 0;padding:4px 8px;border:1px solid var(--line);border-radius:4px;background:var(--bg);color:var(--fg)}
.out{border-width:2px;position:sticky;bottom:0}.out h2{font-size:1.05rem;margin:0 0 4px}.out p{margin:0 0 8px;color:var(--muted);font-size:.88rem}
.out textarea{width:100%;box-sizing:border-box;font-family:var(--mono);font-size:.8rem;padding:8px;border:1px solid var(--line);border-radius:4px;background:var(--bg);color:var(--fg);resize:vertical}
button{font:inherit;font-size:.9rem;padding:6px 12px;border-radius:4px;border:1px solid var(--line);background:var(--bg);color:var(--fg);cursor:pointer}button:disabled{opacity:.5;cursor:not-allowed}
.small{font-size:.82rem;color:var(--muted);margin-left:8px}
</style></head><body><div class="wrap">
<h1 id="title">Words to declare</h1><p class="sub" id="subtitle"></p>
<div class="how"><p><b>What this is.</b> Each word below has been built blind from its written rules, attacked, and read against its contract. None of that says the rules are what you want: only you can say a word works as you expect. Saying so locks its rules.</p>
<p>Nothing is chosen for you. For each word pick one: it works as you expect, it does not (say why, in your words: that becomes the next brief), or you are not ruling on it now. When every word has a choice, copy the rulings and paste them into the chat.</p></div>
<div class="who"><label>Your name, as the declaration will carry it: <input id="who" type="text" autocomplete="name"></label></div>
<div class="tally" id="tally"></div>
<div id="host"></div>
<div class="out"><h2>Your rulings</h2><p id="hint"></p><textarea id="out" rows="6" readonly></textarea>
<p style="margin:8px 0 0"><button id="send" disabled hidden>Record my rulings</button><button id="copy" disabled>Copy the rulings</button><button id="rest" style="margin-left:8px">Mark every word I have not chosen as not ruled</button><span class="small" id="copied"></span></p></div>
</div>
<script id="review-data" type="application/json">__REVIEW_DATA__</script>
<script>
(function(){
  const data = JSON.parse(document.getElementById('review-data').textContent);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt !== undefined) e.textContent = txt; return e; };
  document.getElementById('subtitle').textContent = data.project + ': ' + data.words.length + ' word(s), as they stood on ' + data.builtAt + '. A ruling on a word that changes after this page was built is refused.';
  const who = document.getElementById('who'); who.value = data.by || '';
  const state = new Map(); const cards = new Map(); const host = document.getElementById('host');
  data.words.forEach((w, i) => {
    const card = el('section', 'card'); cards.set(w.name, card);
    card.appendChild(el('h2', '', w.name));
    const meta = el('p', 'meta'); meta.appendChild(document.createTextNode(w.standing + ' · ' + w.source + ' · stands at ')); meta.appendChild(el('code', '', '@' + w.stamp)); card.appendChild(meta);
    if (w.about) card.appendChild(el('p', 'about', w.about));
    if (w.evidence.length) { const ul = el('ul', 'ev'); w.evidence.forEach((e) => ul.appendChild(el('li', '', e))); card.appendChild(ul); }
    w.questions.forEach((q) => card.appendChild(el('div', 'q', 'Yours to decide, and not yet decided: ' + q)));
    if (w.rules.length) { const d = el('details'); d.open = w.rules.length <= 8; d.appendChild(el('summary', '', 'Its ' + w.rules.length + ' rule(s)')); const ol = el('ol', 'rules'); w.rules.forEach((r) => ol.appendChild(el('li', '', r))); d.appendChild(ol); card.appendChild(d); }
    { const d = el('details'); d.appendChild(el('summary', '', 'The whole receipt, with examples of what it answers')); d.appendChild(el('pre', '', w.receipt)); card.appendChild(d); }
    const box = el('div', 'rule'); const why = el('input', 'why'); why.type = 'text'; why.placeholder = 'why not, in your words'; why.hidden = true;
    [['yes', w.questions.length ? 'It works as I expect, as it is now (the question above stays undecided)' : 'It works as I expect'], ['no', 'It does not work as I expect'], ['left', 'I am not ruling on this one now']].forEach(([v, label]) => {
      const l = el('label'); const r = el('input'); r.type = 'radio'; r.name = 'w' + i; r.value = v; l.appendChild(r); l.appendChild(document.createTextNode(label)); box.appendChild(l);
      r.addEventListener('change', () => { state.set(w.name, { choice: v, why: why.value }); why.hidden = v !== 'no'; card.className = 'card ' + v; if (v === 'no') why.focus(); compose(); }); });
    why.addEventListener('input', () => { const s = state.get(w.name); if (s) { s.why = why.value; compose(); } });
    box.appendChild(why); card.appendChild(box); host.appendChild(card);
  });
  function compose() {
    const name = who.value.trim(); const lines = ['rdv accept rulings by: ' + name]; let missing = 0, noWhy = 0; const n = { yes: 0, no: 0, left: 0 };
    data.words.forEach((w) => { const s = state.get(w.name); if (!s) { missing++; return; } n[s.choice]++;
      if (s.choice === 'yes') lines.push('ACCEPTED ' + w.name + ' @' + w.stamp);
      else if (s.choice === 'left') lines.push('NOT RULED ' + w.name + ' @' + w.stamp);
      else { const y = s.why.replace(/\s+/g, ' ').trim(); if (!y) noWhy++; lines.push('NOT ACCEPTED ' + w.name + ' @' + w.stamp + ': ' + y); } });
    const done = name !== '' && missing === 0 && noWhy === 0;
    document.getElementById('out').value = lines.join('\n');
    document.getElementById('copy').disabled = !done; send.disabled = !done || sent;
    document.getElementById('hint').textContent = sent ? 'Recorded. You can close this page.' : done ? (live ? 'Complete. Nothing is recorded until you press Record my rulings.' : 'Complete. Copy this and paste it into the chat; nothing is recorded until you do.') : [name === '' ? 'your name is needed' : null, missing ? missing + ' word(s) have no choice yet' : null, noWhy ? noWhy + ' refusal(s) have no reason' : null].filter(Boolean).join('; ') + '.';
    const t = document.getElementById('tally'); t.textContent = ''; [[n.yes, 'works as expected'], [n.no, 'not accepted'], [n.left, 'not ruled'], [missing, 'no choice yet']].forEach(([k, label]) => t.appendChild(el('span', '', k + ' ' + label)));
    document.getElementById('copied').textContent = '';
  }
  // When rdv is serving this page and waiting, the rulings go straight back to it: no copying. Opened as a file, the page has nobody to tell.
  const live = Boolean(data.submit) && location.protocol.startsWith('http'); let sent = false; const send = document.getElementById('send'); send.hidden = !live;
  if (live) { document.getElementById('copy').style.marginLeft = '8px'; document.getElementById('copy').textContent = 'Copy instead'; }
  send.addEventListener('click', async () => { const note = document.getElementById('copied'); send.disabled = true; const n = data.words.filter((w) => (state.get(w.name) || {}).choice === 'yes').length; note.textContent = 'Recording… each word you declared is run on every one of its recorded answers first' + (n > 10 ? ', so ' + n + ' words can take several minutes. Leave this page open.' : '.');
    try { const res = await fetch('/rulings', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token: data.submit.token, text: document.getElementById('out').value }) }); const ans = await res.json();
      if (ans.ok) { sent = true; compose(); note.textContent = ''; const done = el('pre', '', ans.summary); document.querySelector('.out').appendChild(done); document.querySelectorAll('input').forEach((i) => { i.disabled = true; }); }
      else { note.textContent = ''; const no = el('pre', '', 'Nothing was recorded:\n' + ans.refused.map((x) => '  ' + x).join('\n')); document.querySelector('.out').appendChild(no); send.disabled = false; }
    } catch (e) { note.textContent = 'rdv is no longer waiting for this page. Copy the rulings and paste them into the chat instead.'; } });
  who.addEventListener('input', compose);
  document.getElementById('rest').addEventListener('click', () => { data.words.forEach((w, i) => { if (!state.has(w.name)) { state.set(w.name, { choice: 'left', why: '' }); cards.get(w.name).className = 'card left'; const r = document.querySelector('input[name="w' + i + '"][value="left"]'); if (r) r.checked = true; } }); compose(); });
  document.getElementById('copy').addEventListener('click', async () => { const o = document.getElementById('out'); try { await navigator.clipboard.writeText(o.value); } catch (e) { o.removeAttribute('readonly'); o.select(); document.execCommand('copy'); o.setAttribute('readonly', ''); } document.getElementById('copied').textContent = 'Copied. Paste it into the chat.'; });
  compose();
})();
</script></body></html>
`;
/** The page as one text. data: { project, builtAt, by, words: [{ name, source, standing, stamp, about, evidence[], questions[], rules[], receipt }] } */
export function acceptPageHtml(data) {
  // the data rides in a script element as JSON: a "<" inside it is written as its escape, so nothing in a rule or a receipt can end the element
  const SEPARATORS = new RegExp('[' + String.fromCharCode(0x2028, 0x2029) + ']', 'g');   // two characters a script element may not hold as they are
  return SHELL.replace('__REVIEW_DATA__', () => JSON.stringify(data).replace(/</g, '\\u003c').replace(SEPARATORS, (c) => '\\u' + c.charCodeAt(0).toString(16)));
}
