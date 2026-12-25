(function () {
  var $ = function (i) { return document.getElementById(i); };
  function send(p, o) {
    o.key = $('k').value;
    return fetch('/api/admin/' + p, { method: 'POST', body: JSON.stringify(o) }).then(function (r) {
      if (r.ok) return r;
      return r.json().then(function (j) { throw new Error(j.error); }, function () { throw new Error('Server problem. Try again.'); });
    });
  }
  function el(t, x, c) { var e = document.createElement(t); if (x) e.textContent = x; if (c) e.className = c; return e; }
  function fail(e) { $('am').textContent = e.message; }
  function button(label, run) {
    var b = el('button', label, 'btn'); b.type = 'button';
    b.onclick = function () { b.disabled = true; run().then(load).catch(fail).then(function () { b.disabled = false; }); };
    return b;
  }
  function removing(path, body, what) {
    return function () {
      if (!confirm('Remove ' + what + '? This cannot be undone.')) return Promise.resolve();
      return send(path, body);
    };
  }
  function card(g) {
    var c = el('article', '', 'card'), s = el('div', '', 'shot'), i = el('img'), b = el('div', '', 'body'), row = el('div', '', 'row');
    i.alt = ''; s.appendChild(i); c.appendChild(s);
    send('image', { id: g.id }).then(function (r) { return r.blob(); }).then(function (x) { i.src = URL.createObjectURL(x); }).catch(function () { i.alt = 'Picture did not load'; });
    b.appendChild(el('h3', g.title + ' (' + (g.status === 'pending' ? 'waiting' : 'live') + ')'));
    b.appendChild(el('p', g.maker + ' | ' + g.store + ' | ' + g.genre + ' | ' + g.tools));
    b.appendChild(el('p', g.description)); b.appendChild(el('p', g.url));
    var a = el('a', 'Open link', 'btn ghost'); a.href = g.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; row.appendChild(a);
    if (g.status === 'pending') row.appendChild(button('Approve', function () { return send('set', { id: g.id, status: 'approved' }); }));
    row.appendChild(button('Remove', removing('set', { id: g.id, status: 'removed' }, g.title)));
    b.appendChild(row); c.appendChild(b); return c;
  }
  function reportCard(r) {
    var c = el('article', '', 'panel'), row = el('div', '', 'row');
    c.appendChild(el('h3', 'Report')); c.appendChild(el('p', r.url)); c.appendChild(el('p', r.reason));
    row.appendChild(button('Remove that listing', removing('remove-link', { url: r.url }, 'the listing with this link')));
    row.appendChild(button('Delete this report', function () { return send('report-done', { id: r.id }); }));
    c.appendChild(row); return c;
  }
  function load() {
    return send('list', {}).then(function (r) { return r.json(); }).then(function (d) {
      var list = $('list'); list.textContent = '';
      $('am').textContent = d.waiting + ' waiting, ' + d.live.length + ' live, ' + d.reports.length + ' reports';
      d.reports.forEach(function (r) { list.appendChild(reportCard(r)); });
      d.pending.concat(d.live).forEach(function (g) { list.appendChild(card(g)); });
    });
  }
  $('load').onclick = function () { load().catch(fail); };
})();
