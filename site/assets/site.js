// rederive.ai: the menu button and the copy buttons. Nothing else runs on the page.
document.addEventListener('click', function (e) {
  var m = e.target.closest('.menu');
  if (m) {
    var h = m.closest('.hdr');
    var open = h.classList.toggle('open');
    m.setAttribute('aria-expanded', open ? 'true' : 'false');
    return;
  }
  if (e.target.closest('.nav a')) {
    var o = document.querySelector('.hdr.open');
    if (o) { o.classList.remove('open'); o.querySelector('.menu').setAttribute('aria-expanded', 'false'); }
  }
  var b = e.target.closest('.copy');
  if (!b) return;
  var label = b.getAttribute('data-label') || b.textContent;
  b.setAttribute('data-label', label);
  function show(text, ok) {
    b.textContent = text;
    b.classList.toggle('done', ok);
    setTimeout(function () { b.textContent = label; b.classList.remove('done'); }, 1500);
  }
  if (!navigator.clipboard || !navigator.clipboard.writeText) { show('select it', false); return; }
  navigator.clipboard.writeText(b.getAttribute('data-copy')).then(
    function () { show('copied', true); },
    function () { show('select it', false); }
  );
});
