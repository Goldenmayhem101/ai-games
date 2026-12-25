(function () {
  var $ = function (i) { return document.getElementById(i); };
  function call(p, o) {
    o.key = $('k').value;
    return fetch('/api/admin/' + p, { method: 'POST', body: JSON.stringify(o) })
      .then(function (r) { return r.json().then(function (j) { if (!r.ok) throw new Error(j.error); return j; }); });
  }
  function el(t, x, c) { var e = document.createElement(t); if (x) e.textContent = x; if (c) e.className = c; return e; }
  function load() {
    call('list', {}).then(function (d) {
      $('list').textContent = ''; $('am').textContent = d.games.length + ' games, ' + d.reports.length + ' reports';
      d.games.forEach(function (g) {
        var c = el('article', '', 'card'), s = el('div', '', 'shot'), i = el('img'), b = el('div', '', 'body'), row = el('div', '', 'row');
        i.src = g.image; i.alt = ''; s.appendChild(i); c.appendChild(s);
        b.appendChild(el('h3', g.title + ' (' + g.status + ')'));
        b.appendChild(el('p', g.maker + ' | ' + g.store + ' | ' + g.genre + ' | ' + g.tools));
        b.appendChild(el('p', g.description)); b.appendChild(el('p', g.url));
        var a = el('a', 'Open link', 'btn ghost'); a.href = g.url; a.target = '_blank'; a.rel = 'noopener noreferrer'; row.appendChild(a);
        [['approved', 'Approve'], ['removed', 'Remove']].forEach(function (x) {
          var t = el('button', x[1], 'btn'); t.type = 'button';
          t.onclick = function () { call('set', { id: g.id, status: x[0] }).then(load); }; row.appendChild(t);
        });
        b.appendChild(row); c.appendChild(b); $('list').appendChild(c);
      });
      d.reports.forEach(function (r) {
        var c = el('article', '', 'panel'); c.appendChild(el('h3', 'Report')); c.appendChild(el('p', r.url)); c.appendChild(el('p', r.reason)); $('list').appendChild(c);
      });
    }).catch(function (e) { $('am').textContent = e.message; });
  }
  $('load').onclick = load;
})();
